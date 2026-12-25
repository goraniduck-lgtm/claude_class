export const $ = (q, r = document) => r.querySelector(q);
export const app = $('#app');
let tt; export const toast = (m, ms = 2600) => { const e = $('#toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), ms); };
export const full = () => { const d = document, no = () => toast('이 기기에서는 전체 화면을 쓸 수 없어요'); if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(no); else no(); };
export const ask = (title, msg, ok = '확인', cancel = '취소') => new Promise(res => { const m = $('#modal'); m.innerHTML = `<div class="box"><h2>${title}</h2><div class="msg">${msg}</div><div class="row">${cancel ? `<button class="btn w" data-m="0">${cancel}</button>` : ''}<button class="btn" data-m="1">${ok}</button></div></div>`; m.classList.add('show'); m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; m.classList.remove('show'); res(b.dataset.m === '1'); }; });
export const SAFE = '진짜 지뢰나 수상한 쇠붙이를 보면 <b>절대 만지지 말고</b> 그 자리에서 물러나 어른과 112에 바로 알려요.';
