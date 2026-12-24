/* 그림은 모두 여기서 SVG로 그림. 미역 한 줄기는 ribbon()이 가장자리 주름까지 계산해 그린다 */
const INK = '#0D2B22', f1 = n => n.toFixed(1);
let uid = 0;
const DEFS = `<defs>
<linearGradient id="kA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3F9467"/><stop offset=".55" stop-color="#27694A"/><stop offset="1" stop-color="#174632"/></linearGradient>
<linearGradient id="kB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B6E4E"/><stop offset="1" stop-color="#123B2B"/></linearGradient>
<linearGradient id="kC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7CC07F"/><stop offset="1" stop-color="#2F7D56"/></linearGradient>
<radialGradient id="eyeG" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="#FFF3A6"/><stop offset=".45" stop-color="#F7CF45"/><stop offset=".8" stop-color="#DE8F1F"/><stop offset="1" stop-color="#8E4A12"/></radialGradient>
<linearGradient id="bas" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#A5341F"/><stop offset=".22" stop-color="#E2654A"/><stop offset=".6" stop-color="#C5452E"/><stop offset="1" stop-color="#7E2417"/></linearGradient>
<radialGradient id="wat" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#C5EEEA"/><stop offset="1" stop-color="#4E9FAA"/></radialGradient>
</defs>`;

/* 점들을 부드럽게 잇는 곡선 위의 좌표 */
function spline(p, n) {
  const o = [], g = i => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let k = 0; k <= n; k++) {
    const t = k / n * (p.length - 1), i = Math.min(p.length - 2, Math.floor(t)), u = t - i, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)));
  }
  return o;
}
const smooth = q => { let s = ''; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; s += i ? `Q${f1(a[0])} ${f1(a[1])} ${f1(m[0])} ${f1(m[1])}` : `M${f1(m[0])} ${f1(m[1])}`; } return s + `Q${f1(q[0][0])} ${f1(q[0][1])} ${f1((q[0][0] + q[1][0]) / 2)} ${f1((q[0][1] + q[1][1]) / 2)}Z`; };
/* 미역 한 줄기: w 폭, r 주름 수, a 주름 깊이, base 뿌리 굵기(0~1) */
export function ribbon(p, { w = 20, r = 7, a = .32, base = .5, fill = 'kA', sw = 3, seed = 0, rib = '#8FD09A', ro = .75 } = {}) {
  const n = Math.max(24, r * 8), s = spline(p, n), L = [], R = [], hi = [];
  s.forEach((c, i) => {
    const u = i / n, d0 = s[Math.max(0, i - 1)], d1 = s[Math.min(n, i + 1)], dx = d1[0] - d0[0], dy = d1[1] - d0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const body = Math.min(1, base + u * 2.2) * Math.pow(Math.max(0, 1 - u), .42), k = q => w * body * (1 - a + a * Math.abs(Math.sin(u * r * Math.PI + q)) * 1.7);
    const x = k(seed), y = k(seed + 1.15);
    L.push([c[0] + nx * x, c[1] + ny * x]); R.unshift([c[0] - nx * y, c[1] - ny * y]);
    if (u > .08 && u < .86) hi.push([c[0] + nx * x * .56, c[1] + ny * x * .56]);
  });
  const line = q => 'M' + q.map(c => `${f1(c[0])} ${f1(c[1])}`).join('L');
  return `<path d="${smooth([...L, ...R])}" fill="url(#${fill})" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/><path d="${line(s.slice(1, Math.ceil(n * .93)))}" fill="none" stroke="${INK}" stroke-opacity=".45" stroke-width="${f1(w * .2)}" stroke-linecap="round"/><path d="${line(hi)}" fill="none" stroke="${rib}" stroke-opacity="${ro}" stroke-width="${f1(Math.max(1.2, w * .1))}" stroke-linecap="round" stroke-dasharray="${f1(w * 1.3)} ${f1(w * .55)}"/>`;
}

/* 눈. open 0(잠) ~ 3(활짝) */
export function eye(cx, cy, r, open, sw = 4) {
  const id = 'e' + (++uid), h = [0, .42, .85, 1.25][open] * r;
  const lens = k => `M${f1(cx - r)} ${cy}Q${cx} ${f1(cy - k)} ${f1(cx + r)} ${cy}Q${cx} ${f1(cy + k * .92)} ${f1(cx - r)} ${cy}Z`;
  const socket = `<ellipse cx="${cx}" cy="${cy}" rx="${f1(r * 1.2)}" ry="${f1(r * .86)}" fill="#0A231B" opacity=".55"/>`;
  if (!open) return socket + `<path d="M${f1(cx - r)} ${f1(cy - r * .08)}Q${cx} ${f1(cy + r * .62)} ${f1(cx + r)} ${f1(cy - r * .08)}" fill="none" stroke="#A9DDAE" stroke-width="${f1(sw * 1.5)}" stroke-linecap="round"/>` + [-.62, 0, .62].map(k => `<path d="M${f1(cx + r * k)} ${f1(cy + r * (.27 - k * k * .3))}l${f1(r * k * .3)} ${f1(r * .24)}" stroke="#A9DDAE" stroke-width="${sw}" stroke-linecap="round"/>`).join('');
  const veins = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2 + .2; return `M${f1(cx + Math.cos(a) * r * .3)} ${f1(cy + Math.sin(a) * r * .34)}L${f1(cx + Math.cos(a) * r * .74)} ${f1(cy + Math.sin(a) * r * .7)}`; }).join('');
  return socket + `<clipPath id="${id}"><path d="${lens(h)}"/></clipPath><g clip-path="url(#${id})"><rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="#F9EBC0"/><g class="pupil"><circle cx="${cx}" cy="${cy}" r="${f1(r * .74)}" fill="url(#eyeG)" stroke="#7A3D0E" stroke-width="${f1(sw * .6)}"/><path d="${veins}" stroke="#9A5414" stroke-opacity=".55" stroke-width="${f1(sw * .45)}"/><ellipse cx="${cx}" cy="${cy}" rx="${f1(r * (open === 3 ? .13 : .2))}" ry="${f1(r * .6)}" fill="#120E16"/><ellipse cx="${f1(cx - r * .27)}" cy="${f1(cy - r * .22)}" rx="${f1(r * .14)}" ry="${f1(r * .1)}" fill="#fff"/><circle cx="${f1(cx + r * .24)}" cy="${f1(cy + r * .2)}" r="${f1(r * .05)}" fill="#fff" opacity=".8"/></g><path d="M${cx - r} ${cy}Q${cx} ${f1(cy - h)} ${cx + r} ${cy}Q${cx} ${f1(cy - h * .45)} ${cx - r} ${cy}Z" fill="#3d1c05" opacity=".35"/></g><path d="${lens(h)}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/><path d="M${f1(cx - r * 1.04)} ${f1(cy - r * .1)}Q${cx} ${f1(cy - h - r * .26)} ${f1(cx + r * 1.04)} ${f1(cy - r * .1)}" fill="none" stroke="#5FAF7B" stroke-width="${f1(sw * 1.2)}" stroke-linecap="round"/>`;
}

/* 대야에서 솟는 미역 님 (첫 화면·결과 화면) */
export function monster(open = 3) {
  const back = [
    [[[210, 400], [150, 300], [176, 210], [110, 130], [150, 78]], 25, 9], [[[430, 400], [500, 306], [462, 214], [534, 142], [486, 86]], 25, 9],
    [[[258, 390], [226, 250], [262, 160], [224, 66], [262, 24]], 27, 10], [[[384, 390], [416, 250], [382, 160], [424, 74], [388, 30]], 27, 10],
    [[[170, 410], [96, 350], [96, 280], [44, 250]], 20, 7], [[[470, 410], [548, 356], [544, 290], [600, 262]], 20, 7]];
  const hair = [[[[322, 128], [262, 146], [214, 222], [206, 330], [180, 404]], 30, 9], [[[322, 128], [384, 146], [430, 222], [436, 330], [462, 404]], 30, 9], [[[318, 120], [286, 160], [246, 300], [252, 410]], 25, 8], [[[326, 120], [358, 160], [396, 300], [390, 410]], 25, 8]];
  const drape = [[[[176, 412], [146, 436], [150, 500], [126, 548]], 21, 6], [[[250, 440], [236, 470], [262, 512], [244, 566]], 19, 6], [[[468, 412], [500, 440], [490, 506], [518, 552]], 21, 6], [[[404, 442], [420, 474], [396, 512], [410, 548]], 17, 5]];
  const R = (a, o) => a.map(([p, w, r], i) => ribbon(p, { w, r, seed: i, ...o })).join('');
  return `<svg class="mon" viewBox="0 0 640 640" role="img" aria-label="빨간 대야에서 미역이 눈을 뜨고 솟아오른다">${DEFS}
  <ellipse cx="322" cy="608" rx="262" ry="20" fill="#0D2B22" opacity=".22"/>
  <ellipse cx="320" cy="404" rx="268" ry="62" fill="url(#bas)" stroke="${INK}" stroke-width="6"/><ellipse cx="320" cy="408" rx="240" ry="48" fill="#6D1E13"/><ellipse cx="320" cy="414" rx="234" ry="42" fill="url(#wat)"/>
  ${R(back, { fill: 'kB', ro: .4 })}
  <path d="M196 428C176 300 224 116 322 110C420 116 468 300 446 428Q322 470 196 428Z" fill="url(#kB)" stroke="${INK}" stroke-width="5"/>
  ${R([hair[2], hair[3]], { fill: 'kB', ro: .45 })}${R([hair[0], hair[1]], { fill: 'kA' })}
  ${ribbon([[320, 122], [300, 96], [318, 66], [350, 62]], { w: 13, r: 4, fill: 'kC' })}
  ${eye(321, 256, 82, open, 6)}${eye(262, 360, 21, Math.max(0, open - 1), 3.5)}${eye(384, 366, 18, Math.max(0, open - 1), 3.5)}
  <path d="M118 420Q176 446 244 440M396 442Q470 444 524 420M176 432q24-10 44 2M428 436q26-10 50-2" fill="none" stroke="#EFFFFB" stroke-width="5" stroke-linecap="round" opacity=".85"/>
  <path d="M52 404A268 62 0 0 0 588 404L548 572Q540 604 500 606Q320 622 140 606Q100 604 92 572Z" fill="url(#bas)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M74 498Q320 566 566 498L560 520Q320 588 80 520Z" fill="#7E2417" opacity=".45"/><path d="M110 456Q112 520 134 574" fill="none" stroke="#FFB49C" stroke-width="13" stroke-linecap="round" opacity=".75"/><path d="M142 470q2 24 6 42" fill="none" stroke="#FFD3C4" stroke-width="7" stroke-linecap="round" opacity=".7"/>
  <path d="M52 404A268 62 0 0 0 588 404" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M52 404A268 62 0 0 0 588 404" fill="none" stroke="#E2654A" stroke-width="13" stroke-linecap="round"/><path d="M92 432Q170 460 260 463" fill="none" stroke="#FFC2AE" stroke-width="4" stroke-linecap="round"/>
  ${R(drape, { fill: 'kA' })}
  <g stroke="${INK}" stroke-width="3" fill="#DFF7F3">${[[92, 372, 9], [560, 366, 7], [300, 432, 7], [354, 436, 5], [66, 340, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
  <g transform="translate(486 520) rotate(9)"><path d="M0 0L104-4L108 98Q54 106-2 100Z" fill="#F6E9C8" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M0 0l9-9 10 8 10-9 10 8 11-9 10 8 11-9 10 8 11-9 12 8" fill="#F6E9C8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="10" y="16" width="86" height="42" rx="6" fill="#1F5A41"/><text x="53" y="47" text-anchor="middle" font-family="Bagel Fat One" font-size="28" fill="#F7CF45">건미역</text><text x="53" y="82" text-anchor="middle" font-family="IBM Plex Sans KR" font-weight="700" font-size="17" fill="${INK}">50인분</text></g></svg>`;
}
/* ---- 판 타일: 한 번 그려 배경 그림으로 돌려써서 느린 태블릿에서도 가볍다 ---- */
const css = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const svg = b => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${DEFS}${b}</svg>`;
const water = v => svg(`<defs><linearGradient id="q" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${['#D9F5F0', '#C3EBEA', '#A6DCE1', '#88CBD6', '#6FB4CB'][v - 1]}"/><stop offset="1" stop-color="${['#A5DADC', '#83C6CF', '#5FADBD', '#3E92A8', '#2A7191'][v - 1]}"/></linearGradient></defs><rect x="3" y="3" width="114" height="114" rx="27" fill="url(#q)" stroke="#1D5966" stroke-width="5"/><path d="M16 36Q18 17 40 16H66" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/><circle cx="80" cy="17" r="3.8" fill="#fff" opacity=".9"/>${Array.from({ length: v }, (_, i) => `<path d="M${16 + i % 2 * 6} ${104 - i * 12}q11-9 22 0t22 0t22 0t${18 - i % 2 * 4} 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="${.75 - i * .13}"/>`).join('')}<g fill="none" stroke="#fff" stroke-width="3" opacity=".7">${[[96, 40, 5], [22, 62, 4], [102, 60, 3]].slice(0, v - 1).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`);
const seaPts = [
  [[[[44, 112], [36, 84], [64, 58], [50, 14]], 15, 6]],
  [[[[36, 114], [22, 80], [46, 52], [32, 10]], 14, 6], [[[82, 114], [96, 84], [72, 56], [90, 12]], 14, 6]],
  [[[[24, 114], [10, 78], [34, 48], [20, 8]], 13, 6], [[[98, 114], [112, 80], [88, 48], [102, 8]], 13, 6], [[[60, 116], [46, 84], [74, 54], [60, 6]], 16, 7]],
  [[[[18, 114], [6, 76], [30, 44], [14, 8]], 14, 6], [[[104, 114], [116, 78], [92, 44], [108, 8]], 14, 6], [[[42, 116], [30, 88], [52, 60], [36, 30]], 15, 6], [[[80, 116], [92, 88], [68, 60], [86, 30]], 15, 6]]];
seaPts.push(seaPts[3]);
const sea = v => svg(`<defs><clipPath id="c"><rect x="5" y="5" width="110" height="110" rx="25"/></clipPath></defs><rect x="3" y="3" width="114" height="114" rx="27" fill="${['#8CCB92', '#6DB481', '#4F9A6E', '#3B8059', '#7A3F78'][v - 1]}" stroke="${INK}" stroke-width="5"/><g clip-path="url(#c)">${seaPts[v - 1].map(([p, w, r], i) => ribbon(p, { w, r, seed: i * .8, sw: 3 })).join('')}${v === 4 ? eye(60, 24, 25, 2, 3.5) : v === 5 ? eye(34, 26, 21, 3, 3.5) + eye(86, 26, 21, 3, 3.5) : ''}</g><path d="M14 34Q17 15 36 14H54" fill="none" stroke="#E4FFE4" stroke-width="5" stroke-linecap="round" opacity=".6"/>`);
const core = o => svg(`<rect x="3" y="3" width="114" height="114" rx="27" fill="#143D2D" stroke="${INK}" stroke-width="5"/>${ribbon([[24, 112], [6, 76], [22, 40], [10, 8]], { w: 14, r: 6, fill: 'kB' })}${ribbon([[96, 112], [114, 76], [98, 40], [110, 8]], { w: 14, r: 6, fill: 'kB' })}${ribbon([[60, 40], [42, 28], [46, 12], [34, 4]], { w: 11, r: 4 })}${ribbon([[62, 40], [80, 28], [74, 12], [88, 4]], { w: 11, r: 4 })}<path d="M12 116Q8 36 60 30Q112 36 108 116Z" fill="url(#kB)" stroke="${INK}" stroke-width="4"/>${eye(60, 70, 40, o, 4.5)}`);
export function installTiles() {
  let s = ''; for (let v = 1; v <= 5; v++) s += `.w${v}{background-image:${css(water(v))}}.s${v}{background-image:${css(sea(v))}}`;
  for (let o = 0; o < 4; o++) s += `.k${o}{background-image:${css(core(o))}}`;
  [0, 1, 2, 3].forEach(d => { s += `.p${d}{background-image:${css(plate(d))}}`; });
  const e = document.createElement('style'); e.textContent = s; document.head.append(e);
}

/* ---- 요리 카드 그림 (160×110) ---- */
const steam = '<path d="M56 34q-9-9 0-18M80 30q-9-9 0-18M104 34q-9-9 0-18" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>';
const PL = [
  `${steam}<ellipse cx="80" cy="102" rx="44" ry="6" fill="#0002"/><path d="M20 50Q26 100 60 102H100Q134 100 140 50Z" fill="#FBF8EC" stroke="${INK}" stroke-width="4"/><path d="M24 66Q80 88 136 66L133 76Q80 98 27 76Z" fill="#2C7F8A"/><ellipse cx="80" cy="50" rx="60" ry="16" fill="#DDEBB5" stroke="${INK}" stroke-width="4"/>${ribbon([[36, 52], [58, 42], [82, 56], [122, 46]], { w: 9, r: 6, sw: 2.5 })}${ribbon([[56, 58], [76, 60], [104, 56]], { w: 6, r: 4, sw: 2, fill: 'kC' })}<path d="M88 41l15-3 6 7-16 4zM52 45l11-4 7 5-12 4z" fill="#8E5038" stroke="${INK}" stroke-width="2.5"/><circle cx="116" cy="54" r="3" fill="#F2C23E"/><circle cx="46" cy="58" r="2.6" fill="#F2C23E"/>`,
  `<ellipse cx="80" cy="96" rx="66" ry="9" fill="#0002"/><ellipse cx="80" cy="82" rx="70" ry="19" fill="#FBF8EC" stroke="${INK}" stroke-width="4"/><ellipse cx="80" cy="79" rx="52" ry="12" fill="#E8DFC8"/><path d="M34 78Q36 34 78 26Q124 32 128 78Q80 94 34 78Z" fill="#C63A28" stroke="${INK}" stroke-width="4"/>${ribbon([[40, 74], [52, 50], [80, 62], [118, 48]], { w: 11, r: 6, sw: 2.5 })}${ribbon([[56, 42], [80, 34], [98, 48], [122, 72]], { w: 10, r: 6, sw: 2.5 })}${ribbon([[46, 80], [74, 72], [106, 82]], { w: 8, r: 5, sw: 2.5, fill: 'kC' })}<path d="M62 60q12-10 26-2M92 72q10-8 20-2" stroke="#F0583E" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="106" cy="42" r="10" fill="#CFE8A0" stroke="${INK}" stroke-width="3"/><circle cx="106" cy="42" r="4.5" fill="#EEF8D0"/><g fill="#FFE9A8">${[[60, 38], [72, 52], [90, 40], [84, 68], [54, 64], [110, 62], [98, 56]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.2" ry="2" transform="rotate(30 ${x} ${y})"/>`).join('')}</g>`,
  `<path d="M36 100q-6-14 8-24q14 10 18-2q12 12 16-2q6 14 18 0q12 12 10 28q-34 14-70 0Z" fill="#F07F22" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M52 101q0-8 8-12q6 6 12-4q8 10 14 2q8 6 6 14q-20 6-40 0Z" fill="#FFE27A"/><path d="M122 52L154 34" stroke="${INK}" stroke-width="14" stroke-linecap="round"/><path d="M124 51L153 35" stroke="#A8693A" stroke-width="7" stroke-linecap="round"/><path d="M12 48H132Q126 88 92 90H54Q20 88 12 48Z" fill="#3C4645" stroke="${INK}" stroke-width="4"/><path d="M24 60Q32 80 52 82" stroke="#8FA09D" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="72" cy="48" rx="60" ry="13" fill="#232A29" stroke="${INK}" stroke-width="4"/>${ribbon([[26, 48], [46, 34], [66, 48], [94, 36]], { w: 10, r: 6, sw: 2.5 })}${ribbon([[52, 52], [80, 46], [116, 50]], { w: 9, r: 6, sw: 2.5 })}${ribbon([[70, 30], [82, 14], [102, 20]], { w: 8, r: 4, sw: 2.5, fill: 'kC' })}<g stroke="${INK}" stroke-width="2.5"><circle cx="58" cy="40" r="6" fill="#F7E3A0"/><circle cx="100" cy="42" r="5" fill="#F7E3A0"/><path d="M40 26l9 3-4 8-8-3z" fill="#EE7A3B"/><path d="M112 24l9 1-2 8-9-1z" fill="#EE7A3B"/></g>`,
  `<ellipse cx="80" cy="102" rx="58" ry="7" fill="#0002"/><path d="M24 46H136L128 94Q127 102 118 102H42Q33 102 32 94Z" fill="#EAF7F3" stroke="${INK}" stroke-width="4"/><g opacity=".9">${ribbon([[36, 66], [58, 56], [84, 70], [122, 60]], { w: 10, r: 6, sw: 2 })}${ribbon([[40, 88], [66, 80], [94, 90], [120, 82]], { w: 10, r: 6, sw: 2 })}</g><path d="M34 54L42 94" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/><rect x="16" y="32" width="128" height="18" rx="7" fill="#A36CC6" stroke="${INK}" stroke-width="4"/><path d="M70 32H90L88 102H72Z" fill="#F0597A" stroke="${INK}" stroke-width="3.5"/><path d="M80 30Q48 34 46 16Q60 4 80 30Q100 4 114 16Q112 34 80 30Z" fill="#F0597A" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="80" cy="28" r="6.5" fill="#FF8FA8" stroke="${INK}" stroke-width="3"/>`];
const plate = d => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110">${DEFS}${PL[d]}</svg>`;

/* ---- 시작 장면: 고무대야에 담근 말린 미역이 불어 넘친다. 움직임은 style.css의 .soak ---- */
export function soakScene() {
  const g = (cls, d, b) => `<g class="${cls}" style="--d:${d}s">${b}</g>`, rb = (p, w, r, o) => ribbon(p, { w, r, ...o });
  const dry = [[232, 372, 20], [276, 384, -30], [322, 368, 8], [366, 386, 40], [410, 374, -14], [300, 396, 60], [346, 398, -50]];
  const chip = (x, y, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-17 -3Q-8 -11 1 -5T18 -4Q12 6 3 4T-17 -3Z" fill="#23392F" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const back = [[[[240, 410], [190, 320], [214, 236], [156, 168]], 24, 8, 4.15], [[[404, 410], [452, 320], [426, 236], [486, 168]], 24, 8, 4.5], [[[284, 400], [256, 280], [290, 190], [256, 96]], 26, 9, 4.9], [[[362, 400], [388, 280], [352, 190], [392, 104]], 26, 9, 5.2]];
  const drape = [[[[190, 402], [150, 420], [150, 490], [112, 560]], 23, 7, 6], [[[452, 402], [492, 420], [490, 492], [530, 562]], 23, 7, 6.2], [[[262, 428], [244, 466], [268, 520], [238, 590]], 21, 7, 6.45], [[[386, 428], [404, 468], [380, 524], [408, 590]], 21, 7, 6.6]];
  return `<svg class="soak" viewBox="0 0 640 640" aria-hidden="true">${DEFS}
  <ellipse cx="320" cy="600" rx="190" ry="18" fill="#0D2B22" opacity=".22"/>
  <g class="bowl"><ellipse cx="320" cy="398" rx="196" ry="48" fill="url(#bas)" stroke="${INK}" stroke-width="6"/><ellipse cx="320" cy="401" rx="178" ry="38" fill="#6D1E13"/><ellipse cx="320" cy="406" rx="172" ry="34" fill="url(#wat)"/><path class="rip" d="M196 402q20-9 40 0t40 0M372 412q18-8 36 0t36 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
  ${g('dry', 0, dry.map(([x, y, a], i) => `<g class="fall" style="--d:${(.75 + i * .17).toFixed(2)}s">${chip(x, y + 12, a)}</g>`).join(''))}
  ${back.map(([p, w, r, d], i) => g('grow-up', d, rb(p, w, r, { fill: 'kB', ro: .4, seed: i }))).join('')}
  ${g('mound', 2.5, `<path d="M176 418C168 300 222 190 320 184C418 190 472 300 464 418Q320 456 176 418Z" fill="url(#kB)" stroke="${INK}" stroke-width="5"/>${rb([[318, 194], [256, 214], [214, 300], [196, 408]], 29, 8)}${rb([[322, 194], [384, 214], [426, 300], [444, 408]], 29, 8, { seed: 1 })}${rb([[320, 194], [304, 166], [322, 140], [350, 138]], 12, 4, { fill: 'kC' })}<g class="shut">${eye(320, 306, 62, 0, 6)}</g><g class="open">${eye(320, 306, 62, 3, 6)}</g>`)}
  <path d="M124 398A196 48 0 0 0 516 398L484 562Q478 590 448 593Q320 604 192 593Q162 590 156 562Z" fill="url(#bas)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M141 484Q320 536 499 484L495 505Q320 557 145 505Z" fill="#7E2417" opacity=".45"/><path d="M168 446Q170 510 188 566" fill="none" stroke="#FFB49C" stroke-width="11" stroke-linecap="round" opacity=".75"/><path d="M194 458q2 20 5 36" fill="none" stroke="#FFD3C4" stroke-width="6" stroke-linecap="round" opacity=".7"/>
  <path d="M124 398A196 48 0 0 0 516 398" fill="none" stroke="${INK}" stroke-width="22" stroke-linecap="round"/><path d="M124 398A196 48 0 0 0 516 398" fill="none" stroke="#E2654A" stroke-width="12" stroke-linecap="round"/><path d="M152 420Q210 442 276 444" fill="none" stroke="#FFC2AE" stroke-width="4" stroke-linecap="round"/>
  ${drape.map(([p, w, r, d], i) => g('grow-down', d, rb(p, w, r, { seed: i }))).join('')}</g>
  <g class="pack"><g transform="translate(372 196) rotate(-128)"><path d="M0 0L104-4L108 128Q54 136-2 130Z" fill="#F6E9C8" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><rect x="10" y="24" width="86" height="48" rx="6" fill="#1F5A41"/><text x="53" y="58" text-anchor="middle" font-family="Bagel Fat One" font-size="28" fill="#F7CF45">건미역</text><text x="53" y="104" text-anchor="middle" font-family="IBM Plex Sans KR" font-weight="700" font-size="18" fill="${INK}">50인분</text></g></g></svg>`;
}

/* 한계에 가까워지면 화면 양옆에서 기어 나오는 미역 (오른쪽은 CSS로 뒤집음) */
export const creep = () => `<svg viewBox="0 0 260 900" preserveAspectRatio="xMinYMax slice" aria-hidden="true">${DEFS}${[[[[-10, 900], [70, 760], [20, 640], [110, 520]], 34, 10], [[[-20, 700], [80, 560], [40, 430], [150, 330]], 32, 10], [[[-20, 480], [60, 360], [20, 250], [100, 150]], 30, 9], [[[-20, 260], [70, 180], [50, 90], [130, 20]], 28, 8], [[[30, 910], [140, 830], [130, 730], [230, 660]], 32, 9]].map(([p, w, r], i) => ribbon(p, { w, r, seed: i, sw: 4, fill: i % 2 ? 'kA' : 'kB' })).join('')}</svg>`;

/* ---- 엔딩 장면: 움직임은 style.css의 .sc. --d는 장면이 시작되고 몇 초 뒤인지 ---- */
const bubble = (x, y, w, h, t, tail) => `<path d="${tail}" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="${tail}" fill="#fff"/><text x="${x + w / 2}" y="${y + h / 2 + 15}" text-anchor="middle" font-family="Bagel Fat One" font-size="42" fill="${INK}">${t}</text>`;
/* 요리사. mood: 'sweat' 쩔쩔 / 'out' 기절 */
const chef = (mood) => `<path d="M-62 40Q-70 -4 -40 -14H40Q70 -4 62 40V120H-62Z" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="M-22 -14L0 16L22 -14" fill="#E2654A" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="-14" cy="50" r="5" fill="${INK}"/><circle cx="-14" cy="80" r="5" fill="${INK}"/><circle cx="14" cy="50" r="5" fill="${INK}"/><circle cx="14" cy="80" r="5" fill="${INK}"/>
  <circle cx="0" cy="-64" r="56" fill="#FFD9B3" stroke="${INK}" stroke-width="6"/><ellipse cx="-32" cy="-48" rx="10" ry="6" fill="#F59C8A"/><ellipse cx="32" cy="-48" rx="10" ry="6" fill="#F59C8A"/>
  ${mood === 'out' ? `<path d="M-32 -76l18 16m0-16l-18 16M14 -76l18 16m0-16l-18 16" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><ellipse cx="0" cy="-34" rx="12" ry="9" fill="#7A2A20" stroke="${INK}" stroke-width="5"/>` : `<circle cx="-21" cy="-66" r="6.5" fill="${INK}"/><circle cx="21" cy="-66" r="6.5" fill="${INK}"/><path d="M-34 -84l20 6M34 -84l-20 6" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M-18 -36q6-9 12 0t12 0t12 0" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M52 -100q-13 20 0 26q13-6 0-26ZM-60 -84q-10 16 0 20q10-4 0-20Z" fill="#7CC8E0" stroke="${INK}" stroke-width="4"/>`}
  <path d="M-46 -100Q-84 -112 -72 -146Q-62 -174 -34 -164Q-20 -192 8 -186Q32 -190 40 -164Q70 -170 74 -142Q80 -112 46 -100Z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M-46 -104H46V-84Q0 -96 -46 -84Z" fill="#E9EFEA" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`;
/* 움직이는 묶음: k 움직임 이름, d 시작 시각, o 기준점, v 그 밖의 값 */
const A = (k, d, body, o = '', v = '') => `<g class="${k}" style="--d:${d}s${o ? `;transform-origin:${o}` : ''}${v ? ';' + v : ''}">${body}</g>`;
/* 눈이 바뀌는 순서: [[언제, 얼마나 뜸], ...] */
const eyes = (x, y, r, seq, sw) => seq.map(([d, o], i) => { const e = eye(x, y, r, o, sw), off = seq[i + 1]; const b = off ? A('off', off[0], e) : e; return i ? A('on', d, b) : b; }).join('');
const blob = seq => `<g class="breathe" style="transform-origin:156px 440px">${ribbon([[60, 420], [8, 340], [30, 240], [-10, 170]], { w: 22, r: 7, fill: 'kB' })}${ribbon([[250, 420], [306, 340], [280, 240], [322, 176]], { w: 22, r: 7, fill: 'kB', seed: 1 })}<path d="M36 440C20 300 66 150 156 142C246 150 292 300 276 440Z" fill="url(#kB)" stroke="${INK}" stroke-width="6"/>${ribbon([[154, 150], [92, 176], [56, 290], [48, 430]], { w: 27, r: 8 })}${ribbon([[158, 150], [222, 176], [258, 290], [264, 430]], { w: 27, r: 8, seed: 1 })}${ribbon([[156, 152], [142, 122], [158, 96], [186, 94]], { w: 11, r: 4, fill: 'kC' })}${eyes(156, 270, 62, seq, 6)}</g>`;
const scene = (w, h, label, b) => `<svg class="mon sc" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${DEFS}${b}</svg>`;

/* 한계 초과: 집이 들썩이다 창문·지붕·문으로 미역이 터져 나오고 요리사는 달아난다 */
export function house() {
  const out = [[.9, [[250, 330], [150, 330], [110, 420], [40, 430]], 24, 8], [1.15, [[400, 330], [500, 320], [540, 420], [606, 420]], 24, 8], [1.75, [[320, 150], [250, 100], [262, 40], [200, 16]], 24, 8], [1.85, [[330, 150], [398, 104], [386, 44], [450, 20]], 24, 8], [2.3, [[320, 500], [270, 520], [180, 505], [120, 550]], 26, 9], [2.4, [[330, 500], [390, 525], [470, 505], [540, 556]], 26, 9]];
  return scene(640, 600, '집 창문과 지붕, 문으로 미역이 터져 나오고 요리사가 달아난다', `<ellipse cx="320" cy="566" rx="280" ry="22" fill="#000" opacity=".3"/>
  ${A('swell', .1, `<path d="M150 260H490V560H150Z" fill="#F0DDB4" stroke="${INK}" stroke-width="6"/><path d="M150 420H490V560H150Z" fill="#D9BE8A" opacity=".6"/>
  <path d="M186 296h92v76h-92zM362 296h92v76h-92z" fill="#0A231B" stroke="${INK}" stroke-width="6"/>${A('off', .85, '<path d="M186 296h92v76h-92zM362 296h92v76h-92z" fill="#FFE27A"/><path d="M232 296v76M186 334h92M408 296v76M362 334h92" stroke="#0D2B22" stroke-width="5"/>')}
  <path d="M262 414h116v146H262z" fill="#0A231B" stroke="${INK}" stroke-width="6"/>
  ${A('roof', 1.65, `<path d="M110 272L320 104L530 272Z" fill="url(#bas)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M176 236H464M226 196H414M276 156H364" stroke="#7E2417" stroke-width="5" opacity=".6"/>`)}
  ${out.map(([d, p, w, r], i) => A('burst', d, `<g class="sway" style="transform-origin:${p[0][0]}px ${p[0][1]}px;--w:${i % 2 ? 1 : -1}">${ribbon(p, { w, r, seed: i })}</g>`, `${p[0][0]}px ${p[0][1]}px`)).join('')}
  ${A('pop', 1.35, eye(233, 334, 30, 2, 4), '233px 334px')}${A('pop', 1.5, eye(407, 334, 30, 2, 4), '407px 334px')}${A('pop', 2.55, `<g class="look">${eye(320, 480, 48, 3, 5)}</g>`, '320px 480px')}`, '320px 560px')}
  ${A('run', 1, `<g class="hop"><g transform="translate(320 520) scale(.46)"><path d="M-26 118l-18 44M26 118l22 40" stroke="${INK}" stroke-width="18" stroke-linecap="round"/><path d="M-60 0L-104 -58M60 0L104 -58" stroke="${INK}" stroke-width="26" stroke-linecap="round"/><path d="M-60 0L-104 -58M60 0L104 -58" stroke="#fff" stroke-width="15" stroke-linecap="round"/>${chef('sweat')}</g></g>`)}`);
}

/* 메뉴 고갈: 같은 요리를 하나씩 내밀 때마다 미역 님의 눈이 감긴다 */
export function menuOut(d, words) {
  const pl = (x, i) => A('serve', .4 + i * .55, `<svg x="${x}" y="292" width="170" height="117" viewBox="0 0 160 110">${PL[d]}</svg>`, '', `--x:${520 - x}px`);
  return scene(760, 560, '요리사가 똑같은 요리만 내밀고 미역은 질려 한다', `<ellipse cx="380" cy="530" rx="340" ry="22" fill="#000" opacity=".3"/>
  <g transform="translate(20 20)">${blob([[0, 3], [1.1, 2], [2.2, 1]])}${A('on', 2.4, `<path d="M118 368q38-26 76 0" stroke="${INK}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M84 196L228 226" stroke="${INK}" stroke-width="15" stroke-linecap="round"/><path d="M84 196L228 226" stroke="#8FD09A" stroke-width="6" stroke-linecap="round"/>`)}</g>
  <g transform="translate(610 330) scale(1.05)">${A('push', .4, `<g class="tremble">${chef('sweat')}</g>`)}</g>
  <path d="M30 420H730L706 540H54Z" fill="#B97A3E" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M14 392H746V430H14Z" fill="#D89A55" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  ${pl(40, 0)}${pl(212, 1)}${pl(384, 2)}${pl(560, 3)}
  ${A('pop', 2.6, bubble(262, 18, 330, 92, words, 'M300 100L252 168L352 104Z'), '262px 160px')}`);
}

/* 카드 소진: 카드를 마구 던지다 쓰러지고 영혼이 빠져나간다 */
export function worn() {
  const soul = `<g class="soul"><path d="M0 0C-34 -20 -40 -84 0 -92C40 -84 36 -24 6 -2Q14 18 34 24Q8 34 0 0Z" fill="#fff" fill-opacity=".92" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="-11" cy="-56" r="4.5" fill="${INK}"/><circle cx="13" cy="-56" r="4.5" fill="${INK}"/><path d="M-7 -40q8 7 16 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-110" rx="25" ry="7" fill="none" stroke="#F2C23E" stroke-width="6"/></g>`;
  const legs = 'M352 398Q410 372 440 408M352 518Q420 540 452 512';
  return scene(760, 560, '카드를 던지던 요리사가 쓰러지고 미역은 멀쩡하다', `<ellipse cx="380" cy="520" rx="350" ry="28" fill="#000" opacity=".3"/>
  <g transform="translate(410 24) scale(1.06)">${blob([[0, 1], [.9, 2], [2.5, 3]])}</g>
  ${A('off', 1.95, `<path d="M222 500v28M278 500v28" stroke="${INK}" stroke-width="26" stroke-linecap="round"/>`)}
  <g transform="translate(250 462) rotate(-90)">${A('fall-over', 1.6, `${A('off', 1.95, `<g class="tremble">${chef('sweat')}</g>`)}${A('on', 1.95, chef('out'))}`, '0 0')}</g>
  ${A('on', 2, `<path d="${legs}" stroke="${INK}" stroke-width="32" stroke-linecap="round" fill="none"/><path d="${legs}" stroke="#fff" stroke-width="21" stroke-linecap="round" fill="none"/><circle cx="444" cy="412" r="15" fill="#FFD9B3" stroke="${INK}" stroke-width="5"/><circle cx="456" cy="510" r="15" fill="#FFD9B3" stroke="${INK}" stroke-width="5"/>`)}
  ${A('on', 1.95, '<path d="M120 548l-34 12M100 520H62M392 552l30 14" stroke="#F8F3E3" stroke-width="7" stroke-linecap="round"/>')}
  <g transform="translate(226 398)">${A('ascend', 2.5, soul, '0 0')}</g>
  ${[[470, 496, 12, '#2C7F8A'], [520, 520, -14, '#C63A28'], [585, 500, 8, '#B06A0C'], [645, 522, -8, '#8A5BA8'], [60, 420, -20, '#C63A28'], [84, 372, 16, '#2C7F8A']].map(([x, y, a, c], i) => `<g transform="translate(${x} ${y}) rotate(${a})">${A('toss', .15 + i * .22, `<rect x="-19" y="-26" width="38" height="52" rx="6" fill="#FBFCF7" stroke="${INK}" stroke-width="5"/><rect x="-16.5" y="10" width="33" height="13" fill="${c}"/><path d="M-9 -12h18M-9 -3h18" stroke="${c}" stroke-width="4"/>`, '0 0', `--x:${270 - x}px;--y:${380 - y}px`)}</g>`).join('')}`);
}

/* 성공: 그릇이 하나씩 차려지고 미역 님이 잠든다. t = 남은 미역(인분) */
export function feast(t) {
  const best = t === 4, n = Math.min(4, t), extra = Math.min(6, Math.max(0, t - 4));
  const bowl = (x, y, s, on) => `<g transform="translate(${x} ${y}) scale(${s})">${on ? '<path class="steam" d="M-26-54q-14-16 0-32t0-32M4-58q-14-16 0-32t0-32M34-54q-14-16 0-32t0-32" stroke="#fff" stroke-opacity=".75" stroke-width="7" fill="none" stroke-linecap="round"/>' : ''}<ellipse cx="0" cy="66" rx="58" ry="10" fill="#000" opacity=".25"/><path d="M-84-22Q-76 62-30 66H30Q76 62 84-22Z" fill="#F9F6EA" stroke="${INK}" stroke-width="6"/><path d="M-78 4Q0 34 78 4L74 20Q0 50-74 20Z" fill="#3E8FA0"/><ellipse cx="0" cy="-22" rx="84" ry="22" fill="${on ? '#CFE5B4' : '#E7E0CC'}" stroke="${INK}" stroke-width="6"/>${on ? ribbon([[-56, -20], [-24, -34], [8, -14], [52, -26]], { w: 13, r: 6, sw: 3 }) + ribbon([[-30, -12], [4, -6], [34, -14]], { w: 9, r: 4, sw: 2.5, fill: 'kC' }) : '<path d="M-40-20q40 14 80 0" stroke="#C9BF9F" stroke-width="4" fill="none"/>'}</g>`;
  const spot = [[150, 320, .78], [490, 320, .78], [240, 420, .95], [400, 420, .95]];
  const rays = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.2832, b = a + .2; return `M320 190L${f1(320 + 460 * Math.cos(a))} ${f1(190 + 460 * Math.sin(a))}L${f1(320 + 460 * Math.cos(b))} ${f1(190 + 460 * Math.sin(b))}Z`; }).join('');
  const conf = Array.from({ length: 16 }, (_, i) => A('confetti', 2 + i % 5 * .16, `<rect x="${24 + i * 39}" y="-30" width="13" height="20" rx="3" fill="${['#F2C23E', '#E2654A', '#7CC8E0', '#8FD09A'][i % 4]}"/>`, `${30 + i * 39}px -20px`, `--r:${i % 2 ? 540 : -400}deg;--y:${470 + i % 4 * 40}px`)).join('');
  return scene(640, 620, `${n}그릇이 차려진 밥상`, `<g transform="translate(0 80)">${best ? '<radialGradient id="rayG" gradientUnits="userSpaceOnUse" cx="320" cy="190" r="450"><stop offset=".2" stop-color="#F7C63F" stop-opacity=".5"/><stop offset="1" stop-color="#F7C63F" stop-opacity="0"/></radialGradient>' + A('on', 1.9, `<path class="rays" d="${rays}" fill="url(#rayG)"/>`) : ''}<ellipse cx="320" cy="396" rx="300" ry="112" fill="#0D2B22" opacity=".3"/>
  <g transform="translate(158 -92) scale(1.02)">${blob(t < 4 ? [[0, 2], [1.7, 1]] : [[0, 2], [1.3, 1], [2, 0]])}</g>
  <ellipse cx="320" cy="376" rx="300" ry="110" fill="#B97A3E" stroke="${INK}" stroke-width="7"/><ellipse cx="320" cy="368" rx="278" ry="96" fill="#D89A55"/><path d="M86 350q120-34 250-22M120 410q180 40 380-6M300 366q100-14 210 4" stroke="#A86A30" stroke-width="5" fill="none" opacity=".6"/>
  ${spot.map(([x, y, s], i) => A('drop', .2 + i * .32, i < n ? bowl(x, y, s, true) : `<g class="wobble" style="--d:${1.6 + i * .15}s;transform-origin:${x}px ${y + 50}px">${bowl(x, y, s, false)}</g>`)).join('')}
  ${Array.from({ length: extra }, (_, i) => A('drop', 1.7 + i * .2, bowl(i % 2 ? 594 : 46, 356 - (i >> 1) * 42, .5, true))).join('')}
  ${t >= 4 ? ['420 150 34', '462 104 44', '514 50 56'].map((v, i) => { const [x, y, z] = v.split(' '); return A('on', 2.2 + i * .3, `<text class="zz" x="${x}" y="${y}" font-family="Bagel Fat One" font-size="${z}" fill="#fff" stroke="${INK}" stroke-width="7" paint-order="stroke" stroke-linejoin="round">Z</text>`); }).join('') : ''}${best ? conf : ''}</g>`);
}
