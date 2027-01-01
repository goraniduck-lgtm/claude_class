import assert from 'node:assert/strict';
import * as E from '../games/wall-engine.js';
const S = o => ({ ...E.init(0), ...o }), has = (ms, r, c) => ms.some(m => m[0] === r && m[1] === c);
let s = E.init(0);
assert.equal(E.moves(s).length, 3, '처음엔 세 방향');
assert.equal(E.play(s, 1, { to: [1, 4] }), null, '남의 차례에는 못 둔다');
assert.equal(E.play(s, 0, { to: [6, 4] }), null, '두 칸은 못 간다');
assert.equal(E.play(s, 0, { wall: 'x' }), null); assert.equal(E.play(s, 0, { wall: 'h80' }), null);
// 담: 네 칸 모두 막히는지
s = S({ p: [[4, 4], [0, 0]], walls: ['h340'] });
assert(!has(E.moves(s), 3, 4)); s.p[0] = [4, 5]; assert(!has(E.moves(s), 3, 5)); s.p[0] = [4, 3]; assert(has(E.moves(s), 3, 3));
s = S({ p: [[4, 4], [0, 0]], walls: ['v340'] }); assert(!has(E.moves(s), 4, 5)); s.p[0] = [3, 5]; assert(!has(E.moves(s), 3, 4)); s.p[0] = [5, 4]; assert(has(E.moves(s), 5, 5));
// 겹침·엇갈림
s = S({ walls: ['h440'] });
for (const w of ['h44', 'h43', 'h45', 'v44']) assert.match(E.wallProblem(s, w), /겹쳐/); 
for (const w of ['h42', 'h46', 'v34', 'v54', 'v43']) assert.equal(E.wallProblem(s, w), null, w);
// 뛰어넘기
s = S({ p: [[4, 4], [3, 4]] }); assert(has(E.moves(s), 2, 4) && !has(E.moves(s), 3, 3) && E.moves(s).length === 4);
s.walls = ['h240']; assert(!has(E.moves(s), 2, 4) && has(E.moves(s), 3, 3) && has(E.moves(s), 3, 5));
s = S({ p: [[1, 4], [0, 4]] }); assert(has(E.moves(s), 0, 3) && has(E.moves(s), 0, 5), '판 끝에서도 옆으로');
// 완전히 막기 금지
s = S({ p: [[8, 0], [0, 4]], walls: ['v700'] }); assert.match(E.wallProblem(s, 'h60'), /완전히/, '상대든 나든 가둘 수 없다');
s = S({ turn: 1, p: [[8, 0], [0, 4]], walls: ['v700'] }); assert.match(E.wallProblem(s, 'h60'), /완전히/);
s = S({ left: [0, 10] }); assert.match(E.wallProblem(s, 'h00'), /다 썼/);
// 도착
s = S({ p: [[1, 0], [5, 5]] }); s = E.play(s, 0, { to: [0, 0] }); assert.deepEqual(s.end, { win: 0, why: 'goal' }); assert.equal(E.play(s, 1, { to: [6, 5] }), null);
// 아무렇게나 300판: 둘 곳이 없거나 갇히는 일이 없어야 한다
let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n; let done = 0;
for (let g = 0; g < 300; g++) { s = E.init(g % 2);
  for (let i = 0; i < 3000 && !s.end; i++) { const ms = E.moves(s); assert(ms.length, '둘 곳 없음');
    let mv = { to: ms[rnd(ms.length)] }; if (s.left[s.turn] && rnd(2)) { const w = 'hv'[rnd(2)] + rnd(8) + rnd(8); if (!E.wallProblem(s, w)) mv = { wall: w }; }
    const t = E.play(s, s.turn, mv); assert(t); assert(t.p[0].join() !== t.p[1].join(), '겹침'); s = t; }
  if (s.end) done++; }
assert(done > 290); console.log('담벼락 규칙 통과 · 무작위', done, '/ 300판 끝남');
