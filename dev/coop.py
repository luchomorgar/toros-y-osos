import sys, json
from playwright.sync_api import sync_playwright
W=int(sys.argv[1]); H=int(sys.argv[2])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':W,'height':H}); logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('http://localhost:8123/index.html'); pg.wait_for_timeout(2000)
    pg.click('#mCoop'); pg.click('#btnPlay'); pg.wait_for_timeout(700)
    pg.screenshot(path=f'test/c_{W}_help.png')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    st = lambda: pg.evaluate("G.heroes.map(h=>[h.name,+h.x.toFixed(2),+h.z.toFixed(2),h.sel])")
    r=[st()]
    # Lucho walks left (A) for 1.2s, Yorka walks left with arrow
    pg.keyboard.down('KeyA'); pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(1200); pg.keyboard.up('KeyA'); pg.keyboard.up('ArrowLeft')
    r.append(st())
    # pick towers and build
    pg.keyboard.press('Digit1'); pg.keyboard.press('Comma'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'test/c_{W}_ghost.png')
    pg.keyboard.press('KeyF'); pg.keyboard.press('Period'); pg.wait_for_timeout(300)
    r.append(pg.evaluate("G.towers.map(t=>[t.type,t.cx,t.cz,t.owner])"))
    r.append(pg.evaluate("G.S.gold"))
    # mouse: try building as Lucho (active) in Yorka's half -> should fail
    r.append(pg.evaluate("[G.canBuild('archer',10,16,G.heroes[0]), G.canBuild('archer',10,16,G.heroes[1]), G.whyNot('archer',10,16,G.heroes[0])]"))
    pg.keyboard.press('Space'); pg.wait_for_timeout(9000)
    pg.keyboard.press('KeyQ'); pg.keyboard.press('KeyK'); pg.wait_for_timeout(1500)
    r.append(pg.evaluate("[G.S.wave, G.enemies.length, G.heroes.map(h=>h.cds.map(c=>+c.toFixed(1))), G.heroes.map(h=>h.combos)]"))
    pg.screenshot(path=f'test/c_{W}_play.png')
    print(json.dumps(r)); print('\n'.join(logs[:10]))
    b.close()
