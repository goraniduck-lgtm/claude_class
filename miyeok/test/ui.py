# 화면 검사: 가짜 서버로 4명이 한 판 + 크기별 화면. python3 test/ui.py
import subprocess,sys,time,os
from playwright.sync_api import sync_playwright
os.makedirs('/tmp/shots',exist_ok=True)
srv=subprocess.Popen([sys.executable,'-m','http.server','8123','-d',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))],stderr=subprocess.DEVNULL); time.sleep(.7)
U='http://localhost:8123/?localnet&as='; errs=[]
BOT="()=>{const S=__S,E=__E,m=E.botMove(S.g);return m}"
def turn(p):
    m=p.evaluate(BOT)
    if m.get('draw') or m.get('quit'): p.click('.btn[data-a=draw]' if m.get('draw') else '[data-a=quit]'); return
    if m.get('pass'): p.click('[data-a=pass]'); return
    p.click(f"[data-a=card][data-c='{m['card']}']")
    for i in m['eat']+m['drain']: p.click(f"[data-a=tile][data-i='{i}']")
    p.click('[data-a=play]')
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome'); cx=b.new_context(viewport={'width':1280,'height':800})
    ps=[]
    for a in 'ABCD':
        p=cx.new_page(); p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); p.goto(U+a); p.fill('#nm','요리사'+a); ps.append(p)
    ps[0].wait_for_timeout(400); ps[0].screenshot(path='/tmp/shots/home.png')
    ps[0].click('[data-a=make]'); ps[0].wait_for_selector('.code'); code=ps[0].inner_text('.code')
    for p in ps[1:]: p.click('[data-a=askjoin]'); p.fill('#cd',code); p.click('.box [data-a=join]'); p.wait_for_selector('.code')
    ps[0].wait_for_timeout(200); ps[0].screenshot(path='/tmp/shots/lobby.png'); ps[0].click('[data-a=start]')
    for p in ps: p.wait_for_selector('.board'); p.wait_for_selector('.soak'); p.click('[data-a=skip]'); p.wait_for_selector('.soak',state='detached')
    n=0; done=set()
    while n<120:
        g=ps[0].evaluate('()=>({t:__S.g.turn,e:__S.g.end,c:__S.g.count,o:__S.room.game.order,ph:__S.g.phase,s:__S.g.step,v:__S.key})')
        if g['e']: break
        cur=next(p for p in ps if p.evaluate('()=>__S.pid')==g['o'][g['t']])
        if n==1: ps[1].click('[data-a=sig][data-i="0"]')
        if n>=2 and g['s']=='play' and 'shot' not in done and not cur.evaluate('()=>__S.g.jam'):
            done.add('shot')
            ps[0].wait_for_timeout(1300)
            m=cur.evaluate(BOT); cur.click(f"[data-a=card][data-c='{m['card']}']"); 
            for i in m['eat']: cur.click(f"[data-a=tile][data-i='{i}']")
            cur.screenshot(path='/tmp/shots/turn.png'); cur.click(f"[data-a=card][data-c='{m['card']}']")
        if n>=5 and 'reload' not in done:
            done.add('reload')
            cur.reload(); cur.wait_for_selector('.board') # 새로고침 복귀
        turn(cur); n+=1
        for p in ps: p.wait_for_function(f'()=>__S.g&&__S.key>{g["v"]}')
    print('4인 한 판:',n,'턴',g['e']); 
    s={p.evaluate('()=>JSON.stringify(__S.g)') for p in ps}; assert len(s)==1
    ps[0].bring_to_front(); ps[0].wait_for_timeout(2600); ps[0].screenshot(path='/tmp/shots/end.png')
    host=ps[0]; host.click('[data-a=again]'); host.wait_for_function('()=>__S.g.count===0'); host.wait_for_selector('.soak'); [q.wait_for_selector('.soak',state='detached') for q in ps]; 
    for nm,w,h in [('r_phone',360,640),('r_phone_l',740,360),('r_small',1024,600),('r_tab',800,1280)]:
        q=next(p for p in ps if p.evaluate('()=>__S.pid===__S.room.game.order[__S.g.turn]')); q.bring_to_front(); q.set_viewport_size({'width':w,'height':h}); q.click('[data-a=card]:not(.bad)'); q.wait_for_timeout(300); q.screenshot(path=f'/tmp/shots/{nm}.png'); print(nm,h,q.evaluate("()=>['.board','.act','.sig'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().bottom))")); q.click('[data-a=card].sel')
    # 자리 비움 → 대신 내기
    t=host.evaluate('()=>__S.room.game.order[__S.g.turn]'); cur=next(p for p in ps if p.evaluate('()=>__S.pid')==t); oth=next(p for p in ps if p is not cur)
    cur.close(); oth.wait_for_selector('[data-a=bot]'); oth.click('[data-a=bot]'); oth.wait_for_function('()=>__S.g.count===1'); print('대신 내기 OK')
    for nm,w,h in [('p_tab',800,1280),('l_tab',1280,720),('phone',360,680),('phone2',412,860),('l_small',900,560),('phone_l',740,360)]:
        c=b.new_context(viewport={'width':w,'height':h}); p=c.new_page(); p.on('pageerror',lambda e:errs.append(str(e))); p.goto(U+'L'); p.screenshot(path=f'/tmp/shots/{nm}_home.png')
        p.click('[data-a=asklocal]'); p.click('[data-a=local][data-n="2"]'); p.click('[data-a=skip]'); p.wait_for_selector('.soak',state='detached'); p.click('[data-a=uncover]')
        cs=p.query_selector_all('[data-a=card]:not(.bad)'); cs[0].click(); p.wait_for_timeout(150); p.screenshot(path=f'/tmp/shots/{nm}.png')
        print(nm,p.evaluate("()=>{const r=s=>{const b=document.querySelector(s).getBoundingClientRect();return [b.top,b.bottom,b.width].map(Math.round)};return {board:r('.board'),play:r('.act'),cards:r('.cards'),h:innerHeight,ow:document.documentElement.scrollWidth}}"))
        c.close()
    # 어두워지는 단계
    c=b.new_context(viewport={'width':1280,'height':800}); p=c.new_page(); p.goto(U+'Z'); p.click('[data-a=asklocal]'); p.click('[data-a=level][data-k=hot]'); p.screenshot(path='/tmp/shots/seg.png'); p.click('[data-a=local][data-n="1"]'); p.click('[data-a=skip]'); p.wait_for_selector('.soak',state='detached')
    p.evaluate("()=>{const S=__S,g=S.g;g.cells=g.cells.map(v=>v>10&&v<14?v+1:v);for(const i of __E.front(g.cells)){if(__E.total(g.cells)<g.limit-4)g.cells[i]+=10};let k=0;g.cells=g.cells.map(v=>v===14&&k++<2?15:v)}"); p.click('[data-a=card]'); p.wait_for_timeout(1500); p.screenshot(path='/tmp/shots/dread.png'); print('미역',p.inner_text('.amt'))
finally: srv.kill()
print('오류',errs)
