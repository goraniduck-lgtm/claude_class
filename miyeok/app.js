import * as E from './engine.js?12';
import { getNet, ls, esc, cleanName, QS, ROOT, LOCAL, NS } from './net.js?4';
import { monster, feast, installTiles, soakScene, creep } from './art.js?12';
import { defeat } from './story.js?12';

const $ = s => document.querySelector(s), app = $('#app'), modal = $('#modal');
const SHORT = ['국', '무침', '볶음', '나눔'];
const SIGS = ['물 부술 수 있어', '큰 숫자 있어', '작은 숫자뿐이야', ...SHORT.map(s => `${s} 빼고 내줘`), '살려 줘'];
const blank = () => ({ card: null, eat: [], drain: [] });
const S = { mode: 'home', net: null, code: null, pid: null, room: null, g: null, names: [], local: false, cover: false, sel: blank(), seen: null, busy: false, level: E.LEVELS[ls.get('my-level')] ? ls.get('my-level') : 'normal', offs: [] };

/* ---------- 도우미 ---------- */
let toastT; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); };
const base = () => `${ROOT}/${S.code}`;
const players = () => (S.room && S.room.players) || {};
const roster = () => Object.entries(players()).filter(([, p]) => p && p.name).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0) || (a[0] < b[0] ? -1 : 1));
const order = () => (S.room && S.room.game && S.room.game.order) || [];
const leader = () => { const m = S.room.meta || {}, ps = players(); if (ps[m.host] && ps[m.host].online) return m.host; const f = roster().find(([, p]) => p.online); return f ? f[0] : m.host; };
const me = () => S.local ? S.g.turn : order().indexOf(S.pid);
const myTurn = () => S.g && !S.g.end && S.g.turn === me();
const nameOf = i => S.local ? S.names[i] : (players()[order()[i]] || {}).name || '나간 사람';
const full = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => toast('이 기기에서는 전체 화면을 쓸 수 없어요')); else toast('이 기기에서는 전체 화면을 쓸 수 없어요'); };

/* 소리: 작은 물방울·씹는 소리만 */
let AC, mute = !!ls.get('my-mute');
const tone = (f, t, d, to, type = 'sine', v = .12) => { if (mute) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + d); o.connect(g).connect(AC.destination); o.start(s); o.stop(s + d); } catch (e) {} };
function sound(g) {
  const a = g.act; if (!a) return;
  if (a.eat.length) { tone(190, 0, .09, 80, 'triangle'); tone(170, .13, .09, 70, 'triangle'); }
  a.grow.forEach((_, i) => tone(260 + i * 60, .6 + i * .09, .16, 620 + i * 80));
  if (g.end === 'win') [392, 494, 587, 784].forEach((f, i) => tone(f, .9 + i * .13, .4, f, 'triangle')); else if (g.end) tone(110, 1.2, 1.6, 38, 'sawtooth', .1);
}

/* ---------- 첫 화면 ---------- */
function home() {
  S.mode = 'home'; dread(0); mood(''); S.bar = null;
  const r = (QS.get('r') || '').replace(/\D/g, '').slice(0, 4);
  app.innerHTML = `<main class="home"><div class="art">${monster(2)}</div><div>
    <h1>미역의 불음</h1>
    <p class="lead">말린 미역 한 봉지를 다 부어 버렸다. 대야 속 무언가가 부르고, 또 붇는다. 집을 삼키기 전에 다 함께 먹어 치우자.</p>
    <label class="field">닉네임<input id="nm" maxlength="8" autocomplete="off" value="${esc(ls.get('my-name') || '')}"></label>
    ${r ? `<div class="row"><button class="btn y" data-a="join" data-r="${r}">${r}번 방 들어가기</button></div>` : `<div class="row"><button class="btn" data-a="make">방 만들기</button><button class="btn y" data-a="askjoin">방 들어가기</button></div>`}
    <div class="more"><button class="lnk" data-a="asklocal">한 기기로 하기</button><button class="lnk" data-a="rules">규칙 보기</button><button class="lnk" data-a="full">전체 화면</button></div>
  </div></main>`;
}
const box = h => { modal.innerHTML = `<div class="veil"><div class="box" role="dialog" aria-modal="true">${h}</div></div>`; };
const close = () => { modal.innerHTML = ''; };
const levelSeg = on => `<div class="seg">${Object.entries(E.LEVELS).map(([k, l]) => `<button data-a="level" data-k="${k}" aria-pressed="${k === S.level}" ${on ? '' : 'disabled'}><b>${l.name}</b><span>${l.desc}</span></button>`).join('')}</div>`;
const rules = () => box(`<h2>규칙</h2><ol>
  <li><b>요리하기</b> 카드를 한 장 내고, 합이 카드 숫자를 넘지 않게 미역을 골라요. 고른 미역은 <b>같은 숫자의 물로 되돌아가요.</b> 칸이 없어지지는 않으니 다음에 또 불 수 있어요.</li>
  <li><b>물 부수기</b> 작은 카드는 미역에 닿은 물 칸을 아주 없애요. <b>1은 3칸, 2는 2칸, 3은 1칸</b>이에요. 물길을 끊는 방법은 이것뿐이에요.</li>
  <li><b>불어나기</b> 미역과 상하좌우로 닿은 물 중 큰 숫자부터 2칸이 미역이 돼요. 방금 되돌린 물은 이번 턴에는 불지 않아요. 노란 테두리가 이번에 불어날 물이에요.</li>
<li><b>차례 넘기기</b> 다음 내 차례가 오면 카드를 한 장 뽑아 3장을 만들고 시작해요. <b>방금 나온 요리는 바로 또 낼 수 없어요.</b></li></ol>
  <p><b>매운맛</b> 두 턴마다 가장 작은 미역 하나가 1씩 커져요. 5까지 자라요.</p>
  <p><b>이기려면</b> 미역을 10 이하로 줄여요. 그 순간 불을 끄고 상을 차려서 더는 붇지 않아요. 그다음 '마지막 한 입'이 두 번 주어지고, 이때는 카드 숫자와 똑같이 먹어야 해요. <b>딱 4인분</b>이 남으면 최고 칭호예요.</p>
  <p><b>지는 때</b> 미역이 한계까지 불었거나, 차례인 사람이 낼 카드가 없거나, 모두의 손패가 떨어졌을 때예요.</p>
  <p><b>약속</b> 의논은 마음껏 하되 손패의 정확한 숫자는 말하지 않아요.</p>
  <button class="btn" data-a="close">닫기</button>`);

/* ---------- 방 ---------- */
function takeName() { const n = cleanName($('#nm') ? $('#nm').value : ls.get('my-name')); if (!n) { toast('닉네임을 먼저 적어 주세요'); $('#nm') && $('#nm').focus(); return null; } ls.set('my-name', n); return n; }
const netFail = e => { console.error(e); toast(/permission/i.test(String(e)) ? '방 저장소가 아직 열리지 않았어요. 한 기기로는 할 수 있어요' : '서버에 연결하지 못했어요. 인터넷을 확인해 주세요'); };
const newPid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
async function make() {
  const name = takeName(); if (!name) return;
  S.net = await getNet(); let code;
  for (let i = 0; i < 20; i++) { code = String(1000 + Math.floor(Math.random() * 9000)); const m = await S.net.get(`${ROOT}/${code}/meta`); if (!m || S.net.now() - m.created > 864e5) break; code = null; }
  if (!code) return toast('빈 방을 찾지 못했어요. 다시 눌러 주세요');
  const pid = newPid(), now = S.net.now();
  await S.net.set(`${ROOT}/${code}`, { meta: { created: now, host: pid, level: S.level }, players: { [pid]: { name, joinedAt: now, online: true } } });
  enter(code, pid);
}
async function join(code) {
  const name = takeName(); if (!name) return;
  S.net = await getNet();
  const room = await S.net.get(`${ROOT}/${code}`);
  if (!room || !room.meta) return toast(`${code}번 방이 없어요. 번호를 확인해 주세요`);
  const old = ls.get('my-room'), ps = room.players || {};
  if (old && old.code === code && ps[old.pid]) return enter(code, old.pid);
  if (room.game) return toast('이미 시작한 방이에요. 판이 끝나고 대기실로 돌아오면 들어갈 수 있어요');
  if (Object.values(ps).filter(p => p && p.name).length >= 4) return toast('네 명이 다 찼어요');
  const pid = newPid();
  await S.net.set(`${ROOT}/${code}/players/${pid}`, { name, joinedAt: S.net.now(), online: true });
  enter(code, pid);
}
function enter(code, pid) {
  leaveSubs(); close(); S.code = code; S.pid = pid; S.local = false; S.g = null; S.seen = null; S.sel = blank(); S.room = null; S.mode = 'room';
  ls.set('my-room', { code, pid });
  S.offs.push(S.net.on(base(), onRoom), S.net.presence(`${base()}/players/${pid}`));
}
const leaveSubs = () => { endIntro(); S.offs.forEach(f => { try { f && f(); } catch (e) {} }); S.offs = []; };
async function leave() {
  leaveSubs(); close(); ls.del('my-room');
  if (!S.local && S.net) { try { if (S.g) await S.net.update(`${base()}/players/${S.pid}`, { online: false }); else await S.net.remove(`${base()}/players/${S.pid}`); } catch (e) {} }
  S.g = null; S.room = null; S.local = false; home();
}
function onRoom(room) {
  if (S.mode !== 'room') return;
  if (!room || !room.meta || !(room.players || {})[S.pid]) { leaveSubs(); ls.del('my-room'); toast('방이 닫혔어요'); S.g = null; return home(); }
  S.room = room; S.level = E.LEVELS[room.meta.level] ? room.meta.level : 'normal';
  if (room.game && JSON.parse(room.game.s).rv !== E.RV) room = S.room = { ...room, game: null };
  if (!room.game) { S.g = null; S.seen = null; close(); return lobby(); }
  const key = room.game.v;
  if (key !== S.key || !S.g) { S.key = key; S.g = JSON.parse(room.game.s); S.sel = blank(); S.busy = false; close(); }
  game();
}
function lobby() {
  dread(0); mood(''); S.bar = null; const ps = roster(), host = leader() === S.pid, on = ps.filter(([, p]) => p.online).length;
  const url = location.origin + location.pathname + `?r=${S.code}` + (LOCAL ? '&localnet' : '');
  let qr = ''; try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) {}
  app.innerHTML = `<main class="lobby"><h2>식탁에 둘러앉는 중</h2>
    <div><div class="qr">${qr}</div><p>카메라로 찍거나 방 번호를 넣어요</p><div class="code">${S.code}</div></div>
    <div><h3>모인 사람 ${ps.length}/4</h3><ul class="people">${ps.map(([id, p]) => `<li class="${p.online ? '' : 'off'}"><b>${esc(p.name)}</b>${id === leader() ? ' (방장)' : ''}${p.online ? '' : ' 연결 끊김'}</li>`).join('')}</ul>
    <h3>난이도</h3>${levelSeg(host)}
    ${host ? `<button class="btn y" style="width:100%" data-a="start" ${on < 2 ? 'disabled' : ''}>${on < 2 ? '두 명부터 시작할 수 있어요' : '미역 붓기'}</button>` : '<p><b>방장이 미역을 부으면 시작해요.</b></p>'}
    <div class="more"><button class="lnk" data-a="rules">규칙 보기</button><button class="lnk" data-a="leave">나가기</button></div></div></main>`;
}
async function start() {
  const ids = roster().filter(([, p]) => p.online).map(([id]) => id).slice(0, 4); if (ids.length < 2) return toast('두 명부터 시작할 수 있어요');
  const again = S.room.game, v = again ? again.v + 1 : 1;
  const g = E.newGame(ids.length, S.level, Math.random, Math.floor(Math.random() * ids.length));
  await S.net.tx(`${base()}/game`, c => (c && c.v >= v) ? undefined : { v, order: ids, s: JSON.stringify(g) });
}
async function commit(g) {
  if (S.local) { S.cover = g.n > 1 && !g.end && g.count !== S.g.count; S.g = g; S.sel = blank(); ls.set('my-local', { g, names: S.names, level: S.level }); if (g.end) ls.del('my-local'); return game(); }
  S.busy = true; const v = S.key, s = JSON.stringify(g);
  const r = await S.net.tx(`${base()}/game`, c => c == null ? null : c.v === v ? { ...c, v: v + 1, s } : undefined);
  if (!r.committed) { S.busy = false; toast('이미 처리된 차례예요'); }
}

/* ---------- 한 기기 ---------- */
function askLocal() {
  let sv = ls.get('my-local'); if (sv && sv.g && sv.g.rv !== E.RV) sv = null;
  box(`<h2>한 기기로 하기</h2><p>여럿이면 차례마다 기기를 넘겨요. 혼자서도 할 수 있어요.</p>${levelSeg(true)}
  <h3>몇 명이 하나요?</h3><div class="row" style="margin-top:8px">${[1, 2, 3, 4].map(n => `<button class="btn y" style="flex:1 1 60px" data-a="local" data-n="${n}">${n}명</button>`).join('')}</div>
  ${sv && sv.g ? '<button class="btn" data-a="resume">하던 판 이어서 하기</button>' : ''}<button class="btn w" data-a="close">닫기</button>`);
}
function local(n) { close(); S.gid = 'L' + Date.now(); S.local = true; S.mode = 'local'; S.seen = null; S.names = n === 1 ? ['나'] : Array.from({ length: n }, (_, i) => `${i + 1}번 요리사`); S.g = E.newGame(n, S.level); S.sel = blank(); S.cover = n > 1; game(); }

/* ---------- 게임 화면 ---------- */
const dread = d => { if (document.body.dataset.dread !== String(d)) document.body.dataset.dread = d; };
const dreadOf = g => { const r = (E.total(g.cells) - E.GOAL) / (g.limit - E.GOAL); return g.end === 'over' ? 3 : r < .5 ? 0 : r < .72 ? 1 : r < .88 ? 2 : 3; };
/* 미역 양에 따른 화면 효과: near 한계 가까움 / doom 이대로면 다음에 넘침 / goal 목표 가까움 / feast 마지막 한 입 */
const NEAR = 10, CLOSE = 6;
const moodOf = (g, t, fore) => g.end ? '' : g.phase === 'bite' ? 'feast' : fore >= g.limit ? 'doom' : t >= g.limit - NEAR ? 'near' : t <= E.GOAL + CLOSE ? 'goal' : '';
const POP = { near: '미역이 꿈틀거린다', doom: '다음 턴에 넘친다!', goal: '밥상이 보인다', feast: '불 끄고 밥 먹자!' };
let popT; const mood = m => { if ((document.body.dataset.mood || '') !== m) document.body.dataset.mood = m; if (!m) { clearTimeout(popT); $('#pop').className = ''; } };
function moodEnter(g, m) { // 턴이 바뀔 때: 새 단계에 들어서면 한마디, 위험하면 심장 소리
  const was = g.count ? S.mood : m; S.mood = m; if (!g.count || !m) return;
  if (m === 'doom') [1.1, 1.38, 2.1, 2.38].forEach((t, i) => tone(i % 2 ? 58 : 72, t, .2, 36, 'sine', .3));
  if (was === m) return;
  if (m === 'goal') [523, 659, 784].forEach((f, i) => tone(f, 1.1 + i * .12, .3, f, 'triangle', .1)); if (m === 'feast') [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 1.1 + i * .1, .35, f, 'triangle', .12));
  if (was === 'doom' && m === 'near') return; // 한숨 돌린 때에는 겁주지 않는다
  const p = $('#pop'); clearTimeout(popT); p.className = ''; popT = setTimeout(() => { p.textContent = POP[m]; p.className = 'on ' + m; }, 1100);
}
const sumSel = () => S.sel.eat.reduce((a, i) => a + S.g.cells[i] - 10, 0);
function lastLine(g) {
  const a = g.act; if (!a) return '미역에 닿은 물은 턴마다 2칸씩 불어나요.';
  const nm = esc(nameOf(a.p)); if (a.pass) return `<b>${nm}</b> 님은 배부르다며 넘겼어요.`;
  const ate = a.eat.reduce((x, [, v]) => x + v - 10, 0), grew = a.to - a.from + ate;
  return `<span><b>${nm}</b> 님의 ${E.DISHES[E.dishOf(a.card)]} ${E.numOf(a.card)}. ${ate} ${a.bite ? '먹고' : '물로 되돌리고'}${a.drain.length ? ` 물 ${a.drain.length}칸 부수고` : ''} ${grew ? `${grew} 불었어요` : '더 불지 않았어요'}.</span>`;
}
function game() {
  const g = S.g, sel = S.sel, mine = myTurn() && !S.busy && !S.cover, t = E.total(g.cells), stamp = `${S.local ? S.gid : S.code}/${g.count}/${g.turn}`, fresh = S.seen !== stamp;
  const drawing = !g.end && g.step === 'draw', stage = `${stamp}/${g.step}/${S.cover}`, newStage = S.stage !== stage, drew = S.stage === `${stamp}/draw/false` && g.step === 'play'; S.stage = stage;
  const d = dreadOf(g); dread(d);
  const num = sel.card != null ? E.numOf(sel.card) : 0, sum = sumSel(), f = E.front(g.cells);
  const pre = E.after(g, sel.card, sel.eat, sel.drain), grow = g.end ? [] : pre.grow;
  const fore = E.total(pre.cells), m = moodOf(g, t, fore); mood(m);
  const need = sel.card != null && g.phase === 'cook' ? Math.min(E.drainOf(sel.card), f.length) : 0;
  const gone = fresh && g.act ? new Map([...g.act.eat, ...g.act.drain]) : new Map(), grew = fresh && g.act ? g.act.grow : [];
  const tiles = g.cells.map((v, i) => {
    if (v === 99) return `<div class="c k k${d}" role="img" aria-label="말린 미역"></div>`;
    if (!v) { const o = gone.get(i); return `<div class="c x">${o ? `<div class="c ghost ${o > 10 ? `s s${o - 10}` : `w w${o}`}"></div>` : ''}</div>`; }
    const sea = E.isSea(v), n = sea ? v - 10 : v, pk = sel.eat.includes(i) || sel.drain.includes(i);
    const can = mine && sel.card != null && (pk || (sea ? sum + n <= num : f.includes(i) && sel.drain.length < need));
    const cls = ['c', sea ? `s s${n}` : `w w${n}`, pk && 'pick', can && 'can', sel.card != null && mine && sea && !can && 'dim', grow.includes(i) && 'next', !pk && pre.old.includes(i) && !g.end && 'aging', grew.includes(i) && 'grew'].filter(Boolean).join(' ');
    return `<button class="${cls}" data-a="tile" data-i="${i}" ${can ? '' : 'disabled'} aria-label="${sea ? '미역' : '물'} ${n}${pk ? ' 고름' : ''}">${gone.has(i) && !sea ? `<div class="c ghost s s${gone.get(i) - 10}"></div>` : ''}${grew.includes(i) ? `<div class="c ghost wait w w${n}"></div>` : ''}<span>${n}</span></button>`;
  }).join('');
  const now = S.net ? S.net.now() : 0, sig = (S.room && S.room.sig) || {};
  const crew = g.hands.map((h, i) => { const id = S.local ? null : order()[i], p = players()[id] || {}, m = id && sig[id]; return `<div class="who ${g.turn === i && !g.end ? 'on' : ''} ${S.local || p.online ? '' : 'off'}"><b>${S.local && g.n > 1 ? `${i + 1}번` : esc(nameOf(i))}</b>${!S.local && !p.online ? '<span>자리 비움</span>' : g.deck.length ? '' : `<span>손패 ${h.length}장</span>`}${m && now - m.at < 7000 ? `<div class="say">${esc(m.t)}</div>` : ''}</div>`; }).join('');
  const left = g.deck.length, pile = `<div class="pile ${left ? left <= 5 ? 'low' : '' : 'none'}" aria-label="남은 카드 ${left}장"><i></i><span>남은 카드</span><b>${left}</b></div>`;
  const cardsNow = S.cover ? [] : g.hands[me()] || [];
  const hand = cardsNow.map((c, i) => {
    const dd = E.dishOf(c), bad = mine && !E.playable(g, c), why = dd === g.last ? '방금 나온 요리' : '맞출 수 없음', got = mine && drew && i === cardsNow.length - 1;
    return `<button class="card d${dd} ${sel.card === c ? 'sel' : ''} ${bad ? 'bad' : ''} ${bad && newStage ? 'nope' : ''} ${got ? 'got' : ''}" data-a="card" data-c="${c}" ${bad ? 'aria-disabled="true"' : ''}><span class="n">${E.numOf(c)}</span><span class="pic p${dd}"></span><span class="t">${E.DISHES[dd]}</span>${bad ? `<span class="no">${why}</span>` : E.hasDrain(c) && g.phase === 'cook' ? `<span class="dr">물 ${E.drainOf(c)}칸\n부수기</span>` : ''}</button>`;
  }).join('') + (!S.cover && !g.end && cardsNow.length < E.HAND && left ? (mine && drawing ? '<button class="card slot now" data-a="draw"><i></i><span>눌러서 뽑기</span></button>' : '<div class="card slot"><span>다음 차례에 뽑아요</span></div>') : '');
  let msg = '', act = '';
  const awayTurn = !S.local && !g.end && !myTurn() && !(players()[order()[g.turn]] || {}).online;
  if (mine && drawing) {
    msg = `<span><b>내 차례예요.</b> 카드를 한 장 뽑아요.</span>`; act = '<button class="btn y" data-a="draw">카드 뽑기</button>';
  } else if (g.jam && !g.end && !S.cover) {
    const h = g.hands[g.turn], same = h.length && h.every(c => E.dishOf(c) === g.last), who = mine ? '' : `<b>${esc(nameOf(g.turn))}</b> 님: `;
    msg = `<span>${who}<b>낼 카드가 없어요!</b> ${same ? `손패가 모두 방금 나온 ${E.DISHES[g.last]}이에요.` : h.length ? '덜어낼 수 있는 미역이 없어요.' : '손패가 다 떨어졌어요.'}</span>`;
    if (mine) act = '<button class="btn red" data-a="quit">어쩔 수 없다, 폐업한다</button>';
  } else if (mine) {
    if (sel.card == null) msg = g.phase === 'bite' ? `<span><b>${t - E.MEAL}인분만 더 먹으면 완벽한 밥상!</b><br>카드 숫자와 똑같이 먹어요. 기회 ${g.bites}번 남음</span>` : `<span><b>내 차례예요.</b> ${m === 'doom' ? '빨간 테두리 물이 불면 집이 잠겨요!' : `카드를 골라요. ${g.act ? '' : '노란 테두리가 다음에 불어날 물이에요.'}`}</span>`;
    else {
      const to = E.total(pre.cells), bad = E.check(g, sel.card, sel.eat, sel.drain);
      msg = `<span><b>${num} 중 ${sum}</b> ${g.phase === 'bite' ? '먹기' : '되돌리기'}${need ? `, 물 <b>${need}칸 중 ${sel.drain.length}</b> 부수기` : ''}<br>내고 나면 미역 ${t} <span aria-label="에서">▸</span> ${to >= g.limit && g.phase === 'cook' ? `<span class="warn">${to} 집을 삼켜요</span>` : `<b>${to}</b>`}</span>`;
      act = `<button class="btn y" data-a="play" ${bad ? 'disabled' : ''}>${bad || '요리 내기'}</button>`;
    }
    if (g.phase === 'bite') act = `<button class="btn w" data-a="pass">배불러요, 넘기기</button>` + act;
  } else if (!g.end) msg = `${lastLine(g)}`;
  if (!act && awayTurn) act = `<button class="btn w" data-a="bot">${esc(nameOf(g.turn))} 님 대신 내 주기</button>`;
  if (!act && !g.end && !mine && !S.cover) act = `<button class="btn" disabled>${S.busy ? '내는 중' : `${esc(nameOf(g.turn))} 님${g.jam ? '이 고민 중' : drawing ? '이 카드 뽑는 중' : ' 차례'}`}</button>`;
  if (!act) act = `<button class="btn" disabled>${mine ? '카드를 골라요' : '차례를 기다려요'}</button>`;
  const pct = x => Math.max(0, Math.min(100, x / g.limit * 100)), cook = !g.end && g.phase === 'cook';
  const note = m === 'doom' ? `이대로면 ${fore}!` : g.phase === 'bite' ? (t > E.MEAL ? `${t - E.MEAL} 더 먹기` : '') : m === 'near' ? `집 잠김까지 ${g.limit - t}` : t > E.GOAL ? `밥상까지 ${t - E.GOAL}` : '';
  const from = S.bar == null || !g.count ? pct(t) : S.bar; S.bar = pct(t);
  /* 평소: 0~한계 바에 밥상 구역과 집 잠김 표시 / 마지막 한 입: 1인분이 한 칸인 10칸 바 */
  const meter = g.phase === 'bite' ? `<div class="bowls" role="img" aria-label="미역 ${t}인분, 남길 양 ${E.MEAL}인분${sum ? `, 먹고 나면 ${t - sum}인분` : ''}">${Array.from({ length: E.GOAL }, (_, i) => `<i class="${i < E.MEAL ? 'keep' : 'eat'} ${i < t ? 'has' : ''} ${i < t && i >= t - sum ? 'bye' : ''}">${i < t ? i + 1 : ''}</i>`).join('')}</div>
      <div class="marks bite"><span class="keep">남길 ${E.MEAL}인분</span>${t > E.MEAL ? `<span class="eat" style="width:${Math.max(3, t - E.MEAL) * 10}%">먹을 ${t - E.MEAL}인분</span>` : ''}</div>`
    : `<div class="meter" role="img" aria-label="미역 ${t}. ${E.GOAL} 이하면 밥상, ${g.limit}이면 집이 잠김${cook ? `. 다음 예상 ${fore}` : ''}"><s style="width:${pct(E.GOAL)}%">밥상</s><i class="v" style="width:${from}%"><b>${t}</b></i>${cook && fore > t ? `<em class="up" style="left:${pct(t)}%;width:${pct(fore) - pct(t)}%"></em>` : cook && fore < t ? `<em class="cut" style="left:${pct(fore)}%;width:${pct(t) - pct(fore)}%"></em>` : ''}<u style="left:${pct(E.GOAL)}%"></u></div>
      <div class="marks"><span class="goal"><b>${E.GOAL}</b> 이하면 밥상!</span><span class="lim"><b>${g.limit}</b> 되면 집 잠김</span></div>`;
  const sc = $('.sig') ? $('.sig').scrollLeft : 0;
  app.innerHTML = `<main class="game"><header class="top"><div class="amt">미역 ${t}${note ? `<small>${note}</small>` : ''}</div>
      <div class="icons"><button data-a="rules">규칙</button><button data-a="mute" class="${mute ? 'mt' : ''}" aria-pressed="${!mute}">소리</button><button data-a="full">전체</button><button data-a="askleave">나가기</button></div>
      ${meter}</header>
    <div class="crew">${crew}${pile}</div><div class="board">${tiles}</div>
    <section class="hand"><div class="msg">${msg}</div><div class="cards">${hand}</div><div class="act">${act}</div>
    ${S.local ? '' : `<div class="sig">${SIGS.map((s, i) => `<button data-a="sig" data-i="${i}">${s}</button>`).join('')}</div>`}</section></main>`;
  if ($('.sig')) $('.sig').scrollLeft = sc;
  if (from !== S.bar && $('.meter i')) { const b = $('.meter i'); b.offsetWidth; b.style.width = S.bar + '%'; }
  intro(g);
  if (fresh) { moodEnter(g, m); S.seen = stamp; sound(g); if (S.cover && !g.end) cover(g); }
  if (newStage && g.step === 'play' && g.count && !S.cover && !g.end) { // 뽑은 직후: 낼 수 없으면 크게 알린다
    if (drew) tone(420, 0, .12, 900, 'triangle', .1);
    if (g.jam) { [0, .22, .44].forEach((d, i) => tone(300 - i * 60, .35 + d, .2, 200 - i * 50, 'square', .05)); const p = $('#pop'); clearTimeout(popT); p.className = ''; popT = setTimeout(() => { p.textContent = '메뉴 고갈!'; p.className = 'on doom'; }, fresh ? 1100 : 350); }
  }
  if (g.end && !S.ended) { S.ended = true; if (!fresh) sound({ end: g.end, act: { eat: [], grow: [] } }); finish(g); } else if (!g.end) S.ended = false;
  clearTimeout(S.sigT); const live = Object.values(sig).filter(m => m && now - m.at < 7000); if (live.length) S.sigT = setTimeout(() => S.g && S.mode === 'room' && game(), 7100 - (now - Math.min(...live.map(m => m.at))));
}
/* 새 판이 시작될 때 한 번만: 고무대야에 담긴 미역이 불어 넘치는 장면. 누르면 건너뜀 */
let introT = [];
function endIntro() { introT.forEach(clearTimeout); introT = []; const e = $('#intro'); if (!e.firstChild || e.classList.contains('bye')) return; e.classList.add('bye'); introT.push(setTimeout(() => { e.innerHTML = ''; e.className = ''; }, 380)); }
function intro(g) {
  const e = $('#intro'); if (g.count || g.end) return endIntro();
  const id = S.local ? S.gid : `${S.code}/${S.key}`; if (ls.get('my-intro') === id) return;
  ls.set('my-intro', id); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  introT.forEach(clearTimeout); e.className = 'on';
  e.innerHTML = `<button data-a="skip" aria-label="시작 장면 건너뛰기">${soakScene()}<span class="cap"><b style="--d:.2s;--l:2.2s">미역을 조금만 넣고</b><b style="--d:2.45s;--l:1.6s">물에 불리면…</b><b style="--d:4.1s;--l:1.6s">10분 뒤</b><b class="big" style="--d:5.95s;--l:1.25s">어?</b><b class="big end" style="--d:7.25s;--l:2s">50인분이었다</b></span><small>누르면 건너뛰어요</small></button>`;
  for (let i = 0; i < 7; i++) tone(900 + i % 3 * 160, 1.15 + i * .17, .05, 500, 'triangle', .06); // 마른 미역 떨어지는 소리
  for (let i = 0; i < 5; i++) tone(130 + i * 26, 2.7 + i * .33, .26, 220 + i * 44);
  for (let i = 0; i < 7; i++) tone(200 + i * 40, 4.2 + i * .21, .2, 340 + i * 70);
  tone(90, 6.05, .9, 50, 'sawtooth', .08); tone(65, 7.3, 1.5, 38, 'sawtooth', .09);
  introT = [setTimeout(endIntro, 9100)];
}
function cover(g) { modal.innerHTML = `<div class="veil ${g.act ? 'late' : ''}"><div class="box"><h2>${esc(nameOf(g.turn))} 차례</h2><p>${lastLine(g)}</p><p>기기를 넘겨받았으면 눌러요.</p><button class="btn y" data-a="uncover">내 손패 보기</button></div></div>`; }
function finish(g, t0 = g.end === 'over' ? 2.3 : g.end === 'stuck' ? .3 : 1.4) {
  const v = E.verdict(g), t = E.total(g.cells), can = S.local || leader() === S.pid;
  const btns = `<div class="row">${can ? '<button class="btn y" data-a="again">한 번 더 붓기</button>' : '<p>방장이 다시 부으면 이어져요.</p>'}${S.local ? '' : can ? '<button class="btn w" data-a="tolobby">대기실로</button>' : ''}<button class="btn w" data-a="leave">나가기</button></div>`;
  const wrap = (cls, wait, art, body) => { modal.innerHTML = `<div class="veil fade" style="--t0:${t0}s;--say:${wait}s"><div class="fin ${cls}"><button class="film" data-a="film" aria-label="장면 건너뛰기 또는 다시 보기">${art}</button><div class="tale">${body}${btns}</div></div></div>`; };
  if (v.rank === 0) {
    const d = defeat(g, S.local && g.n === 1 ? '내' : `${esc(nameOf(g.turn))} 님의`);
    wrap('lose', { over: 2.7, stuck: 3, cards: 2.9 }[g.end], d.art, `<h2>${d.title}</h2>
      <div class="note ${d.kind}"><b>${d.head}</b>${d.kind === 'review' ? '<i role="img" aria-label="별점 1점">★<s>★★★★</s></i>' : ''}<p>${d.line}</p></div>
      <p class="why">${d.why} <span>요리는 ${g.count}번 했어요.</span></p>`);
  } else wrap('', 2.1, feast(t), `<h2>${v.title}</h2><p class="why big">${v.text}</p><p class="why"><b>남은 미역 ${t}인분, 요리 ${g.count}번</b></p>`);
  filmSound(g, t0);
}
/* 장면 소리 */
function filmSound(g, t0) {
  if (g.end === 'over') { [.9, 1.15, 1.75, 2.3].forEach((d, i) => tone(150 + i * 30, t0 + d, .3, 420 + i * 50, 'triangle', .13)); tone(60, t0 + 1.6, .6, 34, 'sawtooth', .1); }
  else if (g.end === 'stuck') { [0, 1, 2, 3].forEach(i => tone(620 - i * 90, t0 + .75 + i * .55, .1, 560 - i * 90, 'triangle', .12)); tone(210, t0 + 2.7, .5, 120, 'square', .05); }
  else if (g.end === 'cards') { for (let i = 0; i < 6; i++) tone(1200, t0 + .2 + i * .22, .05, 500, 'triangle', .06); tone(95, t0 + 1.95, .3, 40, 'triangle', .3); tone(500, t0 + 2.6, 1.1, 1100, 'sine', .06); }
  else [0, 1, 2, 3].forEach(i => tone(520 + i * 90, t0 + .5 + i * .32, .12, 480 + i * 90, 'triangle', .12));
}
/* 장면 누르기: 나오는 중이면 끝으로, 다 나왔으면 다시 보기 */
function film() {
  const f = $('.fin'); if (!f || !S.g || !S.g.end) return;
  const live = $('.veil').getAnimations({ subtree: true }).filter(a => a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity);
  if (live.length) live.forEach(a => a.finish()); else finish(S.g, .15);
}

/* ---------- 누르기 ---------- */
const ACT = {
  skip: () => endIntro(), film,
  make, start, leave, rules, close, full, asklocal: askLocal,
  askjoin() { if (!takeName()) return; box(`<h2>방 들어가기</h2><label class="field">방 번호 네 자리<input id="cd" inputmode="numeric" maxlength="4" autocomplete="off"></label><button class="btn y" data-a="join">들어가기</button><button class="btn w" data-a="close">닫기</button>`); $('#cd').focus(); },
  join(e) { const c = e.dataset.r || $('#cd').value.replace(/\D/g, ''); if (c.length !== 4) return toast('방 번호는 숫자 네 자리예요'); return join(c); },
  async level(e) { S.level = e.dataset.k; ls.set('my-level', S.level); if (S.mode === 'room') await S.net.update(`${base()}/meta`, { level: S.level }); else e.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e)); },
  local(e) { local(+e.dataset.n); },
  resume() { const s = ls.get('my-local'); close(); S.gid = 'R' + Date.now(); ls.set('my-intro', S.gid); S.local = true; S.mode = 'local'; S.g = s.g; S.names = s.names; S.level = s.level; S.sel = blank(); S.seen = null; S.cover = s.g.n > 1; game(); },
  uncover() { S.cover = false; close(); game(); },
  mute() { mute = !mute; ls.set('my-mute', mute); game(); },
  card(e) {
    const c = +e.dataset.c; if (!myTurn() || S.busy) return;
    if (S.g.step === 'draw') return toast('먼저 카드를 한 장 뽑아요');
    if (!E.playable(S.g, c)) { e.classList.remove('nope'); e.offsetWidth; e.classList.add('nope'); tone(170, 0, .14, 120, 'square', .05); return toast(E.dishOf(c) === S.g.last ? `${E.DISHES[S.g.last]}은 방금 나왔어요. 다른 요리를 내야 해요` : '이 숫자로는 덜어낼 수 없어요'); }
    S.sel = S.sel.card === c ? blank() : { ...blank(), card: c }; game();
  },
  tile(e) { const i = +e.dataset.i, s = S.sel; if (E.isSea(S.g.cells[i])) s.eat = s.eat.includes(i) ? s.eat.filter(x => x !== i) : [...s.eat, i]; else s.drain = s.drain.includes(i) ? s.drain.filter(x => x !== i) : [...s.drain, i]; game(); },
  play() { const { card, eat, drain } = S.sel; if (S.busy || E.check(S.g, card, eat, drain)) return; return commit(E.play(S.g, card, eat, drain)); },
  pass() { if (!S.busy) return commit(E.pass(S.g)); },
  bot() { if (S.busy) return; const m = E.botMove(S.g); return commit(E.move(S.g, m)); },
  draw() { if (!S.busy && myTurn() && S.g.step === 'draw') return commit(E.draw(S.g)); },
  quit() { if (!S.busy && myTurn() && S.g.jam) return commit(E.giveUp(S.g)); },
  again() { if (S.local) return local(S.g.n); return start(); },
  async tolobby() { await S.net.remove(`${base()}/game`); },
  askleave() { box(`<h2>나갈까요?</h2><p>${S.local ? '하던 판은 이 기기에 남아 있어요.' : '남은 사람이 내 차례를 대신 내 줄 수 있어요.'}</p><button class="btn y" data-a="leave">나가기</button><button class="btn w" data-a="close">계속하기</button>`); },
  sig(e) { return S.net.set(`${base()}/sig/${S.pid}`, { t: SIGS[+e.dataset.i], at: S.net.now() }); },
};
document.addEventListener('click', async ev => {
  const e = ev.target.closest('[data-a]'); if (!e || e.disabled) return;
  try { await ACT[e.dataset.a](e); } catch (x) { S.busy = false; netFail(x); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'cd') { e.preventDefault(); $('[data-a=join]').click(); } });

/* 새로고침하면 하던 방으로 */
installTiles(); $('#creep').innerHTML = creep() + creep(); home();
document.addEventListener('pointermove', look); document.addEventListener('pointerdown', look);
function look(e) { // 첫 화면의 눈이 손가락을 따라본다
  const s = $('.home .mon'); if (!s) return; const b = s.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height * .4), l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 260);
  s.querySelectorAll('.pupil').forEach((p, i) => { const m = i ? 4 : 17; p.style.transform = `translate(${dx / l * k * m}px,${dy / l * k * m * .55}px)`; });
}
(async () => {
  const old = ls.get('my-room'), r = QS.get('r'); if (!old || (r && r !== old.code)) return;
  try { S.net = await getNet(); const room = await S.net.get(`${ROOT}/${old.code}`); if (S.mode !== 'home') return; if (room && room.players && room.players[old.pid]) enter(old.code, old.pid); else ls.del('my-room'); } catch (e) { console.warn(e); }
})();
if (LOCAL) window.__S = S, window.__E = E;
