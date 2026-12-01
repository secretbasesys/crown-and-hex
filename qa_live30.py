import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
    errs=[]; fails=[]
    pg.on('pageerror', lambda e: errs.append('PAGE:'+str(e)))
    pg.on('console', lambda m: errs.append('CONS:'+m.text) if m.type=='error' else None)
    pg.on('requestfailed', lambda r: fails.append(r.url.split('/')[-1]))
    pg.goto('https://secretbasesys.github.io/crown-and-hex/', wait_until='load'); pg.wait_for_timeout(1500)
    ver = pg.evaluate("() => CAH.VERSION")
    pg.screenshot(path='/workspace/work/crown-and-hex/shots/live_v301_title.png')
    pg.click('#btn-new'); pg.wait_for_timeout(600)
    pg.screenshot(path='/workspace/work/crown-and-hex/shots/live_v301_leaders.png')
    leaders = pg.evaluate("() => document.querySelectorAll('.leaderCard').length")
    pg.evaluate("() => { [...document.querySelectorAll('.leaderCard')].pop().click(); }")
    pg.wait_for_timeout(300)
    pg.screenshot(path='/workspace/work/crown-and-hex/shots/live_v301_bishop.png')
    print(json.dumps({'ver':ver,'leaders':leaders,'errs':errs,'fails':fails}, ensure_ascii=False))
    b.close()
