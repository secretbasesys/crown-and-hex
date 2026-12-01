/* ============================================================
   크라운 앤 헥스 — 데이터 (지형·건물·카드·유물·지도자·계절·업적)
   ============================================================ */
window.CAH = window.CAH || {};

(function (C) {
  'use strict';

  C.VERSION = '3.3.0';
  C.RADIUS = 3;

  C.TERRAIN = {
    meadow:   { name: '초원', sprite: 't_meadow',   color: '#7fb356', note: '농장·풍차에 알맞은 기름진 땅' },
    forest:   { name: '숲',   sprite: 't_forest',   color: '#3f7a48', note: '벌목장이 목재를 캐는 울창한 숲' },
    mountain: { name: '산맥', sprite: 't_mountain', color: '#8d8f96', note: '광산·채석장이 파고드는 험준한 산' },
    river:    { name: '강',   sprite: 't_river',    color: '#4d92c8', note: '농장 산출이 늘어나는 물길' },
    vein:     { name: '광맥', sprite: 't_vein',     color: '#b98b3c', note: '광산 산출이 늘어나는 금빛 광맥' },
    ruins:    { name: '폐허', sprite: 't_ruins',    color: '#9a9184', note: '개간하면 초원이 되는 옛터' }
  };

  /* 건물: kind = capital | producer | consumer */
  C.BUILD = {
    capital: {
      name: '왕성', sprite: 'b_capital', kind: 'capital',
      desc: '왕국의 심장. 매 턴 금화 3과 명성 1을 냅니다.',
      out: { gold: 3, prestige: 1 }, terrain: ['meadow'], cost: {}
    },
    farm: {
      name: '농장', sprite: 'b_farm', kind: 'producer', res: 'grain', base: 2,
      terrain: ['meadow'], terrainBonus: {}, riverAdj: 1,
      desc: '식량을 기릅니다. 강과 맞닿으면 +1.',
      cost: { gold: 5 }
    },
    windmill: {
      name: '풍차', sprite: 'b_windmill', kind: 'producer', res: 'grain', base: 2,
      terrain: ['meadow', 'forest', 'ruins'], terrainBonus: { meadow: 1 },
      desc: '어디에나 서는 곡물 풍차. 초원에 세우면 +1.',
      cost: { gold: 6, wood: 2 }
    },
    lumber: {
      name: '벌목장', sprite: 'b_lumber', kind: 'producer', res: 'wood', base: 3,
      terrain: ['forest'], terrainBonus: { forest: 1 },
      desc: '목재를 캡니다. 숲에서 +1.',
      cost: { gold: 6 }
    },
    mine: {
      name: '광산', sprite: 'b_mine', kind: 'producer', res: 'iron', base: 2,
      terrain: ['mountain', 'vein'], terrainBonus: { vein: 1 },
      desc: '철재를 캅니다. 광맥에서 +1.',
      cost: { gold: 7, wood: 2 }
    },
    quarry: {
      name: '채석장', sprite: 'b_quarry', kind: 'producer', res: 'iron', base: 2,
      terrain: ['mountain'], terrainBonus: { mountain: 1 },
      desc: '산맥에서 철재를 캐는 작은 채석장.',
      cost: { gold: 5, wood: 2 }
    },
    village: {
      name: '마을', sprite: 'b_village', kind: 'consumer', need: 'grain',
      out: { gold: 2, prestige: 1 },
      desc: '식량 공급로에 붙으면 금화와 명성을 냅니다.',
      cost: { gold: 6, wood: 2 }
    },
    chapel: {
      name: '예배당', sprite: 'b_chapel', kind: 'consumer', need: 'grain',
      out: { prestige: 2 },
      desc: '식량 공급로에 붙으면 명성 2를 냅니다.',
      cost: { gold: 8, wood: 3 }
    },
    market: {
      name: '시장', sprite: 'b_market', kind: 'consumer', need: 'wood',
      out: { gold: 3 },
      desc: '목재 공급로에 붙으면 금화 3을 냅니다.',
      cost: { gold: 7, wood: 2 }
    },
    forge: {
      name: '대장간', sprite: 'b_forge', kind: 'consumer', need: 'iron',
      out: { gold: 2, prestige: 1 },
      desc: '철재 공급로에 붙으면 금화와 명성을 냅니다.',
      cost: { gold: 8, wood: 3, iron: 2 }
    },
    keep: {
      name: '성채', sprite: 'b_keep', kind: 'consumer', need: 'iron',
      out: { prestige: 2 }, defense: 1,
      desc: '철재 공급로에 붙으면 명성 2와 방어 1을 냅니다.',
      cost: { gold: 10, wood: 4, iron: 4 }
    },
    mage: {
      name: '마탑', sprite: 'b_mage', kind: 'consumer', need: 'wood',
      out: { prestige: 2 },
      desc: '목재 공급로에 붙으면 명성 2를 냅니다.',
      cost: { gold: 12, wood: 3, iron: 3 }
    },
    granary: {
      name: '곳간', sprite: 'b_granary', kind: 'consumer', need: 'grain',
      out: { gold: 1 }, upkeep: -1,
      desc: '식량 공급로에 붙으면 금화 1을 내고 식량 유지비를 1 줄입니다.',
      cost: { gold: 6, wood: 2 }
    },
    trade: {
      name: '교역소', sprite: 'b_trade', kind: 'consumer', need: 'wood',
      out: { gold: 2 }, link2: true, unique: true,
      desc: '목재 공급로에 붙으면 금화 2. 세워 두면 모든 소비 건물이 두 칸까지 연결됩니다.',
      cost: { gold: 9, wood: 3 }
    },
    watch: {
      name: '망루', sprite: 'b_watch', kind: 'consumer', need: 'iron',
      out: { prestige: 1 }, defense: 1,
      desc: '철재 공급로에 붙으면 명성 1과 방어 1을 냅니다.',
      cost: { gold: 5, wood: 2, iron: 2 }
    },
    observatory: {
      name: '천문대', sprite: 'b_observatory', kind: 'consumer', need: 'iron',
      out: { prestige: 3 },
      desc: '철재 공급로에 붙으면 명성 3을 냅니다.',
      cost: { gold: 14, wood: 5, iron: 5 }
    },
    aqueduct: {
      name: '수로', sprite: 'b_aqueduct', kind: 'consumer', need: 'iron',
      out: { gold: 2 }, terrain: ['meadow', 'ruins'], unique: true,
      desc: '철재 공급로에 붙으면 금화 2. 두 칸 안의 농장마다 식량 +1.',
      cost: { gold: 9, wood: 2, iron: 3 }
    },
    shipyard: {
      name: '조선소', sprite: 'b_shipyard', kind: 'consumer', need: 'wood',
      out: { gold: 4 }, terrain: ['meadow', 'river'], needsRiver: true, reach2: true,
      desc: '강가에만 서는 조선소. 두 칸 안의 목재 공급로에 붙으면 금화 4를 냅니다.',
      cost: { gold: 10, wood: 4 }
    },
    library: {
      name: '도서관', sprite: 'b_library', kind: 'consumer', need: 'wood',
      out: { prestige: 2 }, unique: true,
      desc: '목재 공급로에 붙으면 명성 2. 보상 선택지가 한 장 늘어납니다.',
      cost: { gold: 12, wood: 4, iron: 2 }
    },
    guild: {
      name: '길드회관', sprite: 'b_guild', kind: 'consumer', need: 'iron',
      out: { gold: 2, prestige: 1 }, unique: true,
      desc: '철재 공급로에 붙으면 금화 2·명성 1. 마을·시장 하나마다 금화 +1.',
      cost: { gold: 13, wood: 3, iron: 4 }
    },
    /* v2.4 — 시너지·공급망을 넓히는 건물 3종 */
    smelter: {
      name: '제련소', sprite: 'b_smelter', kind: 'consumer', need: 'iron',
      out: { gold: 2, prestige: 1 }, nearMine: { gold: 1 },
      desc: '철재 공급로에 붙으면 금화 2·명성 1. 한 칸 안의 광산마다 금화 +1.',
      cost: { gold: 9, wood: 2, iron: 2 }
    },
    cathedral: {
      name: '대성당', sprite: 'b_cathedral', kind: 'consumer', need: 'grain',
      out: { prestige: 4 }, unique: true, perChapel: { prestige: 1 },
      desc: '식량 공급로에 붙으면 명성 4. 예배당 하나마다 명성 +1.',
      cost: { gold: 16, wood: 6, iron: 4 }
    },
    harbor: {
      name: '항구', sprite: 'b_harbor', kind: 'consumer', need: 'wood',
      out: { gold: 5 }, needsRiver: true, unique: true, portBoost: { gold: 2 },
      desc: '강가에만 서는 항구. 목재 공급로에 붙으면 금화 5. 조선소·교역소의 금화가 +2.',
      cost: { gold: 12, wood: 5 }
    }
  };

  /* 건물 계열 태그 (상업·농업·신앙·군사·마도) */
  C.TAGS = {
    commerce: { name: '상업', color: '#e0b25a' },
    agri: { name: '농업', color: '#9fd07a' },
    faith: { name: '신앙', color: '#c8b6f0' },
    military: { name: '군사', color: '#e08a7a' },
    arcane: { name: '마도', color: '#7fc6e8' }
  };
  const TAG_MAP = {
    farm: ['agri'], windmill: ['agri'], granary: ['agri'], aqueduct: ['agri'],
    lumber: ['commerce'], village: ['commerce', 'faith'], market: ['commerce'],
    trade: ['commerce'], shipyard: ['commerce'], guild: ['commerce'],
    chapel: ['faith'], observatory: ['arcane', 'faith'], library: ['arcane', 'faith'],
    mine: ['military'], quarry: ['military'], forge: ['military'], keep: ['military'], watch: ['military'],
    smelter: ['military', 'commerce'], cathedral: ['faith', 'arcane'], harbor: ['commerce'],
    mage: ['arcane']
  };
  Object.keys(TAG_MAP).forEach(k => { if (C.BUILD[k]) C.BUILD[k].tags = TAG_MAP[k]; });
  Object.keys(C.BUILD).forEach(k => { if (!C.BUILD[k].tags) C.BUILD[k].tags = []; });

  /* 카드 */
  C.CARD = {};
  const B = (id, build, rarity) => { C.CARD[id] = { id: id, type: 'building', build: build, name: C.BUILD[build].name, rarity: rarity || 'common' }; };
  B('c_farm', 'farm');
  B('c_windmill', 'windmill');
  B('c_lumber', 'lumber');
  B('c_mine', 'mine');
  B('c_quarry', 'quarry');
  B('c_village', 'village');
  B('c_chapel', 'chapel');
  B('c_market', 'market');
  B('c_forge', 'forge', 'rare');
  B('c_keep', 'keep', 'rare');
  B('c_mage', 'mage', 'rare');
  B('c_granary', 'granary');
  B('c_trade', 'trade', 'rare');
  B('c_watch', 'watch');
  B('c_observatory', 'observatory', 'epic');
  B('c_capital', 'capital', 'epic');
  B('c_aqueduct', 'aqueduct');
  B('c_shipyard', 'shipyard');
  B('c_library', 'library', 'rare');
  B('c_guild', 'guild', 'rare');
  B('c_smelter', 'smelter', 'rare');
  B('c_cathedral', 'cathedral', 'rare');
  B('c_harbor', 'harbor', 'rare');

  const D = (id, name, text, rarity, target) => {
    C.CARD[id] = { id: id, type: 'decree', name: name, text: text, rarity: rarity || 'common', target: target || null };
  };
  D('d_harvest', '풍작', '식량 +10을 얻습니다.');
  D('d_timber', '벌목 허가', '목재 +8을 얻습니다.');
  D('d_prospect', '광맥 탐사', '철재 +6을 얻습니다.');
  D('d_subsidy', '왕실 보조금', '금화 +14를 얻습니다.');
  D('d_route', '교역로 개설', '소비 건물 하나를 골라 두 칸까지 연결되게 합니다.', 'rare', 'consumer');
  D('d_patent', '승급 칙령', '소비 건물 하나에 왕실 인가를 내려 티어를 한 단계 올립니다.', 'rare', 'consumer');
  D('d_reclaim', '개간', '폐허 하나를 초원으로 바꿉니다.', 'common', 'ruins');
  D('d_settlers', '이주민 유치', '손패에 마을 카드 2장을 더합니다.');
  D('d_festival', '축제', '명성 +8을 얻습니다. (금화 6 필요)', 'rare');
  D('d_audit', '재무 감사', '금화 +8, 명성 +3을 얻습니다.');
  D('d_artisan', '장인 초빙', '손패에 대장간 카드 1장을 더하고 철재 +2를 얻습니다.', 'rare');
  D('d_smuggle', '밀수', '자원을 각각 +4 얻지만 명성 -3.', 'common');
  D('d_muster', '징집', '손패에 망루 카드 1장을 더하고 금화 +4를 얻습니다.');
  D('d_vision', '별빛 예언', '즉시 드래프트를 한 번 엽니다.', 'rare');
  D('d_reliquary', '유물 감정', '아직 없는 유물 하나를 즉시 얻습니다.', 'epic');
  D('d_forage', '약초 채집', '식량 +4, 철재 +2를 얻습니다.');
  D('d_levy', '징세', '금화 +10을 얻지만 명성 -2.');
  D('d_bounty', '현상금 사냥', '금화 +6, 명성 +3을 얻습니다.', 'rare');
  D('d_demolish', '철거', '건물 하나를 헐고 비용의 절반을 돌려받습니다.', 'common', 'building');
  D('d_junk', '부패한 장부', '아무 효과도 없습니다. 손에 들고 턴을 마치면 금화 1을 잃습니다.');
  D('d_irrigation', '수로 공사', '손패에 수로 카드 1장을 더하고 목재 +3을 얻습니다.', 'common', null);
  D('d_charter', '길드 인가', '손패에 길드회관 카드 1장을 더하고 금화 +4를 얻습니다.', 'rare');
  D('d_scholars', '학자 초빙', '손패에 도서관 카드 1장을 더하고 명성 +3을 얻습니다.', 'rare');
  D('d_harbor', '항구 허가', '손패에 조선소 카드 1장을 더하고 금화 +5를 얻습니다.', 'rare');
  D('d_levee', '제방 공사', '이번 계절 위기 강도를 2 낮춥니다.', 'rare');
  D('d_militia', '민병 소집', '방어 +2를 얻습니다. (이번 판 내내)');
  D('d_pilgrimage', '순례', '명성 +9를 얻습니다. (금화 7 필요)', 'rare');
  D('d_windfall', '횡재', '금화 +18을 얻지만 명성 -2.');
  D('d_bridge', '다리 놓기', '강 하나를 초원으로 바꿉니다.', 'common', 'river');
  D('d_census', '호구 조사', '카드를 2장 뽑습니다.');
  /* v2.8 — 고유 건물·위기를 잇는 칙령 6종 */
  D('d_consecrate', '축성', '손패에 대성당 카드 1장을 더하고 명성 +3을 얻습니다.', 'rare');
  D('d_dockyard', '부두 확장', '손패에 항구 카드 1장을 더하고 금화 +6을 얻습니다.', 'rare');
  D('d_smelt', '용광로 점화', '손패에 제련소 카드 1장을 더하고 철재 +4를 얻습니다.', 'rare');
  D('d_procession', '성상 행렬', '명성 +5를 얻고 이번 계절 위기 강도를 1 낮춥니다.', 'rare');
  D('d_patrol', '국경 순찰', '방어 +1을 얻고 이번 계절 위기 강도를 2 낮춥니다.', 'rare');
  D('d_tradefair', '상설 시장', '손패에 교역소 카드 1장을 더하고 금화 +4를 얻습니다.', 'rare');
  C.CARD.d_pilgrimage.cost = { gold: 7 };
  C.CARD.d_levee.cost = { gold: 8 };
  C.CARD.d_militia.cost = { gold: 6 };
  C.CARD.d_irrigation.cost = { gold: 4 };
  C.CARD.d_charter.cost = { gold: 6 };
  C.CARD.d_scholars.cost = { gold: 6 };
  C.CARD.d_harbor.cost = { gold: 5 };
  C.CARD.d_bridge.cost = { gold: 3, wood: 3 };
  C.CARD.d_festival.cost = { gold: 6 };
  C.CARD.d_consecrate.cost = { gold: 8 };
  C.CARD.d_dockyard.cost = { gold: 5 };
  C.CARD.d_smelt.cost = { gold: 6 };
  C.CARD.d_procession.cost = { gold: 6 };
  C.CARD.d_patrol.cost = { gold: 8 };
  C.CARD.d_tradefair.cost = { gold: 6 };

  C.CARD_LIST = Object.keys(C.CARD);

  /* 유물 */
  C.RELIC = {
    r_crown:     { name: '왕관 조각', icon: 'r_crown', rarity: 'rare', text: '즉시 명성 +6, 매 턴 명성 +1.', fx: { prestige: 1, onGet: { prestige: 6 } } },
    r_banner:    { name: '개척의 깃발', icon: 'r_banner', rarity: 'rare', text: '매 계절 첫 건설의 비용이 절반이 됩니다.', fx: { seasonFirstHalf: true } },
    r_seal:      { name: '상단 인장', icon: 'r_seal', rarity: 'epic', text: '모든 소비 건물이 두 칸 떨어진 생산 건물과 연결됩니다.', fx: { link2: true } },
    r_anvil:     { name: '불꽃 모루', icon: 'r_anvil', rarity: 'rare', text: '대장간 하나마다 금화 +1.', fx: { perBuild: { forge: { gold: 1 } } } },
    r_crystal:   { name: '별의 수정', icon: 'r_crystal', rarity: 'epic', text: '계절마다 한 번, 금화 +10과 자원 +4를 얻습니다.', fx: { seasonCharge: true } },
    r_scales:    { name: '황금 저울', icon: 'r_scales', rarity: 'rare', text: '시장 산출 +50%.', fx: { buildMult: { market: 1.5 } } },
    r_moss:      { name: '이끼 낀 돌', icon: 'r_moss', rarity: 'common', text: '숲 타일에 짓는 건물의 목재 비용 -1.', fx: { terrainCost: { forest: { wood: -1 } } } },
    r_compass:   { name: '나침반', icon: 'r_compass', rarity: 'epic', text: '모든 생산 건물의 산출 +1.', fx: { producerFlat: 1 } },
    r_hourglass: { name: '모래시계', icon: 'r_hourglass', rarity: 'rare', text: '손패가 한 장 늘어납니다. (최대 6장)', fx: { handSize: 1 } },
    r_ring:      { name: '봉인 반지', icon: 'r_ring', rarity: 'common', text: '계절 위기의 강도가 1 약해집니다.', fx: { crisisReduce: 1 } },
    r_quill:     { name: '깃펜', icon: 'r_quill', rarity: 'rare', text: '드래프트 선택지가 하나 늘어납니다.', fx: { draftSize: 1 } },
    r_lantern:   { name: '등불', icon: 'r_lantern', rarity: 'common', text: '매 턴 금화 +2.', fx: { gold: 2 } },
    r_key:       { name: '황금 열쇠', icon: 'r_key', rarity: 'common', text: '폐허에 짓는 건물의 비용이 절반이 됩니다.', fx: { ruinsHalf: true } },
    r_feather:   { name: '붉은 깃털', icon: 'r_feather', rarity: 'epic', text: '소비 건물의 연결 수를 하나 더 세어 줍니다.', fx: { linkBonus: 1 } },
    r_orb:       { name: '수정구', icon: 'r_orb', rarity: 'rare', text: '드래프트를 한 번 다시 돌릴 수 있습니다.', fx: { draftReroll: 1 } },
    r_hammer:    { name: '전쟁 망치', icon: 'r_hammer', rarity: 'common', text: '방어 +2.', fx: { defense: 2 } },
    r_bell:      { name: '은빛 종', icon: 'r_bell', rarity: 'rare', text: '계절 목표를 달성하면 보상이 커집니다. (금화 +8)', fx: { goalBonusGold: 8 } },
    r_map:       { name: '고지도', icon: 'r_map', rarity: 'rare', text: '계절이 바뀔 때마다 폐허 하나가 초원이 됩니다.', fx: { seasonReclaim: true } },
    r_coin:      { name: '고대 주화', icon: 'r_coin', rarity: 'common', text: '즉시 금화 +25.', fx: { onGet: { gold: 25 } } },
    r_acorn:     { name: '도토리', icon: 'r_acorn', rarity: 'common', text: '숲 두 곳마다 목재 +1.', fx: { perTerrain: { forest: { wood: 0.5 } } } },
    /* v1.8 — 계열 시너지 유물 */
    r_ledger:    { name: '상단 장부', icon: 'r_ledger', rarity: 'rare', tag: 'commerce', text: '상업 건물 2곳마다 금화 +1 (최대 +4).', fx: { perTag: { tag: 'commerce', per: 2, res: 'gold', max: 4 } } },
    r_sickle:    { name: '낫', icon: 'r_sickle', rarity: 'rare', tag: 'agri', text: '농업 건물 2곳마다 식량 +1 (최대 +4).', fx: { perTag: { tag: 'agri', per: 2, res: 'grain', max: 4 } } },
    r_censer:    { name: '향로', icon: 'r_censer', rarity: 'common', tag: 'faith', text: '신앙 건물 3곳마다 명성 +1 (최대 +3).', fx: { perTag: { tag: 'faith', per: 3, res: 'prestige', max: 3 } } },
    r_shield:    { name: '둥근 방패', icon: 'r_shield', rarity: 'common', tag: 'military', text: '군사 건물 2곳마다 방어 +1 (최대 +4).', fx: { perTag: { tag: 'military', per: 2, res: 'defense', max: 4 } } },
    r_grimoire:  { name: '마도서', icon: 'r_grimoire', rarity: 'epic', tag: 'arcane', text: '마도 건물을 두 채 더 센 것으로 칩니다 (마도 시너지에 +2).', fx: { tagBonus: { arcane: 2 } } },
    r_well:      { name: '마을 우물', icon: 'r_well', rarity: 'common', text: '식량 유지비가 2 줄어듭니다.', fx: { upkeep: -2 } },
    r_cart:      { name: '손수레', icon: 'r_cart', rarity: 'rare', text: '건물을 세울 때 목재 비용이 2 줄어듭니다.', fx: { woodDiscount: 2 } },
    r_seedbank:  { name: '종자 창고', icon: 'r_seedbank', rarity: 'rare', text: '계절이 바뀔 때마다 식량 +8을 얻습니다.', fx: { seasonGrain: 8 } },
    /* v2.8 — 고유 건물·연쇄·위기를 잇는 유물 6종 */
    r_altar:     { name: '성소의 향', icon: 'r_altar', rarity: 'rare', tag: 'faith', text: '예배당 하나마다 명성 +1 (최대 +4).', fx: { perChapel: { prestige: 1, max: 4 } } },
    r_beacon:    { name: '항만 등대', icon: 'r_beacon', rarity: 'rare', tag: 'commerce', text: '항구·조선소·교역소 하나마다 금화 +1 (최대 +6).', fx: { perPort: { gold: 1, max: 6 } } },
    r_slag:      { name: '제련 슬래그', icon: 'r_slag', rarity: 'rare', tag: 'military', text: '광산·제련소 하나마다 철재 +1 (최대 +6).', fx: { perForge: { iron: 1, max: 6 } } },
    r_chainring: { name: '연쇄의 고리', icon: 'r_chainring', rarity: 'epic', text: '돌발 사건을 해결할 때마다 금화 +6·명성 +2을 얻습니다.', fx: { eventBonus: { gold: 6, prestige: 2 } } },
    r_thaw:      { name: '해빙의 부적', icon: 'r_thaw', rarity: 'rare', text: '산적 피해 -3, 한파 유지비 -1, 궁핍 명성 손실 -2.', fx: { banditReduce: 3, frostReduce: 1, famineReduce: 2 } },
    r_keystone:  { name: '왕국의 주춧돌', icon: 'r_keystone', rarity: 'epic', text: '제련소·대성당·항구 하나마다 명성 +1 (최대 +3), 방어 +1.', fx: { perUnique: { prestige: 1, max: 3 }, defense: 1 } },
    /* v3.2 — 끝없는 개척 전용 유물 3종 (무한 드래프트·사건에서만 나온다) */
    r_sigil:     { name: '제국의 인장', icon: 'r_sigil', rarity: 'epic', tag: 'military', endlessOnly: true, text: '매 턴 금화 +3, 군사 건물 2곳마다 방어 +1 (최대 +5).', fx: { gold: 3, perTag: { tag: 'military', per: 2, res: 'defense', max: 5 } } },
    r_horn:      { name: '황금의 뿔피리', icon: 'r_horn', rarity: 'epic', tag: 'commerce', endlessOnly: true, text: '황금기 소비 건물 하나마다 명성 +1 (최대 +4).', fx: { perTier3: { res: 'prestige', amount: 1, max: 4 } } },
    r_bulwark:   { name: '불굴의 성벽', icon: 'r_bulwark', rarity: 'rare', tag: 'military', endlessOnly: true, text: '방어 +4, 산적 피해 -3, 한파 유지비 -1.', fx: { defense: 4, banditReduce: 3, frostReduce: 1 } }
  };

  /* 왕국 계절 사건 */
  C.EVENT = [
    /* 봄 */
    { id: 'ev_caravan', season: -1, art: 'e_caravan', name: '상단의 마차 행렬',
      text: '먼 남쪽에서 온 상단이 왕국 앞에 마차를 세웠습니다. 값비싼 물건을 가득 싣고 있습니다.',
      choices: [
        { label: '교역 협약', desc: '금화 -10 → 목재 +10, 철재 +6', cost: { gold: 10 }, fx: { res: { wood: 10, iron: 6 } }, flag: 'caravan_deal' },
        { label: '통행세 징수', desc: '금화 +14, 명성 -3', fx: { res: { gold: 14 }, prestige: -3 } },
        { label: '호의를 베풀다', desc: '금화 -5 → 명성 +7', cost: { gold: 5 }, fx: { prestige: 7 } }
      ] },
    { id: 'ev_ruins', season: 0, art: 'e_ruins', name: '폐허의 봉인',
      text: '폐허 아래에서 오래된 석실이 드러났습니다. 봉인된 문틈으로 차가운 바람이 새어 나옵니다.',
      choices: [
        { label: '발굴대 파견', desc: '금화 -14, 철재 +4 → 유물 1개', cost: { gold: 14 }, fx: { res: { iron: 4 }, relic: 'random' } },
        { label: '석재 회수', desc: '철재 +9, 목재 +4', fx: { res: { iron: 9, wood: 4 } } },
        { label: '봉인 유지', desc: '명성 +6', fx: { prestige: 6 } }
      ] },
    { id: 'ev_migrants', season: 0, art: 'e_migrants', name: '이주민 행렬',
      text: '흉년을 피해 온 이주민들이 성문 앞에 모였습니다. 아이들의 손에는 보따리 하나씩뿐입니다.',
      choices: [
        { label: '성문을 열다', desc: '식량 -6 → 마을 카드 1장, 명성 +7', cost: { grain: 6 }, fx: { card: ['c_village'], prestige: 7 } },
        { label: '정착금 지급', desc: '금화 -12 → 명성 +10', cost: { gold: 12 }, fx: { prestige: 10 } },
        { label: '국경 폐쇄', desc: '금화 +8, 명성 -3', fx: { res: { gold: 8 }, prestige: -3 } }
      ] },
    { id: 'ev_seeds', season: 0, art: 'e_seeds', name: '씨앗 장수',
      text: '봄비를 맞고 온 씨앗 장수가 새 품종을 권합니다. 흉작을 견디는 품종이라고 합니다.',
      choices: [
        { label: '씨앗 구입', desc: '금화 -8 → 식량 +10, 농장 카드 1장', cost: { gold: 8 }, fx: { res: { grain: 10 }, card: ['c_farm'] } },
        { label: '품평회 개최', desc: '금화 -5 → 명성 +6', cost: { gold: 5 }, fx: { prestige: 6 } },
        { label: '그냥 보내다', desc: '식량 +4', fx: { res: { grain: 4 } } }
      ] },
    /* 여름 */
    { id: 'ev_bandit', season: 1, art: 'e_bandit', name: '산적 두목의 요구',
      text: '산적 두목이 다섯 명을 데리고 길목에 섰습니다. 통행세를 내지 않으면 마차를 태우겠다고 합니다.',
      choices: [
        { label: '통행세 지불', desc: '금화 -14 → 이번 계절 산적 위기 -2', cost: { gold: 14 }, fx: { crisisRelief: 2 }, flag: 'bandit_paid' },
        { label: '토벌대 파견', desc: '금화 -8, 철재 -3 → 명성 +10, 방어 +1', cost: { gold: 8, iron: 3 }, fx: { prestige: 10, defense: 1 }, flag: 'bandit_fought' },
        { label: '성벽 수비대 증원', desc: '철재 -5 → 이번 계절 위기 -1, 방어 +2', whenCrisis: 'bandit', cost: { iron: 5 }, fx: { crisisRelief: 1, defense: 2 } },
        { label: '길을 돌린다', desc: '금화 +2, 명성 -3', fx: { res: { gold: 2 }, prestige: -3 } }
      ] },
    { id: 'ev_merc', season: 1, art: 'e_mercenary', name: '용병단의 계약',
      text: '창을 든 용병들이 계약을 제안합니다. 겨울이 오기 전에 성벽을 지켜 주겠다고 합니다.',
      choices: [
        { label: '일 년 계약', desc: '금화 -22 → 방어 +3', cost: { gold: 22 }, fx: { defense: 3 } },
        { label: '한 계절만', desc: '금화 -9 → 이번 계절 위기 -2', cost: { gold: 9 }, fx: { crisisRelief: 2 } },
        { label: '정중히 거절', desc: '명성 +3', fx: { prestige: 3 } }
      ] },
    { id: 'ev_festival', season: 1, art: 'e_festival', name: '하지 축제',
      text: '마을 사람들이 축제를 열자고 합니다. 곳간을 열면 밤새 노래가 그치지 않을 것입니다.',
      choices: [
        { label: '성대한 잔치', desc: '금화 -12, 식량 -4 → 명성 +15', cost: { gold: 12, grain: 4 }, fx: { prestige: 15 } },
        { label: '검소한 모임', desc: '금화 +4, 명성 +5', fx: { res: { gold: 4 }, prestige: 5 } }
      ] },
    { id: 'ev_well', season: 1, art: 'e_well', name: '우물 파기',
      text: '해가 내리쬐는 들판에서 우물을 파자는 청이 올라왔습니다. 물길만 있으면 여름을 견딥니다.',
      choices: [
        { label: '우물 공사', desc: '금화 -10, 목재 -4 → 식량 +10, 위기 -1', cost: { gold: 10, wood: 4 }, fx: { res: { grain: 10 }, crisisRelief: 1 } },
        { label: '강물 끌어오기', desc: '목재 -6 → 식량 +6', cost: { wood: 6 }, fx: { res: { grain: 6 } } },
        { label: '비를 기다린다', desc: '명성 +2', fx: { prestige: 2 } }
      ] },
    /* 가을 */
    { id: 'ev_scribe', season: 2, art: 'e_scribe', name: '고서 상인',
      text: '낡은 책 냄새를 풍기는 상인이 마차를 세웠습니다. 왕국의 옛 기록이 실려 있다고 합니다.',
      choices: [
        { label: '고서 구입', desc: '금화 -16 → 별빛 예언 · 유물 감정 카드', cost: { gold: 16 }, fx: { card: ['d_vision', 'd_reliquary'] } },
        { label: '필사 의뢰', desc: '금화 -6 → 재무 감사 카드', cost: { gold: 6 }, fx: { card: ['d_audit'] } },
        { label: '돌려보낸다', desc: '금화 +2, 명성 +1', fx: { res: { gold: 2 }, prestige: 1 } }
      ] },
    { id: 'ev_harvest', season: 2, art: 'e_harvest', name: '추수 축제',
      text: '첫 수확이 곳간에 쌓였습니다. 마을마다 풍년을 자축할 준비가 한창입니다.',
      choices: [
        { label: '큰 잔치', desc: '금화 -10 → 명성 +12, 식량 +6', cost: { gold: 10 }, fx: { prestige: 12, res: { grain: 6 } } },
        { label: '곳간 정리', desc: '금화 +10, 식량 +3', fx: { res: { gold: 10, grain: 3 } } }
      ] },
    { id: 'ev_plague', season: 2, art: 'e_plague', name: '역병 의사',
      text: '가을 안개와 함께 열병이 돌기 시작했습니다. 약초를 아는 의사가 왕국을 찾아왔습니다.',
      choices: [
        { label: '의사 고용', desc: '금화 -15 → 이번 계절 위기 -2, 명성 +4', cost: { gold: 15 }, fx: { crisisRelief: 2, prestige: 4 } },
        { label: '격리령', desc: '금화 +5, 명성 -2', fx: { res: { gold: 5 }, prestige: -2 } },
        { label: '예배당 기도', desc: '명성 +5', fx: { prestige: 5 } },
        { label: '약초를 태우다', desc: '목재 -5 → 이번 계절 위기 -1, 명성 +3', whenCrisis: 'plague', cost: { wood: 5 }, fx: { crisisRelief: 1, prestige: 3 } }
      ] },
    { id: 'ev_pilgrim', season: 2, art: 'e_pilgrim', name: '순례자의 무리',
      text: '지팡이를 짚은 순례자들이 성지로 가는 길에 왕국에 머물렀습니다. 하룻밤 쉴 곳을 청합니다.',
      choices: [
        { label: '성전 후원', desc: '금화 -12 → 명성 +11', cost: { gold: 12 }, fx: { prestige: 11 } },
        { label: '여관 개방', desc: '식량 -6 → 금화 +11', cost: { grain: 6 }, fx: { res: { gold: 11 } } },
        { label: '길을 안내', desc: '명성 +3', fx: { prestige: 3 } }
      ] },
    /* 겨울 */
    { id: 'ev_famine', season: 3, art: 'e_famine', name: '굶주린 마을',
      text: '외곽 마을에서 식량이 떨어졌습니다. 사람들이 성문 앞에서 하루를 기다리고 있습니다.',
      choices: [
        { label: '곳간을 열다', desc: '식량 -10 → 명성 +12', cost: { grain: 10 }, fx: { prestige: 12 } },
        { label: '세금 감면', desc: '금화 -9 → 명성 +7', cost: { gold: 9 }, fx: { prestige: 7 } },
        { label: '외면하다', desc: '금화 +9, 명성 -4', fx: { res: { gold: 9 }, prestige: -4 }, flag: 'hungry_refused' },
        { label: '땔감 나눔', desc: '목재 -6 → 명성 +7, 이번 계절 위기 -2', whenCrisis: 'frost', cost: { wood: 6 }, fx: { prestige: 7, crisisRelief: 2 } }
      ] },
    { id: 'ev_wolves', season: 3, art: 'e_wolf', name: '설원의 늑대',
      text: '눈보라가 그친 자리에 늑대 무리가 나타났습니다. 가축과 식량 창고가 위험합니다.',
      choices: [
        { label: '사냥대 편성', desc: '금화 -6 → 식량 +8, 철재 +4, 명성 +4', cost: { gold: 6 }, fx: { res: { grain: 8, iron: 4 }, prestige: 4 } },
        { label: '울타리 보강', desc: '목재 -7 → 방어 +2', cost: { wood: 7 }, fx: { defense: 2 } },
        { label: '모른 척한다', desc: '식량 -5', fx: { res: { grain: -5 } } }
      ] },
    { id: 'ev_frost', season: 3, art: 'e_frost', name: '땔감 비축',
      text: '한파가 곧 닥친다고 합니다. 땔감을 사 둘지, 숲에 직접 들어갈지 정해야 합니다.',
      choices: [
        { label: '땔감 구입', desc: '금화 -10 → 이번 계절 위기 -2', cost: { gold: 10 }, fx: { crisisRelief: 2 } },
        { label: '직접 벌목', desc: '식량 -4 → 목재 +9', cost: { grain: 4 }, fx: { res: { wood: 9 } } },
        { label: '버티기', desc: '식량 +3, 명성 -1', fx: { res: { grain: 3 }, prestige: -1 } }
      ] },
    /* 계절 공통 */
    { id: 'ev_oldking', season: -1, art: 'e_oldking', name: '옛 왕의 유언',
      text: '늙은 병사가 옛 왕의 유언이 적힌 돌판을 가져왔습니다. 무엇을 새겨야 할지 묻습니다.',
      choices: [
        { label: '수비를 새기다', desc: '방어 +2', fx: { defense: 2 } },
        { label: '번영을 새기다', desc: '금화 +10, 명성 +2', fx: { res: { gold: 10 }, prestige: 2 } },
        { label: '신앙을 새기다', desc: '명성 +7', fx: { prestige: 7 } }
      ] },
    { id: 'ev_auction', season: -1, art: 'e_auction', name: '유물 경매',
      text: '떠돌이 경매인이 왕관 조각을 내놓았습니다. 값은 만만치 않지만 진품임이 분명합니다.',
      choices: [
        { label: '유물 낙찰', desc: '금화 -20 → 유물 1개, 명성 +4', cost: { gold: 20 }, fx: { relic: 'random', prestige: 4 } },
        { label: '값을 깎다', desc: '금화 +6', fx: { res: { gold: 6 } } },
        { label: '거래를 접다', desc: '명성 +2', fx: { prestige: 2 } }
      ] },
    /* v3.0 — 고유 건물·신앙과 맞물리는 사건 3종 */
    { id: 'ev_sanctum', season: -1, art: 'e_sanctum', name: '폐허의 성소',
      text: '무너진 언덕 예배당에서 빛나는 성상이 모습을 드러냈습니다. 순례자들이 소문을 듣고 모여듭니다.',
      choices: [
        { label: '성소를 봉헌하다', desc: '금화 -9 → 명성 +11', cost: { gold: 9 }, fx: { prestige: 11 } },
        { label: '성상을 감정하다', desc: '금화 -13 → 유물 1개', cost: { gold: 13 }, fx: { relic: 'random' } },
        { label: '조용히 묻어 두다', desc: '명성 +3', fx: { prestige: 3 } }
      ] },
    { id: 'ev_forge_fire', season: 1, art: 'e_forge_fire', name: '제련소의 불',
      text: '제련소 용광로가 터져 불길이 번졌습니다. 검댕이 하늘로 치솟고 장인들이 물을 나릅니다.',
      choices: [
        { label: '불길을 진압하다', desc: '목재 -6, 철재 -3 → 명성 +6, 방어 +1', cost: { wood: 6, iron: 3 }, fx: { prestige: 6, defense: 1 } },
        { label: '재건에 투자하다', desc: '금화 -10 → 철재 +8, 제련소 카드 1장', cost: { gold: 10 }, fx: { res: { iron: 8 }, card: ['c_smelter'] } },
        { label: '불탄 채로 둔다', desc: '금화 +6, 명성 -4', fx: { res: { gold: 6 }, prestige: -4 } }
      ] },
    { id: 'ev_smuggler', season: 2, art: 'e_smuggler', name: '항구의 밀수선',
      text: '밤중에 닻을 내린 밀수선이 다가와 은밀한 거래를 제안합니다. 등불 아래로 금화 주머니가 반짝입니다.',
      choices: [
        { label: '거래를 받다', desc: '금화 +17, 명성 -3', fx: { res: { gold: 17 }, prestige: -3 } },
        { label: '세관에 고발하다', desc: '명성 +7, 방어 +1', fx: { prestige: 7, defense: 1 } },
        { label: '화물을 압수하다', desc: '금화 +9, 철재 +4, 명성 -1', fx: { res: { gold: 9, iron: 4 }, prestige: -1 } }
      ] }
  ];

  /* 계열 시너지 (v1.8) */
  /* 앞선 사건의 선택·계절 위기에 따라 이어지는 사건 (v2.4) */
  C.EVENT = C.EVENT.concat([
    { id: 'ev_bandit_again', season: -1, art: 'e_bandit_again', name: '협약을 어긴 두목', chain: true, requires: ['bandit_paid'], requiresText: '산적에게 통행세를 지불',
      text: '통행세를 받아 간 산적 두목이 약속을 어겼습니다. 부하들이 밤사이 마차를 털어 금화를 가져갔습니다.',
      choices: [
        { label: '추격대 파견', desc: '금화 -8, 철재 -2 → 명성 +9, 위기 -2', cost: { gold: 8, iron: 2 }, fx: { prestige: 9, crisisRelief: 2 }, flag: 'bandit_fought' },
        { label: '두 배로 지불', desc: '금화 -18 → 이번 계절 위기 -3', cost: { gold: 18 }, fx: { crisisRelief: 3 } },
        { label: '길을 버린다', desc: '금화 -4, 명성 -4', cost: { gold: 4 }, fx: { res: { gold: -4 }, prestige: -4 } }
      ] },
    { id: 'ev_bandit_bounty', season: -1, art: 'e_bandit_bounty', name: '비어 버린 소굴', chain: true, requires: ['bandit_fought'], requiresText: '산적 토벌대 파견',
      text: '토벌대가 산적 소굴을 비웠습니다. 굴 안에는 빼앗긴 짐과 오래된 보물이 쌓여 있습니다.',
      choices: [
        { label: '노획물 회수', desc: '금화 +16, 철재 +4, 명성 +4', fx: { res: { gold: 16, iron: 4 }, prestige: 4 } },
        { label: '마을에 돌려주다', desc: '명성 +13, 마을 카드 1장', fx: { prestige: 13, card: ['c_village'] } },
        { label: '보물 상자 개봉', desc: '금화 -6 → 유물 1개', cost: { gold: 6 }, fx: { relic: 'random' } }
      ] },
    { id: 'ev_caravan_second', season: -1, art: 'e_caravan_second', name: '다시 온 상단', chain: true, requires: ['caravan_deal'], requiresText: '상단과 교역 협약',
      text: '지난 계절 교역 협약을 맺은 상단이 더 큰 마차를 끌고 돌아왔습니다. 상설 거래를 제안합니다.',
      choices: [
        { label: '상설 교역소 개설', desc: '금화 -12 → 매 턴 금화 +2 (이번 판 내내)', cost: { gold: 12 }, fx: { goldPerTurn: 2 } },
        { label: '물품 독점 계약', desc: '금화 -20 → 유물 1개, 명성 +3', cost: { gold: 20 }, fx: { relic: 'random', prestige: 3 } },
        { label: '한 번만 거래', desc: '금화 +10, 목재 +5', fx: { res: { gold: 10, wood: 5 } } }
      ] },
    { id: 'ev_hungry_return', season: -1, art: 'e_hungry_return', name: '다시 찾아온 사람들', chain: true, requires: ['hungry_refused'], requiresText: '굶주린 마을을 외면',
      text: '지난번 문을 닫았던 굶주린 이들이 다시 찾아왔습니다. 이번에는 아이들이 앞장서 서 있습니다.',
      choices: [
        { label: '곳간을 열다', desc: '식량 -8 → 명성 +14', cost: { grain: 8 }, fx: { prestige: 14 } },
        { label: '일자리를 주다', desc: '금화 -10 → 명성 +8, 목재 +4', cost: { gold: 10 }, fx: { prestige: 8, res: { wood: 4 } } },
        { label: '문을 닫다', desc: '금화 +6, 명성 -6', fx: { res: { gold: 6 }, prestige: -6 } }
      ] },
    { id: 'ev_drought_wanderers', season: 0, art: 'e_drought_wanderers', name: '마른 우물가의 사람들', needsCrisis: 'drought',
      text: '가뭄이 길어지자 이웃 영지의 사람들이 물을 찾아 왕국으로 몰려왔습니다. 우물은 이미 바닥을 드러냈습니다.',
      choices: [
        { label: '물을 나눠 주다', desc: '식량 -4 → 명성 +9, 이번 계절 위기 -2', cost: { grain: 4 }, fx: { prestige: 9, crisisRelief: 2 } },
        { label: '우물을 더 깊이', desc: '금화 -12, 목재 -4 → 식량 +8, 위기 -2', cost: { gold: 12, wood: 4 }, fx: { res: { grain: 8 }, crisisRelief: 2 } },
        { label: '돌려보내다', desc: '금화 +5, 명성 -4', fx: { res: { gold: 5 }, prestige: -4 } }
      ] },
    { id: 'ev_wolf_pack', season: 3, art: 'e_wolf_pack', name: '성벽 아래의 늑대', needsCrisis: 'frost',
      text: '한파가 이어지자 늑대 무리가 마을 외곽까지 내려왔습니다. 곳간과 가축이 위험합니다.',
      choices: [
        { label: '화톳불을 피우다', desc: '목재 -6 → 이번 계절 위기 -2, 방어 +1', cost: { wood: 6 }, fx: { crisisRelief: 2, defense: 1 } },
        { label: '사냥꾼을 보내다', desc: '금화 -5 → 식량 +9, 명성 +4', cost: { gold: 5 }, fx: { res: { grain: 9 }, prestige: 4 } },
        { label: '내버려 둔다', desc: '식량 -4, 명성 -1', fx: { res: { grain: -4 }, prestige: -1 } }
      ] }
  ]);

  /* 끝없는 개척 전용 사건 (v3.1) — 21턴 이후 무한 개척에서만 등장한다.
     후반의 불어난 왕국에도 선택의 무게가 남도록 비용과 보상의 폭을 크게 잡았다. */
  C.EVENT = C.EVENT.concat([
    { id: 'ev_endless_envoy', season: -1, art: 'e_endless_envoy', name: '대제국의 사절', endlessMin: 21,
      text: '동쪽 대제국에서 온 사절이 두루마리를 펼칩니다. 조공의 액수가 적혀 있고, 뒤편에는 기병의 깃발이 줄지어 서 있습니다.',
      choices: [
        { label: '조공을 바치다', desc: '금화 -30 → 명성 +17, 방어 +2', cost: { gold: 30 }, fx: { prestige: 17, defense: 2 } },
        { label: '협상으로 깎다', desc: '목재 -12, 철재 -8 → 명성 +7, 이번 계절 위기 -2', cost: { wood: 12, iron: 8 }, fx: { prestige: 7, crisisRelief: 2 } },
        { label: '사절을 돌려보내다', desc: '금화 +12, 명성 -7, 이번 계절 위기 +1', fx: { res: { gold: 12 }, prestige: -7, crisisRelief: -1 } }
      ] },
    { id: 'ev_endless_mercenary', season: -1, art: 'e_endless_mercenary', name: '북방의 용병단', endlessMin: 31,
      text: '북방의 용병단이 성문 앞에 진을 쳤습니다. 겨울을 날 곳과 금화를 주면 성벽을 지켜 주겠다고 합니다.',
      choices: [
        { label: '용병단을 고용하다', desc: '금화 -26 → 방어 +6', cost: { gold: 26 }, fx: { defense: 6 } },
        { label: '정찰대만 들이다', desc: '목재 -8 → 방어 +2, 명성 +6', cost: { wood: 8 }, fx: { defense: 2, prestige: 6 } },
        { label: '성문을 닫다', desc: '금화 +10, 명성 -5, 이번 계절 위기 +1', fx: { res: { gold: 10 }, prestige: -5, crisisRelief: -1 } }
      ] },
    { id: 'ev_endless_golden', season: -1, art: 'e_endless_golden', name: '황금기의 정점', endlessMin: 41,
      text: '왕국의 시장이 넘치고 곳간이 터질 듯합니다. 광장에서 대축제를 열어 이 시대를 새기자는 청이 올라옵니다.',
      choices: [
        { label: '대축제를 열다', desc: '금화 -30 → 명성 +22', cost: { gold: 30 }, fx: { prestige: 22 } },
        { label: '재투자하다', desc: '금화 -18 → 유물 1개, 명성 +4', cost: { gold: 18 }, fx: { relic: 'random', prestige: 4 } },
        { label: '조용히 쌓아 두다', desc: '금화 +14, 명성 -2', fx: { res: { gold: 14 }, prestige: -2 } }
      ] },
    { id: 'ev_endless_wall', season: -1, art: 'e_endless_wall', name: '무너지는 옛 성벽', endlessMin: 61,
      text: '왕국을 두르던 옛 성벽이 무너져 내렸습니다. 폐허로 남은 돌을 다시 쌓을지, 땅으로 돌릴지 결정해야 합니다.',
      choices: [
        { label: '성벽을 다시 쌓다', desc: '철재 -14, 금화 -10 → 방어 +4, 명성 +6, 위기 -1', cost: { iron: 14, gold: 10 }, fx: { defense: 4, prestige: 6, crisisRelief: 1 } },
        { label: '폐허를 개간하다', desc: '금화 -16 → 폐허 3곳 개간, 명성 +5', cost: { gold: 16 }, fx: { reclaim: 3, prestige: 5 } },
        { label: '돌을 팔아 넘기다', desc: '철재 +8, 금화 +12, 명성 -6', fx: { res: { iron: 8, gold: 12 }, prestige: -6 } }
      ] },
    { id: 'ev_endless_coronation', season: -1, art: 'e_endless_coronation', name: '대관식의 초대', endlessMin: 81,
      text: '대제국의 새 황제가 대관식을 엽니다. 사절이 왕관을 들고 와, 참석하면 왕국의 이름이 오를 것이라 말합니다.',
      choices: [
        { label: '직접 참석하다', desc: '금화 -35 → 명성 +26, 방어 +1', cost: { gold: 35 }, fx: { prestige: 26, defense: 1 } },
        { label: '사절만 보내다', desc: '금화 -12 → 명성 +9', cost: { gold: 12 }, fx: { prestige: 9 } },
        { label: '초대를 거절하다', desc: '금화 +10, 명성 -8, 이번 계절 위기 +1', fx: { res: { gold: 10 }, prestige: -8, crisisRelief: -1 } }
      ] }
  ]);

  C.SYNERGY = [
    { id: 'commerce', name: '상업', icon: 'i_gold', at: [3, 6], text: '상업 3곳: 금화 +2/턴 · 6곳: 금화 +5/턴' },
    { id: 'agri', name: '농업', icon: 'i_grain', at: [3, 6], text: '농업 3곳: 식량 +2/턴 · 6곳: 식량 +4/턴' },
    { id: 'faith', name: '신앙', icon: 'i_prestige', at: [3, 6], text: '신앙 3곳: 명성 +1/턴 · 6곳: 명성 +3/턴' },
    { id: 'military', name: '군사', icon: 'r_shield', at: [3, 6], text: '군사 3곳: 방어 +2 · 6곳: 방어 +4' },
    { id: 'arcane', name: '마도', icon: 'r_grimoire', at: [3, 6], text: '마도 3곳: 보상 선택지 +1 · 6곳: 손패 +1' }
  ];

  /* 지도자 */
  C.LEADER = {
    pioneer: {
      name: '개척왕 아르덴', short: '개척왕', portrait: 'l_pioneer', relic: 'r_banner',
      start: { gold: 30, wood: 8, iron: 4, grain: 6 },
      perks: { farmCost: 1, buildCost: { windmill: { gold: -1 } } },
      shortDesc: '농장 -1금화 · 유물 «개척의 깃발»',
      desc: '새 땅을 밟는 젊은 왕. 농장 값이 1 싸고 목재를 넉넉히 들고 시작합니다.',
      deck: ['c_farm', 'd_reclaim']
    },
    merchant: {
      name: '상인길드장 미라', short: '길드장', portrait: 'l_merchant', relic: 'r_seal',
      start: { gold: 46, wood: 10, iron: 4, grain: 6 },
      perks: { buildMult: { market: 1.7, village: 1.7 }, gold: 6, buildCost: { market: { gold: -2 }, village: { gold: -1 }, trade: { wood: -1 } } },
      shortDesc: '마을·시장 1.7배 · 금화 +6/턴',
      desc: '금화 46과 매 턴 금화 +6. 마을·시장 산출이 70% 늘어납니다. 교역로가 처음부터 열려 있습니다.',
      deck: ['c_market', 'd_route']
    },
    smith: {
      name: '대장장이 그로운', short: '대장장이', portrait: 'l_smith', relic: 'r_anvil',
      start: { gold: 28, wood: 9, iron: 10, grain: 6 },
      perks: { producerFlatBuild: { mine: 2 }, buildMult: { forge: 1.6 }, iron: 3, buildCost: { forge: { gold: -2, iron: -1 }, mine: { gold: -1 }, watch: { iron: -1 } } },
      shortDesc: '광산 +2 · 대장간 1.6배 · 철재 +3/턴',
      desc: '철재 10과 매 턴 철재 +3. 광산 +2, 대장간 산출 60%.',
      deck: ['c_forge', 'd_artisan']
    },
    mage: {
      name: '왕실마도사 셀린', short: '마도사', portrait: 'l_mage', relic: 'r_crystal',
      shortDesc: '마탑 1.72배 · 천문대 1.4배',
      start: { gold: 34, wood: 9, iron: 7, grain: 6 },
      perks: { buildMult: { mage: 1.72, observatory: 1.4 }, buildCost: { mage: { gold: -3 }, observatory: { gold: -3 }, chapel: { gold: -1 } } },
      desc: '마탑 산출이 1.72배, 천문대 1.4배. 별의 수정으로 계절마다 자원을 보충합니다.',
      deck: ['c_mage', 'd_vision']
    },
    river: {
      name: '뱃사공 왕 로웬', short: '강의 왕', portrait: 'l_river', relic: 'r_compass',
      start: { gold: 40, wood: 15, iron: 5, grain: 8 },
      perks: {
        buildMult: { shipyard: 2.2, trade: 1.4 }, gold: 5, riverFarm: 1, producerFlatBuild: { farm: 1 },
        buildCost: { shipyard: { gold: -4 }, aqueduct: { gold: -2 }, market: { wood: -1 } }
      },
      shortDesc: '조선소 2.2배 · 농장 +1 · 금화 +5/턴',
      desc: '조선소 산출 2.2배, 농장 +1, 매 턴 금화 +5. 금화 40과 목재 15를 들고 시작합니다.',
      deck: ['c_shipyard', 'd_harbor']
    },
    warden: {
      name: '성벽의 수호자 브라운', short: '수호자', portrait: 'l_warden', relic: 'r_hammer',
      start: { gold: 32, wood: 10, iron: 14, grain: 6 },
      perks: {
        defense: 3, iron: 2, gold: 2, producerFlatBuild: { quarry: 1 }, buildMult: { keep: 1.8, watch: 1.8 }, defensePrestige: 3,
        buildCost: { keep: { gold: -4 }, watch: { iron: -2 }, forge: { gold: -1 } }
      },
      shortDesc: '성채·망루 1.8배 · 방어 3마다 명성 +1',
      desc: '시작 방어 +3, 성채·망루 산출 1.8배, 채석장 +1. 방어 3마다 명성 +1. 금화 +2·철재 +2/턴.',
      deck: ['c_watch', 'd_militia']
    },
    saint: {
      name: '수확의 성녀 리아', short: '성녀', portrait: 'l_saint', relic: 'r_sickle',
      start: { gold: 30, wood: 8, iron: 4, grain: 14 },
      perks: {
        grain: 2, producerMult: { farm: 1.5, windmill: 1.4 }, buildMult: { chapel: 1.5, granary: 1.5 },
        buildCost: { farm: { gold: -1 }, chapel: { gold: -2 }, granary: { gold: -1 } }
      },
      shortDesc: '농장 1.5배 · 식량 +2/턴',
      desc: '농장 산출 1.5배·풍차 1.4배, 매 턴 식량 +2. 예배당·곳간 1.5배.',
      deck: ['c_farm', 'd_harvest']
    },
    alchemist: {
      name: '고대의 연금술사 에드란', short: '연금술사', portrait: 'l_alchemist', relic: 'r_grimoire',
      start: { gold: 36, wood: 8, iron: 14, grain: 6 },
      perks: {
        iron: 3, gold: 4, producerFlatBuild: { mine: 2 }, buildMult: { smelter: 2.5, mage: 1.45, forge: 1.35 },
        buildCost: { smelter: { gold: -3 }, mage: { gold: -2 }, quarry: { gold: -1 }, forge: { gold: -1 } }
      },
      shortDesc: '제련소 2.5배 · 광산 +2 · 철재 +3/턴',
      desc: '제련소 산출 2.5배, 대장간 1.35배, 광산 +2, 철재 +3/턴. 철재 14와 마도서를 들고 시작합니다.',
      deck: ['c_smelter', 'd_prospect']
    },
    bishop: {
      name: '대주교 아셀', short: '대주교', portrait: 'l_bishop', relic: 'r_censer',
      start: { gold: 32, wood: 9, iron: 6, grain: 10 },
      perks: {
        grain: 2, buildMult: { chapel: 1.15, cathedral: 1.1, granary: 1.2 },
        buildCost: { chapel: { gold: -2 }, cathedral: { gold: -2 }, library: { gold: -2 } }
      },
      shortDesc: '예배당 1.15배 · 대성당 1.1배 · 식량 +2/턴',
      desc: '예배당 산출 1.15배·대성당 1.1배, 매 턴 식량 +2. 유물 «향로»로 신앙 건물이 명성이 됩니다.',
      deck: ['c_chapel', 'd_pilgrimage']
    }
  };
  C.LEADER_IDS = Object.keys(C.LEADER);

  /* 계절 */
  C.SEASON = [
    { id: 0, name: '봄', icon: 's_spring', tint: '#8fc06a',
      crisis: { id: 'drought', name: '가뭄', text: '농장과 풍차의 식량 산출이 1 줄어듭니다.', counter: '강가 농장은 가뭄을 견딥니다' } },
    { id: 1, name: '여름', icon: 's_summer', tint: '#e8b84b',
      crisis: { id: 'bandit', name: '산적', text: '매 턴 금화 3을 잃습니다. 방어 1마다 2씩 줄어듭니다.', counter: '성채·망루로 방어를 올리세요' } },
    { id: 2, name: '가을', icon: 's_autumn', tint: '#d98b45',
      crisis: { id: 'plague', name: '역병', text: '모든 소비 건물의 산출이 25% 줄어듭니다. 예배당 하나마다 10%p 회복합니다.', counter: '예배당을 세워 역병을 누르세요' } },
    { id: 3, name: '겨울', icon: 's_winter', tint: '#8fb7d9',
      crisis: { id: 'frost', name: '한파', text: '식량 유지비가 2 늘어납니다. 곳간 하나마다 1씩 줄어듭니다.', counter: '곳간과 농장으로 식량을 비축하세요' } }
  ];

  /* 계절 목표 */
  C.GOAL_POOL = [
    { kind: 'prestigeGain', text: '이번 계절 명성 +%n', base: 7, step: 5 },
    { kind: 'buildings', text: '건물 %n채 세우기', base: 4, step: 3 },
    { kind: 'tier2', text: '번영 이상 %n곳', base: 1, step: 1 },
    { kind: 'seasonBuilds', text: '이번 계절 건물 %n채', base: 2, step: 1 },
    { kind: 'links', text: '공급망 %n개 잇기', base: 3, step: 2 }
  ];

  /* 끝없는 개척 전용 목표 (21턴 이후). 판이 무르익으면 보드가 거의 차므로,
     '쌓아 둔 것'과 '지금의 수입'을 재는 동적 목표(dyn)를 쓴다. 왕국이 클수록 요구도 커진다. */
  C.ENDLESS_GOAL_POOL = [
    { kind: 'prestigeGain', text: '이번 계절 명성 +%n', dyn: 'prestige', base: 28 },
    { kind: 'gold', text: '대제국 조공 금화 %n', dyn: 'gold', base: 60 },
    { kind: 'tier3', text: '황금기 %n곳', base: 5, step20: 2 },
    { kind: 'tier2', text: '번영 이상 %n곳', dyn: 'tier2', base: 6 },
    { kind: 'links', text: '공급망 %n개 잇기', dyn: 'links', base: 8 },
    { kind: 'defense', text: '방어 %n', base: 5, step20: 2.5 }
  ];
  /* 동적 목표 배율 — 목표를 굴릴 때의 수입/보드에서 계산한다 */
  C.ENDLESS_DYN = {
    prestige: 4.5, gold: 14, tier2: 1, links: 1,
    cap: { tier2: 14, links: 14 }
  };

  /* 승천(난이도) */
  C.ASC = [
    { no: 0, name: '평화로운 개척', desc: '기본 규칙으로 왕국을 세웁니다.', goal: 0, crisis: 0, start: 0, junk: 0 },
    { no: 1, name: '흉년', desc: '시작 금화 -5, 목표 명성 +15.', goal: 15, crisis: 0, start: 5, junk: 0 },
    { no: 2, name: '마른 땅', desc: '목표 +30, 계절 위기 강도 +1.', goal: 30, crisis: 1, start: 5, junk: 0 },
    { no: 3, name: '가난한 왕국', desc: '시작 자원 -20%, 목표 +45, 위기 +1.', goal: 45, crisis: 1, start: 10, junk: 0 },
    { no: 4, name: '부패한 장부', desc: '목표 +95, 위기 +1, 덱에 쓸모없는 장부 1장, 시작 자원 -8%.', goal: 95, crisis: 1, start: 8, junk: 1 },
    { no: 5, name: '몰락의 왕관', desc: '목표 +125, 위기 +2, 시작 자원 -14%, 장부 2장.', goal: 125, crisis: 2, start: 14, junk: 2 },
    { no: 6, name: '가중 세금', desc: '목표 +160, 위기 +3, 장부 2장, 식량 유지비 +1.', goal: 160, crisis: 3, start: 14, junk: 2, upkeep: 1 },
    { no: 7, name: '긴 겨울', desc: '목표 +170, 위기 +3, 장부 2장, 식량 유지비 +2.', goal: 170, crisis: 3, start: 16, junk: 2, upkeep: 2 },
    { no: 8, name: '최후의 왕국', desc: '목표 +190, 위기 +3, 장부 3장, 식량 유지비 +2, 시작 자원 -27%.', goal: 190, crisis: 3, start: 22, junk: 3, upkeep: 2 }
  ];

  /* 업적 */
  C.ACH = [
    { id: 'a_first', name: '첫 왕관', text: '처음으로 캠페인을 완주했습니다.' },
    { id: 'a_win', name: '왕좌에 오르다', text: '명성 목표를 넘겨 왕관을 얻었습니다.' },
    { id: 'a_p150', name: '빛나는 왕국', text: '한 판에서 명성 150을 넘겼습니다.' },
    { id: 'a_p250', name: '전설의 왕국', text: '한 판에서 명성 250을 넘겼습니다.' },
    { id: 'a_b12', name: '작은 마을', text: '건물 12채를 세웠습니다.' },
    { id: 'a_b20', name: '번성하는 영지', text: '건물 20채를 세웠습니다.' },
    { id: 'a_b28', name: '가득 찬 보드', text: '건물 28채를 세웠습니다.' },
    { id: 'a_t3_1', name: '황금기', text: '황금기 공급망을 처음 만들었습니다.' },
    { id: 'a_t3_3', name: '세 갈래 황금', text: '한 판에서 황금기 3곳을 만들었습니다.' },
    { id: 'a_t3_5', name: '황금의 나라', text: '한 판에서 황금기 5곳을 만들었습니다.' },
    { id: 'a_r5', name: '수집가', text: '유물 5개를 모았습니다.' },
    { id: 'a_r10', name: '보물 사냥꾼', text: '유물 10개를 모았습니다.' },
    { id: 'a_r20', name: '왕실 보관소', text: '유물 20개를 모았습니다.' },
    { id: 'a_leaders', name: '네 명의 통치자', text: '지도자 네 명으로 각각 승리했습니다.' },
    { id: 'a_asc1', name: '흉년을 넘어', text: '승천 1에서 왕관을 얻었습니다.' },
    { id: 'a_asc3', name: '마른 땅의 왕', text: '승천 3에서 왕관을 얻었습니다.' },
    { id: 'a_asc5', name: '몰락의 왕관', text: '승천 5에서 왕관을 얻었습니다.' },
    { id: 'a_daily', name: '오늘의 왕국', text: '오늘의 왕국을 완주했습니다.' },
    { id: 'a_nofamine', name: '풍요로운 겨울', text: '한 번도 궁핍에 빠지지 않고 완주했습니다.' },
    { id: 'a_routes', name: '길을 내다', text: '교역로를 3곳에 냈습니다.' },
    { id: 'a_reclaim', name: '폐허를 밟고', text: '폐허 3곳을 개간했습니다.' },
    { id: 'a_cards100', name: '백 장의 칙령', text: '카드를 100장 사용했습니다.' },
    { id: 'a_goal4', name: '사계절 목표', text: '한 판에서 계절 목표를 모두 달성했습니다.' },
    { id: 'a_endless', name: '끝없는 개척', text: '끝없는 개척에서 30턴을 넘겼습니다.' },
    { id: 'a_ev1', name: '첫 사건', text: '돌발 사건을 처음으로 해결했습니다.' },
    { id: 'a_ev4', name: '사건의 연대기', text: '한 판에서 돌발 사건을 네 번 해결했습니다.' },
    { id: 'a_syn1', name: '깃발을 올리다', text: '계열 시너지를 처음으로 켰습니다.' },
    { id: 'a_syn5', name: '다섯 깃발', text: '다섯 계열 시너지를 모두 1단계 이상 켰습니다.' },
    { id: 'a_t3_7', name: '일곱 황금기', text: '한 판에서 황금기 7곳을 만들었습니다.' },
    { id: 'a_p300', name: '찬란한 왕국', text: '한 판에서 명성 300을 넘겼습니다.' },
    { id: 'a_asc8', name: '최후의 왕국', text: '승천 8에서 왕관을 얻었습니다.' },
    { id: 'a_grade_a', name: '번영한 왕국', text: '결산 등급 A 이상을 받았습니다.' },
    { id: 'a_grade_s', name: '전설의 왕국', text: '결산 등급 S를 받았습니다.' },
    { id: 'a_leader5', name: '다섯 통치자', text: '지도자 다섯 명으로 각각 승리했습니다.' },
    { id: 'a_retry', name: '같은 시드로', text: '같은 시드로 다시 도전했습니다.' },
    { id: 'a_r28', name: '빈틈없는 보관소', text: '유물 28종 이상을 모았습니다.' },
    { id: 'a_r34', name: '모든 유물', text: '한 판에서 유물 34종을 모았습니다.' },
    { id: 'a_asc6', name: '무거운 세금을 넘어', text: '승천 6 이상에서 왕관을 얻었습니다.' },
    { id: 'a_leader7', name: '일곱 통치자', text: '지도자 일곱 명으로 각각 승리했습니다.' },
    { id: 'a_leader9', name: '아홉 통치자', text: '지도자 아홉 명으로 각각 승리했습니다.' },
    { id: 'a_chain', name: '인과의 실타래', text: '앞선 선택이 부른 후속 사건을 해결했습니다.' },
    { id: 'a_new3', name: '새로운 영지', text: '한 판에 제련소·대성당·항구를 모두 세웠습니다.' },
    { id: 'a_rec1', name: '이름을 올리다', text: '최고 기록 1위에 올랐습니다.' },
    { id: 'a_endless20', name: '지평선 너머', text: '끝없는 개척에서 무한 20턴(40턴)에 도달했습니다.' },
    { id: 'a_endless40', name: '끝없는 왕국', text: '끝없는 개척에서 무한 40턴(60턴)에 도달했습니다.' },
    { id: 'a_endless_p400', name: '무한의 왕관', text: '끝없는 개척에서 명성 400을 넘겼습니다.' },
    { id: 'a_endless60', name: '대제국의 시대', text: '끝없는 개척에서 무한 60턴(80턴)에 도달했습니다.' },
    { id: 'a_endless80', name: '끝나지 않는 왕국', text: '끝없는 개척에서 무한 80턴(100턴)에 도달했습니다.' },
    { id: 'a_imperial', name: '제국의 유물', text: '끝없는 개척 전용 유물 세 가지를 모두 모았습니다.' },
    { id: 'a_endless_ev', name: '제국의 연대기', text: '끝없는 개척 전용 사건 다섯 가지를 모두 해결했습니다.' }
  ];

  /* 왕국 등급 */
  C.RANK = [
    { at: 0, name: '개척지' },
    { at: 20, name: '취락' },
    { at: 50, name: '마을' },
    { at: 90, name: '도시' },
    { at: 140, name: '왕국' },
    { at: 200, name: '대왕국' }
  ];

  /* 통계 기본값 */
  C.META_DEFAULT = {
    v: 1, games: 0, wins: 0, bestPrestige: 0, bestTurn: 0,
    leadersWon: {}, ascWon: {}, relicsSeen: [], ach: [],
    dailyBest: {}, cardsPlayed: 0, buildingsBuilt: 0, retries: 0,
    records: { daily: {}, general: [], endless: [] },
    endlessBest: { turn: 0, prestige: 0, leader: '', seed: '' },
    sound: true
  };
})(window.CAH);
