import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

OUT = "/workspace/work/crown-and-hex/shots"
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
H = int(sys.argv[2]) if len(sys.argv) > 2 else 844
TAG = "res%d" % W

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html')
    pg.wait_for_timeout(500)
    pg.evaluate("CAH.meta.tutorialDone = true; CAH.saveMeta();")
    pg.evaluate("CAH.UI.testStart({leader:'river', asc:8, seedText:'crown-4660-demo'})")
    pg.wait_for_timeout(500)
    # 건물 몇 채 놓고 20턴 결산
    pg.evaluate("""() => {
      const C = CAH, st = C.st;
      st.res = {gold: 200, wood: 100, iron: 80, grain: 40};
      const keys = Object.keys(st.board);
      const put = (t) => { const k = keys.find(k => !st.board[k].b && st.board[k].t === 'meadow'); if (k) st.board[k].b = {t:t, royal:0, route:false}; };
      ['market','village','trade','farm','farm','chapel','keep','library'].forEach(put);
      st.prestige = 268; st.turn = 20; st.seasonStartPrestige = 200;
      st.stats.goalsMet = 3; st.stats.tier3Best = 5; st.stats.maxLinks = 4; st.stats.famineCount = 1;
      C.evaluate(st); C.trackEco(st, st.eco); C.UI.refresh();
      C.finishRun();
      C.UI.openResultNow();
    }""")
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/{TAG}_result.png")
    print("RESULT TEXT:", pg.evaluate("() => document.querySelector('#modalRoot').innerText.replace(/\\n+/g,' | ').slice(0,400)"))
    print("grade:", pg.evaluate("() => CAH.st.result.grade"))
    # 같은 시드 다시
    pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .sheetBtns .btn')].find(x=>x.textContent.includes('같은 시드')); b && b.click(); }")
    pg.wait_for_timeout(700)
    print("retry:", pg.evaluate("() => ({turn: CAH.st.turn, seed: CAH.st.seedText, leader: CAH.st.leader, asc: CAH.st.asc, phase: CAH.st.phase})"))
    print("ERRORS", json.dumps(errs[:6], ensure_ascii=False))
    print("overflow", pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]"))
    b.close()
