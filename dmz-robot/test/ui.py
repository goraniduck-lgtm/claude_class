import http.server,threading,sys,time,random
from playwright.sync_api import sync_playwright as P
class Q(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a):super().__init__(*a,directory=__file__.rsplit('/dmz-robot',1)[0])
  def log_message(s,*a):0
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=sv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{sv.server_port}/dmz-robot/';errs=[]
with P() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800})
  def pg(u,w=1280,h=800):
    g=c.new_page();g.set_viewport_size({'width':w,'height':h});g.on('pageerror',lambda e:errs.append(str(e)));g.goto(U+u);return g
  s=pg('?localnet&as=solo');s.screenshot(path='/tmp/s0.png');s.click('text=탐사 방법');s.screenshot(path='/tmp/s1.png');s.click('text=알겠어요');s.click('text=혼자 연습하기');s.wait_for_selector('.board');s.screenshot(path='/tmp/s2.png')
  # 뒤집기 = 보이는 모양의 좌우 뒤집기
  print('flip',s.evaluate("""async()=>{const E=await import('./engine.js');let bad=0;for(const c of ['RRU','RURUR','RUU'])for(let o=0;o<8;o++){__G().cards[0]=c;__G().o=o;const a=JSON.stringify(E.steps(c,o).map(([x,y])=>[-x||0,y||0]));document.querySelector('[data-g=f]').click();const b=JSON.stringify(E.steps(c,__G().o).map(([x,y])=>[x||0,y||0]));if(a!==b)bad++}return bad}"""))
  shot=0
  for t in range(40):
    if s.query_selector('.fin'):break
    s.evaluate("""async()=>{const E=await import('./engine.js');const g=__G();if(g.busy||g.S.fin)return;let k=[...Array(8).keys()].filter(o=>{const p=E.preview(g.S,g.cards[g.S.turn-1],o);return p.ok&&p.warn!='boom'});g.o=k[Math.floor(Math.random()*k.length)]??0;document.querySelector('[data-g=f]').click();document.querySelector('[data-g=f]').click();document.querySelector(k.length?'[data-g=go]':'[data-g=w]').click()}""")
    for i in range(60):
      if s.query_selector('#pop.show'):
        if shot<2: time.sleep(.25);s.screenshot(path=f'/tmp/pop{shot}.png');shot+=1
        try:s.click('#pop',timeout=300)
        except Exception:pass
      if s.evaluate("!__G().busy"):break
      time.sleep(.1)
    if t==4:s.screenshot(path='/tmp/s3.png')
  s.wait_for_selector('.fin',timeout=9000);s.screenshot(path='/tmp/s4.png');s.close()
  tv=pg('tv.html?localnet&as=tv',1366,768);tv.wait_for_selector('.code');code=tv.inner_text('.code');NP=4
  st=[]
  for i in range(NP):
    g=pg(f'?localnet&as=s{i}&code={code}');g.wait_for_selector('.chip');
    if i==0:g.screenshot(path='/tmp/n0.png')
    g.locator('.chip').first.click();g.click('text=출동 준비');g.wait_for_selector('text=출동 준비 끝');st.append(g)
  # 25명 채우기(가짜 학생 21명)
  tv.evaluate("""async()=>{const n=await (await import('./net.js')).getNet();const c=document.querySelector('.code').textContent;for(let i=0;i<21;i++)await n.set('dmzRobot/rooms/'+c+'/players/f'+i,{name:['하늘다람쥐','재두루미','수달','사향노루','삵','반달곰'][i%6]+(i>5?i:'')+'로봇',joinedAt:i+1,online:true})}""")
  time.sleep(.5);tv.screenshot(path='/tmp/t0.png');tv.click('[data-a=start]')
  for g in st:g.wait_for_selector('.board',timeout=9000)
  t0=time.time();snap=0;re=0
  while time.time()-t0<200 and not tv.query_selector('.res'):
    tv.evaluate("""async()=>{const n=await (await import('./net.js')).getNet(),E=await import('./engine.js');const c=document.querySelector('.code')?.textContent||document.querySelector('.mini')?.textContent.slice(3);if(!c)return;const r='dmzRobot/rooms/'+c,m=await n.get(r+'/meta'),P=await n.get(r+'/players');if(m.status!='play')return;const cs=E.cardsFor(m.seed),u={};for(const k in P)if(k[0]=='f'&&P[k].map){const s=E.replay(P[k].map,cs,P[k].moves,m.turn);if(s.fin||s.turn>m.turn)continue;const a=[...Array(8).keys()].filter(o=>{const p=E.preview(s,cs[s.turn-1],o);return p.ok&&p.warn!='boom'});u[k+'/moves/t'+m.turn]=a.length?a[Math.floor(Math.random()*a.length)]:'w'}if(Object.keys(u).length)await n.update(r+'/players',u)}""")
    for i,g in enumerate(st):
      if i==3 and snap==1: continue   # 한 명은 한 턴 안 내고 버티기
      g.evaluate("""async()=>{const p=document.querySelector('#pop.show');if(p)p.click();const E=await import('./engine.js');const g=__G();if(!g||!g.S||g.busy||g.S.fin||g.view!='play'||g.S.turn!=g.meta.turn)return;const k=[...Array(8).keys()].filter(o=>{const p=E.preview(g.S,g.cards[g.S.turn-1],o);return p.ok&&p.warn!='boom'});g.o=k[Math.floor(Math.random()*k.length)]??0;document.querySelector('[data-g=f]').click();document.querySelector('[data-g=f]').click();document.querySelector(k.length?'[data-g=go]':'[data-g=w]').click()}""")
    tn=tv.query_selector('#tn');T=tn.inner_text() if tn else ''
    if T.startswith('5') and snap==0:time.sleep(1.2);tv.screenshot(path='/tmp/t1.png');st[0].screenshot(path='/tmp/n1.png');snap=2
    if T.startswith('7') and not re:st[1].reload();st[1].wait_for_selector('.board,.fin');re=1;tv.reload();tv.wait_for_selector('.ops')
    time.sleep(.15)
  print('끝',round(time.time()-t0),'s',T);tv.wait_for_selector('.res',timeout=20000);time.sleep(.6);tv.screenshot(path='/tmp/t2.png');time.sleep(3)
  st[0].screenshot(path='/tmp/n2.png')
  sc=[g.inner_text('.total') for g in st if g.query_selector('.total')];print(sc);tv.click('[data-a=again]');time.sleep(.8);print('다시',[g.evaluate("__G()&&__G().view") for g in st],tv.query_selector('.lob') is not None)
  g=pg('?localnet&as=z',800,1280);g.click('text=혼자 연습하기');g.wait_for_selector('.board');g.screenshot(path='/tmp/p1.png')
  g=pg('?localnet&as=z',1024,600);g.click('text=혼자 연습하기');g.wait_for_selector('.board');g.screenshot(path='/tmp/p2.png')
  print('오류',errs)
