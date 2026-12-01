import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

OUT = "/workspace/work/crown-and-hex/shots"
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
H = int(sys.argv[2]) if len(sys.argv) > 2 else 844
TAG = "mid%d" % W

PLAY = r"""
(turns) => {
  const C = CAH, st = C.st;
  const log = [];
  for (let t = 0; t < turns; t++) {
    let acts = 0;
    while (acts++ < 6) {
      let best = null;
      for (let i = 0; i < st.hand.length; i++) {
        const card = C.CARD[st.hand[i]];
        if (card.type !== 'building') continue;
        st.sel = {i:i};
        const places = C.placeableSet();
        Object.keys(places).forEach(k => {
          const sim = C.simPlace(card.build, k);
          const d = sim.diff;
          const v = d.gold + d.prestige*3 + d.grain*0.8 + d.wood*0.5 + d.iron*0.8 - (sim.cost.gold||0)*0.3;
          if (!best || v > best.v) best = {v, i, k};
        });
      }
      st.sel = null;
      if (!best || best.v < 0.5) break;
      st.sel = {i: best.i}; st.preview = best.k;
      if (!C.confirmPlace().ok) break;
    }
    // 간단한 칙령 사용
    for (let i = st.hand.length - 1; i >= 0; i--) {
      const card = C.CARD[st.hand[i]];
      if (card.type === 'decree' && !card.target) C.applyDecree(i, null);
    }
    C.endTurn(); C.afterResolve();
    if (st.phase === 'season') { log.push('season'); break; }
    if (st.phase === 'draft') C.takeDraft(0);
  }
  return {turn: st.turn, phase: st.phase, prestige: st.prestige, res: st.res,
          buildings: (st.eco||C.evaluate(st)).buildings};
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400); pg.evaluate('CAH.meta.tutorialDone = true; CAH.saveMeta();')
    pg.evaluate("CAH.UI.testStart({leader:'pioneer', asc:0, seedText:'qa-mid'})")
    pg.wait_for_timeout(600)
    # 4 turns of play, then screenshot the board with buildings and links
    res = pg.evaluate(PLAY, 4)
    pg.evaluate("CAH.UI.refresh()")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/{TAG}_board.png")
    print("mid", res)
    # season modal (end of turn 5)
    pg.evaluate("""() => { const C = CAH, st = C.st;
      for (let k = 0; k < 6; k++) {
        if (st.phase === 'play') { C.endTurn(); C.afterResolve(); }
        if (st.phase === 'draft') C.takeDraft(0);
        if (st.phase === 'season') break;
        if (st.turn >= 5 && st.phase === 'play') { C.endTurn(); C.afterResolve(); break; }
      }
      CAH.UI.refresh();
    }""")
    pg.wait_for_timeout(400)
    # reopen season modal through UI if state is season
    if pg.evaluate("() => CAH.st.phase") == 'season':
        pg.evaluate("() => { CAH.UI.refresh(); }")
        pg.evaluate("() => { const ev = CAH.st; }")
        pg.evaluate("""() => { const C=CAH; C.st.phase='season'; }""")
        pg.evaluate("CAH.UI.openSeasonForTest && CAH.UI.openSeasonForTest()")
    pg.wait_for_timeout(300)
    print("phase", pg.evaluate("() => CAH.st.phase"))
    pg.screenshot(path=f"{OUT}/{TAG}_state.png")
    print("ERRORS", errs[:6])
    b.close()
