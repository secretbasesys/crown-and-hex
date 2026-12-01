"""v3.1 검수 — 덱 정렬·카드 상세, 끝없는 개척 전용 목표/사건 UI, 3해상도 오버플로/콘솔."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
OUT = '/workspace/work/crown-and-hex/shots'
SIZES = [(360, 640), (390, 844), (1280, 800)]


def overflow(pg):
    return pg.evaluate("""() => {
      const vw = innerWidth, wide = [];
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5) && !el.closest('#board') &&
            !el.classList.contains('titleBg') && !el.classList.contains('flowDot')) wide.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '..' + Math.round(r.right));
      });
      return { sw: document.documentElement.scrollWidth, iw: vw, wide: wide.slice(0, 6) };
    }""")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    out = {}
    for W, H in SIZES:
        pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        pg.goto('file:///workspace/downloads/crown-and-hex.html'); pg.wait_for_timeout(600)
        pg.evaluate("CAH.meta.tutorialDone=true; CAH.saveMeta(); CAH.clearSave();")
        tag = f"v31_{W}x{H}"
        rec = {}

        # ---- 덱 보기 + 정렬 + 상세 ----
        pg.evaluate("() => { CAH.UI.testStart({ seedText: 'v31-deck', leader: 'alchemist', asc: 0, mode: 'campaign' }); }")
        pg.wait_for_timeout(300)
        pg.click('#btn-menu'); pg.wait_for_timeout(250)
        pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .btn')].find(x=>x.textContent.includes('덱 보기')); if(b) b.click(); }")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f'{OUT}/{tag}_01_deck_default.png')
        rec['default'] = pg.evaluate("""() => ({
          heads: [...document.querySelectorAll('.deckHead')].map(h=>h.textContent.trim()),
          sorts: [...document.querySelectorAll('.chipSort')].map(b=>b.textContent.trim()+(b.classList.contains('on')?'*':'')),
          chips: document.querySelectorAll('.deckChip').length,
          height: document.querySelector('#modalRoot .sheet').scrollHeight
        })""")

        # 비용순
        pg.evaluate("() => { const b=[...document.querySelectorAll('.chipSort')].find(x=>x.textContent.trim()==='비용순'); b.click(); }")
        pg.wait_for_timeout(300)
        rec['cost'] = pg.evaluate("""() => {
          const g = [...document.querySelectorAll('.deckList')][0];
          const costs = [...g.querySelectorAll('.deckChip')].map(c => { const t=c.querySelector('.dcCost'); return t?+t.textContent:0; });
          return { order: costs, sorted: costs.every((v,i)=>i===0||costs[i-1]<=v) };
        }""")
        pg.screenshot(path=f'{OUT}/{tag}_02_deck_cost.png')

        # 종류별
        pg.evaluate("() => { const b=[...document.querySelectorAll('.chipSort')].find(x=>x.textContent.trim()==='종류별'); b.click(); }")
        pg.wait_for_timeout(300)
        rec['type'] = pg.evaluate("() => { const g=[...document.querySelectorAll('.deckList')][0]; return [...g.querySelectorAll('.deckChip .dcName')].map(x=>x.textContent.trim()).slice(0,10); }")
        pg.screenshot(path=f'{OUT}/{tag}_03_deck_type.png')

        # 카드 상세
        pg.evaluate("() => { document.querySelector('.deckList .deckChip').click(); }")
        pg.wait_for_timeout(350)
        rec['detail'] = pg.evaluate("""() => ({
          name: (document.querySelector('#modalRoot h2')||{}).textContent,
          rows: [...document.querySelectorAll('.cdRow')].map(r=>r.textContent.trim()),
          cost: (document.querySelector('.cdCostRow')||{}).textContent,
          imgOk: (() => { const i=document.querySelector('.cdIcon img'); return i ? i.complete && i.naturalWidth>0 : false; })(),
          btns: [...document.querySelectorAll('#modalRoot .sheetBtns .btn')].map(b=>b.textContent.trim())
        })""")
        pg.screenshot(path=f'{OUT}/{tag}_04_card_detail.png')
        pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .sheetBtns .btn')].find(x=>x.textContent.includes('목록')); if(b) b.click(); }")
        pg.wait_for_timeout(300)
        rec['backToDeck'] = pg.evaluate("() => ({ chips: document.querySelectorAll('.deckChip').length, sortOn: (document.querySelector('.chipSort.on')||{}).textContent })")
        pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .sheetBtns .btn')].find(x=>x.textContent.trim()==='닫기'); if(b) b.click(); }")
        pg.wait_for_timeout(300)
        pg.evaluate("() => { const b=[...document.querySelectorAll('#modalRoot .btn')].find(x=>x.textContent.includes('계속하기')); if(b) b.click(); }")
        pg.wait_for_timeout(400)

        # ---- 끝없는 개척 목표/사건 ----
        pg.evaluate("""() => {
          const st = CAH.st;
          st.endless = true; st.turn = 21; st.finished = false; st.victory = false; st.phase = 'play';
          st.crisis = Object.assign({}, CAH.SEASON[0].crisis); st.crisisRelief = 0;
          st.seasonStartPrestige = st.prestige; st.seasonBuilds = 0;
          CAH.evaluate(st); st.goal = CAH.rollGoal(st, 0); CAH.UI.refresh();
        }""")
        pg.wait_for_timeout(300)
        rec['endlessGoal'] = pg.evaluate("() => ({ text: CAH.st.goal.text, kind: CAH.st.goal.kind, endless: CAH.st.goal.endless })")
        pg.evaluate("() => { CAH.st.turn = 61; CAH.UI.refresh(); }")
        pg.wait_for_timeout(200)
        rec['crisisPow'] = pg.evaluate("() => ({ chip: (document.querySelector('#crisisMiniPow')||{}).textContent, hidden: (document.querySelector('#crisisMiniPow')||{classList:{contains:()=>true}}).classList.contains('hidden'), counter: (document.querySelector('#crisisCounter')||{}).textContent })")
        pg.screenshot(path=f'{OUT}/{tag}_05b_crisis_pow.png')
        pg.screenshot(path=f'{OUT}/{tag}_05_endless_hud.png')

        # 60턴 이후 목표
        rec['deepGoal'] = pg.evaluate("() => { const st=CAH.st; st.turn=101; const g=CAH.rollGoal(st,0); return { text:g.text, kind:g.kind, target:g.target }; }")

        # 끝없는 개척 사건 모달
        pg.evaluate("""() => {
          const st = CAH.st; st.turn = 23; st.pendingEvent = { id: 'ev_endless_envoy' }; st.phase='event';
          CAH.UI.openEventNow();
        }""")
        pg.wait_for_timeout(400)
        rec['endlessEvent'] = pg.evaluate("""() => ({
          kicker: (document.querySelector('.evKicker')||{}).textContent,
          title: (document.querySelector('#modalRoot h2')||{}).textContent,
          choices: [...document.querySelectorAll('.evChoice .evLabel')].map(x=>x.textContent.trim()),
          note: (document.querySelector('.evChainNote')||{}).textContent,
          artOk: (() => { const i=document.querySelector('.evArt'); return i ? i.complete && i.naturalWidth>0 : false; })()
        })""")
        pg.screenshot(path=f'{OUT}/{tag}_06_endless_event.png')

        ov = overflow(pg)
        rec['overflow'] = ov
        rec['errs'] = errs
        out[f'{W}x{H}'] = rec
        pg.close()
    print(json.dumps(out, ensure_ascii=False, indent=1))
    b.close()
