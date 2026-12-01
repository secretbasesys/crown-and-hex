"""끝없는 개척 진입 UI 흐름 — 왕관 결산에서 «끝없는 개척»을 눌러 21턴 목표가 전용 목표로 바뀌는지."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
OUT = '/workspace/work/crown-and-hex/shots'

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(600)
    pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta(); CAH.clearSave();")
    pg.evaluate("() => CAH.UI.testStart({ seedText: 'endless-ui', leader: 'saint', asc: 0, mode: 'campaign' })")
    pg.wait_for_timeout(400)
    # 20턴 종료 직전으로: 명성을 목표 위로 올리고 턴 20, 마지막 계절 정산
    pg.evaluate("""() => {
      const st = CAH.st; st.turn = 20; st.prestige = 200; st.phase = 'play';
      CAH.evaluate(st); CAH.UI.refresh(); CAH.endTurn(); CAH.afterResolve();
      CAH.UI.openSeasonNow();
    }""")
    pg.wait_for_timeout(400)
    # 계절 정산 계속 → 결과 모달
    pg.evaluate("""() => { const b=[...document.querySelectorAll('#modalRoot .btn')].find(x=>x.textContent.includes('왕국 결산')); if(b) b.click(); }""")
    pg.wait_for_timeout(700)
    # 결과 모달의 «끝없는 개척» 버튼
    clicked = pg.evaluate("""() => {
      const btns = [...document.querySelectorAll('#modalRoot .btn')];
      const b = btns.find(x => x.textContent.trim() === '끝없는 개척');
      if (!b) return { found: false, btns: btns.map(x=>x.textContent.trim()) };
      b.click(); return { found: true };
    }""")
    pg.wait_for_timeout(800)
    state = pg.evaluate("""() => ({
      endless: CAH.st.endless, turn: CAH.st.turn, screen: document.body.dataset.screen,
      goal: CAH.st.goal, phase: CAH.st.phase,
      goalText: (document.querySelector('#goalMiniText')||{}).textContent,
      crisis: CAH.st.crisis.id, crisisExtra: CAH.endlessCrisisExtra(CAH.st)
    })""")
    pg.screenshot(path=f'{OUT}/v31_endless_enter.png')
    # 목표를 한 계절 굴려 전용 목표가 유지되는지
    rolled = pg.evaluate("""() => {
      const C = CAH, st = C.st, out = [];
      for (let t = 25; t <= 105; t += 20) { st.turn = t; const g = C.rollGoal(st, 0); out.push({ t, text: g.text, endless: g.endless, kind: g.kind }); }
      return out;
    }""")
    print(json.dumps({'clicked': clicked, 'state': state, 'rolled': rolled, 'errs': errs}, ensure_ascii=False, indent=1))
    b.close()
