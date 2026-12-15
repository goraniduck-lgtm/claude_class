/* =========================================================
   색깔 눈썰미 퀴즈 — 공통 코드 (학생 · TV · 교사 화면이 함께 씀)
   Firebase 실시간 데이터베이스(quiz-bomool)의 colorQuiz 칸만 씀
   colorQuiz/rooms/{room} = {
     state:{phase:'lobby'|'question'|'reveal'|'rank', set, qi, nq, startAt},
     quiz:{1:[문제…], 2:[문제…]},
     settings:{count},
     students/{번호}:{nick, dev, online, offAt, joinedAt},
     answers/{세트-문제}/{번호}:{a, ok, pts, ms}
   }
   주소 끝 ?room=이름 → 다른 반을 따로 운영 (기본 main)
   시험용 ?localnet&as=A → 이 브라우저 안에서만 도는 가짜 서버
   ========================================================= */
'use strict';
window.CQ = (() => {
  const FB_CONFIG = {
    apiKey: 'AIzaSyBO7Leif6VpWudYEUSIR3RrTuu0_zb3W4w',
    authDomain: 'quiz-bomool.firebaseapp.com',
    databaseURL: 'https://quiz-bomool-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'quiz-bomool',
    storageBucket: 'quiz-bomool.firebasestorage.app',
    messagingSenderId: '945779894656',
    appId: '1:945779894656:web:2c8b6628d247cfe4137965',
  };
  const FB_VER = '10.12.2';
  const QS = new URLSearchParams(location.search);
  const LOCAL = QS.has('localnet');
  const NS = QS.get('as') || '';
  const ROOM = ((QS.get('room') || 'main').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20)) || 'main';
  const BASE = 'colorQuiz/rooms/' + ROOM;
  const SPEED_MS = 20000;   // 이 시간 안에 맞히면 빠르기 점수(최대 50점)

  /* ---------- 작은 도구 ---------- */
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } },
  };
  function toast(msg) { const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600); }
  function ask(title, msg, ok = '확인', cancel = '취소') {
    return new Promise(res => {
      const m = $('#modal');
      m.innerHTML = `<div class="mbox"><h3>${esc(title)}</h3><p>${esc(msg)}</p><div class="mbtns">${cancel ? `<button class="btn ghost" data-m="0">${esc(cancel)}</button>` : ''}<button class="btn" data-m="1">${esc(ok)}</button></div></div>`;
      m.classList.add('show');
      m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; m.classList.remove('show'); m.innerHTML = ''; m.onclick = null; res(b.dataset.m === '1'); };
    });
  }

  /* ---------- 서버 연결 ---------- */
  async function fbNet() {
    const A = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
    const D = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`);
    const app = A.getApps().find(a => a.name === 'colorQuiz') || A.initializeApp(FB_CONFIG, 'colorQuiz');
    const db = D.getDatabase(app), r = p => D.ref(db, p);
    let off = 0; D.onValue(r('.info/serverTimeOffset'), s => { off = s.val() || 0; });
    return {
      kind: 'firebase', now: () => Date.now() + off,
      get: async p => (await D.get(r(p))).val(),
      set: (p, v) => D.set(r(p), v), update: (p, o) => D.update(r(p), o), remove: p => D.remove(r(p)),
      on: (p, cb) => D.onValue(r(p), s => cb(s.val())),
      presence(p) {
        const un = D.onValue(r('.info/connected'), s => {
          if (s.val() !== true) return;
          D.onDisconnect(r(p)).update({ online: false, offAt: D.serverTimestamp() }).then(() => D.update(r(p), { online: true, offAt: null })).catch(() => { });
        });
        return () => { un(); D.onDisconnect(r(p)).cancel().catch(() => { }); };
      },
      onConn: cb => D.onValue(r('.info/connected'), s => cb(!!s.val())),
    };
  }
  function localNet() {
    const K = 'cq-localdb';
    const read = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
    const parts = p => p.split('/').filter(Boolean);
    const getAt = (o, p) => { let a = o; for (const k of parts(p)) { if (a == null || typeof a !== 'object') return null; a = a[k]; } return a === undefined ? null : a; };
    const prune = o => { if (o && typeof o === 'object' && !Array.isArray(o)) { for (const k of Object.keys(o)) { const v = prune(o[k]); if (v == null) delete o[k]; else o[k] = v; } return Object.keys(o).length ? o : null; } return o; };
    const setAt = (o, p, v) => { const ks = parts(p); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') a[ks[i]] = {}; a = a[ks[i]]; } const l = ks[ks.length - 1]; if (v == null) delete a[l]; else a[l] = clone(v); };
    const L = new Set();
    const fire = () => { const o = read(); for (const l of L) { const v = getAt(o, l.p), s = JSON.stringify(v ?? null); if (s !== l.last) { l.last = s; try { l.cb(clone(v)); } catch (e) { console.error(e); } } } };
    const write = fn => { const o = read(); fn(o); localStorage.setItem(K, JSON.stringify(prune(o) || {})); fire(); };
    addEventListener('storage', e => { if (e.key === K) fire(); });
    return {
      kind: 'local', now: () => Date.now(),
      async get(p) { return clone(getAt(read(), p)); },
      async set(p, v) { write(o => setAt(o, p, v)); },
      async update(p, obj) { write(o => { for (const [k, v] of Object.entries(obj)) setAt(o, p + '/' + k, v); }); },
      async remove(p) { write(o => setAt(o, p, null)); },
      on(p, cb) { const l = { p, cb, last: undefined }; L.add(l); setTimeout(() => { const v = getAt(read(), p); l.last = JSON.stringify(v ?? null); cb(clone(v)); }, 0); return () => L.delete(l); },
      presence(p) {
        const off = () => write(o => { if (getAt(o, p)) { setAt(o, p + '/online', false); setAt(o, p + '/offAt', Date.now()); } });
        addEventListener('pagehide', off);
        write(o => { if (getAt(o, p)) { setAt(o, p + '/online', true); setAt(o, p + '/offAt', null); } });
        return () => removeEventListener('pagehide', off);
      },
      onConn: cb => cb(true),
    };
  }
  let netP = null;
  function getNet() {
    if (!netP) netP = (LOCAL ? Promise.resolve(localNet()) : Promise.race([fbNet(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000))]))
      .then(n => { n.onConn(v => { const c = $('#conn'); if (c) c.classList.toggle('show', !v); }); return n; })
      .catch(e => { netP = null; throw e; });
    return netP;
  }

  /* =========================================================
     색 계산
     OKLab(명도·채도 단계 만들기, 색약 시뮬레이션) + CIELAB ΔE2000(포롱포롱 메이커 '다른 색 하나'와 같은 방식)
     ========================================================= */
  const toLin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const fromLin = c => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, v)) * 255); };
  const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgb2hex = v => '#' + v.map(x => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
  function lin2ok([r, g, b]) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function ok2lin([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  const okl2lin = (L, C, h) => { const r = h * Math.PI / 180; return ok2lin([L, C * Math.cos(r), C * Math.sin(r)]); };
  const inG = v => v.every(x => x >= -0.0002 && x <= 1.0002);
  function maxC(L, h) { let lo = 0, hi = 0.4; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (inG(okl2lin(L, m, h))) lo = m; else hi = m; } return lo; }
  function okl(L, C, h) { h = ((h % 360) + 360) % 360; const c = Math.max(0, Math.min(C, maxC(L, h))); return '#' + okl2lin(L, c, h).map(v => fromLin(v).toString(16).padStart(2, '0')).join(''); }
  const PROT = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
  const DEUT = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]];
  const mul = (M, v) => M.map(r => Math.min(1, Math.max(0, r[0] * v[0] + r[1] * v[1] + r[2] * v[2])));
  function okOf(hex, mode) { let v = hex2rgb(hex).map(toLin); if (mode === 'p') v = mul(PROT, v); else if (mode === 'd') v = mul(DEUT, v); return lin2ok(v); }
  function dOk(a, b, mode) { const A = okOf(a, mode), B = okOf(b, mode); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); }
  /* 빨강·초록을 구분하기 어려운 눈에서도 frac 이상 차이가 남는지 */
  const cvdOK = (a, b, min) => dOk(a, b, 'p') >= min && dOk(a, b, 'd') >= min;

  /* CIELAB (포롱포롱 메이커 A.color와 같은 식) */
  function lab2rgb(L, a, b) {
    let y = (L + 16) / 116, x = a / 500 + y, z = y - b / 200;
    const f = t => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787;
    x = 0.95047 * f(x); y = 1.0 * f(y); z = 1.08883 * f(z);
    const r = x * 3.2406 + y * -1.5372 + z * -0.4986, g = x * -0.9689 + y * 1.8758 + z * 0.0415, bl = x * 0.0557 + y * -0.2040 + z * 1.0570;
    const gam = v => v > 0.0031308 ? 1.055 * Math.pow(v, 1 / 2.4) - 0.055 : 12.92 * v;
    return [gam(r), gam(g), gam(bl)].map(v => v * 255);
  }
  function rgb2lab(R, G, B) {
    const r = toLin(R), g = toLin(G), b = toLin(B);
    let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = (r * 0.2126 + g * 0.7152 + b * 0.0722), z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  const labIn = rgb => rgb.every(v => v >= -0.5 && v <= 255.5);
  const lchRGB = (L, c, h) => lab2rgb(L, c * Math.cos(h * Math.PI / 180), c * Math.sin(h * Math.PI / 180));
  function de2000(l1, l2) {
    const [L1, a1, b1] = l1, [L2, a2, b2] = l2, rad = Math.PI / 180;
    const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2, G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
    const a1p = (1 + G) * a1, a2p = (1 + G) * a2, C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
    const hp = (a, b) => { if (a === 0 && b === 0) return 0; const h = Math.atan2(b, a) / rad; return h < 0 ? h + 360 : h; };
    const h1p = hp(a1p, b1), h2p = hp(a2p, b2), dLp = L2 - L1, dCp = C2p - C1p;
    let dhp = 0; if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
    const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp * rad / 2), Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
    let hbp = h1p + h2p; if (C1p * C2p !== 0) { if (Math.abs(h1p - h2p) > 180) hbp = (h1p + h2p < 360) ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2; else hbp = (h1p + h2p) / 2; }
    const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad) + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.20 * Math.cos((4 * hbp - 63) * rad);
    const dTh = 30 * Math.exp(-(((hbp - 275) / 25) ** 2)), RC = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
    const SL = 1 + 0.015 * (Lbp - 50) ** 2 / Math.sqrt(20 + (Lbp - 50) ** 2), SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T, RT = -Math.sin(2 * dTh * rad) * RC;
    return Math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH));
  }
  const deHex = (a, b) => de2000(rgb2lab(...hex2rgb(a)), rgb2lab(...hex2rgb(b)));

  /* =========================================================
     문제 만들기 — 모든 문제는 빨강·초록 구분이 어려운 친구도 풀 수 있게
     (색약 시뮬레이션에서도 차이가 남는 색만 씀)
     ========================================================= */
  /* 명도 순서: 같은 색상, 밝기만 단계별로 */
  function genLight(lv) {
    const step = [0.12, 0.085, 0.062][lv];
    for (let t = 0; t < 600; t++) {
      const h = rnd(0, 360), yel = h > 75 && h < 125, lo = yel ? 0.5 : 0.3, hi = 0.93;
      if (lo + 4 * step > hi) continue;
      const L0 = rnd(lo, hi - 4 * step), f = rnd(0.45, 0.85);
      const sorted = [0, 1, 2, 3, 4].map(i => okl(L0 + i * step, maxC(L0 + i * step, h) * f, h));   // 어두운 → 밝은
      let ok = true;
      for (let i = 0; i < 4 && ok; i++) ok = dOk(sorted[i], sorted[i + 1]) >= step * 0.8 && cvdOK(sorted[i], sorted[i + 1], step * 0.6);
      if (!ok) continue;
      return orderQ('light', sorted, Math.random() < 0.5 ? 'desc' : 'asc');
    }
    return orderQ('light', ['#1d3557', '#2f5a8a', '#4d82bf', '#86aee0', '#c9dcf5'], 'desc');
  }
  /* 채도 순서: 같은 색상·같은 밝기, 선명함만 단계별로 */
  function genChroma(lv) {
    const fr = [[1, 0.74, 0.5, 0.28, 0.05], [1, 0.8, 0.6, 0.4, 0.2], [0.96, 0.8, 0.65, 0.5, 0.36]][lv];
    for (let t = 0; t < 800; t++) {
      const h = rnd(0, 360), yel = h > 75 && h < 125, L = yel ? rnd(0.82, 0.88) : rnd(0.55, 0.72), mc = maxC(L, h);
      if (mc < 0.13) continue;
      const sorted = fr.map(f => okl(L, mc * f, h)).reverse();   // 탁한 → 선명한
      let ok = true;
      for (let i = 0; i < 4 && ok; i++) ok = dOk(sorted[i], sorted[i + 1]) >= 0.03 && cvdOK(sorted[i], sorted[i + 1], 0.018);
      if (!ok) continue;
      return orderQ('chroma', sorted, Math.random() < 0.5 ? 'vivid' : 'dull');
    }
    return orderQ('chroma', ['#8d7f86', '#a1708a', '#b5608f', '#c94f94', '#de3c99'], 'vivid');
  }
  /* sorted: 낮은 값 → 높은 값(어두운→밝은 / 탁한→선명한). 보기 순서를 섞고, 정답은 눌러야 할 칸 번호 차례 */
  function orderQ(t, sorted, dir) {
    const shown = shuffle([0, 1, 2, 3, 4]);
    const cols = shown.map(k => sorted[k]);
    let seq = [0, 1, 2, 3, 4];
    if (dir === 'desc' || dir === 'vivid') seq = seq.reverse();   // 밝은→어두운, 선명한→탁한
    return { t, dir, cols, ans: seq.map(k => shown.indexOf(k)) };
  }
  /* 같은 색 찾기: 8칸 중 똑같은 두 칸 */
  function genSame(lv) {
    const minDE = [14, 10, 8, 6.5][lv], spread = [[26, 26, 70], [18, 20, 40], [14, 16, 26], [11, 13, 18]][lv];
    for (let t = 0; t < 200; t++) {
      const L0 = rnd(42, 78), C0 = rnd(18, 50), h0 = rnd(0, 360), list = [];
      for (let g = 0; g < 3000 && list.length < 7; g++) {
        const rgb = lchRGB(L0 + rnd(-spread[0], spread[0]), Math.max(4, C0 + rnd(-spread[1], spread[1])), h0 + rnd(-spread[2], spread[2]));
        if (!labIn(rgb)) continue;
        const hx = rgb2hex(rgb);
        if (list.every(o => deHex(o, hx) >= minDE && cvdOK(o, hx, 0.03))) list.push(hx);
      }
      if (list.length < 7) continue;
      const cols = shuffle([list[0], list[0], ...list.slice(1)]);
      const pair = cols.map((c, i) => c === list[0] ? i : -1).filter(i => i >= 0);
      return { t: 'same', cols, ans: pair };
    }
    return { t: 'same', cols: ['#c46a5a', '#5a8ac4', '#c46a5a', '#6ac48a', '#c4b25a', '#8a5ac4', '#5ac4c0', '#c45aa6'], ans: [0, 2] };
  }
  /* 하나만 다른 색 (포롱포롱 메이커 A.oddPair와 같은 방식 + 색약 시뮬레이션 확인) */
  function genOdd(n, de) {
    for (let g = 0; g < 400; g++) {
      const L = 48 + Math.random() * 28, c = 22 + Math.random() * 30, h = Math.random() * 360;
      const base = lchRGB(L, c, h); if (!labIn(base)) continue;
      const kind = Math.random() < 0.55 ? 'L' : 'C', sign = Math.random() < 0.5 ? -1 : 1;
      const make = d => kind === 'L' ? lchRGB(L + sign * d, c, h) : lchRGB(L, Math.max(0, c + sign * d), h);
      let lo = 0, hi = 45, best = null;
      for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2, rgb = make(mid), d2 = de2000(rgb2lab(...base), rgb2lab(...rgb)); if (d2 < de) lo = mid; else { hi = mid; best = rgb; } }
      if (!best || !labIn(best)) continue;
      const bh = rgb2hex(base), oh = rgb2hex(best);
      if (Math.abs(deHex(bh, oh) - de) > 1) continue;
      if (!cvdOK(bh, oh, dOk(bh, oh) * 0.5)) continue;
      return { t: 'odd', n, de, base: bh, odd: oh, at: Math.floor(Math.random() * n * n) };
    }
    return { t: 'odd', n, de, base: '#b47a5a', odd: '#c48a6a', at: 0 };
  }
  const SETS = {
    1: { name: '명도·채도·같은 색', short: '세트 1', build: () => [genLight(0), genChroma(0), genSame(0), genLight(1), genChroma(1), genSame(1), genLight(2), genChroma(2), genSame(2), genSame(3)] },
    2: { name: '하나만 다른 색', short: '세트 2', build: () => [[3, 16], [3, 13], [4, 12], [4, 10], [4, 9], [5, 8], [5, 7], [5, 6.5], [6, 6], [6, 5.5], [6, 5], [6, 4.5]].map(([n, d]) => genOdd(n, d)) },
  };
  function qText(q) {
    if (!q) return { title: '', prompt: '' };
    if (q.t === 'light') return { title: '명도 순서', prompt: q.dir === 'desc' ? '밝은 색부터 어두운 색 순서로 눌러요' : '어두운 색부터 밝은 색 순서로 눌러요' };
    if (q.t === 'chroma') return { title: '채도 순서', prompt: q.dir === 'vivid' ? '선명한 색부터 탁한 색 순서로 눌러요' : '탁한 색부터 선명한 색 순서로 눌러요' };
    if (q.t === 'same') return { title: '같은 색 찾기', prompt: '똑같은 색 두 칸을 찾아 눌러요' };
    return { title: '하나만 다른 색', prompt: '하나만 살짝 다른 색을 찾아 눌러요' };
  }
  function isCorrect(q, a) {
    if (!q || a == null) return false;
    if (q.t === 'light' || q.t === 'chroma') return Array.isArray(a) && a.length === 5 && a.every((v, i) => v === q.ans[i]);
    if (q.t === 'same') { if (!Array.isArray(a) || a.length !== 2) return false; const s = [...a].sort((x, y) => x - y); return s[0] === q.ans[0] && s[1] === q.ans[1]; }
    return a === q.at;
  }
  const points = (ok, ms) => ok ? 100 + Math.round(50 * Math.max(0, 1 - ms / SPEED_MS)) : 0;

  /* ---------- 보드(타일) 그리기: 학생·TV·교사 공용 ----------
     mode: 'answer'(누르기) | 'view'(보기만) | 'reveal'(정답 표시)
     sel: 학생이 고른 것(순서 배열 / 칸 번호 배열 / 칸 번호), counts: 칸별로 고른 학생 수(TV) */
  function boardHtml(q, mode, sel) {
    if (!q) return '';
    const btn = (i, bg, inner, cls) => mode === 'answer'
      ? `<button class="tile ${cls || ''}" data-act="tap" data-i="${i}" style="background:${bg}">${inner || ''}</button>`
      : `<div class="tile ${cls || ''}" style="background:${bg}">${inner || ''}</div>`;
    if (q.t === 'light' || q.t === 'chroma') {
      const s = Array.isArray(sel) ? sel : [];
      return `<div class="board row5">${q.cols.map((c, i) => {
        let inner = '', cls = '';
        if (mode === 'reveal') { inner = `<span class="badge ans">${q.ans.indexOf(i) + 1}</span>`; if (s.length && s.indexOf(i) !== q.ans.indexOf(i)) inner += `<span class="badge mine">${s.indexOf(i) + 1}</span>`; }
        else if (s.includes(i)) { inner = `<span class="badge">${s.indexOf(i) + 1}</span>`; cls = 'on'; }
        return btn(i, c, inner, cls);
      }).join('')}</div>`;
    }
    if (q.t === 'same') {
      const s = Array.isArray(sel) ? sel : [];
      return `<div class="board grid4">${q.cols.map((c, i) => {
        let inner = '', cls = '';
        if (mode === 'reveal') { if (q.ans.includes(i)) { cls = 'ans'; inner = '<span class="badge ans">✓</span>'; } else if (s.includes(i)) { cls = 'wrong'; inner = '<span class="badge mine">✗</span>'; } }
        else if (s.includes(i)) cls = 'on';
        return btn(i, c, inner, cls);
      }).join('')}</div>`;
    }
    const n = q.n, tiles = [];
    for (let i = 0; i < n * n; i++) {
      let inner = '', cls = '';
      if (mode === 'reveal') { if (i === q.at) { cls = 'ans'; inner = '<span class="badge ans">✓</span>'; } else if (sel === i) { cls = 'wrong'; inner = '<span class="badge mine">✗</span>'; } }
      tiles.push(btn(i, i === q.at ? q.odd : q.base, inner, cls));
    }
    return `<div class="board sq" style="grid-template-columns:repeat(${n},1fr)">${tiles.join('')}</div>`;
  }

  /* ---------- 점수판 ---------- */
  const keyOf = (set, qi) => `${set}-${qi}`;
  /* 점수에 넣을 문제: 지금 세트는 정답 공개가 끝난 문제까지, 다른 세트는 누군가 답한 문제 */
  function playedKeys(room) {
    const st = (room && room.state) || {}, ans = (room && room.answers) || {}, out = [];
    for (const set of [1, 2]) {
      const qs = room && room.quiz && room.quiz[set]; if (!qs) continue;
      for (let i = 0; i < qs.length; i++) {
        const k = keyOf(set, i);
        if (st.set === set && st.phase !== 'lobby') { if (i < st.qi || (i === st.qi && st.phase !== 'question')) out.push(k); }
        else if (ans[k]) out.push(k);
      }
    }
    return out;
  }
  function board(room) {
    const studs = (room && room.students) || {}, ans = (room && room.answers) || {}, keys = playedKeys(room);
    const rows = Object.entries(studs).filter(([, s]) => s && s.nick).map(([num, s]) => {
      let score = 0, correct = 0, streak = 0, best = 0;
      for (const k of keys) { const a = ans[k] && ans[k][num]; if (a && a.ok) { score += a.pts || 0; correct++; streak++; best = Math.max(best, streak); } else streak = 0; }
      return { num: Number(num), nick: s.nick, online: !!s.online, score, correct, streak, best };
    });
    rows.sort((a, b) => b.score - a.score || b.correct - a.correct || a.num - b.num);
    let rank = 0, prev = null; rows.forEach((r, i) => { if (prev === null || r.score !== prev) { rank = i + 1; prev = r.score; } r.rank = rank; });
    return { rows, keys };
  }
  const curQ = room => { const st = room && room.state; return st && room.quiz && room.quiz[st.set] ? room.quiz[st.set][st.qi] : null; };

  /* ---------- 자동 닉네임 ---------- */
  const NICK_A = ['민트', '라벤더', '코랄', '레몬', '하늘빛', '체리', '올리브', '살구', '청록', '자두', '바닐라', '코코아', '진달래', '단풍', '쪽빛', '노을', '복숭아', '포도', '먹물', '눈꽃', '보리', '귤빛', '솜사탕', '숲속'];
  const NICK_B = ['고래', '수달', '펭귄', '여우', '너구리', '판다', '다람쥐', '부엉이', '해달', '고양이', '강아지', '토끼', '거북', '햄스터', '돌고래', '코알라', '사자', '기린', '호랑이', '오리', '두더지', '알파카', '고슴도치', '해마'];
  function makeNick(taken) {
    const set = new Set(taken || []);
    for (let i = 0; i < 300; i++) { const n = pick(NICK_A) + ' ' + pick(NICK_B); if (!set.has(n)) return n; }
    return pick(NICK_A) + ' ' + pick(NICK_B) + Math.floor(Math.random() * 90 + 10);
  }
  /* Firebase는 숫자 키(1,2,3…)를 배열로 돌려줄 때가 있어서 객체로 맞춤 */
  const obj = o => { const out = {}; if (o) for (const [k, v] of Object.entries(o)) if (v != null) out[k] = v; return out; };
  function norm(room) {
    room = room || {};
    room.students = obj(room.students);
    const a = obj(room.answers); for (const k of Object.keys(a)) a[k] = obj(a[k]); room.answers = a;
    room.quiz = obj(room.quiz);
    return room;
  }
  function devId() { let d = ls.get('cq-dev' + NS); if (!d) { d = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); ls.set('cq-dev' + NS, d); } return d; }
  function studentUrl() { const u = new URL('./', location.href); if (ROOM !== 'main') u.searchParams.set('room', ROOM); return u.href; }

  return { norm, QS, LOCAL, NS, ROOM, BASE, $, esc, ls, toast, ask, getNet, SETS, qText, isCorrect, points, boardHtml, board, curQ, keyOf, makeNick, devId, studentUrl, shuffle, genLight, genChroma, genSame, genOdd, dOk, deHex, cvdOK };
})();
