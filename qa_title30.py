import os
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
    errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('C:'+m.text) if m.type=='error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(700)
    pg.screenshot(path='/workspace/work/crown-and-hex/shots/v30_title_390.png')
    ver = pg.evaluate("() => CAH.VERSION")
    print(ver, errs)
    b.close()
