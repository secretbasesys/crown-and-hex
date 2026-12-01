import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = r"""
(opts) => {
  const C = CAH;
  const results = [];
  const N = opts.n || 30;
  for (let s = 0; s < N; s++) {
    C.clearSave();
    C.newRun({seedText: 'sim-' + s, leader: opts.leader || 'pioneer', asc: opts.asc || 0, mode: 'campaign'});
    const st = C.st;
    let guard = 0;
    while (!st.finished && guard++ < 40) {
      // 카드 사용
      let actions = 0;
      while (actions++ < 8) {
        const eco = C.evaluate(st);
        let best = null;
        for (let i = 0; i < st.hand.length; i++) {
          const card = C.CARD[st.hand[i]];
          if (card.type !== 'building') continue;
          const set = C.placeableSet.call(null, (function(){ st.sel = {i:i}; return undefined; })()) || C.placeableSet();
          st.sel = {i:i};
          const places = C.placeableSet();
          Object.keys(places).forEach(k => {
            const sim = C.simPlace(card.build, k);
            const d = sim.diff;
            const value = d.gold * 1.0 + d.prestige * 3 + d.grain * 0.8 + d.wood * 0.5 + d.iron * 0.8
              - (sim.cost.gold || 0) * 0.35 - (sim.cost.wood || 0) * 0.2 - (sim.cost.iron || 0) * 0.3;
            if (!best || value > best.value) best = {value: value, i: i, key: k};
          });
        }
        st.sel = null;
        // 칙령
        if (!best || best.value < 0.5) {
          for (let i = 0; i < st.hand.length; i++) {
            const card = C.CARD[st.hand[i]];
            if (card.type !== 'decree') continue;
            if (card.target) {
              const set = C.targetSet.call(null, (function(){ st.target = {i:i}; return undefined; })());
              st.target = {i:i};
              const ts = C.targetSet();
              const keys = Object.keys(ts);
              if (keys.length) { C.applyDecree(i, keys[0]); actions++; break; }
              st.target = null;
            } else { C.applyDecree(i, null); actions++; break; }
          }
          if (!best || best.value < 0.5) break;
          continue;
        }
        st.sel = {i: best.i}; st.preview = best.key;
        const r = C.confirmPlace();
        if (!r.ok) break;
      }
      C.endTurn();
      C.afterResolve();
      if (st.phase === 'event') {
        const ev = C.pendingEventDef(st);
        const score = (ch) => {
          let v = 0;
          const fx = ch.fx || {};
          if (fx.res) v += (fx.res.gold || 0) * 1 + (fx.res.grain || 0) * 0.7 + (fx.res.wood || 0) * 0.6 + (fx.res.iron || 0) * 0.8;
          if (fx.prestige) v += fx.prestige * 3.2;
          if (fx.crisisRelief) v += fx.crisisRelief * 2;
          if (fx.defense) v += fx.defense * 2.5;
          if (fx.relic) v += 12;
          if (fx.card) v += fx.card.length * 2.5;
          if (ch.cost) v -= (ch.cost.gold || 0) * 1 + (ch.cost.grain || 0) * 0.7 + (ch.cost.wood || 0) * 0.6 + (ch.cost.iron || 0) * 0.8;
          return v;
        };
        let pick = -1, bestV = -1e9;
        ev.choices.forEach((ch, i) => {
          if (!C.eventCostOk(st, ch)) return;
          const v = score(ch);
          if (v > bestV) { bestV = v; pick = i; }
        });
        if (pick < 0) pick = ev.choices.length - 1;
        C.applyEventChoice(pick);
      }
      if (st.phase === 'season') C.closeSeason();
      if (st.phase === 'over' || st.finished) break;
      if (st.phase === 'draft' && st.draft) {
        let pick = 0, bestV = -1;
        st.draft.options.forEach((o, i) => {
          let v = o.type === 'relic' ? 12 : o.type === 'card' ? 6 : 5;
          if (o.type === 'card' && C.CARD[o.id].type === 'building') v += 3;
          if (v > bestV) { bestV = v; pick = i; }
        });
        C.takeDraft(pick);
      }
    }
    results.push({s: s, prestige: st.prestige, turn: st.turn, victory: st.victory,
      buildings: (st.eco||C.evaluate(st)).buildings, tier3: st.stats.tier3Best, relics: st.relics.length,
      famine: st.stats.famineCount, goals: st.stats.goalsMet});
  }
  const pres = results.map(r => r.prestige).sort((a,b)=>a-b);
  return {
    n: results.length,
    wins: results.filter(r => r.victory).length,
    avg: Math.round(pres.reduce((a,b)=>a+b,0)/pres.length),
    min: pres[0], max: pres[pres.length-1],
    p50: pres[Math.floor(pres.length/2)],
    avgBuildings: Math.round(results.reduce((a,b)=>a+b.buildings,0)/results.length),
    avgTier3: (results.reduce((a,b)=>a+b.tier3,0)/results.length).toFixed(1),
    avgGoals: (results.reduce((a,b)=>a+b.goals,0)/results.length).toFixed(1),
    famine: results.reduce((a,b)=>a+b.famine,0),
    sample: results.slice(0,5)
  };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file:///workspace/downloads/crown-and-hex.html')
    pg.wait_for_timeout(600)
    import sys
    n = int(sys.argv[1]) if len(sys.argv)>1 else 20
    leader = sys.argv[2] if len(sys.argv)>2 else 'pioneer'
    asc = int(sys.argv[3]) if len(sys.argv)>3 else 0
    print(json.dumps(pg.evaluate(JS, {'n': n, 'leader': leader, 'asc': asc}), ensure_ascii=False, indent=1))
    print("ERRORS", errs[:5])
    b.close()
