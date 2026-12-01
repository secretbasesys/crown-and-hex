"""밸런스 시뮬 v5 — 사람에 가까운 그리디 AI (칙령·드래프트·사건 선택 포함).

v2.8에서 AI 평가식을 고쳤다:
- 드래프트에서 카드의 희귀도만 보던 것을 **보드 상태 기반 시너지 평가**로 바꿨다.
  대성당(예배당 수)·항구(조선소·교역소)·제련소(광산)·예배당(대성당)처럼
  고유 효과로 커지는 카드를 미리 높게 사도록 한다.
- 건설 가치는 `C.simPlace`의 증감(대성당의 예배당 보너스, 항구의 조선소 보너스,
  제련소의 인접 광산 보너스가 모두 포함됨)을 그대로 쓰고, 자원 수급·고유 중복을
  추가로 벌점 처리한다.
건물 채택률(adoption)도 함께 출력해 고유 건물이 실제로 지어지는지 확인한다.
"""
import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

AI = r"""
(opts) => {
  const C = CAH;
  const W = { gold: 1.0, wood: 0.7, iron: 0.9, grain: 1.0, prestige: 4.0 };
  const costVal = (c) => (c.gold || 0) * 0.35 + (c.wood || 0) * 0.25 + (c.iron || 0) * 0.35;
  const tierBonus = [0, 5, 11, 20];

  function counts(st) {
    const c = { types: {}, prod: { grain: 0, wood: 0, iron: 0 }, need: { grain: 0, wood: 0, iron: 0 }, chapel: 0, cathedral: 0, harbor: 0, shipyard: 0, trade: 0, mine: 0, smelter: 0 };
    Object.keys(st.board).forEach(k => {
      const b = st.board[k].b;
      if (!b || b.t === 'capital') return;
      const d = C.BUILD[b.t];
      c.types[b.t] = (c.types[b.t] || 0) + 1;
      if (d.kind === 'producer') c.prod[d.res]++;
      if (d.kind === 'consumer') c.need[d.need]++;
      ['chapel', 'cathedral', 'harbor', 'shipyard', 'trade', 'mine', 'smelter'].forEach(t => { if (b.t === t) c[t]++; });
    });
    return c;
  }

  /* 고유 효과·수급을 반영한 건물 가치 (드래프트·설계용) */
  function buildScore(st, b) {
    const c = counts(st);
    const def = C.BUILD[b];
    if (!def) return 0;
    let v = 0;
    if (b === 'cathedral') v += Math.min(3, c.chapel) * 1.6;
    if (b === 'chapel') v += c.cathedral ? 3.0 : 0;
    if (b === 'harbor') v += (c.shipyard + c.trade) > 0 ? 3.0 : 0;
    if (b === 'shipyard' || b === 'trade') v += c.harbor ? 2.5 : 0;
    if (b === 'smelter') v += Math.min(2, c.mine) * 1.5;
    if (b === 'mine') v += c.smelter ? 1.2 : 0;
    if (b === 'granary') v += 1.5;
    if (def.kind === 'producer') {
      v += 1.2;
      if (c.need[def.res] > c.prod[def.res]) v += 2.2;
    } else if (def.kind === 'consumer') {
      v += c.prod[def.need] > 0 ? 2.4 : -2.2;
      if (c.prod[def.need] >= 2) v += 0.8;
    }
    if (def.unique && c.types[b]) v = -6;
    // 지을 땅이 없으면 가치 없음
    let open = 0;
    Object.keys(st.board).forEach(k => {
      const hx = st.board[k];
      if (hx.b) return;
      if (def.terrain && def.terrain.indexOf(hx.t) < 0) return;
      if (def.needsRiver && !C.nearRiver(st, hx)) return;
      open++;
    });
    if (!open) v = -6;
    return v;
  }

  /* 카드를 지금 지을 수 있다면 얻을 1턴 산출(고유 효과 포함)의 대략치 */
  function cardPotential(st, b) {
    const def = C.BUILD[b];
    const cost = costVal(def.cost || {});
    if (def.kind === 'producer') return (def.base + 1) * (W[def.res] || 1) - cost;
    if (def.kind === 'consumer') {
      let s = 0;
      Object.keys(def.out || {}).forEach(k => { s += (def.out[k] || 0) * (k === 'prestige' ? W.prestige : (W[k] || 1)); });
      // 고유 효과가 이미 보드에 있으면 그만큼 더
      const c = counts(st);
      if (b === 'cathedral') s += Math.min(3, c.chapel) * W.prestige;
      if (b === 'harbor') s += (c.shipyard + c.trade) * 2 * W.gold;
      if (b === 'smelter') s += Math.min(3, c.mine) * W.gold;
      return s - cost;
    }
    return 4 - cost;
  }

  function draftScore(st, card) {
    const base = card.rarity === 'epic' ? 6.5 : card.rarity === 'rare' ? 5.2 : 3.4;
    if (card.type === 'building') return base * 0.4 + cardPotential(st, card.build) + buildScore(st, card.build);
    const grant = {
      d_consecrate: 'cathedral', d_dockyard: 'harbor', d_smelt: 'smelter', d_tradefair: 'trade',
      d_irrigation: 'aqueduct', d_charter: 'guild', d_scholars: 'library', d_harbor: 'shipyard',
      d_artisan: 'forge', d_muster: 'watch', d_settlers: 'village', d_relic2: null
    }[card.id];
    return base + (grant ? Math.max(0, buildScore(st, grant) * 0.6) : 0);
  }

  const built = {};
  let games = 0;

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
      // 칙령: 쓸 수 있는 것은 모두, 대상 칙령은 가치가 있을 때
      for (let i = st.hand.length - 1; i >= 0; i--) {
        const id = st.hand[i];
        const card = C.CARD[id];
        if (!card || card.type !== 'decree') continue;
        if (card.cost && !C.canAfford(st, card.cost)) continue;
        if (!card.target) { C.applyDecree(i, null); continue; }
        if (card.target === 'ruins' || card.target === 'river') {
          st.sel = null; st.target = { i: i }; const s = C.targetSet(); st.target = null;
          const keys = Object.keys(s); if (keys.length) C.applyDecree(i, keys[0]);
          continue;
        }
        if (card.target === 'consumer') {
          st.target = { i: i };
          const set = Object.keys(C.targetSet());
          st.target = null;
          if (set.length) {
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
          else v = draftScore(st, C.CARD[o.id]);
          if (v > bv) { bv = v; bi = i; }
        });
        if (bi >= 0) C.takeDraft(bi); else C.skipDraft();
      }
      if (st.phase === 'season') C.closeSeason();
    }
    games++;
    const eco = st.eco || C.evaluate(st);
    return { seed: opts.seed, leader: opts.leader, asc: opts.asc, p: st.prestige, v: !!st.victory,
             b: eco.buildings, turn: st.turn, target: C.prestigeTarget(st) };
  }

  const res = [];
  const leaders = ['pioneer', 'merchant', 'smith', 'mage', 'river', 'warden', 'saint', 'alchemist', 'bishop'];
  (opts.ascs || [0, 4, 5, 6, 7, 8]).forEach((asc, ai) => {
    for (let n = 0; n < (opts.n || 16); n++) {
      // 승천 단계 비교가 지도·지도자 운에 흔들리지 않도록 같은 시드·지도자 순서를 쓴다
      res.push(play({ seed: (opts.prefix || 'bal5-') + n, leader: leaders[n % leaders.length], asc: asc }));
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
  res.filter(r => r.asc === (opts.leaderAsc != null ? opts.leaderAsc : 0)).forEach(r => {
    (byLeader[r.leader] = byLeader[r.leader] || []).push(r);
  });
  const leaderOut = {};
  Object.keys(byLeader).forEach(k => {
    const arr = byLeader[k];
    leaderOut[k] = { wins: arr.filter(r => r.v).length + '/' + arr.length, avg: Math.round(arr.reduce((x, y) => x + y.p, 0) / arr.length) };
  });
  const adopt = {};
  Object.keys(built).forEach(k => { adopt[k] = +(built[k] / Math.max(1, games)).toFixed(2); });
  return { out: out, leaderOut: leaderOut, adopt: adopt, adoptCount: built, games: games, all: res };
}
"""

if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
        pg = b.new_page(viewport={'width': 390, 'height': 844})
        pg.goto('file:///workspace/downloads/crown-and-hex.html')
        pg.wait_for_timeout(500)
        pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta();")
        n = int(sys.argv[1]) if len(sys.argv) > 1 else 16
        ascs = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else [0, 4, 5, 6, 7, 8]
        d = pg.evaluate(AI, {'n': n, 'ascs': ascs, 'leaderAsc': 0, 'prefix': os.environ.get('PREFIX', 'bal5-')})
        print(json.dumps(d['out'], ensure_ascii=False, indent=1))
        print(json.dumps(d['leaderOut'], ensure_ascii=False, indent=1))
        print('adoption/판', json.dumps(d['adopt'], ensure_ascii=False, indent=1))
        if os.environ.get('SHOWALL'):
            for r in d['all']:
                print(r)
        b.close()
