import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = r"""
(opts) => {
  const C = CAH; const res = []; const N = opts.n || 24;
  for (let s = 0; s < N; s++) {
    C.clearSave();
    const leader = ['pioneer','merchant','smith','mage'][s % 4];
    const asc = Math.floor(s / 4) % 6;
    C.newRun({seedText:'bal-'+s, leader, asc, mode:'campaign'});
    const st = C.st; let g=0;
    while (!st.finished && g++ < 40) {
      let acts = 0;
      while (acts++ < 8) {
        let best = null;
        for (let i = 0; i < st.hand.length; i++) {
          const card = C.CARD[st.hand[i]];
          if (card.type !== 'building') continue;
          st.sel = {i:i};
          const places = C.placeableSet();
          Object.keys(places).forEach(k => {
            const sim = C.simPlace(card.build, k); const d = sim.diff;
            const v = d.gold + d.prestige*3 + d.grain*0.8 + d.wood*0.5 + d.iron*0.8
              - (sim.cost.gold||0)*0.3 - (sim.cost.wood||0)*0.2;
            if (!best || v > best.v) best = {v, i, k};
          });
        }
        st.sel = null;
        if (!best || best.v < 0.2) break;
        st.sel = {i: best.i}; st.preview = best.k;
        if (!C.confirmPlace().ok) break;
      }
      // 칙령: 대상 없는 것만
      for (let i = st.hand.length - 1; i >= 0; i--) {
        const id = st.hand[i];
        if (!id) continue;
        const card = C.CARD[id];
        if (card && card.type === 'decree' && !card.target) { C.applyDecree(i, null); }
      }
      C.endTurn();
      C.afterResolve();
      if (st.phase === 'season') C.closeSeason();
      if (st.phase === 'over') break;
      if (st.phase === 'draft') C.takeDraft(0);
    }
    res.push({leader, asc, p: st.prestige, v: st.victory, b: (st.eco||C.evaluate(st)).buildings, turn: st.turn});
  }
  const byAsc = {};
  res.forEach(r => { byAsc[r.asc] = byAsc[r.asc] || []; byAsc[r.asc].push(r); });
  const out = {};
  Object.keys(byAsc).forEach(a => {
    const arr = byAsc[a];
    out[a] = {wins: arr.filter(r=>r.v).length + '/' + arr.length,
              avg: Math.round(arr.reduce((x,y)=>x+y.p,0)/arr.length),
              avgB: Math.round(arr.reduce((x,y)=>x+y.b,0)/arr.length)};
  });
  return {out, all: res};
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400)
    pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta();")
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 24
    d = pg.evaluate(JS, {'n': n})
    print(json.dumps(d['out'], ensure_ascii=False, indent=1))
    if len(sys.argv) > 2:
        for r in d['all']:
            print(r)
    b.close()
