import sys, json
from playwright.sync_api import sync_playwright
out = sys.argv[1]; w = int(sys.argv[2]) if len(sys.argv)>2 else 1280; h = int(sys.argv[3]) if len(sys.argv)>3 else 720
script = sys.argv[4] if len(sys.argv)>4 else ''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':w,'height':h})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in('error','warning') else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('http://localhost:8123/index.html'+(sys.argv[5] if len(sys.argv)>5 else '')); pg.wait_for_timeout(2500)
    if script:
        r = pg.evaluate(open(script).read()); print('RESULT', json.dumps(r)[:3000]); pg.wait_for_timeout(1500)
    pg.screenshot(path=out)
    print('\n'.join(logs[:20]))
    b.close()
