# 둘이 한 판 (duo/)

떨어져 있는 두 사람이 링크나 네 자리 코드로 만나 하는 1대1 보드게임 모음.
방학 동안 교사와 친구가 먼저 해 보고, 괜찮은 게임만 학생에게 공개한다. 그래서 첫 화면 `index.html`(우리 반 수업 놀이터)에는 아직 링크를 넣지 않는다.

- 게임 1: **담벼락** — 한 칸 가거나 담을 쌓아 상대 길을 막고, 건너편에 먼저 닿으면 이긴다. (이름·그림은 자체 제작)
- 다음 후보: 정체 숨기기 게임, 이동 카드 게임. `games/`에 파일을 더하고 `app.js`의 `GAMES`에 등록한다.
- 게임 모듈이 내놓을 것: `id, name, lead, rules, init(first), play(s, seat, move), mount(el, ctx)`
  (`play`는 둘 수 없는 수면 `null`, 끝나면 `s.end = { win, why }`)
- 방은 한 판 뒤 둘 다 '한 판 더'를 누르면 선공을 바꿔 이어진다. 별점·메모·승패·시간은 기록장(`duel/books/{12자리}`)에 쌓인다.
- 시간은 한 수마다 최대 3분까지만 더한다(중간에 나갔다 와도 부풀지 않게).

Firebase 규칙에 필요한 칸:

    "duel": {
      "rooms": { "$code": { ".read": true, ".write": true, ".validate": "$code.matches(/^[0-9]{4}$/)" } },
      "books": { "$book": { ".read": true, ".write": true, ".validate": "$book.matches(/^[a-z0-9]{12}$/)" } }
    }

시험: `node duo/test/wall.mjs`, `python3 duo/test/ui.py`
