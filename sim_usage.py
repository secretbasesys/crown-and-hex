"""건물별 채택률 — 시뮬 판들에서 어떤 건물이 얼마나 지어지는지."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = open('/workspace/work/crown-and-hex/sim4.py', encoding='utf-8').read().split('AI = r"""')[1].split('"""')[0]
JS = JS.replace("""return { seed: opts.seed, leader: opts.leader, asc: opts.asc, p: st.prestige, v: !!st.victory,
             b: eco.buildings, turn: st.turn, target: C.prestigeTarget(st) };""",
"""const types = {}; Object.keys(st.board).forEach(k => { const b = st.board[k].b; if (b) types[b.t] = (types[b.t] || 0) + 1; });
    return { seed: opts.seed, leader: opts.leader, asc: opts.asc, p: st.prestige, v: !!st.victory,
             b: eco.buildings, turn: st.turn, target: C.prestigeTarget(st), types: types };""")
JS = JS.replace("""(opts.ascs || [0, 4, 5, 6, 7, 8]).forEach((asc, ai) => {
    for (let n = 0; n < (opts.n || 16); n++) {
      res.push(play({ seed: 'bal4-' + asc + '-' + n, leader: leaders[(ai + n) % leaders.length], asc: asc }));
    }
  });""", """opts.jobs.forEach(j => res.push(play({ seed: j[1], leader: j[0], asc: j[2] })));""")
JS = JS.replace("""  const byLeader = {};""", """  const tally = {}; res.forEach(r => Object.keys(r.types || {}).forEach(t => { tally[t] = (tally[t] || 0) + r.types[t]; }));
  const withB = {}; res.forEach(r => Object.keys(r.types || {}).forEach(t => { withB[t] = (withB[t] || 0) + 1; }));
  const byLeader = {};""")
JS = JS.replace("return { out: out, leaderOut: leaderOut, all: res };",
                "return { out: out, leaderOut: leaderOut, all: res, tally: tally, withB: withB, runs: res.length };")

leaders = ['pioneer', 'merchant', 'smith', 'mage', 'river', 'warden', 'saint', 'alchemist']
jobs = []
for i in range(int(os.environ.get('N', '16'))):
    jobs.append([leaders[i % 8], 'bal4-0-%d' % i, 0])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(400)
    pg.evaluate("CAH.meta.tutorialDone=true;CAH.saveMeta();")
    d = pg.evaluate(JS, {'n': 1, 'ascs': [0], 'jobs': jobs})
    print(json.dumps({'runs': d['runs'], 'avgPerRun': {k: round(v / d['runs'], 2) for k, v in d['tally'].items()},
                      'builtInRuns': d['withB']}, ensure_ascii=False, indent=1))
    b.close()
