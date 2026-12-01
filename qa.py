import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/crown-and-hex.html"
OUT = "/workspace/work/crown-and-hex/shots"
TAG = sys.argv[1] if len(sys.argv) > 1 else "smoke"
W = int(sys.argv[2]) if len(sys.argv) > 2 else 390
H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    page = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    page.goto(URL, wait_until='load')
    page.wait_for_timeout(800)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_01_title.png")
    print("title screen:", page.evaluate("CAH.UI.screen()"))
    page.click('#btn-new')
    page.wait_for_timeout(350)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_02_leaders.png")
    page.click('#modalRoot .sheetBtns .btn.primary')
    page.wait_for_timeout(700)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_03_game.png")
    info = page.evaluate("""() => {
      const st = CAH.st;
      const b = document.querySelector('#board').getBoundingClientRect();
      return {phase: st.phase, turn: st.turn, res: st.res, prestige: st.prestige,
              hand: st.hand, deck: st.deck.length,
              board: [b.width, b.height],
              doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight, innerWidth, innerHeight],
              hexes: Object.keys(st.board).length,
              eco: {inc: st.eco.inc, prestige: st.eco.prestige, upkeep: st.eco.upkeep, buildings: st.eco.buildings},
              log: st.log.slice(-3)}
    }""")
    print(json.dumps(info, ensure_ascii=False)[:1200])
    print("ERRORS", json.dumps(errs[:10], ensure_ascii=False))
    b.close()
