// 규칙 검사 + 승률 모의실험: node miyeok/test/sim.mjs [판 수]
import assert from 'node:assert/strict';
import * as E from '../engine.js';
const N = +process.argv[2] || 400;
const rnd = Math.random;
const rand = g => { if (g.step === 'draw') return { draw: true }; if (g.jam) return { quit: true }; // 아무렇게나 두기
  const cs = g.hands[g.turn].filter(c => E.playable(g, c));
  if (g.phase === 'bite') return { pass: true };
  const c = cs[Math.floor(rnd() * cs.length)], f = E.front(g.cells); let sum = 0; const eat = [];
  for (const i of g.cells.map((_, i) => i).sort(() => rnd() - .5)) if (E.isSea(g.cells[i]) && sum + g.cells[i] - 10 <= E.numOf(c)) { sum += g.cells[i] - 10; eat.push(i); }
  return { card: c, eat, drain: f.sort(() => rnd() - .5).slice(0, E.drainOf(c)) };
};
for (const lv of Object.keys(E.LEVELS)) for (let n = 1; n <= 4; n++) for (const mode of ['막', '생각']) {
  const t = {}; let turns = 0;
  for (let k = 0; k < N; k++) {
    let g = E.newGame(n, lv, rnd);
    while (!g.end) {
      const m = mode === '막' ? rand(g) : E.botMove(g, rnd), b = E.total(g.cells);
      const h = E.move(g, m); if (m.draw || m.quit) { assert.equal(E.total(h.cells), b); g = h; continue; }
      const a = h.act; // 미역 양 장부가 맞는지, 카드 28장이 그대로인지
      assert.equal(E.total(h.cells), b - a.eat.reduce((x, [, v]) => x + v - 10, 0) + a.grow.reduce((x, i) => x + h.cells[i] - 10, 0) + a.old.length);
      const holes = x => x.cells.filter(v => !v).length; // 요리로는 칸이 부서지지 않는다
      if (!a.bite && !a.pass) assert.equal(holes(h) - holes(g), a.drain.length);
      assert.ok(h.deck.length + h.hands.flat().length <= 28 && a.grow.length <= E.GROW);
      g = h;
    }
    turns += g.count; const v = g.end === 'win' ? E.verdict(g).title : '패배:' + g.end; t[v] = (t[v] || 0) + 1;
  }
  const pc = x => Math.round(x * 100 / N); const win = Object.entries(t).filter(([k]) => !k.startsWith('패배')).reduce((a, [, v]) => a + v, 0);
  console.log(lv, n + '인', mode, '승률', pc(win), '턴', (turns / N).toFixed(1), JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, pc(v)]))));
}
