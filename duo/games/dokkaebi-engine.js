/* 도깨비 속셈 규칙. 6×6. 자리 0은 4·5행, 자리 1은 0·1행의 1~4열에서 시작.
   도깨비 { o:주인, k:'g' 착한 | 'b' 심술 | '' 아직 안 정함, p:[행,열] | null(잡힘) | 'out'(탈출) } */
export const N = 6;
export const homes = seat => [0, 1].flatMap(i => [1, 2, 3, 4].map(c => [seat === 0 ? 4 + i : 1 - i, c]));
export const exits = seat => (seat === 0 ? [[0, 0], [0, 5]] : [[5, 0], [5, 5]]);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const on = g => Array.isArray(g.p);
export const init = first => ({ g: [0, 1].flatMap(o => homes(o).map(p => ({ o, k: '', p }))), ready: [false, false], turn: first, n: 0, last: null, end: null });
export const active = (s, seat) => !s.end && (s.ready[0] && s.ready[1] ? s.turn === seat : !s.ready[seat]);
export const at = (s, r, c) => s.g.findIndex(g => on(g) && g.p[0] === r && g.p[1] === c);
export function moves(s, id) {
  const g = s.g[id]; if (!g || !on(g)) return [];
  return [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => [g.p[0] + a, g.p[1] + b]).filter(([r, c]) => { if (r < 0 || c < 0 || r >= N || c >= N) return false; const i = at(s, r, c); return i < 0 || s.g[i].o !== g.o; });
}
export const canExit = (s, id) => { const g = s.g[id]; return !!g && on(g) && g.k === 'g' && exits(g.o).some(e => same(e, g.p)); };
export const caught = (s, seat) => { const q = s.g.filter(g => g.o !== seat && g.p === null); return { g: q.filter(x => x.k === 'g').length, b: q.filter(x => x.k === 'b').length }; };
export function play(s, seat, mv) {
  if (!s || !mv || !active(s, seat)) return null;
  const t = JSON.parse(JSON.stringify(s));
  if (!(s.ready[0] && s.ready[1])) {
    if (typeof mv.set !== 'string' || !/^[gb]{8}$/.test(mv.set) || mv.set.replace(/b/g, '').length !== 4) return null;
    t.g.filter(g => g.o === seat).forEach((g, i) => { g.k = mv.set[i]; }); t.ready[seat] = true; t.last = { seat, set: true }; return t;
  }
  const g = t.g[mv.id]; if (!g || g.o !== seat) return null;
  if (mv.exit) { if (!canExit(s, mv.id)) return null; t.last = { seat, from: g.p, exit: true }; g.p = 'out'; t.end = { win: seat, why: 'exit' }; }
  else {
    if (!Array.isArray(mv.to) || !moves(s, mv.id).some(m => same(m, mv.to))) return null;
    const i = at(t, mv.to[0], mv.to[1]); t.last = { seat, from: g.p, cap: i >= 0 ? t.g[i].k : '' };
    if (i >= 0) t.g[i].p = null; g.p = [mv.to[0], mv.to[1]];
    const k = caught(t, seat); if (k.g === 4) t.end = { win: seat, why: 'good' }; else if (k.b === 4) t.end = { win: 1 - seat, why: 'bad' };
  }
  t.turn = 1 - seat; t.n++; return t;
}
