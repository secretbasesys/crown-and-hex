import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "https://secretbasesys.github.io/crown-and-hex/"
OUT = "/workspace/work/crown-and-hex/shots"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    r = pg.goto(URL, wait_until='load', timeout=45000)
    print('status', r.status)
    pg.wait_for_timeout(1200)
    print(json.dumps(pg.evaluate("""() => ({
      version: CAH.VERSION,
      leaders: CAH.LEADER_IDS ? CAH.LEADER_IDS.length : null,
      events: CAH.EVENT.length, builds: Object.keys(CAH.BUILD).length,
      assets: Object.keys(CAH.assetMap).length,
      hasNew: !!CAH.assetMap.l_alchemist && !!CAH.assetMap.e_bandit_again,
      verLine: document.querySelector('#verLine').textContent,
      recordsBtn: !!document.querySelector('#btn-records')
    })"""), ensure_ascii=False))
    pg.screenshot(path=f"{OUT}/live_title.png")
    pg.click('#btn-new')
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/live_leaders.png")
    pg.evaluate("() => document.querySelector('#modalRoot').innerHTML=''")
    pg.evaluate("CAH.UI.testStart({leader:'alchemist', asc:6, seedText:'live-check'})")
    pg.wait_for_timeout(900)
    pg.screenshot(path=f"{OUT}/live_game.png")
    print(json.dumps(pg.evaluate("""() => ({phase: CAH.st.phase, leader: CAH.st.leader, asc: CAH.st.asc,
      target: CAH.prestigeTarget(), res: CAH.st.res, hand: CAH.st.hand})"""), ensure_ascii=False))
    print('ERRORS', errs)
    b.close()
