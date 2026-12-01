"""v2.4 시각·E2E 검수 — 3해상도 스크린샷 + 실제 탭 건설 + 콘솔/오버플로 확인."""
import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/crown-and-hex.html"
OUT = "/workspace/work/crown-and-hex/shots"
os.makedirs(OUT, exist_ok=True)
SIZES = [(360, 640), (390, 844), (1280, 800)]


def run(p, W, H, full):
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    page = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    page.goto(URL, wait_until='load')
    page.wait_for_timeout(700)
    page.evaluate("CAH.meta.tutorialDone=true; CAH.meta.records={daily:{},general:[]}; CAH.saveMeta();")
    tag = f"v24_{W}x{H}"
    res = {}

    page.screenshot(path=f"{OUT}/{tag}_01_title.png")
    # 지도자 선택
    page.click('#btn-new')
    page.wait_for_timeout(350)
    page.screenshot(path=f"{OUT}/{tag}_02_leaders.png")
    res['leaderModal'] = page.evaluate("""() => {
      const s = document.querySelector('.sheet');
      const lc = [...document.querySelectorAll('.leaderCard')].map(c => Math.round(c.getBoundingClientRect().height));
      return {sheetH: Math.round(s.getBoundingClientRect().height), scrollH: s.scrollHeight, cards: lc};
    }""")
    page.click('#modalRoot .sheetBtns .btn.primary')
    page.wait_for_timeout(800)
    page.screenshot(path=f"{OUT}/{tag}_03_game.png")

    # E2E: 손패의 첫 건물 카드를 실제 탭 → 땅 탭 → 확인 탭
    before = page.evaluate("() => CAH.st.eco.buildings")
    idx = page.evaluate("""() => {
      const st = CAH.st;
      for (let i = 0; i < st.hand.length; i++) { if (CAH.CARD[st.hand[i]].type === 'building') return i; }
      return -1;
    }""")
    built = None
    if idx >= 0:
        page.click(f"#hand .card[data-i='{idx}']")
        page.wait_for_timeout(250)
        key = page.evaluate("""() => { const s = CAH.placeableSet(); const ks = Object.keys(s); return ks[Math.floor(ks.length/2)] || null; }""")
        if key:
            pt = page.evaluate("(k) => CAH.UI.hexPoint(k)", key)
            page.mouse.click(pt['x'], pt['y'])
            page.wait_for_timeout(300)
            page.screenshot(path=f"{OUT}/{tag}_04_preview.png")
            page.mouse.click(pt['x'], pt['y'])
            page.wait_for_timeout(500)
            built = page.evaluate("() => CAH.st.eco.buildings")
    res['e2eBuild'] = {'before': before, 'after': built, 'cardIdx': idx}

    # 주요 건물을 프로그램으로 배치해 보드 그림 확인
    page.evaluate("""() => {
      const C = CAH, st = C.st;
      const keys = Object.keys(st.board).filter(k => !st.board[k].b);
      const put = (t, k) => { if (k) st.board[k].b = { t: t, royal: 0, route: false }; };
      const nearRiver = (k) => { const h = C.HEX.parse(k); return C.HEX.neighbors(h.q, h.r).some(n => { const b = st.board[C.HEX.key(n.q, n.r)]; return b && b.t === 'river'; }); };
      const forest = keys.filter(k => st.board[k].t === 'forest');
      const mountain = keys.filter(k => st.board[k].t === 'mountain' || st.board[k].t === 'vein');
      const meadow = keys.filter(k => st.board[k].t === 'meadow');
      const riverAdj = keys.filter(k => nearRiver(k));
      put('lumber', forest[0]); put('mine', mountain[0]); put('farm', meadow[0]);
      put('smelter', mountain[1] || meadow[1]); put('cathedral', meadow[2]); put('harbor', riverAdj[0]);
      put('keep', meadow[3]); put('village', meadow[4]); put('chapel', meadow[5]);
      st.res.gold = 60; C.evaluate(st); C.save(); C.UI.refresh();
    }""")
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/{tag}_05_board.png")

    # 연쇄 사건 모달
    page.evaluate("""() => {
      const C = CAH, st = C.st;
      st.turn = 8; st.crisis = Object.assign({}, C.SEASON[1].crisis);
      st.flags = { bandit_paid: true }; st.eventsSeen = ['ev_bandit'];
      st.pendingEvent = C.rollEvent(st); st.phase = 'event';
      C.UI.refresh();
      C.UI.openEventNow();
    }""")
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/{tag}_06_event.png")
    res['eventModal'] = page.evaluate("""() => {
      const h = document.querySelector('.evHead h2');
      const ch = document.querySelectorAll('.evChoice').length;
      const m = document.querySelector('.modal'); const s = document.querySelector('.sheet');
      return {title: h ? h.textContent : null, choices: ch, modal: !!m,
              sheetScroll: s ? [s.scrollHeight, Math.round(s.getBoundingClientRect().height)] : null};
    }""")
    # 사건 선택
    page.evaluate("""() => {
      const C = CAH; const ev = C.pendingEventDef(C.st);
      const i = C.eventChoices(C.st, ev).findIndex(ch => C.eventCostOk(C.st, ch));
      C.applyEventChoice(Math.max(0, i));
      const d = C.st.draft;
      if (d) C.UI.openDraftNow();
    }""")
    page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/{tag}_07_draft.png")

    # 결과 모달 + 기록
    page.evaluate("""() => {
      const C = CAH, st = C.st;
      st.prestige = 233; st.turn = 20; st.phase = 'season';
      C.finishRun();
      C.UI.openResultNow();
    }""")
    page.wait_for_timeout(500)
    page.screenshot(path=f"{OUT}/{tag}_08_result.png")
    res['result'] = page.evaluate("""() => {
      const n = document.querySelector('.recNote');
      const s = document.querySelector('.sheet');
      return {rec: n ? n.textContent.trim().slice(0, 80) : null,
              sheet: s ? [s.scrollHeight, Math.round(s.getBoundingClientRect().height)] : null};
    }""")
    page.evaluate("() => { document.querySelector('#modalRoot').innerHTML=''; document.querySelector('#btn-records'); }")
    page.evaluate("""() => {
      document.body.dataset.screen = 'title';
      document.querySelector('#scr-title').classList.remove('hidden');
      document.querySelector('#scr-game').classList.add('hidden');
      document.querySelector('#btn-records').click();
    }""")
    page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/{tag}_09_records.png")

    # 오버플로·콘솔
    ov = page.evaluate("""() => {
      const d = document.documentElement;
      const bad = [...document.querySelectorAll('*')].filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && (r.right > innerWidth + 1.5 || r.left < -1.5);
      }).slice(0, 6).map(e => e.className || e.id || e.tagName);
      return {sw: d.scrollWidth, cw: d.clientWidth, sh: d.scrollHeight, ch: d.clientHeight, bad: bad};
    }""")
    res['overflow'] = ov
    res['errors'] = errs
    b.close()
    return res


with sync_playwright() as p:
    for (W, H) in SIZES:
        print('===', W, 'x', H, '===')
        try:
            print(json.dumps(run(p, W, H, W == 390), ensure_ascii=False, indent=1))
        except Exception as e:
            print('FAIL', W, H, e)
