import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';

const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };
// rng 값 v → 주사위 1 + floor(v*6)
const die = n => (n - 1) / 6 + 0.01;

test('diceBonus: 1~2 → +1, 3~4 → +2, 5~6 → +3', () => {
  assert.deepEqual([1,2,3,4,5,6].map(E.diceBonus), [1,1,2,2,3,3]);
});

test('makeStats: 기본 1, 역할 주능력 +2, 주사위 세 개를 서로 다른 능력에 더함', () => {
  const s = E.makeStats('hero', { str: 6, eye: 1, talk: 4 });
  assert.deepEqual(s, { str: 1 + 2 + 3, eye: 2, mind: 1, talk: 3, agi: 1 });
});

test('makeStats: 같은 능력에 두 번 놓거나 세 개가 아니면 거절', () => {
  assert.throws(() => E.makeStats('hero', { str: 6, eye: 1 }));
  assert.throws(() => E.makeStats('nope', { str: 6, eye: 1, talk: 2 }));
});

test('roulette: 고른 사람 수만큼 칸을 나눔', () => {
  const votes = { a: 'open', b: 'open', c: 'knock', d: 'run' };
  assert.equal(E.roulette(votes, () => 0.0), 'open');
  assert.equal(E.roulette(votes, () => 0.49), 'open');
  assert.equal(E.roulette(votes, () => 0.5), 'knock');
  assert.equal(E.roulette(votes, () => 0.99), 'run');
  assert.equal(E.roulette({}, () => 0.3), null);
});

test('judge: 점수 = 주사위 2개 + 고른 사람 중 최고 능력 + 추가 인원 1명당 +1', () => {
  const r = E.judge({ stat: 'str', dc: 11, voters: [{ str: 3 }, { str: 5 }] }, seq(die(2), die(3)));
  assert.deepEqual(r.dice, [2, 3]);
  assert.equal(r.score, 2 + 3 + 5 + 1);
  assert.equal(r.outcome, 'ok');
});

test('judge: 난이도 이상 성공, 1~2 모자라면 아슬아슬, 그보다 낮으면 실패', () => {
  const at = (a, b) => E.judge({ stat: 'eye', dc: 11, voters: [{ eye: 1 }] }, seq(die(a), die(b))).outcome;
  assert.equal(at(5, 5), 'ok');    // 11
  assert.equal(at(4, 5), 'part');  // 10
  assert.equal(at(4, 4), 'part');  // 9
  assert.equal(at(3, 4), 'fail');  // 8
});

test('judge: 어둠이면 −2, 보너스는 더함, 능력 없는 선택지는 판정 없이 성공', () => {
  const r = E.judge({ stat: 'eye', dc: 9, voters: [{ eye: 2 }], dark: true, bonus: 1 }, seq(die(3), die(4)));
  assert.equal(r.score, 3 + 4 + 2 - 2 + 1);
  assert.equal(E.judge({ stat: null, dc: 0, voters: [] }, () => 0).outcome, 'ok');
});

test('applyFx: 용기·배터리·달빛은 범위 안에서만 변함', () => {
  let s = E.newGroupState(0);
  s = E.applyFx(s, { heart: +3, battery: -12, moon: +14 });
  assert.equal(s.res.heart, 5);
  assert.equal(s.res.battery, 0);
  assert.equal(s.res.moon, 10);
});

test('applyFx: 규칙서 조각·비밀·아이템·구출이 쌓임', () => {
  let s = E.newGroupState(0);
  s = E.applyFx(s, { page: 'p2', secret: 's1', item: 'candy', rescue: 'flowerkid' });
  s = E.applyFx(s, { item: 'candy' });
  assert.equal(s.pages.p2, true);
  assert.equal(s.secrets.s1, true);
  assert.equal(s.bag.candy, 2);
  assert.equal(E.rescuedCount(s), 1);
  s = E.applyFx(s, { useItem: 'candy' });
  assert.equal(s.bag.candy, 1);
});

test('applyFx: 동료는 3명까지 동행, 넘치면 보건실 대기(구출 수에는 들어감)', () => {
  let s = E.newGroupState(0);
  for (const a of ['janitor', 'nurse', 'haram', 'nabi']) s = E.applyFx(s, { ally: a });
  assert.deepEqual(s.party, ['janitor', 'nurse', 'haram']);
  assert.deepEqual(s.waiting, ['nabi']);
  assert.equal(E.rescuedCount(s), 4);
});

test('applyFx: 가짜 동료 34번은 구출 수에 들어가지 않음', () => {
  let s = E.applyFx(E.newGroupState(0), { ally: 'fake34' });
  assert.deepEqual(s.party, ['fake34']);
  assert.equal(E.rescuedCount(s), 0);
});

test('applyFx: 수위 아저씨가 합류하면 배터리 +2', () => {
  const s = E.applyFx(E.applyFx(E.newGroupState(0), { battery: -5 }), { ally: 'janitor' });
  assert.equal(s.res.battery, 7);
});

test('instantEnding: 용기 0은 보건실, 달빛 10은 층에 따라 동화', () => {
  const s = E.newGroupState(0);
  assert.equal(E.instantEnding(s, '1'), null);
  assert.equal(E.instantEnding({ ...s, res: { ...s.res, heart: 0 } }, '2'), 'fail_nurse');
  const moon = { ...s, res: { ...s.res, moon: 10 } };
  assert.equal(E.instantEnding(moon, '1'), 'weird_flower');
  assert.equal(E.instantEnding(moon, '2'), 'weird_council');
  assert.equal(E.instantEnding(moon, '4'), 'weird_numbers');
  assert.equal(E.instantEnding(moon, 'B'), 'weird_numbers');
});

function full(extra = {}) {
  let s = E.newGroupState(0);
  for (const p of ['p1', 'p2', 'p3', 'p4', 'p5', 'last']) s = E.applyFx(s, { page: p });
  s = E.applyFx(s, { ally: 'jiu' });
  return Object.assign(s, extra);
}

test('finalEnding 우선순위: 거꾸로 학교가 가장 먼저', () => {
  assert.equal(E.finalEnding(full(), { exit: 'gate', result: 'full', weirdAtDoor: true }), 'secret_reverse');
});

test('finalEnding: 어둠(배터리 0)으로 도착하면 끝나지 않는 방과 후', () => {
  const s = full(); s.res.battery = 0;
  assert.equal(E.finalEnding(s, { exit: 'gate', result: 'full' }), 'fail_afterschool');
});

test('finalEnding: 출구 실패는 출구별 실패 결말', () => {
  assert.equal(E.finalEnding(full(), { exit: 'roof', result: 'fail' }), 'fail_clock');
  assert.equal(E.finalEnding(full(), { exit: 'tunnel', result: 'fail' }), 'fail_afterschool');
});

test('finalEnding: 진 → 행복 → 새 주인 → 반쯤 이상 → 출구별', () => {
  assert.equal(E.finalEnding(full(), { exit: 'gate', result: 'full' }), 'true_dawn');

  let h = E.newGroupState(0);
  h = E.applyFx(h, { page: 'last' });
  for (const a of ['janitor', 'nurse', 'haram', 'nabi']) h = E.applyFx(h, { ally: a });
  assert.equal(E.finalEnding(h, { exit: 'roof', result: 'full' }), 'happy_all');

  let o = E.newGroupState(0);
  for (const k of ['s1', 's2', 's3', 's4']) o = E.applyFx(o, { secret: k });
  assert.equal(E.finalEnding(o, { exit: 'tunnel', result: 'full' }), 'secret_owner');
  o.brokeRule = true;
  assert.equal(E.finalEnding(o, { exit: 'tunnel', result: 'full' }), 'esc_tunnel');

  const m = E.applyFx(E.newGroupState(0), { moon: 8 });
  assert.equal(E.finalEnding(m, { exit: 'gate', result: 'full' }), 'half_weird');

  const plain = E.newGroupState(0);
  assert.equal(E.finalEnding(plain, { exit: 'gate', result: 'full' }), 'esc_gate');
  assert.equal(E.finalEnding(plain, { exit: 'gate', result: 'gap' }), 'esc_narrow');
  assert.equal(E.finalEnding(plain, { exit: 'roof', result: 'full' }), 'esc_balloon');
});

test('score: 결말 + 구출 10 + 조각 5 + 용기 3 + 비밀 2', () => {
  let s = E.newGroupState(0);
  s = E.applyFx(s, { page: 'p1', secret: 's1', ally: 'nurse', heart: -2 });
  assert.equal(E.score(s, 'esc_gate'), 50 + 10 + 5 + 3 * 3 + 2);
  assert.equal(E.score(s, 'esc_narrow'), 40 + 10 + 5 + 9 + 2);
  assert.equal(E.score(s, 'true_dawn') - E.score(s, 'happy_all'), 20);
});

test('votersFor: 그 선택지를 고른 사람들의 능력치', () => {
  const players = { a: { stats: { str: 4 } }, b: { stats: { str: 2 } }, c: { stats: { str: 6 } } };
  const v = E.votersFor({ a: 'x', b: 'y', c: 'x' }, 'x', players);
  assert.deepEqual(v.map(s => s.str).sort(), [4, 6]);
});
