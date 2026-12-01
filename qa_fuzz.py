"""무작위 플레이 퍼즈 — 30판 랜덤 행동으로 런타임 오류·상태 불변식 점검."""
import os, json, random
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = r"""
(opts) => {
  const C = CAH;
  const out = { runs: 0, errors: [], invariant: [], turns: 0, events: 0, drafts: 0, builds: 0, endlessRuns: 0 };
  let seed = opts.seed || 1;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const leaders = Object.keys(C.LEADER);
  const ascChoices = [0,0,1,2,3,4,5,6,7,8];
  C.meta.tutorialDone = true; C.saveMeta();
  for (let r = 0; r < opts.runs; r++) {
    C.clearSave();
    C.newRun({ seedText: 'fuzz-' + r, leader: pick(leaders), asc: pick(ascChoices), mode: r % 7 === 0 ? 'daily' : 'campaign' });
    const st = C.st;
    out.runs++;
    let guard = 0;
    while (!st.finished && guard++ < 120) {
      try {
        if (st.phase === 'play') {
          // 무작위 카드 0~3장 사용
          const uses = Math.floor(rnd() * 4);
          for (let u = 0; u < uses; u++) {
            if (!st.hand.length) break;
            const i = Math.floor(rnd() * st.hand.length);
            const card = C.CARD[st.hand[i]];
            if (!card) continue;
            if (card.type === 'building') {
              st.sel = { i: i };
              const places = Object.keys(C.placeableSet());
              st.sel = null;
              if (places.length) {
                st.sel = { i: i }; st.preview = pick(places);
                const res = C.confirmPlace();
                if (res.ok) out.builds++;
                st.sel = null; st.preview = null;
              }
            } else if (card.target) {
              st.target = { i: i };
              const set = Object.keys(C.targetSet());
              st.target = null;
              if (set.length) C.applyDecree(i, pick(set));
            } else if (!card.cost || C.canAfford(st, card.cost)) {
              C.applyDecree(i, null);
            }
          }
          if (rnd() < 0.12 && st.endless === false && st.turn >= 20) { /* noop */ }
          C.endTurn();
          const step = C.afterResolve();
          if (st.phase === 'event') out.events++;
        } else if (st.phase === 'event') {
          const ev = C.pendingEventDef(st);
          const chs = C.eventChoices(st, ev);
          const ok = chs.map((c, i) => i).filter(i => C.eventCostOk(st, chs[i]));
          C.applyEventChoice(ok.length ? pick(ok) : 0);
        } else if (st.phase === 'draft') {
          out.drafts++;
          if (rnd() < 0.15) C.skipDraft();
          else C.takeDraft(Math.floor(rnd() * st.draft.options.length));
        } else if (st.phase === 'season') {
          C.closeSeason();
          if (st.phase === 'over') {
            // 끝없는 개척으로 이어 가는 경우
            if (rnd() < 0.3) { C.continueEndless(); out.endlessRuns++; }
          }
        } else if (st.phase === 'resolve') {
          C.afterResolve();
        } else break;
        // 불변식
        ['gold','wood','iron','grain'].forEach(k => { if (st.res[k] < 0) out.invariant.push('neg ' + k + ' r' + r); });
        if (st.prestige < 0) out.invariant.push('neg prestige r' + r);
        if (st.turn > 200) break;
      } catch (e) {
        out.errors.push('r' + r + ' t' + st.turn + ' ' + st.phase + ': ' + (e && e.message ? e.message : String(e)));
        break;
      }
    }
    out.turns += st.turn;
    if (out.errors.length > 6) break;
  }
  return out;
}
"""

if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
        pg = b.new_page(viewport={'width': 390, 'height': 844})
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(500)
        print(json.dumps(pg.evaluate(JS, {'runs': int(os.environ.get('RUNS','30')), 'seed': int(os.environ.get('SEED','7'))}), ensure_ascii=False, indent=1))
        print('PAGE ERRORS', errs)
        b.close()
