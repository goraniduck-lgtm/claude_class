import * as E from './engine.js';
import { svg } from './art.js';
import { newsOf } from './lines.js';
import { Board } from './board.js?3';
import { getNet, ROOT, ls, esc } from './net.js';
import { $, app, toast, full, ask, SAFE } from './common.js';

let net, code = '', base = '', meta = null, players = {}, offs = [], cards = [], cache = {}, view = '', B = null, spot = null, spotAt = 0, news = [], advancing = false, prevRank = {}, shown = {}, doneAt = 0;
let cfg = Object.assign({ sec: 30, level: 1 }, ls.get('dmz-cfg') || {});
const LV = ['적게', '보통', '많이'], SEC = [20, 30, 45, 60, 0];
const err = e => { console.error(e); toast(/permission/i.test(String(e)) ? '서버 규칙에 dmzRobot 칸이 아직 없어요. 규칙을 먼저 추가해 주세요.' : '서버와 연결이 불안정해요.', 6000); };

async function boot() {
  app.innerHTML = '<main class="mid"><h1>탐사 본부를 여는 중…</h1></main>';
  try { net = await getNet(); const old = ls.get('dmz-tv');
    if (old && old.code) { const m = await net.get(`${ROOT}/${old.code}/meta`); if (m && m.host === old.host && net.now() - m.created < 6 * 3600e3) return watch(old.code); }
    await open();
  } catch (e) { err(e); app.innerHTML = '<main class="mid"><h1>본부를 열지 못했어요</h1><p>인터넷이나 서버 규칙을 확인한 뒤 다시 열어 주세요.</p><button class="btn hot" onclick="location.reload()">다시 열기</button></main>'; }
}
async function open() {
  const host = 'h' + Math.random().toString(36).slice(2, 10);
  for (let i = 0; i < 20; i++) { const c = String(1000 + Math.floor(Math.random() * 9000)), m = await net.get(`${ROOT}/${c}/meta`);
    if (m && net.now() - m.created < 12 * 3600e3) continue;
    await net.set(`${ROOT}/${c}`, { meta: { created: net.now(), host, status: 'lobby' } }); ls.set('dmz-tv', { code: c, host }); return watch(c); }
  throw new Error('no room');
}
function watch(c) { offs.forEach(f => f && f()); offs = []; code = c; base = `${ROOT}/${c}`; meta = null; players = {}; cache = {}; view = ''; news = [];
  offs.push(net.on(`${base}/meta`, m => { if (!m) return; const nt = meta && m.turn !== meta.turn; if (!meta || meta.seed !== m.seed) { cards = m.seed == null ? [] : E.cardsFor(m.seed); cache = {}; prevRank = {}; shown = {}; news = []; spot = null; } else if (nt) prevRank = { ...shown }; meta = m; advancing = false; later(); }));
  offs.push(net.on(`${base}/players`, p => { players = Object.fromEntries(Object.entries(p || {}).filter(([, x]) => x && x.name)); if (meta && meta.status === 'play') deal(); later(); })); }
let lt; const later = () => { if (view !== (meta && meta.status)) return render(); clearTimeout(lt); lt = setTimeout(render, meta && meta.status === 'play' ? 900 : 60); };

const state = id => { const p = players[id]; if (!p.map || !meta) return null; const k = `${p.map}|${meta.turn}|${meta.status === 'done'}|${JSON.stringify(p.moves || 0)}`; const c = cache[id]; if (c && c.k === k) return c.s;
  const s = E.replay(p.map, cards, p.moves, meta.turn, meta.status === 'done');
  if (c && s.turn > c.s.turn) for (const n of newsOf(p.name, s.last)) { news.push(n); if (['boom', 'trio', 'defuse', 'home'].includes(n.t) && Date.now() - spotAt > 3500) { spot = id; spotAt = Date.now(); } }
  cache[id] = { k, s }; return s; };
const ranked = () => { const L = Object.keys(players).map(id => ({ id, p: players[id], s: state(id) })).filter(x => x.s); L.sort((a, b) => b.s.score - a.s.score || b.s.got.defuse - a.s.got.defuse || b.s.got.animal - a.s.got.animal || a.p.joinedAt - b.p.joinedAt); L.forEach((x, i) => { x.r = i && L[i - 1].s.score === x.s.score ? L[i - 1].r : i + 1; }); return L; };

/* ---- 진행 ---- */
let dealing = false;
async function deal() { const need = Object.keys(players).filter(id => !players[id].map); if (!need.length || dealing) return; dealing = true;
  const seeds = E.fairSeeds(need.length, cards, Math.floor(Math.random() * 2 ** 30), meta.level), u = {}; need.forEach((id, i) => { u[`${id}/map`] = seeds[i]; });
  try { await net.update(`${base}/players`, u); } catch (e) { err(e); } dealing = false; }
async function start() {
  const ids = Object.keys(players); if (!ids.length) return toast('로봇이 한 대 이상 들어와야 해요');
  const seed = Math.floor(Math.random() * 2 ** 30), cs = E.cardsFor(seed), seeds = E.fairSeeds(ids.length, cs, seed + 1, cfg.level), u = {};
  ids.forEach((id, i) => { u[`players/${id}/map`] = seeds[i]; u[`players/${id}/moves`] = null; });
  u.meta = { created: net.now(), host: meta.host, status: 'play', seed, turn: 1, sec: cfg.sec, level: cfg.level, deadline: cfg.sec ? net.now() + (cfg.sec + 5) * 1000 : 0 };
  net.update(base, u).catch(err);
}
const next = () => { if (advancing || meta.status !== 'play') return; advancing = true; const alive = ranked().some(x => !x.s.fin && !(x.s.turn > meta.turn && x.s.fin));
  const after = Object.keys(players).some(id => players[id].map && !E.replay(players[id].map, cards, players[id].moves, meta.turn, true).fin);
  const u = after && alive && meta.turn < cards.length ? { turn: meta.turn + 1, deadline: meta.sec ? net.now() + meta.sec * 1000 : 0, paused: null } : { status: 'done', paused: null };
  net.update(`${base}/meta`, u).catch(e => { advancing = false; err(e); }); };
setInterval(() => { if (!meta || view !== 'play' || meta.status !== 'play') return;
  const t = $('#clock'), left = meta.paused || (meta.deadline - net.now()); if (t) { t.textContent = meta.paused ? '멈춤' : meta.sec ? Math.max(0, Math.ceil(left / 1000)) : '∞'; t.classList.toggle('low', !!meta.sec && left < 8000); }
  if (Date.now() - spotAt > 6500) turnSpot(); if (meta.paused || advancing) return;
  const L = Object.keys(players).filter(id => players[id].map).map(id => ({ p: players[id], s: E.replay(players[id].map, cards, players[id].moves, meta.turn) }));
  const wait = L.filter(x => !x.s.fin && x.s.turn === meta.turn && x.p.online !== false), any = L.some(x => !x.s.fin);
  if (!any || (!wait.length && L.some(x => x.s.turn > meta.turn && !x.s.fin))) { doneAt = doneAt || Date.now(); if (Date.now() - doneAt > (any ? 2500 : 6000)) { doneAt = 0; next(); } } else { doneAt = 0; if (meta.sec && left < -800) next(); }
}, 400);
function turnSpot() { const L = ranked(); if (!L.length) return; const live = L.filter(x => !x.s.fin), pool = live.length ? live : L; const i = pool.findIndex(x => x.id === spot); spot = pool[(i + 1) % pool.length].id; spotAt = Date.now(); drawSpot(L); }

/* ---- 화면 ---- */
const icons = s => [['goral', s.got.animal], ['mineSafe', s.got.defuse], ['weed', s.got.weed], ['trash0', s.got.trash]].map(([k, v]) => `<span>${svg(k)}${v}</span>`).join('');
const FIN = { boom: '폭발', home: '귀환', battery: '배터리 끝' };
function render() {
  if (!meta) return; if (view !== meta.status) { view = meta.status; ({ lobby: lobbyShell, play: playShell, done: doneShell })[view](); }
  if (view === 'lobby') { const L = Object.entries(players).sort((a, b) => a[1].joinedAt - b[1].joinedAt); $('#cnt').textContent = L.length; $('#list').innerHTML = L.map(([id, p]) => `<button class="mem${p.online === false ? ' offl' : ''}" data-kick="${id}">${svg('robot')}<b>${esc(p.name)}</b></button>`).join('') || '<p>QR을 찍거나 숫자를 넣으면 로봇이 여기로 모여요.</p>'; }
  if (view === 'play') drawPlay();
}
function lobbyShell() {
  const url = new URL('./', location.href).href.split('?')[0] + '?code=' + code; let qr = ''; try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) {}
  app.innerHTML = `<main class="lob"><section class="gate"><h1>로봇 DMZ 탐사대</h1><div class="qr">${qr}</div><div class="code">${code}</div><p>QR을 찍거나 숫자 4자리를 넣어요</p></section>
<section class="crew"><h2>모인 로봇 <b id="cnt">0</b>대</h2><div id="list"></div>
<div class="cfg"><div>한 턴 <span>${SEC.map(s => `<button data-sec="${s}">${s ? s + '초' : '제한 없음'}</button>`).join('')}</span></div><div>숨은 지뢰 <span>${LV.map((s, i) => `<button data-lv="${i}">${s} ${E.HIDDEN[i]}개</button>`).join('')}</span></div></div>
<div class="row"><button class="btn hot" data-a="start">탐사 시작!</button><button class="btn w" data-a="full">전체 화면</button><button class="lnk" data-a="new">새 번호로 열기</button></div></section></main>`; paintCfg();
}
const paintCfg = () => app.querySelectorAll('[data-sec],[data-lv]').forEach(b => b.classList.toggle('on', b.dataset.sec != null ? +b.dataset.sec === cfg.sec : +b.dataset.lv === cfg.level));
function playShell() {
  app.innerHTML = `<main class="ops"><header><h1>로봇 DMZ 탐사대</h1><div class="tn"><b id="tn"></b></div><div id="clock"></div><div id="cnts"></div>
<div class="ctl"><span class="mini">입장 ${code}</span><button data-a="pause" id="pz">잠시 멈춤</button><button data-a="next">다음 턴</button><button data-a="end">끝내기</button><button data-a="full" aria-label="전체 화면">⛶</button></div></header>
<section id="rank"></section><section class="spot"><div class="sh"><b id="sn"></b><span id="ss"></span></div><div class="mapwrap"><div id="smap"></div></div><div id="si" class="ic"></div></section><footer><b>탐사 속보</b><div id="news"></div></footer></main>`;
  B = new Board($('#smap')); rows = {};
}
let rows = {}, ni = 0;
function drawPlay() {
  const L = ranked(), n = Object.keys(players).length, H = $('#rank'), per = Math.max(7, Math.ceil(L.length / 2)); H.style.setProperty('--per', per);
  $('#tn').textContent = meta.turn <= E.TURNS ? `${meta.turn} / ${E.TURNS}턴` : '연장 턴'; $('#pz').textContent = meta.paused ? '이어 하기' : '잠시 멈춤';
  const bo = L.filter(x => x.s.fin === 'boom').length, live = L.filter(x => !x.s.fin).length; $('#cnts').innerHTML = `탐사 ${live}<i></i>귀환 ${L.filter(x => x.s.fin === 'home').length}<i></i>폭발 ${bo}`;
  const live2 = new Set(); L.forEach((x, i) => { live2.add(x.id); let e = rows[x.id]; if (!e) { e = rows[x.id] = document.createElement('div'); H.append(e); }
    const d = prevRank[x.id] ? prevRank[x.id] - x.r : 0;
    e.className = `rk r${x.r}${x.s.fin ? ' fin ' + x.s.fin : x.s.turn > meta.turn ? ' ok' : ''}${x.p.online === false ? ' offl' : ''}`; e.style.transform = `translate(${Math.floor(i / per) * 101}%,${(i % per) * 100}%)`;
    const h = `<b class="no">${x.r}</b><i class="d ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '▲' + d : d < 0 ? '▼' + -d : ''}</i><b class="nm">${esc(x.p.name)}</b><span class="fi">${x.s.fin ? svg({ boom: 'boom', home: 'base', battery: 'robotSad' }[x.s.fin]) : ''}</span><span class="ic">${icons(x.s)}</span><b class="pt">${x.s.score}</b>`; if (e._h !== h) e.innerHTML = e._h = h; shown[x.id] = x.r; });
  for (const id in rows) if (!live2.has(id)) { rows[id].remove(); delete rows[id]; }
  if (!spot || !players[spot]) { spot = L[0] && L[0].id; spotAt = Date.now(); } drawSpot(L); tick();
}
function drawSpot(L) { const x = (L || ranked()).find(y => y.id === spot); if (!x || !B || view !== 'play') return; $('#sn').textContent = x.p.name; $('#ss').textContent = `${x.r}위 · ${x.s.score}점`; $('#si').innerHTML = icons(x.s); B.draw(x.s, { trail: true }); }
function tick() { const e = $('#news'); if (!e) return; if (!news.length && !e.textContent) e.textContent = '탐사가 시작됐어요. 숫자를 잘 보고 움직이세요!'; }
setInterval(() => { const e = $('#news'); if (!e || !news.length) return; if (news.length > 12) news.splice(0, news.length - 12); const n = news.shift(); e.className = n.t === 'boom' ? 'bad' : ''; e.textContent = n.msg; }, 1800);
function doneShell() {
  const L = ranked(), top = L.slice(0, 3);
  app.innerHTML = `<main class="res"><header><h1>탐사 결과</h1><div class="row"><button class="btn hot" data-a="again">한 판 더</button><button class="btn w" data-a="full">전체 화면</button><button class="lnk" data-a="new">새 번호로 열기</button></div></header>
<section class="pod">${top.map((x, i) => `<article><h2><b>${x.r}위</b> ${esc(x.p.name)} <em>${x.s.score}점</em></h2><div class="mapwrap"><div id="m${i}"></div></div><div class="ic">${icons(x.s)}</div></article>`).join('')}</section>
<section class="all">${L.slice(3).map(x => `<div><b>${x.r}</b><span>${esc(x.p.name)}</span><em>${FIN[x.s.fin] || ''}</em><b>${x.s.score}</b></div>`).join('')}</section>
<p class="safe">${SAFE}</p></main>`;
  top.forEach((x, i) => new Board($('#m' + i)).draw(x.s, { reveal: true, trail: true }));
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.sec != null) { cfg.sec = +d.sec; ls.set('dmz-cfg', cfg); paintCfg(); } if (d.lv != null) { cfg.level = +d.lv; ls.set('dmz-cfg', cfg); paintCfg(); }
  if (d.kick && await ask('내보낼까요?', `${esc(players[d.kick] && players[d.kick].name)}을 명단에서 빼요.`, '내보내기')) net.remove(`${base}/players/${d.kick}`).catch(err);
  if (d.a === 'start') start(); if (d.a === 'full') full(); if (d.a === 'next') next();
  if (d.a === 'pause') { const p = meta.paused; net.update(`${base}/meta`, p ? { paused: null, deadline: meta.sec ? net.now() + p : 0 } : { paused: meta.sec ? Math.max(3000, meta.deadline - net.now()) : 1000 }).catch(err); }
  if (d.a === 'end' && await ask('탐사를 끝낼까요?', '지금 점수로 순위를 발표해요.', '끝내기')) net.update(`${base}/meta`, { status: 'done', paused: null }).catch(err);
  if (d.a === 'again') { const u = {}; for (const id in players) { if (players[id].online === false) u[`players/${id}`] = null; else { u[`players/${id}/map`] = null; u[`players/${id}/moves`] = null; } } u.meta = { created: net.now(), host: meta.host, status: 'lobby' }; net.update(base, u).catch(err); }
  if (d.a === 'new' && await ask('새 번호로 열까요?', '지금 들어온 로봇은 모두 나가요.', '새로 열기')) { const old = base; offs.forEach(f => f && f()); offs = []; try { await net.remove(old); await open(); } catch (x) { err(x); } }
});
boot();
