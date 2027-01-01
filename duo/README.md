# 둘이 한 판 (duo/)

떨어져 있는 두 사람이 링크나 네 자리 코드로 만나 하는 1대1 보드게임 모음.
방학 동안 교사와 친구가 먼저 해 보고, 괜찮은 게임만 학생에게 공개한다. 그래서 첫 화면 `index.html`(우리 반 수업 놀이터)에는 아직 링크를 넣지 않는다.

- **담벼락** 길을 막으며 건너편에 먼저 닿기 · **도깨비 속셈** 정체를 숨기는 심리전 · **탈춤 대결** 이동 카드를 주고받는 수 싸움 · **네 등 잇기** 상대가 고른 등으로 4목 · **돌탑 오르기** 쌓고 3층에 오르기. 이름·그림·이동 카드는 모두 자체 제작.
- 새 게임은 `games/`에 규칙(`*-engine.js`)과 화면을 더하고 `app.js`의 `GAMES`, `art.js`의 `ICON`에 등록한다.
- 도깨비 속셈의 정체는 화면에만 가려져 있고 서버 값에는 들어 있다(개발자 도구를 열면 볼 수 있음).
- 게임 모듈이 내놓을 것: `id, name, lead, rules, init(first), play(s, seat, move), mount(el, pad, ctx), stock(s, seat), done(s, won)`, 동시에 두는 단계가 있으면 `active(s, seat)`
  (`play`는 둘 수 없는 수면 `null`, 끝나면 `s.end = { win, why }`, 비기면 win = -1)
- 방은 한 판 뒤 둘 다 '한 판 더'를 누르면 선공을 바꿔 이어진다. 별점·메모·승패·시간은 기록장(`duel/books/{12자리}`)에 쌓인다.
- 시간은 한 수마다 최대 3분까지만 더한다(중간에 나갔다 와도 부풀지 않게).

Firebase 규칙에 필요한 칸:

    "duel": {
      "rooms": { "$code": { ".read": true, ".write": true, ".validate": "$code.matches(/^[0-9]{4}$/)" } },
      "books": { "$book": { ".read": true, ".write": true, ".validate": "$book.matches(/^[a-z0-9]{12}$/)" } }
    }

시험: `node duo/test/wall.mjs`, `node duo/test/rules.mjs`, `python3 duo/test/ui.py`
