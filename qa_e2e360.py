"""360×640 실제 클릭 E2E — 새 왕국→지도자→건설 2채→턴 종료→드래프트→사건/계절."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
OUT='/workspace/work/crown-and-hex/shots'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':360,'height':640}, device_scale_factor=2)
    errs=[]
    pg.on('pageerror', lambda e: errs.append('PAGE:'+str(e)))
    pg.on('console', lambda m: errs.append('CONS:'+m.text) if m.type=='error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(600)
    pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta(); CAH.clearSave();")
    steps=[]
    pg.click('#btn-new'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/e2e360_01_leaders.png')
    pg.click('#modalRoot .sheetBtns .btn.primary'); pg.wait_for_timeout(900)
    pg.screenshot(path=f'{OUT}/e2e360_02_start.png')
    # 건설 2채
    built = 0
    for n in range(2):
        idx = pg.evaluate("() => { const st=CAH.st; for(let i=0;i<st.hand.length;i++){ const c=CAH.CARD[st.hand[i]]; if(c.type==='building'){ const s=CAH.selectHand(i); if(s.mode==='place') return i; return -1; } } return -1; }")
        if idx < 0: break
        pg.click(f"#hand .card[data-i='{idx}']"); pg.wait_for_timeout(250)
        key = pg.evaluate("() => { const ks=Object.keys(CAH.placeableSet()); return ks[0]||null; }")
        if not key: break
        pt = pg.evaluate("(k)=>CAH.UI.hexPoint(k)", key)
        pg.mouse.click(pt['x'], pt['y']); pg.wait_for_timeout(300)
        pg.screenshot(path=f'{OUT}/e2e360_03_preview{n}.png')
        pg.mouse.click(pt['x'], pt['y']); pg.wait_for_timeout(450)
        built += 1
    steps.append(('built', built))
    # 턴 종료 → 드래프트
    pg.click('#btn-end'); pg.wait_for_timeout(1100)
    pg.screenshot(path=f'{OUT}/e2e360_04_resolve.png')
    if pg.evaluate("() => !!(CAH.st && CAH.st.phase==='draft')"):
        pg.screenshot(path=f'{OUT}/e2e360_05_draft.png')
        pg.click('.draftGrid .draftOpt'); pg.wait_for_timeout(600)
    # 2~3턴 더 돌려 사건(3턴) 확인
    for t in range(3):
        if pg.evaluate("() => CAH.st.phase") != 'play': break
        pg.click('#btn-end'); pg.wait_for_timeout(1100)
        if pg.evaluate("() => CAH.st.phase") == 'event':
            pg.screenshot(path=f'{OUT}/e2e360_06_event.png')
            pg.click('#modalRoot .eventBtn, #modalRoot .evChoice') if pg.query_selector('#modalRoot .eventBtn, #modalRoot .evChoice') else None
            # 이벤트 선택지는 .evChoice가 아니라 버튼 목록 — 첫 버튼 클릭
            btns = pg.query_selector_all('#modalRoot .sheet .choiceBtn, #modalRoot .sheet .btn')
            if btns: btns[0].click()
            pg.wait_for_timeout(1100)
        if pg.evaluate("() => CAH.st.phase") == 'draft':
            pg.screenshot(path=f'{OUT}/e2e360_07_draft2.png')
            pg.click('.draftGrid .draftOpt'); pg.wait_for_timeout(550)
    out = pg.evaluate("""() => {
      const st = CAH.st;
      const doc = document.documentElement;
      const vw = innerWidth;
      const wide = [];
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width>0 && (r.right>vw+1.5 || r.left<-1.5) && !el.closest('#board') && !el.classList.contains('titleBg') && !el.classList.contains('flowDot')) wide.push((el.id||el.className||el.tagName)+':'+Math.round(r.left)+'..'+Math.round(r.right));
      });
      return {turn: st.turn, phase: st.phase, buildings: st.eco.buildings, scrollW: doc.scrollWidth, innerW: vw, wide: wide.slice(0,6)};
    }""")
    pg.screenshot(path=f'{OUT}/e2e360_08_after.png')
    print(json.dumps({'steps':steps,'out':out,'errs':errs}, ensure_ascii=False, indent=1))
    b.close()
