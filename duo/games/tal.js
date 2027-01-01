import * as E from './tal-engine.js?2';
import { mask } from '../art.js?2';
import * as K from './kit.js?2';
const P = 50;
export default {
  id: 'tal', name: '탈춤 대결', tag: '수 읽기', lead: '내가 춘 춤사위는 곧 상대 것이 돼요. 몇 수 앞을 볼까요?',
  rules: `<li><b>움직이기</b> 내 춤사위 카드 두 장 중 하나를 골라, 카드에 찍힌 자리로 탈 하나를 옮겨요. 가는 길에 누가 있어도 상관없어요.</li><li><b>잡기</b> 상대 탈이 있는 자리로 가면 잡아요.</li><li><b>카드 돌리기</b> 쓴 카드는 가운데로 가고, 가운데 있던 카드를 받아요. 가운데 카드는 다음에 상대가 가져가요.</li>
  <li><b>이기기</b> 상대의 큰탈을 잡거나, 내 큰탈이 상대 큰탈의 첫 자리(색칠된 문)에 닿으면 이겨요.</li>`,
  init: E.init, play: E.play,
  stock: (s, seat) => `<span class="stock">남은 탈 <b>${s.p.filter((p, i) => p && E.owner(i) === seat).length}</b></span>`,
  done: s => (s.end.why === 'big' ? '큰탈을 잡았어요.' : '큰탈이 상대 문에 닿았어요.'),
  mount(el, pad, ctx) {
    const flip = ctx.seat === 1, V = i => (flip ? 4 - i : i), xy = ([r, c]) => [V(c) * P + 20, V(r) * P + 20], svg = K.board(el, `seat${ctx.seat}`, 240, 240, '탈춤 대결 판'), q = k => svg.querySelector(k);
    let s = null, card = null, sel = null;
    let b = ''; for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) { const [x, y] = xy([r, c]); b += `<rect class="cell ${c === 2 && r === 0 ? 'gate0' : c === 2 && r === 4 ? 'gate1' : ''}" x="${x - 20}" y="${y - 20}" width="40" height="40" rx="5"/>`; }
    q('.base').innerHTML = b;
    pad.innerHTML = '<p class="say" aria-live="polite"></p><div class="cards"></div><button class="btn rest" data-k="rest" hidden>이 카드 내고 쉬기</button>';
    const on = () => !s.end && s.turn === ctx.seat;
    const mini = (k, up) => `<svg viewBox="-1 -1 52 52" aria-hidden="true">${Array.from({ length: 25 }, (_, i) => { const r = Math.floor(i / 5), c = i % 5, f = up ? 1 : -1, hit = E.CARDS[k][1].some(([a, d]) => a * f === r - 2 && d * f === c - 2); return `<rect x="${c * 10 + 1}" y="${r * 10 + 1}" width="8" height="8" rx="1.5" class="${i === 12 ? 'me' : hit ? 'hit' : ''}"/>`; }).join('')}</svg>`;
    const face = (k, up, own) => `${own ? `<button class="card" data-k="c${k}" aria-pressed="${card === k}" ${on() ? '' : 'disabled'}>` : '<div class="card">'}${mini(k, up)}<span>${E.CARDS[k][0]}</span>${own ? '</button>' : '</div>'}`;
    function draw() {
      const A = on(), rest = A && E.stuck(s); if (!A) { card = sel = null; } else if (card === null) card = s.hand[ctx.seat][0];
      s.p.forEach((p, i) => { const e = K.piece(q('.pcs'), i, () => mask(E.owner(i), E.BIG.includes(i))); e.classList.toggle('gone', !p); if (p) K.put(e, ...xy(p)); });
      let h = ''; if (A && !rest) { s.p.forEach((p, i) => { if (p && E.owner(i) === ctx.seat && E.moves(s, i, card).length) h += K.spot('p' + i, ...xy(p), 21, E.BIG.includes(i) ? '큰탈' : '작은탈', false).replace('"hint"', `"hint pick ${sel === i ? 'sel' : ''}"`); });
        if (sel !== null) for (const m of E.moves(s, sel, card)) h += K.spot(`m${m}`, ...xy(m), 20, '여기로 가기', !s.p.some(p => p && p[0] === m[0] && p[1] === m[1])); }
      q('.over').innerHTML = h; q('.trail').innerHTML = s.last && s.last.from ? (([x, y]) => `<circle class="t${s.last.seat}" cx="${x}" cy="${y}" r="9"/>`)(xy(s.last.from)) : '';
      const me = ctx.seat, you = 1 - me;
      pad.querySelector('.cards').innerHTML = `<div class="set own c${me}"><small>내 춤사위</small>${s.hand[me].map(k => face(k, true, true)).join('')}</div><div class="set"><small>${A ? '다음에 받을 카드' : '상대가 받을 카드'}</small>${face(s.mid, A)}</div><div class="set c${you}"><small>상대 춤사위</small>${s.hand[you].map(k => face(k, false)).join('')}</div>`;
      pad.querySelector('.rest').hidden = !rest;
      pad.querySelector('.say').textContent = s.end ? '' : !A ? `상대가 생각하고 있어요.${s.last ? ` 내가 낸 카드: ${E.CARDS[s.mid][0]}` : ''}` : rest ? '움직일 수 있는 탈이 없어요. 카드만 바꿔요.' : sel === null ? '카드를 고르고, 움직일 탈을 누르세요.' : '갈 자리를 누르세요.';
    }
    const tap = k => { if (!s || !on()) return; const v = k.slice(1); if (k === 'rest') return ctx.send({ card, pass: true }); if (k[0] === 'm') return ctx.send({ card, id: sel, to: v.split(',').map(Number) });
      if (k[0] === 'c') { card = +v; if (sel !== null && !E.moves(s, sel, card).length) sel = null; } else sel = sel === +v ? null : +v; draw(); };
    K.taps(svg, tap); K.taps(pad, tap);
    return { update(ns) { if (!s || ns.n !== s.n) card = sel = null; s = ns; draw(); } };
  },
};
