/* 미역의 불음 — 규칙 엔진 (화면과 무관, 순수 계산)
   칸 값: 0 부서진 칸 / 1~5 물 / 11~15 불린 미역 / 99 말린 미역(가운데)
   카드 값: 요리(0~3)*10 + 숫자(1~7) */
export const SIZE = 7, CENTER = 24, HAND = 3, GROW = 2, GOAL = 10, MAX = 7, MEAL = 4, BITES = 2, OLD = 5, RV = 3;
export const DISHES = ['미역국', '미역무침', '미역볶음', '이웃 나눔'];
/* age: 몇 턴마다 방치된 미역(가장 작은 것) 한 칸이 1 커지는가. 0이면 안 커짐. 최대 OLD */
export const LEVELS = {
  mild: { name: '순한맛', limit: 50, age: 0, desc: '미역 50이면 패배' },
  normal: { name: '보통맛', limit: 40, age: 0, desc: '미역 40이면 패배' },
  hot: { name: '매운맛', limit: 45, age: 2, desc: '45이면 패배, 방치한 미역이 커짐' },
};

export const NB = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const r = Math.floor(i / SIZE), c = i % SIZE, o = [];
  if (r) o.push(i - SIZE); if (c < SIZE - 1) o.push(i + 1); if (r < SIZE - 1) o.push(i + SIZE); if (c) o.push(i - 1);
  return o;
});
const DIST = i => Math.abs(Math.floor(i / SIZE) - 3) + Math.abs(i % SIZE - 3);
export const isWater = v => v >= 1 && v <= OLD;
export const isSea = v => v >= 11 && v <= 10 + OLD;
export const dishOf = c => Math.floor(c / 10);
export const numOf = c => c % 10;
/* 1은 물 3칸, 2는 2칸, 3은 1칸을 부순다 */
export const drainOf = c => Math.max(0, 4 - numOf(c));
export const hasDrain = c => drainOf(c) > 0;
export const total = cells => cells.reduce((a, v) => a + (isSea(v) ? v - 10 : 0), 0);
export const front = cells => { const o = []; cells.forEach((v, i) => { if (isWater(v) && NB[i].some(j => cells[j] > 10)) o.push(i); }); return o; };
/* 불어날 물: 숫자가 큰 것부터, 같으면 가운데에서 가까운 것부터, 그다음 왼쪽 위부터 */
export const nextGrow = (cells, wet = []) => front(cells).filter(i => !wet.includes(i)).sort((a, b) => cells[b] - cells[a] || DIST(a) - DIST(b) || a - b).slice(0, GROW);

function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* 잘 둬도 초반에 바로 지는 배치면 다시 섞는다 (규칙과 난이도는 그대로, 억울한 시작만 거름) */
const FAIR = 5;
export function newGame(n, level, rnd = Math.random, first = 0) {
  let g; for (let i = 0; i < 40; i++) { g = deal(n, level, rnd, first); if (fair(g, rnd) && fair(g, rnd)) break; }
  return g;
}
function fair(g, rnd) {
  while (g.count < FAIR && !g.end) g = move(g, botMove(g, rnd));
  return !g.end || g.end === 'win';
}
function deal(n, level, rnd, first) {
  const L = LEVELS[level]; let cells, t;
  do { // 시작 미역은 늘 28~32
    const w = shuffle([1, 2, 3, 4].flatMap(v => Array(12).fill(v)), rnd);
    cells = Array.from({ length: SIZE * SIZE }, (_, i) => i === CENTER ? 99 : w.pop() + (DIST(i) <= 2 ? 10 : 0)); t = total(cells);
  } while (t < 28 || t > 32);
  const deck = shuffle([0, 1, 2, 3].flatMap(d => Array.from({ length: MAX }, (_, k) => d * 10 + k + 1)), rnd);
  const hands = Array.from({ length: n }, () => deck.splice(-HAND));
  return settle({ rv: RV, n, level, limit: L.limit, age: L.age, cells, deck, hands, turn: first, step: 'play', jam: false, last: -1, phase: 'cook', bites: 0, count: 0, act: null, end: null });
}

/* 낼 수 있는 카드인가 */
export function playable(g, card) {
  if (dishOf(card) === g.last) return false;
  const sea = g.cells.filter(isSea).map(v => v - 10), v = numOf(card);
  if (g.phase === 'bite') return canSum(sea, v);
  return sea.some(x => x <= v) || hasDrain(card);
}
function canSum(xs, t) { const s = new Set([0]); for (const x of xs) for (const a of [...s]) if (a + x <= t) s.add(a + x); return s.has(t); }

/* 이 수가 맞는지 검사. 문제가 없으면 null, 있으면 까닭 */
export function check(g, card, eat, drain = []) {
  if (g.end) return '끝난 판이에요';
  if (g.step === 'draw') return '먼저 카드를 뽑아요';
  if (!g.hands[g.turn].includes(card)) return '손에 없는 카드예요';
  if (dishOf(card) === g.last) return '방금 나온 요리예요';
  if (new Set(eat).size !== eat.length || eat.some(i => !isSea(g.cells[i]))) return '미역만 덜어낼 수 있어요';
  const sum = eat.reduce((a, i) => a + g.cells[i] - 10, 0), v = numOf(card);
  if (sum > v) return `${v}까지만 되돌릴 수 있어요`;
  if (g.phase === 'bite') return sum === v ? null : `마지막 한 입은 ${v}에 딱 맞춰야 해요`;
  if (hasDrain(card)) {
    const f = front(g.cells), need = Math.min(drainOf(card), f.length);
    if (new Set(drain).size !== drain.length || drain.some(i => !f.includes(i)) || drain.length > need) return '미역에 닿은 물만 부술 수 있어요';
    if (drain.length < need) return `부술 물 ${need - drain.length}칸 더 골라요`;
  } else if (!eat.length) return '되돌릴 미역을 골라요';
  return null;
}

/* 요리 → 물 부수기 → 방치된 미역 자라기 → 불어나기까지 한 뒤의 칸 (미리보기에도 씀)
   덜어낸 미역은 같은 숫자의 물로 돌아가고, 그 물은 이번 턴에는 다시 불지 않는다 */
export function after(g, card, eat, drain = []) {
  const cells = g.cells.slice(), cook = g.phase === 'cook';
  for (const i of eat) cells[i] = cook ? cells[i] - 10 : 0;
  if (!cook) return { cells, grow: [], old: [] };
  for (const i of drain) if (isWater(cells[i])) cells[i] = 0;
  const old = g.age && (g.count + 1) % g.age === 0 ? cells.map((v, i) => i).filter(i => isSea(cells[i]) && cells[i] < 10 + OLD).sort((a, b) => cells[a] - cells[b] || DIST(a) - DIST(b) || a - b).slice(0, 1) : [];
  for (const i of old) cells[i]++;
  const grow = nextGrow(cells, eat);
  for (const i of grow) cells[i] += 10;
  return { cells, grow, old };
}

export function play(g0, card, eat, drain = []) {
  const why = check(g0, card, eat, drain); if (why) throw new Error(why);
  const g = JSON.parse(JSON.stringify(g0)), p = g.turn, before = total(g.cells);
  const r = after(g, card, eat, drain);
  g.act = { p, card, eat: eat.map(i => [i, g.cells[i]]), drain: g.phase === 'cook' ? drain.map(i => [i, g.cells[i]]) : [], grow: r.grow, old: r.old, bite: g.phase === 'bite', from: before, to: total(r.cells) };
  g.cells = r.cells; g.last = dishOf(card); g.count++;
  g.hands[p].splice(g.hands[p].indexOf(card), 1);
  if (g.phase === 'bite') g.bites--;
  return settle(next(g));
}
export function pass(g0) {
  if (g0.end || g0.phase !== 'bite' || g0.step === 'draw') throw new Error('지금은 넘길 수 없어요');
  const g = JSON.parse(JSON.stringify(g0)); const t = total(g.cells);
  g.act = { p: g.turn, pass: true, eat: [], drain: [], grow: [], old: [], from: t, to: t };
  g.bites--; g.count++;
  return settle(next(g));
}
/* 차례 넘기기: 손패가 3장보다 적고 더미가 남았으면 뽑기부터 */
function next(g) { g.turn = (g.turn + 1) % g.n; g.step = g.deck.length && g.hands[g.turn].length < HAND ? 'draw' : 'play'; return g; }
export function draw(g0) {
  if (g0.end || g0.step !== 'draw') throw new Error('지금은 뽑을 수 없어요');
  const g = JSON.parse(JSON.stringify(g0)); g.hands[g.turn].push(g.deck.pop()); g.step = 'play';
  return settle(g);
}
/* 낼 카드가 없을 때(jam) 스스로 끝내기 */
export function giveUp(g0) {
  if (g0.end || !g0.jam) throw new Error('아직 낼 수 있는 카드가 있어요');
  return end(JSON.parse(JSON.stringify(g0)), 'stuck');
}
export const move = (g, m) => m.draw ? draw(g) : m.quit ? giveUp(g) : m.pass ? pass(g) : play(g, m.card, m.eat, m.drain);
function settle(g) {
  const t = total(g.cells);
  if (g.phase === 'cook') {
    if (t >= g.limit) return end(g, 'over');
    if (t <= GOAL) { g.phase = 'bite'; g.bites = BITES; }
  }
  g.jam = false;
  if (g.phase === 'bite') return (t <= MEAL || g.bites <= 0) ? end(g, 'win') : g;
  if (!g.hands.some(h => h.length)) return end(g, 'cards');
  g.jam = g.step === 'play' && !g.hands[g.turn].some(c => playable(g, c));
  return g;
}
function end(g, why) { g.end = why; return g; }

/* 자리를 비운 사람 대신 두기 + 모의실험용 */
export function botMove(g, rnd = Math.random) {
  if (g.step === 'draw') return { draw: true };
  if (g.jam) return { quit: true };
  const sea = g.cells.map((v, i) => [i, v - 10]).filter(([i]) => isSea(g.cells[i])), t = total(g.cells);
  const cards = g.hands[g.turn].filter(c => playable(g, c));
  if (g.phase === 'bite') {
    let best = null;
    for (const c of cards) { const left = t - numOf(c); if (left < MEAL) continue; if (!best || left < best.left) best = { c, left }; }
    if (!best) return { pass: true };
    return { card: best.c, eat: pickSum(sea, numOf(best.c)), drain: [] };
  }
  let best = null; const f = front(g.cells), nx = g.hands[(g.turn + 1) % g.n];
  for (const c of cards) {
    const subs = new Map(), need = Math.min(drainOf(c), f.length);
    for (let k = 0; k < 16; k++) { let s = 0; const o = []; for (const [i, x] of shuffle(sea.slice(), rnd)) if (s + x <= numOf(c)) { s += x; o.push(i); } o.sort((a, b) => a - b); if (o.length || hasDrain(c)) subs.set(o.join(), o); }
    for (const o of subs.values()) for (const w of need ? f : [null]) {
      const dr = need ? [w, ...f.filter(x => x !== w).sort((a, b) => g.cells[b] - g.cells[a])].slice(0, need) : [];
      const r = after(g, c, o, dr), s = total(r.cells), d = dishOf(c), mine = g.n === 1 ? nx.filter(x => x !== c) : nx;
      let sc = s >= g.limit ? 1e6 : s <= GOAL ? -1e3 + Math.abs(s - MEAL) : s + .35 * r.cells.reduce((a, v) => a + (isWater(v) ? v : 0), 0) + .5 * nextGrow(r.cells).reduce((a, i) => a + r.cells[i], 0);
      if (mine.length && mine.every(x => dishOf(x) === d)) sc += 60; // 다음 사람이 막히지 않게
      if (!best || sc < best.sc) best = { sc, card: c, eat: o, drain: dr };
    }
  }
  return best;
}
export function pickSum(sea, t) {
  const go = (k, left) => { if (!left) return []; for (let i = k; i < sea.length; i++) if (sea[i][1] <= left) { const r = go(i + 1, left - sea[i][1]); if (r) return [sea[i][0], ...r]; } return null; };
  return go(0, t);
}

/* 끝났을 때 받는 칭호 */
export function verdict(g) {
  const t = total(g.cells), n = MEAL;
  if (g.end === 'over') return { rank: 0, title: '미역이 집을 삼켰다', text: '문틈으로 초록빛이 새어 나온다. 이제 이 집의 주인은 미역이다.' };
  if (g.end === 'stuck') return { rank: 0, title: '메뉴 고갈의 밤', text: '낼 수 있는 요리가 없다. 방금 그 요리를 또? 그럴 순 없었다.' };
  if (g.end === 'cards') return { rank: 0, title: '요리사 전원 탈진', text: '카드가 다 떨어졌다. 미역은 아직 배가 고프지 않다.' };
  if (t === n) return { rank: 5, title: '미역 계량의 신', text: '딱 4인분, 완벽한 저녁 한 끼. 고대의 존재도 고개를 끄덕이고 다시 잠들었다.' };
  if (t === 0) return { rank: 1, title: '미역국에 미역이 없다', text: '국물만 남았다. 세상은 구했지만 저녁은 구하지 못했다.' };
  if (t < n) return { rank: 2, title: '누군가는 맨밥', text: `미역이 ${n - t}인분 모자란다. 가위바위보가 시작됐다.` };
  if (t <= n + 2) return { rank: 4, title: '한 그릇 더!', text: '조금 넉넉하다. 누가 더 먹을지는 이미 정해져 있다.' };
  return { rank: 3, title: '내일도 미역국', text: '모레도. 어쩌면 글피도.' };
}
