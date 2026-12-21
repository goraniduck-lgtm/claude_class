/* 달무리초 탐사대 — 규칙 계산 (화면·서버와 무관한 순수 함수) */

export const STATS = ['str', 'eye', 'mind', 'talk', 'agi'];
export const STAT_NAME = { str: '힘', eye: '눈치', mind: '머리', talk: '말솜씨', agi: '날쌤' };
export const ROLES = {
  hero:      { name: '용사',     stat: 'str',  icon: '🛡️', special: '실패한 힘 판정을 한 번 다시 굴린다' },
  detective: { name: '탐정',     stat: 'eye',  icon: '🔍', special: '방에 들어가기 전에 숨은 단서 하나를 미리 본다' },
  doctor:    { name: '박사',     stat: 'mind', icon: '🧪', special: '장치·기계 사건에서 선택지가 하나 더 열린다' },
  talker:    { name: '협상가',   stat: 'talk', icon: '💬', special: '유령·인물과 대화하는 선택지가 열린다' },
  runner:    { name: '날쌘이',   stat: 'agi',  icon: '👟', special: '도망에 실패해도 모둠 용기가 줄지 않는다' },
  medic:     { name: '보건부장', stat: 'mind', icon: '🩹', special: '모둠 용기를 ♥ 1 회복한다 (한 판에 1번)' },
};
export const MAX = { heart: 5, battery: 10, moon: 10, party: 3 };
export const NOT_RESCUE = new Set(['fake34']);
export const TYPE_POINTS = { true: 100, happy: 80, secret: 70, esc: 50, narrow: 40, half: 40, fail: 20, weird: 10 };
const ENDING_TYPE = {
  true_dawn: 'true', happy_all: 'happy', secret_owner: 'secret', secret_reverse: 'secret',
  esc_gate: 'esc', esc_narrow: 'narrow', esc_balloon: 'esc', esc_tunnel: 'esc',
  fail_clock: 'fail', fail_afterschool: 'fail', fail_nurse: 'fail',
  weird_flower: 'weird', weird_council: 'weird', weird_numbers: 'weird', half_weird: 'half',
};
export const endingType = id => ENDING_TYPE[id];

export const diceBonus = d => (d <= 2 ? 1 : d <= 4 ? 2 : 3);
export const rollDie = rng => 1 + Math.floor(rng() * 6);

export function makeStats(role, assign) {
  if (!ROLES[role]) throw new Error('unknown role');
  const keys = Object.keys(assign || {});
  if (keys.length !== 3 || new Set(keys).size !== 3 || !keys.every(k => STATS.includes(k))) throw new Error('3 distinct stats');
  const s = Object.fromEntries(STATS.map(k => [k, 1]));
  s[ROLES[role].stat] += 2;
  for (const k of keys) s[k] += diceBonus(assign[k]);
  return s;
}

export function roulette(votes, rng) {
  const list = Object.values(votes || {}).filter(Boolean);
  if (!list.length) return null;
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}
/* 룰렛 칸: [{opt, n}] 고른 순서대로 */
export function rouletteSlices(votes) {
  const m = new Map();
  for (const o of Object.values(votes || {})) if (o) m.set(o, (m.get(o) || 0) + 1);
  return [...m].map(([opt, n]) => ({ opt, n }));
}

export function votersFor(votes, optId, players) {
  return Object.entries(votes || {}).filter(([, o]) => o === optId).map(([pid]) => players?.[pid]?.stats).filter(Boolean);
}

export function judge({ stat, dc, voters = [], dark = false, bonus = 0 }, rng) {
  if (!stat) return { dice: null, score: null, outcome: 'ok' };
  const dice = [rollDie(rng), rollDie(rng)];
  const best = voters.length ? Math.max(...voters.map(v => v?.[stat] || 1)) : 1;
  const crowd = Math.max(0, voters.length - 1);
  const score = dice[0] + dice[1] + best + crowd + (dark ? -2 : 0) + bonus;
  const outcome = score >= dc ? 'ok' : score >= dc - 2 ? 'part' : 'fail';
  return { dice, best, crowd, score, outcome };
}

export function newGroupState(now) {
  return {
    phase: 'intro', seq: 0, room: 'entrance', floor: '1',
    res: { heart: MAX.heart, battery: MAX.battery, moon: 0 },
    pages: { p0: true }, secrets: {}, bag: {}, flags: {},
    party: [], waiting: [], rescued: {}, visited: {}, moves: 0,
    brokeRule: false, startedAt: now, jiuShort: 3,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const cp = s => JSON.parse(JSON.stringify(s));

export function applyFx(state, fx) {
  const s = cp(state);
  if (!fx) return s;
  s.res = s.res || { heart: MAX.heart, battery: MAX.battery, moon: 0 };
  if (fx.heart) s.res.heart = clamp(s.res.heart + fx.heart, 0, MAX.heart);
  if (fx.battery) s.res.battery = clamp(s.res.battery + fx.battery, 0, 99);
  if (fx.moon) s.res.moon = clamp(s.res.moon + fx.moon, 0, MAX.moon);
  const list = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
  for (const p of list(fx.page)) (s.pages = s.pages || {})[p] = true;
  for (const k of list(fx.secret)) (s.secrets = s.secrets || {})[k] = true;
  for (const f of list(fx.flag)) (s.flags = s.flags || {})[f] = true;
  for (const f of list(fx.unflag)) if (s.flags) delete s.flags[f];
  for (const it of list(fx.item)) { s.bag = s.bag || {}; s.bag[it] = (s.bag[it] || 0) + 1; }
  for (const it of list(fx.useItem)) { if (s.bag?.[it]) { s.bag[it] -= 1; if (!s.bag[it]) delete s.bag[it]; } }
  for (const r of list(fx.rescue)) (s.rescued = s.rescued || {})[r] = true;
  for (const a of list(fx.ally)) {
    s.party = s.party || []; s.waiting = s.waiting || [];
    if (s.party.includes(a) || s.waiting.includes(a)) continue;
    if (!NOT_RESCUE.has(a)) (s.rescued = s.rescued || {})[a] = true;
    if (s.party.length < MAX.party) s.party.push(a); else s.waiting.push(a);
    if (a === 'janitor') s.res.battery += 2;
  }
  for (const a of list(fx.leave)) {   // 동행에서 빠져 보건실로 (구출은 그대로)
    if (s.party?.includes(a)) { s.party = s.party.filter(x => x !== a); if (!NOT_RESCUE.has(a)) s.waiting = [...(s.waiting || []), a]; }
  }
  for (const a of list(fx.lose)) {    // 학교가 데려감 (구출에서도 빠짐)
    s.party = (s.party || []).filter(x => x !== a);
    s.waiting = (s.waiting || []).filter(x => x !== a);
    if (s.rescued) delete s.rescued[a];
  }
  if (fx.broke) s.brokeRule = true;
  return s;
}

export const rescuedCount = s => Object.keys(s.rescued || {}).filter(k => !NOT_RESCUE.has(k)).length;
export const pageCount = s => Object.keys(s.pages || {}).filter(k => k !== 'p0').length;
export const secretCount = s => Object.keys(s.secrets || {}).length;

export function instantEnding(s, floor) {
  if (s.res.heart <= 0) return 'fail_nurse';
  if (s.res.moon >= MAX.moon) return floor === '1' ? 'weird_flower' : floor === '2' ? 'weird_council' : 'weird_numbers';
  return null;
}

/* exit: gate|roof|tunnel, result: full|gap|fail, weirdAtDoor: 마지막 문에서 엉뚱한 선택이 뽑힘 */
export function finalEnding(s, { exit, result, weirdAtDoor = false }) {
  const has = p => !!s.pages?.[p];
  if (weirdAtDoor && has('last')) return 'secret_reverse';
  if (s.res.battery <= 0) return 'fail_afterschool';
  if (result === 'fail') return exit === 'roof' ? 'fail_clock' : 'fail_afterschool';
  if (['p1', 'p2', 'p3', 'p4', 'p5', 'last'].every(has) && s.rescued?.jiu) return 'true_dawn';
  if (has('last') && rescuedCount(s) >= 4) return 'happy_all';
  if (!s.brokeRule && secretCount(s) >= 4) return 'secret_owner';
  if (s.res.moon >= 8) return 'half_weird';
  if (exit === 'gate') return result === 'gap' ? 'esc_narrow' : 'esc_gate';
  return exit === 'roof' ? 'esc_balloon' : 'esc_tunnel';
}

export function score(s, endingId) {
  return (TYPE_POINTS[ENDING_TYPE[endingId]] || 0) + rescuedCount(s) * 10 + pageCount(s) * 5 + s.res.heart * 3 + secretCount(s) * 2;
}
