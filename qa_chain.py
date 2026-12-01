"""연쇄 사건이 실제 20턴 판에서 이어지는지 검증."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = r"""
() => {
  const C = CAH;
  const out = { chainInRuns: 0, samples: [], flagsSeen: {} };
  const N = 12;
  for (let n = 0; n < N; n++) {
    C.clearSave();
    C.newRun({ seedText: 'chaincheck-' + n, leader: 'merchant', asc: 0, mode: 'campaign' });
    const st = C.st;
    const ids = [];
    let guard = 0;
    while (st.turn <= 20 && !st.finished && guard++ < 60) {
      C.endTurn();
      const step = C.afterResolve();
      if (step.type === 'event') {
        const ev = C.pendingEventDef(st);
        ids.push({ turn: st.turn, id: ev.id, chain: !!ev.chain });
        // 비용 없는 선택지 중 첫 번째
        const chs = C.eventChoices(st, ev);
        let pick = 0;
        for (let i = 0; i < chs.length; i++) { if (C.eventCostOk(st, chs[i])) { pick = i; break; } }
        C.applyEventChoice(pick);
        Object.keys(st.flags || {}).forEach(f => { out.flagsSeen[f] = (out.flagsSeen[f] || 0) + 1; });
      }
      if (st.phase === 'draft' && st.draft) C.takeDraft(0);
      if (st.phase === 'season') { const r = C.closeSeason(); if (r && r.type === 'over') break; }
      if (st.phase === 'draft' && st.draft) C.takeDraft(0);
      if (st.phase === 'season') C.closeSeason();
      if (st.finished) break;
    }
    const chains = ids.filter(x => x.chain).length;
    if (chains) out.chainInRuns++;
    if (ids.length) out.samples.push(ids.map(x => x.turn + ':' + x.id + (x.chain ? '*' : '')).join(' '));
  }
  out.runs = N;
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400)
    pg.evaluate("CAH.meta.tutorialDone=true;CAH.saveMeta();")
    print(json.dumps(pg.evaluate(JS), ensure_ascii=False, indent=1))
    print('ERRORS', errs)
    b.close()
