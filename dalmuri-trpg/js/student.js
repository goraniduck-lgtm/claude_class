/* 달무리초 탐사대 — 학생 태블릿 화면 */
import { getNet, ls, esc, cleanName, QS, ROOT } from './net.js';
import * as F from './flow.js';
import { ROOMS, EVENTS, ALLIES, ITEMS, PAGES, SECRETS, ENDINGS, PROLOGUE, INTRO_STORY, GOALS, STAKES, NOTES, FLOORS, RESCUE, ROOM_IMAGES, MAP_IMAGES } from './story.js';
import { ROLES, STATS, STAT_NAME, makeStats, diceBonus, applyFx, rescuedCount, pageCount, secretCount, MAX, rollDie } from './engine.js';

const $ = s => document.querySelector(s);
const app = $('#app');
const S = { net: null, code: null, pid: null, data: null, ui: { floor: null, seen: {}, anim: {}, text: null, dice: null, pick: null, sharedAt: 0, dex: false }, busy: false };

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3200); }
function modal(html, onClick) {
  const m = $('#modal'); m.innerHTML = `<div class="paper torn">${html}</div>`; m.classList.add('show');
  m.onclick = e => { if (e.target === m) closeModal(); const b = e.target.closest('[data-m]'); if (b) onClick?.(b.dataset.m, b); };
  m.querySelector('button')?.focus();
}
function closeModal() { const m = $('#modal'); m.classList.remove('show'); m.innerHTML = ''; m.onclick = null; }
const now = () => (S.net ? S.net.now() : Date.now());
const base = () => `${ROOT}/${S.code}`;

/* ---------------- 데이터에서 꺼내기 ---------------- */
const me = () => S.data?.players?.[S.pid] || null;
const gid = () => me()?.group || null;
const group = () => (gid() ? S.data?.groups?.[gid()] : null);
const gs = () => (group()?.state ? F.norm(group().state) : null);
function members() {
  const g = gid(); if (!g) return [];
  return Object.entries(S.data.players || {}).filter(([, p]) => p.group === g).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0)).map(([id]) => id);
}
// 다시 하기를 하면 모둠의 판(round)이 바뀌어요. 지난 판에 정한 역할·능력치는 이번 판에는 없는 것으로 봐요.
const curRound = () => S.data?.groups?.[gid()]?.state?.round || 1;
const fresh = p => !!p && (p.round || 1) === curRound();
const hasStats = p => fresh(p) && !!p.stats;
const online = () => members().filter(p => S.data.players[p]?.online !== false && hasStats(S.data.players[p]));
const memberPlayers = () => Object.fromEntries(members().map(p => [p, S.data.players[p]]));
const roles = () => members().map(p => S.data.players[p]?.role).filter(Boolean);
const pname = p => S.data.players?.[p]?.name || '누군가';
const anyPocket = () => { const o = {}; for (const p of members()) for (const [k, v] of Object.entries(S.data.players[p]?.pocket || {})) if (v) o[k] = 1; return o; };

async function gtx(fn) {
  const g = gid(); if (!g) return null;
  try { return await S.net.tx(`${base()}/groups/${g}/state`, cur => (cur ? fn(cur) : undefined)); }
  catch (e) { console.error(e); toast('저장하지 못했어요. 다시 눌러 주세요.'); return null; }
}

/* ---------------- 입장 ---------------- */
function renderJoin(msg = '') {
  const code = QS.get('c') || ls.get('dm-code') || '';
  app.innerHTML = `
  <section class="title">
    <div class="moon" aria-hidden="true"></div>
    <h1>달무리초 탐사대</h1>
    <div class="paper torn joinbox" style="text-align:left">
      <p>달무리가 뜬 밤, 모둠이 함께 학교를 빠져나가는 이야기.</p>
      <label for="jcode">방 번호 (TV 화면의 숫자 4개)</label>
      <input id="jcode" inputmode="numeric" maxlength="4" value="${esc(code)}" autocomplete="off">
      <label for="jname">내 이름</label>
      <input id="jname" maxlength="8" value="${esc(ls.get('dm-name') || '')}" autocomplete="off">
      <div class="err">${esc(msg)}</div>
      <button id="jgo">들어가기</button>
    </div>
  </section>`;
  $('#jgo').onclick = join;
  $('#jname').onkeydown = e => { if (e.key === 'Enter') join(); };
}
async function join() {
  const code = $('#jcode').value.replace(/\D/g, '').slice(0, 4), name = cleanName($('#jname').value);
  if (code.length !== 4) return renderJoin('방 번호 4자리를 넣어 주세요.');
  if (!name) return renderJoin('이름을 넣어 주세요.');
  $('#jgo').disabled = true;
  try {
    S.net = await getNet();
    const meta = await S.net.get(`${ROOT}/${code}/meta`);
    if (!meta) return renderJoin('그런 방이 없어요. 번호를 다시 확인해 주세요.');
    let pid = ls.get('dm-pid-' + code);
    const existing = pid ? await S.net.get(`${ROOT}/${code}/players/${pid}`) : null;
    if (!existing) {
      pid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await S.net.set(`${ROOT}/${code}/players/${pid}`, { name, joinedAt: S.net.now(), online: true });
    } else if (existing.name !== name) await S.net.update(`${ROOT}/${code}/players/${pid}`, { name });
    ls.set('dm-pid-' + code, pid); ls.set('dm-code', code); ls.set('dm-name', name);
    start(code, pid);
  } catch (e) { console.error(e); renderJoin('서버에 연결하지 못했어요. 와이파이를 확인해 주세요.'); }
}
function start(code, pid) {
  S.code = code; S.pid = pid;
  S.net.presence(`${base()}/players/${pid}`);
  S.net.onConn(v => $('#conn').classList.toggle('show', !v));
  S.net.on(base(), d => { S.data = d || {}; render(); });
  setInterval(tick, 1000);
}

/* ---------------- 자동 진행 (아무 태블릿이나 하고, 트랜잭션이 한 번만 반영) ---------------- */
let ticking = false;
async function tick() {
  if (ticking || !S.data) return; ticking = true;
  try {
    const s = gs(); if (!s) return;
    const t = now(), on = online();
    updateTimers(s, t);
    const cev = S.data.meta?.cev;
    if (cev && !s.cevDone?.[cev.seq] && !['setup', 'intro', 'ending'].includes(s.phase) && cev.at > (s.startedAt || 0)) { await gtx(c => F.classEvent(c, cev, now())); return; }
    if (s.phase === 'setup' && members().some(p => hasStats(S.data.players[p])) && members().every(p => hasStats(S.data.players[p]) || S.data.players[p]?.online === false)) { await gtx(c => (c.phase === 'setup' ? { ...c, phase: 'intro', ready: {}, startedAt: now() } : undefined)); return; }
    if (s.phase === 'event') {
      const votes = s.ev?.votes || {};
      if ((on.length && on.every(p => votes[p])) || t > s.ev.deadline + F.GRACE_MS) await gtx(c => F.resolveEvent(c, memberPlayers(), now(), Math.random));
      return;
    }
    if (s.phase === 'result') {
      const ack = s.ack || {};
      if ((on.length && on.every(p => ack[p])) || t > (s.result?.at || 0) + F.RESULT_MS) await confirm();
      return;
    }
    if (s.phase === 'ending' && F.allAgain(s, on)) { await gtx(c => (c.phase === 'ending' && F.allAgain(c, online()) ? F.restartGroup(c, now()) : undefined)); return; }
    if (s.phase === 'intro' && on.length && on.every(p => s.ready?.[p])) { await gtx(c => (c.phase === 'intro' && online().every(p => c.ready?.[p]) ? { ...F.finishIntro(c, now()), ready: {} } : undefined)); return; }
    if (s.phase === 'room' && on.length && on.every(p => s.ready?.[p])) { await gtx(c => F.moveIfAllReady(c, online())); return; }
    if (s.phase === 'room' && s.readyAt) await gtx(c => F.forceMoveReady(c, now()));
  } catch (e) { console.error(e); } finally { ticking = false; }
}
async function confirm() {
  const pu = gs()?.result?.pocketUse;
  const r = await gtx(c => { const n = F.confirmResult(c, now()); if (n) delete n.ack; return n; });
  if (r?.committed && pu) await S.net.tx(`${base()}/players/${pu.pid}/pocket/${pu.item}`, v => Math.max(0, (v || 0) - 1));
}
function updateTimers(s, t) {
  const el = $('#timer'); if (!el) return;
  if (s.phase === 'event') { const left = Math.ceil((s.ev.deadline - t) / 1000); el.textContent = left > 0 ? `남은 시간 ${left}초` : `아직 안 고른 사람을 ${Math.max(0, Math.ceil((s.ev.deadline + F.GRACE_MS - t) / 1000))}초 기다려요`; }
  if (s.phase === 'room' && s.readyAt) el.textContent = `${Math.max(0, Math.ceil((s.readyAt + F.READY_MS - t) / 1000))}초 뒤 출발`;
}

/* ---------------- 화면 고르기 ---------------- */
function fitLabels() {
  const m = document.querySelector('.map.pic'); if (!m) return; const R = m.getBoundingClientRect();
  m.querySelectorAll('.mlabel').forEach(l => { const r = l.getBoundingClientRect(); let dx = 0, dy = 0;
    if (r.left < R.left + 4) dx = R.left + 4 - r.left; else if (r.right > R.right - 4) dx = R.right - 4 - r.right;
    if (r.bottom > R.bottom - 2) dy = R.bottom - 2 - r.bottom;
    if (dx || dy) l.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; });
}
function render() { draw(); requestAnimationFrame(fitLabels); }
function draw() {
  if (!me()) { ls.del('dm-pid-' + S.code); return renderJoin('선생님이 방을 새로 만들었어요. 다시 들어와 주세요.'); }
  const s = gs();
  if (!gid() || !s) return renderWait();
  if ((s.round || 1) !== (me().round || 1)) newRound(s);
  if (s.phase === 'setup' || !hasStats(me())) return renderSetup(s);
  if (s.shared && s.shared.at !== S.ui.sharedAt) { S.ui.sharedAt = s.shared.at; if (s.shared.pid !== S.pid) toast(`${s.shared.name}: ${s.shared.text}`); }
  if (s.phase === 'ending') return renderEnding(s);
  const head = bar(s);
  if (s.phase === 'intro') return renderIntro(s, head);
  if (s.phase === 'event') return renderEvent(s, head);
  if (s.phase === 'result') return renderResult(s, head);
  if (s.phase === 'map') return renderMap(s, head);
  return renderRoom(s, head);
}

function renderWait() {
  const n = Object.keys(S.data.players || {}).length;
  app.innerHTML = `<section class="title"><div class="moon" aria-hidden="true"></div><h1>달무리초 탐사대</h1>
    <div class="paper torn joinbox"><h3>${esc(me().name)}, 들어왔어요</h3><p>선생님이 모둠을 만들고 있어요. 지금 ${n}명이 들어와 있어요.</p>
    <p class="pen">TV 화면을 보며 기다려 주세요.</p></div></section>`;
}

/* ---------------- 상단 막대 ---------------- */
function bar(s) {
  const r = s.res, hearts = Array.from({ length: MAX.heart }, (_, i) => `<span class="h ${i < r.heart ? '' : 'off'}">♥</span>`).join('');
  return `<div class="bar">
    <span class="gname">${esc(group().name)}</span>
    <span class="pill hearts" aria-label="용기 ${r.heart}">${hearts}</span>
    <span class="pill" aria-label="배터리 ${r.battery}">🔦 ${r.battery}</span>
    <span class="pill ${r.moon >= 5 ? 'warn' : ''}" aria-label="달빛 ${r.moon}/10">🌙 <span class="moonbar"><i style="width:${r.moon * 10}%"></i></span> ${r.moon}</span>
    <button class="ghost" data-a="book">📜 규칙서 ${pageCount(s)}/6</button>
    <button class="ghost" data-a="bag">🎒 가방</button>
    <button class="ghost" data-a="party">🧑 동료 ${(s.party || []).length}</button>
  </div>`;
}
function wireBar() {
  app.querySelectorAll('.bar [data-a]').forEach(b => b.onclick = () => ({ book: showBook, bag: showBag, party: showParty })[b.dataset.a]());
}

/* ---------------- 역할·주사위 ---------------- */
function renderSetup(s) {
  const p = fresh(me()) ? me() : {}, mem = members();
  if (p.stats) {
    app.innerHTML = `<main class="stage"><div class="paper torn"><h2>준비 완료</h2><p>${esc(ROLES[p.role].icon)} ${esc(ROLES[p.role].name)}로 탐사에 나서요.</p>
      ${statGrid(p.stats, p.role)}<p class="pen">모둠 친구들이 다 고르면 이야기가 시작돼요.</p></div>${memberList(true)}</main>`;
    return;
  }
  const taken = {}; for (const m of mem) { const r = fresh(S.data.players[m]) && S.data.players[m]?.role; if (r) (taken[r] = taken[r] || []).push(pname(m)); }
  if (!p.role || S.ui.changeRole) {
    app.innerHTML = `<main class="stage"><h2 class="sec">${esc(group().name)} · 역할 고르기</h2>
      <p style="font-family:var(--story)">같은 역할을 골라도 돼요. 하지만 모두 같은 역할이면 막히는 사건이 생겨요.</p>
      <div class="roles">${Object.entries(ROLES).map(([k, r]) => `<button class="role ${p.role === k ? 'on' : ''}" data-role="${k}"><b>${r.icon} ${r.name}</b>주능력: ${STAT_NAME[r.stat]} +2<br>${esc(r.special)}${taken[k] ? `<div class="who">고른 친구: ${taken[k].map(esc).join(', ')}</div>` : ''}</button>`).join('')}</div>
      ${memberList(true)}</main>`;
    app.querySelectorAll('[data-role]').forEach(b => b.onclick = async () => { S.ui.changeRole = false; S.ui.dice = null; await S.net.update(`${base()}/players/${S.pid}`, { role: b.dataset.role, stats: null, dice: null, round: curRound() }); });
    return;
  }
  const d = S.ui.dice || (S.ui.dice = { rolls: [], assign: {}, pick: null });
  const preview = Object.keys(d.assign).length === 3 ? makeStats(p.role, d.assign) : null;
  app.innerHTML = `<main class="stage"><h2 class="sec">${ROLES[p.role].icon} ${ROLES[p.role].name} · 주사위로 능력 더하기</h2>
    <div class="paper torn"><p>주사위를 세 번 굴려요. 나온 주사위를 하나 누르고, 더할 능력을 눌러요. 세 주사위는 서로 다른 능력에 놓아야 해요.</p>
    <p class="pen">⚀⚁ +1 · ⚂⚃ +2 · ⚄⚅ +3</p></div>
    <div class="actions"><div class="diceRow">${[0, 1, 2].map(i => { const v = d.rolls[i]; const used = Object.values(d.assign).includes(i); return v ? `<button class="die ${d.pick === i ? 'on' : ''} ${used ? 'used' : ''}" data-die="${i}" aria-label="주사위 ${v}">${'⚀⚁⚂⚃⚄⚅'[v - 1]}</button>` : `<button class="die" data-roll="${i}" aria-label="굴리기">🎲</button>`; }).join('')}</div>
    <span class="grow"></span><button class="ghost small" data-a="role">역할 바꾸기</button></div>
    <div class="statgrid">${STATS.map(k => { const di = d.assign[k]; const base = 1 + (ROLES[p.role].stat === k ? 2 : 0); const add = di != null ? diceBonus(d.rolls[di]) : 0;
      return `<button class="stat ${ROLES[p.role].stat === k ? 'main' : ''}" data-stat="${k}">${STAT_NAME[k]}<span class="v">${base + add}</span>${di != null ? `+${add}` : ''}</button>`; }).join('')}</div>
    <div class="actions"><span class="grow"></span><button id="done" ${preview ? '' : 'disabled'}>이 능력으로 정하기</button></div>
    ${memberList(true)}</main>`;
  app.querySelectorAll('[data-roll]').forEach(b => b.onclick = () => { const i = +b.dataset.roll; d.rolls[i] = rollDie(Math.random); d.pick = i; renderSetup(gs()); });
  app.querySelectorAll('[data-die]').forEach(b => b.onclick = () => { const i = +b.dataset.die; for (const k of Object.keys(d.assign)) if (d.assign[k] === i) delete d.assign[k]; d.pick = i; renderSetup(gs()); });
  app.querySelectorAll('[data-stat]').forEach(b => b.onclick = () => {
    const k = b.dataset.stat; if (d.pick == null || d.rolls[d.pick] == null) return toast('먼저 주사위를 굴리고 하나를 눌러요.');
    for (const x of Object.keys(d.assign)) if (d.assign[x] === d.pick) delete d.assign[x];
    d.assign[k] = d.pick; d.pick = [0, 1, 2].find(i => d.rolls[i] && !Object.values(d.assign).includes(i)) ?? null; renderSetup(gs());
  });
  app.querySelector('[data-a="role"]').onclick = () => { S.ui.changeRole = true; renderSetup(gs()); };
  $('#done').onclick = async () => {
    const assign = Object.fromEntries(Object.entries(d.assign).map(([k, i]) => [k, d.rolls[i]]));
    await S.net.update(`${base()}/players/${S.pid}`, { stats: makeStats(p.role, assign), dice: d.rolls, round: curRound() });
  };
}
function statGrid(st, role) {
  return `<div class="statgrid" style="margin:8px 0">${STATS.map(k => `<div class="stat ${ROLES[role]?.stat === k ? 'main' : ''}">${STAT_NAME[k]}<span class="v">${st[k]}</span></div>`).join('')}</div>`;
}
function memberList(showRole) {
  return `<div class="members">${members().map(m => { const p = S.data.players[m]; return `<span class="member ${p.online === false ? 'off' : ''}">${esc(p.name)}${showRole && fresh(p) && p.role ? ` ${ROLES[p.role].icon}` : ''}${hasStats(p) ? ' ✔' : ''}</span>`; }).join('')}</div>`;
}

/* ---------------- 프롤로그: 이야기 → 하는 법 → 탐사 시작 ---------------- */
function introPages(s) {
  const role = ROLES[me().role];
  const demoObj = { x: 45, y: 68 };
  const story = INTRO_STORY.map((pg, i) => ({ kind: 'story', html: `<h2>${esc(pg.title)}</h2>${pg.lines.map((l, j) => `<p class="${i === INTRO_STORY.length - 1 && j === pg.lines.length - 1 ? 'say' : ''}">${esc(l)}</p>`).join('')}` }));
  return [
    ...story,
    { kind: 'story', html: `<h2>우리의 목표</h2>${GOALS.map((g, i) => `<p>${i + 1}. ${esc(g)}</p>`).join('')}
      <p class="pen">공책 첫 장에 남은 규칙: ${esc(PAGES.p0.rule)}</p>
      <p class="say">이제 탐사하는 법을 알아볼까요?</p>` },
    { kind: 'how', html: `<h2>하는 법 1 · 화면 위쪽 막대</h2>
      <div class="tutbar"><span class="pill">♥♥♥♥♥</span><span class="pill">🔦 10</span><span class="pill">🌙 0</span><span class="pill">📜 규칙서</span><span class="pill">🎒 가방</span><span class="pill">🧑 동료</span></div>
      <p><b>♥ 용기</b> · 사건에서 다치거나 겁을 먹으면 줄어요. 다 없어지면 보건실에서 깨어나며 탐사가 끝나요.</p>
      <p><b>🔦 배터리</b> · 방을 옮길 때마다 1씩 닳아요. 다 닳으면 어두워서 판정이 어려워지고, 그대로 나가면 실패예요.</p>
      <p><b>🌙 달빛</b> · 이상한 선택을 하거나 규칙을 어기면 차올라요. 10이 되면 학교에 붙잡혀요.</p>
      <p><b>📜 🎒 🧑</b> · 모은 규칙서, 주운 물건, 함께 다니는 동료를 볼 수 있어요.</p>` },
    { kind: 'demo', html: `<h2>하는 법 2 · 방 살펴보기</h2>
      <div class="scene tutscene" id="demo" style="background-image:url(img/entrance.webp)">
        <span class="roomname">연습: 1층 현관</span><span class="looks">🔦 비추기 3/3</span>
        <button class="hot tutglow" style="left:${demoObj.x}%;top:${demoObj.y}%" data-demo="hot" aria-label="빛나는 곳"></button></div>
      <p class="tutmsg">${S.ui.demo === 'hot' ? '🔦 <b>손전등으로 비췄다!</b> 이렇게 물건 설명, 단서, 쓸 만한 물건이 나와요. 빛나는 곳 비추기는 한 방에 3번까지예요(탐정은 4번).' : S.ui.demo === 'plain' ? '"정상적인 모습의 현관이다." 빛나지 않는 곳은 아무리 눌러도 비추기 횟수가 줄지 않아요. 이제 <b>빛나는 곳</b>을 눌러 보세요.' : '👆 그림을 직접 눌러 보세요. 가끔 <b>희미하게 빛나는 곳</b>에 무언가가 있어요.'}</p>
      <p class="pen">같은 물건이라도 역할마다 보이는 게 달라요. 찾은 것은 📣 <b>모둠에 알리기</b>로 친구들에게 알려 주세요.</p>` },
    { kind: 'how', html: `<h2>하는 법 3 · 사건이 생기면</h2>
      <p>1. 모둠 친구 모두 <b>선택지 하나</b>를 골라요. 30초 동안 서로 의논해요.</p>
      <p>2. 많이 고른 선택지일수록 <b>룰렛</b>에서 칸이 넓어져요. 룰렛이 멈춘 선택지대로 해요.</p>
      <p>3. 주사위 두 개에 그 선택지를 고른 친구들 중 <b>가장 높은 능력치</b>를 더해 성공인지 정해요. 같이 고른 친구가 많을수록 성공하기 쉬워져요.</p>
      <p>4. 모든 선택지에는 <b>얻는 것과 잃는 것</b>이 있어요. 규칙서에 적힌 경고를 알고 고르면 저절로 성공해요.</p>` },
    { kind: 'how', html: `<h2>하는 법 4 · 다른 방으로 가기</h2>
      <p>1. 다 살펴봤으면 <b>이동 준비 완료</b>를 눌러요. 모두 누르면 지도가 열려요. 절반이 넘게 누르면 30초 뒤에 열려요.</p>
      <p>2. 지도에서는 <b>이번 이동 담당</b>이 밝게 빛나는 이웃 방을 골라요. 이동 담당은 돌아가며 바뀌어요.</p>
      <p>3. 이동 담당이 아니면 가고 싶은 방을 눌러 <b>핀</b>을 찍어 의견을 알려요.</p>
      <p>4. 가 보지 않은 곳은 지도에서 어둡게 보여요. 가 본 방은 밝게 남아요.</p>` },
    { kind: 'start', html: `<h2>준비됐나요?</h2>
      <p>나는 <b>${role.icon} ${esc(role.name)}</b>. ${esc(role.special)}.</p>
      <p>맨 처음 현관에서 바로 사건이 일어나요. 친구들과 의논해서 골라 보세요.</p>
      <p class="say">모두 <b>탐사 시작</b>을 누르면 출발해요.</p>` },
  ];
}
function renderIntro(s, head) {
  const ready = s.ready || {}, on = online();
  const pages = introPages(s), n = pages.length;
  const i = S.ui.ip = Math.min(Math.max(S.ui.ip || 0, ready[S.pid] ? n - 1 : 0), n - 1);
  const pg = pages[i], last = i === n - 1, nStory = pages.filter(x => x.kind === 'story').length;
  app.innerHTML = `${head}<main class="stage"><div class="paper torn intro">
    <p class="pen tutstep">${pg.kind === 'story' ? `이야기 ${i + 1} / ${nStory}` : pg.kind === 'start' ? '출발' : `하는 법 ${i - nStory + 1} / ${n - nStory - 1}`}</p>${pg.html}</div>
    <div class="dots" aria-hidden="true">${pages.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'done' : ''}"></i>`).join('')}</div>
    <div class="actions">${memberList(true)}<span class="grow"></span>
    ${i > 0 && !ready[S.pid] ? '<button class="ghost" id="prev">이전</button>' : ''}
    ${last ? `<button id="go" ${ready[S.pid] ? 'disabled' : ''}>${ready[S.pid] ? `친구들을 기다려요 (${on.filter(p => ready[p]).length}/${on.length})` : '탐사 시작'}</button>` : '<button id="next">다음</button>'}</div></main>`;
  wireBar();
  const step = d => { S.ui.ip = i + d; S.ui.demo = null; render(); window.scrollTo(0, 0); };
  $('#prev') && ($('#prev').onclick = () => step(-1));
  $('#next') && ($('#next').onclick = () => step(1));
  const demo = $('#demo');
  if (demo) demo.onclick = e => { S.ui.demo = e.target.closest('[data-demo]') ? 'hot' : 'plain'; render(); };
  $('#go') && ($('#go').onclick = () => gtx(c => {
    if (c.phase !== 'intro') return undefined;
    c.ready = { ...(c.ready || {}), [S.pid]: true };
    return online().every(p => c.ready[p]) ? { ...F.finishIntro(c, now()), ready: {} } : c;
  }));
}

/* ---------------- 방: 자유 탐색 ---------------- */
function visibleObjects(s, roomId) {
  const room = ROOMS[roomId], done = !!s.visited?.[roomId]?.ev;
  return (room.objects || []).filter(o => {
    if (o.after && !done) return false;
    if (o.before && done) return false;
    if (o.need) return ALLIES[o.need] ? (s.party || []).includes(o.need) : !!s.flags?.[o.need];
    if (o.key && done) return true;
    return true;
  });
}
function sceneHtml(s, roomId, { dim = false, hot = true } = {}) {
  const room = ROOMS[roomId];
  const looks = me().looks?.[roomId] || 0, maxLooks = me().role === 'detective' ? 4 : 3;
  const seen = S.ui.seen[roomId] || {};
  const objs = hot ? visibleObjects(s, roomId) : [];
  const glintId = (s.party || []).includes('nabi') ? objs.find(o => o.give && !s.taken?.[roomId + '.' + o.id])?.id : null;
  const hunt = s.hunt && !s.hunt.found && !s.hunt.closed && hot ? `<button class="hot huntmoon" style="left:${s.hunt.x}%;top:${s.hunt.y}%" data-hunt="1" aria-label="달 조각">🌙</button>` : '';
  return `<div class="scene ${dim ? 'dim' : ''}" style="background-image:${ROOM_IMAGES.includes(roomId) ? `url(img/${roomId}.webp), ` : ''}linear-gradient(160deg, ${room.bg[0]}, ${room.bg[1]})">
    ${ROOM_IMAGES.includes(roomId) ? '' : `<span class="roomicon" aria-hidden="true">${room.icon}</span>`}
    <span class="roomname">${esc(room.name)}</span>
    ${hot && room.kind !== 'exit' ? `<span class="looks">🔦 비추기 ${Math.max(0, maxLooks - looks)}/${maxLooks}</span>` : ''}
    ${objs.map((o, i) => `<button class="hot ${seen[o.id] ? 'seen' : ''} ${o.id === glintId ? 'glint' : ''}" style="left:${o.x}%;top:${o.y}%;--d:${((i * 2.3 + o.x / 13) % 7).toFixed(1)}s" data-obj="${o.id}" aria-label="${esc(o.name)}"></button>`).join('')}
    ${hunt}
  </div>`;
}
function noticeHtml(s) {
  const n = (s.notice || []).map(t => `<p class="pen">✦ ${esc(t)}</p>`).join('');
  return n;
}
function renderRoom(s, head) {
  const room = ROOMS[s.room], done = !!s.visited?.[s.room]?.ev;
  const on = online(), ready = s.ready || {}, readyN = on.filter(p => ready[p]).length;
  const notes = Object.values(S.data.notes?.[s.room] || {}).filter(n => n.gid !== gid()).slice(-3);
  const hint = room.kind === 'after' && !done ? '그림을 구석구석 눌러 보세요. 가끔 희미하게 빛나는 곳에 무언가가 있어요. 사건을 일으키는 물건도 숨어 있어요.' : room.kind === 'trap' && !done ? '그림을 구석구석 눌러 보세요. 희미하게 빛나는 곳 가운데 함정이 숨어 있을지도 몰라요.' : '희미하게 빛나는 곳을 더 살펴보거나, 다 봤으면 이동 준비를 눌러요.';
  const text = S.ui.text && S.ui.text.room === s.room ? S.ui.text.html : `<p>${esc(hint)}</p>`;
  app.innerHTML = `${head}<main class="stage">${sceneHtml(s, s.room)}
    <div class="paper torn" id="paper">${noticeHtml(s)}${text}
      ${notes.map(n => `<p class="pen">📝 누군가 남긴 쪽지: "${esc(n.text)}"</p>`).join('')}</div>
    <div class="actions">
      <button class="ghost small" data-a="share">📣 모둠에 알리기</button>
      <button class="ghost small" data-a="note">📝 쪽지 남기기 (${s.notesLeft ?? 3})</button>
      <span class="grow"></span><span class="timer" id="timer"></span>
      <button data-a="ready" ${ready[S.pid] ? 'disabled' : ''}>${ready[S.pid] ? `기다리는 중 ${readyN}/${on.length}` : `이동 준비 완료 ${readyN}/${on.length}`}</button>
    </div></main>`;
  wireBar(); wireScene(s);
  app.querySelector('[data-a="ready"]').onclick = () => gtx(c => F.readyMove(c, S.pid, online(), now()));
  app.querySelector('[data-a="share"]').onclick = share;
  app.querySelector('[data-a="note"]').onclick = leaveNote;
}
function wireScene(s) {
  app.querySelectorAll('[data-obj]').forEach(b => b.onclick = () => tapObject(b.dataset.obj));
  const sc = app.querySelector('.scene');
  if (sc && ROOMS[s.room]?.kind !== 'exit') sc.onclick = e => {
    if (e.target.closest('.hot')) return;
    S.ui.plainN = (S.ui.plainN || 0) + 1;
    S.ui.text = { room: s.room, html: `<p>${esc(F.plainLine(s.room, s.res.moon, S.ui.plainN + Math.floor(e.offsetX)))}</p>` };
    render();
  };
  app.querySelectorAll('[data-hunt]').forEach(b => b.onclick = async () => { const r = await gtx(c => F.findHunt(c, S.pid)); if (r?.committed) toast('달 조각을 찾았다! 선생님 화면에 우리 모둠이 켜졌어요.'); });
}
function objectText(s, o) {
  const p = me(), r = p.role;
  const h = [...(S.pid + o.id)].reduce((a, c) => a + c.charCodeAt(0), 0);
  let t = (s.res.moon >= 5 && o.spooky) ? o.spooky : o.text[h % o.text.length];
  const out = [`<h3>${o.icon} ${esc(o.name)}</h3><p>${esc(t)}</p>`];
  if (o.roles?.[r]) out.push(`<p class="say">${ROLES[r].icon} ${ROLES[r].name}의 눈: ${esc(o.roles[r])}</p>`);
  for (const a of s.party || []) if (o.ally?.[a]) out.push(`<p class="say">${ALLIES[a].icon} ${esc(o.ally[a])}</p>`);
  return out.join('');
}
async function tapObject(objId) {
  const s = gs(), room = ROOMS[s.room], o = room.objects.find(x => x.id === objId); if (!o || S.busy) return;
  const free = o.key || o.trap || o.event || S.ui.seen[s.room]?.[objId];
  const max = me().role === 'detective' ? 4 : 3, used = me().looks?.[s.room] || 0;
  if (!free && used >= max) return toast('이 방에서 손전등 비추기를 다 썼어요. 친구들에게 물어봐요!');
  S.busy = true;
  try {
    if (!free) await S.net.set(`${base()}/players/${S.pid}/looks/${s.room}`, used + 1);
    (S.ui.seen[s.room] = S.ui.seen[s.room] || {})[objId] = 1;
    let html = objectText(s, o);
    let res = null;
    const r = await gtx(c => { res = F.takeObject(c, c.room, objId, S.pid, me().role, now()); return res.started || res.gave ? res.state : undefined; });
    if (res?.takenBy && !res.gave) html += `<p class="pen">${esc(pname(res.takenBy))}이(가) 벌써 챙겼다.</p>`;
    if (r?.committed && res?.gave) {
      html += `<p class="pen">${esc(gainText(res.gave))}</p>`;
      for (const it of res.personal || []) await askPocket(it);
    }
    if (o.waiting && (s.waiting || []).length) setTimeout(showSwap, 50);
    S.ui.text = { room: s.room, html };
    render();
  } finally { S.busy = false; }
}
function gainText(fx) {
  const a = [];
  const L = v => (Array.isArray(v) ? v : [v]);
  if (fx.page) a.push(`📜 규칙서 ${PAGES[fx.page].name}을 찾았다!`);
  if (fx.secret) a.push(`🔮 학교의 비밀 「${SECRETS[fx.secret].name}」을 알았다`);
  if (fx.item) for (const i of L(fx.item)) a.push(`${ITEMS[i].icon} ${ITEMS[i].name}을(를) 얻었다`);
  if (fx.ally) for (const i of L(fx.ally)) a.push(`${ALLIES[i].icon} ${ALLIES[i].name} 합류`);
  if (fx.rescue) for (const i of L(fx.rescue)) a.push(`${RESCUE[i].icon} ${RESCUE[i].name}을 구했다`);
  if (fx.heart) a.push(`♥ ${fx.heart > 0 ? '+' : ''}${fx.heart}`);
  if (fx.battery) a.push(`🔦 ${fx.battery > 0 ? '+' : ''}${fx.battery}`);
  if (fx.moon) a.push(`🌙 ${fx.moon > 0 ? '+' : ''}${fx.moon}`);
  if (fx.flag === 'prep') a.push('숨은 방 「과학 준비실」로 가는 길을 찾았다');
  if (fx.flag === 'base') a.push('지하로 내려가는 길이 열렸다');
  if (fx.lose) a.push(`${ALLIES[fx.lose]?.name || ''}이(가) 사라졌다`);
  if (fx.leave) a.push(`${ALLIES[fx.leave]?.name || ''}은(는) 보건실로 갔다`);
  return a.join(' · ');
}
function askPocket(item) {
  return new Promise(res => {
    const it = ITEMS[item];
    modal(`<h3>${it.icon} ${esc(it.name)}을(를) 찾았다</h3><p>${esc(it.desc)}</p><p class="pen">내 주머니에 넣으면 나만 쓸 수 있는 선택지가 생겨요. 모둠 가방에 넣으면 누구나 써요.</p>
      <div class="mbtns"><button class="ghost" data-m="bag">모둠 가방에</button><button data-m="pocket">내 주머니에</button></div>`, async k => {
      closeModal();
      if (k === 'pocket') await S.net.tx(`${base()}/players/${S.pid}/pocket/${item}`, v => (v || 0) + 1);
      else await gtx(c => applyFx(c, { item }));
      res();
    });
  });
}
function share() {
  const html = S.ui.text?.html; if (!html) return toast('먼저 물건을 살펴봐요.');
  const div = document.createElement('div'); div.innerHTML = html;
  const text = div.textContent.replace(/\s+/g, ' ').slice(0, 120);
  gtx(c => ({ ...c, shared: { pid: S.pid, name: me().name, text, at: now() } })).then(r => r?.committed && toast('모둠 친구들 화면에 띄웠어요.'));
}
function leaveNote() {
  const s = gs(); if ((s.notesLeft ?? 3) <= 0) return toast('쪽지를 다 썼어요.');
  modal(`<h3>📝 다른 모둠에게 쪽지 남기기</h3><p class="pen">진짜를 남길지, 장난을 칠지는 우리 마음. 한 판에 3장까지.</p>
    ${NOTES.map((t, i) => `<button class="opt" data-m="${i}">"${esc(t)}"</button>`).join('')}<div class="mbtns"><button class="ghost" data-m="x">그만두기</button></div>`, async k => {
    closeModal(); if (k === 'x') return;
    const r = await gtx(c => ((c.notesLeft ?? 3) > 0 ? { ...c, notesLeft: (c.notesLeft ?? 3) - 1 } : undefined));
    if (r?.committed) { await S.net.push(`${base()}/notes/${s.room}`, { gid: gid(), text: NOTES[+k], at: now() }); toast('쪽지를 붙였어요.'); }
  });
}

/* ---------------- 사건 ---------------- */
const stakeIcons = o => (o.stake || []).map(k => STAKES[k]?.icon || '').join(' ');
function renderEvent(s, head) {
  const ev = EVENTS[s.ev.id], votes = s.ev.votes || {}, on = online();
  const opts = F.optionsFor(s.ev.id, s, { roles: roles(), pocket: me().pocket || {} });
  const mine = votes[S.pid];
  const roomScene = ROOMS[s.room] ? sceneHtml(s, s.room, { dim: true, hot: false }) : '';
  app.innerHTML = `${head}<main class="stage">${roomScene}
    <div class="paper torn"><h2>${esc(ev.title)}</h2>${noticeHtml(s)}${ev.text.map(t => `<p>${esc(t)}</p>`).join('')}
      ${s.ev.id === 'gate' ? `<p class="pen">남은 쇠사슬 ${s.chains ?? 2}개</p>` : ''}
      <div class="opts" role="radiogroup">${opts.map((o, i) => {
        const clue = o.clue && s.pages?.[o.clue];
        const tag = clue ? '<span class="tag c">📜 규칙서에 있다</span>' : o.req?.ally ? `<span class="tag">${ALLIES[o.req.ally].icon} 동료</span>` : o.req?.role ? `<span class="tag">${ROLES[o.req.role].icon} ${ROLES[o.req.role].name}</span>` : o.req?.item ? `<span class="tag">${ITEMS[o.req.item].icon}</span>` : '';
        const st = o.stat && !clue ? `${STAT_NAME[o.stat]} 판정` : '';
        return `<button class="opt ${mine === o.id ? 'mine' : ''}" role="radio" aria-checked="${mine === o.id}" data-opt="${o.id}"><span class="num">${i + 1}</span>${tag}<span>${esc(o.t)}</span><span class="stk">${st} ${stakeIcons(o)}</span></button>`;
      }).join('')}</div>
      <p class="voted">${on.filter(p => votes[p]).length}/${on.length}명 골랐어요 · 모두 고르면 룰렛이 돌아가요 · <span id="timer"></span></p>
    </div></main>`;
  wireBar();
  app.querySelectorAll('[data-opt]').forEach(b => b.onclick = async () => {
    const seq = gs()?.ev?.seq;
    await gtx(c => (c.phase === 'event' && c.ev?.seq === seq ? { ...c, ev: { ...c.ev, votes: { ...(c.ev.votes || {}), [S.pid]: b.dataset.opt } } } : undefined));
  });
}

const SLICE_COLORS = ['#F2CF62', '#A597E0', '#7FC8A9', '#DD5F6B', '#8FB8E8', '#E9A66B'];
function renderResult(s, head) {
  const r = s.result, ev = EVENTS[r.ev], o = ev.options.find(x => x.id === r.opt);
  const total = r.slices.reduce((a, x) => a + x.n, 0);
  let acc = 0; const stops = []; let target = 0;
  r.slices.forEach((x, i) => { const a0 = acc / total * 360, a1 = (acc + x.n) / total * 360; stops.push(`${SLICE_COLORS[i % 6]} ${a0}deg ${a1}deg`); if (x.opt === r.opt) target = (a0 + a1) / 2; acc += x.n; });
  const key = s.seq + ':' + r.at;
  const animate = !S.ui.anim[key] && total > 1;
  const finalRot = 360 * 4 + (360 - target);
  const ack = s.ack || {}, on = online();
  const j = r.judge;
  const autoTxt = r.auto === 'clue' ? '📜 규칙서에 적힌 대로 했다 → 자동 성공' : r.auto === 'weird' ? '엉뚱한 선택은 판정 없이 정해진 결과' : r.auto === 'need' ? (r.outcome === 'ok' ? '필요한 것을 모두 갖췄다' : '필요한 것이 모자랐다') : '';
  const heroBtn = r.stat === 'str' && r.outcome === 'fail' && !r.rerolled && me().role === 'hero' && r.voters.includes(S.pid) && !me().used?.hero;
  app.innerHTML = `${head}<main class="stage"><div class="paper torn">
    <h2>${esc(ev.title)}</h2>
    <div class="wheelwrap">${total ? `<div class="wheelbox"><span class="wheelptr">▼</span><div class="wheel" id="wheel" style="background:conic-gradient(${stops.join(',')});transform:rotate(${animate ? 0 : finalRot}deg)"></div></div>
      <div class="legend">${r.slices.map((x, i) => `<div><i style="background:${SLICE_COLORS[i % 6]}"></i>${esc(ev.options.find(y => y.id === x.opt)?.t)} ${x.n}명</div>`).join('')}</div>` : '<p class="pen">아무도 고르지 않아서 학교가 대신 골랐다.</p>'}</div>
    <div id="reveal" class="${animate ? 'hide' : ''}">
      <h3 style="margin-top:8px">뽑힌 행동: ${esc(o.t)}</h3>
      ${j ? `<p class="dice">🎲 ${j.dice[0]} + ${j.dice[1]} · ${STAT_NAME[r.stat]} ${j.best}${j.crowd ? ` · 함께 고른 친구 +${j.crowd}` : ''}${(s.res.battery <= 0) ? ' · 어둠 −2' : ''} = ${j.score} (목표 ${r.dc})</p>` : `<p class="pen">${esc(autoTxt)}</p>`}
      <p><span class="outcome ${r.outcome}">${r.outcome === 'ok' ? '성공' : r.outcome === 'part' ? '아슬아슬' : '실패'}</span>${r.rerolled ? ' <span class="pen">(용사가 다시 굴림)</span>' : ''}</p>
      <p>${esc(r.t)}</p>
      <p class="fxline">${esc(gainText(r.fx)) || '변화 없음'}</p>
      ${r.weird ? `<p class="pen">엉뚱한 선택을 고른 친구에게 흔적이 남았다…</p>` : ''}
    </div></div>
    <div class="actions"><span class="voted">${on.filter(p => ack[p]).length}/${on.length}명 확인</span><span class="grow"></span>
      ${heroBtn ? '<button class="ghost" data-a="hero">🛡️ 용사: 다시 굴리기</button>' : ''}
      <button data-a="ok" ${ack[S.pid] ? 'disabled' : ''}>${ack[S.pid] ? '친구들을 기다려요' : '확인'}</button></div></main>`;
  wireBar();
  if (animate) {
    S.ui.anim[key] = 1;
    requestAnimationFrame(() => requestAnimationFrame(() => { const w = $('#wheel'); if (w) w.style.transform = `rotate(${finalRot}deg)`; }));
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => $('#reveal')?.classList.remove('hide'), reduce ? 0 : 1900);
  }
  app.querySelector('[data-a="ok"]').onclick = () => gtx(c => (c.phase === 'result' ? { ...c, ack: { ...(c.ack || {}), [S.pid]: true } } : undefined));
  const hb = app.querySelector('[data-a="hero"]');
  if (hb) hb.onclick = async () => {
    const r2 = await gtx(c => F.rerollHero(c, memberPlayers(), S.pid, now(), Math.random));
    if (r2?.committed) await S.net.update(`${base()}/players/${S.pid}/used`, { hero: true });
  };
}

/* ---------------- 지도 ---------------- */
function renderMap(s, head) {
  const floor = S.ui.floor || s.floor || '1';
  const mem = members(), mv = F.mover(s, mem, online()), iMove = mv === S.pid;
  const known = F.floorKnown(s, floor);
  const rooms = Object.entries(ROOMS).filter(([id, r]) => r.floor === floor && F.mapVisible(s, id));
  const holes = rooms.map(([id, r]) => `<ellipse cx="${(r.mx * 1.5).toFixed(1)}" cy="${r.my}" rx="${s.visited?.[id] || id === s.room ? 18 : 15}" ry="${s.visited?.[id] || id === s.room ? 16 : 14}" fill="url(#holeg)"/>`).join('');
  const fog = MAP_IMAGES[floor] ? `<svg class="fog" viewBox="0 0 150 100" preserveAspectRatio="none" aria-hidden="true"><defs><radialGradient id="holeg"><stop offset="55%" stop-color="black"/><stop offset="100%" stop-color="white"/></radialGradient><mask id="fogm"><rect width="150" height="100" fill="white"/>${known ? holes : ''}</mask></defs><rect width="150" height="100" fill="rgba(10,12,30,.86)" mask="url(#fogm)"/>${known && ROOMS[s.room]?.floor === floor ? `<radialGradient id="hereg"><stop offset="0%" stop-color="rgba(255,226,150,.38)"/><stop offset="100%" stop-color="rgba(255,226,150,0)"/></radialGradient><ellipse cx="${(ROOMS[s.room].mx * 1.5).toFixed(1)}" cy="${ROOMS[s.room].my}" rx="19" ry="17" fill="url(#hereg)"/>` : ''}</svg>${known ? '' : '<div class="fogtext">아직 모르는 층</div>'}` : '';
  const here = ROOMS[s.room];
  const pings = {}; for (const [p, rid] of Object.entries(s.pings || {})) (pings[rid] = pings[rid] || []).push(pname(p));
  const lines = []; for (const [id, r] of rooms) for (const l of r.links) if (ROOMS[l].floor === floor && id < l) lines.push(`<line x1="${r.mx}%" y1="${r.my}%" x2="${ROOMS[l].mx}%" y2="${ROOMS[l].my}%" stroke="rgba(241,234,214,.35)" stroke-width="4" stroke-dasharray="${(id === s.room || l === s.room) ? '0' : '8 8'}"/>`);
  const preview = (s.party || []).includes('haram') || s.bag?.map_piece;
  app.innerHTML = `${head}<main class="stage">
    <div class="actions"><div class="floors">${FLOORS.map(f => `<button class="small ${f.id === floor ? 'on' : ''}" data-floor="${f.id}">${f.name}${f.id === s.floor ? ' ●' : F.floorKnown(s, f.id) ? '' : ' ?'}</button>`).join('')}</div>
      <span class="grow"></span>${me().role === 'detective' && !me().used?.detective ? '<button class="ghost small" data-a="detect">🔍 탐정: 미리 보기</button>' : ''}</div>
    <div class="map ${MAP_IMAGES[floor] ? 'pic' : ''}" style="${MAP_IMAGES[floor] ? `background-image:url(img/${MAP_IMAGES[floor]}.webp)` : ''}">${s.hunt && !s.hunt.found && !s.hunt.closed ? `<button class="hot huntmoon" style="left:${s.hunt.x}%;top:${s.hunt.y}%" data-hunt="1" aria-label="달 조각">🌙</button>` : ''}
      ${MAP_IMAGES[floor] ? fog : `<svg aria-hidden="true">${lines.join('')}</svg>`}
      ${MAP_IMAGES[floor] && known ? rooms.filter(([, r]) => r.lx != null).map(([id, r]) => `<span class="mlabel ${id === s.room ? 'here' : ''}" style="left:${r.lx}%;top:${r.ly}%" aria-hidden="true">${esc(r.name.replace(/^(\d층|지하)\s*/, ''))}${id === s.room ? ' <small>(지금 있는 곳)</small>' : ''}</span>`).join('') : ''}
      ${rooms.map(([id, r]) => {
        const isHere = id === s.room, link = here.links.includes(id), cm = F.canMove(s, id);
        const hidden = r.hidden && !s.flags?.[r.hidden];
        if (hidden && !isHere) return '';
        const visited = !!s.visited?.[id];
        const cross = r.links.filter(l => ROOMS[l].floor !== floor).map(l => { const fn = FLOORS.find(f => f.id === ROOMS[l].floor).name; return ROOMS[l].name.startsWith(fn) ? ROOMS[l].name : `${fn} ${ROOMS[l].name}`; });
        if (MAP_IMAGES[floor]) return `<button class="spot ${isHere ? 'here' : ''}" style="left:${r.mx}%;top:${r.my}%" data-room="${id}" aria-label="${esc(r.name)}${isHere ? ' (지금 있는 곳)' : ''}">${pings[id] ? `<span class="ping">${esc(pings[id].join(','))}</span>` : ''}</button>`;
        return `<button class="node ${isHere ? 'here' : ''} ${link && cm.ok ? 'go' : ''} ${link && !cm.ok ? 'locked' : ''} ${visited ? '' : 'unknown'}" style="left:${r.mx}%;top:${r.my}%" data-room="${id}">
          <span class="ic">${link && !cm.ok ? '🔒' : r.icon}</span><span class="nm">${esc(r.name)}${visited && s.visited[id].ev ? ' ✓' : ''}</span>
          ${cross.length ? `<span class="stair">↕ ${esc(cross.join(', '))}</span>` : ''}${pings[id] ? `<span class="ping">${esc(pings[id].join(','))}</span>` : ''}</button>`;
      }).join('')}</div>
    <div class="paper torn">${noticeHtml(s)}<p>${MAP_IMAGES[floor] ? `지금 있는 곳: <b>${esc(ROOMS[s.room].name)}</b> (가장 따뜻하게 빛나는 방). ` : ''}${iMove ? `<b>이번 이동 담당은 나!</b> ${MAP_IMAGES[floor] ? '밝은 이웃 방을 눌러' : '초록 테두리 방을 눌러'} 이동해요. 친구들이 찍은 핀을 참고해요.` : `이번 이동 담당은 <b>${esc(pname(mv))}</b>. 가고 싶은 방을 누르면 핀을 찍어요.`}</p>
      <p class="pen">${F.mapRevealAll(s) ? `${(s.party || []).includes('haram') ? '하람 언니' : '탈출 지도 조각'} 덕분에 학교 전체가 보여요. ` : '어두운 곳은 아직 모르는 곳이에요. 가 본 방은 지도에 밝게 남아요. '}이동할 때마다 🔦 배터리 1을 써요.${(s.party || []).includes('jiu') ? ` 지우의 지름길 ${s.jiuShort ?? 3}번 남음.` : ''} ${preview ? '안 가 본 방을 누르면 어떤 곳인지 미리 볼 수 있어요.' : ''}</p></div></main>`;
  wireBar();
  app.querySelectorAll('[data-floor]').forEach(b => b.onclick = () => { S.ui.floor = b.dataset.floor; render(); });
  app.querySelectorAll('[data-hunt]').forEach(b => b.onclick = async () => { const r = await gtx(c => F.findHunt(c, S.pid)); if (r?.committed) toast('달 조각을 찾았다!'); });
  const det = app.querySelector('[data-a="detect"]'); if (det) det.onclick = () => { S.ui.detect = !S.ui.detect; toast(S.ui.detect ? '미리 볼 방을 눌러요 (한 판에 1번)' : '미리 보기를 그만뒀어요'); };
  app.querySelectorAll('[data-room]').forEach(b => b.onclick = () => tapRoom(b.dataset.room));
}
async function tapRoom(id) {
  const s = gs(), r = ROOMS[id], link = ROOMS[s.room].links.includes(id), cm = F.canMove(s, id);
  if (S.ui.detect && r.preview) {
    S.ui.detect = false; await S.net.update(`${base()}/players/${S.pid}/used`, { detective: true });
    return modal(`<h3>🔍 ${esc(r.name)} 미리 보기</h3><p>${esc(r.preview)}</p><div class="mbtns"><button data-m="x">알았다</button></div>`, closeModal);
  }
  const kindTxt = { ambush: '들어가자마자 사건이 터지는 곳', after: '무언가를 건드리면 사건이 시작되는 곳', trap: '함정이 숨은 곳', exit: '밖으로 나가는 출구' }[r.kind];
  const preview = ((s.party || []).includes('haram') || s.bag?.map_piece) && !s.visited?.[id];
  const mine = F.mover(s, members(), online()) === S.pid;
  if (id === s.room) return modal(`<h3>${r.icon} ${esc(r.name)}</h3><p>지금 있는 곳이에요.</p>${ROOMS[s.room].kind !== 'exit' ? '<div class="mbtns"><button class="ghost" data-m="x">닫기</button><button data-m="back">이 방 다시 살펴보기</button></div>' : ''}`, async k => { closeModal(); if (k === 'back') await gtx(c => (c.phase === 'map' ? { ...c, phase: 'room' } : undefined)); });
  if (!link) return modal(`<h3>${r.icon} ${esc(r.name)}</h3><p>여기서 바로 갈 수 없는 곳이에요.</p>${preview ? `<p class="pen">${(s.party || []).includes('haram') ? '하람 언니' : '탈출 지도 조각'}: ${esc(kindTxt)}</p>` : ''}<div class="mbtns"><button data-m="x">닫기</button></div>`, closeModal);
  if (!cm.ok) return modal(`<h3>🔒 ${esc(r.name)}</h3><p>${esc(cm.why)}</p><div class="mbtns"><button data-m="x">닫기</button></div>`, closeModal);
  const info = preview ? `<p class="pen">${(s.party || []).includes('haram') ? '하람 언니' : '탈출 지도 조각'}: ${esc(kindTxt)}</p>` : '';
  if (!mine) {
    await gtx(c => (c.phase === 'map' ? { ...c, pings: { ...(c.pings || {}), [S.pid]: id } } : undefined));
    if (info) modal(`<h3>${r.icon} ${esc(r.name)}</h3>${info}<p>핀을 찍었어요.</p><div class="mbtns"><button data-m="x">닫기</button></div>`, closeModal);
    return;
  }
  modal(`<h3>${r.icon} ${esc(r.name)}(으)로 갈까요?</h3>${info}<p>🔦 배터리 ${(s.party || []).includes('jiu') && (s.jiuShort ?? 3) > 0 ? '0 (지우의 지름길)' : '1'}을 써요.</p>
    <div class="mbtns"><button class="ghost" data-m="x">아니요</button><button data-m="go">이동하기</button></div>`, async k => {
    closeModal(); if (k !== 'go') return;
    S.ui.floor = null; S.ui.text = null;
    await gtx(c => (c.phase === 'map' && F.canMove(c, id).ok ? F.moveTo(c, id, now()) : undefined));
  });
}

/* ---------------- 규칙서·가방·동료 ---------------- */
function showBook() {
  const s = gs();
  modal(`<h2>📜 재학생 안전 수칙</h2>${Object.entries(PAGES).map(([k, p]) => s.pages?.[k] ? `<p><b>${esc(p.name)}</b> ${esc(p.rule)}</p>` : `<p class="pen">${esc(p.name)} — 찢겨 나갔다</p>`).join('')}
    <h3 style="margin-top:10px">🔮 학교의 비밀 ${secretCount(s)}개</h3>${Object.entries(SECRETS).filter(([k]) => s.secrets?.[k]).map(([, x]) => `<p><b>${esc(x.name)}</b> ${esc(x.text)}</p>`).join('') || '<p class="pen">아직 아무것도 모른다.</p>'}
    <h3 style="margin-top:10px">우리의 목표</h3>${GOALS.map(g => `<p>· ${esc(g)}</p>`).join('')}
    <p class="pen">구한 사람 ${rescuedCount(s)}명</p><div class="mbtns"><button data-m="x">닫기</button></div>`, closeModal);
}
function showBag() {
  const s = gs(), pocket = me().pocket || {};
  const bag = Object.entries(s.bag || {}).filter(([, v]) => v);
  const pk = Object.entries(pocket).filter(([, v]) => v);
  modal(`<h2>🎒 모둠 가방</h2>${bag.map(([k, v]) => `<p>${ITEMS[k].icon} ${esc(ITEMS[k].name)} ×${v} <span class="pen">${esc(ITEMS[k].desc)}</span> ${ITEMS[k].use ? `<button class="small" data-m="bag:${k}">쓰기</button>` : ''}</p>`).join('') || '<p class="pen">비어 있다.</p>'}
    <h3 style="margin-top:10px">내 주머니</h3>${pk.map(([k, v]) => `<p>${ITEMS[k].icon} ${esc(ITEMS[k].name)} ×${v} ${ITEMS[k].use ? `<button class="small" data-m="pk:${k}">쓰기</button>` : ''} <button class="small ghost" style="color:var(--ink)" data-m="give:${k}">가방에 넣기</button></p>`).join('') || '<p class="pen">비어 있다.</p>'}
    <div class="mbtns"><button data-m="x">닫기</button></div>`, async k => {
    if (k === 'x') return closeModal();
    const [how, item] = k.split(':'); closeModal();
    if (how === 'bag') await gtx(c => (c.bag?.[item] ? applyFx(applyFx(c, { useItem: item }), ITEMS[item].use) : undefined));
    if (how === 'pk' || how === 'give') {
      const r = await S.net.tx(`${base()}/players/${S.pid}/pocket/${item}`, v => (v > 0 ? v - 1 : undefined));
      if (r.committed) await gtx(c => (how === 'pk' ? applyFx(c, ITEMS[item].use) : applyFx(c, { item })));
    }
  });
}
function showParty() {
  const s = gs(), p = me();
  const party = s.party || [], waiting = s.waiting || [];
  const medic = p.role === 'medic' && !p.used?.medic;
  const nurseHeal = party.includes('nurse') && !s.flags?.nurseHealed;
  modal(`<h2>🧑 함께 가는 동료 ${party.length}/${MAX.party}</h2>
    ${party.map(a => `<p><b>${ALLIES[a].icon} ${esc(ALLIES[a].name)}</b> ${esc(ALLIES[a].desc)}<br><span class="pen">힘: ${esc(ALLIES[a].power)} · 약점: ${esc(ALLIES[a].weak)}</span>${a === 'fake34' ? ` <button class="small" data-m="reveal">정체를 밝힌다</button>` : ''}</p>`).join('') || '<p class="pen">아직 아무도 없다.</p>'}
    ${waiting.length ? `<p class="pen">보건실에서 기다리는 사람: ${waiting.map(a => ALLIES[a].name).join(', ')}</p>` : ''}
    <p class="pen">구한 사람 ${rescuedCount(s)}명${Object.keys(s.rescued || {}).filter(k => RESCUE[k]).map(k => ` · ${RESCUE[k].name}`).join('')}</p>
    <h3 style="margin-top:10px">모둠원</h3>${members().map(m => { const q = S.data.players[m]; return `<p>${esc(q.name)} ${q.role ? `${ROLES[q.role].icon} ${ROLES[q.role].name}` : ''} <span class="pen">${q.stats ? STATS.map(k => `${STAT_NAME[k]} ${q.stats[k]}`).join(' · ') : ''}</span></p>`; }).join('')}
    <div class="mbtns">${medic ? '<button data-m="medic">🩹 보건부장: 용기 회복</button>' : ''}${nurseHeal ? '<button data-m="nurse">👩‍⚕️ 보건 선생님: 용기 회복</button>' : ''}<button class="ghost" style="color:var(--ink)" data-m="x">닫기</button></div>`, async k => {
    closeModal();
    if (k === 'medic') { const r = await gtx(c => applyFx(c, { heart: 1 })); if (r?.committed) await S.net.update(`${base()}/players/${S.pid}/used`, { medic: true }); }
    if (k === 'nurse') await gtx(c => (c.flags?.nurseHealed ? undefined : applyFx(c, { heart: 1, flag: 'nurseHealed' })));
    if (k === 'reveal') reveal34();
  });
}
async function reveal34() {
  const s = gs(); if (s.reveal34?.[s.room]) return toast('이 방에서는 이미 시도했어요. 다른 방에서 다시 해 봐요.');
  const nurse = (s.party || []).includes('nurse');
  const d = [rollDie(Math.random), rollDie(Math.random)], sc = d[0] + d[1] + (me().stats?.eye || 1);
  const ok = nurse || sc >= 13;
  await gtx(c => { let n = { ...c, reveal34: { ...(c.reveal34 || {}), [c.room]: true } }; n = ok ? applyFx(n, { lose: 'fake34', secret: 's2' }) : applyFx(n, { moon: 1 }); return n; });
  modal(`<h3>🙂 34번의 정체</h3><p>${nurse ? '보건 선생님이 체온을 쟀다. "체온이… 없어." ' : `🎲 ${d[0]}+${d[1]} + 눈치 ${me().stats?.eye || 1} = ${sc} (목표 13) `}${ok ? '34번이 깜짝 놀라 거울 속으로 사라졌다. 남은 쪽지: 「학교는 너희가 좋아서 그래」' : '34번이 웃으며 손을 꼭 잡는다. 손이 더 차가워졌다. (달빛 +1)'}</p><div class="mbtns"><button data-m="x">닫기</button></div>`, closeModal);
}
function showSwap() {
  const s = gs(), waiting = s.waiting || [], party = s.party || [];
  if (!waiting.length) return;
  modal(`<h3>🪑 보건실에서 기다리는 사람들</h3><p>함께 갈 동료를 바꿀 수 있어요. 데려갈 사람을 고르면 지금 동료 한 명과 자리를 바꿔요.</p>
    ${waiting.map(w => party.length < MAX.party ? `<button class="opt" data-m="in:${w}">${ALLIES[w].icon} ${esc(ALLIES[w].name)} 데려가기</button>` : party.map(p => `<button class="opt" data-m="sw:${w}:${p}">${ALLIES[w].icon} ${esc(ALLIES[w].name)} ↔ ${ALLIES[p].icon} ${esc(ALLIES[p].name)}</button>`).join('')).join('')}
    <div class="mbtns"><button class="ghost" style="color:var(--ink)" data-m="x">그대로 두기</button></div>`, async k => {
    closeModal(); if (k === 'x') return;
    const [how, w, p] = k.split(':');
    await gtx(c => {
      const n = { ...c, party: [...(c.party || [])], waiting: [...(c.waiting || [])] };
      if (!n.waiting.includes(w)) return undefined;
      n.waiting = n.waiting.filter(x => x !== w);
      if (how === 'sw') { if (!n.party.includes(p)) return undefined; n.party = n.party.filter(x => x !== p); n.waiting.push(p); }
      if (n.party.length >= MAX.party) return undefined;
      n.party.push(w); return n;
    });
  });
}

/* ---------------- 결말 ---------------- */
// 새 판이 시작되면 내 지난 역할·능력치·손전등 횟수·주머니를 비우고 화면 기억도 처음으로
let uiRound = 1, clearedAt = 0;
function newRound(s) {
  if (uiRound !== (s.round || 1)) { uiRound = s.round || 1; S.ui = { floor: null, seen: {}, anim: {}, text: null, dice: null, pick: null, sharedAt: S.ui.sharedAt, dex: false }; }
  if (Date.now() - clearedAt < 3000) return; clearedAt = Date.now(); // 지워지지 않았으면 3초 뒤에 다시
  S.net.update(`${base()}/players/${S.pid}`, { role: null, stats: null, dice: null, looks: null, pocket: null, used: null, round: s.round || 1 });
}
async function pressAgain() {
  const r = await gtx(c => F.pressAgain(c, S.pid));
  if (r?.committed) await gtx(c => (c.phase === 'ending' && F.allAgain(c, online()) ? F.restartGroup(c, now()) : undefined));
}
function renderEnding(s) {
  const e = ENDINGS[s.ending];
  if (!S.ui.dex) { S.ui.dex = true; S.net.set(`${base()}/dex/${s.ending}/${gid()}`, true); }
  const marks = Object.entries(s.marks || {});
  const typeName = { true: '진 결말', happy: '행복한 결말', secret: '비밀 결말', esc: '탈출 결말', narrow: '탈출 결말', half: '탈출 결말', fail: '실패 결말', weird: '동화 결말' }[e.type];
  const allies = (s.party || []).concat(s.waiting || []).filter(a => !ALLIES[a]?.fake).map(a => ALLIES[a].name);
  app.innerHTML = `<main class="stage ending"><div class="paper torn">
    <p class="pen">${esc(group().name)} · ${esc(typeName)}</p><h2>${esc(e.name)}</h2>
    ${e.text.map(t => `<p>${esc(t)}</p>`).join('')}
    ${allies.length ? `<p class="say">함께 나온 사람: ${esc(allies.join(', '))}${Object.keys(s.rescued || {}).filter(k => RESCUE[k]).map(k => `, ${RESCUE[k].name}`).join('')}</p>` : ''}
    ${marks.length ? `<h3 style="margin-top:10px">학교가 남긴 흔적</h3><ul class="marks">${marks.map(([p, ks]) => `<li><b>${esc(pname(p))}</b>: ${[...new Set(ks.map(k => F.markText(k)))].map(esc).join(' / ')}</li>`).join('')}</ul>` : ''}
    <p class="score">${s.score}점</p>
    <p class="pen">결말 ${{ true: 100, happy: 80, secret: 70, esc: 50, narrow: 40, half: 40, fail: 20, weird: 10 }[e.type]} + 구한 사람 ${rescuedCount(s)}×10 + 규칙서 ${pageCount(s)}×5 + 남은 용기 ${s.res.heart}×3 + 비밀 ${secretCount(s)}×2</p>
    <p class="pen">결말 쪽지: ${esc(e.hint)}</p>
  </div><p style="text-align:center;font-family:var(--story)">TV 화면에서 반 전체 순위를 확인해요.</p>
  <div class="actions" style="justify-content:center">${(() => { const on = online(), n = on.filter(p => s.again?.[p]).length, mine = !!s.again?.[S.pid];
    return `<button id="again" ${mine ? 'disabled' : ''}>${mine ? `친구들을 기다려요 (${n}/${on.length})` : `🔁 처음부터 다시 하기 (역할 고르기부터)${n ? ` ${n}/${on.length}` : ''}`}</button>`; })()}</div>
  <p class="pen" style="text-align:center">모둠 친구가 모두 누르면 새 판이 시작돼요. 이번 점수는 기록으로 남아요.</p></main>`;
  $('#again').onclick = pressAgain;
}

/* ---------------- 전체 화면 · 실수로 나가기 막기 ---------------- */
// 웹페이지는 홈·최근 앱 제스처까지는 막을 수 없어요. 뒤로 가기·새로고침·확대·길게 누르기를 막고, 화면을 누를 때마다 전체 화면으로 돌아가요.
let wake = null, guarded = false;
function goFull() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  if (!guarded) { guarded = true; history.pushState({ dm: 1 }, ''); }
  if (!wake && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then(w => { wake = w; w.addEventListener('release', () => { wake = null; }); }).catch(() => {});
}
document.addEventListener('pointerdown', goFull, true);
addEventListener('popstate', () => { history.pushState({ dm: 1 }, ''); toast('게임 중에는 뒤로 갈 수 없어요.'); });
addEventListener('beforeunload', e => { if (S.code && S.pid) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());

/* ---------------- 시작 ---------------- */
(async function boot() {
  const code = ls.get('dm-code'), pid = code ? ls.get('dm-pid-' + code) : null;
  if (QS.get('c') && QS.get('c') !== code) return renderJoin();
  if (code && pid) {
    try { S.net = await getNet(); const p = await S.net.get(`${ROOT}/${code}/players/${pid}`); if (p) return start(code, pid); } catch (e) { console.error(e); }
  }
  renderJoin();
})();
