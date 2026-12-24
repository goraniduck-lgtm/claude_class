/* 졌을 때의 사연. 모두의 화면에 같은 글이 나오도록 판 상태로 고른다 */
import * as E from './engine.js?10';
import { house, menuOut, worn } from './art.js?10';

export function defeat(g, whose) {
  const t = E.total(g.cells), seed = g.count + g.cells.reduce((a, v) => a + v, 0), pick = a => a[seed % a.length], hand = g.hands[g.turn];
  if (g.end === 'over') return {
    art: house(), kind: 'news', head: '긴급 속보', title: '미역이 집을 삼켰다',
    line: pick(['한 주택이 미역에 잠겼습니다. 이웃 주민은 “그래도 냄새는 좋았다”고 전했습니다.', '전문가들은 “50인분은 50명이 먹는 양”이라고 밝혔습니다.', '미역 측은 “이제 여기가 내 집”이라며 현관 비밀번호를 바꿨습니다.', '집주인은 “조금만 넣었다”는 말만 되풀이하고 있습니다.']),
    why: `미역이 ${t}까지 불어서 한계 ${g.limit}에 닿았어요.`,
  };
  if (g.end === 'cards') return {
    art: worn(), kind: 'log', head: '주방 일지, 마지막 장', title: '요리사 전원 탈진',
    line: pick(['재료 소진. 체력 소진. 미역만 소진 안 됨.', '카드를 다 냈다. 미역은 아직 쌩쌩하다. 혹시 먹히는 쪽은 우리였나?', '오늘의 교훈: 봉지 뒷면을 읽자.', '눈을 감으면 미역이 보인다. 눈을 떠도 미역이 보인다.']),
    why: `카드를 모두 썼는데 미역이 ${t} 남았어요.`,
  };
  const d = g.last, dish = E.DISHES[d], share = d === 3, again = hand.length && hand.every(c => E.dishOf(c) === d);
  if (again) return {
    art: menuOut(d, share ? '또 준다고?' : `또 ${dish}?`), kind: 'review', head: share ? '이웃 후기' : '손님 리뷰', title: '메뉴 고갈의 밤',
    line: pick(share
      ? ['아침에도 미역을 받았는데 저녁에 또 오셨어요. 이제 벨이 울리면 불을 끕니다.', '우리 집 냉장고도 미역입니다. 제발 그만 나눠 주세요.', '따뜻한 이웃인 줄 알았는데 미역이었다.']
      : [`${dish} 다음이 또 ${dish}. 사장님, 메뉴판이 한 줄인가요?`, `앞접시도 ${dish}, 후식도 ${dish}이었어요. 물을 달라니까 미역을 불리던 물을 주셨습니다.`, `아침에 ${dish}, 점심에 ${dish}. 저녁은 무서워서 안 갔습니다.`]),
    why: `${whose} 손패가 모두 방금 나온 ${dish}이었어요.`,
  };
  return {
    art: menuOut(d, '이걸로?'), kind: 'review', head: '손님 리뷰', title: '젓가락이 모자란 밤',
    line: pick(['미역이 너무 커서 그릇에 안 담겼어요. 양이 많은 게 아니라 그냥 큽니다.', '젓가락으로 집으려다 제가 끌려갈 뻔했습니다.', '한 입 크기라더니, 미역이 저를 한 입에 먹을 크기였어요.']),
    why: hand.length ? `${whose} 손패로는 덜어낼 수 있는 미역이 없었어요.` : `${whose} 손패가 다 떨어졌어요.`,
  };
}
