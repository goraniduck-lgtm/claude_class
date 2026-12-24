/* 미역의 불음 — 규칙 엔진 (화면과 무관, 순수 계산)
   칸 값: 0 빈칸 / 1~4 물 / 11~14 불린 미역 / 99 말린 미역(가운데)
   카드 값: 요리(0~3)*10 + 숫자(1~7) */
export const SIZE = 7, CENTER = 24, HAND = 3, GROW = 3, GOAL = 10, MAX = 7, MEAL = 4, BITES = 2;
export const DISHES = ['미역국', '미역무침', '미역볶음', '이웃 나눔'];
export const LEVELS = { easy: { name: '보통', limit: 60 }, hard: { name: '매운맛', limit: 50 } };

export const NB = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const r = Math.floor(i / SIZE), c = i % SIZE, o = [];
  if (r) o.push(i - SIZE); if (c < SIZE - 1) o.push(i + 1); if (r < SIZE - 1) o.push(i + SIZE); if (c) o.push(i - 1);
  return o;
});
const DIST = i => Math.abs(Math.floor(i / SIZE) - 3) + Math.abs(i % SIZE - 3);
export const isWater = v => v >= 1 && v <= 4;
export const isSea = v => v >= 11 && v <= 14;
export const dishOf = c => Math.floor(c / 10);
export const numOf = c => c % 10;
export const hasDrain = c => numOf(c) <= 2;
export const total = cells => cells.reduce((a, v) => a + (isSea(v) ? v - 10 : 0), 0);
export const front = cells => { const o = []; cells.forEach((v, i) => { if (isWater(v) && NB[i].some(j => cells[j] > 10)) o.push(i); }); return o; };
/* 불어날 물: 숫자가 큰 것부터, 같으면 가운데에서 가까운 것부터, 그다음 왼쪽 위부터 */
export const nextGrow = cells => front(cells).sort((a, b) => cells[b] - cells[a] || DIST(a) - DIST(b) || a - b).slice(0, GROW);

function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function newGame(n, limit, rnd = Math.random, first = 0) {
  const w = shuffle([1, 2, 3, 4].flatMap(v => Array(12).fill(v)), rnd);
  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => i === CENTER ? 99 : w.pop());
  for (let i = 0; i < cells.length; i++) if (i !== CENTER && DIST(i) <= 2) cells[i] += 10;
  const deck = shuffle([0, 1, 2, 3].flatMap(d => Array.from({ length: MAX }, (_, k) => d * 10 + k + 1)), rnd);
  const hands = Array.from({ length: n }, () => deck.splice(-HAND));
  const g = { n, limit, cells, deck, hands, turn: first, last: -1, phase: 'cook', bites: 0, count: 0, act: null, end: null };
  return settle(g);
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
export function check(g, card, eat, drain) {
  if (g.end) return '끝난 판이에요';
  if (!g.hands[g.turn].includes(card)) return '손에 없는 카드예요';
  if (dishOf(card) === g.last) return '방금 나온 요리예요';
  if (new Set(eat).size !== eat.length || eat.some(i => !isSea(g.cells[i]))) return '미역만 덜어낼 수 있어요';
  const sum = eat.reduce((a, i) => a + g.cells[i] - 10, 0), v = numOf(card);
  if (sum > v) return `${v}까지만 덜어낼 수 있어요`;
  if (g.phase === 'bite') return sum === v ? null : `마지막 한 입은 ${v}에 딱 맞춰야 해요`;
  if (hasDrain(card)) {
    const f = front(g.cells);
    if (f.length && !f.includes(drain)) return '버릴 물을 골라 주세요';
  } else if (!eat.length) return '덜어낼 미역을 골라 주세요';
  return null;
}

/* 불어나기까지 한 뒤의 칸 (미리보기에도 씀) */
export function after(g, card, eat, drain) {
  const cells = g.cells.slice();
  for (const i of eat) cells[i] = 0;
  if (g.phase === 'cook' && card != null && hasDrain(card) && drain != null && isWater(cells[drain])) cells[drain] = 0;
  const grow = g.phase === 'cook' ? nextGrow(cells) : [];
  for (const i of grow) cells[i] += 10;
  return { cells, grow };
}

export function play(g0, card, eat, drain = null) {
  const why = check(g0, card, eat, drain); if (why) throw new Error(why);
  const g = JSON.parse(JSON.stringify(g0)), p = g.turn, before = total(g.cells);
  const r = after(g, card, eat, drain);
  g.act = { p, card, eat: eat.map(i => [i, g.cells[i]]), drain: hasDrain(card) && drain != null && g.phase === 'cook' ? [drain, g.cells[drain]] : null, grow: r.grow, from: before, to: total(r.cells) };
  g.cells = r.cells; g.last = dishOf(card); g.count++;
  g.hands[p].splice(g.hands[p].indexOf(card), 1);
  if (g.phase === 'cook' && g.deck.length) g.hands[p].push(g.deck.pop());
  if (g.phase === 'bite') g.bites--;
  g.turn = (p + 1) % g.n;
  return settle(g);
}
export function pass(g0) {
  if (g0.end || g0.phase !== 'bite') throw new Error('지금은 넘길 수 없어요');
  const g = JSON.parse(JSON.stringify(g0)); const t = total(g.cells);
  g.act = { p: g.turn, pass: true, eat: [], drain: null, grow: [], from: t, to: t };
  g.bites--; g.count++; g.turn = (g.turn + 1) % g.n;
  return settle(g);
}
function settle(g) {
  const t = total(g.cells);
  if (g.phase === 'cook') {
    if (t >= g.limit) return end(g, 'over');
    if (t <= GOAL && !front(g.cells).length) { g.phase = 'bite'; g.bites = BITES; }
  }
  if (g.phase === 'bite') return (t <= MEAL || g.bites <= 0) ? end(g, 'win') : g;
  if (!g.hands.some(h => h.length)) return end(g, 'cards');
  if (!g.hands[g.turn].some(c => playable(g, c))) return end(g, 'stuck');
  return g;
}
function end(g, why) { g.end = why; return g; }

/* 자리를 비운 사람 대신 두기 + 모의실험용 */
export function botMove(g, rnd = Math.random) {
  const sea = g.cells.map((v, i) => [i, v - 10]).filter(([, x]) => x >= 1 && x <= 4), t = total(g.cells);
  const cards = g.hands[g.turn].filter(c => playable(g, c));
  if (g.phase === 'bite') {
    let best = null;
    for (const c of cards) { const left = t - numOf(c); if (left < MEAL) continue; if (!best || left < best.left) best = { c, left }; }
    if (!best) return { pass: true };
    return { card: best.c, eat: pickSum(sea, numOf(best.c)), drain: null };
  }
  let best = null; const f = front(g.cells);
  for (const c of cards) {
    const subs = new Map();
    for (let k = 0; k < 14; k++) { let s = 0; const o = []; for (const [i, x] of shuffle(sea.slice(), rnd)) if (s + x <= numOf(c)) { s += x; o.push(i); } o.sort((a, b) => a - b); if (o.length || hasDrain(c)) subs.set(o.join(), o); }
    for (const o of subs.values()) for (const w of hasDrain(c) && f.length ? f : [null]) {
      const r = after(g, c, o, w), s = total(r.cells), fr = front(r.cells);
      let sc = s + fr.reduce((a, i) => a + r.cells[i], 0) + .3 * r.cells.reduce((a, v) => a + (isWater(v) ? v : 0), 0);
      if (s >= g.limit) sc = 1e6; else if (!fr.length && s <= GOAL) sc = -100 + 3 * Math.abs(s - MEAL);
      if (!best || sc < best.sc) best = { sc, card: c, eat: o, drain: w };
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
