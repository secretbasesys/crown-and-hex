import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/crown-and-hex.html"
OUT = "/workspace/work/crown-and-hex/shots"
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
H = int(sys.argv[2]) if len(sys.argv) > 2 else 844
TAG = "play%d" % W


def run(pg, name):
    pg.screenshot(path=f"{OUT}/{TAG}_{name}.png")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',
                          args=['--no-sandbox', '--mute-audio'])
    page = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    page.goto(URL, wait_until='load')
    page.wait_for_timeout(400)
    page.evaluate('CAH.meta.tutorialDone = true; CAH.saveMeta();')
    page.click('#btn-new'); page.wait_for_timeout(250)
    page.click('#modalRoot .sheetBtns .btn.primary'); page.wait_for_timeout(600)

    def click_hex(key):
        pt = page.evaluate("k => CAH.UI.hexPoint(k)", key)
        page.mouse.click(pt['x'], pt['y'])
        page.wait_for_timeout(280)

    # 1) 농장 카드 찾기
    hand = page.evaluate("CAH.UI.handIds()")
    print("hand", hand)
    idx = -1
    for i, c in enumerate(hand):
        if c == 'c_farm':
            idx = i
    if idx < 0:
        print("no farm in hand")
    else:
        page.locator(".card").nth(idx).click()
        page.wait_for_timeout(300)
        run(page, "01_select")
        best = page.evaluate("""() => {
          const st = CAH.st; const card = CAH.CARD[st.hand[st.sel.i]];
          const set = CAH.placeableSet();
          let bestK = null, bestD = 99;
          Object.keys(set).forEach(k => {
            const d = CAH.HEX.dist(CAH.HEX.parse(k), {q:0,r:0});
            const t = st.board[k].t;
            let score = d*10 + (t === 'river' ? 0 : t === 'meadow' ? 1 : 5);
            if (st.board[k].t !== 'river' && st.board[k].t !== 'meadow') score += 50;
            if (score < bestD) { bestD = score; bestK = k; }
          });
          return {key: bestK, count: Object.keys(set).length};
        }""")
        print("place candidates", best)
        click_hex(best['key'])
        run(page, "02_preview")
        pv = page.evaluate("() => ({pv: !!CAH.st.preview, bar: document.querySelector('#previewBar').innerText, visible: !document.querySelector('#previewBar').classList.contains('hidden')})")
        print("preview", pv)
        page.click("#previewBar button[data-act=confirm]")
        page.wait_for_timeout(450)
        run(page, "03_built")
        print("after build", page.evaluate("() => ({res: CAH.st.res, buildings: CAH.st.eco.buildings, log: CAH.st.log.slice(-2)})"))

    # 2) 마을을 농장 옆에
    hand = page.evaluate("CAH.UI.handIds()")
    vi = hand.index('c_village') if 'c_village' in hand else -1
    if vi >= 0:
        page.locator(".card").nth(vi).click(); page.wait_for_timeout(250)
        key = page.evaluate("""() => {
          const st = CAH.st; const set = CAH.placeableSet();
          const farms = Object.keys(st.board).filter(k => st.board[k].b && st.board[k].b.t === 'farm');
          let best = null, bestD = 9;
          Object.keys(set).forEach(k => {
            farms.forEach(f => { const d = CAH.HEX.dist(CAH.HEX.parse(k), CAH.HEX.parse(f)); if (d < bestD) { bestD = d; best = k; } });
          });
          return best || Object.keys(set)[0];
        }""")
        print("village target", key)
        click_hex(key)
        page.click("#previewBar button[data-act=confirm]")
        page.wait_for_timeout(450)
        run(page, "04_link")
        print("eco", page.evaluate("() => CAH.st.eco.consumers.map(c=>[c.t,c.tier,c.links,c.out])"))

    # 3) 턴 종료 → 드래프트
    page.click('#btn-end')
    page.wait_for_timeout(1400)
    run(page, "05_draft")
    print("after endTurn", page.evaluate("() => ({phase: CAH.st.phase, turn: CAH.st.turn, res: CAH.st.res, prestige: CAH.st.prestige, options: CAH.st.draft && CAH.st.draft.options.map(o=>o.type)})"))
    if page.locator("#modalRoot .draftOpt").count():
        page.locator("#modalRoot .draftOpt").first.click()
        page.wait_for_timeout(700)
    run(page, "06_turn2")
    print("turn2", page.evaluate("() => ({phase: CAH.st.phase, turn: CAH.st.turn, hand: CAH.st.hand.length, prestige: CAH.st.prestige})"))
    print("ERRORS", json.dumps(errs[:8], ensure_ascii=False))
    b.close()
