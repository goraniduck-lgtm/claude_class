/* 담벼락 화면. ctx = { seat, send(move) } */
import * as E from './wall-engine.js?2';
import { CAST, wallArt } from '../art.js?2';
const P = 50, NS = 'http://www.w3.org/2000/svg';

export default {
  id: 'wall', name: '담벼락', tag: '길 막기', lead: '한 칸 달릴까, 담을 쌓아 막을까. 건너편 끝줄에 먼저 닿으면 이겨요.',
  rules: `<li><b>내 차례엔 하나만</b> 한 칸 가거나, 담을 한 장 쌓아요. 말은 앞뒤와 양옆으로 가고 대각선으로는 못 가요.</li>
  <li><b>담은 10장씩</b> 두 칸 길이이고, 한 번 쌓으면 치울 수 없어요. 서로 겹치거나 엇갈리게는 못 쌓아요.</li>
  <li><b>길은 남겨 두기</b> 상대든 나든 끝줄까지 가는 길을 완전히 막을 수는 없어요. 막히는 자리는 앱이 알려 줘요.</li>
  <li><b>뛰어넘기</b> 바로 앞에 상대가 있으면 뛰어넘어요. 그 뒤가 담이나 판 끝이면 옆으로 비켜 가요.</li>
  <li><b>이기기</b> 상대가 출발한 끝줄에 먼저 닿으면 이겨요.</li>`,
  init: E.init, play: E.play,
  done: s => `${CAST[s.end.win].name}가 먼저 건너왔어요.`,
  stock: (s, seat) => `<span class="stock" aria-label="남은 담 ${s.left[seat]}장">${Array.from({ length: E.WALLS }, (_, i) => `<i class="${i < s.left[seat] ? 'on' : ''}"></i>`).join('')}<b>${s.left[seat]}</b></span>`,

  mount(el, pad, ctx) {
    const flip = ctx.seat === 1, V = i => (flip ? 8 - i : i), VW = i => (flip ? 7 - i : i);
    let s = null, mode = 'go', pick = null, dir = 'h', drag = false;
    const xy = (r, c) => [V(c) * P + 20, V(r) * P + 20];
    const wallAt = w => { const r = VW(+w[1]), c = VW(+w[2]); return w[0] === 'h' ? `translate(${c * P} ${r * P + 40})` : `translate(${c * P + 50} ${r * P}) rotate(90)`; };
    let cells = ''; for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) { const [x, y] = xy(r, c); cells += `<rect class="cell ${V(r) === 0 ? 'goal' : V(r) === 8 ? 'home' : ''}" x="${x - 20}" y="${y - 20}" width="40" height="40" rx="5"/>`; }
    el.innerHTML = `<svg class="board seat${ctx.seat}" viewBox="-12 -12 464 464" role="group" aria-label="담벼락 판"><rect class="yard" x="-12" y="-12" width="464" height="464" rx="14"/>${cells}<g class="trail"></g><g class="hints"></g><g class="walls"></g><g class="pcs">${[0, 1].map(i => `<g class="pc p${i}"><title>${CAST[i].name}</title>${CAST[i].art}</g>`).join('')}</g><g class="ghost"></g></svg>`;
    const svg = el.firstChild, q = k => svg.querySelector(k);
    pad.innerHTML = `<div class="modes" role="group" aria-label="할 일"><button data-m="go">한 칸 가기</button><button data-m="wall">담 쌓기</button></div><p class="say" aria-live="polite"></p><div class="lay"><button class="btn line" data-m="turn">돌리기</button><button class="btn" data-m="put">여기에 쌓기</button></div>`;
    const mine = () => s && !s.end && s.turn === ctx.seat;
    const problem = () => (pick ? E.wallProblem(s, pick) : null);

    function controls() {
      const on = mine(), no = problem();
      if (on && mode === 'wall' && !s.left[ctx.seat]) mode = 'go';
      for (const b of pad.querySelectorAll('.modes button')) { b.setAttribute('aria-pressed', String(b.dataset.m === mode)); b.disabled = !on || (b.dataset.m === 'wall' && !s.left[ctx.seat]); }
      const w = on && mode === 'wall'; pad.querySelector('.lay').classList.toggle('off', !w);
      pad.querySelector('[data-m=turn]').disabled = !w || !pick; pad.querySelector('[data-m=put]').disabled = !w || !pick || !!no;
      const say = pad.querySelector('.say'); say.classList.toggle('no', !!(w && no));
      say.textContent = !s || s.end ? '' : !on ? '상대가 생각하고 있어요.' : mode === 'go' ? s.n < 2 ? '빛나는 칸을 누르면 움직여요. 맨 윗줄이 도착이에요.' : '빛나는 칸을 누르면 바로 움직여요.' : no || (pick ? '끌어서 옮기거나, 다시 눌러 돌릴 수 있어요.' : '판에서 담을 놓을 자리를 누르세요.');
      q('.hints').innerHTML = on && mode === 'go' ? E.moves(s).map(([r, c]) => { const [x, y] = xy(r, c); return `<g class="hint" role="button" tabindex="0" aria-label="${V(r) + 1}째 줄 ${V(c) + 1}째 칸으로 가기" data-r="${r}" data-c="${c}"><rect x="${x - 25}" y="${y - 25}" width="50" height="50" fill="transparent"/><rect class="lit" x="${x - 20}" y="${y - 20}" width="40" height="40" rx="5"/><circle cx="${x}" cy="${y}" r="7"/></g>`; }).join('') : '';
      q('.ghost').innerHTML = w && pick ? `<g class="w${ctx.seat} ${no ? 'bad' : 'ok'}" transform="${wallAt(pick)}"><rect class="halo" x="-5" y="-6" width="100" height="20" rx="8"/>${wallArt}</g>` : '';
      svg.classList.toggle('laying', !!w);
    }
    function update(ns) {
      const fresh = !s || ns.n < s.n; if (!s || ns.n !== s.n || ns.end) { pick = null; mode = 'go'; }
      s = ns;
      [0, 1].forEach(i => { const [x, y] = xy(...s.p[i]), g = q(`.p${i}`); g.style.transform = `translate(${x}px,${y}px)`; g.classList.toggle('now', !s.end && s.turn === i); });
      const W = q('.walls'); if (fresh) W.innerHTML = '';
      for (const w of s.walls.slice(W.childElementCount)) { const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', wallAt(w)); g.setAttribute('class', `w${w[3]}`); g.innerHTML = `<g class="${fresh ? '' : 'rise'}">${wallArt}</g>`; W.append(g); }
      const l = s.last; [...W.children].forEach((g, i) => g.classList.toggle('new', !!(l && l.wall && i === s.walls.length - 1)));
      q('.trail').innerHTML = l && l.from ? (([x, y]) => `<circle class="t${l.seat}" cx="${x}" cy="${y}" r="9"/>`)(xy(...l.from)) : '';
      controls();
    }
    // 손가락 자리에서 가장 가까운 네 칸 사이 점
    const spot = e => { const m = svg.getScreenCTM().inverse(), x = e.clientX * m.a + m.e, y = e.clientY * m.d + m.f, k = v => Math.max(0, Math.min(7, Math.round((v - 45) / P))); return `${VW(k(y))}${VW(k(x))}`; };
    let moved = false, was = null;
    svg.addEventListener('pointerdown', e => { if (!mine() || mode !== 'wall') return; e.preventDefault(); drag = true; moved = false; was = pick; try { svg.setPointerCapture(e.pointerId); } catch (x) {} const k = spot(e); if (!pick || pick.slice(1) !== k) { pick = dir + k; moved = true; controls(); } });
    svg.addEventListener('pointermove', e => { if (!drag || !mine()) return; const k = spot(e); if (pick && pick.slice(1) !== k) { pick = dir + k; moved = true; controls(); } });
    const up = () => { if (drag && !moved && was && mine()) turn(); drag = false; };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', () => { drag = false; });
    const turn = () => { dir = dir === 'h' ? 'v' : 'h'; if (pick) pick = dir + pick.slice(1); controls(); };
    const go = e => { const h = e.target.closest('.hint'); if (h && mine()) ctx.send({ to: [+h.dataset.r, +h.dataset.c] }); };
    svg.addEventListener('click', go); svg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
    pad.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b || b.disabled) return; const m = b.dataset.m; if (m === 'turn') turn(); else if (m === 'put') ctx.send({ wall: pick }); else { mode = m; pick = null; controls(); } });
    return { update };
  },
};
