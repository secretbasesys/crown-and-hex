import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = r"""
() => {
  const C = CAH;
  C.clearSave();
  C.newRun({ seedText: 'bal4-0-0', leader: 'warden', asc: 0, mode: 'campaign' });
  const st = C.st;
  const rows = [];
  st.hand.forEach((id, i) => {
    const card = C.CARD[id];
    if (!card || card.type !== 'building') { rows.push({ id: id, skip: 'not building' }); return; }
    st.sel = { i: i };
    let places = {};
    try { places = C.placeableSet(); } catch (e) { rows.push({ id: id, err: String(e) }); return; }
    const ks = Object.keys(places);
    let best = null;
    ks.forEach(k => {
      let sim;
      try { sim = C.simPlace(card.build, k); } catch (e) { rows.push({ id: id, k: k, simErr: String(e) }); return; }
      const d = sim.diff;
      const v = d.gold * 1.3 + d.prestige * 4 + d.grain + d.wood * 0.7 + d.iron * 0.9;
      if (!best || v > best.v) best = { v: v, k: k, diff: d, cost: sim.cost };
    });
    rows.push({ id: id, places: ks.length, best: best });
  });
  st.sel = null;
  // 직접 하나 지어 보기
  const i0 = st.hand.findIndex(x => (C.CARD[x] || {}).type === 'building');
  st.sel = { i: i0 };
  const ps = C.placeableSet();
  const k0 = Object.keys(ps)[0];
  st.preview = k0;
  const conf = k0 ? C.confirmPlace() : { ok: false, reason: 'no place' };
  return { rows: rows, conf: conf.ok ? { ok: true, type: conf.type } : conf, res: st.res, eco: (st.eco || {}).prestige, leaders: C.LEADER.warden.perks };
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
    print('ERR', errs)
    b.close()
