"""전수 스트레스 — 지도자·승천 전 조합 자동 플레이, 끝없는 개척, 저장/이어하기, 오늘의 왕국."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = r"""
() => {
  const C = CAH;
  const leaders = C.LEADER_IDS;
  const out = { runs: 0, errors: [], byAsc: {}, daily: null, endless: null, resume: null };
  const step = () => {
    const st = C.st;
    C.endTurn();
    const r = C.afterResolve();
    if (r.type === 'event') {
      const ev = C.pendingEventDef(st);
      const chs = C.eventChoices(st, ev);
      let i = 0;
      for (let k = 0; k < chs.length; k++) { if (C.eventCostOk(st, chs[k])) { i = k; break; } }
      C.applyEventChoice(i);
    }
    if (st.phase === 'draft' && st.draft) C.takeDraft(0);
    if (st.phase === 'season') { const r2 = C.closeSeason(); if (r2 && r2.type === 'over') return 'over'; }
    if (st.phase === 'draft' && st.draft) C.takeDraft(0);
    if (st.phase === 'season') C.closeSeason();
    return C.st.finished ? 'over' : 'ok';
  };

  try {
    for (let a = 0; a <= 8; a++) {
      for (let li = 0; li < leaders.length; li++) {
        C.clearSave();
        C.newRun({ seedText: 'stress-' + a + '-' + li, leader: leaders[li], asc: a, mode: 'campaign' });
        let g = 0;
        while (g++ < 40 && C.st.turn <= 20) { if (step() === 'over') break; }
        out.runs++;
        const k = 'a' + a; out.byAsc[k] = out.byAsc[k] || { n: 0, wins: 0 };
        out.byAsc[k].n++; if (C.st.victory) out.byAsc[k].wins++;
      }
    }
    // 오늘의 왕국
    C.clearSave();
    C.newRun({ mode: 'daily' });
    const dl = C.st.leader;
    let g2 = 0; while (g2++ < 40 && C.st.turn <= 20) { if (step() === 'over') break; }
    out.daily = { leader: dl, turn: C.st.turn, finished: C.st.finished, victory: C.st.victory, records: C.recordsFor('daily').length };

    // 끝없는 개척
    C.clearSave();
    C.newRun({ seedText: 'stress-endless', leader: 'saint', asc: 0, mode: 'campaign' });
    let g3 = 0; while (g3++ < 40 && C.st.turn <= 20) { if (step() === 'over') break; }
    C.continueEndless();
    let g4 = 0; while (g4++ < 30 && C.st.turn <= 32) { step(); }
    out.endless = { turn: C.st.turn, phase: C.st.phase, prestige: C.st.prestige, goal: C.st.goal.text };

    // 저장/이어하기 (연쇄 깃발 포함)
    C.clearSave();
    C.newRun({ seedText: 'stress-resume', leader: 'merchant', asc: 3, mode: 'campaign' });
    C.st.flags = { bandit_paid: true };
    C.st.turn = 9;
    C.save();
    const saved = C.hasSave();
    out.resume = { saved: !!saved, flags: saved ? saved.flags : null, turn: saved ? saved.turn : null };
  } catch (e) {
    out.errors.push(String(e && e.stack || e));
  }
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400)
    pg.evaluate("CAH.meta.tutorialDone=true; CAH.meta.records={daily:{},general:[]}; CAH.saveMeta();")
    d = pg.evaluate(JS)
    print(json.dumps(d, ensure_ascii=False, indent=1))
    # 실제 이어하기: 저장 후 새로고침 → 이어하기 버튼
    pg.evaluate("""() => { const C = CAH; C.clearSave(); C.newRun({seedText:'resume-ui', leader:'warden', asc:2, mode:'campaign'});
      C.st.flags = {caravan_deal: true}; C.st.turn = 11; C.save(); }""")
    pg.reload(); pg.wait_for_timeout(700)
    pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta();")
    pg.reload(); pg.wait_for_timeout(700)
    visible = pg.evaluate("() => !document.querySelector('#btn-resume').classList.contains('hidden')")
    if visible:
        pg.click('#btn-resume'); pg.wait_for_timeout(700)
    print('resume ui', visible, pg.evaluate("() => CAH.st ? {turn: CAH.st.turn, flags: CAH.st.flags, leader: CAH.st.leader, phase: CAH.st.phase} : null"))
    print('ERRORS', errs)
    b.close()
