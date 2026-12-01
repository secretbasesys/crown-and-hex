import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

OUT = "/workspace/work/crown-and-hex/shots"
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
H = int(sys.argv[2]) if len(sys.argv) > 2 else 844
TAG = "flow%d" % W


def shot(pg, n):
    pg.screenshot(path=f"{OUT}/{TAG}_{n}.png")


def resolve(pg, maxsteps=8):
    """열린 모달(사건→드래프트→계절)을 phase가 play가 될 때까지 처리."""
    for _ in range(maxsteps):
        ph = pg.evaluate("() => CAH.st ? CAH.st.phase : 'none'")
        if ph == "play":
            return ph
        if pg.locator("#modalRoot .evChoice").count():
            pg.evaluate("""() => { const ev = CAH.pendingEventDef(); if (!ev) return;
              const chs = CAH.eventChoices(CAH.st, ev);
              for (let i=0;i<chs.length;i++){ if (CAH.eventCostOk(CAH.st, chs[i])) { document.querySelectorAll('#modalRoot .evChoice')[i].click(); return; } } }""")
        elif pg.locator("#modalRoot .draftOpt").count():
            pg.locator("#modalRoot .draftOpt").first.click()
        elif pg.locator("#modalRoot .sheetBtns .btn").count():
            pg.locator("#modalRoot .sheetBtns .btn").first.click()
        else:
            pg.reload()
            pg.wait_for_timeout(600)
            if pg.locator("#btn-resume").count() and not pg.evaluate("() => document.querySelector('#btn-resume').classList.contains('hidden')"):
                pg.click("#btn-resume")
        pg.wait_for_timeout(700)
    return pg.evaluate("() => CAH.st.phase")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html')
    pg.wait_for_timeout(500)
    pg.evaluate('CAH.meta.tutorialDone = true; CAH.saveMeta();')
    pg.evaluate("CAH.UI.testStart({leader:'smith', asc:1, seedText:'flow-2'})")
    pg.wait_for_timeout(600)

    # UI 클릭만으로 6턴 진행 (3턴째 돌발 사건 포함)
    for t in range(6):
        if pg.evaluate("() => CAH.st.phase") != "play":
            resolve(pg)
        pg.click('#btn-end')
        pg.wait_for_timeout(1200)
        resolve(pg)
        print("turn", t + 1, pg.evaluate("() => ({turn: CAH.st.turn, phase: CAH.st.phase, prestige: CAH.st.prestige})"))
    shot(pg, "01_board")
    print("after 6 turns:", pg.evaluate("() => ({turn: CAH.st.turn, phase: CAH.st.phase, buildings: CAH.st.eco.buildings, events: CAH.st.stats.events})"))

    # 저장/이어하기
    pg.reload()
    pg.wait_for_timeout(600)
    print("after reload title:", pg.evaluate("() => ({screen: CAH.UI.screen(), resume: !document.querySelector('#btn-resume').classList.contains('hidden'), info: document.querySelector('#resumeInfo').textContent})"))
    shot(pg, "03_resume")
    pg.click('#btn-resume')
    pg.wait_for_timeout(900)
    print("resumed:", pg.evaluate("() => ({turn: CAH.st.turn, phase: CAH.st.phase})"))

    # 도감/업적/메뉴
    pg.click('#btn-menu')
    pg.wait_for_timeout(300)
    shot(pg, "04_menu")
    pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .btn')].find(x=>x.textContent==='도감'); b && b.click(); }")
    pg.wait_for_timeout(400)
    shot(pg, "05_codex")
    print("codex items:", pg.locator('#modalRoot .codexItem').count())
    # 사건 탭
    pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .tab')].find(x=>x.textContent==='사건'); b && b.click(); }")
    pg.wait_for_timeout(400)
    shot(pg, "05b_codex_events")
    print("event codex items:", pg.locator('#modalRoot .codexItem').count())
    pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .sheetBtns .btn')].pop(); b && b.click(); }")
    pg.wait_for_timeout(300)

    # 20턴 결산 → 결과 모달
    pg.evaluate("""() => { const C=CAH, st=C.st; st.turn=20; st.prestige=170; st.finished=false;
      C.endTurn(); C.afterResolve(); CAH.UI.refresh(); CAH.UI.openSeasonNow(); }""")
    pg.wait_for_timeout(400)
    shot(pg, "06_lastseason")
    pg.locator('#modalRoot .sheetBtns .btn').first.click()
    pg.wait_for_timeout(700)
    shot(pg, "07_result")
    print("RESULT:", pg.evaluate("() => document.querySelector('#modalRoot').innerText.slice(0,200)"))
    print("meta:", pg.evaluate("() => ({games: CAH.meta.games, wins: CAH.meta.wins})"))
    print("ERRORS", json.dumps(errs[:8], ensure_ascii=False))
    print("overflow", pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth]"))
    b.close()
