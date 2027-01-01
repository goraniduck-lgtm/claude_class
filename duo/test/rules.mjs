import assert from 'node:assert/strict';
import * as D from '../games/dokkaebi-engine.js'; import * as T from '../games/tal-engine.js'; import * as L from '../games/lantern-engine.js'; import * as W from '../games/tower-engine.js';
let seed = 11; const rnd = n => (seed = (seed * 48271) % 2147483647) % n, pick = a => a[rnd(a.length)];
function many(name, E, choose, n = 400) { const why = {}; let len = 0; for (let g = 0; g < n; g++) { let s = E.init(g % 2), i = 0; while (!s.end && i++ < 4000) { const [seat, mv] = choose(s); const t = E.play(JSON.parse(JSON.stringify(s)), seat, mv); assert(t, name + ' ' + JSON.stringify(mv)); s = t; } assert(s.end, name + ' 안 끝남'); len += s.n; why[s.end.why] = (why[s.end.why] || 0) + 1; assert.equal(E.play(s, s.turn, choose(s)?.[1]), null); } console.log(name, '통과', why, '평균', Math.round(len / n) + '수'); return why; }

// 도깨비 속셈
let s = D.init(0); assert.equal(D.play(s, 0, { set: 'gggggbbb' }), null); assert.equal(D.play(s, 0, { id: 0, to: [3, 1] }), null, '고르기 전엔 못 움직임');
s = D.play(s, 1, { set: 'bbbbgggg' }); assert(!D.active(s, 1) && D.active(s, 0)); assert.equal(D.play(s, 1, { set: 'ggggbbbb' }), null); s = D.play(s, 0, { set: 'ggggbbbb' });
assert(D.active(s, 0) && !D.active(s, 1)); assert.equal(D.play(s, 0, { id: 8, to: [2, 1] }), null, '남의 것'); assert.equal(D.play(s, 0, { id: 4, to: [4, 1] }), null, '내 편 위');
const d = JSON.parse(JSON.stringify(s)); d.g[0].p = [0, 0]; assert.equal(D.play(d, 0, { id: 0, exit: true }).end.win, 0); d.g[4].p = [0, 5]; assert.equal(D.play(d, 0, { id: 4, exit: true }), null, '심술은 못 나감');
d.g[1].p = [5, 0]; assert(!D.canExit(d, 1), '우리 쪽 구석은 출구가 아님');
const e = JSON.parse(JSON.stringify(s)); e.g.filter(g => g.o === 1 && g.k === 'b').slice(1).forEach(g => { g.p = null; }); const bad = e.g.findIndex(g => g.o === 1 && g.k === 'b' && g.p); e.g[bad].p = [3, 1]; assert.deepEqual(D.play(e, 0, { id: 0, to: [3, 1] }).end, { win: 1, why: 'bad' }, '심술을 다 잡으면 진다');
const all = (s, f) => s.g.flatMap((g, i) => (g.o === s.turn ? f(i) : []));
const y = many('도깨비 속셈', D, s => { if (!(s.ready[0] && s.ready[1])) return [s.ready[0] ? 1 : 0, { set: pick(['ggggbbbb', 'gbgbgbgb', 'bbbbgggg']) }]; const ex = all(s, i => (D.canExit(s, i) ? [{ id: i, exit: true }] : [])); return [s.turn, ex[0] || pick(all(s, i => D.moves(s, i).map(to => ({ id: i, to })))) || {}]; }); assert(y.exit && y.good && y.bad);

// 탈춤 대결
assert.equal(new Set(T.CARDS.map(c => JSON.stringify([...c[1]].sort()))).size, 16, '춤사위가 모두 다름'); for (const c of T.CARDS) assert(c[1].some(m => m[0] < 0), c[0] + ' 앞으로 갈 수 있음');
s = T.init(0); s.hand = [[1, 0], [2, 3]]; s.mid = 4; assert.deepEqual(T.moves(s, 2, 1), [[2, 2]]); assert.deepEqual(T.moves(s, 7, 1), [[2, 2]], '자리 1은 거꾸로');
assert.equal(T.play(s, 0, { card: 2, id: 2, to: [3, 1] }), null, '남의 카드'); let t = T.play(s, 0, { card: 1, id: 2, to: [2, 2] }); assert.deepEqual([t.hand[0], t.mid, t.turn], [[4, 0], 1, 1], '낸 카드는 가운데로, 가운데는 내 손으로');
s.p[7] = [2, 2]; assert.deepEqual(T.play(s, 0, { card: 1, id: 2, to: [2, 2] }).end, { win: 0, why: 'big' }); s.p[7] = [1, 0]; s.p[2] = [2, 2]; assert.deepEqual(T.play(s, 0, { card: 1, id: 2, to: [0, 2] }).end, { win: 0, why: 'gate' });
s.p[2] = [3, 0]; s.p[3] = [2, 2]; assert.equal(T.play(s, 0, { card: 1, id: 3, to: [0, 2] }).end, null, '작은탈은 문에 가도 안 끝남'); assert.equal(T.play(s, 0, { card: 1, pass: true }), null);
many('탈춤 대결', T, s => { const a = s.hand[s.turn].flatMap(k => s.p.flatMap((p, i) => (p && T.owner(i) === s.turn ? T.moves(s, i, k).map(to => ({ card: k, id: i, to })) : []))); return [s.turn, a.length ? pick(a) : { card: s.hand[s.turn][0], pass: true }]; });

// 네 등 잇기
s = L.init(0); assert.equal(L.play(s, 0, { put: 0 }), null); s = L.play(s, 0, { give: 3 }); assert.equal(s.turn, 1); assert.equal(L.play(s, 1, { give: 4 }), null); s = L.play(s, 1, { put: 5 }); assert.equal(s.turn, 1, '놓은 사람이 다음 등을 고름'); assert.equal(L.play(s, 1, { give: 3 }), null);
const b = Array(16).fill(-1); [0, 5, 10, 15].forEach((c, i) => { b[c] = [1, 3, 5, 9][i]; }); assert.equal(L.found(b).what, '푸른 등'); b[15] = 8; assert.equal(L.found(b), null); [0, 5, 10, 15].forEach((c, i) => { b[c] = [0, 2, 4, 8][i]; }); assert.equal(L.found(b).what, '붉은 등');
const z = many('네 등 잇기', L, s => [s.turn, s.hand < 0 ? { give: pick(L.pool(s)) } : { put: pick(s.b.flatMap((x, i) => (x < 0 ? [i] : []))) }], 2000); assert(z.line);
// 비기는 판이 실제로 비김으로 끝나는지
let draws = 0; for (let i = 0; i < 3e5 && !draws; i++) { const a = [...Array(16).keys()]; for (let k = 15; k; k--) { const j = rnd(k + 1); [a[k], a[j]] = [a[j], a[k]]; } if (!L.found(a)) { const x = L.init(0); x.b = a.slice(); x.hand = a[15]; x.b[15] = -1; assert.equal(L.play(x, 0, { put: 15 }).end.why, 'draw'); draws++; } } assert(draws, '비긴 배치를 못 찾음');

// 돌탑 오르기
s = W.init(1); const seq = []; for (const p of [[0, 0], [0, 1], [4, 4], [4, 3]]) { seq.push(s.turn); s = W.play(s, s.turn, { place: p }); } assert.deepEqual(seq, [1, 1, 0, 0]); assert.equal(s.turn, 1);
assert.equal(W.play(s, 1, { w: 2, to: [1, 0] }), null, '쌓기까지 해야 함'); t = W.play(s, 1, { w: 2, to: [1, 0], build: [0, 0] }); assert(t && t.h[0] === 1, '떠난 자리에도 쌓기'); assert.equal(W.play(s, 1, { w: 2, to: [1, 0], build: [0, 1] }), null, '사람 있는 칸');
s.h[5] = 2; assert(!W.moves(s, 2).some(p => p[0] === 1 && p[1] === 0), '두 층은 못 오름'); s.h[0] = 2; s.h[5] = 3; assert.equal(W.play(s, 1, { w: 2, to: [1, 0] }).end.why, 'top'); s.h[5] = 4; assert(!W.moves(s, 2).some(p => p[0] === 1 && p[1] === 0));
const q = many('돌탑 오르기', W, s => { if (W.placing(s)) return [s.turn, { place: pick(W.free(s)) }]; const a = [0, 1].flatMap(k => W.moves(s, s.turn * 2 + k).map(to => ({ w: s.turn * 2 + k, to }))); const m = a.length && pick(a); if (!m) return [s.turn, {}]; if (s.h[m.to[0] * 5 + m.to[1]] !== 3) m.build = pick(W.builds(s, m.w, m.to)); return [s.turn, m]; }); assert(q.top);
