/* 돌탑 오르기 규칙. 5×5. 일꾼 0·1은 자리 0, 2·3은 자리 1. h는 층수(4 = 지붕) */
export const N = 5;
export const init = first => ({ h: Array(25).fill(0), w: [null, null, null, null], first, turn: first, n: 0, last: null, end: null });
export const placing = s => s.w.some(x => !x);
export const owner = i => (i < 2 ? 0 : 1);
const around = ([r, c]) => [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => [r + a, c + b])).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && (a !== r || b !== c));
const taken = (w, [r, c]) => w.some(x => x && x[0] === r && x[1] === c);
const H = (s, [r, c]) => s.h[r * N + c];
const has = (l, p) => Array.isArray(p) && l.some(x => x[0] === p[0] && x[1] === p[1]);
export const moves = (s, i) => (s.w[i] ? around(s.w[i]).filter(p => !taken(s.w, p) && H(s, p) < 4 && H(s, p) <= H(s, s.w[i]) + 1) : []);
export const builds = (s, i, to) => { const w = s.w.map((x, j) => (j === i ? to : x)); return around(to).filter(p => !taken(w, p) && H(s, p) < 4); };
export const free = s => Array.from({ length: 25 }, (_, i) => [Math.floor(i / N), i % N]).filter(p => !taken(s.w, p));
export function play(s, seat, mv) {
  if (!s || s.end || !mv || seat !== s.turn) return null;
  const t = JSON.parse(JSON.stringify(s));
  if (placing(s)) {
    if (!has(free(s), mv.place)) return null; const i = [0, 1].map(k => seat * 2 + k).find(k => !s.w[k]); t.w[i] = [mv.place[0], mv.place[1]]; t.last = { seat, place: t.w[i] };
    const k = t.w.filter(Boolean).length; t.turn = k < 2 || k === 4 ? s.first : 1 - s.first;
  } else {
    if (!Number.isInteger(mv.w) || owner(mv.w) !== seat || !s.w[mv.w] || !has(moves(s, mv.w), mv.to)) return null;
    t.last = { seat, from: s.w[mv.w], w: mv.w }; t.w[mv.w] = [mv.to[0], mv.to[1]];
    if (H(s, mv.to) === 3) t.end = { win: seat, why: 'top' };
    else { if (!has(builds(s, mv.w, mv.to), mv.build)) return null; t.h[mv.build[0] * N + mv.build[1]]++; t.last.wall = true; t.last.build = [mv.build[0], mv.build[1]]; }
    t.turn = 1 - seat;
  }
  t.n++;
  if (!t.end && !placing(t) && ![0, 1].some(k => moves(t, t.turn * 2 + k).length)) t.end = { win: 1 - t.turn, why: 'stuck' };
  return t;
}
