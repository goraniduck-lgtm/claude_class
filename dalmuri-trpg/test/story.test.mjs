import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/story.js';
import { ROLES, STATS } from '../js/engine.js';

const FX_KEYS = new Set(['heart', 'battery', 'moon', 'page', 'secret', 'flag', 'unflag', 'item', 'useItem', 'rescue', 'ally', 'leave', 'lose', 'broke',
  'exit', 'leaveRoom', 'goto', 'chain', 'reveal', 'finish']);
const rooms = Object.entries(S.ROOMS);
const events = Object.entries(S.EVENTS);

test('방 16개 + 출구 3개, 층은 1·2·4·B', () => {
  assert.equal(rooms.filter(([, r]) => r.kind !== 'exit').length, 16);
  assert.deepEqual(rooms.filter(([, r]) => r.kind === 'exit').map(([k]) => k).sort(), ['gate', 'roof', 'tunnel']);
  for (const [, r] of rooms) assert.ok(['1', '2', '4', 'B'].includes(r.floor));
});

test('방 연결은 양쪽으로 이어지고 모두 있는 방을 가리킴', () => {
  for (const [id, r] of rooms) for (const l of r.links) {
    assert.ok(S.ROOMS[l], `${id} → ${l}`);
    assert.ok(S.ROOMS[l].links.includes(id), `${l} ↛ ${id}`);
  }
});

test('방마다 물건 5~8개, 사건, 그림 프롬프트, 개인 흔적', () => {
  for (const [id, r] of rooms.filter(([, r]) => r.kind !== 'exit')) {
    assert.ok(r.objects.length >= 5 && r.objects.length <= 8, `${id} objects ${r.objects.length}`);
    assert.ok(S.EVENTS[r.event], `${id} event`);
    assert.ok(r.prompt && r.prompt.length > 40, `${id} prompt`);
    assert.ok(r.mark, `${id} mark`);
    assert.ok(['ambush', 'after', 'trap'].includes(r.kind), id);
    if (r.kind === 'after') assert.ok(r.objects.some(o => o.key), `${id} needs key object`);
    if (r.kind === 'trap') assert.ok(r.objects.some(o => o.trap), `${id} needs trap object`);
    for (const o of r.objects) {
      assert.ok(o.id && o.name && o.icon && Array.isArray(o.text) && o.text.length, `${id}.${o.id}`);
      assert.ok(o.x >= 5 && o.x <= 95 && o.y >= 8 && o.y <= 92, `${id}.${o.id} pos`);
      for (const k of Object.keys(o.roles || {})) assert.ok(ROLES[k], `${id}.${o.id} role ${k}`);
      for (const k of Object.keys(o.ally || {})) assert.ok(S.ALLIES[k], `${id}.${o.id} ally ${k}`);
      if (o.event) assert.ok(S.EVENTS[o.event], `${id}.${o.id} event`);
      checkFx(o.give, `${id}.${o.id}`);
    }
  }
});

function checkFx(fx, where) {
  if (!fx) return;
  for (const k of Object.keys(fx)) assert.ok(FX_KEYS.has(k), `${where} fx ${k}`);
  const arr = v => (Array.isArray(v) ? v : [v]);
  if (fx.item) for (const i of arr(fx.item)) assert.ok(S.ITEMS[i], `${where} item ${i}`);
  if (fx.useItem) for (const i of arr(fx.useItem)) assert.ok(S.ITEMS[i], `${where} useItem ${i}`);
  if (fx.ally) for (const a of arr(fx.ally)) assert.ok(S.ALLIES[a], `${where} ally ${a}`);
  if (fx.rescue) for (const a of arr(fx.rescue)) assert.ok(S.RESCUE[a], `${where} rescue ${a}`);
  if (fx.page) for (const p of arr(fx.page)) assert.ok(S.PAGES[p], `${where} page ${p}`);
  if (fx.secret) for (const p of arr(fx.secret)) assert.ok(S.SECRETS[p], `${where} secret ${p}`);
  if (fx.goto) assert.ok(S.EVENTS[fx.goto], `${where} goto ${fx.goto}`);
  if (fx.exit) assert.ok(['gate', 'roof', 'tunnel'].includes(fx.exit.exit) && ['full', 'gap', 'fail'].includes(fx.exit.result), `${where} exit`);
}

test('사건마다 누구나 고를 수 있는 선택지 3개 이상 + 엉뚱 1개, 결과 문장과 효과가 올바름', () => {
  for (const [id, e] of events) {
    assert.ok(e.title && e.text?.length, id);
    const plain = e.options.filter(o => !o.weird && !(o.req?.ally || o.req?.item || o.req?.role));
    assert.ok(plain.length >= 3, `${id} plain ${plain.length}`);
    assert.equal(e.options.filter(o => o.weird).length, 1, `${id} weird`);
    assert.equal(new Set(e.options.map(o => o.id)).size, e.options.length, `${id} ids`);
    for (const o of e.options) {
      const w = `${id}.${o.id}`;
      assert.ok(o.t, w);
      if (o.stat) { assert.ok(STATS.includes(o.stat), w); assert.ok([9, 11, 13].includes(o.dc), `${w} dc`); assert.ok(o.part && o.fail, `${w} outcomes`); }
      assert.ok(o.ok?.t, `${w} ok`);
      for (const k of ['ok', 'part', 'fail']) checkFx(o[k]?.fx, `${w}.${k}`);
      if (o.clue) assert.ok(S.PAGES[o.clue], `${w} clue`);
      if (o.req?.ally) assert.ok(S.ALLIES[o.req.ally], `${w} req ally`);
      if (o.req?.item) assert.ok(S.ITEMS[o.req.item], `${w} req item`);
      if (o.req?.role) assert.ok(ROLES[o.req.role], `${w} req role`);
      for (const st of o.stake || []) assert.ok(S.STAKES[st], `${w} stake ${st}`);
    }
  }
});

test('결말 15개, 각각 이름·종류·문장', () => {
  const ids = ['true_dawn', 'happy_all', 'secret_owner', 'secret_reverse', 'esc_gate', 'esc_narrow', 'esc_balloon', 'esc_tunnel',
    'fail_clock', 'fail_afterschool', 'fail_nurse', 'weird_flower', 'weird_council', 'weird_numbers', 'half_weird'];
  assert.deepEqual(Object.keys(S.ENDINGS).sort(), ids.sort());
  for (const [k, e] of Object.entries(S.ENDINGS)) assert.ok(e.name && e.text.length >= 2 && e.hint, k);
});

test('규칙서 조각 7장(첫 장~마지막 장)과 모두 어딘가에서 얻을 수 있음', () => {
  assert.deepEqual(Object.keys(S.PAGES).sort(), ['last', 'p0', 'p1', 'p2', 'p3', 'p4', 'p5'].sort());
  const blob = JSON.stringify([S.ROOMS, S.EVENTS]);
  for (const p of ['p1', 'p2', 'p3', 'p4', 'p5', 'last']) assert.ok(blob.includes(`"page":"${p}"`), `page ${p} obtainable`);
  for (const k of Object.keys(S.SECRETS)) assert.ok(blob.includes(`"secret":"${k}"`), `secret ${k} obtainable`);
  for (const k of Object.keys(S.ALLIES)) assert.ok(blob.includes(`"ally":"${k}"`), `ally ${k} obtainable`);
  assert.ok(Object.keys(S.SECRETS).length >= 6);
});

test('학급 전체 사건과 쪽지 문구, 프롤로그', () => {
  assert.ok(S.EVENTS.cev_bell && S.EVENTS.cev_roll && S.EVENTS.lastdoor);
  assert.ok(S.NOTES.length >= 6);
  assert.ok(S.PROLOGUE.length >= 3);
});
