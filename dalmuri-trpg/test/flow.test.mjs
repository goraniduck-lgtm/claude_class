import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/flow.js';
import { newGroupState, applyFx } from '../js/engine.js';

const die = n => (n - 1) / 6 + 0.01;
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const P = (role, stats) => ({ role, stats: { str: 1, eye: 1, mind: 1, talk: 1, agi: 1, ...stats } });
const players = { a: P('hero', { str: 5 }), b: P('talker', { talk: 4 }), c: P('runner', { agi: 5 }) };

function inRoom(room, extra = {}) {
  return Object.assign(newGroupState(0), { phase: 'room', room, floor: '1' }, extra);
}

test('start: 프롤로그가 끝나면 현관에서 자물쇠 사건이 바로 시작', () => {
  const s = F.finishIntro(newGroupState(0), 1000);
  assert.equal(s.phase, 'event');
  assert.equal(s.ev.id, 'entrance');
  assert.equal(s.ev.deadline, 1000 + F.VOTE_MS);
});

test('canMove: 이웃한 방만, 잠긴 방(준비실·지하)은 조건이 있어야', () => {
  const s = inRoom('lockers');
  assert.ok(F.canMove(s, 'nurse').ok);
  assert.equal(F.canMove(s, 'math').ok, false);
  assert.equal(F.canMove(s, 'boiler').ok, false);
  assert.ok(F.canMove(applyFx(s, { flag: 'base' }), 'boiler').ok);
  const sci = inRoom('science');
  assert.equal(F.canMove(sci, 'prep').ok, false);
  assert.ok(F.canMove(applyFx(sci, { flag: 'prep' }), 'prep').ok);
});

test('moveTo: 배터리 1 소모, 기습형 방이면 바로 사건, 탐색형이면 방 탐색', () => {
  let s = F.moveTo(inRoom('lockers'), 'cafeteria', 500);
  assert.equal(s.res.battery, 9);
  assert.equal(s.phase, 'event');
  assert.equal(s.ev.id, 'cafeteria');
  s = F.moveTo(inRoom('lockers'), 'nurse', 500);
  assert.equal(s.phase, 'room');
  assert.equal(s.prev, 'lockers');
});

test('moveTo: 지우가 있으면 지름길 3번까지 배터리를 쓰지 않음', () => {
  let s = applyFx(inRoom('lockers'), { ally: 'jiu' });
  s = F.moveTo(s, 'nurse', 0); s = F.moveTo(s, 'lockers', 0); s = F.moveTo(s, 'nurse', 0); s = F.moveTo(s, 'lockers', 0);
  assert.equal(s.res.battery, 9);
  assert.equal(s.jiuShort, 0);
});

test('moveTo: 지하로 내려가면 수위 아저씨는 보건실로 돌아감, 34번은 방마다 달빛 +1', () => {
  let s = applyFx(applyFx(inRoom('lockers'), { ally: ['janitor', 'fake34'], flag: 'base' }), {});
  s = F.moveTo(s, 'boiler', 0);
  assert.ok(!s.party.includes('janitor'));
  assert.ok(s.waiting.includes('janitor'));
  assert.equal(s.res.moon, 1);
});

test('resolveEvent: 온라인 인원 투표로 룰렛 → 판정, 결과는 확인 전까지 적용 안 됨', () => {
  let s = F.startEvent(inRoom('lockers'), 'lockers', 0);
  s.ev.votes = { a: 'pry', b: 'pry', c: 'pry' };
  const r = F.resolveEvent(s, players, 50, seq(0.1, die(6), die(6)));
  assert.equal(r.phase, 'result');
  assert.equal(r.result.opt, 'pry');
  assert.equal(r.result.outcome, 'ok');
  assert.equal(r.result.judge.score, 6 + 6 + 5 + 2);
  assert.deepEqual(r.party, []);
  const c = F.confirmResult(r, 60);
  assert.deepEqual(c.party, ['janitor']);
  assert.equal(c.visited.lockers.ev, true);
  assert.equal(c.phase, 'room');
});

test('resolveEvent: 이미 판정한 사건은 다시 판정하지 않음 (두 태블릿이 동시에 눌러도 한 번)', () => {
  let s = F.startEvent(inRoom('lockers'), 'lockers', 0);
  s.ev.votes = { a: 'pry' };
  const r = F.resolveEvent(s, players, 50, () => 0.5);
  assert.equal(F.resolveEvent(r, players, 50, () => 0.5), undefined);
});

test('resolveEvent: 아무도 안 골랐으면 누구나 고를 수 있는 선택지 중 하나', () => {
  const s = F.startEvent(inRoom('lockers'), 'lockers', 0);
  const r = F.resolveEvent(s, players, 99999, () => 0.0);
  assert.ok(r.result.opt);
  assert.ok(!['weird'].includes(r.result.opt));
});

test('resolveEvent: 규칙서 조각이 있으면 자동 성공', () => {
  let s = F.startEvent(applyFx(inRoom('cafeteria'), { page: 'p3' }), 'cafeteria', 0);
  s.ev.votes = { a: 'numbers' };
  const r = F.resolveEvent(s, players, 1, () => 0.0);
  assert.equal(r.result.outcome, 'ok');
  assert.equal(r.result.auto, 'clue');
});

test('resolveEvent: 엉뚱한 선택이 뽑히면 고른 사람에게 흔적, 달빛 +1', () => {
  let s = F.startEvent(inRoom('lockers'), 'lockers', 0);
  s.ev.votes = { a: 'weird', b: 'weird' };
  const r = F.confirmResult(F.resolveEvent(s, players, 1, () => 0.0), 2);
  assert.equal(r.res.moon, 1);
  assert.ok(r.marks.a.includes('lockers') && r.marks.b.includes('lockers'));
  assert.equal(r.marks.c, undefined);
});

test('resolveEvent: 날쌘이가 있으면 도망 실패해도 용기가 줄지 않음', () => {
  let s = F.startEvent(inRoom('cafeteria'), 'cafeteria', 0);
  s.ev.votes = { a: 'run' };
  const r = F.resolveEvent(s, players, 1, seq(0.0, die(1), die(1)));
  assert.equal(r.result.outcome, 'fail');
  assert.equal(r.result.fx.heart, undefined);
});

test('resolveEvent: 동료에 따라 결과가 바뀜 (출석에 대답하면 지우가 사라짐)', () => {
  let s = F.startEvent(applyFx(inRoom('hall'), { ally: 'jiu' }), 'hall', 0);
  s.ev.votes = { a: 'silent' };
  const r = F.confirmResult(F.resolveEvent(s, players, 1, seq(0.0, die(1), die(1))), 2);
  assert.ok(!r.party.includes('jiu'));
});

test('resolveEvent: 하람 언니가 있으면 반장 판정이 어려워짐', () => {
  let s = F.startEvent(applyFx(inRoom('math'), { ally: 'haram' }), 'math', 0);
  s.ev.votes = { a: 'challenge' };
  const r = F.resolveEvent(s, players, 1, seq(0.0, die(5), die(5)));
  assert.equal(r.result.dc, 13);
});

test('confirmResult: 용기 0이 되면 그 자리에서 결말', () => {
  let s = F.startEvent(applyFx(inRoom('lockers'), { heart: -4 }), 'lockers', 0);
  s.ev.votes = { a: 'pry' };
  const r = F.confirmResult(F.resolveEvent(s, players, 1, seq(0.0, die(1), die(1))), 5);
  assert.equal(r.phase, 'ending');
  assert.equal(r.ending, 'fail_nurse');
});

test('출구: 정문 쇠사슬은 열쇠·아저씨만큼 풀린 채 시작, 다 풀면 마지막 문 → 결말', () => {
  let s = applyFx(inRoom('entrance'), { item: 'key_gate', ally: 'janitor' });
  s = F.moveTo(s, 'gate', 0);
  assert.equal(s.chains, 0);
  assert.equal(s.phase, 'event');
  s.ev.votes = { a: 'open' };
  s = F.confirmResult(F.resolveEvent(s, players, 1, () => 0), 2);
  assert.equal(s.ev.id, 'lastdoor');
  s.ev.votes = { a: 'dash' };
  s = F.confirmResult(F.resolveEvent(s, players, 3, seq(0.0, die(6), die(6))), 4);
  assert.equal(s.phase, 'ending');
  assert.equal(s.ending, 'esc_gate');
  assert.ok(s.score > 0);
});

test('출구: 쇠사슬을 하나 끊으면 정문 사건이 다시 열림', () => {
  let s = F.moveTo(inRoom('entrance'), 'gate', 0);
  assert.equal(s.chains, 2);
  s.ev.votes = { a: 'pull' };
  s = F.confirmResult(F.resolveEvent(s, players, 1, seq(0.0, die(6), die(6))), 2);
  assert.equal(s.chains, 1);
  assert.equal(s.ev.id, 'gate');
});

test('출구: 옥상은 천과 매듭이 없으면 시계탑의 분침', () => {
  let s = F.moveTo(applyFx(inRoom('clock'), { item: 'cloth' }), 'roof', 0);
  s.ev.votes = { a: 'launch' };
  s = F.confirmResult(F.resolveEvent(s, players, 1, () => 0), 2);
  assert.equal(s.ending, 'fail_clock');
});

test('돌아간다: 사건을 끝내지 않고 이전 방의 지도로', () => {
  let s = F.moveTo(inRoom('lockers'), 'cafeteria', 0);
  s.ev.votes = { c: 'run' };
  s = F.confirmResult(F.resolveEvent(s, players, 1, seq(0.0, die(6), die(6))), 2);
  assert.equal(s.phase, 'map');
  assert.equal(s.room, 'lockers');
  assert.ok(!s.visited.cafeteria?.ev);
});

test('학급 전체 사건: 하던 단계를 보관했다가 끝나면 돌아감', () => {
  let s = F.startEvent(inRoom('lockers'), 'lockers', 0);
  s.ev.votes = { a: 'pry' };
  s = F.classEvent(s, { id: 'bell', seq: 7 }, 100);
  assert.equal(s.ev.id, 'cev_bell');
  assert.equal(s.cevDone[7], true);
  s.ev.votes = { b: 'ears' };
  s = F.confirmResult(F.resolveEvent(s, players, 101, seq(0.0, die(6), die(6))), 102);
  assert.equal(s.phase, 'event');
  assert.equal(s.ev.id, 'lockers');
  assert.equal(s.ev.votes.a, 'pry');
  assert.equal(F.classEvent(s, { id: 'bell', seq: 7 }, 200), undefined);
});

test('학급 전체 사건: 달이 기울면 정문으로', () => {
  const s = F.classEvent(inRoom('math', { floor: '2' }), { id: 'moon', seq: 9 }, 100);
  assert.equal(s.room, 'gate');
  assert.equal(s.ev.id, 'gate');
});

test('이동 준비: 온라인 인원이 모두 누르면 지도, 과반이면 카운트다운 시작', () => {
  let s = inRoom('nurse');
  s = F.readyMove(s, 'a', ['a', 'b', 'c'], 100);
  assert.equal(s.phase, 'room');
  assert.equal(s.readyAt, undefined);
  s = F.readyMove(s, 'b', ['a', 'b', 'c'], 200);
  assert.equal(s.readyAt, 200);
  assert.equal(F.forceMoveReady(s, 200 + F.READY_MS - 1), undefined);
  assert.equal(F.forceMoveReady(s, 200 + F.READY_MS).phase, 'map');
  s = F.readyMove(s, 'c', ['a', 'b', 'c'], 300);
  assert.equal(s.phase, 'map');
  assert.deepEqual(s.ready, {});
});

test('이동 담당은 매번 돌아가며 바뀜', () => {
  const s = inRoom('nurse');
  assert.equal(F.mover({ ...s, moves: 0 }, ['a', 'b', 'c']), 'a');
  assert.equal(F.mover({ ...s, moves: 4 }, ['a', 'b', 'c']), 'b');
});

test('takeObject: 처음 누른 사람만 얻고, 핵심 물건은 사건을 시작', () => {
  let s = inRoom('lockers');
  let r = F.takeObject(s, 'lockers', 'bandage', 'a', 'hero', 0);
  assert.equal(r.gave.item, 'bandage');
  r = F.takeObject(r.state, 'lockers', 'bandage', 'b', 'talker', 0);
  assert.equal(r.gave, null);
  assert.equal(r.takenBy, 'a');
  r = F.takeObject(s, 'lockers', 'knock', 'b', 'talker', 5);
  assert.equal(r.state.phase, 'event');
  assert.equal(r.state.ev.id, 'lockers');
});

test('takeObject: 역할이 맞아야 얻는 물건', () => {
  const s = inRoom('guard');
  assert.equal(F.takeObject(s, 'guard', 'sign', 'a', 'hero', 0).gave, null);
  assert.equal(F.takeObject(s, 'guard', 'sign', 'b', 'detective', 0).gave.secret, 's1');
});

test('optionsFor: 동료·역할·아이템 조건 선택지는 조건이 맞을 때만', () => {
  const s = inRoom('cafeteria');
  const ids = o => F.optionsFor('cafeteria', s, { roles: ['hero'], pocket: {} }).map(x => x.id);
  assert.ok(!ids().includes('candy'));
  assert.ok(F.optionsFor('cafeteria', s, { roles: ['hero'], pocket: { candy: 1 } }).map(x => x.id).includes('candy'));
  assert.ok(F.optionsFor('cafeteria', applyFx(s, { item: 'candy' }), { roles: [], pocket: {} }).map(x => x.id).includes('candy'));
});

/* Firebase·가짜 서버는 빈 객체·빈 배열을 지운다 */
function prune(o) {
  if (Array.isArray(o)) { const a = o.map(prune).filter(v => v != null); return a.length ? a : null; }
  if (o && typeof o === 'object') { const r = {}; for (const [k, v] of Object.entries(o)) { const p = prune(v); if (p != null) r[k] = p; } return Object.keys(r).length ? r : null; }
  return o;
}
test('빈 값이 지워진 상태로도 판정·확인·용사 다시 굴리기가 됨', () => {
  let s = prune(F.startEvent(inRoom('entrance'), 'entrance', 0));
  s = prune(F.resolveEvent(s, players, 1, seq(0.0, die(6), die(6))));
  assert.equal(s.phase, 'result');
  assert.equal(s.result.fx, undefined);
  const c = F.confirmResult(s, 2);
  assert.equal(c.phase, 'room');
  let h = prune(F.startEvent(inRoom('lockers'), 'lockers', 0));
  h.ev.votes = { a: 'pry' };
  h = prune(F.resolveEvent(h, players, 1, seq(0.0, die(1), die(1))));
  assert.ok(F.rerollHero(h, players, 'a', 3, () => 0.99));
  assert.equal(F.mover(prune(inRoom('nurse')), ['a', 'b']), 'a');
  assert.ok(F.readyMove(prune(inRoom('nurse')), 'a', ['a', 'b'], 1));
});

test('달이 기운 뒤 정문에서는 돌아갈 수 없음 (수업 끝 안전장치)', () => {
  const s = F.classEvent(inRoom('math', { floor: '2' }), { id: 'moon', seq: 11 }, 100);
  assert.ok(!F.optionsFor('gate', s, {}).some(o => o.id === 'back'));
  assert.ok(F.optionsFor('gate', s, {}).some(o => o.id === 'moongap'));
  assert.ok(!F.optionsFor('gate', F.moveTo(inRoom('entrance'), 'gate', 0), {}).some(o => o.id === 'moongap'));
  assert.ok(F.optionsFor('gate', F.moveTo(inRoom('entrance'), 'gate', 0), {}).some(o => o.id === 'back'));
});

test('빈 곳을 누르면 방 이름에 맞는 평범한 문장 (받침에 따라 이다/다)', () => {
  assert.equal(F.plainLine('nurse', 0, 0), '정상적인 모습의 보건실이다.');
  assert.equal(F.plainLine('lockers', 0, 0), '정상적인 모습의 사물함 복도다.');
  assert.equal(F.plainLine('entrance', 0, 0), '정상적인 모습의 현관이다.');
  assert.ok(F.plainLine('nurse', 0, 1).length > 5);
  assert.notEqual(F.plainLine('nurse', 7, 0), F.plainLine('nurse', 0, 0));
});

test('지도 어둠: 지금 방·이웃 방·가 본 방만 보임, 층은 보이는 방이 있어야 알려짐', () => {
  let s = inRoom('entrance', { visited: { entrance: { ev: true } } });
  assert.ok(['entrance', 'lockers', 'guard', 'gate'].every(r => F.mapVisible(s, r)));
  assert.ok(!F.mapVisible(s, 'nurse'));
  assert.ok(!F.floorKnown(s, '2'));
  s = F.moveTo(Object.assign(s, { phase: 'map' }), 'lockers', 0);
  assert.ok(F.mapVisible(s, 'entrance') && F.mapVisible(s, 'nurse') && F.mapVisible(s, 'landing'));
  assert.ok(F.floorKnown(s, '2') && F.floorKnown(s, 'B'));
  assert.ok(!F.floorKnown(s, '4'));
  assert.ok(!F.mapVisible(s, 'guard'));
});
test('지도 어둠: 하람 언니나 탈출 지도 조각이 있으면 전부 밝음, 숨은 방은 여전히 숨음', () => {
  const s = applyFx(inRoom('landing', { floor: '2' }), { ally: 'haram' });
  assert.ok(F.floorKnown(s, '4') && F.mapVisible(s, 'records'));
  assert.ok(!F.mapVisible(applyFx(inRoom('science', { floor: '2' }), { item: 'map_piece' }), 'prep'));
  assert.ok(F.mapVisible(applyFx(inRoom('science', { floor: '2' }), { item: 'map_piece', flag: 'prep' }), 'prep'));
});

test('태블릿이 꺼진 친구가 이동 담당이면 켜져 있는 친구에게 넘어감', () => {
  const s = inRoom('nurse');
  assert.equal(F.mover({ ...s, moves: 1 }, ['a', 'b', 'c'], ['a', 'c']), 'c');
  assert.equal(F.mover({ ...s, moves: 2 }, ['a', 'b', 'c'], ['a', 'c']), 'a');
  assert.equal(F.mover({ ...s, moves: 1 }, ['a', 'b', 'c'], []), 'b'); // 모두 꺼졌으면 원래 순서
});

test('준비 안 한 친구의 태블릿이 꺼지면 남은 친구들이 다 준비한 것으로 보고 이동', () => {
  let s = F.readyMove(inRoom('nurse'), 'a', ['a', 'b'], 100);
  assert.equal(s.phase, 'room');
  assert.equal(F.moveIfAllReady(s, ['a', 'b']), undefined);
  const m = F.moveIfAllReady(s, ['a']);
  assert.equal(m.phase, 'map');
  assert.deepEqual(m.ready, {});
  assert.equal(F.moveIfAllReady(s, []), undefined);
});

// Firebase는 값이 비어 있는(undefined) 칸이 하나라도 있으면 저장을 통째로 거부해요.
const emptySlot = (v, path = '') => {
  if (v === undefined) return path || '(전체)';
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const r = emptySlot(x, `${path}/${k}`); if (r) return r; }
  return null;
};
test('모든 사건의 모든 선택지: 결과와 결과 확인 뒤 상태에 빈 칸(undefined)이 없음', async () => {
  const { EVENTS } = await import('../js/story.js');
  for (const [id, ev] of Object.entries(EVENTS)) for (const o of ev.options) for (const r of [0.01, 0.5, 0.99]) {
    const s = { ...inRoom('entrance'), phase: 'event', ev: { id, seq: 1, deadline: 0, votes: { a: o.id, b: o.id, c: o.id } } };
    const res = F.resolveEvent(s, players, 1000, () => r);
    if (!res) continue;
    assert.equal(emptySlot(res), null, `${id}/${o.id} 결과: ${emptySlot(res)}`);
    const after = F.confirmResult(res, 2000);
    if (after) assert.equal(emptySlot(after), null, `${id}/${o.id} 확인 뒤: ${emptySlot(after)}`);
  }
});

test('다시 하기: 켜져 있는 친구가 모두 눌러야 하고, 결말이 난 뒤에만 누를 수 있음', () => {
  const end = { ...inRoom('gate'), phase: 'ending', ending: 'esc_gate', score: 61, endedAt: 500 };
  assert.equal(F.pressAgain(inRoom('nurse'), 'a'), undefined);
  const one = F.pressAgain(end, 'a');
  assert.deepEqual(one.again, { a: true });
  assert.equal(F.allAgain(one, ['a', 'b']), false);
  assert.equal(F.allAgain(F.pressAgain(one, 'b'), ['a', 'b']), true);
  assert.equal(F.allAgain(one, ['a']), true);
  assert.equal(F.allAgain(one, []), false);
});

test('다시 하기: 역할 고르기부터 새로 시작하고 지난 결말은 기록으로 남음', () => {
  const end = { ...inRoom('gate', { res: { heart: 1, battery: 2, moon: 7 } }), phase: 'ending', ending: 'esc_gate', score: 61, endedAt: 500, again: { a: true } };
  const r = F.restartGroup(end, 900);
  assert.equal(r.phase, 'setup');
  assert.equal(r.round, 2);
  assert.deepEqual(r.res, { heart: 5, battery: 10, moon: 0 });
  assert.equal(r.again, undefined);
  assert.equal(r.ending, undefined);
  assert.deepEqual(r.history, [{ ending: 'esc_gate', score: 61, at: 500 }]);
  const r2 = F.restartGroup({ ...r, phase: 'ending', ending: 'fail_nurse', score: 20, endedAt: 1500 }, 2000);
  assert.equal(r2.round, 3);
  assert.equal(r2.history.length, 2);
  // 선생님이 진행 중에 다시 시작하면 결말이 없으니 기록은 그대로
  assert.deepEqual(F.restartGroup({ ...r2, phase: 'room' }, 3000).history, r2.history);
});

test('최고 기록: 지난 기록과 지금 결말 중 점수가 가장 높은 것', () => {
  assert.equal(F.bestRecord(inRoom('nurse')), null);
  const s = { ...inRoom('nurse'), history: [{ ending: 'esc_gate', score: 61, at: 500 }, { ending: 'fail_nurse', score: 20, at: 900 }] };
  assert.deepEqual(F.bestRecord(s), { ending: 'esc_gate', score: 61, at: 500, tries: 2 });
  assert.deepEqual(F.bestRecord({ ...s, phase: 'ending', ending: 'true_dawn', score: 180, endedAt: 1200 }), { ending: 'true_dawn', score: 180, at: 1200, tries: 3 });
});
