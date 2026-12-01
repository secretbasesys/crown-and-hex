"""지도자 진단 — 선택한 지도자·시드 판의 상세 결과."""
import os, json, sys
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = open('/workspace/work/crown-and-hex/sim4.py', encoding='utf-8').read().split('AI = r"""')[1].split('"""')[0]
JS = JS.replace("""return { seed: opts.seed, leader: opts.leader, asc: opts.asc, p: st.prestige, v: !!st.victory,
             b: eco.buildings, turn: st.turn, target: C.prestigeTarget(st) };""",
"""const terr = {}; Object.keys(st.board).forEach(k => { if (!st.board[k].b) terr[st.board[k].t] = (terr[st.board[k].t] || 0) + 1; });
    const types = {}; Object.keys(st.board).forEach(k => { if (st.board[k].b) types[st.board[k].b.t] = (types[st.board[k].b.t] || 0) + 1; });
    return { seed: opts.seed, leader: opts.leader, asc: opts.asc, p: st.prestige, v: !!st.victory,
             b: eco.buildings, turn: st.turn, target: C.prestigeTarget(st), fam: st.stats.famineCount,
             def: eco.defense, types: types, free: terr };""")
JS = JS.replace("""(opts.ascs || [0, 4, 5, 6, 7, 8]).forEach((asc, ai) => {
    for (let n = 0; n < (opts.n || 16); n++) {
      res.push(play({ seed: 'bal4-' + asc + '-' + n, leader: leaders[(ai + n) % leaders.length], asc: asc }));
    }
  });""", "opts.jobs.forEach(j => res.push(play({ seed: j[1], leader: j[0], asc: j[2] || 0 })));")
JS = JS.replace("(opts.ascs || [0]).forEach(() => {});", "")

jobs = []
for lg in (sys.argv[1].split(',') if len(sys.argv) > 1 else ['warden']):
    for i in range(int(sys.argv[2]) if len(sys.argv) > 2 else 4):
        jobs.append([lg, 'bal4-%d-%d' % (int(sys.argv[3]) if len(sys.argv) > 3 else 0, i), int(sys.argv[3]) if len(sys.argv) > 3 else 0])

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400)
    pg.evaluate("CAH.meta.tutorialDone=true;CAH.saveMeta();")
    d = pg.evaluate(JS, {'n': 1, 'ascs': [0], 'jobs': jobs})
    for r in d['all']:
        print(json.dumps(r, ensure_ascii=False))
    b.close()
