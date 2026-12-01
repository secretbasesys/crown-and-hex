"""v3.0 검수 — 신규 사건 3종·덱 보기·도감 사건 탭·지도자 9인, 3해상도 오버플로/콘솔."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
OUT = '/workspace/work/crown-and-hex/shots'
SIZES = [(360, 640), (390, 844), (1280, 800)]


def overflow(pg):
    return pg.evaluate("""() => {
      const vw = innerWidth, wide = [];
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5) && !el.closest('#board') &&
            !el.classList.contains('titleBg') && !el.classList.contains('flowDot')) wide.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '..' + Math.round(r.right));
      });
      return { sw: document.documentElement.scrollWidth, iw: vw, wide: wide.slice(0, 6) };
    }""")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    out = {}
    for W, H in SIZES:
        pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(600)
        pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta(); CAH.clearSave();")
        tag = f"v30_{W}x{H}"

        # 새 사건 모달 (성소)
        pg.evaluate("""() => {
          CAH.UI.testStart({ seedText: 'v30-event', leader: 'bishop', asc: 0, mode: 'campaign' });
          const st = CAH.st; st.pendingEvent = { id: 'ev_sanctum' }; st.phase = 'event';
          CAH.UI.openEventNow();
        }""")
        pg.wait_for_timeout(500)
        pg.screenshot(path=f'{OUT}/{tag}_01_event_sanctum.png')
        art = pg.evaluate("() => { const i=document.querySelector('#modalRoot .evArt img, #modalRoot .evHead img, #modalRoot img'); return i ? {src: i.src.slice(0, 30), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth} : null; }")
        # 선택
        first = pg.query_selector('#modalRoot .evChoice') or pg.query_selector('#modalRoot .sheet button')
        if first:
            first.click(); pg.wait_for_timeout(900)
        if pg.query_selector('.draftGrid .draftOpt'):
            pg.click('.draftGrid .draftOpt'); pg.wait_for_timeout(600)

        # 덱 보기
        pg.evaluate("() => { CAH.st.phase='play'; CAH.UI.refresh(); }")
        pg.click('#btn-menu'); pg.wait_for_timeout(300)
        pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .btn')].find(x=>x.textContent.includes('덱 보기')); if(b) b.click(); }")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f'{OUT}/{tag}_02_deck.png')
        deckInfo = pg.evaluate("() => ({ heads: [...document.querySelectorAll('.deckHead')].map(h=>h.textContent.trim()), chips: document.querySelectorAll('.deckChip').length })")
        pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .btn')].find(x=>x.textContent.trim()==='닫기'); if(b) b.click(); }")
        pg.wait_for_timeout(300)

        # 도감 사건 탭 끝 (신규 사건 3종)
        pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .btn')].find(x=>x.textContent.includes('도감')); if(b) b.click(); }")
        pg.wait_for_timeout(350)
        pg.evaluate("() => { const t=[...document.querySelectorAll('.tab')].find(b=>b.textContent.trim()==='사건'); if(t) t.click(); }")
        pg.wait_for_timeout(350)
        pg.evaluate("() => { const s=document.querySelector('#modalRoot .sheet'); s.scrollTop = s.scrollHeight; }")
        pg.wait_for_timeout(300)
        pg.screenshot(path=f'{OUT}/{tag}_03_codex_events_end.png')
        evCount = pg.evaluate("() => document.querySelectorAll('.codexItem.evCodex').length")
        ov = overflow(pg)
        out[f'{W}x{H}'] = {'eventArt': art, 'deck': deckInfo, 'events': evCount, 'overflow': ov, 'errs': errs}
        pg.close()
    print(json.dumps(out, ensure_ascii=False, indent=1))
    b.close()
