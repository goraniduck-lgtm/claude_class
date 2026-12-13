// 광산 게시판: 무한 도전 순위판 (나무 게시판에 붙인 쪽지 느낌)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 깬 스테이지 많은 순 → 모은 가치 많은 순 → 먼저 세운 기록 순
export function sortRanks(list) {
  return list
    .filter((e) => e && typeof e.stages === 'number' && typeof e.name === 'string')
    .sort((a, b) => b.stages - a.stages || b.total - a.total || a.at - b.at);
}

// opts: { load: async () => list, myId, teacher, remove: async (id) => void, sfx, note }
// 돌아가기를 누르면 resolve
export function showRanks(overlay, { load, myId, teacher = false, remove, sfx, note = '' }) {
  return new Promise((resolve) => {
    overlay.className = 'overlay';
    const frame = (body) => {
      overlay.innerHTML = `<div class="card rank-card">
        <div class="rank-sign">광산 게시판<small>무한 도전 순위</small></div>
        ${note ? `<p class="rank-note">${note}</p>` : ''}
        <div class="rank-body">${body}</div>
        <div class="row"><button class="big-btn" id="rkBack">돌아가기</button><button class="big-btn alt" id="rkReload">새로 보기</button></div>
      </div>`;
      overlay.querySelector('#rkBack').addEventListener('click', () => { sfx && sfx.tap(); resolve(); });
      overlay.querySelector('#rkReload').addEventListener('click', () => { sfx && sfx.tap(); go(); });
    };
    const go = async () => {
      frame('<p class="rank-empty">게시판을 불러오는 중…</p>');
      let list;
      try { list = sortRanks(await load()); } catch (e) {
        console.warn(e);
        frame('<p class="rank-empty">게시판에 연결하지 못했어요. 인터넷이 되는지 확인하고 새로 보기를 눌러요.</p>');
        return;
      }
      if (!list.length) { frame('<p class="rank-empty">아직 올라온 기록이 없어요. 첫 번째 주인공이 되어 봐요!</p>'); return; }
      let rank = 0, prev = null;
      const rows = list.map((e, k) => {
        if (!prev || e.stages !== prev.stages || e.total !== prev.total) rank = k + 1;
        prev = e;
        const medal = rank <= 3 ? ` m${rank}` : '';
        return `<li class="rank-row${medal}${e.id === myId ? ' me' : ''}">
          <span class="rk-no">${rank}</span>
          <span class="rk-name">${esc(e.name || '이름 없는 광부')}${e.id === myId ? '<em>나</em>' : ''}</span>
          <span class="rk-st"><b>${e.stages}</b>스테이지</span>
          <span class="rk-tot">${e.total}점</span>
          ${teacher ? `<button class="rk-del" data-id="${esc(e.id)}" aria-label="${esc(e.name)} 기록 지우기">지우기</button>` : ''}
        </li>`;
      }).join('');
      const mine = list.findIndex((e) => e.id === myId);
      const meLine = mine >= 0 ? `<p class="rank-me">내 순위: <b>${list.filter((e) => e.stages > list[mine].stages || (e.stages === list[mine].stages && e.total > list[mine].total)).length + 1}위</b> / ${list.length}명</p>` : '';
      frame(`${meLine}<ol class="rank-list">${rows}</ol>`);
      for (const b of overlay.querySelectorAll('.rk-del')) {
        b.addEventListener('click', async () => {
          b.disabled = true;
          try { await remove(b.dataset.id); } catch (e) { console.warn(e); }
          go();
        });
      }
    };
    go();
  });
}
