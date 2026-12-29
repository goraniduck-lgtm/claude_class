import * as E from './engine.js';
import { svg } from './art.js';
import { scene } from './lines.js';
import { Board } from './board.js?3';
import { getNet, ROOT, QS, ls, esc, cleanName } from './net.js';
import { $, app, toast, full, ask, SAFE } from './common.js';

const NAMES = '수달 두루미 산양 삵 고라니 반달곰 저어새 사향노루 뜸부기 원앙 너구리 오소리 담비 하늘다람쥐 열목어 딱따구리 부엉이 독수리 고슴도치 두더지 맹꽁이 도롱뇽 반딧불이 잠자리 청개구리 다람쥐 물범 재두루미 왜가리 박새'.split(' ');
let net, G = null, offs = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
const stopNet = () => { offs.forEach(f => { try { f && f(); } catch (e) {} }); offs = []; };
const RULES = `<ol class="rules">
<li>${svg('cards')}<span>매 턴 나오는 <b>이동카드</b>를 돌리고 뒤집어 길을 정해요. 지나간 칸의 일이 모두 일어나요.</span></li>
<li>${svg('mine')}<span>지뢰는 <b>딱 멈추면 해체 +6</b>, <b>지나가면 폭발</b>! 그 자리에서 탐사가 끝나요.</span></li>
<li><i class="num">2</i><span>숨은 지뢰도 있어요. 지나온 칸의 <b>숫자</b>는 둘레 8칸에 있는 지뢰 수예요. 의심되는 칸을 누르면 깃발을 꽂아요.</span></li>
<li>${svg('goral')}<span>동물 구조 +5(세 종류를 구하면 +5 더), 외래 식물 +2, 청소 +1(세 개마다 +2 더)</span></li>
<li>${svg('nest')}<span>둥지와 희귀 식물은 −3. 진흙에 들어가면 거기서 멈춰요.</span></li>
<li>${svg('weed')}<span>외래 식물은 4턴마다 번지고, 끝날 때 남은 만큼 −1씩 깎여요.</span></li>
<li>${svg('base')}<span>배터리가 3칸 이하일 때 기지로 들어가면 <b>귀환 +5</b>, 탐사를 마쳐요.</span></li></ol>`;
const rules = () => ask('탐사 방법', RULES, '알겠어요', '');

function home(code = '') {
  stopNet(); G = null;
  app.innerHTML = `<main class="home"><div class="hero">${svg('robot', 'big')}<div class="mates">${['goral', 'crane', 'wildcat', 'otter', 'deer'].map(k => svg(k)).join('')}</div></div>
<div class="side"><h1>로봇 DMZ 탐사대</h1><p>길을 고르고, 지뢰를 피하고, 동물을 구해요.</p>
<form id="jf"><label for="code">TV에 나온 숫자 4자리</label><div class="row"><input id="code" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(code)}"><button class="btn">들어가기</button></div></form>
<div class="row"><button class="btn w" data-a="solo">혼자 연습하기</button><button class="btn w" data-a="rules">탐사 방법</button></div>
<div class="row"><button class="lnk" data-a="full">전체 화면</button><a class="lnk" href="tv.html">선생님 TV 화면</a></div></div></main>`;
  $('#jf').onsubmit = e => { e.preventDefault(); enter($('#code').value.trim()); };
  if (code) enter(code);
}
async function connect() { try { net = await getNet(); return true; } catch (e) { toast('서버에 연결하지 못했어요. 인터넷을 확인해 주세요.'); return false; } }
const denied = e => { console.error(e); toast(/permission/i.test(String(e)) ? '서버 규칙이 아직 열리지 않았어요. 선생님께 알려 주세요.' : '연결이 불안정해요. 다시 해 볼까요?', 4000); };

async function enter(code) {
  if (!/^\d{4}$/.test(code)) return toast('숫자 4자리를 넣어 주세요');
  if (!await connect()) return;
  try {
    const room = await net.get(`${ROOT}/${code}`);
    if (!room || !room.meta) return toast('그 번호의 탐사대가 없어요. TV 숫자를 다시 봐 주세요.');
    const me = ls.get('dmz-me');
    if (me && me.code === code && room.players && room.players[me.pid]) return join(code, me.pid);
    if (room.meta.status === 'done') return toast('이 탐사는 끝났어요. 다음 판을 기다려 주세요.');
    pickName(code, room.players || {});
  } catch (e) { denied(e); }
}
function pickName(code, players) {
  const used = new Set(Object.values(players).map(p => p.name)); let cur = '';
  const some = () => NAMES.filter(n => !used.has(n + '로봇')).sort(() => Math.random() - .5).slice(0, 6);
  const chips = () => { $('#chips').innerHTML = some().map(n => `<button type="button" class="chip" data-n="${n}">${n}로봇</button>`).join(''); };
  app.innerHTML = `<main class="home"><div class="hero">${svg('robotJoy', 'big')}</div><div class="side"><h1>내 로봇 이름</h1><div id="chips"></div><button class="lnk" data-x="re">다른 이름 보기</button>
<form id="nf"><label for="nm">직접 짓기</label><div class="row"><span class="suf"><input id="nm" maxlength="6" autocomplete="off"><b>로봇</b></span><button class="btn">출동 준비</button></div></form></div></main>`;
  chips();
  $('.side').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { cur = b.dataset.n; $('#nm').value = cur; app.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); } if (e.target.closest('[data-x]')) chips(); };
  $('#nf').onsubmit = async e => { e.preventDefault(); const n = cleanName($('#nm').value).replace(/로봇$/, '').slice(0, 6); if (!n) return toast('이름을 골라 주세요'); const name = n + '로봇';
    try { const ps = await net.get(`${ROOT}/${code}/players`) || {}, dup = Object.entries(ps).find(([, p]) => p.name === name);
      if (dup) { if (dup[1].online !== false || !await ask('이어서 할까요?', `접속이 끊긴 ${esc(name)}이 있어요. 내 로봇이 맞나요?`, '내 로봇이에요', '아니에요')) return toast('이미 있는 이름이에요. 다른 이름을 골라 주세요.'); return join(code, dup[0]); }
      const pid = 'p' + Math.random().toString(36).slice(2, 10);
      await net.set(`${ROOT}/${code}/players/${pid}`, { name, joinedAt: net.now(), online: true }); join(code, pid);
    } catch (er) { denied(er); } };
}
function join(code, pid) {
  stopNet(); ls.set('dmz-me', { code, pid }); const base = `${ROOT}/${code}`;
  G = { net: true, code, pid, base, meta: null, me: null, flags: {}, o: 0 };
  offs.push(net.on(`${base}/meta`, m => { if (!G || G.pid !== pid) return; if (!m) { toast('탐사대가 문을 닫았어요'); ls.del('dmz-me'); return home(); } G.meta = m; sync(); }));
  offs.push(net.on(`${base}/players/${pid}`, p => { if (!G || G.pid !== pid) return; if (!p || !p.name) { if (G.me) { toast('탐사대에서 나왔어요'); ls.del('dmz-me'); home(); } return; } G.me = p; sync(); }));
  offs.push(net.presence(`${base}/players/${pid}`));
  let first = true; offs.push(net.onConn(ok => { if (!first || ok) document.body.classList.toggle('off', !ok); if (ok) first = false; }));
}
function solo() {
  stopNet(); const seed = Math.floor(Math.random() * 2 ** 28), cards = E.cardsFor(seed);
  G = { net: false, cards, map: E.fairSeeds(1, cards, seed, 0)[0], moves: {}, flags: {}, o: 0 };
  G.S = E.init(G.map); screen(); draw();
}

/* ---- 서버 상태 따라가기 ---- */
function sync() {
  if (!G || !G.net || !G.meta || !G.me) return; const m = G.meta;
  if (m.status === 'lobby') { G.S = null; G.view = 'lobby'; G.busy = false; G.run = null; return lobby(); }
  if (!G.me.map) { if (m.status === 'done') return ended(); if (G.view !== 'wait') { G.view = 'wait'; app.innerHTML = '<main class="mid"><h1>탐사 지도를 받는 중…</h1></main>'; } return; }
  const run = m.seed + '_' + G.me.map;
  if (G.run !== run) { G.run = run; G.cards = E.cardsFor(m.seed); G.map = G.me.map; G.moves = { ...(G.me.moves || {}) }; G.flags = {}; G.S = null; G.view = ''; }
  Object.assign(G.moves, G.me.moves || {});
  if (G.busy) return;
  const old = G.S; G.S = E.replay(G.map, G.cards, G.moves, m.turn, m.status === 'done');
  if (old && !old.fin && G.S.turn > old.turn && old.turn < m.turn) { G.o = 0; if (G.moves['t' + (m.turn - 1)] == null) toast('시간이 지나서 제자리에서 기다렸어요'); }
  if (G.seenTurn !== m.turn) { G.seenTurn = m.turn; G.o = 0; }
  if (m.status === 'done') return ended();
  if (G.view !== 'play') screen(); draw();
}
function lobby() {
  app.innerHTML = `<main class="home"><div class="hero">${svg('robotJoy', 'big hop')}</div><div class="side"><h1>${esc(G.me.name)}</h1><p>출동 준비 끝! TV를 보며 기다려 주세요.</p><div class="row"><button class="btn w" data-a="rules">탐사 방법</button><button class="btn w" data-a="full">전체 화면</button><button class="lnk" data-a="leave">나가기</button></div></div></main>`;
}
const cur = () => G.net ? G.meta.turn : G.S.turn;
const can = () => G.S && !G.S.fin && !G.busy && G.S.turn === cur() && !(G.net && G.meta.paused);

let B;
function screen() {
  G.view = 'play';
  app.innerHTML = `<main class="play"><div class="mapwrap"><div id="map"></div></div><section class="panel">
<header><b class="me">${G.net ? esc(G.me.name) : '혼자 연습'}</b><span><button class="ib" data-a="rules" aria-label="탐사 방법">?</button><button class="ib" data-a="full" aria-label="전체 화면">⛶</button><button class="ib" data-a="leave" aria-label="나가기">✕</button></span></header>
<div class="stat"><div class="score"><b id="sc">0</b>점</div><div class="bat" id="bat"></div></div>
<div class="got" id="got"></div>
<div class="time" id="time"><i></i></div>
<div class="deal"><div class="card" id="card"></div><div class="turns"><button class="btn w" data-g="r">↻ 돌리기</button><button class="btn w" data-g="f">⇄ 뒤집기</button></div></div>
<p class="tip" id="tip"></p>
<div class="row go"><button class="btn w" data-g="w">대기</button><button class="btn hot" data-g="go">출발!</button></div></section></main>`;
  B = new Board($('#map'), { tap: c => { if (!can() || G.S.seen[c] || c === G.S.base || (G.S.item[c] && (G.S.item[c].k !== 'mine' || G.S.item[c].open))) return; G.flags[c] = !G.flags[c]; draw(); } });
}
function cardArt(card, o) {
  const st = E.steps(card, o); let x = 0, y = 0; const p = [[0, 0]]; for (const [i, j] of st) p.push([x += i, y += j]);
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1, z = Math.max(w, h, 4), ox = -Math.min(...xs) + (z - w) / 2, oy = -Math.min(...ys) + (z - h) / 2;
  const q = p.map(([a, b]) => [a + ox + .5, b + oy + .5]), e = q[q.length - 1];
  return `<svg viewBox="0 0 ${z} ${z}">${q.map(([a, b], i) => `<rect x="${a - .46}" y="${b - .46}" width=".92" height=".92" rx=".16" fill="${i ? '#FFD9A8' : '#16352F'}"/>`).join('')}<polyline points="${q.map(a => a.join()).join(' ')}" fill="none" stroke="#FF6A1A" stroke-width=".16" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${q[0][0]}" cy="${q[0][1]}" r=".2" fill="#8CF5DA"/><rect x="${e[0] - .32}" y="${e[1] - .32}" width=".64" height=".64" rx=".1" fill="#FF6A1A"/><text x="${e[0]}" y="${e[1] + .13}" text-anchor="middle" font-size=".36" font-weight="700" fill="#fff">끝</text></svg>`;
}
const TIP = { out: '지도 밖으로 나가요. 돌리거나 뒤집어 보세요.', boom: '이대로 가면 지뢰를 지나가요!', mud: '진흙에서 멈춰요.', home: '기지로 귀환하고 탐사를 마쳐요. +5', defuse: '지뢰에 딱 멈춰요. 해체 +6' };
function hud(S, score = S.score) {
  $('#sc').textContent = score;
  const n = Math.max(S.bat, 0); $('#bat').innerHTML = `<span>배터리 <b>${n}</b></span><div>${Array.from({ length: Math.max(E.TURNS, n) }, (_, i) => `<i class="${i < n ? (n <= 3 ? 'low' : 'on') : ''}"></i>`).join('')}</div>`;
  $('#got').innerHTML = [['goral', S.got.animal], ['mineSafe', S.got.defuse], ['weed', S.got.weed], ['trash0', S.got.trash]].map(([k, v]) => `<span>${svg(k)}<b>${v}</b></span>`).join('') + `<span class="left">남은 외래 식물 <b>${E.weedsLeft(S)}</b></span>`;
}
function draw() {
  const S = G.S; if (!S || G.busy || G.view !== 'play') return; const ok = can(), done = S.fin;
  const pv = ok ? E.preview(S, G.cards[S.turn - 1], G.o) : null;
  B.draw(S, { plan: pv, flags: G.flags, reveal: !!done, trail: !!done }); hud(S);
  $('.deal').classList.toggle('dim', !ok); $('#card').innerHTML = done ? '' : cardArt(G.cards[Math.min(S.turn, cur()) - 1], G.o);
  const tip = $('#tip'); tip.className = 'tip' + (pv && (pv.warn === 'boom' || pv.warn === 'out') ? ' bad' : pv && pv.warn ? ' good' : '');
  tip.textContent = done ? (G.net ? '탐사를 마쳤어요. TV에서 순위를 지켜봐요!' : '') : !ok ? (G.net && G.meta.paused ? '선생님이 잠시 멈췄어요.' : '다른 로봇들을 기다리는 중…') : pv.warn ? TIP[pv.warn] : E.canHome(S) ? '이제 기지로 들어가면 귀환할 수 있어요.' : `${S.turn}턴 · 카드를 돌려 길을 정하세요.`;
  app.querySelectorAll('[data-g]').forEach(b => { b.disabled = !ok || (b.dataset.g === 'go' && !pv.ok); });
}
async function go(mv) {
  if (!can()) return; const g = G, t = g.S.turn, before = E.replay(g.map, g.cards, g.moves, t);
  if (mv !== 'w') { const p = E.preview(before, g.cards[t - 1], mv); if (!p.ok) return; }
  g.moves['t' + t] = mv; g.busy = true; app.querySelectorAll('[data-g]').forEach(b => { b.disabled = true; });
  if (g.net) net.set(`${g.base}/players/${g.pid}/moves/t${t}`, mv).catch(denied);
  const after = E.replay(g.map, g.cards, g.moves, t); let score = before.score;
  const D = before; $('.deal').classList.add('dim'); $('#tip').textContent = ''; $('#tip').className = 'tip';
  for (const e of after.last) {
    if (G !== g || g.view !== 'play') return;
    if (e.t === 'step') { D.pos = e.c; D.seen[e.c] = 1; B.ov.innerHTML = ''; B.bot.firstChild.textContent = ''; B.at(e.c); await wait(210); continue; }
    if (e.t === 'spread') { after.weed.forEach((w, i) => { D.weed[i] = w; }); B.draw(D, { flags: g.flags }); toast('외래 식물이 옆으로 번졌어요!'); await wait(700); continue; }
    if (e.t === 'boom') D.item[e.c] = after.item[e.c]; else if (e.t === 'weed') D.weed[e.c] = false; else if (['animal', 'defuse', 'trash', 'nest', 'flower', 'solar'].includes(e.t)) D.item[e.c] = null;
    if (e.t === 'boom') D.fin = 'boom'; if (e.t === 'left') score = after.score; else score = Math.max(0, score + e.pts);
    D.got = after.got; B.draw(D, { flags: g.flags }); hud(D, score); $('#sc').parentNode.classList.add('hit'); await pop(scene(e), e.t === 'boom' ? 3200 : 1700); $('#sc') && $('#sc').parentNode.classList.remove('hit');
  }
  if (G !== g) return; g.busy = false; g.S = after; g.o = 0;
  if (g.net) return sync(); draw(); if (after.fin) { await wait(500); if (G === g) ended(); }
}
const pop = (s, ms) => new Promise(res => { if (!s) return res(); const p = $('#pop'); let done = 0; const end = () => { if (done) return; done = 1; clearTimeout(t); p.className = ''; p.onclick = null; setTimeout(res, 90); };
  p.innerHTML = `<div class="scene"><div class="pic">${svg(s.art)}</div><div class="talk"><small>${s.who}</small><p>${s.say}</p></div><div class="ttl"><b>${s.title}</b>${s.pts ? `<em>${s.pts > 0 ? '+' + s.pts : '−' + -s.pts}</em>` : ''}</div></div>`;
  p.className = 'show' + (s.bad ? ' bad' : ''); p.onclick = end; const t = setTimeout(end, ms); });

async function ended() {
  if (G.view === 'end' && G.net) return; const g = G, S = g.S; g.view = 'end'; let rank = '';
  if (g.net) try { const ps = await net.get(`${g.base}/players`) || {}; const all = Object.entries(ps).filter(([, p]) => p.map).map(([k, p]) => [k, E.replay(p.map, g.cards || E.cardsFor(g.meta.seed), p.moves, g.meta.turn, true).score]); const me = all.find(a => a[0] === g.pid); if (me) rank = `${all.length}대 중 <b>${all.filter(a => a[1] > me[1]).length + 1}위</b>`; } catch (e) {}
  if (G !== g || g.view !== 'end') return;
  if (!S) { app.innerHTML = '<main class="mid"><h1>탐사가 끝났어요</h1><p>다음 판을 기다려 주세요.</p></main>'; return; }
  const head = { boom: '통신이 끊겼어요', home: '무사히 귀환!', battery: '배터리를 다 썼어요' }[S.fin] || '탐사 끝', w = E.weedsLeft(S);
  app.innerHTML = `<main class="play fin"><div class="mapwrap"><div id="map"></div></div><section class="panel"><div class="finhead">${svg(S.fin === 'boom' ? 'robotDead' : 'robotJoy')}<h1>${head}</h1></div>
<div class="total"><b>${S.score}</b>점 ${rank ? `<span>${rank}</span>` : ''}</div>
<div class="got">${[['goral', S.got.animal], ['mineSafe', S.got.defuse], ['weed', S.got.weed], ['trash0', S.got.trash]].map(([k, v]) => `<span>${svg(k)}<b>${v}</b></span>`).join('')}</div>
<p class="tip">${w ? `남은 외래 식물 ${w}개로 −${w}점. ` : ''}붉은 칸이 숨어 있던 지뢰예요.</p><p class="safe">${SAFE}</p>
<div class="row">${g.net ? '' : '<button class="btn hot" data-a="solo">다시 하기</button>'}<button class="btn w" data-a="leave">처음으로</button></div></section></main>`;
  new Board($('#map')).draw(S, { reveal: true, trail: true });
}
setInterval(() => { const t = $('#time'); if (!t || !G) return; if (!G.net || !G.meta || !G.meta.sec || G.view !== 'play') { t.style.visibility = 'hidden'; return; }
  t.style.visibility = 'visible'; const left = G.meta.paused ? G.meta.paused : Math.max(0, G.meta.deadline - net.now()); t.firstChild.style.transform = `scaleX(${Math.min(1, left / G.meta.sec / 1000)})`; t.classList.toggle('low', left < 8000); }, 250);

document.addEventListener('click', async e => {
  const a = e.target.closest('[data-a]'), g = e.target.closest('[data-g]');
  if (a) { const k = a.dataset.a; if (k === 'solo') solo(); if (k === 'rules') rules(); if (k === 'full') full();
    if (k === 'leave') { if (G && G.net && G.view === 'lobby') { net.remove(`${G.base}/players/${G.pid}`).catch(() => {}); ls.del('dmz-me'); return home(); }
      if (!G || G.view === 'end' || await ask('나갈까요?', G.net ? '같은 숫자로 다시 들어오면 이어서 할 수 있어요.' : '연습하던 탐사는 사라져요.', '나가기', '계속하기')) { if (G && G.net) net.update(`${G.base}/players/${G.pid}`, { online: false }).catch(() => {}); home(); } } }
  if (g && can()) { const k = g.dataset.g; if (k === 'r') G.o = (G.o & 4) | ((G.o + 1) & 3); if (k === 'f') { const s = E.steps('R', G.o), r = [0, 1, 2, 3].find(i => { const q = E.steps('R', ((G.o ^ 4) & 4) | i); return q[0][0] === -s[0][0] && q[0][1] === s[0][1]; }); G.o = ((G.o ^ 4) & 4) | r; }
    if (k === 'w') return go('w'); if (k === 'go') return go(G.o); draw(); }
});
window.__G = () => G;
home(/^\d{4}$/.test(QS.get('code') || '') ? QS.get('code') : '');
