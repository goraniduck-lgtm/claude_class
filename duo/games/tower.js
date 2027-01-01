import * as E from './tower-engine.js?2';
import { CAST } from '../art.js?2';
import * as K from './kit.js?2';
const P = 58, UP = 9;
export default {
  id: 'tower', name: '돌탑 오르기', tag: '쌓고 오르기', lead: '한 칸 가고, 한 층 쌓고. 3층 꼭대기에 먼저 오르세요.',
  rules: `<li><b>자리 잡기</b> 한 사람씩 일꾼 둘을 빈칸에 놓아요.</li><li><b>내 차례엔 두 가지</b> 일꾼 하나를 대각선까지 여덟 방향 중 한 칸 옮기고, 그 일꾼 옆 칸에 돌을 한 층 쌓아요.</li><li><b>오르내리기</b> 위로는 한 층씩만 올라갈 수 있어요. 내려갈 때는 몇 층이든 괜찮아요.</li>
  <li><b>지붕</b> 3층 위에 또 쌓으면 지붕이 되어 아무도 못 올라가요. 상대를 막을 때 쓰세요.</li><li><b>이기기</b> 3층에 먼저 올라서면 이겨요. 내 차례에 움직일 수 있는 일꾼이 없으면 져요.</li>`,
  init: E.init, play: E.play,
  stock: (s, seat) => `<span class="stock">일꾼 위치 ${s.w.slice(seat * 2, seat * 2 + 2).map(w => (w ? (s.h[w[0] * 5 + w[1]] ? `${s.h[w[0] * 5 + w[1]]}층` : '바닥') : '대기')).join(', ')}</span>`,
  done: s => (s.end.why === 'top' ? '3층 꼭대기에 올라섰어요.' : '상대 일꾼이 꼼짝도 못 하게 됐어요.'),
  mount(el, pad, ctx) {
    const svg = K.board(el, 'tow', 284, 284, '돌탑 오르기 판', 32), q = k => svg.querySelector(k); let s = null, sel = null, to = null;
    const H = ([r, c]) => s.h[r * 5 + c], top = p => [p[1] * P + 26, p[0] * P + 26 - Math.min(H(p), 3) * UP];
    pad.innerHTML = '<p class="say" aria-live="polite"></p><button class="btn line back" data-k="back">다시 고르기</button>';
    const on = () => !s.end && s.turn === ctx.seat;
    function draw() {
      const A = on(), W = s.w.map((w, i) => (i === sel && to ? to : w)), last = s.last && s.last.build; let b = '', h = '';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
        const x = c * P, y = r * P, n = s.h[r * 5 + c], fresh = last && last[0] === r && last[1] === c; b += `<rect class="cell" x="${x}" y="${y}" width="52" height="52" rx="5"/>`;
        for (let i = 1; i <= Math.min(n, 3); i++) { const d = (i - 1) * 4 + 2, w = 52 - d * 2, t = y + d - i * UP; b += `<rect class="wallf" x="${x + d}" y="${t + 8}" width="${w}" height="${w + UP - 8}" rx="4"/><rect class="lv${i}" x="${x + d}" y="${t}" width="${w}" height="${w}" rx="4"/>`; }
        if (n === 4) b += `<path class="roof" d="M${x + 6} ${y + 2}q20-2 20-22q0 20 20 22l-4 8h-32z"/>`; else if (n) b += `<text class="num2" x="${x + 15}" y="${y + 22 - n * UP + (n - 1) * 3}">${n}</text>`;
        if (fresh) b += `<rect class="fresh" x="${x - 1}" y="${y - Math.min(n, 3) * UP - 1}" width="54" height="${54 + Math.min(n, 3) * UP}" rx="6"/>`;
        const i = W.findIndex(w => w && w[0] === r && w[1] === c); if (i >= 0) { const [px, py] = top([r, c]); b += `<g transform="translate(${px + 4} ${py + 3}) scale(.84)"><title>${CAST[E.owner(i)].name}</title>${CAST[E.owner(i)].art}</g>`; }
      }
      q('.base').innerHTML = b;
      if (A) { if (E.placing(s)) E.free(s).forEach(p => { h += K.spot(`f${p}`, ...top(p), 24, '여기에 일꾼 놓기'); });
        else if (to) E.builds(s, sel, to).forEach(p => { h += K.spot(`b${p}`, ...top(p), 22, `${H(p) === 3 ? '지붕 얹기' : `${H(p) + 1}층 쌓기`}`).replace(/<circle.*\/>/, m => `<text class="plus" x="${top(p)[0]}" y="${top(p)[1] + 6}">${H(p) === 3 ? '지붕' : `${H(p) + 1}층`}</text>`); });
        else { [0, 1].forEach(k => { const i = ctx.seat * 2 + k; if (E.moves(s, i).length) h += K.spot('w' + i, ...top(s.w[i]), 23, '내 일꾼', false).replace('"hint"', `"hint pick ${sel === i ? 'sel' : ''}"`); }); if (sel !== null) E.moves(s, sel).forEach(p => { h += K.spot(`m${p}`, ...top(p), 22, `${H(p) ? H(p) + '층' : '바닥'}으로 가기`); }); } }
      q('.over').innerHTML = h; pad.querySelector('.back').style.visibility = A && sel !== null ? '' : 'hidden';
      pad.querySelector('.say').textContent = s.end ? '' : !A ? '상대가 생각하고 있어요.' : E.placing(s) ? '일꾼을 놓을 칸을 누르세요.' : to ? '돌을 쌓을 칸을 누르세요.' : sel === null ? '움직일 일꾼을 고르세요.' : '갈 칸을 누르세요. 위로는 한 층만 올라가요.';
    }
    const tap = k => { if (!s || !on()) return; const v = k.slice(1).split(',').map(Number);
      if (k === 'back') sel = to = null; else if (k[0] === 'f') return ctx.send({ place: v }); else if (k[0] === 'b') return ctx.send({ w: sel, to, build: v });
      else if (k[0] === 'm') { if (H(v) === 3) return ctx.send({ w: sel, to: v }); to = v; } else sel = sel === v[0] ? null : v[0]; draw(); };
    K.taps(svg, tap); K.taps(pad, tap);
    return { update(ns) { if (!s || ns.n !== s.n || ns.end) sel = to = null; s = ns; draw(); } };
  },
};
