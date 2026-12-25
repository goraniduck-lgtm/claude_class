export const ANIMAL = { goral: '산양', crane: '두루미', wildcat: '삵', otter: '수달', deer: '고라니' };
export const TRASH = ['녹슨 깡통', '낡은 철조망', '페트병'];
const L = {
  goral: ['다리가 끼어서 꼼짝 못 했어. 고마워!', '바위에서 미끄러졌는데 살았다!', '휴, 이제 절벽 위 우리 집에 갈 수 있겠어.'],
  crane: ['뚜루루! 날개가 걸렸는데 풀어 줘서 고마워!', '겨울을 나러 왔다가 다칠 뻔했어.', '덕분에 다시 날 수 있어!'],
  wildcat: ['캬옹! …아, 도와주러 온 거구나?', '덫에 걸려서 무서웠어. 고마워.', '흥, 나 혼자서도… 아니야, 고마워.'],
  otter: ['그물에 꼬리가 감겼었어. 이제 헤엄칠래!', '첨벙! 역시 물속이 최고야.', '고마워! 물고기 한 마리 줄까?'],
  deer: ['꺄아악! …놀라서 소리 질렀어. 고마워!', '길을 잃고 떨고 있었어. 와 줘서 다행이야.', '이 송곳니, 무섭지 않지? 난 풀만 먹어.'],
  trio: ['세 종류나 구했어! 동물 친구들이 고맙대!', '산에서도 물에서도 고맙다는 소리가 들려!', '구조 대장이라고 불러 줘!'],
  defuse: ['휴… 해체 성공! 이제 안전한 땅이야.', '조심조심… 됐다! 하나 줄었어.', '삐빅! 위험 신호가 사라졌습니다.', '딱 맞춰 멈췄어! 해체 완료!'],
  weed: ['으악, 내가 다 덮을 수 있었는데!', '뿌리까지 뽑히다니, 분하다!', '더 뻗어 나가려고 했는데…', '여기 원래 살던 풀들이 좋아하겠네. 쳇!'],
  trash: ['{x} 수거 완료!', '{x}, 여기 있으면 안 되지!', '{x} 발견! 깨끗하게 치웠어.'],
  trash3: ['수거함이 꽉 찼다! 청소 보너스!', '반짝반짝! 땅이 숨을 쉬는 것 같아.', '쓰레기 세 개를 모았어. 보너스!'],
  nest: ['뜸뜸! 거긴 우리 알이 있는 곳이야!', '조심해! 알이 깨질 뻔했잖아!', '여기는 우리 집이야. 저리 가!'],
  flower: ['아야! 여기서만 겨우 살고 있는데…', '밟지 마! 난 아주 드문 꽃이야.', '내 꽃잎이… 다음엔 돌아가 줘.'],
  mud: ['철퍽! 진흙에 빠져서 더는 못 가.', '바퀴가 헛돌아! 이번엔 여기까지.', '으, 끈적끈적해. 다음 턴에 나가자.'],
  solar: ['햇빛 충전 완료! 한 턴 더 갈 수 있어!', '따뜻하다… 배터리가 늘었어!', '찌릿! 힘이 솟는다!'],
  boom: ['치직… 통신이… 끊긴다…', '콰앙! …숫자를 더 잘 볼걸…', '삐— 신호 없음. 탐사를 마칩니다.'],
  home: ['탐사 완료! 무사히 돌아왔습니다.', '기지 도착! 역시 집이 최고야.', '임무 끝! 충전하러 갈게.'],
  battery: ['배터리가 다 됐어. 탐사는 여기까지!', '전원이 꺼집니다… 수고했어!', '열심히 달렸다! 이제 쉴 시간.'],
  left: ['못 뽑은 외래 식물 {n}개가 남아서 점수가 깎였어.', '남은 외래 식물이 {n}개나 돼. 다음엔 더 뽑자!'],
};
const who = { trio: '구조 로봇', defuse: '로봇', trash: '로봇', trash3: '로봇', mud: '로봇', solar: '로봇', boom: '로봇', home: '로봇', battery: '로봇', left: '로봇', weed: '가시박', nest: '뜸부기', flower: '금강초롱꽃' };
const title = { animal: '동물 구조!', trio: '세 종류 구조 보너스!', defuse: '지뢰 해체!', weed: '외래 식물 제거!', trash: '청소!', trash3: '청소 보너스!', nest: '둥지를 밟았어요', flower: '희귀 식물을 밟았어요', mud: '진흙에 빠졌어요', solar: '배터리 +1', boom: '지뢰 폭발!', home: '기지 귀환!', battery: '배터리 끝', left: '남은 외래 식물' };
const art = { trio: 'robotJoy', defuse: 'mineSafe', weed: 'weed', trash3: 'robotJoy', nest: 'nest', flower: 'flower', mud: 'mud', solar: 'solar', boom: 'robotDead', home: 'robotJoy', battery: 'robot', left: 'weed' };
let prev = '';
export function scene(e) {
  const key = e.t === 'animal' ? e.s : e.t, list = L[key]; if (!list) return null;
  let s; do s = list[Math.floor(Math.random() * list.length)]; while (s === prev && list.length > 1); prev = s;
  return { art: e.t === 'animal' ? e.s : e.t === 'trash' ? 'trash' + e.s : art[e.t], who: e.t === 'animal' ? ANIMAL[e.s] : who[e.t], title: title[e.t], say: s.replace('{x}', TRASH[e.s]).replace('{n}', e.n), pts: e.pts, bad: e.pts < 0 || e.t === 'boom' };
}
const news = { animal: n => `${n}, 다친 동물을 구했어요!`, trio: n => `${n}, 동물 세 종류 구조!`, defuse: n => `${n}, 지뢰 해체 성공!`, trash3: n => `${n}, 청소 보너스!`, nest: n => `${n}, 뜸부기 둥지를 밟았어요!`, flower: n => `${n}, 희귀 식물을 밟았어요!`, boom: n => `${n}, 지뢰 폭발! 통신 끊김!`, home: n => `${n}, 기지로 무사히 귀환!` };
export const newsOf = (name, evs) => evs.filter(e => news[e.t]).map(e => ({ t: e.t, msg: e.t === 'animal' ? `${name}, ${ANIMAL[e.s]} 구조!` : news[e.t](name) }));
