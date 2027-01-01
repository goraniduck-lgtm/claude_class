/* 탈춤 대결 규칙. 5×5. 말 0~4는 자리 0(4행), 5~9는 자리 1(0행). 2번·7번이 큰탈.
   춤사위는 [앞뒤, 좌우]이고 앞이 -1. 자리 1은 거꾸로 본다. 이름과 움직임은 직접 정했다. */
export const N = 5;
export const CARDS = [
  ['덩실', [[-1, 0], [0, -1], [0, 1]]], ['더덩실', [[-2, 0], [1, 0]]], ['어깨춤', [[-1, -1], [-1, 1], [1, 0]]], ['깨끼춤', [[-1, -1], [-1, 1], [1, -1], [1, 1]]],
  ['왼사위', [[-1, -1], [0, -1], [1, 1]]], ['오른사위', [[-1, 1], [0, 1], [1, -1]]], ['왼돌이', [[0, -2], [-1, 1], [1, 1]]], ['오른돌이', [[0, 2], [-1, -1], [1, -1]]],
  ['까치걸음', [[-1, -2], [-1, 2], [1, 0]]], ['왼발치기', [[-1, 0], [1, 0], [0, -1]]], ['오른발치기', [[-1, 0], [1, 0], [0, 1]]], ['학춤', [[-1, 0], [1, -1], [1, 1]]],
  ['너울질', [[0, -1], [0, 1], [-1, -1], [-1, 1]]], ['큰걸음', [[-1, 0], [0, -2], [0, 2]]], ['왼비틀', [[-1, 0], [-1, -1], [0, 1], [1, 1]]], ['오른비틀', [[-1, 0], [-1, 1], [0, -1], [1, -1]]],
];
export const BIG = [2, 7];
export const gate = seat => [seat === 0 ? 0 : 4, 2]; // 상대 큰탈이 처음 있던 자리
export const init = first => { const d = CARDS.map((_, i) => i); for (let i = d.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return { p: [0, 1].flatMap(o => [0, 1, 2, 3, 4].map(c => [o ? 0 : 4, c])), hand: [[d[0], d[1]], [d[2], d[3]]], mid: d[4], turn: first, n: 0, last: null, end: null }; };
export const owner = id => (id < 5 ? 0 : 1);
export function moves(s, id, card) {
  const p = s.p[id]; if (!p) return []; const o = owner(id), k = o ? -1 : 1;
  return CARDS[card][1].map(([a, b]) => [p[0] + a * k, p[1] + b * k]).filter(([r, c]) => r >= 0 && c >= 0 && r < N && c < N && !s.p.some((q, i) => q && owner(i) === o && q[0] === r && q[1] === c));
}
export const stuck = (s, seat = s.turn) => !s.hand[seat].some(k => s.p.some((p, i) => p && owner(i) === seat && moves(s, i, k).length));
export function play(s, seat, mv) {
  if (!s || s.end || !mv || seat !== s.turn || !s.hand[seat].includes(mv.card)) return null;
  const t = JSON.parse(JSON.stringify(s));
  if (mv.pass) { if (!stuck(s)) return null; t.last = { seat, card: mv.card, pass: true }; }
  else {
    if (!Number.isInteger(mv.id) || mv.id < 0 || mv.id > 9 || owner(mv.id) !== seat || !Array.isArray(mv.to) || !moves(s, mv.id, mv.card).some(m => m[0] === mv.to[0] && m[1] === mv.to[1])) return null;
    const i = s.p.findIndex(q => q && q[0] === mv.to[0] && q[1] === mv.to[1]);
    t.last = { seat, card: mv.card, from: s.p[mv.id], cap: i >= 0 }; if (i >= 0) t.p[i] = null; t.p[mv.id] = [mv.to[0], mv.to[1]];
    const g = gate(seat); if (i === BIG[1 - seat]) t.end = { win: seat, why: 'big' }; else if (mv.id === BIG[seat] && mv.to[0] === g[0] && mv.to[1] === g[1]) t.end = { win: seat, why: 'gate' };
  }
  t.hand[seat][t.hand[seat].indexOf(mv.card)] = s.mid; t.mid = mv.card; t.turn = 1 - seat; t.n++; return t;
}
