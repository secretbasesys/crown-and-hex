/* ============================================================
   크라운 앤 헥스 — 화면 (UI)
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.Audio;
  const UI = {};
  C.UI = UI;

  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.prototype.slice.call((root || document).querySelectorAll(s));
  const assetUrl = (n) => (C.assetMap && C.assetMap[n]) || ('assets/' + n + '.webp');
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const fmt = (n) => (n || 0).toLocaleString('ko-KR');
  const RES = ['grain', 'wood', 'iron', 'gold'];
  const RES_NAME = { grain: '식량', wood: '목재', iron: '철재', gold: '금화' };

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function imgEl(name, cls) {
    const i = document.createElement('img');
    i.src = assetUrl(name);
    i.alt = '';
    if (cls) i.className = cls;
    i.draggable = false;
    return i;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  const DECREE_ART = {
    d_harvest: 'i_grain', d_timber: 'i_wood', d_prospect: 'i_iron', d_subsidy: 'i_gold',
    d_forage: 'i_grain', d_levy: 'i_gold', d_bounty: 'i_prestige',
    d_audit: 'i_gold', d_smuggle: 'k_supply', d_route: 'k_route', d_patent: 'k_patent',
    d_reclaim: 'k_reclaim', d_settlers: 'b_village', d_festival: 'k_festival', d_artisan: 'b_forge',
    d_muster: 'b_watch', d_vision: 'k_fate', d_reliquary: 'k_relic', d_junk: 'k_junk',
    d_demolish: 'k_demolish', d_irrigation: 'b_aqueduct', d_charter: 'i_crest', d_scholars: 'b_library',
    d_harbor: 'b_shipyard', d_levee: 'k_route', d_militia: 'b_watch', d_pilgrimage: 'k_festival',
    d_windfall: 'i_gold', d_bridge: 'k_route', d_census: 'k_supply',
    d_consecrate: 'b_cathedral', d_dockyard: 'b_harbor', d_smelt: 'b_smelter',
    d_procession: 'k_procession', d_patrol: 'k_patrol', d_tradefair: 'b_trade'
  };
  const DECREE_SUB = {
    d_harvest: '식량 +10', d_timber: '목재 +8', d_prospect: '철재 +6', d_subsidy: '금화 +14',
    d_forage: '식량+4 철재+2', d_levy: '금화+10 명성-2', d_bounty: '금화+6 명성+3',
    d_audit: '금화8 · 명성3', d_smuggle: '자원+4 · 명성-3', d_route: '두 칸 연결', d_patent: '티어 +1',
    d_reclaim: '폐허 → 초원', d_settlers: '마을 2장', d_festival: '명성 +8', d_artisan: '대장간 + 철재2',
    d_muster: '망루 + 금화4', d_vision: '즉시 드래프트', d_reliquary: '유물 1개', d_junk: '효과 없음',
    d_demolish: '건물 철거', d_irrigation: '수로 + 목재3', d_charter: '길드회관 · 금화4',
    d_scholars: '도서관 · 명성3', d_harbor: '조선소 · 금화5', d_levee: '이번 계절 위기 -2',
    d_militia: '방어 +2', d_pilgrimage: '명성 +9', d_windfall: '금화+18 · 명성-2',
    d_bridge: '강 → 초원', d_census: '카드 2장',
    d_consecrate: '대성당 + 명성3', d_dockyard: '항구 + 금화6', d_smelt: '제련소 + 철재4',
    d_procession: '명성5 · 위기-1', d_patrol: '방어1 · 위기-2', d_tradefair: '교역소 + 금화4'
  };
  const SHORT_OUT = {
    village: '식량 → 금화2·명성1', chapel: '식량 → 명성2', market: '목재 → 금화3',
    forge: '철재 → 금화2·명성1', keep: '철재 → 명성2·방어', mage: '목재 → 명성2',
    granary: '식량 → 금화1·유지-1', trade: '목재 → 금화2·교역', watch: '철재 → 명성1·방어',
    observatory: '철재 → 명성3', aqueduct: '철재 → 금화2·관개', shipyard: '목재 → 금화4',
    library: '목재 → 명성2·선택+1', guild: '철재 → 금화2·명성1',
    smelter: '철재 → 금화2·광산+1', cathedral: '식량 → 명성4·예배당+1', harbor: '목재 → 금화5·조선+2'
  };

  let toastN = 0;

  /* ================= 부팅 ================= */
  function boot() {
    C.meta = C.loadMeta();
    A.enabled = C.meta.sound !== false;
    C.Render.preload();
    C.onAch = function (ids) {
      ids.forEach((id, i) => {
        const a = C.ACH.filter(x => x.id === id)[0];
        if (!a) return;
        setTimeout(() => { A.sfx('reward'); toast('업적 · ' + a.name, 'good'); }, 500 + i * 800);
      });
    };
    bindGlobal();
    refreshTitle();
    setAppHeight();
    window.addEventListener('resize', setAppHeight);
    window.addEventListener('orientationchange', () => setTimeout(setAppHeight, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', setAppHeight);
  }

  function setAppHeight() {
    const raw = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const vh = Math.max(320, Math.round(raw));
    document.documentElement.style.setProperty('--appH', vh + 'px');
    if (C.Render && C.Render.resize) C.Render.resize();
  }

  function bindGlobal() {
    $('#btn-new').addEventListener('click', () => { A.sfx('click'); openLeaderModal({ mode: 'campaign' }); });
    $('#btn-daily').addEventListener('click', () => { A.sfx('click'); openLeaderModal({ mode: 'daily' }); });
    $('#btn-records').addEventListener('click', () => { A.sfx('click'); openRecords(); });
    $('#btn-codex').addEventListener('click', () => { A.sfx('click'); openCodex(); });
    $('#btn-ach').addEventListener('click', () => { A.sfx('click'); openAch(); });
    $('#btn-resume').addEventListener('click', () => {
      A.sfx('click');
      if (C.resume()) enterGame(); else { refreshTitle(); toast('이어할 왕국이 없습니다', 'bad'); }
    });
    $('#btn-menu').addEventListener('click', openMenu);
    $('#btn-sound').addEventListener('click', toggleSound);
    $('#btn-end').addEventListener('click', onEndTurn);
    $('#btn-cancel').addEventListener('click', () => {
      C.cancelSelection(); renderAll(); A.sfx('click');
    });
    $('#crisisChip').addEventListener('click', showCrisisInfo);
    const useCharge = () => {
      const r = C.useCharge();
      if (r.ok) { A.sfx('reward'); toast('별의 수정: 금화 +10, 자원 +4씩', 'good'); renderAll(); }
      else toast('이번 계절에는 이미 썼습니다', 'bad');
    };
    $('#btn-charge').addEventListener('click', useCharge);
    $('#btn-charge-m').addEventListener('click', useCharge);
    const board = $('#board');
    board.addEventListener('pointerdown', onBoardTap);
    board.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerdown', () => { if (C.st && A.enabled) A.startBgm(); }, { once: true });
  }

  /* ================= 타이틀 ================= */
  function refreshTitle() {
    C.meta = C.loadMeta();
    const saved = C.hasSave();
    const rb = $('#btn-resume');
    if (saved) {
      rb.classList.remove('hidden');
      const s = C.SEASON[Math.floor((saved.turn - 1) / 5) % 4];
      $('#resumeInfo').textContent = ' · ' + saved.turn + '턴 ' + s.name;
    } else {
      rb.classList.add('hidden');
    }
    const m = C.meta;
    $('#metaLine').textContent = '왕국 ' + (m.games || 0) + '회 · 왕관 ' + (m.wins || 0) + '회 · 최고 명성 ' + fmt(m.bestPrestige || 0);
    $('#verLine').textContent = 'v' + C.VERSION + ' · 오늘의 왕국 ' + C.todayKey().slice(5).replace('-', '.');
    const db = Math.max((m.dailyBest || {})[C.todayKey()] || 0, dailyTop(C.todayKey()));
    $('#btn-daily').textContent = '오늘의 왕국';
    const eb = m.endlessBest || {};
    $('#metaLine').textContent = '왕국 ' + (m.games || 0) + '회 · 왕관 ' + (m.wins || 0) + '회 · 최고 명성 ' + fmt(m.bestPrestige || 0) +
      (eb.turn ? ' · 무한 ' + Math.max(0, eb.turn - 20) + '턴' : (db ? ' · 오늘 ' + fmt(db) : ''));
  }

  function dailyTop(key) {
    const list = C.recordsFor('daily', key);
    return list.length ? list[0].p : 0;
  }

  function showScreen(name) {
    document.body.dataset.screen = name;
    $('#scr-title').classList.toggle('hidden', name !== 'title');
    $('#scr-game').classList.toggle('hidden', name !== 'game');
  }

  /* ================= 지도자 선택 ================= */
  function openLeaderModal(opts) {
    opts = opts || {};
    const mode = opts.mode || 'campaign';
    const daily = mode === 'daily';
    const todaySeed = C.hashSeed('daily-' + C.todayKey());
    const dailyLeader = C.LEADER_IDS[todaySeed % C.LEADER_IDS.length];
    let sel = daily ? dailyLeader : (C.meta.lastLeader || 'pioneer');
    let asc = Math.max(0, Math.min(8, C.meta.lastAsc || 0));
    let seedInput = null;

    const root = openModal('<div class="sheetHead"></div>');
    const sheet = $('.sheet', root);
    sheet.innerHTML = '';

    const head = el('div');
    head.innerHTML = '<h2>' + (daily ? '오늘의 왕국' : '지도자를 고르세요') + '</h2>' +
      '<p class="sub">' + (daily
        ? '오늘의 시드로 왕국을 세웁니다. 같은 날에는 같은 지도가 펼쳐집니다.'
        : '지도자마다 시작 자원과 유물, 전용 카드가 다릅니다.') + '</p>';
    sheet.appendChild(head);

    const grid = el('div', 'leaderGrid');
    Object.keys(C.LEADER).forEach(id => {
      const L = C.LEADER[id];
      const card = el('button', 'leaderCard' + (id === sel ? ' sel' : ''));
      card.dataset.leader = id;
      card.appendChild(imgEl(L.portrait));
      const info = el('div');
      info.innerHTML = '<div class="lcName">' + esc(L.name) + '</div>' +
        '<div class="lcTitle">' + esc(L.short) + ' · 유물 «' + esc(C.RELIC[L.relic].name) + '»</div>' +
        '<div class="lcPerk">' + esc(L.shortDesc || L.desc) + '</div>';
      card.appendChild(info);
      if (daily && id !== dailyLeader) card.style.display = 'none';
      card.addEventListener('click', () => {
        if (daily) return;
        sel = id; A.sfx('click');
        $$('.leaderCard', sheet).forEach(c => c.classList.toggle('sel', c.dataset.leader === sel));
      });
      grid.appendChild(card);
    });
    sheet.appendChild(grid);

    if (daily) {
      const note = el('div', 'dailyNote');
      const top = C.recordsFor('daily').slice(0, 3);
      const bestLine = top.length
        ? '오늘 기록 ' + top.map((e, i) => (i + 1) + '위 ' + C.LEADER[e.leader].short + ' ' + e.p).join(' · ')
        : ((C.meta.dailyBest || {})[C.todayKey()] ? '오늘 최고 명성 <b>' + (C.meta.dailyBest || {})[C.todayKey()] + '</b>' : '아직 기록이 없습니다.');
      note.innerHTML = '오늘의 지도자 · <b>' + esc(C.LEADER[dailyLeader].name) + '</b><br>' +
        '난이도는 승천 0으로 고정됩니다. ' + bestLine +
        '<br>시드 ' + esc(C.todayKey().replace(/-/g, ''));
      sheet.appendChild(note);
    } else {
      const ascRow = el('div', 'ascRow');
      ascRow.innerHTML = '<span class="lbl">승천</span>' +
        '<button class="ascBtn" data-a="-1">◀</button>' +
        '<div style="flex:1"><b id="ascLabel"></b><p class="ascDesc" id="ascDesc"></p></div>' +
        '<button class="ascBtn" data-a="1">▶</button>';
      sheet.appendChild(ascRow);
      const paint = () => {
        const a = C.ASC[asc];
        $('#ascLabel').textContent = a.no + ' · ' + a.name;
        $('#ascDesc').textContent = a.desc;
      };
      ascRow.querySelectorAll('.ascBtn').forEach(b => b.addEventListener('click', () => {
        asc = Math.max(0, Math.min(8, asc + (+b.dataset.a)));
        A.sfx('click'); paint();
      }));
      paint();

      const seedRow = el('div', 'seedInputRow');
      seedRow.innerHTML = '<span class="lbl">시드</span>';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.placeholder = '비워 두면 새 지도';
      inp.value = C.meta.lastSeed || '';
      inp.maxLength = 40;
      inp.spellcheck = false;
      seedRow.appendChild(inp);
      sheet.appendChild(seedRow);
      sheet.appendChild(el('p', 'seedHint', '받은 시드를 붙여 넣으면 같은 지도로 시작합니다.'));
      seedInput = inp;
    }

    const btns = el('div', 'sheetBtns');
    const cancel = el('button', 'btn ghost', '취소');
    cancel.addEventListener('click', closeModal);
    const start = el('button', 'btn primary', daily ? '도전 시작' : '개척 시작');
    start.addEventListener('click', () => {
      C.meta.lastLeader = sel;
      C.meta.lastAsc = asc;
      const seedText = (seedInput && seedInput.value ? seedInput.value.trim() : '');
      C.meta.lastSeed = seedText;
      C.saveMeta();
      closeModal();
      C.newRun({ leader: sel, asc: daily ? 0 : asc, mode: mode, seedText: seedText || undefined });
      enterGame();
      A.sfx('season');
    });
    btns.appendChild(cancel); btns.appendChild(start);
    sheet.appendChild(btns);
  }

  /* ================= 게임 진입 ================= */
  let ro = null;
  function enterGame() {
    showScreen('game');
    C.Render.setup($('#board'), $('#fxLayer'));
    if (ro) ro.disconnect();
    if (window.ResizeObserver) {
      ro = new ResizeObserver(() => { C.Render.resize(); });
      ro.observe($('#boardWrap'));
    }
    setAppHeight();
    paintSound();
    renderAll();
    if (!C.meta.tutorialDone) openTutorial();
    else if (C.st.phase === 'draft') openDraftModal();
    else if (C.st.phase === 'event') openEventModal();
    else if (C.st.phase === 'season') openSeasonModal(C.st.seasonResult);
    else if (C.st.phase === 'over') openResultModal();
  }

  /* ================= 전체 렌더 ================= */
  function renderAll() {
    const st = C.st;
    if (!st) return;
    const eco = C.evaluate(st);
    const season = C.SEASON[Math.floor((st.turn - 1) / 5) % 4];

    const pImg = $('#hudPrestige img');
    if (!pImg.getAttribute('src')) pImg.src = assetUrl('i_prestige');
    $('#hudPrestige b').textContent = fmt(st.prestige);
    let rankIdx = 0;
    C.RANK.forEach((r, i) => { if (st.prestige >= r.at) rankIdx = i; });
    if (st.rankIdx == null) st.rankIdx = rankIdx;
    if (rankIdx > st.rankIdx) {
      st.rankIdx = rankIdx;
      setTimeout(() => { toast('왕국이 ' + C.josa(C.RANK[rankIdx].name, '으로', '로') + ' 성장했습니다', 'good'); A.sfx('reward'); }, 300);
    } else if (rankIdx < st.rankIdx) st.rankIdx = rankIdx;
    $('#hudPrestige').title = '명성 · ' + C.RANK[rankIdx].name;
    const rankEl = $('#rankName');
    if (rankEl) rankEl.textContent = C.RANK[rankIdx].name;
    const sImg = $('#hudSeason img');
    sImg.src = assetUrl(season.icon);
    $('#hudSeason .sname').textContent = season.name;
    $('#hudSeason .turn').textContent = st.endless ? ('무한 ' + C.endlessDepth(st) + '턴') : (st.turn + ' / 20');

    /* 자원 */
    const row = $('#resRow'); row.innerHTML = '';
    const delta = {
      grain: eco.inc.grain - eco.upkeep,
      wood: eco.inc.wood, iron: eco.inc.iron, gold: eco.inc.gold
    };
    RES.forEach(r => {
      const chip = el('div', 'resChip');
      chip.appendChild(imgEl('i_' + r));
      const val = el('b', null, fmt(st.res[r]));
      chip.appendChild(val);
      const d = delta[r] || 0;
      const di = el('i', d > 0 ? '' : (d < 0 ? 'minus' : 'zero'), (d > 0 ? '+' : '') + d);
      chip.appendChild(di);
      chip.title = RES_NAME[r] + ' ' + st.res[r] + ' (턴당 ' + (d > 0 ? '+' : '') + d + ')';
      row.appendChild(chip);
    });

    /* 목표 */
    const v = C.goalValue(st, st.goal);
    const met = v >= st.goal.target;
    const pct = Math.min(100, Math.round(100 * v / st.goal.target));
    $('#goalMiniText').textContent = st.goal.text;
    $('#goalMiniProg').textContent = Math.min(v, st.goal.target) + '/' + st.goal.target;
    $('#goalMiniBar').style.width = pct + '%';
    $('#goalMini').classList = 'goalMini' + (met ? ' met' : '');
    $('#goalProg').textContent = Math.min(v, st.goal.target) + ' / ' + st.goal.target;
    $('#goalText').textContent = st.goal.text;
    $('#goalBar').style.width = pct + '%';

    /* 위기 */
    $('#crisisMiniName').textContent = st.crisis ? st.crisis.name : '-';
    $('#crisisName').textContent = st.crisis ? st.crisis.name : '-';
    const pow = st.crisis ? C.crisisStrength(st) : 0;
    const powEl = $('#crisisMiniPow');
    if (powEl) {
      powEl.textContent = pow > 0 ? '강도 ' + pow : '';
      powEl.classList.toggle('hidden', pow <= 0);
      powEl.title = pow > 0 ? '위기 강도 ' + pow + ' — 산적·역병·한파의 숫자가 그만큼 커집니다' : '';
    }
    $('#crisisText').textContent = st.crisis ? st.crisis.text : '';
    $('#crisisCounter').textContent = st.crisis ? ('대비: ' + st.crisis.counter + (eco.relief ? ' · 완화 -' + eco.relief : '') + (pow > 0 ? ' · 강도 ' + pow : '')) : '';

    /* 유물 */
    const rl = $('#relicList'); rl.innerHTML = '';
    $('#relicCount').textContent = st.relics.length;
    st.relics.forEach(id => {
      const im = imgEl(C.RELIC[id].icon);
      im.title = C.RELIC[id].name;
      im.addEventListener('click', () => openRelic(id));
      rl.appendChild(im);
    });
    const mCharge = $('#btn-charge-m');
    if (st.relics.indexOf('r_crystal') >= 0) {
      mCharge.classList.remove('hidden');
      mCharge.disabled = st.charge <= 0;
      mCharge.textContent = st.charge > 0 ? '별의 수정' : '사용함';
    } else mCharge.classList.add('hidden');
    const chargeBtn = $('#btn-charge');
    if (st.relics.indexOf('r_crystal') >= 0) {
      chargeBtn.classList.remove('hidden');
      chargeBtn.disabled = st.charge <= 0;
      chargeBtn.textContent = st.charge > 0 ? '별의 수정 사용' : '별의 수정 (이번 계절 사용함)';
    } else chargeBtn.classList.add('hidden');

    /* 연대기 */
    const synRow = $('#synRow');
    if (synRow) {
      const act = C.SYNERGY.filter(sy => (eco.synTier[sy.id] || 0) > 0);
      synRow.innerHTML = '';
      if (!act.length) synRow.classList.add('hidden');
      else {
        synRow.classList.remove('hidden');
        act.forEach(sy => {
          const t = eco.synTier[sy.id];
          const b = el('button', 'synChip t' + t);
          b.innerHTML = '<img src="' + assetUrl(sy.icon) + '">' + sy.name + ' ' + (eco.syn[sy.id] || 0) + (t >= 2 ? ' ★' : '');
          b.title = sy.text;
          b.addEventListener('click', openSynergySheet);
          synRow.appendChild(b);
        });
      }
    }

    /* 연대기 */
    const ll = $('#logList'); ll.innerHTML = '';
    st.log.slice(-24).reverse().forEach(item => {
      const row2 = el('div', 'logItem ' + item.kind);
      row2.innerHTML = '<span class="t">' + item.t + '</span><span class="x">' + esc(item.text) + '</span>';
      ll.appendChild(row2);
    });
    $('#deckInfo').textContent = '덱 ' + st.deck.length + ' · 버린 패 ' + st.discard.length + ' · 손패 ' + st.hand.length + '/' + C.handSize(st);
    const mr = $('#mobileRelics'); mr.innerHTML = '';
    st.relics.forEach(id => {
      const im = imgEl(C.RELIC[id].icon);
      im.title = C.RELIC[id].name;
      im.addEventListener('click', () => openRelic(id));
      mr.appendChild(im);
    });
    $('#mobileDeck').textContent = '덱 ' + (st.deck.length + st.discard.length) + ' · 손패 ' + st.hand.length + '/' + C.handSize(st);
    const g = delta.grain;
    $('#mobileIncome').innerHTML = '<b style="color:#cfe3b8">' + C.RANK[st.rankIdx || 0].name + '</b> · 턴마다 금화 ' + signed(eco.inc.gold) + ' · 명성 ' + signed(eco.prestige) +
      ' · 식량 <span class="' + (g < 0 ? 'bad' : '') + '">' + signed(g) + '</span>' +
      ' (유지 ' + (eco.upkeep > 0 ? '-' + eco.upkeep : '0') + ')';
    if (st.crisis) {
      $('#mobileCrisis').innerHTML = '<b>' + esc(st.crisis.name) + '</b> ' + esc(st.crisis.text) +
        (eco.relief ? ' <span class="ct">완화 -' + eco.relief + '</span>' : '') +
        ' <span class="ct">대비: ' + esc(st.crisis.counter) + '</span>';
    }
    const ml = $('#mobileLog'); ml.innerHTML = '';
    st.log.slice(-14).reverse().forEach(item => {
      ml.appendChild(el('div', 'logItem ' + item.kind, '<span class="t">' + item.t + '</span><span class="x">' + esc(item.text) + '</span>'));
    });

    renderHand();
    paintSound();

    const endBtn = $('#btn-end');
    endBtn.disabled = st.phase !== 'play';
    endBtn.textContent = st.phase === 'play'
      ? ('턴 종료' + (st.turn % 5 === 3 ? ' · 돌발 사건' : (st.buildsThisTurn < C.BUILD_LIMIT ? ' · 건설 ' + st.buildsThisTurn + '/' + C.BUILD_LIMIT : '')))
      : (st.phase === 'draft' ? '보상 선택 중' : st.phase === 'event' ? '사건 선택 중' : st.phase === 'season' ? '계절 정산' : '정산 중');

    $('#btn-cancel').classList.toggle('hidden', !(st.sel || st.target));
    updatePreviewBar();
    syncHint();
  }

  function renderHand() {
    const st = C.st;
    const hand = $('#hand');
    hand.innerHTML = '';
    const selIdx = st.sel ? st.sel.i : (st.target ? st.target.i : -1);
    st.hand.forEach((id, i) => {
      const card = C.CARD[id];
      if (!card) return;
      const isB = card.type === 'building';
      const art = isB ? C.BUILD[card.build].sprite : (DECREE_ART[id] || 'k_supply');
      const cost = isB ? C.costOf(st, card.build, { t: 'meadow' }) : (card.cost || null);
      const afford = !cost || C.canAfford(st, cost);
      const c = el('button', 'card' + (i === selIdx ? ' sel' : '') + (afford ? '' : ' broke'));
      c.dataset.i = i;

      const badge = el('span', 'cost' + (cost ? '' : ' free'));
      if (cost && cost.gold) {
        badge.appendChild(imgEl('i_gold'));
        badge.appendChild(document.createTextNode(cost.gold));
      } else if (cost) {
        badge.textContent = '무료';
      } else {
        badge.textContent = '무료';
      }
      c.appendChild(badge);

      const artWrap = el('div', 'art');
      artWrap.appendChild(imgEl(art));
      c.appendChild(artWrap);
      c.appendChild(el('div', 'nm', esc(card.name)));
      c.appendChild(el('div', 'sub', esc(isB ? (SHORT_OUT[card.build] || shortBuild(card.build)) : (DECREE_SUB[id] || ''))));

      if (cost && (cost.wood || cost.iron)) {
        const mats = [];
        if (cost.wood) mats.push('목' + cost.wood);
        if (cost.iron) mats.push('철' + cost.iron);
        c.appendChild(el('span', 'mat', mats.join(' ')));
      }
      c.addEventListener('click', () => onCardTap(i));
      hand.appendChild(c);
    });
  }

  function shortBuild(t) {
    const d = C.BUILD[t];
    if (t === 'capital') return '금화3 · 명성1';
    if (d.kind === 'producer') return RES_NAME[d.res] + ' +' + d.base;
    return SHORT_OUT[t] || '';
  }

  function updatePreviewBar() {
    const st = C.st;
    const bar = $('#previewBar');
    if (!st) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    if (!st.preview) {
      if (!st.sel && !st.target) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
      bar.innerHTML = '';
      const card = st.sel ? C.CARD[st.hand[st.sel.i]] : C.CARD[st.hand[st.target.i]];
      bar.appendChild(el('div', 'pvName', esc(card ? card.name : '')));
      bar.appendChild(el('div', 'pvHint', esc(pendingHint || '땅을 탭하세요')));
      const left = C.BUILD_LIMIT - (st.buildsThisTurn || 0);
      bar.appendChild(el('div', 'pvCount', '건설 ' + (st.buildsThisTurn || 0) + '/' + C.BUILD_LIMIT));
      if (st.target && C.CARD[st.hand[st.target.i]] && C.CARD[st.hand[st.target.i]].target === 'building') {
        bar.querySelector('.pvHint').textContent = '철거할 건물을 탭하세요';
      }
      const btns0 = el('div', 'pvBtns');
      const c0 = el('button', 'btn small ghost', '취소');
      c0.addEventListener('click', (e) => { e.stopPropagation(); C.cancelSelection(); renderAll(); });
      btns0.appendChild(c0);
      bar.appendChild(btns0);
      bar.classList.remove('hidden');
      return;
    }
    if (!st.sel) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    const card = C.CARD[st.hand[st.sel.i]];
    if (!card) { bar.classList.add('hidden'); return; }
    const sim = C.simPlace(card.build, st.preview);
    const cost = sim.cost || {};
    const gains = [];
    if (sim.diff.grain) gains.push('<span class="' + (sim.diff.grain < 0 ? 'bad' : '') + '">식량 ' + signed(sim.diff.grain) + '</span>');
    if (sim.diff.wood) gains.push('<span>목재 ' + signed(sim.diff.wood) + '</span>');
    if (sim.diff.iron) gains.push('<span>철재 ' + signed(sim.diff.iron) + '</span>');
    if (sim.diff.gold) gains.push('<span>금화 ' + signed(sim.diff.gold) + '</span>');
    if (sim.diff.prestige) gains.push('<span>명성 ' + signed(sim.diff.prestige) + '</span>');

    bar.innerHTML = '';
    bar.appendChild(el('div', 'pvName', esc(card.name)));
    const costEl = el('div', 'pvCost');
    const parts = [];
    ['gold', 'wood', 'iron'].forEach(r => { if (cost[r]) parts.push('<span>' + '<img src="' + assetUrl('i_' + r) + '">' + cost[r] + '</span>'); });
    costEl.innerHTML = parts.length ? parts.join('') : '무료';
    bar.appendChild(costEl);
    bar.appendChild(el('div', 'pvGain', gains.length ? gains.join(' · ') : '산출 없음'));
    if (sim.tierUp) {
      bar.appendChild(el('div', 'pvTier', C.TIER_NAME[sim.tierUp.from] + ' → ' + C.TIER_NAME[sim.tierUp.to]));
    } else if (sim.consumer && sim.consumer.tier === 0) {
      bar.appendChild(el('div', 'pvTier bad', '공급 없음'));
    }
    const btns = el('div', 'pvBtns');
    const cancel = el('button', 'btn small ghost', '취소');
    cancel.addEventListener('click', (e) => { e.stopPropagation(); C.cancelSelection(); renderAll(); });
    const ok = el('button', 'btn small primary', '건설');
    ok.dataset.act = 'confirm';
    ok.addEventListener('click', (e) => { e.stopPropagation(); doConfirm(); });
    btns.appendChild(cancel); btns.appendChild(ok);
    bar.appendChild(btns);
    bar.classList.remove('hidden');
  }

  function signed(n) { return (n > 0 ? '+' : '') + n; }

  /* ================= 입력 ================= */
  function onCardTap(i) {
    const st = C.st;
    if (!st || st.phase !== 'play') return;
    const r = C.selectHand(i);
    if (r.mode === 'poor') { A.sfx('error'); toast(r.reason, 'bad'); C.Render.shake(); return; }
    if (r.mode === 'noTarget') { A.sfx('error'); toast(r.reason, 'bad'); return; }
    if (r.mode === 'noPlace') { A.sfx('error'); toast(r.reason, 'bad'); return; }
    if (r.mode === 'limit') { A.sfx('error'); toast(r.reason, 'bad'); return; }
    if (r.mode === 'place') { A.sfx('select'); hint(r.count + '곳에 세울 수 있습니다 · 땅을 탭하세요'); }
    else if (r.mode === 'target') { A.sfx('select'); hint(r.kind === 'ruins' ? '개간할 폐허를 탭하세요' : '연결할 소비 건물을 탭하세요'); }
    else if (r.mode === 'applied') { A.sfx('reward'); toast(r.msg || '사용했습니다', 'good'); }
    else if (r.mode === 'blocked') { A.sfx('error'); toast('지금은 카드를 쓸 수 없습니다', 'bad'); return; }
    renderAll();
    if (r.mode === 'applied') {
      C.Render.burst('0,0', '#ffe08a');
      if (C.st.pendingVision) openDraftModal();
    }
  }

  function onBoardTap(e) {
    const st = C.st;
    if (!st || st.phase !== 'play') return;
    e.preventDefault();
    const rect = $('#board').getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const key = C.Render.screenToHex(x, y);
    if (!key) { if (st.sel || st.target) { C.cancelSelection(); renderAll(); } return; }
    const r = C.tapHex(key);
    if (r.mode === 'preview') { A.sfx('click'); renderAll(); }
    else if (r.ok) { afterPlace(r, key); }
    else if (r.mode === 'invalid') { A.sfx('error'); toast(r.reason, 'bad'); C.Render.shake(key); }
    else if (r.mode === 'info') { A.sfx('click'); openHexSheet(r.info); }
    else if (r.mode === 'applied') {
      A.sfx('reward'); C.Render.burst(key, '#ffe08a'); toast('칙령을 내렸습니다', 'good'); renderAll();
      if (C.st.pendingVision) openDraftModal();
    }
    else if (r.mode === 'empty') {
      const t = C.TERRAIN[r.terrain];
      toast(t.name + ' · ' + t.note);
    }
  }

  function afterPlace(r, key) {
    A.sfx('place');
    C.Render.burst(key, '#ffe08a');
    const name = C.BUILD[r.type].name;
    toast(C.josa(name, '을', '를') + ' 세웠습니다', 'good');
    pendingHint = '';
    if (r.promoted && r.promoted.length) {
      r.promoted.forEach((p, idx) => {
        setTimeout(() => {
          C.Render.tierPulse(p.key, p.to);
          C.Render.burst(p.key, C.TIER_COLOR[p.to]);
          C.Render.float(p.key, C.TIER_NAME[p.to] + '!', C.TIER_COLOR[p.to]);
          A.sfx(p.to >= 3 ? 'tier3' : 'tier');
        }, 140 + idx * 180);
      });
    } else if (r.eco) {
      const c = r.eco.consumers.filter(x => x.key === key)[0];
      if (c && c.tier >= 1) {
        setTimeout(() => {
          C.Render.tierPulse(key, c.tier);
          C.Render.float(key, C.TIER_NAME[c.tier] + '!', C.TIER_COLOR[c.tier]);
          A.sfx('tier');
        }, 160);
      }
    }
    renderAll();
  }

  function doConfirm() {
    const r = C.confirmPlace();
    if (r.ok) afterPlace(r, r.key);
    else { A.sfx('error'); toast(r.reason || '지을 수 없습니다', 'bad'); }
  }

  /* ================= 턴 종료 ================= */
  let busy = false;
  async function onEndTurn() {
    const st = C.st;
    if (!st || st.phase !== 'play' || busy) return;
    busy = true;
    const r = C.endTurn();
    if (!r.ok) { busy = false; return; }
    A.sfx('turn');
    const p = r.p;
    // 연출
    const cap = C.Render.center('0,0');
    if (p.gain.gold || p.gain.prestige) C.Render.float('0,0', signed(p.gain.gold) + ' 금화', '#ffe08a');
    setTimeout(() => {
      if (p.gain.prestige) C.Render.float('0,0', signed(p.gain.prestige) + ' 명성', '#d8b6ff');
    }, 140);
    if (p.upkeep) setTimeout(() => C.Render.float('0,0', '-' + p.upkeep + ' 식량', p.famine ? '#ff9d8a' : '#cfe3b8'), 280);
    let i = 0;
    (p.eco.producers || []).forEach(pr => {
      if (!pr.amount) return;
      i++;
      setTimeout(() => C.Render.float(pr.key, '+' + pr.amount + ' ' + RES_NAME[pr.res], '#bfe0a0'), 80 + i * 70);
    });
    (p.eco.consumers || []).forEach(c => {
      if (c.tier < 1) return;
      const parts = [];
      if (c.out.gold) parts.push('+' + c.out.gold + ' 금화');
      if (c.out.prestige) parts.push('+' + c.out.prestige + ' 명성');
      if (!parts.length) return;
      i++;
      setTimeout(() => C.Render.float(c.key, parts.join(' '), c.tier >= 3 ? '#ffe08a' : '#e5f0d0'), 120 + i * 70);
    });
    showTurnSummary(p);
    if (p.bandit) toast('산적이 금화 ' + p.bandit + '을 털어갔습니다', 'bad');
    if (p.famine) toast('식량이 모자라 궁핍에 빠졌습니다 · 명성 -4', 'bad');
    renderAll();
    await wait(680);
    const step = C.afterResolve();
    renderAll();
    if (step.type === 'season') openSeasonModal(step.result);
    else if (step.type === 'event') openEventModal();
    else openDraftModal();
    busy = false;
  }

  function showTurnSummary(p) {
    const st = C.st;
    const season = C.SEASON[Math.floor((st.turn - 1) / 5) % 4];
    const box = el('div', 'turnSum');
    box.appendChild(el('div', 'tsHead', esc(season.name) + ' · ' + st.turn + '턴 정산'));

    const line = (label, items) => {
      const row = el('div', 'tsLine');
      row.appendChild(el('span', 'tsLabel', label));
      const wrap = el('div', 'tsVals');
      items.forEach(it => {
        const chip = el('span', 'tsVal' + (it[1] < 0 ? ' minus' : ''));
        chip.appendChild(imgEl(it[0]));
        chip.appendChild(el('b', null, signed(it[1])));
        if (it[2]) chip.title = it[2];
        wrap.appendChild(chip);
      });
      row.appendChild(wrap);
      box.appendChild(row);
    };

    const incItems = [];
    if (p.gain.gold) incItems.push(['i_gold', p.gain.gold, '금화']);
    if (p.gain.wood) incItems.push(['i_wood', p.gain.wood, '목재']);
    if (p.gain.iron) incItems.push(['i_iron', p.gain.iron, '철재']);
    const grainNet = p.gain.grain - p.upkeep;
    if (p.gain.grain) incItems.push(['i_grain', p.gain.grain, '식량 생산']);
    if (p.gain.prestige) incItems.push(['i_prestige', p.gain.prestige, '명성']);
    if (incItems.length) line('수입', incItems);

    const outItems = [];
    if (p.upkeep) outItems.push(['i_grain', -p.upkeep, '식량 유지비']);
    if (p.bandit) outItems.push(['i_gold', -p.bandit, '산적']);
    if (p.junk) outItems.push(['i_gold', -p.junk, '부패한 장부']);
    if (p.famine) outItems.push(['i_prestige', -4, '궁핍']);
    if (outItems.length) line('지출', outItems);

    const sum = el('div', 'tsSum');
    sum.innerHTML = '<span>금화 <b class="' + (p.gain.gold - (p.bandit || 0) - (p.junk || 0) < 0 ? 'minus' : '') + '">' +
      signed(p.gain.gold - (p.bandit || 0) - (p.junk || 0)) + '</b></span>' +
      ' · <span>명성 <b class="' + (p.gain.prestige - (p.famine ? 4 : 0) < 0 ? 'minus' : '') + '">' +
      signed(p.gain.prestige - (p.famine ? 4 : 0)) + '</b></span>' +
      ' · <span>식량 <b class="' + (grainNet < 0 ? 'minus' : '') + '">' + signed(grainNet) + '</b></span>';
    box.appendChild(sum);

    $('#boardWrap').appendChild(box);
    setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 420); }, 1150);
  }

  function showSeasonBanner(season, crisis) {
    const wrap = el('div', 'seasonBanner');
    const b = el('div', 'sb');
    b.innerHTML = '<div><img src="' + assetUrl(season.icon) + '"><b>' + esc(season.name) + '</b></div>' +
      '<div class="sbc">위기 «' + esc(crisis.name) + '» · ' + esc(crisis.counter) + '</div>';
    wrap.appendChild(b);
    $('#boardWrap').appendChild(wrap);
    setTimeout(() => wrap.remove(), 1950);
  }

  function openTutorial() {
    const steps = [
      { art: ['b_farm', 'b_village'], title: '1. 카드를 고르세요', text: '아래 손패의 <b>건물 카드</b>를 탭하면 지을 수 있는 땅이 빛납니다.' },
      { art: ['b_farm', 'c_farm'], title: '2. 땅을 탭하세요', text: '땅을 한 번 탭하면 <b>예상 산출</b>이 보이고, 한 번 더 탭하면 건설됩니다.' },
      { art: ['c_farm', 'c_village'], title: '3. 공급망을 이으세요', text: '<b>생산 건물</b> 옆에 <b>소비 건물</b>을 붙이면 자립 → 번영 → 황금기로 커집니다.' },
      { art: ['i_prestige', 's_summer'], title: '4. 20턴의 왕국', text: '턴을 마치면 보상을 고르고, 5턴마다 계절 목표와 위기가 찾아옵니다. <b>명성 ' + C.prestigeTarget({asc:0}) + '</b>를 넘기면 왕관을 얻습니다.' },
      { art: ['e_migrants', 'i_crest'], title: '5. 사건과 시너지', text: '계절 3턴째에는 <b>돌발 사건</b>이 열려 선택에 따라 자원·유물·위기 완화를 얻습니다. 고른 선택은 <b>연쇄 사건</b>으로 이어지기도 합니다. 같은 계열 건물 3채를 모으면 <b>시너지</b>가 켜집니다.' }
    ];
    let idx = 0;
    const root = openModal();
    const sheet = $('.sheet', root);
    const paint = () => {
      const s = steps[idx];
      sheet.innerHTML = '<h2>왕국 세우기</h2><p class="sub">처음 오셨다면 이 다섯 가지만 기억하세요.</p>';
      const art = el('div', 'tutArt');
      s.art.forEach(a => art.appendChild(imgEl(a)));
      sheet.appendChild(art);
      sheet.appendChild(el('div', 'tutStep', '<div style="font-weight:900;font-size:13px;margin-bottom:4px">' + s.title + '</div>' + s.text));
      const dots = el('div', 'tutDots');
      steps.forEach((x, i) => dots.appendChild(el('i', i === idx ? 'on' : '')));
      sheet.appendChild(dots);
      const btns = el('div', 'sheetBtns');
      const skip = el('button', 'btn ghost', '건너뛰기');
      skip.addEventListener('click', () => { finish(); });
      const next = el('button', 'btn primary', idx === steps.length - 1 ? '개척 시작' : '다음');
      next.addEventListener('click', () => {
        if (idx === steps.length - 1) return finish();
        idx++; A.sfx('click'); paint();
      });
      btns.appendChild(skip); btns.appendChild(next);
      sheet.appendChild(btns);
    };
    const finish = () => {
      C.meta.tutorialDone = true; C.saveMeta();
      closeModal();
    };
    paint();
  }

  /* ================= 계절 ================= */
  function openSeasonModal(result) {
    const st = C.st;
    const seasonIdx = Math.floor((st.turn - 1) / 5) % 4;
    const season = C.SEASON[seasonIdx];
    const nextIdx = (seasonIdx + 1) % 4;
    const nextSeason = C.SEASON[nextIdx];
    const last = st.turn >= 20 && !st.endless;

    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '';
    const head = el('div', 'seasonHead');
    head.appendChild(imgEl(season.icon));
    const hd = el('div');
    hd.innerHTML = '<h2>' + season.name + ' 마무리</h2><div class="sn">' + st.turn + '턴 · ' + esc(st.goal.text) + '</div>';
    head.appendChild(hd);
    sheet.appendChild(head);

    const ok = result && result.met;
    const box = el('div');
    box.style.cssText = 'background:rgba(0,0,0,.06);border:1px solid ' + (ok ? '#7a9a52' : '#a35c4c') + ';padding:10px;margin:8px 0;';
    box.innerHTML = '<div style="font-size:13px;font-weight:900;color:' + (ok ? '#3f6b2f' : '#8c3a2c') + '">' +
      (ok ? '계절 목표를 달성했습니다' : '계절 목표를 놓쳤습니다') + '</div>' +
      '<div style="font-size:11px;margin-top:4px;color:#5d4a2c">' + esc(st.goal.text) + ' · ' +
      (result ? Math.min(result.value, 999) : 0) + ' / ' + st.goal.target + '</div>' +
      (ok ? '<div style="font-size:11px;margin-top:6px;color:#3f6b2f">보상: 금화 +' + (result.reward ? result.reward.gold : 12) + ' · 목재 +4 · 명성 +5</div>'
        : '<div style="font-size:11px;margin-top:6px;color:#8c3a2c">명성 -8</div>');
    sheet.appendChild(box);

    if (!last) {
      const nx = el('div');
      nx.style.cssText = 'background:rgba(90,40,32,.09);border:1px solid #a3705c;padding:10px;';
      const nextPow = Math.max(0, (C.ASC[st.asc] || C.ASC[0]).crisis +
        C.endlessCrisisExtra({ endless: st.endless, turn: st.turn + 1 }));
      nx.innerHTML = '<div style="font-size:10px;letter-spacing:.12em;color:#8c5c4c">다음 계절 · ' + nextSeason.name + '</div>' +
        '<div style="font-size:13px;font-weight:900;margin-top:3px;color:#6b2f28">위기 «' + esc(nextSeason.crisis.name) + '»' +
        (nextPow > 0 ? ' <span style="font-size:10px;color:#a3563f;border:1px solid #c08a74;padding:0 4px;vertical-align:middle">강도 ' + nextPow + '</span>' : '') + '</div>' +
        '<div style="font-size:11px;color:#5d4a2c;margin-top:3px;line-height:1.45">' + esc(nextSeason.crisis.text) + '</div>' +
        '<div style="font-size:10px;color:#3f6b2f;margin-top:4px">대비: ' + esc(nextSeason.crisis.counter) + '</div>';
      sheet.appendChild(nx);
    } else {
      const nx = el('div');
      nx.style.cssText = 'font-size:12px;color:#5d4a2c;line-height:1.5;padding:6px 2px;';
      nx.textContent = '겨울이 끝났습니다. 왕국의 명성을 결산합니다.';
      sheet.appendChild(nx);
    }

    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn primary', last ? '왕국 결산' : '다음 계절로');
    b.addEventListener('click', () => {
      A.sfx('season');
      closeModal();
      const step = C.closeSeason();
      renderAll();
      if (step.type === 'over') openResultModal();
      else openDraftModal();
    });
    btns.appendChild(b);
    sheet.appendChild(btns);
  }

  /* ================= 돌발 사건 ================= */
  function openEventModal() {
    const st = C.st;
    const ev = C.pendingEventDef(st);
    if (!ev) { C.openDraft('turn'); openDraftModal(); return; }
    A.sfx('event');
    const season = C.SEASON[Math.floor((st.turn - 1) / 5) % 4];
    const root = openModal();
    root.classList.add('evModal');
    const sheet = $('.sheet', root);
    sheet.innerHTML = '';

    const head = el('div', 'evHead');
    head.appendChild(imgEl(ev.art, 'evArt'));
    const hd = el('div', 'evHeadText');
    hd.innerHTML = '<div class="evKicker"><img src="' + assetUrl(season.icon) + '">' + esc(season.name) + ' · ' +
      (ev.chain ? '연쇄 사건' : ev.endlessMin ? '끝없는 개척 사건' : '왕국 사건') + '</div>' +
      '<h2>' + esc(ev.name) + '</h2>' +
      '<div class="evTurn">' + st.turn + '턴</div>';
    head.appendChild(hd);
    sheet.appendChild(head);

    sheet.appendChild(el('p', 'evText', esc(ev.text)));
    if (ev.chain) sheet.appendChild(el('div', 'evChainNote', '앞선 선택(' + esc(ev.requiresText || '이전 사건') + ')이 부른 후속 사건입니다.'));
    if (ev.endlessMin) sheet.appendChild(el('div', 'evChainNote', '끝없는 개척 ' + ev.endlessMin + '턴 이후에만 찾아오는 후반 사건입니다.'));

    const list = el('div', 'evChoices');
    const choices = C.eventChoices(st, ev);
    choices.forEach((ch, i) => {
      const ok = C.eventCostOk(st, ch);
      const b = el('button', 'evChoice' + (ok ? '' : ' broke'));
      b.innerHTML = '<div class="evIdx">' + (i + 1) + '</div>' +
        '<div class="evBody"><div class="evLabel">' + esc(ch.label) + '</div>' +
        '<div class="evDesc">' + esc(ch.desc) + '</div>' +
        (ok ? '' : '<div class="evWarn">' + esc(C.poorText(st, ch.cost)) + '</div>') + '</div>';
      b.addEventListener('click', () => {
        const r = C.applyEventChoice(i);
        if (!r.ok) { A.sfx('error'); toast(r.reason || '고를 수 없습니다', 'bad'); return; }
        A.sfx('reward');
        closeModal();
        renderAll();
        toast(ev.name + ' · ' + ch.label + (r.msg ? ' — ' + r.msg : ''), 'good');
        openDraftModal();
      });
      list.appendChild(b);
    });
    sheet.appendChild(list);
    sheet.appendChild(el('div', 'evFoot', '선택을 마치면 이번 턴의 보상을 고릅니다.'));
  }

  /* ================= 드래프트 ================= */
  function openDraftModal() {
    const st = C.st;
    if (!st) return;
    if (!st.draft) C.openDraft(st.pendingVision ? 'extra' : 'turn');
    st.pendingVision = false;
    const d = st.draft;
    if (!d) return;
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '';
    const head = el('div');
    head.innerHTML = '<h2>보상 선택</h2><p class="sub">카드 · 유물 · 자원 중 하나를 고르세요.' +
      (d.reason === 'extra' ? ' 별빛 예언으로 열린 선택입니다.' : '') + '</p>';
    sheet.appendChild(head);

    const grid = el('div', 'draftGrid');
    d.options.forEach((opt, i) => {
      let node;
      if (opt.type === 'card') {
        const card = C.CARD[opt.id];
        const isB = card.type === 'building';
        node = el('button', 'draftOpt');
        node.appendChild(imgEl(isB ? C.BUILD[card.build].sprite : (DECREE_ART[opt.id] || 'k_supply')));
        node.appendChild(el('div', 'dKind', isB ? '건물' : '칙령'));
        node.appendChild(el('div', 'dName', esc(card.name)));
        const text = isB ? C.BUILD[card.build].desc : card.text;
        node.appendChild(el('div', 'dText', esc(text)));
        if (isB && C.BUILD[card.build].cost.gold) {
          node.appendChild(el('div', 'dText', '<b>금화 ' + C.BUILD[card.build].cost.gold + '</b>' +
            (C.BUILD[card.build].cost.wood ? ' · 목재 ' + C.BUILD[card.build].cost.wood : '') +
            (C.BUILD[card.build].cost.iron ? ' · 철재 ' + C.BUILD[card.build].cost.iron : '')));
        }
      } else if (opt.type === 'relic') {
        const R2 = C.RELIC[opt.id];
        node = el('button', 'draftOpt relic');
        node.appendChild(imgEl(R2.icon));
        node.appendChild(el('div', 'dKind', '왕실 유물' + (R2.tag ? ' · ' + C.TAGS[R2.tag].name : '')));
        node.appendChild(el('div', 'dName', esc(R2.name)));
        node.appendChild(el('div', 'dText', esc(R2.text)));
      } else {
        node = el('button', 'draftOpt res');
        const art = el('div');
        art.style.cssText = 'display:flex;gap:2px;height:58px;align-items:center;';
        ['gold', 'wood', 'iron'].forEach(r => { const im = imgEl('i_' + r); im.style.width = im.style.height = '42px'; art.appendChild(im); });
        node.appendChild(art);
        node.appendChild(el('div', 'dKind', '보급품'));
        node.appendChild(el('div', 'dName', '자원 꾸러미'));
        node.appendChild(el('div', 'dText', '금화 +' + opt.res.gold + '<br>목재 +' + opt.res.wood + ' · 철재 +' + opt.res.iron));
      }
      node.addEventListener('click', () => {
        const r = C.takeDraft(i);
        A.sfx('reward');
        closeModal();
        if (r.extra) { toast(r.msg, 'good'); renderAll(); }
        else { afterNewTurn(); toast(r.msg, 'good'); }
      });
      grid.appendChild(node);
    });
    sheet.appendChild(grid);

    const foot = el('div', 'draftFoot');
    const skip = el('button', 'btn ghost', '건너뛰기 (+6 금화)');
    skip.addEventListener('click', () => {
      const r = C.skipDraft();
      A.sfx('coin'); closeModal();
      if (r.extra) { toast('금화 +6', 'good'); renderAll(); }
      else afterNewTurn();
    });
    foot.appendChild(skip);
    if (st.relics.indexOf('r_orb') >= 0 && !d.rerolled) {
      const rr = el('button', 'btn', '수정구로 다시 뽑기');
      rr.addEventListener('click', () => {
        C.rerollDraft(); A.sfx('select'); closeModal(); openDraftModal();
      });
      foot.appendChild(rr);
    }
    sheet.appendChild(foot);
  }

  function afterNewTurn() {
    const st = C.st;
    renderAll();
    const season = C.SEASON[Math.floor((st.turn - 1) / 5) % 4];
    if (st.turn % 5 === 1 && st.turn > 1) {
      showSeasonBanner(season, st.crisis);
      A.sfx('season');
    }
    if (st.phase === 'draft') openDraftModal();
    else if (st.phase === 'event') openEventModal();
    else if (st.phase === 'season') openSeasonModal(st.seasonResult);
    else if (st.phase === 'over') openResultModal();
  }

  /* ================= 결과 ================= */
  function openResultModal() {
    const st = C.st;
    const r = st.result || C.finishRun();
    const grade = r.grade || C.gradeOf(r);
    const root = openModal();
    root.classList.add('ended');
    const sheet = $('.sheet', root);
    sheet.innerHTML = '';
    const v = r.victory;

    const head = el('div', 'victoryHead');
    const crest = el('div', 'gradeBadge g' + grade.g);
    crest.innerHTML = '<b>' + grade.g + '</b><span>' + esc(grade.name) + '</span>';
    head.appendChild(crest);
    head.appendChild(el('div', 'bigP', r.endless
      ? fmt(r.prestige) + '<small> 명성 · 목표 ' + r.target + ' 돌파</small>'
      : fmt(r.prestige) + '<small> / ' + r.target + ' 명성</small>'));
    const endDepth = r.depth != null ? r.depth : Math.max(0, r.turn - 20);
    head.appendChild(el('div', null, '<div style="font-size:15px;font-weight:900;margin-top:4px;color:' + (r.endless || v ? '#3f6b2f' : '#8c3a2c') + '">' +
      (r.endless ? '끝없는 개척 · 무한 ' + endDepth + '턴 도달' : (v ? '왕관을 얻었습니다' : '왕관에 닿지 못했습니다')) + '</div>' +
      '<div style="font-size:10.5px;color:#5d4a2c;margin-top:3px">' + esc(C.LEADER[r.leader].name) + ' · 승천 ' + r.asc +
      ' · ' + r.turn + '턴 · ' + esc(r.rank || '') + '</div>'));
    sheet.appendChild(head);

    const seedRow = el('div', 'seedRow');
    seedRow.innerHTML = '<span class="seedLbl">시드</span><b>' + esc(r.seedText || '-') + '</b>';
    const cp = el('button', 'btn small ghost seedCopy', '복사');
    cp.addEventListener('click', () => copyText(summaryText(r)));
    seedRow.appendChild(cp);
    sheet.appendChild(seedRow);

    const grid = el('div', 'resultGrid');
    const items = [
      ['세운 건물', r.buildings],
      ['황금기', r.golden != null ? r.golden : st.stats.tier3Best],
      ['최대 연결', r.maxLinks != null ? r.maxLinks : (st.stats.maxLinks || 0)],
      ['모은 유물', r.relics],
      ['달성 목표', st.stats.goalsMet + ' / 4'],
      ['궁핍', st.stats.famineCount + '회']
    ];
    items.forEach(it => {
      const g = el('div', 'rg');
      g.innerHTML = '<span>' + it[0] + '</span><b>' + it[1] + '</b>';
      grid.appendChild(g);
    });
    sheet.appendChild(grid);

    if (v && st.mode === 'daily') {
      const note = el('div', 'dailyNote');
      note.innerHTML = '오늘의 왕국 완주 · 기록이 저장되었습니다.';
      sheet.appendChild(note);
    }
    if (r.endless) {
      const note = el('div', 'dailyNote');
      note.innerHTML = '끝없는 개척 결산 · 도달 ' + r.turn + '턴, 최고 명성 <b>' + fmt((r.stats && r.stats.peakPrestige) || r.prestige) + '</b>이 기록에 남았습니다.';
      sheet.appendChild(note);
    }
    const recMode = r.endless ? 'endless' : st.mode === 'daily' ? 'daily' : 'general';
    const total = C.recordsFor(recMode, C.todayKey()).length;
    if (r.placement != null && r.placement >= 0) {
      const rec = el('div', 'recNote');
      rec.innerHTML = '<b>' + (recMode === 'endless' ? '끝없는 개척' : recMode === 'daily' ? '오늘의 왕국' : '일반 왕국') + ' 기록 ' + (r.placement + 1) + '위</b>' +
        ' · 총 ' + total + '건' + (r.placement === 0 ? ' · 1위입니다' : '');
      const view = el('button', 'linkBtn', '기록 보기');
      view.addEventListener('click', () => { closeModal(); openRecords(recMode); });
      rec.appendChild(view);
      sheet.appendChild(rec);
    }
    if (!v && !r.endless) {
      const tip = el('div', 'dailyNote');
      tip.innerHTML = '다음 판을 위한 조언: 소비 건물을 생산 건물과 붙여 <b>번영</b> 이상을 노리고, 겨울 전에 <b>곳간</b>과 식량을 확보하세요. 같은 계열 건물 3채로 <b>시너지</b>를 켜면 쉽습니다.';
      sheet.appendChild(tip);
    }

    const row1 = el('div', 'sheetBtns');
    const retry = el('button', 'btn primary', '같은 시드 다시');
    retry.addEventListener('click', () => {
      const seedText = r.seedText, leader = r.leader, asc = r.asc, mode = r.mode;
      closeModal();
      C.clearSave();
      C.newRun({ seedText: seedText, leader: leader, asc: asc, mode: mode === 'daily' ? 'daily' : 'campaign', retry: true });
      enterGame();
      A.sfx('season');
    });
    const again = el('button', 'btn', '새 왕국');
    again.addEventListener('click', () => { closeModal(); openLeaderModal({ mode: 'campaign' }); });
    row1.appendChild(retry); row1.appendChild(again);
    sheet.appendChild(row1);

    const row2 = el('div', 'sheetBtns');
    row2.style.marginTop = '7px';
    const endless = el('button', 'btn ghost', r.endless ? '계속 개척' : '끝없는 개척');
    endless.addEventListener('click', () => {
      closeModal();
      if (r.endless) { st.finished = false; st.phase = 'play'; st.endless = true; C.save(); renderAll(); toast('끝없는 개척을 이어 갑니다', 'good'); return; }
      C.continueEndless();
      renderAll();
      toast('끝없는 개척이 시작됩니다', 'good');
    });
    const copyBtn = el('button', 'btn ghost', '요약 복사');
    copyBtn.addEventListener('click', () => copyText(summaryText(r)));
    const home = el('button', 'btn ghost', '타이틀');
    home.addEventListener('click', () => { closeModal(); C.clearSave(); showScreen('title'); refreshTitle(); });
    row2.appendChild(endless); row2.appendChild(copyBtn); row2.appendChild(home);
    sheet.appendChild(row2);
    A.sfx(v ? 'win' : 'lose');
  }

  function summaryText(r) {
    const grade = r.grade || C.gradeOf(r);
    const endDepth = r.depth != null ? r.depth : Math.max(0, r.turn - 20);
    return '[크라운 앤 헥스] v' + C.VERSION + '\n' +
      '시드 ' + (r.seedText || '-') + ' · ' + C.LEADER[r.leader].name + ' · 승천 ' + r.asc + '\n' +
      (r.endless ? '끝없는 개척 무한 ' + endDepth + '턴 · 최고 명성 ' + ((r.stats && r.stats.peakPrestige) || r.prestige) + '\n' : '') +
      '명성 ' + r.prestige + '/' + r.target + ' (' + grade.g + ' ' + grade.name + ') · ' + (r.rank || '') + '\n' +
      '건물 ' + r.buildings + ' · 황금기 ' + (r.golden != null ? r.golden : 0) + ' · 최대 연결 ' + (r.maxLinks || 0) + ' · 유물 ' + r.relics + '\n' +
      '계절 목표 ' + (r.stats ? r.stats.goalsMet : 0) + '/4 · ' + r.turn + '턴' + (r.victory ? ' · 왕관' : '') + '\n' +
      'https://secretbasesys.github.io/crown-and-hex/';
  }

  function copyText(text) {
    const done = () => toast('왕국 요약을 복사했습니다', 'good');
    const fail = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) done(); else toast('복사에 실패했습니다', 'bad');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fail);
    } else fail();
  }

  /* ================= 시트들 ================= */
  function openHexSheet(info) {
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '';
    const head = el('h2');
    head.textContent = info.name || C.TERRAIN[info.terrain].name;
    sheet.appendChild(head);
    const wrap = el('div', 'hexSheet');
    const art = imgEl(info.type ? C.BUILD[info.type].sprite : C.TERRAIN[info.terrain].sprite, 'big');
    wrap.appendChild(art);
    const box = el('div', 'info');

    if (info.type) {
      const rows = [];
      rows.push(['지형', C.TERRAIN[info.terrain].name]);
      if (info.kind === 'producer') {
        rows.push(['생산', RES_NAME[info.res] + ' +' + info.amount + ' / 턴']);
      } else if (info.kind === 'consumer') {
        rows.push(['필요', RES_NAME[info.need] + ' 공급']);
        rows.push(['연결', info.links + '곳 · ' + C.TIER_NAME[info.tier]]);
        const out = [];
        if (info.out.gold) out.push('금화 +' + info.out.gold);
        if (info.out.prestige) out.push('명성 +' + info.out.prestige);
        rows.push(['산출', out.join(' · ') || '공급 없음']);
      } else {
        rows.push(['산출', '금화 +3 · 명성 +1']);
      }
      rows.forEach(r => {
        const kv = el('div', 'kv');
        kv.innerHTML = '<span>' + r[0] + '</span><b>' + esc(r[1]) + '</b>';
        box.appendChild(kv);
      });
      box.appendChild(el('div', 'tagRow',
        '<span class="tag">' + esc(C.BUILD[info.type].name) + '</span>' +
        (C.BUILD[info.type].tags || []).map(t => '<span class="tag syn">' + esc(C.TAGS[t].name) + '</span>').join('') +
        (info.tier >= 2 ? '<span class="tag green">' + C.TIER_NAME[info.tier] + '</span>' : '') +
        (info.tier === 0 ? '<span class="tag red">공급 없음</span>' : '') +
        (info.route ? '<span class="tag green">교역로</span>' : '') +
        (info.royal ? '<span class="tag green">왕실 인가 +' + info.royal + '</span>' : '')));
      box.appendChild(el('p', null, '<span style="font-size:10.5px;color:#6b5638;line-height:1.5">' + esc(info.name) + ' — ' + esc(C.BUILD[info.type].desc) + '</span>'));
    } else {
      const t = C.TERRAIN[info.terrain];
      box.appendChild(el('div', 'kv', '<span>지형</span><b>' + t.name + '</b>'));
      box.appendChild(el('p', null, '<span style="font-size:11px;color:#6b5638;line-height:1.5">' + esc(t.note) + '</span>'));
    }
    wrap.appendChild(box);
    sheet.appendChild(wrap);
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn primary', '닫기');
    b.addEventListener('click', closeModal);
    btns.appendChild(b);
    sheet.appendChild(btns);
  }

  function openRelic(id) {
    const R2 = C.RELIC[id];
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '';
    const wrap = el('div', 'hexSheet');
    wrap.appendChild(imgEl(R2.icon, 'big'));
    const box = el('div', 'info');
    box.innerHTML = '<h2 style="font-size:16px">' + esc(R2.name) + (R2.tag ? ' <span class="ctag">' + esc(C.TAGS[R2.tag].name) + '</span>' : '') +
      (R2.endlessOnly ? ' <span class="ctag">무한</span>' : '') + '</h2>' +
      '<p style="font-size:11.5px;color:#5d4a2c;line-height:1.55;margin:6px 0 0">' + esc(R2.text) + '</p>' +
      '<p style="font-size:10px;color:#8a6f42;margin-top:6px">' + (R2.rarity === 'epic' ? '서사' : R2.rarity === 'rare' ? '희귀' : '일반') + ' 등급</p>';
    wrap.appendChild(box);
    sheet.appendChild(wrap);
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn', '닫기');
    b.addEventListener('click', closeModal);
    btns.appendChild(b); sheet.appendChild(btns);
  }

  function openSynergySheet() {
    const st = C.st;
    if (!st) return;
    const eco = C.evaluate(st);
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '<h2>계열 시너지</h2><p class="sub">같은 계열 건물을 모으면 효과가 켜집니다. 3곳에서 1단계, 6곳에서 2단계.</p>';
    const list = el('div', 'codexList');
    C.SYNERGY.forEach(sy => {
      const n = eco.syn[sy.id] || 0;
      const t = eco.synTier[sy.id] || 0;
      const next = n < sy.at[0] ? sy.at[0] - n : n < sy.at[1] ? sy.at[1] - n : 0;
      const item = el('div', 'codexItem' + (t ? ' on' : ''));
      item.appendChild(imgEl(sy.icon));
      item.appendChild(el('div', 'ci', '<div class="cn">' + esc(sy.name) + ' <span class="ctag">' + n + '곳' +
        (t ? ' · ' + (t >= 2 ? '2단계' : '1단계') : '') + '</span></div>' +
        '<div class="cd">' + esc(sy.text) + (next ? '<br>다음 단계까지 ' + next + '곳' : '<br>최대 단계입니다') + '</div>'));
      list.appendChild(item);
    });
    sheet.appendChild(list);
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn', '닫기');
    b.addEventListener('click', closeModal);
    btns.appendChild(b); sheet.appendChild(btns);
  }

  function showCrisisInfo() {    const st = C.st;
    if (!st) return;
    const root = openModal();
    const sheet = $('.sheet', root);
    const season = C.SEASON[Math.floor((st.turn - 1) / 5) % 4];
    sheet.innerHTML = '<h2>계절 위기 · ' + esc(st.crisis.name) + '</h2>' +
      '<p class="sub">' + esc(season.name) + ' · ' + esc(st.crisis.text) + '</p>' +
      '<div style="background:rgba(120,60,40,.1);border:1px solid #a3705c;padding:10px;font-size:11.5px;line-height:1.6;color:#5d4a2c">' +
      '<b>대비:</b> ' + esc(st.crisis.counter) + '<br><b>현재 방어:</b> ' + (st.eco ? st.eco.defense : C.evaluate(st).defense) +
      ' · <b>예상 유지비:</b> 식량 ' + (st.eco ? st.eco.upkeep : C.evaluate(st).upkeep) + '</div>';
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn', '닫기');
    b.addEventListener('click', closeModal);
    btns.appendChild(b); sheet.appendChild(btns);
  }

  /* ================= 메뉴 ================= */
  function openMenu() {
    A.sfx('click');
    const st = C.st;
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '<h2>왕국 메뉴</h2>' +
      '<p class="sub">' + (st ? esc(C.LEADER[st.leader].name) + ' · 승천 ' + st.asc +
        (st.endless ? ' · 무한 ' + C.endlessDepth(st) + '턴 (' + st.turn + '턴째)' : ' · ' + st.turn + '턴') : '') + '</p>';
    const list = el('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:7px';
    const mk = (label, fn, cls) => {
      const b = el('button', 'btn ' + (cls || ''), label);
      b.addEventListener('click', fn);
      list.appendChild(b);
    };
    mk('계속하기', closeModal, 'primary');
    mk('왕국 연대기', () => { closeModal(); openLogSheet(); });
    mk('덱 보기', () => { closeModal(); openDeckSheet(); });
    mk('최고 기록', () => { closeModal(); openRecords(C.st && C.st.endless ? 'endless' : C.st && C.st.mode === 'daily' ? 'daily' : 'general'); });
    if (st && st.endless) {
      mk('끝없는 개척 결산', () => {
        const root2 = openModal();
        const sh = $('.sheet', root2);
        sh.innerHTML = '<h2>끝없는 개척 결산</h2><p class="sub">지금까지의 개척을 기록에 남기고 왕국을 마무리합니다.</p>' +
          '<div class="dailyNote">도달 ' + st.turn + '턴 (무한 ' + C.endlessDepth(st) + '턴) · 명성 ' + fmt(st.prestige) + ' · 최고 ' + fmt(st.stats.peakPrestige || st.prestige) + '</div>';
        const btns = el('div', 'sheetBtns');
        const no = el('button', 'btn ghost', '계속하기');
        no.addEventListener('click', () => { closeModal(); openMenu(); });
        const yes = el('button', 'btn primary', '결산하고 기록');
        yes.addEventListener('click', () => { closeModal(); C.finishRun(); openResultModal(); });
        btns.appendChild(no); btns.appendChild(yes);
        sh.appendChild(btns);
      });
    }
    if (st && st.endless) mk('끝없는 개척 안내', () => { closeModal(); openCodex('endless'); });
    mk('유물 보기', () => { closeModal(); openRelicList(); });
    mk('도감', () => { closeModal(); openCodex(); });
    mk('업적', () => { closeModal(); openAch(); });
    mk(C.Audio.enabled ? '소리 끄기' : '소리 켜기', () => { toggleSound(); closeModal(); openMenu(); });
    mk('도움말', () => { closeModal(); openHelp(); });
    mk('타이틀로 (저장됨)', () => { closeModal(); C.save(); showScreen('title'); refreshTitle(); }, 'ghost');
    sheet.appendChild(list);
  }

  function openLogSheet() {
    const st = C.st;
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '<h2>왕국 연대기</h2><p class="sub">' + esc(C.LEADER[st.leader].name) + ' · 시드 ' + st.seedText + '</p>';
    const box = el('div');
    box.style.cssText = 'max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:5px;font-size:11.5px;line-height:1.4;color:#3f3220';
    st.log.slice().reverse().forEach(it => {
      box.appendChild(el('div', 'logItem ' + it.kind, '<span class="t">' + it.t + '</span><span class="x">' + esc(it.text) + '</span>'));
    });
    sheet.appendChild(box);
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn', '닫기'); b.addEventListener('click', closeModal);
    btns.appendChild(b); sheet.appendChild(btns);
  }

  /* ================= 덱 보기 (v3.1) ================= */
  let deckSort = 'default';

  const cardCostOf = (card) => {
    if (!card) return {};
    return (card.type === 'building' ? C.BUILD[card.build].cost : card.cost) || {};
  };
  const costWeight = (id) => {
    const c = cardCostOf(C.CARD[id]);
    return (c.gold || 0) * 3 + (c.wood || 0) + (c.iron || 0) * 1.2;
  };
  const typeRank = (id) => {
    const card = C.CARD[id];
    if (!card) return 9;
    if (card.type === 'building') {
      const d = C.BUILD[card.build];
      return d.kind === 'producer' ? 0 : d.kind === 'consumer' ? 1 : 2;
    }
    return id === 'd_junk' ? 4 : 3;
  };
  const sortDeck = (ids) => {
    const arr = ids.slice();
    if (deckSort === 'cost') {
      arr.sort((a, b) => costWeight(a) - costWeight(b) || C.CARD[a].name.localeCompare(C.CARD[b].name, 'ko'));
    } else if (deckSort === 'type') {
      arr.sort((a, b) => typeRank(a) - typeRank(b) || C.CARD[a].name.localeCompare(C.CARD[b].name, 'ko'));
    }
    return arr;
  };

  function openDeckSheet() {
    const st = C.st;
    if (!st) return;
    const root = openModal();
    const sheet = $('.sheet', root);
    const paint = () => {
      sheet.innerHTML = '<h2>덱 구성</h2>' +
        '<p class="sub">손패 ' + st.hand.length + '장 · 덱 ' + st.deck.length + '장 · 버린 카드 ' + st.discard.length + '장</p>';
      const sorts = [['default', '기본'], ['cost', '비용순'], ['type', '종류별']];
      const row = el('div', 'deckSortRow');
      sorts.forEach(s => {
        const b = el('button', 'chipSort' + (deckSort === s[0] ? ' on' : ''), s[1]);
        b.addEventListener('click', () => { deckSort = s[0]; A.sfx('click'); paint(); });
        row.appendChild(b);
      });
      sheet.appendChild(row);
      sheet.appendChild(el('div', 'deckHint', deckSort === 'default'
        ? '카드가 뽑히는 순서 그대로입니다. 카드를 누르면 자세히 볼 수 있어요.'
        : deckSort === 'cost'
          ? '값이 싼 카드부터 정렬했습니다 · 카드를 누르면 자세히 볼 수 있어요.'
          : '생산 건물 → 소비 건물 → 칙령 순으로 묶었습니다 · 카드를 누르면 자세히 볼 수 있어요.'));

      const group = (title, ids, note) => {
        if (!ids.length) return;
        const head = el('div', 'deckHead');
        head.innerHTML = title + ' <b>' + ids.length + '</b>' + (note ? ' · ' + note : '');
        sheet.appendChild(head);
        const wrap = el('div', 'deckList');
        sortDeck(ids).forEach(id => {
          const card = C.CARD[id];
          if (!card) return;
          const isB = card.type === 'building';
          const cost = cardCostOf(card);
          const chip = el('button', 'deckChip');
          chip.appendChild(imgEl(isB ? C.BUILD[card.build].sprite : (DECREE_ART[id] || 'k_supply')));
          chip.appendChild(el('span', 'dcName', esc(card.name)));
          if (cost.gold) { const cc = el('span', 'dcCost'); cc.appendChild(imgEl('i_gold')); cc.appendChild(document.createTextNode(cost.gold)); chip.appendChild(cc); }
          chip.addEventListener('click', () => { A.sfx('click'); openCardSheet(id, openDeckSheet); });
          wrap.appendChild(chip);
        });
        sheet.appendChild(wrap);
      };
      group('손패', st.hand, '이번 턴에 쓸 수 있는 카드');
      group('덱', st.deck, deckSort === 'default' ? '위에서부터 뽑습니다' : '남은 카드');
      group('버린 카드', st.discard, '덱이 비면 섞어서 다시 뽑아요');
      const btns = el('div', 'sheetBtns');
      const b = el('button', 'btn', '닫기');
      b.addEventListener('click', () => { closeModal(); openMenu(); });
      btns.appendChild(b); sheet.appendChild(btns);
    };
    paint();
  }

  /* 카드 상세 미리보기 */
  const RARITY_NAME = { common: '일반', rare: '희귀', epic: '영웅' };

  function openCardSheet(id, back) {
    const st = C.st;
    const card = C.CARD[id];
    if (!card) return;
    const root = openModal();
    const sheet = $('.sheet', root);
    const isB = card.type === 'building';
    const def = isB ? C.BUILD[card.build] : null;
    sheet.innerHTML = '<h2>' + esc(card.name) + '</h2>';
    const head = el('div', 'cardDetail');
    const iconWrap = el('div', 'cdIcon');
    iconWrap.appendChild(imgEl(isB ? def.sprite : (DECREE_ART[id] || 'k_supply')));
    head.appendChild(iconWrap);
    const info = el('div', 'cdInfo');
    const kind = isB ? (def.kind === 'producer' ? '생산 건물' : def.kind === 'consumer' ? '소비 건물' : '왕성') : (id === 'd_junk' ? '부패한 장부' : '칙령');
    const marks = [kind];
    if (isB && def.unique) marks.push('고유');
    info.appendChild(el('div', 'cdKind', marks.map(m => '<span class="ctag">' + esc(m) + '</span>').join(' ')));
    const cost = cardCostOf(card);
    const costEl = el('div', 'cdCostRow');
    const costParts = [];
    ['gold', 'wood', 'iron'].forEach(r => { if (cost[r]) costParts.push('<span class="cdc"><img src="' + assetUrl('i_' + r) + '">' + cost[r] + '</span>'); });
    costEl.innerHTML = (costParts.length ? costParts.join('') : '<span class="cdc free">무료</span>') +
      '<span class="cdRarity">' + esc(RARITY_NAME[card.rarity] || '일반') + '</span>';
    info.appendChild(costEl);
    head.appendChild(info);
    sheet.appendChild(head);

    const rows = [];
    if (isB) {
      sheet.appendChild(el('p', 'cdDesc', esc(def.desc)));
      rows.push(['지형', def.terrain ? def.terrain.map(t => C.TERRAIN[t].name).join(' · ') : '모든 지형']);
      if (def.needsRiver) rows.push(['조건', '강가에만']);
      if (def.kind === 'producer') rows.push(['산출', RES_NAME[def.res] + ' +' + def.base + (def.terrainBonus ? ' (지형 보너스 +1)' : '')]);
      if (def.kind === 'consumer') rows.push(['요구', RES_NAME[def.need] + ' 공급'], ['산출', SHORT_OUT[card.build] || '']);
      if (def.tags && def.tags.length) rows.push(['계열', def.tags.map(t => C.TAGS[t].name).join(' · ')]);
      if (st) {
        let can = 0;
        Object.keys(st.board).forEach(k => { if (C.canPlace(st, card.build, st.board[k]).ok) can++; });
        rows.push(['지금', can ? can + '칸에 지을 수 있음' : '지을 수 있는 땅 없음']);
      }
    } else {
      sheet.appendChild(el('p', 'cdDesc', esc(card.text || '')));
      if (card.target) rows.push(['대상', card.target === 'consumer' ? '소비 건물' : card.target === 'ruins' ? '빈 폐허' : card.target === 'river' ? '강' : '건물']);
    }
    if (st) {
      const cnt = st.hand.filter(x => x === id).length + st.deck.filter(x => x === id).length + st.discard.filter(x => x === id).length;
      rows.push(['이번 판', cnt + '장 보유']);
    }
    if (rows.length) {
      const tbl = el('div', 'cdRows');
      rows.forEach(r => tbl.appendChild(el('div', 'cdRow', '<b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span>')));
      sheet.appendChild(tbl);
    }

    const btns = el('div', 'sheetBtns');
    if (back) {
      const bb = el('button', 'btn ghost', '← 목록으로');
      bb.addEventListener('click', () => { closeModal(); back(); });
      btns.appendChild(bb);
    }
    const cb = el('button', 'btn', '닫기');
    cb.addEventListener('click', () => { closeModal(); openMenu(); });
    btns.appendChild(cb);
    sheet.appendChild(btns);
  }

  function openRelicList() {
    const st = C.st;
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '<h2>왕실 유물</h2><p class="sub">' + st.relics.length + '개 보유</p>';
    const list = el('div', 'codexList');
    st.relics.forEach(id => {
      const R2 = C.RELIC[id];
      const item = el('div', 'codexItem');
      item.appendChild(imgEl(R2.icon));
      item.appendChild(el('div', 'ci', '<div class="cn">' + esc(R2.name) + (R2.endlessOnly ? ' <span class="ctag">무한</span>' : '') + '</div><div class="cd">' + esc(R2.text) + '</div>'));
      list.appendChild(item);
    });
    sheet.appendChild(list);
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn', '닫기'); b.addEventListener('click', closeModal);
    btns.appendChild(b); sheet.appendChild(btns);
  }

  /* ================= 도감 ================= */
  function openCodex(tab) {
    tab = tab || 'build';
    const root = openModal();
    const sheet = $('.sheet', root);
    const paint = () => {
      const st = C.st;
      sheet.innerHTML = '<h2>왕국 도감</h2><p class="sub">건물과 칙령, 유물, 지도자, 지형, 돌발 사건, 계열 시너지, 끝없는 개척을 살펴봅니다.</p>';
      const tabs = el('div', 'tabRow');
      const defs = [['build', '건물'], ['decree', '칙령'], ['relic', '유물'], ['leader', '지도자'], ['terrain', '지형'], ['event', '사건'], ['syn', '시너지'], ['endless', '개척']];
      defs.forEach(d => {
        const b = el('button', 'tab' + (tab === d[0] ? ' on' : ''), d[1]);
        b.addEventListener('click', () => { tab = d[0]; paint(); A.sfx('click'); });
        tabs.appendChild(b);
      });
      sheet.appendChild(tabs);
      const list = el('div', 'codexList');

      if (tab === 'build') {
        Object.keys(C.BUILD).forEach(t => {
          const d = C.BUILD[t];
          const cost = [];
          if (d.cost.gold) cost.push('금화 ' + d.cost.gold);
          if (d.cost.wood) cost.push('목재 ' + d.cost.wood);
          if (d.cost.iron) cost.push('철재 ' + d.cost.iron);
          const item = el('div', 'codexItem');
          item.appendChild(imgEl(d.sprite));
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(d.name) +
            (d.unique ? ' <span class="ctag">고유</span>' : '') + '</div>' +
            '<div class="cd">' + esc(d.desc) + '<br>' +
            esc(d.terrain ? d.terrain.map(x => C.TERRAIN[x].name).join('·') : '모든 지형') +
            (cost.length ? ' · ' + cost.join(' · ') : '') +
            (d.tags && d.tags.length ? '<br><span class="cdTag">' + d.tags.map(x => C.TAGS[x].name).join(' · ') + '</span>' : '') + '</div>'));
          list.appendChild(item);
        });
      } else if (tab === 'decree') {
        C.CARD_LIST.filter(id => C.CARD[id].type === 'decree').forEach(id => {
          const d = C.CARD[id];
          const cost = [];
          if (d.cost) {
            if (d.cost.gold) cost.push('금화 ' + d.cost.gold);
            if (d.cost.wood) cost.push('목재 ' + d.cost.wood);
            if (d.cost.iron) cost.push('철재 ' + d.cost.iron);
          }
          const item = el('div', 'codexItem');
          item.appendChild(imgEl(DECREE_ART[id] || 'k_supply'));
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(d.name) +
            (d.rarity === 'epic' ? ' <span class="ctag">영웅</span>' : d.rarity === 'rare' ? ' <span class="ctag">희귀</span>' : '') +
            '</div><div class="cd">' + esc(d.text) + (cost.length ? '<br>' + cost.join(' · ') : '') + '</div>'));
          list.appendChild(item);
        });
      } else if (tab === 'relic') {
        Object.keys(C.RELIC).forEach(id => {
          const R2 = C.RELIC[id];
          const seen = C.meta.relicsSeen.indexOf(id) >= 0;
          const item = el('div', 'codexItem' + (seen ? '' : ' locked'));
          item.appendChild(imgEl(seen ? R2.icon : 'k_relic'));
          item.appendChild(el('div', 'ci', '<div class="cn">' + (seen ? esc(R2.name) : '???') +
            (seen && R2.tag ? ' <span class="ctag">' + esc(C.TAGS[R2.tag].name) + '</span>' : '') +
            (seen && R2.endlessOnly ? ' <span class="ctag">무한</span>' : '') + '</div>' +
            '<div class="cd">' + (seen ? esc(R2.text) : '아직 만나지 못한 유물입니다.') + '</div>'));
          list.appendChild(item);
        });
      } else if (tab === 'leader') {
        Object.keys(C.LEADER).forEach(id => {
          const L = C.LEADER[id];
          const item = el('div', 'codexItem');
          item.appendChild(imgEl(L.portrait));
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(L.name) + '</div><div class="cd">' + esc(L.desc) + '</div>'));
          list.appendChild(item);
        });
      } else if (tab === 'event') {
        C.EVENT.forEach(ev => {
          const seasonName = ev.seasons ? ev.seasons.map(i => C.SEASON[i].name).join('·') :
            (ev.season < 0 ? '어느 계절' : C.SEASON[ev.season].name);
          const marks = [seasonName].concat(ev.chain ? ['연쇄'] : []).concat(ev.needsCrisis ? ['위기 연동'] : []).concat(ev.endlessMin ? ['무한 ' + ev.endlessMin + '턴+'] : []);
          const item = el('div', 'codexItem evCodex');
          item.appendChild(imgEl(ev.art, 'evThumb'));
          const ci = el('div', 'ci', '<div class="cn">' + esc(ev.name) + ' ' +
            marks.map(m => '<span class="ctag">' + esc(m) + '</span>').join(' ') + '</div>' +
            '<div class="cd">' + esc(ev.text) + '</div>' +
            (ev.requiresText ? '<div class="cd trigger">조건: ' + esc(ev.requiresText) + '</div>' : ''));
          const ch = el('div', 'evChoicesMini');
          C.eventChoices({ crisis: null }, ev).forEach(c => ch.appendChild(el('div', 'evMini',
            '<b>' + esc(c.label) + '</b> ' + esc(c.desc))));
          const cond = ev.choices.filter(c => c.whenCrisis).length;
          if (cond) ch.appendChild(el('div', 'evMini cond', '· 위기가 거셀 때만 열리는 선택지 ' + cond + '개'));
          ci.appendChild(ch);
          item.appendChild(ci);
          list.appendChild(item);
        });
      } else if (tab === 'syn') {
        C.SYNERGY.forEach(sy => {
          const names = Object.keys(C.BUILD).filter(t => (C.BUILD[t].tags || []).indexOf(sy.id) >= 0).map(t => C.BUILD[t].name);
          const item = el('div', 'codexItem');
          item.appendChild(imgEl(sy.icon));
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(sy.name) + ' 계열 <span class="ctag">' + sy.at[0] + '곳 / ' + sy.at[1] + '곳</span></div>' +
            '<div class="cd">' + esc(sy.text) + '<br><b>' + esc(names.join(' · ')) + '</b></div>'));
          list.appendChild(item);
        });
      } else if (tab === 'endless') {
        const note = el('div', 'dailyNote');
        note.innerHTML = st && st.endless
          ? '지금 <b>무한 ' + C.endlessDepth(st) + '턴</b>(' + st.turn + '턴째) · 위기 강도 <b>' + C.crisisStrength(st) + '</b>'
          : '20턴 왕관을 얻으면 «끝없는 개척»으로 이어 갈 수 있습니다. 21턴부터 아래 목표·사건·유물이 나옵니다.';
        list.appendChild(note);

        list.appendChild(el('div', 'deckHead', '끝없는 개척 목표 <b>6</b> · 20턴마다 무거워집니다'));
        C.ENDLESS_GOAL_POOL.forEach(g => {
          const target = st ? C.endlessGoalTarget(st, g) : (g.base || 1);
          const item = el('div', 'codexItem');
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(g.text.replace('%n', target)) + '</div>' +
            '<div class="cd">' + (g.dyn ? '지금 수입·보드에 맞춰 목표가 정해집니다.' : '턴이 깊어질수록 한 단계씩 올라갑니다.') + '</div>'));
          list.appendChild(item);
        });

        list.appendChild(el('div', 'deckHead', '끝없는 개척 사건 <b>5</b> · 정해진 턴부터 등장'));
        C.EVENT.filter(e => e.endlessMin).forEach(ev => {
          const item = el('div', 'codexItem evCodex');
          item.appendChild(imgEl(ev.art, 'evThumb'));
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(ev.name) + ' <span class="ctag">무한 ' + ev.endlessMin + '턴+</span></div>' +
            '<div class="cd">' + esc(ev.text) + '</div>'));
          list.appendChild(item);
        });

        list.appendChild(el('div', 'deckHead', '끝없는 개척 유물 <b>3</b> · 무한 드래프트·사건에서만'));
        Object.keys(C.RELIC).filter(r => C.RELIC[r].endlessOnly).forEach(id => {
          const R2 = C.RELIC[id];
          const item = el('div', 'codexItem');
          item.appendChild(imgEl(R2.icon));
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(R2.name) + ' <span class="ctag">무한</span></div>' +
            '<div class="cd">' + esc(R2.text) + '</div>'));
          list.appendChild(item);
        });

        list.appendChild(el('div', 'deckHead', '위기 곡선'));
        list.appendChild(el('div', 'cd guide', '계절 위기 강도는 무한 12턴마다 +1, 61턴 이후에는 10턴마다 +1 더 오릅니다. 61턴 이후에는 산적 피해가 방어로 완전히 지워지지 않고 최소 25%가 남습니다.'));
      } else {
        Object.keys(C.TERRAIN).forEach(t => {
          const d = C.TERRAIN[t];
          const item = el('div', 'codexItem');
          item.appendChild(imgEl(d.sprite));
          item.appendChild(el('div', 'ci', '<div class="cn">' + esc(d.name) + '</div><div class="cd">' + esc(d.note) + '</div>'));
          list.appendChild(item);
        });
      }
      sheet.appendChild(list);
      const btns = el('div', 'sheetBtns');
      const b = el('button', 'btn', '닫기'); b.addEventListener('click', () => { closeModal(); refreshTitle(); });
      btns.appendChild(b); sheet.appendChild(btns);
    };
    paint();
  }

  function openAch() {
    C.meta = C.loadMeta();
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '<h2>업적</h2>';
    const m = C.meta;
    const stat = el('div', 'achStat');
    stat.innerHTML = '<span>왕국 <b>' + (m.games || 0) + '</b></span><span>왕관 <b>' + (m.wins || 0) +
      '</b></span><span>최고 명성 <b>' + fmt(m.bestPrestige || 0) + '</b></span><span>달성 <b>' +
      (m.ach || []).length + '/' + C.ACH.length + '</b></span>';
    sheet.appendChild(stat);
    const list = el('div');
    C.ACH.forEach(a => {
      const on = (m.ach || []).indexOf(a.id) >= 0;
      const item = el('div', 'achItem' + (on ? ' on' : ''));
      item.innerHTML = '<div class="mark">' + (on ? '✓' : '·') + '</div><div><div class="an">' + esc(a.name) + '</div>' +
        '<div class="at">' + esc(a.text) + '</div></div>';
      list.appendChild(item);
    });
    sheet.appendChild(list);
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn', '닫기'); b.addEventListener('click', () => { closeModal(); refreshTitle(); });
    btns.appendChild(b); sheet.appendChild(btns);
  }

  /* ================= 최고 기록 (로컬 리더보드) ================= */
  function openRecords(mode) {
    mode = mode || 'daily';
    let dateKey = C.todayKey();
    const root = openModal();
    const sheet = $('.sheet', root);
    const paint = () => {
      sheet.innerHTML = '<h2>최고 기록</h2><p class="sub">' + (mode === 'endless'
        ? '끝없는 개척에서 도달한 턴 순으로 상위 10건을 보여 줍니다.'
        : '이 기기에 남은 왕국 기록입니다. 명성 순으로 상위 10건을 보여 줍니다.') + '</p>';
      const tabs = el('div', 'tabRow');
      [['daily', '오늘의 왕국'], ['general', '일반 왕국'], ['endless', '끝없는 개척']].forEach(d => {
        const b = el('button', 'tab' + (mode === d[0] ? ' on' : ''), d[1]);
        b.addEventListener('click', () => { mode = d[0]; dateKey = C.todayKey(); A.sfx('click'); paint(); });
        tabs.appendChild(b);
      });
      sheet.appendChild(tabs);

      if (mode === 'daily') {
        const dates = C.dailyDates();
        if (dates.length) {
          const chips = el('div', 'dateRow');
          dates.slice(0, 7).forEach(k => {
            const b = el('button', 'dateChip' + (k === dateKey ? ' on' : ''), k.slice(5).replace('-', '.'));
            b.addEventListener('click', () => { dateKey = k; A.sfx('click'); paint(); });
            chips.appendChild(b);
          });
          sheet.appendChild(chips);
        }
      }

      const list = C.recordsFor(mode, dateKey).slice(0, 10);
      if (!list.length) {
        sheet.appendChild(el('div', 'dailyNote', mode === 'daily'
          ? '이 날의 기록이 아직 없습니다. 오늘의 왕국에 도전해 보세요.'
          : mode === 'endless'
            ? '아직 끝없는 개척 기록이 없습니다. 왕관을 얻은 뒤 «끝없는 개척»으로 이어 가 보세요.'
            : '아직 남긴 기록이 없습니다. 왕국을 하나 완주해 보세요.'));
      } else {
        const box = el('div', 'recList');
        list.forEach((e, i) => {
          const L = C.LEADER[e.leader] || C.LEADER.pioneer;
          const row = el('div', 'recRow' + (i === 0 ? ' top' : ''));
          const cell = el('div', 'rc');
          if (mode === 'endless') {
            cell.innerHTML = '<div class="rn"><span class="rk">' + (i + 1) + '</span> <b>' + esc(L.short) + '</b>' +
              ' · 승천 ' + e.asc + '</div>' +
              '<div class="rs"><span class="rbadge">무한 ' + (e.depth != null ? e.depth : Math.max(0, e.turn - 20)) + '턴</span>' +
              '명성 ' + fmt(e.p) + ' · 최고 ' + fmt(e.best || e.p) + '</div>' +
              '<div class="rs seed">' + esc(e.seed || '-') + ' · ' + esc(e.date || '') + '</div>';
          } else {
            cell.innerHTML = '<div class="rn"><span class="rk">' + (i + 1) + '</span> <b>' + esc(L.short) + '</b>' +
              ' · 승천 ' + e.asc + ' <span class="rgd g' + esc(e.g) + '">' + esc(e.g) + '</span></div>' +
              '<div class="rs">명성 ' + fmt(e.p) + ' / ' + e.target + ' · ' + esc(e.rank || '') + '</div>' +
              '<div class="rs seed">' + esc(e.seed || '-') + '</div>';
          }
          row.appendChild(cell);
          if (mode !== 'daily' || e.date === C.todayKey()) {
            const go = el('button', 'btn small ghost', '도전');
            go.addEventListener('click', () => startFromRecord(e, mode));
            row.appendChild(go);
          }
          box.appendChild(row);
        });
        sheet.appendChild(box);
        sheet.appendChild(el('p', 'seedHint', '도전을 누르면 같은 시드·지도자·승천으로 새 왕국을 시작합니다.'));
      }

      const btns = el('div', 'sheetBtns');
      const b = el('button', 'btn primary', '닫기');
      b.addEventListener('click', closeModal);
      btns.appendChild(b); sheet.appendChild(btns);
    };
    paint();
  }

  function startFromRecord(e, mode) {
    const go = () => {
      C.meta.lastLeader = e.leader; C.meta.lastAsc = e.asc; C.meta.lastSeed = e.seed; C.saveMeta();
      closeModal();
      C.clearSave();
      C.newRun({ seedText: e.seed, leader: e.leader, asc: e.asc, mode: mode === 'daily' ? 'daily' : 'campaign', retry: true });
      enterGame();
      A.sfx('season');
    };
    if (!C.hasSave()) { go(); return; }
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '<h2>같은 시드로 도전</h2><p class="sub">진행 중인 왕국의 저장 기록은 사라집니다. 계속하시겠습니까?</p>' +
      '<div class="dailyNote">' + esc(C.LEADER[e.leader] ? C.LEADER[e.leader].short : '') + ' · 승천 ' + e.asc + ' · 시드 ' + esc(e.seed) + '</div>';
    const btns = el('div', 'sheetBtns');
    const no = el('button', 'btn ghost', '취소');
    no.addEventListener('click', () => { closeModal(); openRecords(mode); });
    const yes = el('button', 'btn primary', '새로 시작');
    yes.addEventListener('click', go);
    btns.appendChild(no); btns.appendChild(yes);
    sheet.appendChild(btns);
  }

  function openHelp() {
    const root = openModal();
    const sheet = $('.sheet', root);
    sheet.innerHTML = '<h2>왕국 세우기</h2>' +
      '<div style="font-size:11.5px;line-height:1.7;color:#4a3a20">' +
      '<p><b>1.</b> 손패의 건물 카드를 탭하면 지을 수 있는 땅이 빛납니다. 땅을 탭해 <b>예상 산출</b>을 확인하고 한 번 더 탭하면 건설됩니다.</p>' +
      '<p><b>2.</b> 생산 건물(농장·벌목장·광산)은 식량·목재·철재를 냅니다. 소비 건물(마을·시장·대장간…)은 <b>한 칸 안에</b> 필요한 생산 건물이 있어야 산출됩니다.</p>' +
      '<p><b>3.</b> 연결된 생산 건물이 1곳이면 <b>자립</b>, 2곳이면 <b>번영</b>, 3곳이면 <b>황금기</b>로 산출이 커집니다.</p>' +
      '<p><b>4.</b> 턴을 마치면 생산과 유지비(식량)를 정산하고 보상을 하나 고릅니다. 5턴마다 계절이 바뀌며 목표와 위기가 찾아옵니다. 위기에는 <b>강도</b>가 붙어, 높을수록 산적·역병·한파의 숫자가 커집니다.</p>' +
      '<p><b>5.</b> 계절 3턴째에는 <b>돌발 사건</b>이 열립니다. 선택에 따라 자원·카드·유물을 얻거나 이번 계절 위기를 덜어냅니다.</p>' +
      '<p><b>6.</b> 모든 건물에는 상업·농업·신앙·군사·마도 계열이 있습니다. 같은 계열 3채면 <b>시너지 1단계</b>, 6채면 2단계가 켜집니다.</p>' +
      '<p><b>7.</b> 사건에서 고른 선택은 다음 계절의 <b>연쇄 사건</b>으로 이어지고, 계절 위기가 거셀 때만 열리는 선택지도 있습니다.</p>' +
      '<p><b>8.</b> 20턴 동안 명성 목표를 넘기면 왕관을 얻습니다. 완주한 왕국은 최고 기록에 남아 같은 시드로 다시 도전할 수 있습니다.</p>' +
      '<p><b>9.</b> 왕관 이후에는 <b>끝없는 개척</b>을 이어 갈 수 있습니다. 21턴부터는 그곳에서만 나오는 <b>높은 계절 목표</b>(황금기·방어·대제국 조공 등)와 <b>후반 사건</b>, 전용 <b>유물 3종</b>이 찾아오고, 20턴마다 목표가, 12턴마다 위기가 거세집니다. 메뉴의 «끝없는 개척 결산»으로 도달 턴을 기록에 남깁니다.</p>' +
      '<p style="color:#8a6f42">왕성은 매 턴 금화 3과 명성 1을 냅니다. 식량이 모자라면 궁핍에 빠져 명성을 잃습니다.</p>' +
      '</div>';
    const btns = el('div', 'sheetBtns');
    const b = el('button', 'btn primary', '알겠습니다'); b.addEventListener('click', closeModal);
    btns.appendChild(b); sheet.appendChild(btns);
  }

  /* ================= 모달·토스트 ================= */
  function openModal() {
    const root = $('#modalRoot');
    root.innerHTML = '';
    const modal = el('div', 'modal');
    const sheet = el('div', 'sheet');
    modal.appendChild(sheet);
    modal.addEventListener('pointerdown', (e) => { if (e.target === modal) closeModal(); });
    root.appendChild(modal);
    return modal;
  }
  function closeModal() { $('#modalRoot').innerHTML = ''; }

  function toast(msg, kind) {
    const wrap = $('#toastWrap');
    const t = el('div', 'toast' + (kind ? ' ' + kind : ''), esc(msg));
    wrap.appendChild(t);
    toastN++;
    setTimeout(() => {
      t.style.transition = 'opacity .25s, transform .25s';
      t.style.opacity = '0';
      t.style.transform = 'translateY(-6px)';
      setTimeout(() => t.remove(), 260);
    }, 2100);
    while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
  }
  UI.toast = toast;

  let pendingHint = '';
  function hint(text) { pendingHint = text || ''; }
  function syncHint() { if (!C.st.sel && !C.st.target) pendingHint = ''; }

  function toggleSound() {
    A.setEnabled(!A.enabled);
    paintSound();
    toast(A.enabled ? '소리를 켰습니다' : '소리를 껐습니다');
  }
  function paintSound() {
    const b = $('#btn-sound');
    if (!b) return;
    b.textContent = A.enabled ? '♪' : '♪';
    b.classList.toggle('off', !A.enabled);
  }

  /* ================= 테스트용 노출 ================= */
  UI.hexPoint = function (key) {
    const r = $('#board').getBoundingClientRect();
    const p = C.Render.center(key);
    return { x: r.left + p.x, y: r.top + p.y };
  };
  UI.handIds = function () { return C.st ? C.st.hand.slice() : []; };
  UI.testStart = function (opts) { closeModal(); C.newRun(opts || {}); enterGame(); };
  UI.refresh = function () { renderAll(); };
  UI.openSeasonNow = function () { if (C.st && C.st.phase === 'season') openSeasonModal(C.st.seasonResult); };
  UI.openResultNow = function () { openResultModal(); };
  UI.openEventNow = function () { closeModal(); if (C.st) { C.st.phase = 'event'; openEventModal(); } };
  UI.openDraftNow = function () { closeModal(); openDraftModal(); };
  UI.openRecordsNow = function (m) { closeModal(); openRecords(m); };
  UI.screen = function () { return document.body.dataset.screen; };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.CAH);
