/* 달무리초 탐사대 — 선생님 화면 (교실 TV) */
import { getNet, ls, esc, QS, LOCAL, ROOT } from './net.js';
import * as F from './flow.js';
import { ROOMS, EVENTS, ENDINGS, ALLIES } from './story.js';
import { ROLES, newGroupState, rescuedCount, pageCount, secretCount } from './engine.js';

const $ = s => document.querySelector(s);
const app = $('#app');
const T = { net: null, code: null, data: null, sel: null, size: 4, tab: 'groups', huntTimer: null };
const now = () => T.net.now();
const base = () => `${ROOT}/${T.code}`;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3000); }
function ask(title, msg, ok = '확인') {
  return new Promise(res => {
    const m = $('#modal');
    m.innerHTML = `<div class="paper torn"><h3>${esc(title)}</h3><p>${esc(msg)}</p><div class="mbtns"><button class="ghost" style="color:var(--ink)" data-m="0">취소</button><button data-m="1">${esc(ok)}</button></div></div>`;
    m.classList.add('show');
    m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; m.classList.remove('show'); m.innerHTML = ''; res(b.dataset.m === '1'); };
  });
}

const players = () => Object.entries(T.data?.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const groups = () => Object.entries(T.data?.groups || {}).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));

async function boot() {
  try { T.net = await getNet(); } catch (e) { app.innerHTML = '<p class="paper">서버에 연결하지 못했어요. 인터넷을 확인하고 새로고침해 주세요.</p>'; return; }
  T.net.onConn(v => $('#conn').classList.toggle('show', !v));
  const saved = ls.get('dm-teacher-code');
  if (saved && await T.net.get(`${ROOT}/${saved}/meta`)) return open(saved);
  renderStart();
}
function renderStart() {
  app.innerHTML = `<section class="title"><div class="moon" aria-hidden="true"></div><h1>달무리초 탐사대</h1>
    <div class="paper torn joinbox"><h3>선생님 화면</h3><p>방을 만들면 학생들이 TV의 QR이나 방 번호로 들어와요.</p><button id="mk">새 방 만들기</button></div></section>`;
  $('#mk').onclick = makeRoom;
}
async function makeRoom() {
  try {
    let code;
    for (let i = 0; i < 20; i++) { code = String(1000 + Math.floor(Math.random() * 9000)); if (!(await T.net.get(`${ROOT}/${code}/meta`))) break; }
    await T.net.set(`${ROOT}/${code}/meta`, { status: 'lobby', created: now() });
    open(code);
  } catch (e) {
    console.error(e);
    toast(/permission/i.test(String(e)) ? '데이터베이스가 이 게임의 저장을 막고 있어요. Firebase 보안 규칙에 dalmuriTrpg 칸을 열어 주세요.' : '방을 만들지 못했어요. 인터넷을 확인해 주세요.');
  }
}
function open(code) {
  T.code = code; ls.set('dm-teacher-code', code);
  T.net.on(base(), d => { T.data = d || {}; render(); });
  setInterval(huntTick, 1000);
}

function studentUrl() {
  const u = new URL('index.html', location.href); u.searchParams.set('c', T.code);
  if (LOCAL) { u.searchParams.set('localnet', ''); }
  return u.toString();
}
function qrSvg(text) {
  try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { return ''; }
}

function render() {
  if (!T.data?.meta) { ls.del('dm-teacher-code'); return renderStart(); }
  const playing = T.data.meta.status === 'playing';
  app.innerHTML = `<div class="top"><h1>🌕 달무리초 탐사대</h1>
    <div class="codebox"><div id="qr">${qrSvg(studentUrl())}</div><div><div class="code">${T.code}</div><div class="url">${esc(studentUrl())}</div></div></div>
    <button class="ghost" id="newroom">새 방</button></div>
    <div class="tabs">${[['groups', playing ? '모둠 현황' : '모둠 만들기'], ['rank', '순위'], ['dex', '결말 도감']].map(([k, n]) => `<button class="small ${T.tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
    <div id="body"></div>`;
  $('#newroom').onclick = async () => { if (await ask('새 방을 만들까요?', '지금 방의 학생들은 새 방 번호로 다시 들어와야 해요.', '새 방 만들기')) { ls.del('dm-teacher-code'); location.reload(); } };
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { T.tab = b.dataset.tab; render(); });
  const body = $('#body');
  if (T.tab === 'rank') return renderRank(body);
  if (T.tab === 'dex') return renderDex(body);
  if (!playing) return renderLobby(body);
  renderMonitor(body);
}

/* ---------------- 모둠 만들기 ---------------- */
function renderLobby(body) {
  const ps = players();
  const n = Math.max(1, Math.ceil(ps.length / T.size));
  const gids = Array.from({ length: n }, (_, i) => 'g' + (i + 1));
  const by = Object.fromEntries(gids.map(g => [g, []])); const pool = [];
  for (const [id, p] of ps) (p.group && by[p.group] ? by[p.group] : pool).push([id, p]);
  body.innerHTML = `<div class="panel actions"><span class="sec">들어온 학생 ${ps.length}명</span>
    <label style="font-family:var(--story)">모둠 인원 <select id="size" style="font-size:18px">${[3, 4, 5].map(k => `<option ${k === T.size ? 'selected' : ''}>${k}</option>`).join('')}</select>명</label>
    <span class="grow"></span><button class="ghost" id="rand">랜덤 편성</button><button id="startall" ${ps.length ? '' : 'disabled'}>모둠 확정하고 시작</button></div>
    <p style="font-family:var(--story)">직접 정하려면 학생 이름을 누른 다음 모둠 칸을 누르세요.</p>
    <div class="pool">${pool.map(([id, p]) => chip(id, p)).join('') || '<span style="font-family:var(--story);opacity:.7">모두 모둠에 들어갔어요.</span>'}</div>
    <div class="cols">${gids.map(g => `<div class="gcard ${T.sel ? 'drop' : ''}" data-g="${g}"><h3>${g.slice(1)}모둠</h3><div class="pool">${by[g].map(([id, p]) => chip(id, p)).join('')}</div></div>`).join('')}</div>`;
  $('#size').onchange = e => { T.size = +e.target.value; render(); };
  $('#rand').onclick = async () => {
    const ids = ps.map(([id]) => id).sort(() => Math.random() - 0.5);
    const upd = {}; ids.forEach((id, i) => { upd[`${id}/group`] = gids[i % n]; });
    await T.net.update(`${base()}/players`, upd);
  };
  body.querySelectorAll('[data-p]').forEach(c => c.onclick = e => { e.stopPropagation(); T.sel = T.sel === c.dataset.p ? null : c.dataset.p; render(); });
  body.querySelectorAll('[data-g]').forEach(c => c.onclick = async () => { if (!T.sel) return; const p = T.sel; T.sel = null; await T.net.update(`${base()}/players/${p}`, { group: c.dataset.g }); });
  $('#startall').onclick = startGame;
}
function chip(id, p) { return `<button class="chip ${T.sel === id ? 'sel' : ''} ${p.online === false ? 'off' : ''}" data-p="${id}">${esc(p.name)}${p.role ? ' ' + ROLES[p.role].icon : ''}</button>`; }
async function startGame() {
  const ps = players(), unassigned = ps.filter(([, p]) => !p.group);
  if (unassigned.length && !(await ask('모둠이 없는 학생이 있어요', `${unassigned.map(([, p]) => p.name).join(', ')} 학생은 모둠이 없어요. 그대로 시작할까요? (나중에 모둠 현황에서 넣을 수 있어요)`, '시작'))) return;
  const used = [...new Set(ps.map(([, p]) => p.group).filter(Boolean))];
  const upd = {};
  for (const g of used) if (!T.data.groups?.[g]) upd[`groups/${g}`] = { name: `${g.slice(1)}모둠`, state: { ...newGroupState(now()), phase: 'setup' } };
  upd['meta/status'] = 'playing';
  await T.net.update(base(), upd);
}

/* ---------------- 모둠 현황 ---------------- */
function phaseText(s) {
  if (!s) return '준비 중';
  const room = ROOMS[s.room]?.name || '';
  return ({ setup: '역할·주사위 고르는 중', intro: '프롤로그 읽는 중', map: `지도 · ${room}에서 갈 곳 고르는 중`, room: `${room} 탐색 중`,
    event: `${room} · 사건 「${EVENTS[s.ev?.id]?.title || ''}」`, result: `${room} · 결과 확인 중`, ending: `결말 「${ENDINGS[s.ending]?.name}」 ${s.score}점` })[s.phase] || s.phase;
}
function renderMonitor(body) {
  const ps = players(), gs = groups();
  const pool = ps.filter(([, p]) => !p.group || !T.data.groups?.[p.group]);
  const meta = T.data.meta, hunt = meta.hunt;
  const huntInfo = hunt?.open ? `<span class="sec">🌙 숨바꼭질 중 · ${gs.filter(([, g]) => g.state?.hunt?.seq === hunt.seq && g.state.hunt.found).length}/${gs.filter(([, g]) => g.state?.hunt?.seq === hunt.seq).length}모둠 찾음 · ${Math.max(0, Math.ceil((hunt.at + 180000 - now()) / 1000))}초</span> <button class="small" id="hclose">지금 마감</button>` : '';
  body.innerHTML = `<div class="panel"><span class="sec">반 전체 사건</span>
    <div class="cev"><button data-cev="bell">🔔 4시 44분의 종</button><button data-cev="roll">📢 출석 부르기 방송</button><button data-cev="hide" ${hunt?.open ? 'disabled' : ''}>🌙 반 전체 숨바꼭질 (3분)</button><button class="ghost" data-cev="moon">🌘 달이 기운다 (끝나기 5분 전)</button>${huntInfo}</div></div>
    ${pool.length ? `<div class="panel"><span class="sec">모둠이 없는 학생</span> <span style="font-family:var(--story)">이름을 누르고 모둠 칸을 누르면 넣어져요.</span><div class="pool">${pool.map(([id, p]) => chip(id, p)).join('')}</div></div>` : ''}
    <div class="cols">${gs.map(([g, grp]) => card(g, grp, ps)).join('')}</div>`;
  body.querySelectorAll('[data-cev]').forEach(b => b.onclick = () => classEvent(b.dataset.cev));
  const hc = $('#hclose'); if (hc) hc.onclick = closeHunt;
  body.querySelectorAll('[data-p]').forEach(c => c.onclick = e => { e.stopPropagation(); T.sel = T.sel === c.dataset.p ? null : c.dataset.p; render(); });
  body.querySelectorAll('.gcard[data-g]').forEach(c => c.onclick = async e => { if (e.target.closest('button')) return; if (!T.sel) return; const p = T.sel; T.sel = null; await T.net.update(`${base()}/players/${p}`, { group: c.dataset.g }); });
  body.querySelectorAll('[data-reset]').forEach(b => b.onclick = async () => {
    if (!(await ask(`${T.data.groups[b.dataset.reset].name}을 처음부터?`, '역할과 능력치는 그대로 두고 이야기를 프롤로그부터 다시 시작해요.', '다시 시작'))) return;
    const g = b.dataset.reset, upd = {};
    for (const [id, p] of players()) if (p.group === g) { upd[`players/${id}/looks`] = null; upd[`players/${id}/pocket`] = null; upd[`players/${id}/used`] = null; }
    upd[`groups/${g}/state`] = { ...newGroupState(now()), phase: 'intro', ready: {}, startedAt: now() };
    await T.net.update(base(), upd);
  });
}
function card(g, grp, ps) {
  const s = grp.state, mem = ps.filter(([, p]) => p.group === g);
  const r = s?.res;
  return `<div class="gcard ${T.sel ? 'drop' : ''}" data-g="${g}"><h3>${esc(grp.name)}${s?.hunt && s.hunt.seq === T.data.meta.hunt?.seq && s.hunt.found ? ' 🌙' : ''}</h3>
    <div class="pool">${mem.map(([id, p]) => `<span class="chip ${p.online === false ? 'off' : ''}">${esc(p.name)}${p.role ? ' ' + ROLES[p.role].icon : ''}</span>`).join('')}</div>
    <p class="ph">${esc(phaseText(s))}</p>
    ${r ? `<div class="stats"><span class="pill">♥ ${r.heart}</span><span class="pill">🔦 ${r.battery}</span><span class="pill ${r.moon >= 5 ? 'warn' : ''}">🌙 ${r.moon}</span><span class="pill">📜 ${pageCount(s)}/6</span><span class="pill">🧑 구출 ${rescuedCount(s)}</span><span class="pill">🔮 ${secretCount(s)}</span></div>` : ''}
    <div class="actions" style="margin-top:8px"><span class="grow"></span><button class="ghost small" data-reset="${g}">처음부터</button></div></div>`;
}
async function classEvent(id) {
  const names = { bell: '4시 44분의 종', roll: '출석 부르기 방송', hide: '반 전체 숨바꼭질', moon: '달이 기운다' };
  const msg = id === 'moon' ? '아직 끝나지 않은 모든 모둠이 정문으로 옮겨져요.' : '모든 모둠 태블릿에 사건이 바로 떠요.';
  if (!(await ask(`${names[id]}을(를) 일으킬까요?`, msg, '일으키기'))) return;
  const seq = Date.now(), at = now();
  const upd = { 'meta/cev': { id, seq, at } };
  if (id === 'hide') upd['meta/hunt'] = { seq, open: true, at };
  await T.net.update(base(), upd);
  toast(`${names[id]}!`);
}
async function huntTick() {
  const h = T.data?.meta?.hunt;
  if (h?.open && now() > h.at + 180000) await closeHunt();
}
let closing = false;
async function closeHunt() {
  const h = T.data?.meta?.hunt; if (!h?.open || closing) return; closing = true;
  try {
    const gs = groups().filter(([, g]) => g.state?.hunt?.seq === h.seq);
    const allFound = gs.length > 0 && gs.every(([, g]) => g.state.hunt.found);
    for (const [g] of gs) await T.net.tx(`${base()}/groups/${g}/state`, c => (c ? F.closeHunt(c, allFound) : undefined));
    await T.net.update(`${base()}/meta/hunt`, { open: false, allFound });
    toast(allFound ? '모든 모둠이 달 조각을 찾았어요! 배터리 +2' : '달 조각을 못 찾은 모둠이 있어요. 모두 달빛 +1');
  } finally { closing = false; }
}

/* ---------------- 순위·도감 ---------------- */
function renderRank(body) {
  const gs = groups().filter(([, g]) => g.state?.phase === 'ending').sort((a, b) => (b[1].state.score - a[1].state.score) || (a[1].state.endedAt - b[1].state.endedAt));
  const going = groups().filter(([, g]) => g.state && g.state.phase !== 'ending');
  const all = groups().filter(([, g]) => g.state);
  const best = (fn, label) => { if (!all.length) return ''; const top = [...all].sort((a, b) => fn(b[1].state) - fn(a[1].state))[0]; return fn(top[1].state) > 0 ? `<span class="pill">${label}: ${esc(top[1].name)}</span>` : ''; };
  body.innerHTML = `<div class="panel paper torn"><h2>🏆 탈출 순위</h2>
    <table class="rank">${gs.map(([g, grp], i) => `<tr><td>${i + 1}위</td><td>${esc(grp.name)}</td><td>${esc(ENDINGS[grp.state.ending].name)}</td><td><b>${grp.state.score}점</b></td></tr>`).join('') || '<tr><td>아직 결말에 닿은 모둠이 없어요.</td></tr>'}</table>
    ${going.length ? `<p class="pen">아직 탐사 중: ${going.map(([, g]) => esc(g.name)).join(', ')}</p>` : ''}</div>
    <div class="panel actions">${best(s => Object.values(s.marks || {}).reduce((a, x) => a + x.length, 0), '🌀 가장 이상한 모둠')}${best(s => s.res.battery, '🔦 가장 밝은 모둠')}${best(s => rescuedCount(s), '🧑 가장 많이 구한 모둠')}</div>`;
}
function renderDex(body) {
  const dex = T.data.dex || {};
  const name = g => T.data.groups?.[g]?.name || g;
  body.innerHTML = `<div class="panel"><span class="sec">결말 도감 ${Object.keys(dex).length}/15</span>
    <div class="dex">${Object.entries(ENDINGS).map(([k, e]) => dex[k] ? `<div><b>${esc(e.name)}</b><br>${Object.keys(dex[k]).map(name).map(esc).join(', ')}</div>` : `<div class="no"><b>???</b><br>${esc(e.hint)}</div>`).join('')}</div></div>`;
}

boot();
