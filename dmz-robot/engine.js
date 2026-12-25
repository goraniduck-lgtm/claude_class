/* 게임 규칙(화면·서버와 무관한 순수 계산). 같은 씨앗과 같은 수순이면 어느 기기에서든 결과가 같다. */
export const N = 9, TURNS = 15, SPREAD_EVERY = 4, SPREAD_N = 3, HOME_FROM = 3;
export const PTS = { animal: 5, trio: 5, defuse: 6, weed: 2, trash: 1, trash3: 2, nest: -3, flower: -3, home: 5, left: -1 };
export const ANIMALS = ['goral', 'crane', 'wildcat', 'otter', 'deer'];
export const COUNTS = { mineOpen: 4, trash: 9, weed: 5, nest: 4, flower: 4, mud: 4, solar: 2 };

/* 지도 씨앗의 끝자리(4로 나눈 나머지)가 숨은 지뢰 수 단계 */
export const HIDDEN = [3, 5, 7];
export const hiddenOf = seed => HIDDEN[seed % 4] ?? 5;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const around = c => { const x = c % N, y = (c / N) | 0, o = []; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if ((i || j) && x + i >= 0 && x + i < N && y + j >= 0 && y + j < N) o.push(c + i + j * N); return o; };
const side = c => { const x = c % N, o = []; if (x) o.push(c - 1); if (x < N - 1) o.push(c + 1); if (c >= N) o.push(c - N); if (c < N * (N - 1)) o.push(c + N); return o; };

/* 이동카드: R 오른쪽, U 위, L 왼쪽, D 아래. 돌리기 4번 × 뒤집기 2번 */
const SHORT = ['RR', 'RU'];
const DECK = ['RR', 'RU', 'RRR', 'RRR', 'RRU', 'RRU', 'RUR', 'RUR', 'RUU', 'RRUU', 'RRRU', 'RURU', 'RRUR', 'RURR', 'RRURR', 'RRRUU', 'RURUR'];
const V = { R: [1, 0], U: [0, -1], L: [-1, 0], D: [0, 1] };
export function cardsFor(seed) {
  const r = rng(seed ^ 0x51ed), out = [], mid = shuffle(DECK.slice(), r);
  for (let i = 0; i < 2; i++) out.push(SHORT[Math.floor(r() * 2)]);
  return out.concat(mid);
}
export function steps(card, o) { // o: 0~7 (0~3 돌리기, +4 뒤집기)
  return [...card].map(k => { let [x, y] = V[k]; if (o >= 4) y = -y; for (let i = 0; i < o % 4; i++) [x, y] = [-y, x]; return [x, y]; });
}
export function path(pos, card, o) {
  let x = pos % N, y = (pos / N) | 0; const cells = []; let ok = true;
  for (const [i, j] of steps(card, o)) { x += i; y += j; if (x < 0 || y < 0 || x >= N || y >= N) { ok = false; break; } cells.push(y * N + x); }
  return { ok, cells };
}

export function makeMap(seed) {
  const r = rng(seed), item = Array(N * N).fill(null), weed = Array(N * N).fill(false);
  const base = [30, 31, 32, 39, 40, 41, 48, 49, 50][Math.floor(r() * 9)];
  const near = new Set([base, ...around(base)]);
  const free = shuffle([...Array(N * N).keys()].filter(c => c !== base), r);
  const take = ok => { const i = free.findIndex(ok); return free.splice(i, 1)[0]; };
  const far = c => !near.has(c), nx = c => !side(base).includes(c);
  for (let i = 0; i < COUNTS.mineOpen; i++) item[take(far)] = { k: 'mine', open: true };
  for (let i = 0; i < hiddenOf(seed); i++) item[take(far)] = { k: 'mine', open: false };
  const kinds = shuffle(ANIMALS.slice(), r); kinds.push(kinds[Math.floor(r() * 5)]);
  for (const s of kinds) item[take(far)] = { k: 'animal', s };
  for (let i = 0; i < COUNTS.nest; i++) item[take(nx)] = { k: 'nest' };
  for (let i = 0; i < COUNTS.flower; i++) item[take(nx)] = { k: 'flower' };
  for (let i = 0; i < COUNTS.mud; i++) item[take(nx)] = { k: 'mud' };
  for (let i = 0; i < COUNTS.solar; i++) item[take(far)] = { k: 'solar' };
  for (let i = 0; i < COUNTS.trash; i++) item[take(() => true)] = { k: 'trash', s: i % 3 };
  for (let i = 0; i < COUNTS.weed; i++) weed[take(nx)] = true;
  return { seed, base, item, weed };
}
export function init(seed) {
  const m = makeMap(seed);
  return { seed, base: m.base, item: m.item, weed: m.weed, pos: m.base, seen: { [m.base]: 1 }, trail: [m.base], turn: 1, bat: TURNS, score: 0, gross: 0,
    got: { animal: 0, defuse: 0, weed: 0, trash: 0, hurt: 0 }, kinds: {}, trio: false, fin: null, last: [] };
}
export const canHome = s => s.bat <= HOME_FROM;
export const hint = (s, c) => around(c).filter(i => s.item[i] && s.item[i].k === 'mine').length;
export const weedsLeft = s => s.weed.filter(Boolean).length;

/* 실제로 지나갈 칸(진흙·귀환이면 거기서 끊김). 숨은 지뢰는 모르는 척한다. */
export function preview(s, card, o) {
  const p = path(s.pos, card, o); if (!p.ok) return { ok: false, cells: p.cells, warn: 'out' };
  const cells = []; let warn = null;
  for (const c of p.cells) { cells.push(c); const it = s.item[c];
    if (it && it.k === 'mud') { warn = warn || 'mud'; break; }
    if (c === s.base && canHome(s)) { warn = warn || 'home'; break; }
    if (it && it.k === 'mine' && it.open && c !== p.cells[p.cells.length - 1]) { warn = 'boom'; break; } }
  const e = cells[cells.length - 1], it = s.item[e];
  if (!warn && it && it.k === 'mine' && it.open) warn = 'defuse';
  return { ok: true, cells, warn };
}

/* 한 턴 진행. mv: 0~7 또는 'w'(대기). 일어난 일을 차례대로 돌려준다. */
export function play(s, card, mv) {
  if (s.fin) return [];
  const ev = [], add = (t, c, pts = 0, x = {}) => { s.score = Math.max(0, s.score + pts); ev.push({ t, c, pts, ...x }); };
  if (mv !== 'w' && mv != null) {
    const p = path(s.pos, card, +mv);
    if (p.ok) for (let i = 0; i < p.cells.length; i++) {
      const c = p.cells[i], end = i === p.cells.length - 1, it = s.item[c];
      s.pos = c; s.trail.push(c); ev.push({ t: 'step', c, pts: 0 });
      if (it && it.k === 'mine') {
        if (!end) { it.open = true; it.blown = true; s.seen[c] = 1; add('boom', c); s.fin = 'boom'; break; }
        s.item[c] = null; s.got.defuse++; add('defuse', c, PTS.defuse);
      }
      s.seen[c] = 1;
      if (s.weed[c]) { s.weed[c] = false; s.got.weed++; add('weed', c, PTS.weed); }
      if (it && it.k === 'animal') { s.item[c] = null; s.got.animal++; s.kinds[it.s] = 1; add('animal', c, PTS.animal, { s: it.s });
        if (!s.trio && Object.keys(s.kinds).length >= 3) { s.trio = true; add('trio', c, PTS.trio); } }
      if (it && it.k === 'trash') { s.item[c] = null; s.got.trash++; add('trash', c, PTS.trash, { s: it.s }); if (s.got.trash % 3 === 0) add('trash3', c, PTS.trash3); }
      if (it && (it.k === 'nest' || it.k === 'flower')) { s.item[c] = null; s.got.hurt++; add(it.k, c, PTS[it.k]); }
      if (it && it.k === 'solar') { s.item[c] = null; s.bat++; add('solar', c); }
      if (c === s.base && canHome(s)) { add('home', c, PTS.home); s.fin = 'home'; break; }
      if (it && it.k === 'mud') { add('mud', c); break; }
    }
  }
  if (!s.fin) { s.bat--; if (s.bat <= 0) { s.fin = 'battery'; add('battery', s.pos); } }
  if (!s.fin && s.turn % SPREAD_EVERY === 0) spread(s, ev);
  s.turn++;
  if (s.fin) { s.gross = s.score; const w = weedsLeft(s); if (w) add('left', s.pos, w * PTS.left, { n: w }); }
  s.last = ev; return ev;
}
function spread(s, ev) {
  const r = rng(s.seed ^ (s.turn * 7919)), src = shuffle(s.weed.map((w, i) => w ? i : -1).filter(i => i >= 0), r), cells = [];
  for (const c of src) { if (cells.length >= SPREAD_N) break;
    // 숨은 지뢰 칸은 빈칸처럼 다뤄야 번지는 모양으로 지뢰가 들통나지 않는다
    const to = shuffle(side(c).filter(i => !s.weed[i] && i !== s.pos && i !== s.base && (!s.item[i] || (s.item[i].k === 'mine' && !s.item[i].open))), r)[0];
    if (to != null) { s.weed[to] = true; cells.push(to); } }
  if (cells.length) ev.push({ t: 'spread', c: s.pos, pts: 0, cells });
}

/* 저장된 수순(moves = {t1: 3, t2: 'w', …})으로 지금 상태를 다시 만든다. 지난 턴에 안 냈으면 대기로 친다. */
export function replay(mapSeed, cards, moves, turn, closed = false) {
  const s = init(mapSeed); moves = moves || {};
  for (let t = 1; t <= turn && !s.fin; t++) { const m = moves['t' + t]; if (t === turn && !closed && m == null) break; play(s, cards[t - 1], m == null ? 'w' : m); }
  return s;
}

/* 지도 고르기용 자동 탐사: 보이는 것과 숫자로 추리해 조심스럽게 움직인다 */
export function bot(seed, cards) {
  const s = init(seed);
  for (let t = 0; !s.fin; t++) {
    let best = -0.5, mv = 'w'; const risk = {};
    for (let c = 0; c < N * N; c++) if (!s.seen[c] && (!s.item[c] || !s.item[c].open)) risk[c] = s.item[c] && s.item[c].k !== 'mine' ? 0 : 0.12;
    for (const k of Object.keys(s.seen)) { const a = around(+k).filter(i => risk[i]); const h = hint(s, +k) - around(+k).filter(i => s.item[i] && s.item[i].open && s.item[i].k === 'mine').length;
      for (const i of a) risk[i] = h <= 0 ? 0 : Math.max(risk[i], h / a.length); }
    for (let o = 0; o < 8; o++) { const p = preview(s, cards[t], o); if (!p.ok || p.warn === 'boom') continue; let v = 0;
      p.cells.forEach((c, i) => { const it = s.item[c], end = i === p.cells.length - 1; if (s.weed[c]) v += 3;
        if (it) v += it.k === 'animal' ? 5 : it.k === 'trash' ? 1.7 : it.k === 'solar' ? 3 : it.k === 'nest' || it.k === 'flower' ? -3 : it.k === 'mine' && it.open && end ? 6 : 0;
        if (!s.seen[c]) v += 0.2; if (risk[c]) v += end ? risk[c] * 6 : -risk[c] * 30; if (c === s.base && canHome(s)) v += 5 - s.bat * 1.5; });
      if (v > best) { best = v; mv = o; } }
    play(s, cards[t], mv);
  }
  return s;
}
/* n명에게 줄, 자동 탐사 점수가 서로 비슷한 지도 씨앗 */
export function fairSeeds(n, cards, seed, level = 1) {
  const r = rng(seed), list = [];
  const need = Math.max(60, n * 7);
  for (let i = 0; i < need * 3 && list.length < need; i++) { const k = Math.floor(r() * 2 ** 28) * 4 + level, s = bot(k, cards); if (s.fin !== 'boom') list.push([k, s.score]); }
  list.sort((a, b) => a[1] - b[1]);
  const from = Math.max(0, Math.floor((list.length - n) / 2));
  return shuffle(list.slice(from, from + n).map(a => a[0]), r);
}
