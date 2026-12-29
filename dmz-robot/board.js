import { N, hint, canHome } from './engine.js';
import { uri, itemArt } from './art.js';
/* 지도 한 장. 바뀐 칸만 손대서 느린 태블릿에서도 가볍게 돈다. */
export class Board {
  constructor(el, { tap } = {}) {
    this.el = el; el.classList.add('board'); this.sig = [];
    el.innerHTML = '<div class="cells">' + Array.from({ length: N * N }, (_, i) => `<div class="c${(i + ((i / N) | 0)) % 2 ? ' alt' : ''}" data-c="${i}"><i class="it"></i><i class="wd"></i><b class="n"></b></div>`).join('') + `</div><svg class="ov" viewBox="0 0 ${N} ${N}"></svg><div class="bot"><b></b></div>`;
    this.cells = [...el.querySelectorAll('.c')]; this.ov = el.querySelector('.ov'); this.bot = el.querySelector('.bot');
    if (tap) el.addEventListener('click', e => { const c = e.target.closest('.c'); if (c) tap(+c.dataset.c); });
  }
  draw(s, { plan = null, reveal = false, flags = {}, trail = false } = {}) {
    const on = new Set(plan ? plan.cells : []);
    for (let c = 0; c < N * N; c++) {
      const it = s.item[c], hid = it && it.k === 'mine' && !it.open, art = c === s.base ? 'base' : it && (!hid || reveal) ? itemArt(it) : '';
      const seen = !!s.seen[c], n = seen && !(it && it.blown) ? hint(s, c) : 0, w = s.weed[c], sig = `${art}|${seen}|${n}|${w}|${flags[c] && !seen ? 1 : 0}|${hid && reveal}|${n && on.has(c)}`;
      if (this.sig[c] === sig) continue; this.sig[c] = sig;
      const el = this.cells[c], [a, b, t] = el.children;
      el.classList.toggle('seen', seen); el.classList.toggle('hid', !!(hid && reveal)); el.classList.toggle('flag', !!flags[c] && !seen);
      a.style.backgroundImage = art ? uri(art) : ''; b.style.backgroundImage = w ? uri('weed') : ''; b.className = 'wd' + (art ? ' sm' : '');
      t.textContent = n || ''; t.className = 'n n' + Math.min(n, 4) + (art || w || on.has(c) ? ' sm' : '');
    }
    const p = c => [(c % N) + .5, ((c / N) | 0) + .5]; let o = '';
    if (trail) o += `<polyline class="trail" points="${s.trail.map(c => p(c).join()).join(' ')}"/>`;
    if (plan) { const pts = [s.pos, ...plan.cells].map(p); const bad = plan.warn === 'out' || plan.warn === 'boom';
      o += `<polyline class="plan${bad ? ' bad' : ''}" points="${pts.map(q => q.join()).join(' ')}"/>`;
      pts.slice(1, -1).forEach(q => { o += `<circle class="dot${bad ? ' bad' : ''}" cx="${q[0]}" cy="${q[1]}" r=".13"/>`; });
      if (pts.length > 1) { const q = pts[pts.length - 1]; o += `<rect class="stop${bad ? ' bad' : ''}" x="${q[0] - .44}" y="${q[1] - .44}" width=".88" height=".88" rx=".16"/>`; } }
    this.ov.innerHTML = o;
    this.at(s.pos, s.fin); const h = s.fin === 'boom' ? 0 : hint(s, s.pos), b = this.bot.firstChild; b.textContent = h || ''; b.className = 'n n' + Math.min(h, 4) + ' sm';
    this.el.classList.toggle('homing', canHome(s) && !s.fin);
  }
  at(c, fin) { this.bot.style.transform = `translate(${(c % N) * 100}%,${((c / N) | 0) * 100}%)`; const a = fin === 'boom' ? 'robotDead' : 'robot'; if (this.ba !== a) { this.ba = a; this.bot.style.backgroundImage = uri(a); } }
}
