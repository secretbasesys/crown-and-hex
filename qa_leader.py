"""지도자 9인 화면 + 고정 시작 버튼 검수 (3해상도)."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
OUT = '/workspace/work/crown-and-hex/shots'

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for W, H in [(360, 640), (390, 844), (1280, 800)]:
        pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(500)
        pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta();"); pg.reload(); pg.wait_for_timeout(500)
        pg.click('#btn-new'); pg.wait_for_timeout(500)
        pg.screenshot(path=f'{OUT}/v30_leaders_{W}x{H}.png')
        info = pg.evaluate("""() => {
          const s = document.querySelector('#modalRoot .sheet');
          const btns = [...document.querySelectorAll('#modalRoot .sheetBtns .btn')];
          const last = btns[btns.length-1].getBoundingClientRect();
          return {cards: document.querySelectorAll('.leaderCard').length,
                  sh: s.scrollHeight, ch: s.clientHeight,
                  btnBottom: Math.round(last.bottom), vh: innerHeight, visible: last.bottom <= innerHeight + 1};
        }""")
        print(W, H, json.dumps(info), errs)
        pg.close()
    b.close()
