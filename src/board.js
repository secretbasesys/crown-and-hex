/* ============================================================
   크라운 앤 헥스 — 보드 (헥스 좌표·지도 생성·공급망 계산)
   ============================================================ */
(function (C) {
  'use strict';

  /* ---------- 시드 난수 ---------- */
  C.hashSeed = function (str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  C.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  function ri(rng, n) { return Math.floor(rng() * n); }
  function shuffle(rng, arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = ri(rng, i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  C.shuffle = shuffle;
  C.randInt = ri;

  /* ---------- 헥스 ---------- */
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  C.HEX = {
    DIRS: DIRS,
    key: (q, r) => q + ',' + r,
    parse: (k) => { const p = k.split(','); return { q: +p[0], r: +p[1] }; },
    dist: function (a, b) {
      const dq = a.q - b.q, dr = a.r - b.r, ds = (-a.q - a.r) - (-b.q - b.r);
      return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
    },
    neighbors: function (q, r) {
      return DIRS.map(d => ({ q: q + d[0], r: r + d[1] }));
    },
    inside: (q, r, R) => Math.abs(q) <= R && Math.abs(r) <= R && Math.abs(q + r) <= R
  };

  C.allHexes = function (R) {
    const out = [];
    for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (C.HEX.inside(q, r, R)) out.push({ q: q, r: r });
    return out;
  };

  /* ---------- 지도 생성 ---------- */
  C.genBoard = function (seed) {
    const rng = C.rng(seed);
    const R = C.RADIUS;
    const cells = {};
    C.allHexes(R).forEach(h => { cells[C.HEX.key(h.q, h.r)] = { q: h.q, r: h.r, t: 'meadow', b: null }; });
    const centerK = C.HEX.key(0, 0);
    const reserved = {};
    reserved[centerK] = 1;
    C.HEX.neighbors(0, 0).forEach(n => { if (cells[C.HEX.key(n.q, n.r)]) reserved[C.HEX.key(n.q, n.r)] = 1; });

    const keysOf = (t) => Object.keys(cells).filter(k => cells[k].t === t);
    const freeOuter = () => Object.keys(cells).filter(k => !reserved[k] && cells[k].t === 'meadow');

    function cluster(startK, n, t) {
      const got = [startK];
      cells[startK].t = t;
      let frontier = [startK];
      while (got.length < n && frontier.length) {
        const k = frontier.splice(ri(rng, frontier.length), 1)[0];
        const h = C.HEX.parse(k);
        const nb = shuffle(rng, C.HEX.neighbors(h.q, h.r).map(x => C.HEX.key(x.q, x.r)))
          .filter(x => cells[x] && cells[x].t === 'meadow' && !reserved[x] && got.indexOf(x) < 0);
        for (const x of nb) {
          if (got.length >= n) break;
          cells[x].t = t; got.push(x); frontier.push(x);
        }
      }
      return got;
    }

    // 강: 수도에서 바깥으로 흐르는 물길
    let start = C.HEX.neighbors(0, 0)[ri(rng, 6)];
    let riverPath = [C.HEX.key(start.q, start.r)];
    let cur = { q: start.q, r: start.r };
    for (let i = 0; i < 3; i++) {
      const opts = C.HEX.neighbors(cur.q, cur.r).filter(n => cells[C.HEX.key(n.q, n.r)] &&
        C.HEX.dist(n, { q: 0, r: 0 }) > C.HEX.dist(cur, { q: 0, r: 0 }) && riverPath.indexOf(C.HEX.key(n.q, n.r)) < 0);
      if (!opts.length) break;
      const nx = opts[ri(rng, opts.length)];
      riverPath.push(C.HEX.key(nx.q, nx.r)); cur = nx;
    }
    // 강에 곁가지를 하나 붙임
    const bend = C.HEX.parse(riverPath[Math.min(1, riverPath.length - 1)]);
    const side = shuffle(rng, C.HEX.neighbors(bend.q, bend.r)).find(n => {
      const k = C.HEX.key(n.q, n.r);
      return cells[k] && cells[k].t === 'meadow' && riverPath.indexOf(k) < 0 && C.HEX.dist(n, { q: 0, r: 0 }) >= 2;
    });
    if (side) riverPath.push(C.HEX.key(side.q, side.r));
    riverPath.forEach(k => { if (cells[k]) cells[k].t = 'river'; });

    // 숲 2덩이
    for (let i = 0; i < 2; i++) {
      const cand = shuffle(rng, freeOuter());
      if (cand.length) cluster(cand[0], 5 + ri(rng, 3), 'forest');
    }
    // 산맥 2덩이
    for (let i = 0; i < 2; i++) {
      const cand = shuffle(rng, freeOuter());
      if (cand.length) cluster(cand[0], 3 + ri(rng, 3), 'mountain');
    }
    // 광맥: 산맥 곁
    const mts = shuffle(rng, keysOf('mountain'));
    let veins = 0;
    for (const mk of mts) {
      if (veins >= 3) break;
      if (rng() < 0.65) { cells[mk].t = 'vein'; veins++; }
    }
    if (veins === 0) { const c = shuffle(rng, freeOuter())[0]; if (c) { cells[c].t = 'vein'; veins++; } }
    // 폐허
    const ruinsCand = shuffle(rng, freeOuter());
    for (let i = 0; i < 4 && i < ruinsCand.length; i++) cells[ruinsCand[i]].t = 'ruins';

    // 수도 아래 땅은 초원
    cells[centerK].t = 'meadow';
    cells[centerK].b = { t: 'capital', royal: 0, route: false };
    return cells;
  };

  C.josa = function (word, withB, withoutB) {
    if (!word) return '';
    const c = word.charCodeAt(word.length - 1);
    const has = (c - 0xAC00) % 28 > 0;
    return word + (has ? withB : withoutB);
  };

  /* ---------- 비용 계산 ---------- */
  C.crisisRelief = function (st) {
    return (st.crisisRelief || 0) + (st.relics.indexOf('r_ring') >= 0 ? 1 : 0);
  };

  /* 계절 위기 강도 (끝없는 개척에서는 12턴마다 +1, 60턴 이후에는 10턴마다 +1 더) */
  C.endlessCrisisExtra = function (st) {
    if (!st || !st.endless) return 0;
    const t = st.turn || 21;
    const base = Math.floor(Math.max(0, t - 21) / 12);
    const deep = Math.floor(Math.max(0, t - 61) / 10);
    return base + deep;
  };
  /* 산적 피해 — 끝없는 개척 60턴 이후에는 방어로 완전히 지울 수 없다(최소 25%). */
  C.banditLossOf = function (st, cs, relief, defense, reduce) {
    const base = 3 + cs * 2;
    let loss = Math.max(0, base - relief * 2 - defense * 2 - (reduce || 0));
    if (st && st.endless && (st.turn || 0) >= 61) loss = Math.max(Math.round(base * 0.25), loss);
    return loss;
  };
  C.crisisStrength = function (st) {
    const asc = C.ASC[st.asc] || C.ASC[0];
    return Math.max(0, asc.crisis + C.endlessCrisisExtra(st) - C.crisisRelief(st));
  };

  C.costOf = function (st, type, hex) {
    const def = C.BUILD[type];
    const cost = {};
    Object.keys(def.cost || {}).forEach(k => { cost[k] = def.cost[k]; });
    const leader = C.LEADER[st.leader];
    if (type === 'farm' && leader.perks.farmCost) cost.gold = Math.max(0, (cost.gold || 0) - leader.perks.farmCost);
    const bc = leader.perks.buildCost && leader.perks.buildCost[type];
    if (bc) Object.keys(bc).forEach(k => { cost[k] = Math.max(0, (cost[k] || 0) + bc[k]); });
    if (hex && hex.t === 'forest' && st.relics.indexOf('r_moss') >= 0) cost.wood = Math.max(0, (cost.wood || 0) - 1);
    if (st.relics.indexOf('r_cart') >= 0) cost.wood = Math.max(0, (cost.wood || 0) - 2);
    let half = false;
    if (hex && hex.t === 'ruins' && st.relics.indexOf('r_key') >= 0) half = true;
    if (st.relics.indexOf('r_banner') >= 0 && !st.seasonFirstUsed) half = true;
    if (half) Object.keys(cost).forEach(k => { cost[k] = Math.ceil(cost[k] / 2); });
    return cost;
  };

  C.canAfford = function (st, cost) {
    return (st.res.gold >= (cost.gold || 0)) && (st.res.wood >= (cost.wood || 0)) && (st.res.iron >= (cost.iron || 0));
  };

  /* 강 타일이거나 강과 맞닿은 땅 */
  C.nearRiver = function (st, hex) {
    if (!hex) return false;
    if (hex.t === 'river') return true;
    return C.HEX.neighbors(hex.q, hex.r).some(n => {
      const nb = st.board[C.HEX.key(n.q, n.r)];
      return nb && nb.t === 'river';
    });
  };

  /* 계열 태그 건물 수 (유물의 태그 보너스 포함) */
  C.tagCount = function (st, tag) {
    let n = 0;
    Object.keys(st.board).forEach(k => {
      const b = st.board[k].b;
      if (!b || b.t === 'capital') return;
      if ((C.BUILD[b.t].tags || []).indexOf(tag) >= 0) n++;
    });
    st.relics.forEach(id => {
      const fx = (C.RELIC[id] && C.RELIC[id].fx) || {};
      if (fx.tagBonus && fx.tagBonus[tag]) n += fx.tagBonus[tag];
    });
    return n;
  };

  C.canPlace = function (st, type, hex) {
    if (!hex) return { ok: false, reason: '땅을 찾을 수 없습니다' };
    if (hex.b) return { ok: false, reason: '이미 건물이 있습니다' };
    if (type === 'capital') return { ok: false, reason: '왕성은 하나뿐입니다' };
    const def = C.BUILD[type];
    if (def.unique && Object.keys(st.board).some(k => st.board[k].b && st.board[k].b.t === type)) {
      return { ok: false, reason: def.name + '은(는) 하나만 세울 수 있습니다' };
    }
    if (def.terrain && def.terrain.indexOf(hex.t) < 0) {
      const names = def.terrain.map(t => C.TERRAIN[t].name).join('·');
      return { ok: false, reason: names + '에만 세울 수 있습니다' };
    }
    if (def.needsRiver && !C.nearRiver(st, hex)) {
      return { ok: false, reason: '강가에만 세울 수 있습니다' };
    }
    const cost = C.costOf(st, type, hex);
    if (!C.canAfford(st, cost)) {
      const miss = [];
      if (st.res.gold < (cost.gold || 0)) miss.push('금화 ' + (cost.gold - st.res.gold));
      if (st.res.wood < (cost.wood || 0)) miss.push('목재 ' + (cost.wood - st.res.wood));
      if (st.res.iron < (cost.iron || 0)) miss.push('철재 ' + (cost.iron - st.res.iron));
      return { ok: false, reason: miss.join(', ') + ' 부족' };
    }
    return { ok: true, cost: cost };
  };

  /* ---------- 공급망·산출 계산 ---------- */
  const TIER_MULT = [0, 1, 1.45, 1.9];
  C.TIER_NAME = ['공급 없음', '자립', '번영', '황금기'];
  C.TIER_COLOR = ['#b45a5a', '#d8cba0', '#ff9f4a', '#ffd84d'];

  C.evaluate = function (st) {
    const hasR = (id) => st.relics.indexOf(id) >= 0;
    const relicFx = (k) => st.relics.reduce((n, id) => n + (((C.RELIC[id] || {}).fx || {})[k] || 0), 0);
    const leader = C.LEADER[st.leader];
    const keys = Object.keys(st.board);
    const producers = [], consumers = [];
    let buildings = 0, granaries = 0, chapels = 0, tradePost = false, defense = 0, forests = 0;
    let guildCount = 0, shops = 0, harborCount = 0;
    let shipyards = 0, smelters = 0, cathedrals = 0, mines = 0;
    const aqueducts = [];
    const tagCount = {};
    Object.keys(C.TAGS).forEach(t => { tagCount[t] = 0; });

    keys.forEach(k => {
      const hx = st.board[k];
      if (!hx.b) return;
      const t = hx.b.t;
      if (t === 'capital') return;
      buildings++;
      if (t === 'granary') granaries++;
      if (t === 'chapel') chapels++;
      if (t === 'trade') tradePost = true;
      if (t === 'aqueduct') aqueducts.push(k);
      if (t === 'guild') guildCount++;
      if (t === 'harbor') harborCount++;
      if (t === 'shipyard') shipyards++;
      if (t === 'smelter') smelters++;
      if (t === 'cathedral') cathedrals++;
      if (t === 'mine') mines++;
      if (t === 'village' || t === 'market') shops++;
      if (hx.t === 'forest') forests++;
      defense += (C.BUILD[t].defense || 0);
      (C.BUILD[t].tags || []).forEach(tg => { if (tagCount[tg] != null) tagCount[tg]++; });
    });
    defense += (st.bonus && st.bonus.defense) || 0;
    defense += relicFx('defense');

    /* 계열 시너지 */
    st.relics.forEach(id => {
      const fx = (C.RELIC[id] && C.RELIC[id].fx) || {};
      if (!fx.tagBonus) return;
      Object.keys(fx.tagBonus).forEach(tg => { if (tagCount[tg] != null) tagCount[tg] += fx.tagBonus[tg]; });
    });
    const synTier = {};
    C.SYNERGY.forEach(sy => {
      const n = tagCount[sy.id] || 0;
      synTier[sy.id] = n >= sy.at[1] ? 2 : n >= sy.at[0] ? 1 : 0;
    });
    const SYNERGY_GOLD = [0, 2, 5], SYNERGY_GRAIN = [0, 2, 4], SYNERGY_PRESTIGE = [0, 1, 3], SYNERGY_DEF = [0, 2, 4];

    const link2 = hasR('r_seal') || tradePost;
    const cs = (C.ASC[st.asc] || C.ASC[0]).crisis + C.endlessCrisisExtra(st);
    const relief = C.crisisRelief(st);
    const crisis = st.crisis;

    keys.forEach(k => {
      const hx = st.board[k];
      if (!hx.b) return;
      const t = hx.b.t;
      const def = C.BUILD[t];
      if (!def || def.kind === 'capital') return;
      if (def.kind === 'producer') {
        let amt = def.base + ((def.terrainBonus || {})[hx.t] || 0);
        if (def.riverAdj) {
          const hq = hx.q, hr = hx.r;
          const nearRiver = C.HEX.neighbors(hq, hr).some(n => {
            const nb = st.board[C.HEX.key(n.q, n.r)];
            return nb && nb.t === 'river';
          });
          if (nearRiver) amt += def.riverAdj + (leader.perks.riverFarm || 0);
        }
        if (hasR('r_compass')) amt += 1;
        if (leader.perks.producerFlatBuild && leader.perks.producerFlatBuild[t]) amt += leader.perks.producerFlatBuild[t];
        if (leader.perks.producerMult && leader.perks.producerMult[t]) amt = Math.round(amt * leader.perks.producerMult[t]);
        if (crisis && crisis.id === 'drought' && (t === 'farm' || t === 'windmill') && hx.t !== 'river') amt -= Math.max(0, (1 + (cs >= 2 ? 1 : 0)) - relief);
        if (hasR('r_acorn') && def.res === 'wood') amt += Math.floor(forests / 2);
        producers.push({ key: k, t: t, res: def.res, amount: Math.max(0, amt) });
      } else if (def.kind === 'consumer') {
        consumers.push({ key: k, t: t, need: def.need });
      }
    });

    const links = [];
    if (aqueducts.length) {
      producers.forEach(p => {
        if (p.t !== 'farm') return;
        const pk = C.HEX.parse(p.key);
        if (aqueducts.some(a => C.HEX.dist(C.HEX.parse(a), pk) <= 2)) p.amount += 1;
      });
    }
    consumers.forEach(c => {
      const hx = st.board[c.key];
      const cdef = C.BUILD[c.t];
      const reach = (link2 || hx.b.route || (cdef && cdef.reach2)) ? 2 : 1;
      const linked = producers.filter(p => p.res === c.need && C.HEX.dist(C.HEX.parse(p.key), C.HEX.parse(c.key)) <= reach);
      linked.forEach(p => links.push({ a: p.key, b: c.key, res: c.need }));
      let count = linked.length + (hasR('r_feather') ? 1 : 0) + (hx.b.royal || 0);
      const tier = Math.min(3, count);
      c.links = linked.length;
      c.tier = tier;
    });

    const inc = { grain: 0, wood: 0, iron: 0, gold: 0 };
    producers.forEach(p => { inc[p.res] += p.amount; });

    let prestige = 1; // 수도
    inc.gold += 3;
    let plague = 0;
    if (crisis && crisis.id === 'plague') plague = Math.min(0.85, Math.max(0, 0.25 + 0.1 * cs - 0.1 * chapels - 0.12 * relief));
    const flat = relicFx('gold');
    inc.gold += flat + (leader.perks.gold || 0) + ((st.bonus && st.bonus.gold) || 0);
    inc.grain += (leader.perks.grain || 0);
    if (guildCount) inc.gold += guildCount * shops;
    /* 시너지·유물 가산 */
    inc.gold += SYNERGY_GOLD[synTier.commerce];
    inc.grain += SYNERGY_GRAIN[synTier.agri];
    prestige += SYNERGY_PRESTIGE[synTier.faith];
    defense += SYNERGY_DEF[synTier.military];
    st.relics.forEach(id => {
      const fx = (C.RELIC[id] && C.RELIC[id].fx) || {};
      if (!fx.perTag) return;
      const p = fx.perTag;
      const n = Math.min(p.max, Math.floor((tagCount[p.tag] || 0) / p.per));
      if (!n) return;
      if (p.res === 'gold') inc.gold += n;
      else if (p.res === 'grain') inc.grain += n;
      else if (p.res === 'prestige') prestige += n;
      else if (p.res === 'defense') defense += n;
    });
    if (hasR('r_crown')) prestige += 1;
    /* v2.8 — 고유 건물 묶음 유물 */
    const portCount = shipyards + (tradePost ? 1 : 0) + harborCount;
    if (hasR('r_beacon')) inc.gold += Math.min(6, portCount);
    if (hasR('r_slag')) inc.iron += Math.min(6, mines + smelters);
    if (hasR('r_altar')) prestige += Math.min(4, chapels);
    if (hasR('r_keystone')) {
      const uniques = (smelters > 0 ? 1 : 0) + (cathedrals > 0 ? 1 : 0) + (harborCount > 0 ? 1 : 0);
      prestige += Math.min(3, uniques);
    }
    if (leader.perks.defensePrestige) prestige += Math.floor(defense / leader.perks.defensePrestige);

    consumers.forEach(c => {
      const def = C.BUILD[c.t];
      const mult = TIER_MULT[c.tier];
      let out = {};
      Object.keys(def.out).forEach(s => { out[s] = Math.round(def.out[s] * mult); });
      // 지도자·유물 배율
      const bm = Object.assign({}, leader.perks.buildMult || {});
      if (hasR('r_scales')) bm.market = (bm.market || 1) * 1.5;
      if (bm[c.t]) Object.keys(out).forEach(s => { out[s] = Math.round(out[s] * bm[c.t]); });
      if (hasR('r_anvil') && c.t === 'forge') { out.gold = (out.gold || 0) + 1; }
      /* v2.4 신규 건물의 이웃 시너지 (공급이 이어진 건물만) */
      if (c.tier > 0 && def.nearMine) {
        const near = producers.filter(p => p.t === 'mine' &&
          C.HEX.dist(C.HEX.parse(p.key), C.HEX.parse(c.key)) <= 1).length;
        if (near) out.gold = (out.gold || 0) + near * def.nearMine.gold;
      }
      if (c.tier > 0 && def.perChapel && chapels) out.prestige = (out.prestige || 0) + chapels * def.perChapel.prestige;
      if (c.tier > 0 && harborCount && (c.t === 'shipyard' || c.t === 'trade')) out.gold = (out.gold || 0) + harborCount * 2;
      if (plague > 0 && c.tier > 0) Object.keys(out).forEach(s => { out[s] = Math.max(0, Math.round(out[s] * (1 - plague))); });
      if (st.famine && c.tier > 0) Object.keys(out).forEach(s => { out[s] = Math.max(0, Math.floor(out[s] / 2)); });
      c.out = out;
      inc.gold += out.gold || 0;
      prestige += out.prestige || 0;
    });

    /* v3.2 — 황금기 수에 비례하는 유물 (황금의 뿔피리 등) */
    st.relics.forEach(id => {
      const fx = (C.RELIC[id] && C.RELIC[id].fx) || {};
      if (!fx.perTier3) return;
      const p = fx.perTier3;
      const n = Math.min(p.max || 9, consumers.filter(c => c.tier >= 3).length);
      if (!n) return;
      if (p.res === 'prestige') prestige += n * (p.amount || 1);
      else if (p.res === 'gold') inc.gold += n * (p.amount || 1);
      else if (p.res === 'grain') inc.grain += n * (p.amount || 1);
    });

    let upkeep = Math.max(0, Math.ceil(buildings / 2) - granaries) + (hasR('r_lantern') ? 0 : 0);
    if (crisis && crisis.id === 'frost') upkeep += Math.max(0, 2 + cs - granaries - relief - relicFx('frostReduce'));
    upkeep += ((C.ASC[st.asc] || C.ASC[0]).upkeep || 0);
    upkeep = Math.max(0, upkeep + relicFx('upkeep'));
    upkeep = Math.max(0, upkeep);

    const eco = {
      inc: inc, prestige: prestige, upkeep: upkeep, defense: defense,
      links: links, producers: producers, consumers: consumers,
      buildings: buildings, link2: link2, relief: relief,
      syn: tagCount, synTier: synTier, harbors: harborCount,
      banditLoss: (crisis && crisis.id === 'bandit') ? C.banditLossOf(st, cs, relief, defense, relicFx('banditReduce')) : 0,
      plague: plague
    };
    st.eco = eco;
    return eco;
  };

  C.incomeLine = function (eco) {
    const p = [];
    if (eco.inc.grain) p.push((eco.inc.grain > 0 ? '+' : '') + eco.inc.grain + ' 식량');
    if (eco.inc.wood) p.push('+' + eco.inc.wood + ' 목재');
    if (eco.inc.iron) p.push('+' + eco.inc.iron + ' 철재');
    if (eco.inc.gold) p.push('+' + eco.inc.gold + ' 금화');
    if (eco.prestige) p.push('+' + eco.prestige + ' 명성');
    return p.join(' · ');
  };
})(window.CAH);
