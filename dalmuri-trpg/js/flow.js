/* 달무리초 탐사대 — 모둠 진행 규칙 (순수 함수)
   모든 함수는 상태를 바꾸지 않고 새 상태를 돌려준다. 할 일이 없으면 undefined (트랜잭션 취소용). */
import { ROOMS, EVENTS, ALLY_ENTER } from './story.js';
import { applyFx, judge, roulette, rouletteSlices, votersFor, instantEnding, finalEnding, score, MAX, newGroupState } from './engine.js';

export const VOTE_MS = 30000;   // 의논·선택 시간
export const GRACE_MS = 10000;  // 시간이 끝난 뒤 덜 고른 사람에게 주는 시간
export const READY_MS = 30000;  // 과반이 이동 준비를 누른 뒤 기다리는 시간
export const RESULT_MS = 15000; // 결과 화면을 모두 확인하지 않아도 넘어가는 시간
const FLOW_KEYS = ['exit', 'leaveRoom', 'goto', 'chain', 'finish'];

const cp = s => JSON.parse(JSON.stringify(s));
const has = (arr, x) => Array.isArray(arr) && arr.includes(x);
const asList = v => (v == null ? [] : Array.isArray(v) ? v : [v]);

/* 서버는 빈 객체·빈 배열을 지우므로 들어온 상태를 먼저 채운다 */
export function norm(state) {
  if (!state) return state;
  const s = cp(state);
  for (const k of ['pages', 'secrets', 'bag', 'flags', 'rescued', 'visited', 'ready', 'pings', 'marks', 'taken', 'cevDone']) s[k] = s[k] || {};
  for (const k of ['party', 'waiting']) s[k] = s[k] || [];
  s.res = { heart: 0, battery: 0, moon: 0, ...(s.res || {}) };
  if (s.ev) s.ev.votes = s.ev.votes || {};
  if (s.result) { s.result.fx = s.result.fx || {}; s.result.voters = s.result.voters || []; s.result.slices = s.result.slices || []; }
  return s;
}

export function markText(key) { return EVENTS[key]?.mark || ROOMS[key]?.mark || '어딘가 조금 이상해졌다'; }

export function startEvent(state, id, now) {
  state = norm(state);
  const s = cp(state);
  s.seq = (s.seq || 0) + 1;
  s.phase = 'event';
  s.ev = { id, seq: s.seq, deadline: now + VOTE_MS, votes: {} };
  delete s.result;
  return s;
}

export function finishIntro(state, now) {
  state = norm(state);
  if (state.phase !== 'intro') return undefined;
  const s = cp(state);
  s.room = 'entrance'; s.floor = '1';
  s.visited = { ...(s.visited || {}), entrance: { at: now } };
  return startEvent(s, 'entrance', now);
}

export function canMove(s, to) {
  s = norm(s);
  const here = ROOMS[s.room], dest = ROOMS[to];
  if (!here || !dest || !here.links.includes(to)) return { ok: false, why: '이어진 방이 아니에요' };
  if (dest.hidden && !s.flags?.[dest.hidden]) return { ok: false, why: '숨은 방이라 아직 길을 몰라요' };
  if (dest.lock && !s.flags?.[dest.lock]) return { ok: false, why: '지하 계단 문이 쇠사슬로 잠겨 있어요' };
  return { ok: true };
}

function endGame(s, ending, now) {
  s.phase = 'ending'; s.ending = ending; s.score = score(s, ending); s.endedAt = now;
  delete s.ev; delete s.result; delete s.resume;
  return s;
}
function checkInstant(s, now) {
  const e = instantEnding(s, ROOMS[s.room]?.floor || s.floor);
  return e ? endGame(s, e, now) : null;
}

export function moveTo(state, to, now) {
  state = norm(state);
  if (!['map', 'room'].includes(state.phase)) return undefined;
  let s = cp(state);
  s.prev = s.room; s.room = to; s.floor = ROOMS[to].floor; s.moves = (s.moves || 0) + 1;
  const notes = [];
  if (has(s.party, 'jiu') && (s.jiuShort ?? 3) > 0) { s.jiuShort = (s.jiuShort ?? 3) - 1; notes.push(`지우의 지름길! 배터리를 쓰지 않았다 (남은 지름길 ${s.jiuShort}번)`); }
  else s = applyFx(s, { battery: -1 });
  if (has(s.party, 'fake34')) s = applyFx(s, { moon: 1 });
  if (s.floor === 'B' && has(s.party, 'janitor')) { s = applyFx(s, { leave: 'janitor' }); notes.push('수위 아저씨는 지하가 무섭다며 보건실로 돌아갔다.'); }
  for (const a of s.party || []) { const line = ALLY_ENTER[a]?.[to] || ALLY_ENTER[a]?._any; if (line) notes.push(line); }
  s.notice = notes.length ? notes : null;
  s.visited = s.visited || {};
  s.visited[to] = s.visited[to] || { at: now };
  s.ready = {}; delete s.readyAt; s.pings = {};
  const ended = checkInstant(s, now); if (ended) return ended;
  const room = ROOMS[to];
  if (room.kind === 'exit') {
    if (to === 'gate' && s.chains == null) {
      let c = 2;
      if (s.bag?.key_gate) { c -= 1; s = applyFx(s, { useItem: 'key_gate' }); notes.push('정문 열쇠로 쇠사슬 하나를 풀었다.'); }
      if (has(s.party, 'janitor')) { c -= 1; notes.push('수위 아저씨가 쇠사슬 하나를 풀었다.'); }
      s.chains = Math.max(0, c); s.notice = notes.length ? notes : null;
    }
    return startEvent(s, room.event, now);
  }
  if (room.kind === 'ambush' && !s.visited[to].ev) return startEvent(s, room.event, now);
  s.phase = 'room';
  return s;
}

/* 이 사람(또는 모둠 전체)이 볼 수 있는 선택지. ctx = { roles:[모둠 역할], pocket:{내 주머니} } */
export function optionsFor(evId, s, ctx = {}) {
  const ev = EVENTS[evId]; if (!ev) return [];
  return ev.options.filter(o => available(o, s, ctx));
}
function available(o, s, { roles = [], pocket = {}, anyPocket = {} } = {}) {
  const r = o.req; if (!r) return true;
  if (r.ally && !has(s.party, r.ally)) return false;
  if (r.role && !roles.includes(r.role)) return false;
  if (r.item && !(s.bag?.[r.item] || pocket[r.item] || anyPocket[r.item])) return false;
  if (r.noFlag && s.flags?.[r.noFlag]) return false;
  if (r.flag && !s.flags?.[r.flag]) return false;
  const ch = s.chains ?? 2;
  if (r.maxChains != null && ch > r.maxChains) return false;
  if (r.minChains != null && ch < r.minChains) return false;
  return true;
}
const plainOk = (o, s) => !o.weird && !(o.req?.ally || o.req?.item || o.req?.role) && available(o, s);

export function resolveEvent(state, players, now, rng) {
  state = norm(state);
  if (state.phase !== 'event' || !state.ev) return undefined;
  const s = cp(state);
  const ev = EVENTS[s.ev.id];
  const members = Object.keys(players || {});
  const votes = Object.fromEntries(Object.entries(s.ev.votes || {}).filter(([pid, o]) => members.includes(pid) && ev.options.some(x => x.id === o)));
  let optId = roulette(votes, rng);
  if (!optId) { const pool = ev.options.filter(o => plainOk(o, s)); optId = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))].id; }
  const o = ev.options.find(x => x.id === optId);
  const roles = members.map(p => players[p]?.role);
  const voters = Object.entries(votes).filter(([, v]) => v === optId).map(([p]) => p);
  let outcome = 'ok', j = null, auto = null, dc = o.dc;
  if (o.weird) auto = 'weird';
  else if (o.clue && s.pages?.[o.clue]) auto = 'clue';
  else if (o.need) {
    const ok = asList(o.need.item).every(i => s.bag?.[i]) && asList(o.need.flag).every(f => s.flags?.[f]);
    outcome = ok ? 'ok' : 'fail'; auto = 'need';
  } else if (o.stat) {
    if (ev.tag === 'banjang' && has(s.party, 'haram')) dc = Math.min(13, dc + 2);
    j = judge({ stat: o.stat, dc, voters: votersFor(votes, optId, players), dark: (s.res?.battery ?? 1) <= 0 }, rng);
    outcome = j.outcome;
  }
  let out = o[outcome] || o.ok;
  if (o.alt && has(s.party, o.alt.ally) && (o.alt.when || 'ok') === outcome) out = o.alt;
  const fx = cp(out.fx || {});
  if (o.weird) fx.moon = (fx.moon || 0) + 0; // 엉뚱 선택의 달빛은 결과 효과에 적혀 있음
  if (o.flee && outcome !== 'ok' && roles.includes('runner') && fx.heart < 0) delete fx.heart;
  let pocketUse = null;
  if (o.req?.item && !s.bag?.[o.req.item]) {
    const holder = voters.find(p => players[p]?.pocket?.[o.req.item]) || members.find(p => players[p]?.pocket?.[o.req.item]);
    if (holder) pocketUse = { pid: holder, item: o.req.item };
  }
  s.phase = 'result';
  s.result = { ev: s.ev.id, opt: optId, outcome, t: out.t ?? null, fx, judge: j, dc: dc ?? null, stat: o.stat || null, auto, weird: !!o.weird,
    voters, slices: rouletteSlices(votes), pocketUse, at: now, flee: !!o.flee };
  return s;
}

/* 용사 다시 굴리기: 실패한 힘 판정, 그 선택지를 고른 용사가 한 판에 한 번 */
export function rerollHero(state, players, pid, now, rng) {
  state = norm(state);
  const r = state.result;
  if (state.phase !== 'result' || !r || r.stat !== 'str' || r.outcome !== 'fail' || r.rerolled) return undefined;
  if (players[pid]?.role !== 'hero' || !r.voters.includes(pid)) return undefined;
  const s = cp(state);
  const o = EVENTS[r.ev].options.find(x => x.id === r.opt);
  const votes = Object.fromEntries(r.voters.map(p => [p, r.opt]));
  const j = judge({ stat: 'str', dc: r.dc, voters: votersFor(votes, r.opt, players), dark: (s.res?.battery ?? 1) <= 0 }, rng);
  let out = o[j.outcome] || o.ok;
  if (o.alt && has(s.party, o.alt.ally) && (o.alt.when || 'ok') === j.outcome) out = o.alt;
  s.result = { ...r, judge: j, outcome: j.outcome, t: out.t, fx: cp(out.fx || {}), rerolled: pid, at: now };
  return s;
}

export function confirmResult(state, now) {
  state = norm(state);
  if (state.phase !== 'result' || !state.result) return undefined;
  const r = state.result, ev = EVENTS[r.ev];
  const pure = Object.fromEntries(Object.entries(r.fx || {}).filter(([k]) => !FLOW_KEYS.includes(k)));
  let s = applyFx(state, pure);
  delete s.result;
  if (r.weird) { s.marks = s.marks || {}; for (const p of r.voters) s.marks[p] = [...(s.marks[p] || []), r.ev]; }
  const notes = [];
  if (r.fx.chain) s.chains = Math.max(0, (s.chains ?? 2) + r.fx.chain);
  if (ev.after && has(s.party, ev.after.ally) && !r.fx.leaveRoom) { s = applyFx(s, ev.after.fx); notes.push(ev.after.t); }
  s.notice = notes.length ? notes : null;
  const ended = checkInstant(s, now); if (ended) return ended;
  if (r.fx.finish) return endGame(s, finalEnding(s, { ...(s.exitRes || {}), weirdAtDoor: !!s.flags?.weirdDoor }), now);
  if (r.fx.exit) {
    if (r.fx.exit.result === 'fail') return endGame(s, finalEnding(s, r.fx.exit), now);
    s.exitRes = r.fx.exit;
    return startEvent(s, 'lastdoor', now);
  }
  if (ev.cev) {
    const back = s.resume; delete s.resume;
    if (back) {
      s.phase = back.phase;
      if (back.ev) s.ev = { ...back.ev, deadline: now + VOTE_MS }; else delete s.ev;
      if (back.result) s.result = back.result;
      return s;
    }
    s.phase = ROOMS[s.room]?.kind === 'exit' ? 'map' : 'room'; delete s.ev;
    return s;
  }
  if (r.fx.goto) return startEvent(s, r.fx.goto, now);
  const room = ROOMS[s.room];
  const isMain = room?.event === r.ev;
  if (r.fx.leaveRoom && isMain) {
    s.room = s.prev && ROOMS[s.prev] ? s.prev : s.room; s.floor = ROOMS[s.room].floor;
    s.phase = 'map'; delete s.ev;
    return s;
  }
  if (isMain) { s.visited = s.visited || {}; s.visited[s.room] = { ...(s.visited[s.room] || {}), ev: true }; }
  if (room?.kind === 'exit') return startEvent(s, room.event, now);
  s.phase = 'room'; delete s.ev;
  return s;
}

/* 학급 전체 사건: bell · roll(투표 사건) · moon(정문으로) · hide(숨바꼭질) */
export function classEvent(state, cev, now, rng = Math.random) {
  state = norm(state);
  if (!cev || state.phase === 'ending' || state.phase === 'intro' || state.cevDone?.[cev.seq]) return undefined;
  let s = cp(state);
  s.cevDone = { ...(s.cevDone || {}), [cev.seq]: true };
  if (cev.id === 'hide') { s.hunt = { seq: cev.seq, x: 10 + Math.floor(rng() * 80), y: 12 + Math.floor(rng() * 76), found: false }; return s; }
  if (cev.id === 'moon') {
    delete s.resume;
    s.prev = 'entrance'; s.room = 'gate'; s.floor = '1'; s.notice = ['달이 기운다! 모두 정문 앞으로 끌려왔다.'];
    s.flags = { ...(s.flags || {}), moonSet: true };
    if (s.chains == null) s.chains = Math.max(0, 2 - (s.bag?.key_gate ? 1 : 0) - (has(s.party, 'janitor') ? 1 : 0));
    return startEvent(s, 'gate', now);
  }
  const id = cev.id === 'bell' ? 'cev_bell' : 'cev_roll';
  if (s.phase === 'event' && EVENTS[s.ev?.id]?.cev) return s; // 이미 다른 학급 사건 중
  s.resume = { phase: s.phase, ev: s.ev || null, result: s.result || null };
  return startEvent(s, id, now);
}
export function findHunt(state, pid) {
  state = norm(state);
  if (!state.hunt || state.hunt.found) return undefined;
  const s = cp(state); s.hunt.found = pid; return s;
}
export function closeHunt(state, allFound) {
  state = norm(state);
  if (!state.hunt || state.hunt.closed) return undefined;
  let s = cp(state);
  s = applyFx(s, allFound ? { battery: 2 } : { moon: 1 });
  s.hunt.closed = true;
  s.notice = [allFound ? '반 전체가 달 조각을 모두 찾았다! 손전등이 밝아졌다 (배터리 +2).' : '달 조각을 다 찾지 못했다. 달무리가 짙어진다 (달빛 +1).'];
  return checkInstant(s, Date.now()) || s;
}

export function readyMove(state, pid, online, now) {
  state = norm(state);
  if (state.phase !== 'room') return undefined;
  const s = cp(state);
  s.ready = { ...(s.ready || {}), [pid]: true };
  const n = online.filter(p => s.ready[p]).length;
  if (n >= online.length) { s.phase = 'map'; s.ready = {}; delete s.readyAt; return s; }
  if (n > online.length / 2 && !s.readyAt) s.readyAt = now;
  return s;
}
export function forceMoveReady(state, now) {
  state = norm(state);
  if (state.phase !== 'room' || !state.readyAt || now < state.readyAt + READY_MS) return undefined;
  const s = cp(state); s.phase = 'map'; s.ready = {}; delete s.readyAt; return s;
}
// 이동 담당: 태블릿이 켜져 있는 친구들 사이에서 돌아가며 맡아요(모두 꺼져 있으면 원래 순서).
export function mover(s, members, online) {
  const on = online ? members.filter(m => online.includes(m)) : [];
  const list = on.length ? on : members;
  return list.length ? list[(s.moves || 0) % list.length] : null;
}
// 준비 안 한 친구의 태블릿이 꺼져서, 켜져 있는 친구가 모두 준비했으면 바로 이동해요.
export function moveIfAllReady(state, online) {
  state = norm(state);
  if (state.phase !== 'room' || !online.length || !online.every(p => state.ready?.[p])) return undefined;
  const s = cp(state); s.phase = 'map'; s.ready = {}; delete s.readyAt; return s;
}

/* 자유 탐색: 물건 누르기 */
export function takeObject(state, roomId, objId, pid, role, now) {
  state = norm(state);
  const room = ROOMS[roomId], o = room?.objects.find(x => x.id === objId);
  if (!o || state.room !== roomId) return { state, gave: null };
  let s = cp(state);
  const evDone = !!s.visited?.[roomId]?.ev;
  if ((o.key || o.trap) && !evDone && s.phase === 'room') return { state: startEvent(s, room.event, now), gave: null, started: true };
  if (o.event && s.phase === 'room' && !(o.event === 'basedoor' && s.flags?.base)) return { state: startEvent(s, o.event, now), gave: null, started: true };
  let give = null;
  const allyGive = Object.entries(o.allyGive || {}).find(([a]) => has(s.party, a));
  if (allyGive) give = allyGive[1];
  else if (o.give && (!o.giveRole || asList(o.giveRole).includes(role))) give = o.give;
  if (!give) return { state: s, gave: null };
  const key = roomId + '.' + objId;
  if (s.taken?.[key]) return { state: s, gave: null, takenBy: s.taken[key] };
  s.taken = { ...(s.taken || {}), [key]: pid };
  const { item, ...rest } = give;
  const personal = asList(item).filter(i => ['candy', 'bandage', 'chalk', 'mirror'].includes(i));
  const shared = asList(item).filter(i => !personal.includes(i));
  s = applyFx(s, { ...rest, ...(shared.length ? { item: shared } : {}) });
  const ended = checkInstant(s, now);
  return { state: ended || s, gave: give, personal };
}

/* 빈 곳을 눌렀을 때: 비추기 횟수를 쓰지 않는 평범한 문장 */
const ida = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? w + '이다' : w + '다'; };
export function plainLine(roomId, moon, n) {
  const name = (ROOMS[roomId]?.name || '학교').replace(/^\d층\s*/, '').replace(/^지하\s*/, '');
  const calm = [`정상적인 모습의 ${ida(name)}.`, `아무 일도 일어나지 않았다. 그냥 ${ida(name)}.`, '자세히 봐도 평범하다. 먼지가 조금 있을 뿐이다.', `${name}의 평범한 벽과 바닥이다. 특별한 건 없다.`];
  const eerie = ['평범해 보이는데… 어디선가 시선이 느껴진다.', `정상적인 모습의 ${ida(name)}. …아마도.`, '아무것도 없다. 방금 뭔가 움직인 것 같은데.', '조용하다. 너무 조용하다.'];
  const list = moon >= 5 ? eerie : calm;
  return list[Math.abs(n) % list.length];
}

/* 지도 어둠: 지금 방·이웃 방·가 본 방만 밝다. 하람 언니나 탈출 지도 조각이 있으면 모두 밝다. 숨은 방은 찾아야 보인다. */
export const mapRevealAll = s => (s.party || []).includes('haram') || !!s.bag?.map_piece;
export function mapVisible(s, roomId) {
  const r = ROOMS[roomId]; if (!r) return false;
  if (r.hidden && !s.flags?.[r.hidden]) return false;
  if (roomId === s.room || s.visited?.[roomId]) return true;
  if (ROOMS[s.room]?.links.includes(roomId)) return true;
  return mapRevealAll(s);
}
export const floorKnown = (s, floor) => Object.keys(ROOMS).some(id => ROOMS[id].floor === floor && mapVisible(s, id));

/* ---------- 다시 하기: 결말이 난 모둠이 역할 고르기부터 새로 ---------- */
export function pressAgain(state, pid) {
  state = norm(state);
  if (state.phase !== 'ending') return undefined;
  const s = cp(state); s.again = { ...(s.again || {}), [pid]: true }; return s;
}
export const allAgain = (s, online) => online.length > 0 && online.every(p => s.again?.[p]);
export function restartGroup(state, now) {
  state = norm(state);
  const history = [...(state.history || [])];
  if (state.phase === 'ending' && state.ending) history.push({ ending: state.ending, score: state.score ?? 0, at: state.endedAt ?? now });
  return { ...newGroupState(now), phase: 'setup', ready: {}, round: (state.round || 1) + 1, history };
}
export function bestRecord(s) {
  const list = [...(s.history || [])];
  if (s.phase === 'ending' && s.ending) list.push({ ending: s.ending, score: s.score ?? 0, at: s.endedAt ?? 0 });
  if (!list.length) return null;
  const top = list.reduce((a, b) => (b.score > a.score ? b : a));
  return { ...top, tries: list.length };
}
