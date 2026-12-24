/* 그림은 모두 SVG로 직접 그림 */
const frond = (x, h, w, lean, c) => `<path d="M${x} 200 C${x - w} ${200 - h * .3},${x + w + lean * .4} ${200 - h * .55},${x + lean} ${200 - h} C${x + w * 1.7 + lean} ${200 - h * .6},${x + w * .4} ${200 - h * .3},${x + w * 1.3} 200Z" fill="${c}"/>`;
/* 말린 미역 님. open: 0(잠듦)~3(각성) */
export function eye(cx, cy, r, open) {
  const h = [.07, .3, .6, .95][open];
  return `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * .8}" fill="#10281c"/>` + (open ? `<ellipse cx="${cx}" cy="${cy}" rx="${r * .9}" ry="${r * .72 * h}" fill="#F5D65B"/><ellipse cx="${cx}" cy="${cy}" rx="${r * .16}" ry="${r * .68 * h}" fill="#131b17"/>` : `<path d="M${cx - r * .75} ${cy} q${r * .75} ${r * .5} ${r * 1.5} 0" stroke="#7fb08f" stroke-width="${r * .12}" fill="none" stroke-linecap="round"/>`);
}
export function monster(open = 3, basin = true) {
  const g = '#1E4634', k = '#2F6A4B', l = '#478A62';
  return `<svg class="mon" viewBox="0 0 320 ${basin ? 300 : 210}" role="img" aria-label="대야에서 솟아오른 미역">
  ${frond(38, 120, 14, -26, k)}${frond(74, 165, 16, -18, g)}${frond(224, 168, 16, 26, g)}${frond(262, 118, 14, 32, k)}${frond(110, 192, 18, -10, l)}${frond(196, 188, 18, 18, l)}
  <path d="M84 206 C70 110,110 52,160 52 S250 110,236 206Z" fill="${g}"/>
  <path d="M104 206 C98 160,112 150,118 128 M216 206 C222 160,208 152,203 130 M160 206 V172" stroke="${l}" stroke-width="5" fill="none" stroke-linecap="round"/>
  ${eye(160, 116, 44, open)}${eye(112, 172, 13, Math.max(0, open - 1))}${eye(207, 176, 11, Math.max(0, open - 1))}
  ${basin ? `<path d="M18 200 H302 L272 284 Q268 296 254 296 H66 Q52 296 48 284Z" fill="#A8412F"/><path d="M40 262 H280 L274 280 H46Z" fill="#7A2A20"/><rect x="8" y="190" width="304" height="20" rx="10" fill="#C05440"/><path d="M96 210 q-5 38 -20 52 q-10 -26 2 -52Z M226 210 q2 26 14 36 q9 -16 2 -36Z" fill="${k}"/>` : ''}</svg>`;
}
const leaf = ['M50 92 C20 70,72 48,44 12 C86 42,46 66,64 92Z', 'M24 94 C4 66,44 44,20 10 C58 38,26 66,38 94Z M66 94 C52 68,88 48,70 14 C104 42,68 68,82 94Z', 'M14 96 C0 60,32 40,12 6 C46 36,20 66,30 96Z M46 96 C28 62,66 40,46 4 C82 36,50 66,62 96Z M76 96 C64 64,96 46,82 10 C112 42,80 68,92 96Z'];
export const seaTile = v => v === 4 ? `<svg viewBox="0 0 100 100"><path d="${leaf[2]}" fill="#1E4634"/><ellipse cx="50" cy="16" rx="20" ry="11" fill="#F5D65B"/><ellipse cx="50" cy="16" rx="3.6" ry="10" fill="#131b17"/></svg>` : `<svg viewBox="0 0 100 100"><path d="${leaf[v - 1]}" fill="#1E4634"/></svg>`;
export const waterTile = v => `<svg viewBox="0 0 100 100"><path d="M0 ${96 - v * 17} q12.5 -9 25 0 t25 0 t25 0 t25 0 V100 H0Z" fill="#7CC0C8"/></svg>`;
export const centerTile = open => `<svg viewBox="0 0 100 100"><path d="M8 92 Q2 40 26 14 Q34 30 48 6 Q62 28 76 12 Q98 44 92 92Z" fill="#10281c"/>${eye(50, 54, 36, open)}</svg>`;
export const dish = d => `<svg viewBox="0 0 80 62" aria-hidden="true">${[
  '<path d="M28 18q-6-6 0-14M42 18q-6-6 0-14M56 18q-6-6 0-14" stroke="#9BB8B4" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M8 26H74Q72 58 52 58H30Q10 58 8 26Z" fill="#2C7F8A"/><ellipse cx="41" cy="26" rx="33" ry="7" fill="#D9E9D9"/><path d="M20 26q8-6 14 0t14 0t12 0" stroke="#1E4634" stroke-width="5" fill="none"/>',
  '<ellipse cx="41" cy="46" rx="36" ry="11" fill="#E9E4DC"/><ellipse cx="41" cy="44" rx="28" ry="7" fill="#fff"/><path d="M18 42Q22 14 42 16T64 42Q42 50 18 42Z" fill="#2F6A4B"/><path d="M24 38q10-14 18-4t18-2M30 26q10-6 20 2" stroke="#CE3F34" stroke-width="5" fill="none" stroke-linecap="round"/>',
  '<path d="M56 38 L80 24" stroke="#5b4630" stroke-width="7" stroke-linecap="round"/><path d="M4 30H64Q62 54 46 54H22Q6 54 4 30Z" fill="#353B3A"/><path d="M10 30q8-14 16-4q8-16 16-2q8-10 16 6Z" fill="#2F6A4B"/><circle cx="22" cy="24" r="3" fill="#F2C23E"/><circle cx="42" cy="22" r="3" fill="#F2C23E"/>',
  '<path d="M26 22Q28 4 41 4T56 22" stroke="#6E418C" stroke-width="4" fill="none"/><path d="M12 20H70L66 58H16Z" fill="#8A5BA8"/><path d="M41 50C20 38 28 26 41 34C54 26 62 38 41 50Z" fill="#FBFCF7"/>'][d]}</svg>`;
