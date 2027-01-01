"""두 사람이 가짜 서버로 한 판을 끝까지 두어 본다. python3 duo/test/ui.py [사진 폴더]"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[2]; out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/duo'); out.mkdir(exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_port}/duo/?localnet&as='
with sync_playwright() as p:
    b = p.chromium.launch(); cx = b.new_context(viewport={'width': 390, 'height': 780}, has_touch=True); errs = []
    def page(u):
        g = cx.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); g.goto(u); return g
    def shot(g, n): g.wait_for_timeout(450); g.screenshot(path=str(out / f'{n}.png'), full_page=True)
    a = page(U + 'A'); shot(a, '1home'); a.click('[data-a=make]'); assert '닉네임' in a.inner_text('#toast')
    assert a.locator('.picks button').count() == 5; a.fill('#nm', '고라니'); a.click('[data-a=make]'); a.wait_for_selector('.num'); code = a.inner_text('.num'); shot(a, '2lobby')
    c = page(U + f'B&r={code}'); c.fill('#nm', '친구'); c.click('[data-a=join]'); c.wait_for_selector('.board'); a.wait_for_selector('.board')
    x = page(U + f'C&r={code}'); x.fill('#nm', '셋째'); x.click('[data-a=join]'); x.wait_for_timeout(200); assert '이미 두 사람' in x.inner_text('#toast'); x.close()
    assert a.locator('.hint').count() == 3 and c.locator('.hint').count() == 0
    shot(a, '3go')
    def hop(g, n=1):  # 앞(화면 위)으로 간다
        g.wait_for_selector('.hint'); hs = g.locator('.hint'); i = min(range(hs.count()), key=lambda k: hs.nth(k).bounding_box()['y']); hs.nth(i).click(); g.wait_for_timeout(120)
    hop(a)
    c.click('[data-m=wall]'); bb = c.locator('.board').bounding_box(); k = bb['width'] / 464
    at = lambda col, row: (bb['x'] + (12 + 45 + 50 * col) * k, bb['y'] + (12 + 45 + 50 * row) * k)
    c.mouse.click(*at(3, 1)); assert c.locator('.ghost .ok').count() == 1; shot(c, '4wall')
    t0 = c.locator('.ghost > g').get_attribute('transform'); c.mouse.click(*at(3, 1)); assert 'rotate' in c.locator('.ghost > g').get_attribute('transform') and 'rotate' not in t0, '다시 누르면 돈다'
    c.click('[data-m=turn]'); c.mouse.move(*at(3, 1)); c.mouse.down(); c.mouse.move(*at(5, 2)); c.mouse.up(); assert c.locator('.ghost > g').get_attribute('transform') != t0, '끌면 옮겨진다'
    c.click('[data-m=put]'); a.wait_for_selector('.walls .w1'); assert a.locator('.walls > g').count() == 1
    # 두 화면에서 담의 자리가 서로 180도 돌아간 곳인지
    f = lambda g: (lambda w, s: ((w['x'] + w['width'] / 2 - s['x']) / s['width'], (w['y'] + w['height'] / 2 - s['y']) / s['height']))(g.locator('.walls .w1').bounding_box(), g.locator('.board').bounding_box())
    a.wait_for_timeout(500); fa, fc = f(a), f(c); assert abs(fa[0] + fc[0] - 1) < .03 and abs(fa[1] + fc[1] - 1) < .03, (fa, fc)
    a.click('[data-m=wall]'); ab = a.locator('.board').bounding_box(); a.mouse.click(ab['x'] + fa[0] * ab['width'], ab['y'] + fa[1] * ab['height']); shot(a, '5bad'); assert a.locator('.say.no').count() == 1 and a.locator('[data-m=put]').is_disabled(); a.click('[data-m=go]')
    a.reload(); a.wait_for_selector('.hint'); assert a.locator('.walls > g').count() == 1, '새로고침해도 이어진다'
    for i in range(20):
        hop(a)
        if a.locator('.fin h2').count(): break
        # 상대는 옆으로만 왔다 갔다
        try: c.wait_for_selector('.hint', timeout=4000)
        except Exception: shot(a,'xa'); shot(c,'xc'); print(i, errs, a.inner_text('.table'), c.inner_text('.table')); raise
        hs = c.locator('.hint'); k2 = max(range(hs.count()), key=lambda j: hs.nth(j).bounding_box()['y']); hs.nth(k2).click(); c.wait_for_timeout(120)
    c.wait_for_selector('.fin h2'); assert '이겼어요!' == a.inner_text('.fin h2'); assert '고라니' in c.inner_text('.fin h2')
    a.click('[data-i="4"]'); a.fill('#memo', '<b>규칙이 쉬움</b>'); a.click('#rate [type=submit]'); shot(a, '6end')
    a.click('.again'); c.wait_for_timeout(200); assert '하자고' in c.inner_text('.agst'); c.click('[data-i="5"]'); c.click('#rate [type=submit]'); c.wait_for_timeout(100); c.click('.again')
    c.wait_for_selector('.hint'); a.wait_for_timeout(200); assert a.locator('.hint').count() == 0, '다음 판은 상대가 먼저'
    a.click('[data-a=resign]'); a.click('[data-a=resign2]'); c.wait_for_selector('.fin h2'); assert '이겼어요!' == c.inner_text('.fin h2')
    a.click('[data-a=leave]'); a.wait_for_selector('.home'); a.click('[data-a=book]'); a.wait_for_selector('.sum'); t = a.inner_text('.book'); assert '4.5' in t and '2판' in t and '<b>규칙이 쉬움</b>' in t and '고라니 1승' in t; shot(a, '7book')
    c.set_viewport_size({'width': 1180, 'height': 740}); shot(c, '8end-tablet'); a.click('[data-a=home]'); a.set_viewport_size({'width': 1180, 'height': 740}); shot(a, '9home-tablet')
    a.click(f'[data-r="{code}"]'); a.wait_for_selector('.board'); a.click('.again'); c.click('.again'); a.wait_for_selector('.hint'); shot(a, '10go-tablet')
    # 새 게임 넷: 같은 방에서 게임을 바꿔 가며 끝까지 아무렇게나 둔다
    import random; random.seed(5)
    for g in (a, c): g.set_viewport_size({'width': 390, 'height': 780})
    def over(): return a.locator('.fin h2').count() and c.locator('.fin h2').count()
    def swap(name, id):
        if not a.locator('.fin h2').count(): a.click('[data-a=resign]'); a.click('[data-a=resign2]')
        a.wait_for_selector('.fin h2'); c.wait_for_selector('.fin h2'); a.select_option('#next', id); assert name in a.inner_text('.again'); a.click('.again'); c.wait_for_timeout(150)
        assert f'{name} 하자고' in c.inner_text('.agst') and c.input_value('#next') == id, c.inner_text('.fin'); c.click('.again'); a.wait_for_selector(f'.g-{id}'); c.wait_for_selector(f'.g-{id}')
    SEL = {'dokkaebi': ('.over .hint:not(.pick)', '.over .pick'), 'tal': ('.over .hint:not(.pick)', '.over .pick'), 'lantern': ('.over .hint', '.pool button:enabled'), 'tower': ('.over .hint:not(.pick)', '.over .pick')}
    def tapk(g, loc): loc.nth(random.randrange(loc.count())).click(force=True, timeout=3000)
    def auto(id, snap):
        go, pick = SEL[id]; n = 0
        while not over() and n < 1500:
            n += 1; did = False
            for g in (a, c):
                if over(): break
                if id == 'dokkaebi' and g.locator('.lay:not(.off) [data-k=ok]').count(): g.click('[data-k=ok]'); did = True; continue
                if g.locator('.rest:visible').count(): g.click('.rest'); did = True; continue
                if g.locator(go).count(): tapk(g, g.locator(go)); did = True
                elif g.locator(pick).count():
                    tapk(g, g.locator(pick)); did = True
                    if id == 'lantern': g.click('.give')
            if n in snap: shot(a, f'{id}-{n}a'); shot(c, f'{id}-{n}c')
            if not did: a.wait_for_timeout(30)
            if n == 260: break
        return over()
    for name, id, snap in (('도깨비 속셈', 'dokkaebi', (14,)), ('탈춤 대결', 'tal', (5,)), ('네 등 잇기', 'lantern', (9,)), ('돌탑 오르기', 'tower', (40, 41))):
        swap(name, id); shot(a, f'{id}-0a'); print(name, '끝까지' if auto(id, snap) else '중간까지'); assert not errs, errs
        if over(): print('  ', a.inner_text('.fin h2'), '/', c.inner_text('.fin h2'), '/', a.inner_text('.fin .dim')); shot(a, f'{id}-end')
        for g in (a,): g.set_viewport_size({'width': 360, 'height': 640}); g.wait_for_timeout(80); assert g.evaluate('document.documentElement.scrollWidth') <= 360, id; g.set_viewport_size({'width': 1180, 'height': 740}); shot(g, f'{id}-tab'); g.set_viewport_size({'width': 390, 'height': 780})
    for g, w, h in ((a, 360, 640), (c, 360, 640)):
        g.set_viewport_size({'width': w, 'height': h}); g.wait_for_timeout(100); assert g.evaluate('document.documentElement.scrollWidth') <= w
    shot(a, '11small'); assert not errs, errs; print('두 사람 화면 시험 통과')
