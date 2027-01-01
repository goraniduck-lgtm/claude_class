/* 담벼락 규칙. 자리 0은 아래(8행)에서 0행으로, 자리 1은 위(0행)에서 8행으로 간다.
   담 이름 = 방향(h 가로 | v 세로) + 행 + 열, 행·열은 네 칸이 만나는 점(0~7). 저장할 때 끝에 쌓은 사람을 붙인다. */
export const N = 9, WALLS = 10;
export const goal = seat => (seat === 0 ? 0 : N - 1);
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const inside = (r, c) => r >= 0 && c >= 0 && r < N && c < N;
const setOf = s => new Set(s.walls.map(w => w.slice(0, 3)));

export const init = first => ({ p: [[N - 1, 4], [0, 4]], left: [WALLS, WALLS], walls: [], turn: first, n: 0, last: null, end: null });

function open(W, r, c, dr, dc) {
  if (!inside(r + dr, c + dc)) return false;
  if (dr) { const y = dr > 0 ? r : r - 1; return !W.has(`h${y}${c}`) && !W.has(`h${y}${c - 1}`); }
  const x = dc > 0 ? c : c - 1; return !W.has(`v${r}${x}`) && !W.has(`v${r - 1}${x}`);
}

export function moves(s, seat = s.turn) {
  const W = setOf(s), [r, c] = s.p[seat], [or, oc] = s.p[1 - seat], out = [];
  for (const [dr, dc] of DIRS) {
    if (!open(W, r, c, dr, dc)) continue;
    const a = r + dr, b = c + dc;
    if (a !== or || b !== oc) { out.push([a, b]); continue; }
    if (open(W, a, b, dr, dc)) { out.push([a + dr, b + dc]); continue; }
    for (const [er, ec] of dr ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) if (open(W, a, b, er, ec)) out.push([a + er, b + ec]);
  }
  return out;
}

function reach(W, from, row) {
  const seen = new Set([from[0] * N + from[1]]), q = [from];
  for (const [r, c] of q) {
    if (r === row) return true;
    for (const [dr, dc] of DIRS) { const k = (r + dr) * N + c + dc; if (open(W, r, c, dr, dc) && !seen.has(k)) { seen.add(k); q.push([r + dr, c + dc]); } }
  }
  return false;
}

/* 쌓을 수 있으면 null, 없으면 까닭 */
export function wallProblem(s, w, seat = s.turn) {
  const m = /^([hv])([0-7])([0-7])$/.exec(w); if (!m) return '판 밖이에요';
  if (s.left[seat] < 1) return '담을 다 썼어요';
  const W = setOf(s), d = m[1], r = +m[2], c = +m[3];
  const clash = d === 'h' ? [`h${r}${c - 1}`, `h${r}${c + 1}`] : [`v${r - 1}${c}`, `v${r + 1}${c}`];
  if ([`h${r}${c}`, `v${r}${c}`, ...clash].some(k => W.has(k))) return '다른 담과 겹쳐요';
  W.add(w);
  if (!reach(W, s.p[seat], goal(seat)) || !reach(W, s.p[1 - seat], goal(1 - seat))) return '길을 완전히 막을 수는 없어요';
  return null;
}

export function play(s, seat, mv) {
  if (!s || s.end || seat !== s.turn || !mv) return null;
  const t = JSON.parse(JSON.stringify(s));
  if (mv.to) {
    if (!moves(s).some(([r, c]) => r === mv.to[0] && c === mv.to[1])) return null;
    t.last = { seat, from: s.p[seat] }; t.p[seat] = [mv.to[0], mv.to[1]];
    if (mv.to[0] === goal(seat)) t.end = { win: seat, why: 'goal' };
  } else {
    if (typeof mv.wall !== 'string' || wallProblem(s, mv.wall)) return null;
    t.walls.push(mv.wall + seat); t.left[seat]--; t.last = { seat, wall: mv.wall };
  }
  t.turn = 1 - seat; t.n++;
  return t;
}
