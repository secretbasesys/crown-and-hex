"""밸런스 시뮬 v4 — 사람에 가까운 그리디 AI (칙령·드래프트·사건 선택 포함)."""
import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

AI = r"""
(opts) => {
  const C = CAH;
  const W = { gold: 1.0, wood: 0.7, iron: 0.9, grain: 1.0, prestige: 4.0 };
  const costVal = (c) => (c.gold || 0) * 0.35 + (c.wood || 0) * 0.25 + (c.iron || 0) * 0.35;
  const tierBonus = [0, 5, 11, 20];

  function play(opts) {
    C.clearSave();
    C.newRun({ seedText: opts.seed, leader: opts.leader, asc: opts.asc, mode: 'campaign' });
    const st = C.st;
    let guard = 0;
    while (!st.finished && guard++ < 60) {
      // 건설 (턴당 최대 2채)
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
            if (!best || v > best.v) best = { v: v, i: i, k: k };
          });
        }
        st.sel = null;
        if (!best || best.v < 0.4) break;
        st.sel = { i: best.i }; st.preview = best.k;
        if (!C.confirmPlace().ok) break;
      }
      // 칙령: 쓸 수 있는 것은 모두, 대상 칙령은 가치가 있을 때
      for (let i = st.hand.length - 1; i >= 0; i--) {
        const id = st.hand[i];
        const card = C.CARD[id];
        if (!card || card.type !== 'decree') continue;
        if (card.cost && !C.canAfford(st, card.cost)) continue;
        if (!card.target) { C.applyDecree(i, null); continue; }
        if (card.target === 'ruins' || card.target === 'river') {
          const set = Object.keys(C.targetSet ? (function () { st.sel = null; st.target = { i: i }; const s = C.targetSet(); st.target = null; return s; })() : {});
          if (set.length) C.applyDecree(i, set[0]);
          continue;
        }
        if (card.target === 'consumer') {
          st.target = { i: i };
          const set = Object.keys(C.targetSet());
          st.target = null;
          if (set.length) {
            // 이미 교역로/인가가 없는 소비 건물 우선
            const pick = set.find(k => !st.board[k].b.route && !st.board[k].b.royal) || set[0];
            C.applyDecree(i, pick);
          }
          continue;
        }
        if (card.target === 'building') continue;
      }
      C.endTurn();
      const step = C.afterResolve();
      if (step.type === 'season') C.closeSeason();
      if (st.phase === 'over') break;
      if (st.phase === 'event') {
        const ev = C.pendingEventDef(st);
        const chs = C.eventChoices(st, ev);
        let bi = 0, bv = -1e9;
        chs.forEach((ch, i) => {
          const ok = C.eventCostOk(st, ch);
          if (!ok) return;
          const fx = ch.fx || {};
          let v = 0;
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
    const eco = st.eco || C.evaluate(st);
    return { seed: opts.seed, leader: opts.leader, asc: opts.asc, p: st.prestige, v: !!st.victory,
             b: eco.buildings, turn: st.turn, target: C.prestigeTarget(st) };
  }

  const res = [];
  const leaders = ['pioneer', 'merchant', 'smith', 'mage', 'river', 'warden', 'saint', 'alchemist'];
  (opts.ascs || [0, 4, 5, 6, 7, 8]).forEach((asc, ai) => {
    for (let n = 0; n < (opts.n || 16); n++) {
      res.push(play({ seed: 'bal4-' + asc + '-' + n, leader: leaders[(ai + n) % leaders.length], asc: asc }));
    }
  });
  const byAsc = {};
  res.forEach(r => { (byAsc[r.asc] = byAsc[r.asc] || []).push(r); });
  const out = {};
  Object.keys(byAsc).forEach(a => {
    const arr = byAsc[a];
    out[a] = {
      wins: arr.filter(r => r.v).length + '/' + arr.length,
      avg: Math.round(arr.reduce((x, y) => x + y.p, 0) / arr.length),
      max: Math.max.apply(null, arr.map(r => r.p)),
      target: arr[0].target,
      avgB: Math.round(arr.reduce((x, y) => x + y.b, 0) / arr.length)
    };
  });
  const byLeader = {};
  (opts.ascs || [0]).forEach(() => {});
  res.filter(r => r.asc === (opts.leaderAsc != null ? opts.leaderAsc : 0)).forEach(r => {
    (byLeader[r.leader] = byLeader[r.leader] || []).push(r);
  });
  const leaderOut = {};
  Object.keys(byLeader).forEach(k => {
    const arr = byLeader[k];
    leaderOut[k] = { wins: arr.filter(r => r.v).length + '/' + arr.length, avg: Math.round(arr.reduce((x, y) => x + y.p, 0) / arr.length) };
  });
  return { out: out, leaderOut: leaderOut, all: res };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.goto('file:///workspace/downloads/crown-and-hex.html')
    pg.wait_for_timeout(500)
    pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta();")
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 16
    ascs = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else [0, 4, 5, 6, 7, 8]
    d = pg.evaluate(AI, {'n': n, 'ascs': ascs, 'leaderAsc': 0})
    print(json.dumps(d['out'], ensure_ascii=False, indent=1))
    print(json.dumps(d['leaderOut'], ensure_ascii=False, indent=1))
    if os.environ.get('SHOWALL'):
        for r in d['all']:
            print(r)
    b.close()
