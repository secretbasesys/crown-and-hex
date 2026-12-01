/* ============================================================
   크라운 앤 헥스 — 엔진 (상태·턴·드래프트·저장)
   ============================================================ */
(function (C) {
  'use strict';

  const SAVE = 'cah.save.v1';
  const META = 'cah.meta.v1';

  /* ---------- 메타(영구 기록) ---------- */
  C.loadMeta = function () {
    try {
      const raw = localStorage.getItem(META);
      if (raw) {
        const m = JSON.parse(raw);
        return Object.assign(JSON.parse(JSON.stringify(C.META_DEFAULT)), m);
      }
    } catch (e) { /* 손상된 기록은 새로 시작 */ }
    return JSON.parse(JSON.stringify(C.META_DEFAULT));
  };
  C.meta = C.loadMeta();
  C.saveMeta = function () { try { localStorage.setItem(META, JSON.stringify(C.meta)); } catch (e) {} };

  C.todayKey = function () {
    const d = new Date();
    const p = (n) => (n < 10 ? '0' + n : '' + n);
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };

  /* ---------- 새 왕국 ---------- */
  C.BUILD_LIMIT = 2;

  C.BASE_DECK = ['c_farm', 'c_farm', 'c_lumber', 'c_lumber', 'c_mine', 'c_village', 'c_village',
    'c_market', 'c_windmill', 'd_harvest', 'd_timber', 'd_subsidy'];

  C.newRun = function (opts) {
    opts = opts || {};
    if (opts.retry) { C.meta.retries = (C.meta.retries || 0) + 1; C.saveMeta(); }
    const mode = opts.mode || 'campaign';
    let seedText = opts.seedText || '';
    if (mode === 'daily') seedText = 'daily-' + C.todayKey();
    if (!seedText) seedText = 'crown-' + Date.now() + '-' + Math.floor(Math.random() * 1e6);
    const seed = C.hashSeed(seedText);
    const asc = Math.max(0, Math.min(8, opts.asc || 0));
    const ascD = C.ASC[asc];
    const leaderId = opts.leader || (mode === 'daily' ? C.LEADER_IDS[seed % C.LEADER_IDS.length] : 'pioneer');
    const L = C.LEADER[leaderId];

    const st = {
      v: 1, seed: seed, seedText: seedText, leader: leaderId, asc: asc, mode: mode,
      turn: 1, endless: false, finished: false, victory: false,
      res: {
        gold: Math.max(8, L.start.gold - ascD.start),
        wood: Math.max(2, L.start.wood - Math.floor(ascD.start / 3)),
        iron: Math.max(0, L.start.iron - Math.floor(ascD.start / 4)),
        grain: L.start.grain
      },
      prestige: 0, seasonStartPrestige: 0, seasonBuilds: 0, buildsThisTurn: 0,
      board: C.genBoard(seed),
      hand: [], deck: [], discard: [],
      relics: [L.relic],
      crisis: null, crisisPower: 0, goal: null, // 위기 기본값은 evaluate가 승천에서 읽는다
      seasonFirstUsed: false, famine: false, charge: 1,
      bonus: { defense: L.perks.defense || 0, gold: 0 }, crisisRelief: 0, eventsSeen: [], pendingEvent: null,
      flags: {}, recordPlacement: null,
      log: [], stats: {
        built: 1, cardsPlayed: 0, tier3Best: 0, tier2Best: 0, relics: 1,
        routes: 0, reclaimed: 0, peakPrestige: 0, famineCount: 0,
        turnBuilds: 0, maxTurnBuilds: 0, seasons: 0, goalsMet: 0, events: 0, maxLinks: 0
      },
      phase: 'play', sel: null, target: null, preview: null,
      draft: null, pending: null, seasonResult: null, result: null,
      startedAt: Date.now()
    };

    // 덱
    let deck = C.BASE_DECK.slice().concat(L.deck);
    for (let i = 0; i < ascD.junk; i++) deck.push('d_junk');
    const rng = C.rng(seed ^ 0x9e3779b9);
    st.deck = C.shuffle(rng, deck);
    st.crisis = Object.assign({}, C.SEASON[0].crisis);
    st.goal = C.rollGoal(st, 0);
    C.st = st;
    C.drawCards(5);
    C.log('왕국을 세웠습니다. ' + L.name + '의 통치가 시작됩니다.', 'good');
    C.evaluate(st);
    C.checkAch();
    C.save();
    return st;
  };

  C.trackEco = function (st, eco) {
    eco = eco || C.evaluate(st);
    st.stats.tier3Best = Math.max(st.stats.tier3Best, eco.consumers.filter(c => c.tier >= 3).length);
    st.stats.tier2Best = Math.max(st.stats.tier2Best, eco.consumers.filter(c => c.tier >= 2).length);
    const ml = eco.consumers.reduce((m, c) => Math.max(m, c.links || 0), 0);
    st.stats.maxLinks = Math.max(st.stats.maxLinks || 0, ml);
  };

  C.rollGoal = function (st, season) {
    const endless = !!(st.endless && (st.turn || 0) >= 21);
    const pool = endless ? C.ENDLESS_GOAL_POOL : C.GOAL_POOL;
    const rng = C.rng((st.seed ^ (season * 7777 + st.turn * 31)) >>> 0);
    const g = pool[Math.floor(rng() * pool.length)];
    let target;
    if (endless) {
      target = C.endlessGoalTarget(st, g);
    } else {
      // 캠페인: 계절이 깊을수록 높아진다
      target = Math.max(1, Math.round(g.base + (g.step || 0) * season));
    }
    return { kind: g.kind, text: g.text.replace('%n', target), target: target, endless: endless };
  };

  /* 끝없는 개척 목표 — 지금 수입·보드에서 '한 단계 더'를 요구한다 */
  C.endlessGoalTarget = function (st, g) {
    const eco = st.eco || C.evaluate(st);
    const D = C.ENDLESS_DYN;
    const cap = D.cap || {};
    const extra = Math.floor(Math.max(0, (st.turn || 21) - 21) / 20);
    let v;
    if (g.dyn) {
      switch (g.dyn) {
        case 'prestige': v = Math.round(eco.prestige * D.prestige); break;
        case 'gold': v = Math.round(eco.inc.gold * (D.gold + extra * 2)); break;
        case 'tier2': v = eco.consumers.filter(c => c.tier >= 2).length + D.tier2; break;
        case 'links': v = eco.consumers.filter(c => c.links > 0).length + D.links; break;
        default: v = g.base || 1;
      }
      v = Math.max(g.base || 1, Math.round(v));
      if (cap[g.dyn] != null) v = Math.min(cap[g.dyn] + extra, v);
      // 깊어질수록 같은 조건도 조금씩 무거워진다
      v = Math.round(v * (1 + extra * 0.04));
    } else {
      // 고정 목표도 20턴마다 한 단계씩 올라간다 (황금기 5→7→9, 방어 5→8→10…)
      v = Math.round((g.base || 1) + (g.step20 || 0) * extra);
    }
    return Math.max(1, v);
  };

  C.goalValue = function (st, goal) {
    const eco = st.eco || C.evaluate(st);
    switch (goal.kind) {
      case 'prestige': return st.prestige;
      case 'prestigeGain': return Math.max(0, st.prestige - (st.seasonStartPrestige || 0));
      case 'buildings': return eco.buildings;
      case 'tier2': return eco.consumers.filter(c => c.tier >= 2).length;
      case 'tier3': return eco.consumers.filter(c => c.tier >= 3).length;
      case 'defense': return eco.defense;
      case 'gold': return st.res.gold;
      case 'seasonBuilds': return st.seasonBuilds || 0;
      case 'links': return eco.consumers.filter(c => c.links > 0).length;
      default: return 0;
    }
  };
  C.goalMet = function (st, goal) {
    goal = goal || st.goal;
    return C.goalValue(st, goal) >= goal.target;
  };

  /* ---------- 돌발 사건 ---------- */
  C.eventDue = function (st) {
    st = st || C.st;
    return !!(st && st.turn % 5 === 3);
  };

  C.rollEvent = function (st) {
    const season = Math.floor((st.turn - 1) / 5) % 4;
    const seen = st.eventsSeen || [];
    const pool = C.EVENT.filter(e => {
      const fits = e.seasons ? e.seasons.indexOf(season) >= 0 : (e.season === season || e.season === -1);
      return fits && C.eventVisible(st, e);
    });
    const rng = C.rng((st.seed ^ (st.turn * 6709 + 17)) >>> 0);
    // 연속 사건: 앞선 선택이 살아 있으면 먼저 이어 준다
    const chain = pool.filter(e => e.chain && seen.indexOf(e.id) < 0);
    if (chain.length) return { id: chain[Math.floor(rng() * chain.length)].id };
    let fresh = pool.filter(e => seen.indexOf(e.id) < 0);
    if (!fresh.length) { fresh = pool; st.eventsSeen = []; }
    if (!fresh.length) return null;
    return { id: fresh[Math.floor(rng() * fresh.length)].id };
  };

  /* 사건이 지금 조건(앞선 선택·계절 위기·끝없는 개척 구간)을 만족하는지 */
  C.eventVisible = function (st, ev) {
    if (!ev) return false;
    if (ev.endlessMin && (!st.endless || (st.turn || 0) < ev.endlessMin)) return false;
    if (ev.requires) {
      const flags = st.flags || {};
      if (!ev.requires.every(f => flags[f])) return false;
    }
    if (ev.needsCrisis && (!st.crisis || st.crisis.id !== ev.needsCrisis)) return false;
    return true;
  };

  /* 지금 고를 수 있는 선택지 (위기 조건부 선택지 포함) */
  C.eventChoices = function (st, ev) {
    if (!ev) return [];
    return ev.choices.filter(ch => !ch.whenCrisis || (st.crisis && st.crisis.id === ch.whenCrisis));
  };

  C.pendingEventDef = function (st) {
    st = st || C.st;
    if (!st || !st.pendingEvent) return null;
    return C.EVENT.filter(e => e.id === st.pendingEvent.id)[0] || null;
  };

  C.eventCostOk = function (st, ch) {
    return !ch.cost || C.canAfford(st, ch.cost);
  };

  C.applyFx = function (st, fx) {
    const parts = [];
    if (fx.res) {
      ['gold', 'grain', 'wood', 'iron'].forEach(k => {
        if (!fx.res[k]) return;
        st.res[k] = Math.max(0, st.res[k] + fx.res[k]);
      });
    }
    if (fx.prestige) st.prestige = Math.max(0, st.prestige + fx.prestige);
    if (fx.defense) st.bonus.defense = (st.bonus.defense || 0) + fx.defense;
    if (fx.crisisRelief) st.crisisRelief = (st.crisisRelief || 0) + fx.crisisRelief;
    if (fx.goldPerTurn) {
      st.bonus.gold = (st.bonus.gold || 0) + fx.goldPerTurn;
      parts.push('매 턴 금화 +' + fx.goldPerTurn);
    }
    if (fx.reclaim) {
      const ruins = Object.keys(st.board).filter(k => st.board[k].t === 'ruins' && !st.board[k].b);
      for (let i = 0; i < fx.reclaim && i < ruins.length; i++) { st.board[ruins[i]].t = 'meadow'; st.stats.reclaimed++; }
    }
    if (fx.relic) {
      let id = fx.relic;
      if (id === 'random') {
        const pool = Object.keys(C.RELIC).filter(r => st.relics.indexOf(r) < 0 && (!C.RELIC[r].endlessOnly || st.endless));
        if (pool.length) {
          const rng = C.rng((st.seed ^ (st.turn * 8101 + st.relics.length * 131)) >>> 0);
          id = pool[Math.floor(rng() * pool.length)];
        } else id = null;
      }
      if (id && st.relics.indexOf(id) < 0) { C.grantRelic(id); parts.push('유물 «' + C.RELIC[id].name + '»'); }
    }
    if (fx.card) {
      const names = [];
      fx.card.forEach(id => {
        if (!C.CARD[id]) return;
        if (st.hand.length < C.handSize(st)) st.hand.push(id);
        else st.deck.push(id);
        names.push(C.CARD[id].name);
      });
      if (names.length) parts.push('카드 ' + names.join('·'));
    }
    const num = (n) => (n > 0 ? '+' + n : '' + n);
    if (fx.res) {
      const NM = { gold: '금화', grain: '식량', wood: '목재', iron: '철재' };
      ['gold', 'grain', 'wood', 'iron'].forEach(k => { if (fx.res[k]) parts.unshift(NM[k] + ' ' + num(fx.res[k])); });
    }
    if (fx.prestige) parts.unshift('명성 ' + num(fx.prestige));
    if (fx.defense) parts.unshift('방어 ' + num(fx.defense));
    if (fx.crisisRelief) parts.unshift('이번 계절 위기 ' + num(-fx.crisisRelief));
    return parts.join(', ');
  };

  C.applyEventChoice = function (i) {
    const st = C.st;
    const def = C.pendingEventDef(st);
    if (!def) return { ok: false };
    const ch = C.eventChoices(st, def)[i];
    if (!ch) return { ok: false };
    if (ch.cost && !C.canAfford(st, ch.cost)) return { ok: false, reason: C.poorText(st, ch.cost) };
    if (ch.cost) {
      ['gold', 'wood', 'iron', 'grain'].forEach(k => { if (ch.cost[k]) st.res[k] = Math.max(0, st.res[k] - ch.cost[k]); });
    }
    let msg = C.applyFx(st, ch.fx || {});
    if (st.relics.indexOf('r_chainring') >= 0) {
      st.res.gold += 6; st.prestige += 2;
      msg = (msg ? msg + ', ' : '') + '연쇄의 고리 — 금화 +6·명성 +2';
    }
    st.flags = st.flags || {};
    if (ch.flag) st.flags[ch.flag] = true;
    st.eventsSeen.push(def.id);
    st.stats.events = (st.stats.events || 0) + 1;
    if (def.chain) st.stats.chains = (st.stats.chains || 0) + 1;
    C.log('«' + def.name + '» · ' + ch.label + (msg ? ' — ' + msg : ''), 'event');
    st.pendingEvent = null;
    C.evaluate(st);
    C.openDraft('turn');
    return { ok: true, msg: msg, name: def.name, label: ch.label };
  };

  /* ---------- 카드 ---------- */
  C.handSize = function (st) {
    st = st || C.st;
    let n = 5;
    if (st.relics.indexOf('r_hourglass') >= 0) n += 1;
    if (C.tagCount(st, 'arcane') >= 6) n += 1;
    return Math.min(7, n);
  };

  C.drawCards = function (n) {
    const st = C.st;
    for (let i = 0; i < n; i++) {
      if (st.hand.length >= C.handSize(st)) break;
      if (!st.deck.length) {
        if (!st.discard.length) break;
        const rng = C.rng((st.seed ^ (st.turn * 9173 + st.hand.length * 13)) >>> 0);
        st.deck = C.shuffle(rng, st.discard);
        st.discard = [];
      }
      st.hand.push(st.deck.pop());
    }
  };

  C.save = function () {
    try {
      if (!C.st) return;
      const copy = JSON.parse(JSON.stringify(C.st));
      copy.eco = null;
      localStorage.setItem(SAVE, JSON.stringify(copy));
    } catch (e) {}
  };
  C.hasSave = function () {
    try {
      const raw = localStorage.getItem(SAVE);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1 || !s.board) return null;
      if (s.finished) return null;
      return s;
    } catch (e) { return null; }
  };
  C.resume = function () {
    const s = C.hasSave();
    if (!s) return null;
    s.eco = null;
    C.st = s;
    C.evaluate(s);
    return s;
  };
  C.clearSave = function () { try { localStorage.removeItem(SAVE); } catch (e) {} };

  /* ---------- 기록 ---------- */
  C.log = function (text, kind) {
    const st = C.st;
    if (!st) return;
    st.log.push({ t: st.turn, text: text, kind: kind || 'info' });
    if (st.log.length > 60) st.log.splice(0, st.log.length - 60);
  };

  /* ---------- 선택·건설 ---------- */
  C.placeableSet = function () {
    const st = C.st;
    const out = {};
    if (!st || !st.sel) return out;
    const card = C.CARD[st.hand[st.sel.i]];
    if (!card || card.type !== 'building') return out;
    Object.keys(st.board).forEach(k => {
      const chk = C.canPlace(st, card.build, st.board[k]);
      if (chk.ok) out[k] = chk.cost;
    });
    return out;
  };

  C.targetSet = function () {
    const st = C.st;
    const out = {};
    if (!st || !st.target) return out;
    const card = C.CARD[st.hand[st.target.i]];
    if (!card || !card.target) return out;
    Object.keys(st.board).forEach(k => {
      const hx = st.board[k];
      if (card.target === 'consumer') {
        if (hx.b && C.BUILD[hx.b.t].kind === 'consumer') out[k] = true;
      } else if (card.target === 'ruins') {
        if (hx.t === 'ruins' && !hx.b) out[k] = true;
      } else if (card.target === 'river') {
        if (hx.t === 'river' && !hx.b) out[k] = true;
      } else if (card.target === 'building') {
        if (hx.b && hx.b.t !== 'capital') out[k] = true;
      }
    });
    return out;
  };

  C.selectHand = function (i) {
    const st = C.st;
    if (!st || st.phase !== 'play') return { mode: 'blocked' };
    const id = st.hand[i];
    const card = C.CARD[id];
    if (!card) return { mode: 'blocked' };
    st.preview = null;
    if (card.type === 'building') {
      if ((st.buildsThisTurn || 0) >= C.BUILD_LIMIT) {
        st.sel = null;
        return { mode: 'limit', reason: '이번 턴에는 ' + C.BUILD_LIMIT + '채까지 세울 수 있습니다' };
      }
      st.sel = { i: i };
      st.target = null;
      const def = C.BUILD[card.build];
      let openTerrain = 0;
      Object.keys(st.board).forEach(k => {
        const hx = st.board[k];
        if (hx.b) return;
        if (def.terrain && def.terrain.indexOf(hx.t) < 0) return;
        if (def.needsRiver && !C.nearRiver(st, hx)) return;
        openTerrain++;
      });
      const places = Object.keys(C.placeableSet()).length;
      if (!openTerrain) {
        st.sel = null;
        const names = def.terrain ? def.terrain.map(t => C.TERRAIN[t].name).join('·') : '지을 수 있는';
        return { mode: 'noPlace', reason: names + ' 땅이 없습니다' };
      }
      if (!places) {
        let cheapest = null;
        Object.keys(st.board).forEach(k => {
          const hx = st.board[k];
          if (hx.b) return;
          if (def.terrain && def.terrain.indexOf(hx.t) < 0) return;
          const c = C.costOf(st, card.build, hx);
          const w = (c.gold || 0) + (c.wood || 0) * 2 + (c.iron || 0) * 2;
          if (!cheapest || w < cheapest.w) cheapest = { w: w, c: c };
        });
        return { mode: 'poor', reason: C.poorText(st, cheapest ? cheapest.c : def.cost) };
      }
      return { mode: 'place', count: places };
    }
    // 칙령
    if (card.cost && !C.canAfford(st, card.cost)) return { mode: 'poor', reason: C.poorText(st, card.cost) };
    if (card.target) {
      st.sel = null; st.target = { i: i };
      const set = C.targetSet();
      if (!Object.keys(set).length) {
        st.target = null;
        const why = card.target === 'ruins' ? '개간할 폐허가 없습니다' : card.target === 'river' ? '다리를 놓을 강이 없습니다' : card.target === 'building' ? '철거할 건물이 없습니다' : '소비 건물이 없습니다';
        return { mode: 'noTarget', reason: why };
      }
      return { mode: 'target', kind: card.target, count: Object.keys(set).length };
    }
    C.applyDecree(i, null);
    return { mode: 'applied' };
  };

  C.poorText = function (st, cost) {
    const miss = [];
    if (st.res.gold < (cost.gold || 0)) miss.push('금화 ' + (cost.gold - st.res.gold));
    if (st.res.wood < (cost.wood || 0)) miss.push('목재 ' + (cost.wood - st.res.wood));
    if (st.res.iron < (cost.iron || 0)) miss.push('철재 ' + (cost.iron - st.res.iron));
    return miss.length ? miss.join(', ') + ' 부족' : '비용이 부족합니다';
  };

  C.cancelSelection = function () {
    if (!C.st) return;
    C.st.sel = null; C.st.target = null; C.st.preview = null;
  };

  /* 가상 배치 후 증감 미리보기 */
  C.simPlace = function (type, key) {
    const st = C.st;
    const before = C.evaluate(st);
    const clone = {
      res: Object.assign({}, st.res), board: {}, relics: st.relics, leader: st.leader,
      asc: st.asc, crisis: st.crisis, famine: st.famine,
      bonus: Object.assign({}, st.bonus || {}), crisisRelief: st.crisisRelief,
      seasonFirstUsed: st.seasonFirstUsed, flags: st.flags,
      turn: st.turn, endless: st.endless
    };
    Object.keys(st.board).forEach(k => { clone.board[k] = { q: st.board[k].q, r: st.board[k].r, t: st.board[k].t, b: st.board[k].b ? Object.assign({}, st.board[k].b) : null }; });
    const hx = clone.board[key];
    hx.b = { t: type, royal: 0, route: false };
    const after = C.evaluate(clone);
    C.evaluate(st);
    const d = {
      grain: after.inc.grain - before.inc.grain,
      wood: after.inc.wood - before.inc.wood,
      iron: after.inc.iron - before.inc.iron,
      gold: after.inc.gold - before.inc.gold,
      prestige: after.prestige - before.prestige
    };
    const cAfter = after.consumers.filter(c => c.key === key)[0];
    const gained = after.consumers.filter(c => before.consumers.filter(b => b.key === c.key && b.tier === c.tier).length === 0);
    let tierUp = null;
    gained.forEach(c => {
      const b = before.consumers.filter(x => x.key === c.key)[0];
      if (b && c.tier > b.tier) tierUp = { key: c.key, from: b.tier, to: c.tier };
    });
    return { diff: d, consumer: cAfter || null, tierUp: tierUp, cost: C.costOf(st, type, st.board[key]) };
  };

  C.tapHex = function (key) {
    const st = C.st;
    if (!st) return { mode: 'none' };
    if (st.phase !== 'play') return { mode: 'blocked' };
    if (st.target) return C.applyTarget(key);
    if (st.sel) {
      const card = C.CARD[st.hand[st.sel.i]];
      const hex = st.board[key];
      const chk = C.canPlace(st, card.build, hex);
      if (!chk.ok) return { mode: 'invalid', reason: chk.reason };
      if (st.preview === key) return C.confirmPlace();
      st.preview = key;
      const sim = C.simPlace(card.build, key);
      return { mode: 'preview', key: key, cost: chk.cost, sim: sim };
    }
    if (st.board[key].b) return { mode: 'info', info: C.hexInfo(key) };
    return { mode: 'empty', terrain: st.board[key].t };
  };

  C.confirmPlace = function () {
    const st = C.st;
    if (!st || !st.sel || !st.preview) return { ok: false };
    if ((st.buildsThisTurn || 0) >= C.BUILD_LIMIT) return { ok: false, reason: '이번 턴에는 ' + C.BUILD_LIMIT + '채까지 세울 수 있습니다' };
    const key = st.preview;
    const cardId = st.hand[st.sel.i];
    const card = C.CARD[cardId];
    const hex = st.board[key];
    const chk = C.canPlace(st, card.build, hex);
    if (!chk.ok) return { ok: false, reason: chk.reason };
    if (!C.canAfford(st, chk.cost)) return { ok: false, reason: C.poorText(st, chk.cost) };
    const ecoBefore = C.evaluate(st);
    st.res.gold = Math.max(0, st.res.gold - (chk.cost.gold || 0));
    st.res.wood = Math.max(0, st.res.wood - (chk.cost.wood || 0));
    st.res.iron = Math.max(0, st.res.iron - (chk.cost.iron || 0));
    hex.b = { t: card.build, royal: 0, route: false };
    st.hand.splice(st.sel.i, 1);
    st.discard.push(cardId);
    if (st.relics.indexOf('r_banner') >= 0) st.seasonFirstUsed = true;
    st.stats.built++;
    st.buildsThisTurn = (st.buildsThisTurn || 0) + 1;
    st.seasonBuilds = (st.seasonBuilds || 0) + 1;
    st.stats.turnBuilds = (st.stats.turnBuilds || 0) + 1;
    st.stats.maxTurnBuilds = Math.max(st.stats.maxTurnBuilds, st.stats.turnBuilds);
    st.sel = null; st.preview = null;
    const eco = C.evaluate(st);
    C.trackEco(st, eco);
    const promoted = [];
    eco.consumers.forEach(c => {
      const b = ecoBefore.consumers.filter(x => x.key === c.key)[0];
      const from = b ? b.tier : 0;
      if (c.tier > from) promoted.push({ key: c.key, from: from, to: c.tier, name: C.BUILD[c.t].name });
    });
    C.log(C.josa(C.BUILD[card.build].name, '을', '를') + ' 세웠습니다.', 'build');
    C.save(); C.checkAch();
    return { ok: true, key: key, type: card.build, eco: eco, promoted: promoted };
  };

  C.hexInfo = function (key) {
    const st = C.st;
    const hx = st.board[key];
    const eco = st.eco || C.evaluate(st);
    const t = hx.b && hx.b.t;
    const info = { key: key, terrain: hx.t, terrainName: C.TERRAIN[hx.t].name };
    if (!t) return info;
    const def = C.BUILD[t];
    info.type = t; info.name = def.name; info.kind = def.kind; info.desc = def.desc;
    if (def.kind === 'producer') {
      const p = eco.producers.filter(x => x.key === key)[0];
      info.amount = p ? p.amount : 0; info.res = def.res;
    } else if (def.kind === 'consumer') {
      const c = eco.consumers.filter(x => x.key === key)[0];
      info.tier = c ? c.tier : 0; info.links = c ? c.links : 0;
      info.out = c ? c.out : {}; info.need = def.need;
      info.royal = hx.b.royal || 0; info.route = !!hx.b.route;
    } else {
      info.out = def.out;
    }
    return info;
  };

  /* ---------- 칙령 ---------- */
  C.applyTarget = function (key) {
    const st = C.st;
    if (!st.target) return { mode: 'none' };
    const i = st.target.i;
    const card = C.CARD[st.hand[i]];
    const hx = st.board[key];
    if (card.target === 'consumer') {
      if (!hx.b || C.BUILD[hx.b.t].kind !== 'consumer') return { mode: 'invalid', reason: '소비 건물을 골라 주세요' };
    } else if (card.target === 'ruins') {
      if (hx.t !== 'ruins' || hx.b) return { mode: 'invalid', reason: '빈 폐허를 골라 주세요' };
    } else if (card.target === 'river') {
      if (hx.t !== 'river' || hx.b) return { mode: 'invalid', reason: '건물이 없는 강을 골라 주세요' };
    } else if (card.target === 'building') {
      if (!hx.b || hx.b.t === 'capital') return { mode: 'invalid', reason: '철거할 건물을 골라 주세요' };
    }
    C.applyDecree(i, key);
    return { mode: 'applied', key: key };
  };

  C.applyDecree = function (i, key) {
    const st = C.st;
    const id = st.hand[i];
    const card = C.CARD[id];
    if (card.cost) {
      st.res.gold = Math.max(0, st.res.gold - (card.cost.gold || 0));
      st.res.wood = Math.max(0, st.res.wood - (card.cost.wood || 0));
      st.res.iron = Math.max(0, st.res.iron - (card.cost.iron || 0));
    }
    st.hand.splice(i, 1);
    st.discard.push(id);
    st.stats.cardsPlayed++;
    st.sel = null; st.target = null; st.preview = null;
    let msg = '';

    switch (id) {
      case 'd_harvest': st.res.grain += 10; msg = '식량 +10'; break;
      case 'd_timber': st.res.wood += 8; msg = '목재 +8'; break;
      case 'd_prospect': st.res.iron += 6; msg = '철재 +6'; break;
      case 'd_subsidy': st.res.gold += 14; msg = '금화 +14'; break;
      case 'd_forage': st.res.grain += 4; st.res.iron += 2; msg = '식량 +4, 철재 +2'; break;
      case 'd_levy': st.res.gold += 10; st.prestige = Math.max(0, st.prestige - 2); msg = '금화 +10, 명성 -2'; break;
      case 'd_bounty': st.res.gold += 6; st.prestige += 3; msg = '금화 +6, 명성 +3'; break;
      case 'd_route':
        st.board[key].b.route = true; st.stats.routes++;
        msg = C.BUILD[st.board[key].b.t].name + '에 교역로를 냈습니다'; break;
      case 'd_patent':
        st.board[key].b.royal = (st.board[key].b.royal || 0) + 1;
        msg = C.BUILD[st.board[key].b.t].name + '에 왕실 인가를 내렸습니다'; break;
      case 'd_demolish': {
        const def = C.BUILD[st.board[key].b.t];
        const back = Math.floor((def.cost.gold || 0) / 2);
        st.res.gold += back;
        const nm = def.name;
        st.board[key].b = null;
        st.stats.built = Math.max(1, st.stats.built - 1);
        msg = C.josa(nm, '을', '를') + ' 헐었습니다 (금화 +' + back + ')';
        break;
      }
      case 'd_reclaim':
        st.board[key].t = 'meadow'; st.stats.reclaimed++;
        msg = '폐허를 초원으로 개간했습니다'; break;
      case 'd_bridge':
        st.board[key].t = 'meadow';
        msg = '강 위에 다리를 놓아 초원이 되었습니다'; break;
      case 'd_irrigation': st.hand.push('c_aqueduct'); st.res.wood += 3; msg = '수로 1장, 목재 +3'; break;
      case 'd_charter': st.hand.push('c_guild'); st.res.gold += 4; msg = '길드회관 1장, 금화 +4'; break;
      case 'd_scholars': st.hand.push('c_library'); st.prestige += 3; msg = '도서관 1장, 명성 +3'; break;
      case 'd_harbor': st.hand.push('c_shipyard'); st.res.gold += 5; msg = '조선소 1장, 금화 +5'; break;
      case 'd_levee':
        st.crisisRelief = (st.crisisRelief || 0) + 2;
        msg = '이번 계절 위기 강도 -2'; break;
      case 'd_militia':
        st.bonus.defense += 2; msg = '방어 +2'; break;
      case 'd_pilgrimage': st.prestige += 9; msg = '명성 +9'; break;
      case 'd_windfall': st.res.gold += 18; st.prestige = Math.max(0, st.prestige - 2); msg = '금화 +18, 명성 -2'; break;
      case 'd_census': C.drawCards(2); msg = '카드 2장을 뽑았습니다'; break;
      case 'd_consecrate': st.hand.push('c_cathedral'); st.prestige += 3; msg = '대성당 1장, 명성 +3'; break;
      case 'd_dockyard': st.hand.push('c_harbor'); st.res.gold += 6; msg = '항구 1장, 금화 +6'; break;
      case 'd_smelt': st.hand.push('c_smelter'); st.res.iron += 4; msg = '제련소 1장, 철재 +4'; break;
      case 'd_procession':
        st.prestige += 5; st.crisisRelief = (st.crisisRelief || 0) + 1;
        msg = '명성 +5, 이번 계절 위기 -1'; break;
      case 'd_patrol':
        st.bonus.defense += 1; st.crisisRelief = (st.crisisRelief || 0) + 2;
        msg = '방어 +1, 이번 계절 위기 -2'; break;
      case 'd_tradefair': st.hand.push('c_trade'); st.res.gold += 4; msg = '교역소 1장, 금화 +4'; break;
      case 'd_settlers':
        st.hand.push('c_village'); st.hand.push('c_village');
        msg = '손패에 마을 2장'; break;
      case 'd_festival': st.prestige += 8; msg = '명성 +8'; break;
      case 'd_audit': st.res.gold += 8; st.prestige += 3; msg = '금화 +8, 명성 +3'; break;
      case 'd_artisan': st.hand.push('c_forge'); st.res.iron += 2; msg = '대장간 1장, 철재 +2'; break;
      case 'd_smuggle':
        st.res.grain += 4; st.res.wood += 4; st.res.iron += 4; st.res.gold += 4;
        st.prestige = Math.max(0, st.prestige - 3); msg = '자원 +4씩, 명성 -3'; break;
      case 'd_muster': st.hand.push('c_watch'); st.res.gold += 4; msg = '망루 1장, 금화 +4'; break;
      case 'd_reliquary': {
        const pool = Object.keys(C.RELIC).filter(r => st.relics.indexOf(r) < 0 && (!C.RELIC[r].endlessOnly || st.endless));
        if (pool.length) {
          const rng = C.rng((st.seed ^ (st.turn * 4001 + st.relics.length * 97)) >>> 0);
          const got = pool[Math.floor(rng() * pool.length)];
          C.grantRelic(got); msg = '유물 «' + C.RELIC[got].name + '» 획득';
        } else { st.prestige += 10; msg = '명성 +10'; }
        break;
      }
      case 'd_vision':
        st.pendingVision = true; msg = '별빛이 내려옵니다'; break;
      case 'd_junk': msg = '부패한 장부를 태웠습니다'; break;
      default: msg = card.name + '을(를) 사용했습니다';
    }
    if (card.cost && card.cost.gold) msg += ' (금화 -' + card.cost.gold + ')';
    C.log(msg, 'decree');
    const eco = C.evaluate(st);
    C.trackEco(st, eco);
    C.save(); C.checkAch();
    return { ok: true, msg: msg };
  };

  C.grantRelic = function (id) {
    const st = C.st;
    if (st.relics.indexOf(id) >= 0) return;
    st.relics.push(id);
    st.stats.relics = st.relics.length;
    const fx = C.RELIC[id].fx || {};
    if (fx.onGet) {
      if (fx.onGet.gold) st.res.gold += fx.onGet.gold;
      if (fx.onGet.wood) st.res.wood += fx.onGet.wood;
      if (fx.onGet.iron) st.res.iron += fx.onGet.iron;
      if (fx.onGet.grain) st.res.grain += fx.onGet.grain;
      if (fx.onGet.prestige) st.prestige += fx.onGet.prestige;
    }
    if (C.meta.relicsSeen.indexOf(id) < 0) { C.meta.relicsSeen.push(id); C.saveMeta(); }
    C.evaluate(st);
  };

  /* ---------- 턴 종료 ---------- */
  C.endTurn = function () {
    const st = C.st;
    if (!st || st.phase !== 'play') return { ok: false };
    const eco = C.evaluate(st);
    const gain = {
      grain: eco.inc.grain, wood: eco.inc.wood, iron: eco.inc.iron, gold: eco.inc.gold,
      prestige: eco.prestige
    };
    st.res.grain += gain.grain; st.res.wood += gain.wood; st.res.iron += gain.iron; st.res.gold += gain.gold;
    st.prestige += gain.prestige;

    // 부패한 장부
    const junk = st.hand.filter(x => x === 'd_junk').length;
    if (junk) st.res.gold = Math.max(0, st.res.gold - junk);

    // 산적
    const bandit = eco.banditLoss;
    if (bandit) st.res.gold = Math.max(0, st.res.gold - bandit);

    // 식량 유지비
    const upkeep = eco.upkeep;
    let famine = false;
    if (st.res.grain < upkeep) {
      famine = true;
      st.res.grain = 0;
      const famineCut = st.relics.reduce((n, id) => n + (((C.RELIC[id] || {}).fx || {}).famineReduce || 0), 0);
      st.prestige = Math.max(0, st.prestige - Math.max(0, 4 - famineCut));
      st.stats.famineCount++;
      st.famine = true;
    } else {
      st.res.grain -= upkeep;
      st.famine = false;
    }
    st.stats.peakPrestige = Math.max(st.stats.peakPrestige, st.prestige);
    if (st.endless) C.trackEndless(st);

    const seasonEnd = (st.turn % 5 === 0);
    st.pending = {
      gain: gain, eco: eco, bandit: bandit, upkeep: upkeep, famine: famine, junk: junk,
      seasonEnd: seasonEnd, goalMet: seasonEnd ? C.goalMet(st) : false
    };
    st.phase = 'resolve';
    st.sel = null; st.target = null; st.preview = null;
    st.stats.turnBuilds = 0;
    C.save(); C.checkAch();
    return { ok: true, p: st.pending };
  };

  /* 계절 마무리 */
  C.afterResolve = function () {
    const st = C.st;
    const p = st.pending || {};
    if (p.seasonEnd) {
      st.stats.seasons++;
      const met = C.goalMet(st);
      const res = { met: met, goal: st.goal, value: C.goalValue(st, st.goal), reward: null, penalty: 0 };
      if (met) {
        st.stats.goalsMet++;
        const g = 12 + (st.relics.indexOf('r_bell') >= 0 ? 8 : 0);
        st.res.gold += g; st.res.wood += 4; st.prestige += 5;
        res.reward = { gold: g, wood: 4, prestige: 5 };
        C.log('계절 목표를 달성했습니다. 금화 +' + g + ', 목재 +4, 명성 +5', 'good');
      } else {
        st.prestige = Math.max(0, st.prestige - 8);
        res.penalty = 8;
        C.log('계절 목표를 놓쳤습니다. 명성 -8', 'bad');
      }
      st.seasonResult = res;
      st.phase = 'season';
      C.save();
      return { type: 'season', result: res };
    }
    if (C.eventDue(st)) {
      st.pendingEvent = C.rollEvent(st);
      st.phase = 'event';
      C.save();
      return { type: 'event', event: C.pendingEventDef(st) };
    }
    C.openDraft('turn');
    return { type: 'draft' };
  };

  C.closeSeason = function () {
    const st = C.st;
    st.seasonResult = null;
    if (st.turn >= 20 && !st.endless) {
      C.finishRun();
      return { type: 'over', result: st.result };
    }
    // 다음 계절 준비
    const nextSeason = Math.floor(st.turn / 5) % 4;
    st.crisis = Object.assign({}, C.SEASON[nextSeason].crisis);
    st.crisisPower = 0;
    st.goal = C.rollGoal(st, nextSeason);
    st.seasonFirstUsed = false;
    st.seasonStartPrestige = st.prestige;
    st.seasonBuilds = 0;
    st.charge = 1;
    st.crisisRelief = 0;
    if (st.relics.indexOf('r_map') >= 0) {
      const ruins = Object.keys(st.board).filter(k => st.board[k].t === 'ruins' && !st.board[k].b);
      if (ruins.length) { st.board[ruins[0]].t = 'meadow'; st.stats.reclaimed++; C.log('고지도가 폐허를 초원으로 이끌었습니다.', 'good'); }
    }
    st.phase = 'play';
    C.log(C.josa(C.SEASON[nextSeason].name, '이', '가') + ' 시작됩니다. 위기: ' + st.crisis.name, 'season');
    if (st.relics.indexOf('r_seedbank') >= 0) {
      st.res.grain += 8;
      C.log('종자 창고에서 식량 +8을 꺼냈습니다.', 'good');
    }
    C.evaluate(st);
    C.openDraft('turn');
    return { type: 'draft' };
  };

  /* ---------- 드래프트 ---------- */
  C.openDraft = function (reason) {
    const st = C.st;
    const lib = Object.keys(st.board).some(k => st.board[k].b && st.board[k].b.t === 'library');
    const arcane = C.tagCount(st, 'arcane') >= 3 ? 1 : 0;
    const n = 3 + (st.relics.indexOf('r_quill') >= 0 ? 1 : 0) + (lib ? 1 : 0) + arcane;
    const rng = C.rng((st.seed ^ (st.turn * 15731 + (reason === 'extra' ? 7 : 0))) >>> 0);
    const opts = [];
    const ownedRelics = st.relics.slice();
    const relicPool = Object.keys(C.RELIC).filter(r => ownedRelics.indexOf(r) < 0 && (!C.RELIC[r].endlessOnly || st.endless));
    const forceRelic = (st.turn % 5 === 0) && relicPool.length > 0;

    for (let i = 0; i < n; i++) {
      const r = rng();
      const wantRelic = (i === 0 && forceRelic) || r < 0.08;
      if (wantRelic && relicPool.length) {
        const id = relicPool[Math.floor(rng() * relicPool.length)];
        relicPool.splice(relicPool.indexOf(id), 1);
        opts.push({ type: 'relic', id: id });
        continue;
      }
      if (r > 0.86) {
        opts.push({ type: 'res', res: { gold: 14, wood: 5, iron: 3 } });
        continue;
      }
      const pool = C.CARD_LIST.filter(c => c !== 'c_capital' && c !== 'd_junk');
      const weights = pool.map(c => C.CARD[c].rarity === 'epic' ? 1 : C.CARD[c].rarity === 'rare' ? 3 : 7);
      let tot = weights.reduce((a, b) => a + b, 0), pick = rng() * tot;
      let id = pool[0];
      for (let j = 0; j < pool.length; j++) { pick -= weights[j]; if (pick <= 0) { id = pool[j]; break; } }
      opts.push({ type: 'card', id: id });
    }
    st.draft = { options: opts, reason: reason, rerolled: false };
    st.phase = 'draft';
    C.save();
    return st.draft;
  };

  C.takeDraft = function (i) {
    const st = C.st;
    if (!st.draft) return { ok: false };
    const opt = st.draft.options[i];
    if (!opt) return { ok: false };
    let msg = '';
    if (opt.type === 'card') {
      if (st.hand.length < C.handSize(st)) st.hand.push(opt.id);
      else st.discard.push(opt.id);
      msg = '«' + C.CARD[opt.id].name + '» 카드를 얻었습니다';
    } else if (opt.type === 'relic') {
      C.grantRelic(opt.id);
      msg = '유물 «' + C.RELIC[opt.id].name + '» 획득';
    } else {
      st.res.gold += opt.res.gold; st.res.wood += opt.res.wood; st.res.iron += opt.res.iron;
      msg = '금화 +' + opt.res.gold + ', 목재 +' + opt.res.wood + ', 철재 +' + opt.res.iron;
    }
    C.log(msg, 'reward');
    const reason = st.draft.reason;
    st.draft = null;
    if (reason === 'extra') {
      st.phase = 'play';
      C.evaluate(st);
      C.save();
      return { ok: true, msg: msg, extra: true };
    }
    C.nextTurn();
    return { ok: true, msg: msg };
  };

  C.skipDraft = function () {
    const st = C.st;
    if (!st.draft) return { ok: false };
    st.res.gold += 6;
    C.log('보상을 건너뛰고 금화 +6을 받았습니다.', 'reward');
    const reason = st.draft.reason;
    st.draft = null;
    if (reason === 'extra') { st.phase = 'play'; C.save(); return { ok: true, extra: true }; }
    C.nextTurn();
    return { ok: true };
  };

  C.rerollDraft = function () {
    const st = C.st;
    if (!st.draft) return;
    if (st.relics.indexOf('r_orb') < 0) return;
    if (st.draft.rerolled) return;
    st.draft.rerolled = true;
    st.pendingReroll = true;
    C.openDraft(st.draft.reason);
    st.draft.rerolled = true;
  };

  C.nextTurn = function () {
    const s = C.st;
    s.turn++;
    s.phase = 'play';
    s.buildsThisTurn = 0;
    s.sel = null; s.target = null; s.preview = null;
    s.draft = null;
    C.drawCards(C.handSize(s) - s.hand.length);
    C.evaluate(s);
    s.stats.peakPrestige = Math.max(s.stats.peakPrestige, s.prestige);
    C.save();
    C.checkAch();
    return s;
  };

  /* 시즌 충전(별의 수정) */
  C.useCharge = function () {
    const st = C.st;
    if (!st || st.relics.indexOf('r_crystal') < 0 || st.charge <= 0) return { ok: false };
    st.charge--;
    st.res.gold += 10; st.res.grain += 4; st.res.wood += 4; st.res.iron += 4;
    C.log('별의 수정이 빛났습니다. 금화 +10, 자원 +4씩', 'good');
    C.evaluate(st); C.save();
    return { ok: true };
  };

  C.prestigeTarget = function (st) {
    st = st || C.st;
    return 125 + C.ASC[st.asc].goal;
  };

  /* ---------- 완주 ---------- */
  C.gradeOf = function (r) {
    if (r.endless) {
      const ratio = r.prestige / r.target;
      return { g: ratio >= 1.5 ? 'S' : ratio >= 1.2 ? 'A' : 'B', name: '끝없는 왕국' };
    }
    if (!r.victory) return { g: 'C', name: '미완의 왕국' };
    const ratio = r.prestige / r.target;
    if (ratio >= 1.5) return { g: 'S', name: '전설의 왕국' };
    if (ratio >= 1.2) return { g: 'A', name: '번영한 왕국' };
    return { g: 'B', name: '왕관의 왕국' };
  };

  C.finishRun = function () {
    const st = C.st;
    if (st.finished) return st.result;
    st.finished = true;
    const eco = st.eco || C.evaluate(st);
    C.trackEco(st, eco);
    const target = C.prestigeTarget(st);
    const victory = st.endless ? false : st.prestige >= target;
    st.victory = victory;
    st.phase = 'over';
    let rankIdx = 0;
    C.RANK.forEach((r, i) => { if (st.prestige >= r.at) rankIdx = i; });
    st.result = {
      victory: victory, prestige: st.prestige, target: target,
      turn: st.turn, leader: st.leader, asc: st.asc, mode: st.mode,
      stats: st.stats, endless: st.endless, seedText: st.seedText,
      relics: st.relics.length, buildings: eco.buildings,
      rank: C.RANK[rankIdx].name, golden: st.stats.tier3Best, maxLinks: st.stats.maxLinks || 0
    };
    st.result.grade = C.gradeOf(st.result);
    if (st.endless) {
      st.result.endless = true;
      st.result.depth = C.endlessDepth(st);
      C.trackEndless(st);
      st.result.placement = C.recordEndless(st, st.result);
    } else {
      st.result.placement = C.recordRun(st, st.result);
    }
    st.recordPlacement = st.result.placement;
    const m = C.meta;
    m.games++;
    if (victory) {
      m.wins++;
      m.leadersWon[st.leader] = (m.leadersWon[st.leader] || 0) + 1;
      m.ascWon[st.asc] = (m.ascWon[st.asc] || 0) + 1;
      if (st.mode === 'daily') {
        const d = C.todayKey();
        m.dailyBest[d] = Math.max(m.dailyBest[d] || 0, st.prestige);
      }
    }
    m.bestPrestige = Math.max(m.bestPrestige || 0, st.prestige);
    m.cardsPlayed = (m.cardsPlayed || 0) + st.stats.cardsPlayed;
    m.buildingsBuilt = (m.buildingsBuilt || 0) + st.stats.built;
    C.saveMeta();
    C.checkAch(true);
    C.clearSave();
    return st.result;
  };

  /* ---------- 기록(로컬 리더보드) ---------- */
  C.recordKeyOf = function (st) {
    return st.mode === 'daily' ? C.todayKey() : 'general';
  };
  C.recordsFor = function (mode, dateKey) {
    const m = C.meta;
    if (!m.records) m.records = { daily: {}, general: [], endless: [] };
    if (!m.records.daily) m.records.daily = {};
    if (!m.records.general) m.records.general = [];
    if (!m.records.endless) m.records.endless = [];
    if (mode === 'daily') return m.records.daily[dateKey || C.todayKey()] || [];
    if (mode === 'endless') return m.records.endless;
    return m.records.general;
  };

  /* 끝없는 개척 — 도달 턴과 최고 명성을 따로 남긴다 */
  C.endlessDepth = function (st) { return Math.max(0, (st.turn || 21) - 20); };
  C.trackEndless = function (st) {
    const m = C.meta;
    if (!m.endlessBest) m.endlessBest = { turn: 0, prestige: 0, leader: '', seed: '' };
    const b = m.endlessBest;
    let dirty = false;
    if (st.turn > (b.turn || 0)) { b.turn = st.turn; b.leader = st.leader; b.seed = st.seedText || ''; dirty = true; }
    if (st.prestige > (b.prestige || 0)) { b.prestige = st.prestige; dirty = true; }
    if (dirty) C.saveMeta();
  };
  C.recordEndless = function (st, r) {
    const m = C.meta;
    const list = C.recordsFor('endless');
    const entry = {
      seed: r.seedText || '', leader: r.leader, asc: r.asc, turn: r.turn, depth: C.endlessDepth(st),
      p: r.prestige, best: (r.stats && r.stats.peakPrestige) || r.prestige,
      date: C.todayKey(), ts: Date.now(), mode: st.mode
    };
    list.push(entry);
    list.sort((a, b) => (b.turn - a.turn) || (b.p - a.p) || (b.best - a.best));
    while (list.length > 30) list.pop();
    C.saveMeta();
    return list.indexOf(entry);
  };
  C.dailyDates = function () {
    const d = (C.meta.records && C.meta.records.daily) || {};
    return Object.keys(d).filter(k => (d[k] || []).length).sort().reverse();
  };
  C.recordRun = function (st, r) {
    const m = C.meta;
    const list = C.recordsFor(st.mode, C.todayKey());
    if (st.mode === 'daily' && !m.records.daily[C.todayKey()]) m.records.daily[C.todayKey()] = list;
    const entry = {
      seed: r.seedText || '', leader: r.leader, asc: r.asc, g: r.grade.g, p: r.prestige,
      target: r.target, rank: r.rank || '', win: !!r.victory, mode: st.mode,
      date: C.todayKey(), ts: Date.now()
    };
    list.push(entry);
    list.sort((a, b) => (b.p - a.p) || (b.asc - a.asc) || ((b.win ? 1 : 0) - (a.win ? 1 : 0)));
    while (list.length > 40) list.pop();
    C.saveMeta();
    return list.indexOf(entry);
  };

  C.continueEndless = function () {
    const st = C.st;
    st.endless = true;
    st.finished = false;
    st.victory = false;
    st.phase = 'play';
    st.turn = 21;
    st.crisis = Object.assign({}, C.SEASON[0].crisis);
    st.crisisPower = 0;
    st.goal = C.rollGoal(st, 0);
    st.seasonFirstUsed = false;
    st.seasonStartPrestige = st.prestige;
    st.seasonBuilds = 0;
    st.charge = 1;
    st.crisisRelief = 0;
    C.evaluate(st);
    C.save();
    return st;
  };

  /* ---------- 업적 ---------- */
  C.checkAch = function (final) {
    const st = C.st;
    if (!st) return [];
    const m = C.meta;
    const eco = st.eco || C.evaluate(st);
    const got = [];
    const unlock = (id) => {
      if (m.ach.indexOf(id) < 0) { m.ach.push(id); got.push(id); }
    };
    if (st.finished && !st.endless) unlock('a_first');
    if (st.victory) {
      unlock('a_win');
      if (st.mode === 'daily') unlock('a_daily');
      if (st.stats.famineCount === 0) unlock('a_nofamine');
      const lw = Object.keys(m.leadersWon).filter(k => k);
      if (lw.length >= 4) unlock('a_leaders');
      if (st.asc >= 1) unlock('a_asc1');
      if (st.asc >= 3) unlock('a_asc3');
      if (st.asc >= 5) unlock('a_asc5');
    }
    if (st.stats.peakPrestige >= 150 || st.prestige >= 150) unlock('a_p150');
    if (st.stats.peakPrestige >= 250 || st.prestige >= 250) unlock('a_p250');
    if (eco.buildings >= 12) unlock('a_b12');
    if (eco.buildings >= 20) unlock('a_b20');
    if (eco.buildings >= 28) unlock('a_b28');
    const t3 = eco.consumers.filter(c => c.tier >= 3).length;
    if (t3 >= 1) unlock('a_t3_1');
    if (st.stats.tier3Best >= 3) unlock('a_t3_3');
    if (st.stats.tier3Best >= 5) unlock('a_t3_5');
    if (st.relics.length >= 5) unlock('a_r5');
    if (st.relics.length >= 10) unlock('a_r10');
    if (st.relics.length >= 20) unlock('a_r20');
    if (st.stats.routes >= 3) unlock('a_routes');
    if (st.stats.reclaimed >= 3) unlock('a_reclaim');
    if ((m.cardsPlayed || 0) + st.stats.cardsPlayed >= 100) unlock('a_cards100');
    if (st.stats.goalsMet >= 4) unlock('a_goal4');
    if (st.endless && st.turn > 30) unlock('a_endless');
    if (st.endless && st.turn >= 40) unlock('a_endless20');
    if (st.endless && st.turn >= 60) unlock('a_endless40');
    if (st.endless && (st.stats.peakPrestige >= 400 || st.prestige >= 400)) unlock('a_endless_p400');
    if (st.endless && st.turn >= 80) unlock('a_endless60');
    if (st.endless && st.turn >= 100) unlock('a_endless80');
    if (['r_sigil', 'r_horn', 'r_bulwark'].every(r => st.relics.indexOf(r) >= 0)) unlock('a_imperial');
    if (C.EVENT.filter(e => e.endlessMin).every(e => st.eventsSeen.indexOf(e.id) >= 0)) unlock('a_endless_ev');
    if ((st.stats.events || 0) >= 1) unlock('a_ev1');
    if ((st.stats.events || 0) >= 4) unlock('a_ev4');
    const synOn = C.SYNERGY.filter(s => C.tagCount(st, s.id) >= s.at[0]).length;
    if (synOn >= 1) unlock('a_syn1');
    if (synOn >= 5) unlock('a_syn5');
    if (st.stats.tier3Best >= 7) unlock('a_t3_7');
    if (st.stats.peakPrestige >= 300 || st.prestige >= 300) unlock('a_p300');
    if (st.victory && st.asc >= 8) unlock('a_asc8');
    if (st.result && st.result.grade && !st.endless) {
      if (st.result.grade.g === 'A' || st.result.grade.g === 'S') unlock('a_grade_a');
      if (st.result.grade.g === 'S') unlock('a_grade_s');
    }
    const lwAll = Object.keys(m.leadersWon || {}).filter(k => k && m.leadersWon[k] > 0);
    if (lwAll.length >= 5) unlock('a_leader5');
    if (lwAll.length >= 7) unlock('a_leader7');
    if (lwAll.length >= 9) unlock('a_leader9');
    if ((m.retries || 0) >= 1) unlock('a_retry');
    if (st.relics.length >= 28) unlock('a_r28');
    if (st.relics.length >= 34) unlock('a_r34');
    if (st.victory && st.asc >= 6) unlock('a_asc6');
    if ((st.stats.chains || 0) >= 1) unlock('a_chain');
    if (['smelter', 'cathedral', 'harbor'].every(t => Object.keys(st.board).some(k => st.board[k].b && st.board[k].b.t === t))) unlock('a_new3');
    if (st.recordPlacement === 0) unlock('a_rec1');
    if (got.length) { C.saveMeta(); if (C.onAch) { try { C.onAch(got); } catch (e) {} } }
    return got;
  };
})(window.CAH);
