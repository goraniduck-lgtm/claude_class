import * as E from './dokkaebi-engine.js?2';
import { goblin } from '../art.js?2';
import * as K from './kit.js?2';
const P = 50, dots = (n, c) => `<u class="${c}">${'●'.repeat(n)}${'○'.repeat(4 - n)}</u>`;
export default {
  id: 'dokkaebi', name: '도깨비 속셈', tag: '속이기', lead: '저 도깨비는 착할까, 심술일까. 속이고 떠보고 탈출하세요.',
  rules: `<li><b>숨기기</b> 내 도깨비 8마리 중 넷은 착하고 넷은 심술궂어요. 상대에게는 누가 누구인지 안 보여요.</li><li><b>움직이기</b> 내 차례에 한 마리를 앞뒤나 양옆으로 한 칸 옮겨요. 상대 도깨비가 있는 칸으로 가면 잡고, 그때 정체가 드러나요.</li>
  <li><b>이기는 세 가지 길</b> 상대의 착한 도깨비 4마리를 다 잡거나, 내 심술 도깨비 4마리를 상대가 다 잡게 하거나, 착한 도깨비가 상대 쪽 구석 문으로 빠져나가면 이겨요.</li><li><b>문으로 나가기</b> 구석 칸에 닿은 다음 차례에 나갈 수 있어요. 그 사이에 잡힐 수도 있으니 조심하세요.</li>`,
  init: E.init, play: E.play, active: E.active,
  stock: (s, seat) => { const c = E.caught(s, seat); return `<span class="stock" aria-label="잡은 착한 도깨비 ${c.g}, 심술 도깨비 ${c.b}">잡은 착한 ${dots(c.g, 'g')} 심술 ${dots(c.b, 'b')}</span>`; },
  done: (s, won) => ({ exit: '착한 도깨비가 문으로 빠져나갔어요.', good: '착한 도깨비를 모두 잡았어요.', bad: won ? '상대가 심술 도깨비를 다 잡아 버렸어요!' : '심술 도깨비를 다 잡아 버렸어요!' })[s.end.why],
  mount(el, pad, ctx) {
    const flip = ctx.seat === 1, V = i => (flip ? 5 - i : i), xy = ([r, c]) => [V(c) * P + 20, V(r) * P + 20], mine = E.homes(ctx.seat), svg = K.board(el, `seat${ctx.seat}`, 290, 290, '도깨비 속셈 판'), q = k => svg.querySelector(k);
    let s = null, sel = null, kinds = 'ggggbbbb'.split('');
    const shuffle = () => { for (let i = 7; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } }; shuffle();
    let b = ''; for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const [x, y] = xy([r, c]), door = [0, 1].find(o => E.exits(o).some(e => e[0] === r && e[1] === c)); b += `<rect class="cell ${door === undefined ? '' : `gate${door}`}" x="${x - 20}" y="${y - 20}" width="40" height="40" rx="5"/>${door === undefined ? '' : `<path class="door d${door}" d="M${x - 8} ${y + (V(r) ? -4 : 4)}l8 ${V(r) ? 9 : -9}l8 ${V(r) ? -9 : 9}"/>`}`; }
    q('.base').innerHTML = b;
    pad.innerHTML = `<p class="say" aria-live="polite"></p><div class="lay"><button class="btn line" data-k="mix">섞기</button><button class="btn" data-k="ok">준비 끝</button></div>`;
    const setting = () => !s.ready[ctx.seat], on = () => E.active(s, ctx.seat), idx = id => id - ctx.seat * 8;
    const label = k => (k === 'g' ? '착한 도깨비' : '심술 도깨비');
    function draw() {
      const set = setting(); let hint = '';
      s.g.forEach((g, i) => { const own = g.o === ctx.seat, k = own && set ? kinds[idx(i)] : own || s.end || g.p === null ? g.k : '', e = K.piece(q('.pcs'), i, () => goblin(g.o, k)); e.classList.toggle('gone', g.p === null || g.p === 'out'); if (Array.isArray(g.p)) { const [x, y] = xy(g.p); K.put(e, x, y); } if (own && Array.isArray(g.p) && on()) { const [x, y] = xy(g.p); if (set || E.moves(s, i).length || E.canExit(s, i)) hint += K.spot('p' + i, x, y, 21, label(k), false).replace('"hint"', `"hint pick ${sel === i ? 'sel' : ''}"`); } });
      if (!set && on() && sel !== null) for (const m of E.moves(s, sel)) hint += K.spot(`m${m}`, ...xy(m), 20, E.at(s, ...m) >= 0 ? '상대 도깨비 잡기' : '여기로 가기', E.at(s, ...m) < 0);
      q('.hints').innerHTML = ''; q('.over').innerHTML = hint;
      const exit = !set && on() && sel !== null && E.canExit(s, sel), lay = pad.querySelector('.lay'), [mix, ok] = lay.children; lay.classList.toggle('off', !(set || exit)); mix.style.visibility = set ? '' : 'hidden'; ok.textContent = set ? '준비 끝' : '문으로 나가기';
      pad.querySelector('.say').textContent = s.end ? '' : set ? (sel === null ? '상대에게 안 보여요. 두 마리를 차례로 누르면 자리를 바꿔요.' : '바꿀 도깨비를 누르세요.') : !s.ready[1 - ctx.seat] ? '상대가 도깨비를 숨기고 있어요.' : !on() ? '상대가 생각하고 있어요.' : exit ? '탈출할 수 있어요!' : sel === null ? '움직일 도깨비를 고르세요.' : '어디로 갈까요?';
      q('.trail').innerHTML = s.last && s.last.from ? (([x, y]) => `<circle class="t${s.last.seat}" cx="${x}" cy="${y}" r="9"/>`)(xy(s.last.from)) : '';
    }
    const tap = k => { if (!s || !on()) return; const v = k.slice(1);
      if (k === 'mix') shuffle(), sel = null; else if (k === 'ok') return ctx.send(setting() ? { set: kinds.join('') } : { id: sel, exit: true });
      else if (k[0] === 'm') return ctx.send({ id: sel, to: v.split(',').map(Number) });
      else if (setting() && sel !== null && sel !== +v) { const a = idx(sel), z = idx(+v); [kinds[a], kinds[z]] = [kinds[z], kinds[a]]; sel = null; } else sel = sel === +v ? null : +v;
      draw(); };
    K.taps(svg, tap); K.taps(pad, tap);
    return { update(ns) { if (!s || ns.n !== s.n || ns.end || !E.active(ns, ctx.seat)) sel = null; s = ns; draw(); } };
  },
};
