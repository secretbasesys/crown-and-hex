import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/crown-and-hex.html"
OUT = "/workspace/work/crown-and-hex/shots"
TAG = sys.argv[1] if len(sys.argv) > 1 else "ev"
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
    page.wait_for_timeout(600)
    page.evaluate("() => { CAH.meta.tutorialDone = true; CAH.saveMeta(); CAH.UI.testStart({seedText:'qa-ev', leader:'pioneer', asc:0}); }")
    page.wait_for_timeout(500)
    # 이벤트 턴(3턴)으로 이동
    page.evaluate("""() => {
      const st = CAH.st;
      st.turn = 3; st.prestige = 34; st.res = {gold: 60, wood: 18, iron: 10, grain: 12};
      CAH.evaluate(st); CAH.UI.refresh();
    }""")
    page.wait_for_timeout(300)
    page.click('#btn-end')
    page.wait_for_timeout(1600)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_ev.png")
    st = page.evaluate("() => ({phase: CAH.st.phase, ev: (CAH.pendingEventDef()||{}).name, choices: ((CAH.pendingEventDef()||{choices:[]}).choices||[]).map(c=>c.label)})")
    print("event phase:", json.dumps(st, ensure_ascii=False))
    # 첫 선택지 클릭
    page.evaluate("""() => { const ev = CAH.pendingEventDef(); for (let i=0;i<ev.choices.length;i++){ if (CAH.eventCostOk(CAH.st, ev.choices[i])) { document.querySelectorAll('.evChoice')[i].click(); return; } } }""")
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_draft.png")
    print("after:", page.evaluate("() => ({phase: CAH.st.phase, res: CAH.st.res, prestige: CAH.st.prestige, relics: CAH.st.relics.length})"))
    print("ERRORS", json.dumps(errs[:10], ensure_ascii=False))
    print("overflow", page.evaluate("() => [document.documentElement.scrollWidth, innerWidth]"))
    b.close()
