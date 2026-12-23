/* 서버 연결 — Firebase 실시간 데이터베이스(quiz-bomool)의 dalmuriTrpg 칸만 쓴다.
   dalmuriTrpg/rooms/{4자리 코드} = {
     meta:{status:'lobby'|'playing', created, cev:{id,seq,at}, hunt:{seq,open,at}},
     players/{pid}:{name, joinedAt, online, offAt, group, role, dice, stats, pocket, looks, used},
     groups/{gid}:{name, state},
     notes/{방}/{id}:{gid, text, at},  dex/{결말}/{gid}:true
   }
   시험용: 주소 끝에 ?localnet&as=A → 이 브라우저 안에서만 도는 가짜 서버 */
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
export const ROOT = 'dalmuriTrpg/rooms';
export const QS = new URLSearchParams(location.search);
export const LOCAL = QS.has('localnet');
export const NS = QS.get('as') || '';

const clone = v => (v == null ? null : JSON.parse(JSON.stringify(v)));

async function fbNet() {
  const A = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
  const D = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`);
  const app = A.getApps().find(a => a.name === 'dalmuriTrpg') || A.initializeApp(FB_CONFIG, 'dalmuriTrpg');
  const db = D.getDatabase(app);
  const r = p => D.ref(db, p);
  let off = 0;
  D.onValue(r('.info/serverTimeOffset'), s => { off = s.val() || 0; });
  return {
    kind: 'firebase',
    now: () => Date.now() + off,
    get: async p => (await D.get(r(p))).val(),
    set: (p, v) => D.set(r(p), v),
    update: (p, o) => D.update(r(p), o),
    remove: p => D.remove(r(p)),
    push: (p, v) => D.push(r(p), v),
    on: (p, cb) => D.onValue(r(p), s => cb(s.val())),
    async tx(p, fn) { const res = await D.runTransaction(r(p), fn, { applyLocally: false }); return { committed: res.committed, value: res.snapshot.val() }; },
    presence(p) {
      const unsub = D.onValue(r('.info/connected'), s => {
        if (s.val() !== true) return;
        D.onDisconnect(r(p)).update({ online: false, offAt: D.serverTimestamp() })
          .then(() => D.update(r(p), { online: true, offAt: null })).catch(() => {});
      });
      return () => { unsub(); D.onDisconnect(r(p)).cancel().catch(() => {}); };
    },
    onConn: cb => D.onValue(r('.info/connected'), s => cb(!!s.val())),
  };
}

// 연습용 저장소도 Firebase처럼 빈 칸(undefined)이 섞인 값은 저장을 거부해요.
const emptySlot = (v, k = '') => { if (v === undefined) return k || '(전체)'; if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) { const r = emptySlot(vv, k + '/' + kk); if (r) return r; } return null; };
const strict = (p, v) => { const b = emptySlot(v); if (b) throw new Error(`저장 거부: ${p}${b} 칸이 비어 있어요(undefined)`); };

function localNet() {
  const K = 'dm-localdb';
  const read = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const parts = p => p.split('/').filter(Boolean);
  const getAt = (o, p) => { let a = o; for (const k of parts(p)) { if (a == null || typeof a !== 'object') return null; a = a[k]; } return a === undefined ? null : a; };
  const prune = o => { if (o && typeof o === 'object' && !Array.isArray(o)) { for (const k of Object.keys(o)) { const v = prune(o[k]); if (v == null) delete o[k]; else o[k] = v; } return Object.keys(o).length ? o : null; } return o; };
  const setAt = (o, p, v) => { const ks = parts(p); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') a[ks[i]] = {}; a = a[ks[i]]; } const last = ks[ks.length - 1]; if (v == null) delete a[last]; else a[last] = clone(v); };
  const L = new Set();
  const fire = () => { const o = read(); for (const l of L) { const v = getAt(o, l.p); const s = JSON.stringify(v ?? null); if (s !== l.last) { l.last = s; try { l.cb(clone(v)); } catch (e) { console.error(e); } } } };
  const write = fn => { const o = read(); fn(o); localStorage.setItem(K, JSON.stringify(prune(o) || {})); fire(); };
  addEventListener('storage', e => { if (e.key === K) fire(); });
  let n = 0;
  return {
    kind: 'local',
    now: () => Date.now(),
    async get(p) { return clone(getAt(read(), p)); },
    async set(p, v) { strict(p, v); write(o => setAt(o, p, v)); },
    async update(p, obj) { strict(p, obj); write(o => { for (const [k, v] of Object.entries(obj)) setAt(o, p + '/' + k, v); }); },
    async remove(p) { write(o => setAt(o, p, null)); },
    async push(p, v) { strict(p, v); write(o => setAt(o, p + '/k' + Date.now().toString(36) + (n++), v)); },
    on(p, cb) { const l = { p, cb, last: undefined }; L.add(l); setTimeout(() => { const v = getAt(read(), p); l.last = JSON.stringify(v ?? null); cb(clone(v)); }, 0); return () => L.delete(l); },
    async tx(p, fn) { let committed = false, value = null; write(o => { const cur = clone(getAt(o, p)); const nv = fn(cur); if (nv === undefined) { value = cur; return; } strict(p, nv); committed = true; value = nv; setAt(o, p, nv); }); return { committed, value }; },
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
export function getNet() {
  if (!netP) netP = (LOCAL ? Promise.resolve(localNet()) : Promise.race([fbNet(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000))]))
    .catch(e => { netP = null; throw e; });
  return netP;
}

export const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k + NS)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k + NS, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k + NS); } catch (e) {} },
};
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const cleanName = v => String(v || '').replace(/[<>&"'`\/\\.#$\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
