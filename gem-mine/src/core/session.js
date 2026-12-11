// A separate checkpoint per solo mode. Legacy progress and permanent records use their existing keys.
const key = (mode) => `gemMine.session.v1.${mode}`;
const fields = [
  'mode', 'stageIndex', 'depth', 'lesson', 'seed', 'boardCount', 'board',
  'pickaxes', 'items', 'drill', 'shield', 'total', 'stageValue', 'combo',
  'timeLeft', 'playTime', 'stats', 'rec', 'snapshot', 'trayGems', 'hourglassGiven',
];

function rawSession(mode) {
  try { return localStorage.getItem(key(mode)); } catch { return null; }
}

export function readSession(mode, stageCount) {
  const raw = rawSession(mode);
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
    return { data, raw };
  } catch { return null; }
}

export function openSession(mode, existing) {
  let expected = existing?.raw ?? rawSession(mode);
  let owned = true;
  const writer = String(Math.random());
  let revision = 0;
  const current = () => owned && rawSession(mode) === expected;
  return {
    current,
    save(data) {
      try {
        if (!current()) { owned = false; return false; }
        const raw = JSON.stringify({ ...data, version: 1, revision: writer + ':' + ++revision });
        localStorage.setItem(key(mode), raw);
        expected = raw;
        return true;
      } catch { return false; }
    },
    clear() {
      try {
        if (current()) localStorage.removeItem(key(mode));
      } catch { /* storage unavailable */ }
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
