import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

OUT = "/workspace/work/crown-and-hex/shots"
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
H = int(sys.argv[2]) if len(sys.argv) > 2 else 844
TAG = "vis%d" % W

BUILD = r"""
() => {
  const C = CAH, st = C.st;
  st.res = {gold: 120, wood: 40, iron: 24, grain: 20};
  const want = [
    ['farm',   h => h.t === 'meadow', null],
    ['village', h => !h.b, 'farm'],
    ['lumber', h => h.t === 'forest', null],
    ['market', h => !h.b, 'lumber'],
    ['mine',   h => h.t === 'mountain' || h.t === 'vein', null],
    ['forge',  h => !h.b, 'mine'],
    ['farm',   h => h.t === 'meadow', null],
    ['chapel', h => !h.b, 'farm'],
    ['quarry', h => h.t === 'mountain' || h.t === 'vein', null],
    ['watch',  h => !h.b, 'quarry'],
    ['granary', h => !h.b, 'farm'],
    ['keep',   h => !h.b, 'mine']
  ];
  const placed = [];
  function place(type, filter, near) {
    const keys = Object.keys(st.board).filter(k => filter(st.board[k]) && !st.board[k].b);
    let bestK = null, bestD = 99;
    keys.forEach(k => {
      if (near) {
        const targets = placed.filter(p => p.type === near);
        targets.forEach(p => {
          const d = C.HEX.dist(C.HEX.parse(k), C.HEX.parse(p.key));
          if (d < bestD) { bestD = d; bestK = k; }
        });
      } else if (near === null) {
        const d = C.HEX.dist(C.HEX.parse(k), {q:0,r:0});
        if (d < bestD) { bestD = d; bestK = k; }
      }
    });
    if (bestK === null) return null;
    const cost = C.costOf(st, type, st.board[bestK]);
    st.res.gold += 50; st.res.wood += 20; st.res.iron += 10;
    st.hand.push('c_' + type);
    const i = st.hand.length - 1;
    st.sel = {i: i}; st.preview = bestK;
    const r = C.confirmPlace();
    if (!r.ok) return null;
    placed.push({type: type, key: bestK});
    return bestK;
  }
  want.forEach(w => place(w[0], w[1], w[2]));
  st.prestige = 46;
  st.seasonStartPrestige = 30;
  st.turn = 8;
  st.crisis = Object.assign({}, C.SEASON[1].crisis);
  st.goal = {kind: 'tier2', text: '번영 이상 3곳', target: 3};
  st.log = [
    {t: 5, text: '봄 마무리 · 계절 목표를 달성했습니다.', kind: 'good'},
    {t: 6, text: '여름이 시작됩니다. 위기: 산적', kind: 'season'},
    {t: 6, text: '농장을 세웠습니다.', kind: 'build'},
    {t: 7, text: '마을을 세웠습니다.', kind: 'build'},
    {t: 7, text: '공급망이 이어져 마을이 번영했습니다.', kind: 'good'},
    {t: 8, text: '시장을 세웠습니다.', kind: 'build'}
  ];
  st.stats.built = 13;
  C.evaluate(st);
  C.save();
  return placed;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400); pg.evaluate('CAH.meta.tutorialDone = true; CAH.saveMeta();')
    pg.evaluate("CAH.UI.testStart({leader:'merchant', asc:0, seedText:'vis-1'})")
    pg.wait_for_timeout(600)
    placed = pg.evaluate(BUILD)
    pg.evaluate("CAH.UI.refresh()")
    pg.wait_for_timeout(500)
    print("placed", len(placed), placed)
    print("eco", pg.evaluate("() => CAH.st.eco.consumers.map(c=>[c.t,c.tier,c.links,c.out])"))
    pg.screenshot(path=f"{OUT}/{TAG}_board.png")
    # 카드 선택 상태
    pg.evaluate("""() => { CAH.st.hand.unshift('c_observatory'); CAH.UI.refresh(); }""")
    pg.wait_for_timeout(200)
    pg.locator(".card").first.click()
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/{TAG}_select.png")
    # 턴 종료 연출
    pg.evaluate("() => { CAH.st.sel=null; CAH.st.preview=null; CAH.UI.refresh(); }")
    pg.click('#btn-end')
    pg.wait_for_timeout(520)
    pg.screenshot(path=f"{OUT}/{TAG}_income.png")
    pg.wait_for_timeout(2200)
    print("phase", pg.evaluate("() => CAH.st.phase"))
    pg.screenshot(path=f"{OUT}/{TAG}_draft.png")
    if pg.locator("#modalRoot .draftOpt").count():
        pg.locator("#modalRoot .draftOpt").first.click()
        pg.wait_for_timeout(500)
    # 계절 모달로 강제 이동
    pg.evaluate("""() => { const C=CAH, st=C.st; st.turn = 10; st.pending={seasonEnd:true}; C.afterResolve(); CAH.UI.refresh(); }""")
    pg.wait_for_timeout(400)
    print("phase2", pg.evaluate("() => CAH.st.phase"))
    pg.screenshot(path=f"{OUT}/{TAG}_season.png")
    print("ERRORS", json.dumps(errs[:8], ensure_ascii=False))
    b.close()
