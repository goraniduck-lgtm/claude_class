/* 판을 그리는 공통 도구. 누를 수 있는 자리는 data-k를 갖는다 */
export const NS = 'http://www.w3.org/2000/svg';
export function board(el, cls, w, h, label, top = 12) {
  el.innerHTML = `<svg class="board ${cls}" viewBox="-12 ${-top} ${w + 24} ${h + top + 12}" role="group" aria-label="${label}"><rect class="yard" x="-12" y="${-top}" width="${w + 24}" height="${h + top + 12}" rx="14"/><g class="base"></g><g class="trail"></g><g class="hints"></g><g class="pcs"></g><g class="over"></g></svg>`;
  return el.firstChild;
}
export function taps(el, fn) {
  const go = e => { const t = e.target.closest('[data-k]'); if (t && !t.disabled) { fn(t.dataset.k); return true; } };
  el.addEventListener('click', go); el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('svg [data-k]')) { e.preventDefault(); go(e); } });
}
export const spot = (k, x, y, r, label, dot = true) => `<g class="hint" role="button" tabindex="0" aria-label="${label}" data-k="${k}"><rect class="lit${dot ? '' : ' ring'}" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" rx="6"/>${dot ? `<circle cx="${x}" cy="${y}" r="7"/>` : ''}</g>`;
/* 말은 지우지 않고 옮겨야 미끄러지듯 움직인다 */
export function piece(g, i, make) { let e = g.querySelector(`[data-i="${i}"]`); if (!e) { e = document.createElementNS(NS, 'g'); e.setAttribute('class', 'pc'); e.dataset.i = i; g.append(e); } const h = make(); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } return e; }
export const put = (e, x, y) => { e.style.transform = `translate(${x}px,${y}px)`; };
