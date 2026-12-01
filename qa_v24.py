"""v2.4 QA — 신규 건물·8번째 지도자·연쇄 사건·최고 기록 검증."""
import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/crown-and-hex.html"
OUT = "/workspace/work/crown-and-hex/shots"
TAG = sys.argv[1] if len(sys.argv) > 1 else "v24"
W = int(sys.argv[2]) if len(sys.argv) > 2 else 390
H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
os.makedirs(OUT, exist_ok=True)

JS_TEST = r"""
() => {
  const C = CAH; const out = {};
  localStorage.clear();
  C.meta = C.loadMeta();
  // 1) 8번째 지도자
  C.clearSave();
  C.newRun({ leader: 'alchemist', asc: 0, mode: 'campaign', seedText: 'qa-v24-alc' });
  out.alchemist = { res: C.st.res, relics: C.st.relics, hand: C.st.hand.slice(), leaders: C.LEADER_IDS.length };

  // 2) 신규 건물 산출: 제련소 옆 광산, 대성당+예배당, 항구+조선소
  const st = C.st;
  const keys = Object.keys(st.board);
  const cap = keys.find(k => st.board[k].b && st.board[k].b.t === 'capital');
  const near = (k, n) => C.HEX.neighbors(C.HEX.parse(k).q, C.HEX.parse(k).r).map(x => C.HEX.key(x.q, x.r)).filter(x => st.board[x]);
  const nb = near(cap);
  const empty = keys.filter(k => !st.board[k].b && k !== cap);
  const riverKey = empty.find(k => st.board[k].t === 'river') ||
                   empty.find(k => near(k).some(x => st.board[x].t === 'river')) || empty[0];
  // 광산 + 제련소를 인접하게
  const mineK = empty.find(k => k !== riverKey && near(k).some(x => x !== k));
  st.board[mineK].b = { t: 'mine', royal: 0, route: false };
  const farmK = C.HEX.neighbors(C.HEX.parse(mineK).q, C.HEX.parse(mineK).r).map(x => C.HEX.key(x.q, x.r))
    .find(x => st.board[x] && !st.board[x].b && x !== cap);
  if (farmK) st.board[farmK].b = { t: 'farm', royal: 0, route: false };
  const smeltK = near(mineK).find(x => !st.board[x].b && x !== cap) || empty[1];
  st.board[smeltK].b = { t: 'smelter', royal: 0, route: false };
  const smelt = C.evaluate(st).consumers.find(c => c.key === smeltK);
  out.smelter = { gold: smelt.out.gold, prestige: smelt.out.prestige, tier: smelt.tier };

  // 대성당 + 예배당 2
  const cKeys = empty.filter(k => k !== mineK && k !== smeltK && !st.board[k].b).slice(0, 3);
  st.board[cKeys[0]].b = { t: 'chapel', royal: 0, route: false };
  st.board[cKeys[1]].b = { t: 'chapel', royal: 0, route: false };
  st.board[cKeys[2]].b = { t: 'cathedral', royal: 0, route: false };
  const cath = C.evaluate(st).consumers.find(c => c.key === cKeys[2]);
  out.cathedral = { prestige: cath.out.prestige, tier: cath.tier };

  // 항구 + 조선소 (강가)
  st.board[riverKey].b = { t: 'harbor', royal: 0, route: false };
  const harbor = C.evaluate(st).consumers.find(c => c.key === riverKey);
  const sKey = empty.find(k => !st.board[k].b && near(k).some(x => st.board[x].t === 'river'));
  if (sKey) st.board[sKey].b = { t: 'shipyard', royal: 0, route: false };
  const eco2 = C.evaluate(st);
  const ship = eco2.consumers.find(c => c.key === sKey);
  out.harbor = { gold: harbor.out.gold, shipGold: ship ? ship.out.gold : null, harbors: eco2.harbors };

  // 3) 연쇄 사건: bandit_paid -> ev_bandit_again
  C.clearSave();
  C.newRun({ leader: 'pioneer', asc: 0, mode: 'campaign', seedText: 'qa-v24-chain' });
  const s2 = C.st;
  s2.turn = 8; s2.crisis = Object.assign({}, C.SEASON[1].crisis); // 여름·산적
  s2.flags = { bandit_paid: true }; s2.eventsSeen = [];
  const r1 = C.rollEvent(s2);
  s2.pendingEvent = r1;
  const def1 = C.pendingEventDef(s2);
  out.chain1 = { id: r1.id, name: def1 && def1.name, chain: def1 && !!def1.chain };
  const chosen = C.applyEventChoice(0);
  out.chainFlag = { ok: chosen.ok, flag: !!s2.flags.bandit_fought, chains: s2.stats.chains };

  // 위기 연동 선택지: ev_bandit + bandit 위기 -> 4개(조건부 포함)
  const evBandit = C.EVENT.find(e => e.id === 'ev_bandit');
  out.crisisChoice = {
    active: C.eventChoices({ crisis: { id: 'bandit' } }, evBandit).length,
    inactive: C.eventChoices({ crisis: { id: 'frost' } }, evBandit).length,
    label: C.eventChoices({ crisis: { id: 'bandit' } }, evBandit).slice(-1)[0].label
  };
  // 조건 미충족 사건은 풀에서 제외
  const s3 = C.st;
  s3.turn = 8; s3.flags = {}; s3.eventsSeen = ['ev_bandit', 'ev_mercenary', 'ev_festival', 'ev_well'];
  const r2 = C.rollEvent(s3);
  out.noChainWithoutFlag = { id: r2.id, isChain: !!(C.EVENT.find(e => e.id === r2.id) || {}).chain };

  // 4) 기록: 완주 -> records/placement
  C.clearSave();
  C.newRun({ leader: 'merchant', asc: 2, mode: 'campaign', seedText: 'qa-v24-rec' });
  const s4 = C.st; s4.prestige = 200; s4.turn = 20;
  const res = C.finishRun();
  out.record = { placement: res.placement, grade: res.grade.g, general: (C.meta.records.general || []).length,
                 first: C.meta.records.general[0] };
  // 오늘의 왕국 기록
  C.clearSave();
  C.newRun({ leader: 'saint', asc: 0, mode: 'daily' });
  const s5 = C.st; s5.prestige = 90; s5.turn = 20;
  const r5 = C.finishRun();
  out.daily = { placement: r5.placement, dates: C.dailyDates(), listLen: C.recordsFor('daily').length };
  out.ach = (C.meta.ach || []).slice(-6);
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    page = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    page.goto(URL, wait_until='load')
    page.wait_for_timeout(700)
    page.evaluate("CAH.meta.tutorialDone = true; CAH.saveMeta();")
    print(json.dumps(page.evaluate(JS_TEST), ensure_ascii=False, indent=1))
    # 기록 모달 렌더
    page.evaluate("CAH.UI.showTitle ? 0 : 0")
    page.evaluate("document.body.dataset.screen='title'; document.querySelector('#scr-title').classList.remove('hidden'); document.querySelector('#scr-game').classList.add('hidden');")
    page.click('#btn-records')
    page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_rec_daily.png")
    page.click('#modalRoot .tabRow .tab:nth-child(2)')
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_rec_general.png")
    page.evaluate("document.querySelector('#modalRoot').innerHTML=''")
    # 신규 지도자 선택 화면
    page.click('#btn-new')
    page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/{TAG}_{W}_leaders8.png", full_page=False)
    ov = page.evaluate("() => { const d=document.documentElement; return {sw:d.scrollWidth, cw:d.clientWidth, sh:d.scrollHeight, ch:d.clientHeight}; }")
    print("overflow", ov)
    print("ERRORS", json.dumps(errs[:10], ensure_ascii=False))
    b.close()
