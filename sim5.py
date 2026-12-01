"""끝없는 개척 시뮬 — 20턴 왕관 이후 무한 개척을 100턴까지 밀어 본다.

측정:
- 20턴 구간(band)별 계절 목표 달성률
- 40/60/80/100턴 명성, 건물, 황금기, 방어, 수입
- 구간별 산적 손실·유지비·궁핍 횟수 (위기 곡선 검증)
- 끝없는 개척 전용 목표/사건이 실제로 등장하는지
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

  function cardPotential(st, b) {
    const def = C.BUILD[b];
    const cost = costVal(def.cost || {});
    if (def.kind === 'producer') return (def.base + 1) * (W[def.res] || 1) - cost;
    if (def.kind === 'consumer') {
      let s = 0;
      Object.keys(def.out || {}).forEach(k => { s += (def.out[k] || 0) * (k === 'prestige' ? W.prestige : (W[k] || 1)); });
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

  function play(opts) {
    C.clearSave();
    C.newRun({ seedText: opts.seed, leader: opts.leader, asc: opts.asc, mode: 'campaign' });
    const st = C.st;
    const bands = [];
    let band = null;
    const newBand = (b) => { band = { b: b, goals: 0, seasons: 0, bandit: 0, upkeep: 0, famine: 0, p: st.prestige, turn: st.turn, tSum: 0, vSum: 0, byKind: {} }; bands.push(band); };
    newBand(0);
    const seenEvents = {};
    let guard = 0;
    while (guard++ < 400) {
      if (st.finished) {
        if (!st.endless && opts.turns > 20) { C.continueEndless(); continue; }
        break;
      }
      if (st.turn > opts.turns) { C.finishRun(); break; }
      const bk = Math.floor((st.turn - 1) / 20);
      if (!band || band.b !== bk) newBand(bk);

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
      }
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
      }
      C.endTurn();
      if (st.pending) {
        band.bandit += st.pending.bandit || 0;
        band.upkeep += st.pending.upkeep || 0;
        if (st.pending.famine) band.famine++;
      }
      const step = C.afterResolve();
      if (step.type === 'season') {
        const res = st.seasonResult;
        band.seasons++;
        if (res && res.met) band.goals++;
        if (res) {
          band.tSum += res.goal.target; band.vSum += Math.min(res.value, res.goal.target * 3);
          const kk = band.byKind[res.goal.kind] = band.byKind[res.goal.kind] || { n: 0, met: 0, t: 0, v: 0 };
          kk.n++; if (res.met) kk.met++; kk.t += res.goal.target; kk.v += Math.min(res.value, res.goal.target * 3);
        }
        // 끝없는 개척 목표 통계
        band.lastGoal = st.goal ? { kind: st.goal.kind, target: st.goal.target, value: res ? res.value : 0 } : null;
        C.closeSeason();
      }
      if (st.phase === 'event') {
        const ev = C.pendingEventDef(st);
        if (ev) seenEvents[ev.id] = (seenEvents[ev.id] || 0) + 1;
        const chs = C.eventChoices(st, ev);
        let bi = 0, bv = -1e9;
        chs.forEach((ch, i) => {
          if (!C.eventCostOk(st, ch)) return;
          const fx = ch.fx || {};
          let v = 0;
          if (fx.res) Object.keys(fx.res).forEach(k => { v += fx.res[k] * (W[k] || 1); });
          if (fx.prestige) v += fx.prestige * W.prestige;
          if (fx.defense) v += fx.defense * 2;
          if (fx.crisisRelief) v += fx.crisisRelief * 3;
          if (fx.goldPerTurn) v += fx.goldPerTurn * 8;
          if (fx.relic) v += 12;
          if (fx.card) v += 4 * fx.card.length;
          if (fx.reclaim) v += 6;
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
    const eco = st.eco || C.evaluate(st);
    const last = bands[bands.length - 1];
    if (last) { last.endPrestige = st.prestige; last.endBuildings = eco.buildings; }
    return {
      seed: opts.seed, leader: opts.leader, asc: opts.asc, p: st.prestige, turn: st.turn,
      bands: bands.map(b => ({ b: b.b, goals: b.goals, seasons: b.seasons, bandit: Math.round(b.bandit),
        upkeep: Math.round(b.upkeep), famine: b.famine, p: b.p, endP: b.endPrestige, lastGoal: b.lastGoal, tSum: b.tSum, vSum: b.vSum, byKind: b.byKind })),
      eco: { buildings: eco.buildings, tier3: eco.consumers.filter(c => c.tier >= 3).length,
             defense: eco.defense, gold: eco.inc.gold, prestige: eco.prestige },
      events: seenEvents
    };
  }

  const leaders = ['pioneer', 'merchant', 'smith', 'mage', 'river', 'warden', 'saint', 'alchemist', 'bishop'];
  const res = [];
  for (let n = 0; n < (opts.n || 18); n++) {
    res.push(play({ seed: 'end-' + (opts.start || 0) + '-' + n, leader: leaders[n % leaders.length], asc: opts.asc || 0, turns: opts.turns || 80 }));
  }
  const byBand = {};
  res.forEach(r => r.bands.forEach(bd => {
    const k = bd.b;
    const a = byBand[k] = byBand[k] || { goals: 0, seasons: 0, bandit: 0, upkeep: 0, famine: 0, p: [], endP: [], lastGoal: {}, tSum: 0, vSum: 0, byKind: {} };
    a.goals += bd.goals; a.seasons += bd.seasons; a.bandit += bd.bandit; a.upkeep += bd.upkeep; a.famine += bd.famine; a.tSum += bd.tSum || 0; a.vSum += bd.vSum || 0;
    if (bd.endP != null) a.endP.push(bd.endP);
    if (bd.lastGoal) a.lastGoal[bd.lastGoal.kind] = (a.lastGoal[bd.lastGoal.kind] || 0) + 1;
    Object.keys(bd.byKind || {}).forEach(kk => {
      const src = bd.byKind[kk]; const dst = a.byKind[kk] = a.byKind[kk] || { n: 0, met: 0, t: 0, v: 0 };
      dst.n += src.n; dst.met += src.met; dst.t += src.t; dst.v += src.v;
    });
  }));
  const out = {};
  Object.keys(byBand).forEach(k => {
    const a = byBand[k]; const n = a.seasons || 1;
    out[k] = {
      goalRate: Math.round(100 * a.goals / n) + '%',
      avgPrestigeAtEnd: a.endP.length ? Math.round(a.endP.reduce((x, y) => x + y, 0) / a.endP.length) : null,
      banditPerSeason: +(a.bandit / n).toFixed(1),
      upkeepPerSeason: +(a.upkeep / n).toFixed(1),
      faminePerSeason: +(a.famine / n).toFixed(2),
      valueVsTarget: +(a.vSum / Math.max(1, a.tSum)).toFixed(2),
      kinds: Object.keys(a.byKind).map(kk => { const x = a.byKind[kk];
        return kk + ' ' + x.met + '/' + x.n + ' (v/t ' + (x.v / Math.max(1, x.t)).toFixed(2) + ')'; }),
      goalKinds: a.lastGoal
    };
  });
  const evCount = {};
  res.forEach(r => Object.keys(r.events).forEach(k => { evCount[k] = (evCount[k] || 0) + r.events[k]; }));
  const avgEco = {};
  ['buildings', 'tier3', 'defense', 'gold', 'prestige'].forEach(k => {
    avgEco[k] = +(res.reduce((x, r) => x + r.eco[k], 0) / res.length).toFixed(1);
  });
  return { bands: out, avgEco: avgEco, events: evCount, sample: res.slice(0, 3), games: res.length };
}
"""

def merge(runs):
    bands = {}
    eco = {}
    ev = {}
    games = 0
    for d in runs:
        games += d['games']
        for k, v in d['bands'].items():
            a = bands.setdefault(k, {'goalRate': 0, 'seasons': 0, 'goals': 0, 'bandit': 0, 'upkeep': 0, 'famine': 0, 'vSum': 0, 'tSum': 0, 'kinds': {}, 'sample': v})
            a['seasons'] += v.get('_seasons', 0)
            a['goals'] += v.get('_goals', 0)
            a['bandit'] += v['banditPerSeason']; a['upkeep'] += v['upkeepPerSeason']; a['famine'] += v['faminePerSeason']
            for kk in v['kinds']:
                if '(v/t' not in kk: continue
                name = kk.split(' ')[0]
                met, tot = kk.split(' ')[1].split('/')
                vt = float(kk.split('(v/t ')[1].rstrip(')'))
                kx = a['kinds'].setdefault(name, {'met': 0, 'n': 0, 'vt': []})
                kx['met'] += int(met); kx['n'] += int(tot); kx['vt'].append(vt)
        for k, v in d['avgEco'].items():
            eco[k] = eco.get(k, 0) + v * d['games']
        for k, v in d['events'].items():
            ev[k] = ev.get(k, 0) + v
    out = {}
    for k, a in bands.items():
        n = max(1, a['seasons'])
        out[k] = {
            'goalRate': a['goalRate'],
            'banditPerSeason': +(a['bandit'] / n).toFixed(1),
            'upkeepPerSeason': +(a['upkeep'] / n).toFixed(1),
            'faminePerSeason': +(a['famine'] / n).toFixed(2),
            'kinds': {name: str(x['met']) + '/' + str(x['n']) for name, x in a['kinds'].items()},
        }
    for k in eco:
        eco[k] = +(eco[k] / max(1, games)).toFixed(1)
    return out, eco, ev, games


if __name__ == '__main__':
    total = int(sys.argv[1]) if len(sys.argv) > 1 else 18
    asc = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    turns = int(sys.argv[3]) if len(sys.argv) > 3 else 80
    batch = 9
    runs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
        done = 0
        while done < total:
            n = min(batch, total - done)
            pg = b.new_page(viewport={'width': 390, 'height': 844})
            pg.goto('file:///workspace/downloads/crown-and-hex.html')
            pg.wait_for_timeout(400)
            pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta();")
            d = pg.evaluate(AI, {'n': n, 'asc': asc, 'turns': turns, 'start': done})
            # 시즌 수를 함께 돌려받기 위해 bands 요약을 다시 계산
            runs.append(d)
            pg.close()
            done += n
        b.close()
    # goalRate 재계산: 각 런의 seasons/goals는 sample에 없으므로 점수 평균으로 근사
    merged = {}
    for d in runs:
        for k, v in d['bands'].items():
            m = merged.setdefault(k, {'rates': [], 'bandit': [], 'upkeep': [], 'famine': [], 'kinds': {}})
            m['rates'].append(v['goalRate']); m['bandit'].append(v['banditPerSeason'])
            m['upkeep'].append(v['upkeepPerSeason']); m['famine'].append(v['faminePerSeason'])
            for kk in v['kinds']:
                if '(v/t' not in kk: continue
                name = kk.split(' ')[0]; met, tot = kk.split(' ')[1].split('/')
                x = m['kinds'].setdefault(name, {'met': 0, 'n': 0})
                x['met'] += int(met); x['n'] += int(tot)
    out = {}
    for k, m in merged.items():
        out[k] = {
            'goalRate': str(round(sum(float(r.strip('%')) for r in m['rates']) / len(m['rates']))) + '%',
            'banditPerSeason': round(sum(m['bandit']) / len(m['bandit']), 1),
            'upkeepPerSeason': round(sum(m['upkeep']) / len(m['upkeep']), 1),
            'faminePerSeason': round(sum(m['famine']) / len(m['famine']), 2),
            'kinds': {name: str(x['met']) + '/' + str(x['n']) for name, x in m['kinds'].items()},
        }
    ev = {}
    ecoacc = {}
    games = 0
    for d in runs:
        games += d['games']
        for k, v in d['events'].items():
            ev[k] = ev.get(k, 0) + v
        for k, v in d['avgEco'].items():
            ecoacc[k] = ecoacc.get(k, 0) + v * d['games']
    for k in ecoacc:
        ecoacc[k] = round(ecoacc[k] / max(1, games), 1)
    print(json.dumps(out, ensure_ascii=False, indent=1))
    print('avgEco', json.dumps(ecoacc, ensure_ascii=False))
    print('games', games)
    print('events', json.dumps(ev, ensure_ascii=False))
