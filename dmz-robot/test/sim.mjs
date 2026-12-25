import * as E from '../engine.js';
import assert from 'assert';
for (const c of ['RRUU','RURUR']) for (let o=0;o<8;o++) assert.equal(new Set(E.path(40,c,o).cells).size, c.length);
let fin={},sc=[],band=[],ms=0;
for (let g=0; g<300; g++) { const cards=E.cardsFor(g); assert(cards.length>=E.TURNS+E.COUNTS.solar);
  const s=E.bot(g*4+1,cards); fin[s.fin]=(fin[s.fin]||0)+1; sc.push(s.score);
  // 무작위로 둬도 규칙이 깨지지 않는지 + 다시 만들기 일치
  const r=E.rng(g), mv={}, a=E.init(g); const m0=a.item.filter(i=>i&&i.k==='mine').length; assert.equal(m0,4+E.hiddenOf(g));
  for(let t=1;!a.fin;t++){ let o='w'; for(let k=0;k<20;k++){const q=Math.floor(r()*8); if(E.path(a.pos,cards[t-1],q).ok){o=q;break;}} mv['t'+t]=o; E.play(a,cards[t-1],o); assert(t<=17);}
  const b=E.replay(g,cards,mv,17); assert.deepEqual([a.score,a.pos,a.fin,a.weed],[b.score,b.pos,b.fin,b.weed]); }
for (let g=0; g<20; g++) { const cards=E.cardsFor(g), t0=performance.now(), k=E.fairSeeds(25,cards,g); ms+=performance.now()-t0; assert.equal(new Set(k).size,25); const v=k.map(x=>E.bot(x,cards).score); band.push(Math.max(...v)-Math.min(...v)); }
sc.sort((a,b)=>a-b); const w=[0,1,2,3].map(()=>0);
console.log(fin,'점수 최저/중간/최고',sc[0],sc[150],sc[299],'| 25명 지도 점수차',Math.min(...band),Math.max(...band),'| 배정',Math.round(ms/20)+'ms');
let rf={},rs=0;for(let g=0;g<500;g++){const cards=E.cardsFor(g),a=E.init(g*4+1),r=E.rng(g+9);for(let t=1;!a.fin;t++){const ok=[...Array(8).keys()].filter(o=>{const p=E.preview(a,cards[t-1],o);return p.ok&&p.warn!=='boom'});E.play(a,cards[t-1],ok.length?ok[Math.floor(r()*ok.length)]:'w');}rf[a.fin]=(rf[a.fin]||0)+1;rs+=a.score}
console.log('숫자를 안 보고 막 두면',rf,'평균',(rs/500).toFixed(1));
