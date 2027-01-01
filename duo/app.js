import { getNet, ls, esc, cleanName, QS, ROOT, BOOKS, LOCAL, NS } from './net.js?2';
import { ICON, face, scene } from './art.js?2';
import wall from './games/wall.js?2';
import dokkaebi from './games/dokkaebi.js?2';
import tal from './games/tal.js?2';
import lantern from './games/lantern.js?2';
import tower from './games/tower.js?2';

/* 새 게임은 여기에 더한다 */
const GAMES = { wall, dokkaebi, tal, lantern, tower };
const $ = s => document.querySelector(s), app = $('#app'), modal = $('#modal');
const OLD = 14 * 864e5; // 2주 동안 아무도 두지 않은 방 번호는 다시 쓴다
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
let PID = ls.get('duo-pid'); if (!PID) ls.set('duo-pid', PID = 'p' + rid(10));
const S = { code: null, room: null, seat: 0, view: null, shown: '', offs: [], busy: false, wrote: '', conn: true, pick: 'wall', asked: '' };

/* ---------- 도우미 ---------- */
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200); };
const fail = e => { console.error(e); toast(/permission/i.test(String(e && (e.code || e.message))) ? '서버에 이 게임 자리가 아직 열리지 않았어요. Firebase 규칙을 확인해 주세요.' : '서버와 연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'); };
const base = () => `${ROOT}/${S.code}`;
const gid = () => S.room.game.game || S.room.meta.game;
const G = () => GAMES[gid()] || wall;
const turnOf = (s, i) => !s.end && (G().active ? G().active(s, i) : s.turn === i);
const bySeat = i => Object.values(S.room.players || {}).find(p => p && p.seat === i) || null;
const nameOf = i => (bySeat(i) || {}).name || '친구';
const state = () => JSON.parse(S.room.game.s);
const mins = s => s < 60 ? `${Math.round(s)}초` : `${Math.round(s / 60)}분`;
const link = () => { const u = new URL(location.href); u.search = ''; u.hash = ''; if (LOCAL) u.searchParams.set('localnet', ''); u.searchParams.set('r', S.code); return u.href; };
const box = h => { modal.innerHTML = `<div class="veil"><div class="box" role="dialog" aria-modal="true">${h}</div></div>`; const f = modal.querySelector('input,button'); if (f) f.focus(); };
const close = () => { modal.innerHTML = ''; };
const rules = () => { const g = S.room ? G() : GAMES[S.pick]; box(`<h2>${g.name} 규칙</h2><ol>${g.rules}</ol><div class="row"><button class="btn" data-a="close">알겠어요</button></div>`); };

let AC, mute = !!ls.get('duo-mute');
const tone = (f, t, d, to, type, v) => { if (mute) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); const o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + d); o.connect(g).connect(AC.destination); o.start(s); o.stop(s + d); } catch (e) {} };
function sound(s) {
  if (s.end) return (s.end.win < 0 ? [392, 392] : s.end.win === S.seat ? [392, 494, 587, 784] : [392, 330, 262]).forEach((f, i) => tone(f, i * .13, .35, f, 'triangle', .14));
  if (s.last && (s.last.wall || s.last.cap)) { tone(150, 0, .12, 60, 'triangle', .35); tone(95, .05, .16, 45, 'sine', .3); } else tone(420, 0, .09, 560, 'sine', .16);
}

/* ---------- 첫 화면 ---------- */
function home(ask) {
  S.view = null; S.shown = 'home'; document.title = '둘이 한 판';
  const r = ask || (QS.get('r') || '').replace(/\D/g, '').slice(0, 4), last = ls.get('duo-last'); S.pick = GAMES[ls.get('duo-pick')] ? ls.get('duo-pick') : 'wall';
  app.innerHTML = `<main class="home${r ? ' inv' : ''}"><div class="art">${scene}</div><div class="in">
    <h1>둘이 한 판</h1>${r ? '<p class="lead">떨어져 있어도 링크 하나로 만나는 1대1 보드게임이에요.</p>' : `<div class="picks" role="radiogroup" aria-label="게임 고르기">${Object.values(GAMES).map(g => `<button role="radio" aria-checked="${g.id === S.pick}" data-a="pick" data-g="${g.id}">${ICON[g.id]}<b>${g.name}</b><span>${g.tag}</span></button>`).join('')}</div><p class="lead" id="lead">${GAMES[S.pick].lead}</p>`}
    <label class="field">닉네임<input id="nm" maxlength="8" autocomplete="off" value="${esc(ls.get('duo-name') || '')}"></label>
    ${r ? `<button class="btn big" data-a="join" data-r="${r}">${r}번 방 들어가기</button>` : `<button class="btn big" data-a="make">방 만들고 친구 부르기</button><div class="code"><input id="cd" inputmode="numeric" maxlength="4" placeholder="방 번호 4자리" aria-label="방 번호 네 자리"><button class="btn line" data-a="joincode">들어가기</button></div>`}
    <div class="more">${last && last !== r ? `<button class="lnk" data-a="join" data-r="${last}">${last}번 방 이어서 하기</button>` : ''}<button class="lnk" data-a="rules">규칙</button><button class="lnk" data-a="book">기록장</button>${r ? '<button class="lnk" data-a="fresh">새 방 만들기</button>' : ''}</div>
  </div></main>`;
}
const myName = () => { const n = cleanName($('#nm') ? $('#nm').value : ls.get('duo-name')); if (!n) { toast('닉네임을 먼저 적어 주세요.'); if ($('#nm')) $('#nm').focus(); return null; } ls.set('duo-name', n); return n; };

async function make() {
  const name = myName(); if (!name) return;
  const net = S.net = await getNet(); let code = null;
  for (let i = 0; i < 30 && !code; i++) { const c = String(1000 + Math.floor(Math.random() * 9000)), m = await net.get(`${ROOT}/${c}/meta`); if (!m || net.now() - (m.at || m.created) > OLD) code = c; }
  if (!code) return toast('빈 방이 없어요. 잠시 뒤에 다시 해 주세요.');
  let book = ls.get('duo-book'); if (!book) ls.set('duo-book', book = rid(12));
  const now = net.now();
  await net.set(`${ROOT}/${code}`, { meta: { created: now, at: now, game: S.pick, book }, players: { [PID]: { name, seat: 0, online: true } }, game: { game: S.pick, round: 1, first: 0, v: 0, s: JSON.stringify(GAMES[S.pick].init(0)), at: now, sec: 0 } });
  enter(code);
}
async function join(code) {
  if (!/^\d{4}$/.test(code)) return toast('방 번호는 숫자 네 자리예요.');
  const name = myName(); if (!name) return;
  const net = S.net = await getNet(), m = await net.get(`${ROOT}/${code}/meta`);
  if (!m) { if (ls.get('duo-last') === code) ls.del('duo-last'); return toast(`${code}번 방이 없어요. 번호를 다시 확인해 주세요.`); }
  const res = await net.tx(`${ROOT}/${code}/players`, ps => {
    if (!ps) return ps; // 아직 서버 값을 못 받은 첫 시도
    if (ps[PID]) { ps[PID].name = name; return ps; }
    const used = Object.values(ps).map(p => p.seat); if (used.length >= 2) return undefined;
    ps[PID] = { name, seat: used.includes(0) ? 1 : 0, online: true }; return ps;
  });
  if (!res.committed || !res.value || !res.value[PID]) return toast('이 방은 이미 두 사람이 쓰고 있어요.');
  if (!ls.get('duo-book') && m.book) ls.set('duo-book', m.book);
  enter(code);
}
function enter(code) {
  drop(); S.code = code; S.room = null; S.shown = ''; S.wrote = ''; ls.set('duo-last', code);
  const u = new URL(location.href); u.searchParams.set('r', code); history.replaceState(null, '', u);
  S.offs.push(S.net.on(base(), onRoom), S.net.presence(`${base()}/players/${PID}`), S.net.onConn(c => { S.conn = c; people(); }));
}
const drop = () => { S.offs.forEach(f => f && f()); S.offs = []; };
function leave() {
  const c = S.code; drop(); S.net.update(`${ROOT}/${c}/players/${PID}`, { online: false }).catch(() => {});
  S.code = null; S.room = null; QS.delete('r'); const u = new URL(location.href); u.searchParams.delete('r'); history.replaceState(null, '', u); close(); app.innerHTML = '';
  home(); // 주소의 옛 번호 대신 첫 화면을 새로 그린다
}

/* ---------- 방 ---------- */
function onRoom(room) {
  if (!room || !room.meta || !room.game || !(room.players || {})[PID]) { if (S.room) { drop(); S.room = null; home(); toast('방이 사라졌어요. 새로 만들어 주세요.'); } return; }
  S.room = room; S.seat = room.players[PID].seat;
  if (!bySeat(1 - S.seat)) return lobby();
  const s = state(), key = `${S.code}/${room.game.round}`;
  if (S.shown !== key) { table(); S.shown = key; S.n = -1; }
  if (S.n !== room.game.v) { if (S.n >= 0) sound(s); S.n = room.game.v; S.view.update(s); }
  people(s);
  if (s.end) finish(s);
}
function lobby() {
  if (S.shown === 'lobby') return; S.shown = 'lobby';
  app.innerHTML = `<main class="lobby"><h2>${G().name}</h2><p>친구에게 링크나 방 번호를 보내세요</p><div class="num">${S.code}</div>
    <div class="row"><button class="btn big" data-a="share">링크 보내기</button><button class="btn line" data-a="copy">링크 복사</button></div>
    <p class="dim">친구가 들어오면 바로 시작해요. 이 화면을 닫아도 방은 남아 있어요.</p><button class="lnk" data-a="leave">첫 화면으로</button></main>`;
}
function table() {
  close(); const o = 1 - S.seat;
  app.innerHTML = `<main class="table g-${G().id}"><div class="who" id="w${o}"></div><div class="bd"></div><div class="side"><div class="who me" id="w${S.seat}"></div><div class="pad"></div><div class="fin"></div>
    <nav><button class="lnk" data-a="rules">규칙</button><button class="lnk" data-a="mute">${mute ? '소리 켜기' : '소리 끄기'}</button><button class="lnk" data-a="resign">기권</button><button class="lnk" data-a="leave">나가기</button></nav></div></main>`;
  S.view = G().mount(app.querySelector('.bd'), app.querySelector('.pad'), { seat: S.seat, send });
}
function people(s) {
  if (!S.room || !S.view || !app.querySelector('.table')) return; s = s || state();
  for (const i of [0, 1]) {
    const e = $(`#w${i}`), mine = i === S.seat, on = (bySeat(i) || {}).online; e.classList.toggle('now', turnOf(s, i));
    const note = s.end ? '' : mine && !S.conn ? '연결이 끊겼어요' : !mine && !on ? '잠시 나갔어요' : turnOf(s, i) ? (mine ? '내 차례' : '생각 중') : '';
    e.innerHTML = `${face(i)}<div><b>${esc(nameOf(i))}</b>${G().stock(s, i)}</div><em>${note}</em>`;
  }
  document.title = s.end ? '둘이 한 판' : turnOf(s, S.seat) ? '● 내 차례!' : '둘이 한 판';
  const a = app.querySelector('.again'); if (a) {
    const g = S.room.game.again, sel = $('#next'), you = g && g.by !== S.seat, key = you ? `${S.room.game.round}${g.game}` : '';
    if (key && S.asked !== key) sel.value = g.game; S.asked = key; // 친구가 고른 게임에 맞춰 준다
    const me = g && !you && g.game === sel.value, name = GAMES[sel.value].name; a.disabled = !!me;
    a.textContent = me ? '친구를 기다리는 중' : you && g.game === sel.value ? '좋아요, 시작하기' : sel.value === gid() ? '한 판 더' : `${name} 하자고 하기`;
    app.querySelector('.agst').textContent = you ? `${nameOf(1 - S.seat)} 님이 ${GAMES[g.game].name} 하자고 해요!` : '';
  }
}
async function change(fn) {
  if (S.busy) return false; S.busy = true;
  try { const now = S.net.now(), r = await S.net.tx(`${base()}/game`, g => { if (!g) return g; return fn(g, now); }); if (r.committed) S.net.update(`${base()}/meta`, { at: now }).catch(() => {}); return r.committed; } catch (e) { fail(e); return false; } finally { S.busy = false; }
}
const tick = (g, now) => { g.sec = Math.round((g.sec || 0) + Math.max(0, Math.min(180, (now - g.at) / 1000))); g.at = now; g.v++; };
async function send(mv) {
  const seat = S.seat, round = S.room.game.round, game = G();
  await change((g, now) => { if (g.round !== round) return undefined; const t = game.play(JSON.parse(g.s), seat, mv); if (!t) return undefined; g.s = JSON.stringify(t); tick(g, now); return g; });
}
const resign = () => change((g, now) => { const t = JSON.parse(g.s); if (t.end) return undefined; t.end = { win: 1 - S.seat, why: 'resign' }; g.s = JSON.stringify(t); tick(g, now); return g; });
const again = () => { const id = $('#next').value, seat = S.seat, round = S.room.game.round; return change((g, now) => {
  if (g.round !== round) return undefined;
  if (g.again && g.again.by !== seat && g.again.game === id) { const first = 1 - g.first; return { game: id, round: g.round + 1, first, v: 0, s: JSON.stringify(GAMES[id].init(first)), at: now, sec: 0 }; }
  g.again = { by: seat, game: id }; return g; }); };

/* ---------- 끝난 판과 기록장 ---------- */
const recPath = () => `${BOOKS}/${S.room.meta.book}/${S.code}-${S.room.meta.created}-${S.room.game.round}`;
function finish(s) {
  const key = recPath(); if (S.wrote === key) return; S.wrote = key;
  const g = S.room.game, win = s.end.win === S.seat;
  S.net.update(key, { game: gid(), n0: nameOf(0), n1: nameOf(1), win: s.end.win, why: s.end.why, turns: s.n, sec: g.sec || 0, at: g.at }).catch(fail);
  app.querySelector('.pad').hidden = true; app.querySelector('[data-a=resign]').hidden = true;
  app.querySelector('.fin').innerHTML = `<h2>${s.end.win < 0 ? '비겼어요' : win ? '이겼어요!' : `${esc(nameOf(s.end.win))} 님이 이겼어요`}</h2><p class="dim">${s.end.why === 'resign' ? (win ? '상대가 기권했어요.' : '기권했어요.') : G().done(s, win)} ${s.n}수, ${mins(g.sec || 0)}</p>
    <div class="nextrow"><label class="field">다음 게임<select id="next">${Object.values(GAMES).map(g => `<option value="${g.id}"${g.id === gid() ? ' selected' : ''}>${g.name}</option>`).join('')}</select></label><button class="btn again" data-a="again">한 판 더</button></div><p class="agst" aria-live="polite"></p>
    <form id="rate" data-k="${key}"><b>이 게임, 학생들과 해도 좋을까요?</b><div class="stars" role="radiogroup" aria-label="별점">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" aria-checked="false" aria-label="별 ${i}개" data-a="star" data-i="${i}">★</button>`).join('')}</div>
    <div class="code"><input id="memo" maxlength="80" placeholder="한 줄 메모 (안 써도 돼요)" aria-label="한 줄 메모"><button class="btn line" type="submit">남기기</button></div></form>`;
  people(s); app.querySelector('.fin').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
async function rate(f) {
  const stars = +f.dataset.stars || 0; if (!stars) return toast('별점을 골라 주세요.');
  try { await S.net.set(`${f.dataset.k}/rate/s${S.seat}`, { stars, memo: f.querySelector('#memo').value.trim().slice(0, 80) }); f.querySelector('[type=submit]').textContent = '고치기'; toast('기록장에 남겼어요.'); } catch (e) { fail(e); }
}
async function book() {
  const id = ls.get('duo-book'); let rows = [];
  if (id) { const net = S.net = await getNet(); rows = Object.values(await net.get(`${BOOKS}/${id}`) || {}).filter(r => r && r.at).sort((a, b) => b.at - a.at); }
  S.shown = 'book';
  const sum = Object.entries(GAMES).map(([k, g]) => { const rs = rows.filter(r => r.game === k); if (!rs.length) return ''; const st = rs.flatMap(r => Object.values(r.rate || {})).map(x => x.stars).filter(Boolean), wins = {};
    rs.forEach(r => { if (r.win < 0) { wins['무승부'] = (wins['무승부'] || 0) + 1; return; } const n = r['n' + r.win]; wins[n] = (wins[n] || 0) + 1; });
    return `<section class="sum"><h2>${g.name}</h2><div class="avg">${st.length ? `<b>${(st.reduce((a, b) => a + b, 0) / st.length).toFixed(1)}</b><span>별점 평균<br>${st.length}번 매김</span>` : '<span>아직 별점이 없어요</span>'}</div><p>${rs.length}판 · 한 판 평균 ${mins(rs.reduce((a, r) => a + (r.sec || 0), 0) / rs.length)}<br>${Object.entries(wins).map(([n, w]) => `${esc(n)} ${w}${n === '무승부' ? '판' : '승'}`).join(' · ')}</p></section>`; }).join('');
  app.innerHTML = `<main class="book"><h1>기록장</h1>${sum || '<p class="lead">아직 끝낸 판이 없어요. 한 판을 마치면 승패, 시간, 별점이 여기에 쌓여요.</p>'}
    <ul>${rows.slice(0, 60).map(r => { const d = new Date(r.at); return `<li><div>${r.win < 0 ? '<b>비김</b>' : `<b>${esc(r['n' + r.win])}</b> 승`} <span class="dim">${esc(r.n0)} 대 ${esc(r.n1)}</span></div><div class="dim">${d.getMonth() + 1}월 ${d.getDate()}일 · ${(GAMES[r.game] || wall).name} · ${r.turns}수 · ${mins(r.sec || 0)}${r.why === 'resign' ? ' · 기권' : ''}</div>${[0, 1].map(i => { const x = (r.rate || {})['s' + i]; return x ? `<p><span class="st" aria-label="별 ${+x.stars}개">${'★'.repeat(Math.min(5, +x.stars || 0))}</span> ${esc(r['n' + i])}${x.memo ? `: ${esc(x.memo)}` : ''}</p>` : ''; }).join('')}</li>`; }).join('')}</ul>
    <button class="btn line" data-a="home">첫 화면으로</button></main>`;
}

/* ---------- 단추 ---------- */
const copy = async () => { try { await navigator.clipboard.writeText(link()); toast('링크를 복사했어요.'); } catch (e) { box(`<h2>이 링크를 보내세요</h2><p class="url">${esc(link())}</p><div class="row"><button class="btn" data-a="close">닫기</button></div>`); } };
const A = {
  pick: b => { S.pick = b.dataset.g; ls.set('duo-pick', S.pick); app.querySelectorAll('.picks button').forEach(x => x.setAttribute('aria-checked', String(x === b))); $('#lead').textContent = GAMES[S.pick].lead; },
  make, rules, close, copy, book, leave, resign: () => box(`<h2>기권할까요?</h2><p>이 판은 상대가 이긴 것으로 적혀요.</p><div class="row"><button class="btn line" data-a="close">계속 두기</button><button class="btn" data-a="resign2">기권하기</button></div>`),
  resign2: async () => { close(); await resign(); }, again,
  join: b => join(b.dataset.r), joincode: () => join($('#cd').value.trim()),
  fresh: () => { const u = new URL(location.href); u.searchParams.delete('r'); QS.delete('r'); history.replaceState(null, '', u); home(); },
  home: () => home(),
  share: async () => { if (!navigator.share) return copy(); try { await navigator.share({ title: '둘이 한 판', text: `${G().name} 한 판 하자! 방 번호 ${S.code}`, url: link() }); } catch (e) { if (e.name !== 'AbortError') copy(); } },
  mute: b => { mute = !mute; ls.set('duo-mute', mute); b.textContent = mute ? '소리 켜기' : '소리 끄기'; },
  star: b => { const f = b.closest('form'), n = +b.dataset.i; f.dataset.stars = n; f.querySelectorAll('.stars button').forEach((x, i) => { x.classList.toggle('on', i < n); x.setAttribute('aria-checked', String(i + 1 === n)); }); },
};
let wait = false;
document.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || wait) return; wait = true; try { await A[b.dataset.a](b); } catch (x) { fail(x); } finally { wait = false; } });
document.addEventListener('change', e => { if (e.target.id === 'next') people(); });
document.addEventListener('submit', e => { e.preventDefault(); rate(e.target); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && e.target.id === 'cd') A.joincode().catch(fail); });

home();
// 쓰던 방의 주소로 다시 열면 바로 이어진다
if (QS.get('r') && QS.get('r') === ls.get('duo-last') && ls.get('duo-name')) join(QS.get('r')).catch(fail);
