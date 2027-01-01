/* 네 등 잇기 규칙. 4×4. 등 번호 0~15의 네 자리 이진수가 색·모양·크기·꽃무늬다.
   차례인 사람은 hand(건네받은 등)가 있으면 놓고, 놓은 뒤에는 상대에게 줄 등을 고른다. */
export const TRAITS = [['붉은 등', '푸른 등'], ['둥근 등', '네모난 등'], ['큰 등', '작은 등'], ['꽃무늬 등', '무늬 없는 등']];
export const LINES = [0, 1, 2, 3].flatMap(i => [[0, 1, 2, 3].map(j => i * 4 + j), [0, 1, 2, 3].map(j => j * 4 + i)]).concat([[0, 5, 10, 15], [3, 6, 9, 12]]);
export const init = first => ({ b: Array(16).fill(-1), hand: -1, turn: first, n: 0, last: null, end: null });
export const pool = s => Array.from({ length: 16 }, (_, i) => i).filter(i => i !== s.hand && !s.b.includes(i));
/* 같은 점이 있는 줄. 없으면 null */
export function found(b) {
  for (const line of LINES) { const v = line.map(i => b[i]); if (v.includes(-1)) continue;
    const all = v.reduce((a, x) => a & x, 15), none = v.reduce((a, x) => a & ~x, 15);
    for (let t = 0; t < 4; t++) if ((all >> t) & 1) return { line, what: TRAITS[t][1] }; else if ((none >> t) & 1) return { line, what: TRAITS[t][0] }; }
  return null;
}
export function play(s, seat, mv) {
  if (!s || s.end || !mv || seat !== s.turn) return null;
  const t = JSON.parse(JSON.stringify(s));
  if (s.hand < 0) { if (!Number.isInteger(mv.give) || !pool(s).includes(mv.give)) return null; t.hand = mv.give; t.turn = 1 - seat; t.last = { ...(s.last || {}), seat, give: mv.give }; }
  else {
    if (!Number.isInteger(mv.put) || s.b[mv.put] !== -1) return null;
    t.b[mv.put] = s.hand; t.hand = -1; t.last = { seat, put: mv.put };
    const f = found(t.b); if (f) t.end = { win: seat, why: 'line', ...f }; else if (!t.b.includes(-1)) t.end = { win: -1, why: 'draw' };
  }
  t.n++; return t;
}
