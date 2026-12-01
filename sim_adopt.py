"""건물 채택률 측정 — sim4 AI가 실제로 어떤 건물을 짓는지."""
import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

AI = r"""
(opts) => {
  const C = CAH;
  const W = { gold: 1.0, wood: 0.7, iron: 0.9, grain: 1.0, prestige: 4.0 };
  const costVal = (c) => (c.gold || 0) * 0.35 + (c.wood || 0) * 0.25 + (c.iron || 0) * 0.35;
  const tierBonus = [0, 5, 11, 20];
  const built = {};
  let games = 0;
  function play(opts) {
    C.clearSave();
    C.newRun({ seedText: opts.seed, leader: opts.leader, asc: opts.asc, mode: 'campaign' });
    const st = C.st; let guard = 0;
    while (!st.finished && guard++ < 60) {
      for (let b = 0; b < C.BUILD_LIMIT; b++) {
        let best = null;
        for (let i = 0; i < st.hand.length; i++) {
          const card = C.CARD[st.hand[i]];
          if (!card || card.type !== 'building') continue;
          st.sel = { i: i };
          const places = C.placeableSet();
          Object.keys(places).forEach(k => {
            const sim = C.simPlace(card.build, k); const d = sim.diff;
            let v = d.gold * 1.3 + d.prestige * W.prestige + d.grain * W.grain + d.wood * W.wood + d.iron * W.iron;
            if (sim.tierUp) v += tierBonus[sim.tierUp.to] || 0;
            v -= costVal(sim.cost);
            if (!best || v > best.v) best = { v: v, i: i, k: k, t: card.build };
          });
        }
        st.sel = null;
        if (!best || best.v < 0.4) break;
        st.sel = { i: best.i }; st.preview = best.k;
        const r = C.confirmPlace();
        if (!r.ok) break;
        built[best.t] = (built[best.t] || 0) + 1;
      }
      for (let i = st.hand.length - 1; i >= 0; i--) {
        const id = st.hand[i]; const card = C.CARD[id];
        if (!card || card.type !== 'decree') continue;
        if (card.cost && !C.canAfford(st, card.cost)) continue;
        if (!card.target) { C.applyDecree(i, null); continue; }
        if (card.target === 'ruins' || card.target === 'river') {
          st.sel = null; st.target = { i: i }; const s = C.targetSet(); st.target = null;
          const keys = Object.keys(s); if (keys.length) C.applyDecree(i, keys[0]);
          continue;
        }
        if (card.target === 'consumer') {
          st.target = { i: i }; const set = Object.keys(C.targetSet()); st.target = null;
          if (set.length) C.applyDecree(i, set.find(k => !st.board[k].b.route && !st.board[k].b.royal) || set[0]);
          continue;
        }
      }
      C.endTurn();
      const step = C.afterResolve();
      if (step.type === 'season') C.closeSeason();
      if (st.phase === 'over') break;
      if (st.phase === 'event') {
        const ev = C.pendingEventDef(st); const chs = C.eventChoices(st, ev);
        let bi = 0, bv = -1e9;
        chs.forEach((ch, i) => {
          if (!C.eventCostOk(st, ch)) return;
          const fx = ch.fx || {}; let v = 0;
          if (fx.res) Object.keys(fx.res).forEach(k => { v += fx.res[k] * (W[k] || 1); });
          if (fx.prestige) v += fx.prestige * W.prestige;
          if (fx.defense) v += fx.defense * 2;
          if (fx.crisisRelief) v += fx.crisisRelief * 3;
          if (fx.goldPerTurn) v += fx.goldPerTurn * 8;
          if (fx.relic) v += 12;
          if (fx.card) v += 4 * fx.card.length;
          if (ch.cost) v -= costVal(ch.cost) * 1.3;
          if (v > bv) { bv = v; bi = i; }
        });
        C.applyEventChoice(bi);
      }
      if (st.phase === 'draft' && st.draft) {
        let bi = -1, bv = 2.5;
        st.draft.options.forEach((o, i) => {
          let v = 0;
          if (o.type === 'relic') v = 11;
          else if (o.type === 'res') v = (o.res.gold + o.res.wood * 0.7 + o.res.iron * 0.9) / 2.2;
          else { const c = C.CARD[o.id]; v = c.rarity === 'epic' ? 8 : c.rarity === 'rare' ? 6 : 3.5; if (c.type === 'building' && c.build === 'granary') v += 2; }
          if (v > bv) { bv = v; bi = i; }
        });
        if (bi >= 0) C.takeDraft(bi); else C.skipDraft();
      }
      if (st.phase === 'season') C.closeSeason();
    }
    games++;
    return { p: st.prestige, v: !!st.victory };
  }
  const res = [];
  const leaders = ['pioneer', 'merchant', 'smith', 'mage', 'river', 'warden', 'saint', 'alchemist'];
  (opts.ascs || [0]).forEach((asc, ai) => {
    for (let n = 0; n < (opts.n || 8); n++) res.push(play({ seed: 'adopt-' + asc + '-' + n, leader: leaders[(ai + n) % leaders.length], asc: asc }));
  });
  const per = {};
  Object.keys(built).forEach(k => { per[k] = +(built[k] / games).toFixed(2); });
  return { built: built, perGame: per, games: games, wins: res.filter(r => r.v).length, avg: Math.round(res.reduce((a, b) => a + b.p, 0) / res.length) };
}
"""

if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
        pg = b.new_page(viewport={'width': 390, 'height': 844})
        pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400)
        pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta();")
        n = int(sys.argv[1]) if len(sys.argv) > 1 else 8
        ascs = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else [0]
        print(json.dumps(pg.evaluate(AI, {'n': n, 'ascs': ascs}), ensure_ascii=False, indent=1))
        b.close()
