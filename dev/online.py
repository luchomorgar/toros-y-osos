import sys, json, time
from playwright.sync_api import sync_playwright
URL = 'http://localhost:8123/index.html?ps=127.0.0.1:9000'
ARGS = ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-features=WebRtcHideLocalIpsWithMdns','--autoplay-policy=no-user-gesture-required']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS); b2 = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    A = b.new_page(viewport={'width':1280,'height':720}); B = b2.new_page(viewport={'width':1280,'height':720})
    logs = {'A':[], 'B':[]}
    for n, pg in (('A',A),('B',B)):
        pg.on('console', lambda m, n=n: logs[n].append(m.type+': '+m.text) if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e, n=n: logs[n].append('PAGEERROR: '+str(e)))
        pg.goto(URL, wait_until='domcontentloaded')
    A.wait_for_timeout(2500)
    A.click('#mOnline'); A.click('#btnHost')
    A.wait_for_function("document.querySelector('#roomCode').textContent.trim().length === 4 && !document.querySelector('#roomCode').textContent.includes('·')", timeout=15000)
    code = A.inner_text('#roomCode'); print('code', code)
    B.click('#mOnline'); B.fill('#inCode', code); B.click('#btnJoin')
    A.wait_for_function("G.Net.connected", timeout=20000); B.wait_for_function("G.Net.connected", timeout=20000)
    A.wait_for_timeout(600)
    print('A status:', A.inner_text('#onStatus')); print('B status:', B.inner_text('#onStatus'))
    A.click('#maps button:nth-child(5)'); A.wait_for_timeout(800)
    B.click('.pc:nth-child(2) .of'); B.wait_for_timeout(500)
    print('B map/outfits:', B.evaluate("[G.map.key, JSON.stringify(G.outfits)]"), 'A outfits:', A.evaluate("JSON.stringify(G.outfits)"))
    A.screenshot(path='test/on_A_lobby.png'); B.screenshot(path='test/on_B_lobby.png')
    A.click('#btnPlay'); B.wait_for_function("G.S.mirror && G.S.mode === 'play'", timeout=10000); B.wait_for_timeout(800)
    print('me A/B', A.evaluate("G.NET.me"), B.evaluate("G.NET.me"))
    # A builds with keyboard; B builds with keyboard (order goes to host)
    A.keyboard.press('Digit1'); A.keyboard.press('KeyF')
    B.keyboard.down('KeyA'); B.wait_for_timeout(500); B.keyboard.up('KeyA')
    B.keyboard.press('Digit2'); B.keyboard.press('KeyF'); B.wait_for_timeout(1200)
    print('towers A:', A.evaluate("G.towers.map(t=>[t.type,t.cx,t.cz,t.owner])"), 'B:', B.evaluate("G.towers.map(t=>[t.type,t.cx,t.cz])"))
    print('gold A/B', A.evaluate("G.S.gold"), B.evaluate("G.S.gold"))
    print('hero1 on A vs B:', A.evaluate("[G.heroes[1].x.toFixed(2),G.heroes[1].z.toFixed(2)]"), B.evaluate("[G.heroes[1].x.toFixed(2),G.heroes[1].z.toFixed(2)]"))
    # B starts the wave, then uses an ability when enemies come
    B.keyboard.press('Space'); A.wait_for_timeout(9000)
    print('wave A/B', A.evaluate("[G.S.wave,G.enemies.length]"), B.evaluate("[G.S.wave,G.enemies.length]"))
    B.keyboard.press('KeyE'); A.wait_for_timeout(1000)
    print('B ability cd on host:', A.evaluate("G.heroes[1].cds.map(c=>+c.toFixed(1))"), 'on guest:', B.evaluate("G.heroes[1].cds.map(c=>+c.toFixed(1))"))
    # B pauses, host should be paused
    B.keyboard.press('KeyP'); A.wait_for_timeout(700)
    print('paused A/B', A.evaluate("G.S.paused"), B.evaluate("G.S.paused"), 'B overlay', B.evaluate("!document.querySelector('#pause').classList.contains('hidden')"))
    B.click('#btnResume'); A.wait_for_timeout(700); print('after resume', A.evaluate("G.S.paused"))
    A.wait_for_timeout(4000)
    A.screenshot(path='test/on_A_play.png'); B.screenshot(path='test/on_B_play.png')
    # disconnect + reconnect guest
    B.evaluate("G.Net.leave()"); A.wait_for_timeout(1500)
    print('A after guest left:', A.evaluate("[G.Net.connected, G.S.paused]"))
    B.goto(URL, wait_until='domcontentloaded'); B.wait_for_timeout(2500); B.click('#mOnline'); B.fill('#inCode', code); B.click('#btnJoin')
    B.wait_for_function("G.S.mirror && G.S.mode === 'play'", timeout=20000); B.wait_for_timeout(1500)
    print('rejoin towers B:', B.evaluate("G.towers.length"), 'A:', A.evaluate("G.towers.length"))
    print('LOGS A', logs['A'][:8]); print('LOGS B', logs['B'][:8])
    b.close(); b2.close()
