// A separate checkpoint per solo mode. Legacy progress and permanent records use their existing keys.
const key = (mode) => `gemMine.session.v1.${mode}`;
const storeName = 'checkpoints';
const mirror = new Map();
let db;
let opening;

function versionOf(raw) {
  return raw?.startsWith('{"stamp":') ? Number(raw.slice(9, raw.indexOf(','))) || 0 : 0;
}

function ordered(mode) {
  const local = rawSession(mode);
  const backup = mirror.get(mode) || null;
  return versionOf(backup) > versionOf(local) || (!local && backup)
    ? [backup, local] : [local, backup];
}

function mirrorOperation(mode, raw) {
  return new Promise((resolve) => {
    if (!db) { resolve(raw ? false : null); return; }
    try {
      const tx = db.transaction(storeName, raw ? 'readwrite' : 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(mode);
      let applied = false;
      if (raw) req.onsuccess = () => {
        if (versionOf(req.result) < versionOf(raw)) {
          store.put(raw, mode);
          applied = true;
        }
      };
      tx.oncomplete = () => resolve(raw ? applied : req.result || null);
      tx.onabort = tx.onerror = () => resolve(raw ? false : null);
    } catch { resolve(raw ? false : null); }
  });
}

export function loadSessionBackup() {
  opening ||= new Promise((resolve) => {
    try {
      const req = indexedDB.open('gemMine.sessions', 1);
      req.onupgradeneeded = () => req.result.createObjectStore(storeName);
      req.onerror = req.onblocked = () => resolve();
      req.onsuccess = async () => {
        db = req.result;
        db.onversionchange = () => { db.close(); db = null; };
        await Promise.all(['story', 'endless'].map(async (mode) => {
          const raw = await mirrorOperation(mode);
          if (raw && (!mirror.has(mode) || versionOf(raw) > versionOf(mirror.get(mode)))) mirror.set(mode, raw);
        }));
        resolve();
      };
    } catch { resolve(); }
  });
  return opening;
}

const fields = [
  'mode', 'stageIndex', 'depth', 'lesson', 'seed', 'boardCount', 'board',
  'pickaxes', 'items', 'drill', 'shield', 'total', 'stageValue', 'combo',
  'timeLeft', 'playTime', 'stats', 'rec', 'snapshot', 'trayGems', 'hourglassGiven',
];

function rawSession(mode) {
  try { return localStorage.getItem(key(mode)); } catch { return null; }
}

function decode(raw, mode, stageCount) {
  try {
    const data = JSON.parse(raw);
    const g = data?.game;
    const b = g?.board;
    if (data?.version !== 1 || g?.mode !== mode ||
        !['intro', 'play', 'ending'].includes(data.phase) ||
        typeof data.runId !== 'string' || !Number.isSafeInteger(data.seq) ||
        !Number.isSafeInteger(g.stageIndex) || g.stageIndex < 0 || g.stageIndex >= stageCount ||
        !Number.isSafeInteger(g.depth) || g.depth < 0 ||
        ![2, 3, 4, 6, 8].includes(g.lesson) ||
        ![g.timeLeft, g.pickaxes, g.total, g.stageValue, g.combo, g.boardCount, g.seed,
          data.itemSeed, data.deck?.seed].every((n) => Number.isFinite(n) && n >= 0) ||
        !Array.isArray(g.items) || !Array.isArray(g.trayGems) || !Array.isArray(g.snapshot?.items) ||
        !g.stats || !g.rec?.quiz || !g.rec?.appr ||
        !Number.isInteger(b?.cols) || !Number.isInteger(b.rows) || b.cols <= 0 || b.rows <= 0 ||
        !Array.isArray(b.tiles) || b.tiles.length !== b.cols * b.rows ||
        !b.tiles.every((tile) => tile && typeof tile.broken === 'boolean') ||
        !Array.isArray(b.gems) || !Array.isArray(b.junk) ||
        !b.gems.every((gem) => Array.isArray(gem?.poly) && gem.material && gem.coverMap &&
          Array.isArray(gem.cells) && gem.cells.every((i) => Number.isInteger(i) && i >= 0 && i < b.tiles.length)) ||
        (data.q && (!Array.isArray(data.q.disabled) || !Number.isInteger(data.q.attempts))) ||
        !Array.isArray(data.deck.history) || !Array.isArray(data.deck.retry) ||
        (data.pending && (!['early', 'final', 'bonus', 'collect'].includes(data.pending.step) ||
          !b.gems[data.pending.index] || b.gems[data.pending.index].collected))) return null;
    return data;
  } catch { return null; }
}

export function readSession(mode, stageCount) {
  const [latest, previous] = ordered(mode);
  for (const raw of [latest, previous]) {
    try { if (JSON.parse(raw)?.closed) return null; } catch { /* Try the backup. */ }
    const data = decode(raw, mode, stageCount);
    if (data) return { data, raw: latest };
  }
  return null;
}

export function openSession(mode, existing) {
  let expected = existing?.raw ?? ordered(mode)[0];
  let owned = true;
  let status = '';
  const current = () => owned && ordered(mode)[0] === expected;

  function commit(data) {
    if (!current()) {
      owned = false;
      status = 'other-tab';
      return;
    }
    const stamp = Math.max(Date.now(), versionOf(expected) + 1);
    const raw = JSON.stringify({ stamp, ...data, version: 1 });
    let localSaved = false;
    try {
      localStorage.setItem(key(mode), raw);
      localSaved = true;
    } catch { /* The backup can still be written. */ }
    mirror.set(mode, raw);
    expected = raw;
    status = localSaved || status === 'saved' ? 'saved' : 'saving';
    const finish = (saved) => {
      // Ignore a completion from an older write or from a closed session.
      if (expected === raw && owned && !localSaved) status = saved ? 'saved' : 'unavailable';
    };
    if (db) mirrorOperation(mode, raw).then(finish);
    else loadSessionBackup().then(() => mirrorOperation(mode, raw)).then(finish);
  }

  return {
    current,
    get status() { return status; },
    save: commit,
    clear() {
      // A marker prevents a delayed backup write from reviving a completed run.
      commit({ closed: true });
      owned = false;
    },
  };
}

export function captureGame(game) {
  const saved = Object.fromEntries(fields.map((field) => [field, game[field]]));
  saved.trayGems = saved.trayGems.slice(-6);
  return saved;
}

export function restoreGame(game, saved) {
  for (const field of fields) game[field] = saved[field];
  for (const tile of game.board.tiles) tile.hitAt = 0;
  for (const gem of game.board.gems) delete gem.revealAt;
}
