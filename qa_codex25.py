import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

OUT = '/workspace/work/crown-and-hex/shots'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(600)
    pg.evaluate("CAH.meta.tutorialDone=true; CAH.meta.records={daily:{},general:[]}; CAH.saveMeta();")
    # 기록 여러 건
    pg.evaluate("""() => {
      const C = CAH; const L = ['pioneer','merchant','smith','mage','river','warden','saint','alchemist'];
      for (let i = 0; i < 9; i++) {
        const p = [312, 288, 274, 261, 245, 233, 214, 190, 168][i];
        C.meta.records.general.push({ seed: 'demo-' + i, leader: L[i % 8], asc: i % 4, g: p > 300 ? 'S' : p > 200 ? 'A' : p > 125 ? 'B' : 'C',
          p: p, target: 125, rank: p > 200 ? '대왕국' : '왕국', win: p >= 125, mode: 'campaign', date: '2026-12-02', ts: Date.now() - i * 1000 });
      }
      C.meta.records.general.sort((a,b) => b.p - a.p);
      C.saveMeta();
    }""")
    pg.click('#btn-records')
    pg.wait_for_timeout(400)
    pg.click('#modalRoot .tabRow .tab:nth-child(2)')
    pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/v25_records_general.png')
    pg.evaluate("() => document.querySelector('#modalRoot').innerHTML=''")
    # 도감 사건 탭
    pg.click('#btn-codex')
    pg.wait_for_timeout(400)
    pg.click("#modalRoot .tabRow .tab:nth-child(5)")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/v25_codex_events_top.png')
    pg.evaluate("""() => { const s = document.querySelector('.sheet');
      const item = [...document.querySelectorAll('.codexItem')].find(e => e.textContent.includes('협약을 어긴'));
      if (item) item.scrollIntoView({block:'center'}); }""")
    pg.wait_for_timeout(300)
    pg.screenshot(path=f'{OUT}/v25_codex_chain.png')
    # 사건 모달 연쇄 안내
    pg.evaluate("() => document.querySelector('#modalRoot').innerHTML=''")
    pg.evaluate("""() => {
      const C = CAH;
      C.UI.testStart({ leader: 'pioneer', asc: 0, seedText: 'v25-ev' });
      const st = C.st; st.turn = 8; st.crisis = Object.assign({}, C.SEASON[1].crisis);
      st.flags = { bandit_paid: true }; st.eventsSeen = ['ev_bandit'];
      st.pendingEvent = C.rollEvent(st);
      C.UI.openEventNow();
    }""")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/v25_event_chain.png')
    print('ERRORS', errs)
    b.close()
