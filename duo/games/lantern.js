import * as E from './lantern-engine.js?2';
import { lantern } from '../art.js?2';
import * as K from './kit.js?2';
const P = 60, name = p => E.TRAITS.map((t, i) => t[(p >> i) & 1].replace(' 등', '')).join(', ') + ' 등';
const pic = p => `<svg viewBox="-24 -26 48 52" aria-hidden="true">${lantern(p)}</svg>`;
export default {
  id: 'lantern', name: '네 등 잇기', tag: '찾아내기', lead: '내가 놓을 등을 상대가 골라 줘요. 닮은 등 네 개를 이으면 승리!',
  rules: `<li><b>등 16개</b> 모두 달라요. 색(붉은색·푸른색), 모양(둥근·네모), 크기(큰·작은), 꽃무늬(있음·없음)가 달라요.</li><li><b>상대가 골라 줘요</b> 상대가 건네준 등을 빈칸에 걸고, 이번에는 내가 상대에게 줄 등을 골라요.</li>
  <li><b>이기기</b> 가로, 세로, 대각선 한 줄의 등 4개가 한 가지라도 같으면, 그 줄을 완성한 사람이 이겨요. 누가 먼저 걸었는지는 상관없어요.</li><li><b>비기기</b> 등을 다 걸 때까지 줄이 없으면 비겨요.</li>`,
  init: E.init, play: E.play, stock: () => '',
  done: s => (s.end.why === 'draw' ? '등 16개를 다 걸었는데 이어진 줄이 없어요.' : `${s.end.what} 네 개가 한 줄로 이어졌어요.`),
  mount(el, pad, ctx) {
    const svg = K.board(el, 'lan', 230, 230, '네 등 잇기 판'), q = k => svg.querySelector(k), xy = i => [(i % 4) * P + 25, Math.floor(i / 4) * P + 25]; let s = null, pick = null;
    pad.innerHTML = '<p class="say" aria-live="polite"></p><div class="given"></div><div class="pool"></div><button class="btn give" data-k="give">이 등 건네기</button>';
    const on = () => !s.end && s.turn === ctx.seat;
    function draw() {
      const A = on(), giving = s.hand < 0, line = s.end && s.end.line;
      q('.base').innerHTML = s.b.map((p, i) => { const [x, y] = xy(i); return `<rect class="cell ${line && line.includes(i) ? 'win' : ''}" x="${x - 25}" y="${y - 25}" width="50" height="50" rx="6"/>${p < 0 ? '' : `<g transform="translate(${x} ${y})" class="${s.last && s.last.put === i ? 'newl' : ''}"><title>${name(p)}</title>${lantern(p)}</g>`}`; }).join('');
      q('.over').innerHTML = A && !giving ? s.b.map((p, i) => (p < 0 ? K.spot('b' + i, ...xy(i), 25, `${Math.floor(i / 4) + 1}째 줄 ${i % 4 + 1}째 칸에 걸기`) : '')).join('') : '';
      pad.querySelector('.say').textContent = s.end ? '' : A ? (giving ? '상대가 걸 등을 골라 주세요.' : '건네받은 등이에요. 빛나는 칸에 걸어요.') : giving ? '상대가 내게 줄 등을 고르고 있어요.' : '상대가 이 등을 어디에 걸지 생각해요.';
      pad.querySelector('.given').innerHTML = giving || s.end ? '' : `${pic(s.hand)}<b>${name(s.hand)}</b>`;
      pad.querySelector('.pool').innerHTML = s.end ? '' : E.pool(s).map(p => `<button data-k="p${p}" aria-label="${name(p)}" aria-pressed="${pick === p}" ${A && giving ? '' : 'disabled'}>${pic(p)}</button>`).join('');
      const g = pad.querySelector('.give'); g.hidden = !(A && giving); g.disabled = pick === null;
    }
    const tap = k => { if (!s || !on()) return; if (k === 'give') return pick !== null && ctx.send({ give: pick }); if (k[0] === 'b') return ctx.send({ put: +k.slice(1) }); pick = +k.slice(1); draw(); };
    K.taps(svg, tap); K.taps(pad, tap);
    return { update(ns) { if (!s || ns.n !== s.n) pick = null; s = ns; draw(); } };
  },
};
