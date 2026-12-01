"""v2.8 시각·E2E 검수 — 3해상도 스크린샷 + 끝없는 개척 기록/유물/칙령 확인 + 콘솔·오버플로 점검."""
import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/crown-and-hex.html"
OUT = "/workspace/work/crown-and-hex/shots"
os.makedirs(OUT, exist_ok=True)
SIZES = [(360, 640), (390, 844), (1280, 800)]

SEED_META = """
() => {
  const C = CAH;
  C.meta.tutorialDone = true;
  C.meta.records = { daily: { '2026-12-02': [
      { seed: 'daily-2026-12-02', leader: 'merchant', asc: 0, g: 'A', p: 268, target: 125, rank: '대왕국', win: true, mode: 'daily', date: '2026-12-02', ts: 1 },
      { seed: 'daily-2026-12-02', leader: 'merchant', asc: 0, g: 'B', p: 191, target: 125, rank: '왕국', win: true, mode: 'daily', date: '2026-12-02', ts: 2 }
    ] },
    general: [
      { seed: 'crown-8f21', leader: 'warden', asc: 8, g: 'S', p: 331, target: 315, rank: '대왕국', win: true, mode: 'campaign', date: '2026-12-02', ts: 3 },
      { seed: 'crown-2a77', leader: 'mage', asc: 5, g: 'A', p: 276, target: 250, rank: '대왕국', win: true, mode: 'campaign', date: '2026-12-02', ts: 4 }
    ],
    endless: [
      { seed: 'crown-e01', leader: 'saint', asc: 3, turn: 47, depth: 27, p: 512, best: 528, date: '2026-12-02', ts: 5, mode: 'campaign' },
      { seed: 'crown-e02', leader: 'alchemist', asc: 0, turn: 39, depth: 19, p: 404, best: 419, date: '2026-12-02', ts: 6, mode: 'campaign' },
      { seed: 'crown-e03', leader: 'river', asc: 6, turn: 33, depth: 13, p: 318, best: 330, date: '2026-12-02', ts: 7, mode: 'campaign' }
    ]
  };
  C.meta.endlessBest = { turn: 47, prestige: 528, leader: 'saint', seed: 'crown-e01' };
  C.meta.relicsSeen = Object.keys(C.RELIC);
  C.meta.ach = ['a_endless', 'a_endless20'];
  C.meta.bestPrestige = 528;
  C.meta.games = 34; C.meta.wins = 22; C.meta.dailyBest = { '2026-12-02': 268 };
  C.saveMeta();
  C.clearSave();
  C.UI.refresh();
}
"""


def overflow(page):
    return page.evaluate("""() => {
      const doc = document.documentElement;
      const wide = [];
      const vw = window.innerWidth;
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5)) {
          if (el.closest('.boardWrap') || el.closest('#board')) return;
          if (el.classList.contains('flowDot')) return;
          wide.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '..' + Math.round(r.right));
        }
      });
      return { scrollW: doc.scrollWidth, innerW: vw, wide: wide.slice(0, 8) };
    }""")


def run(p, W, H):
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    page = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    errs = []
    page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    page.goto(URL, wait_until='load')
    page.wait_for_timeout(700)
    page.evaluate(SEED_META)
    page.reload(wait_until='load')
    page.wait_for_timeout(650)
    tag = f"v28_{W}x{H}"
    res = {'errs': errs}

    page.screenshot(path=f"{OUT}/{tag}_01_title.png")
    res['titleOverflow'] = page.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, meta: document.querySelector('#metaLine').textContent })")

    # 최고 기록 — 끝없는 개척 탭
    page.click('#btn-records')
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/{tag}_02_records_daily.png")
    page.evaluate("""() => { [...document.querySelectorAll('.tab')].find(b => b.textContent.includes('끝없는 개척')).click(); }""")
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/{tag}_03_records_endless.png")
    res['endlessRows'] = page.evaluate("() => document.querySelectorAll('.recRow').length")
    res['endlessOverflow'] = overflow(page)
    page.click('#modalRoot .sheetBtns .btn.primary')
    page.wait_for_timeout(250)

    # 도감 — 유물 탭(신규 유물 아이콘)
    page.evaluate("CAH.UI.openRecordsNow ? null : null")
    page.click('#btn-codex')
    page.wait_for_timeout(300)
    page.evaluate("""() => { [...document.querySelectorAll('.tab')].find(b => b.textContent.trim() === '유물').click(); }""")
    page.wait_for_timeout(350)
    page.screenshot(path=f"{OUT}/{tag}_04_codex_relics.png")
    page.evaluate("() => { const l = document.querySelector('.codexList'); if (l) l.scrollTop = l.scrollHeight; }")
    page.wait_for_timeout(250)
    page.screenshot(path=f"{OUT}/{tag}_04b_codex_relics_end.png")
    res['relicCount'] = page.evaluate("() => document.querySelectorAll('.codexItem').length")
    res['codexOverflow'] = overflow(page)
    page.click('#modalRoot .sheetBtns .btn')
    page.wait_for_timeout(250)

    # 끝없는 개척 결산 결과 화면
    page.evaluate("""() => {
      const C = CAH;
      C.UI.testStart({ seedText: 'crown-v28show', leader: 'saint', asc: 5, mode: 'campaign' });
      const st = C.st;
      st.turn = 20; st.prestige = 268; st.stats.peakPrestige = 268;
      st.endless = true; st.turn = 44; st.prestige = 486; st.stats.peakPrestige = 512;
      st.stats.tier3Best = 6; st.stats.maxLinks = 3; st.stats.goalsMet = 4;
      C.evaluate(st); C.finishRun();
      C.UI.refresh(); C.UI.openResultNow();
    }""")
    page.wait_for_timeout(500)
    page.screenshot(path=f"{OUT}/{tag}_05_endless_result.png")
    res['resultOverflow'] = overflow(page)

    # 드래프트 — 신규 칙령/유물이 뜬 상태
    page.evaluate("""() => {
      const C = CAH;
      C.clearSave();
      C.UI.testStart({ seedText: 'crown-v28draft', leader: 'pioneer', asc: 0, mode: 'campaign' });
      const st = C.st;
      C.openDraft('turn');
      st.draft.options = [
        { type: 'card', id: 'd_consecrate' },
        { type: 'relic', id: 'r_beacon' },
        { type: 'card', id: 'd_patrol' }
      ];
      C.UI.refresh(); C.UI.openDraftNow();
    }""")
    page.wait_for_timeout(450)
    page.screenshot(path=f"{OUT}/{tag}_06_draft_new.png")
    res['draftOverflow'] = overflow(page)
    page.click('.draftGrid .draftOpt')
    page.wait_for_timeout(500)

    # E2E: 실제 탭으로 건설 + 턴 종료
    page.evaluate("() => { CAH.st.phase = 'play'; CAH.UI.refresh(); }")
    page.wait_for_timeout(200)
    idx = page.evaluate("""() => { const st = CAH.st; for (let i = 0; i < st.hand.length; i++) { if (CAH.CARD[st.hand[i]].type === 'building') return i; } return -1; }""")
    built = None
    before = page.evaluate("() => CAH.st.eco.buildings")
    if idx >= 0:
        page.click(f"#hand .card[data-i='{idx}']")
        page.wait_for_timeout(250)
        key = page.evaluate("() => { const ks = Object.keys(CAH.placeableSet()); return ks[Math.floor(ks.length / 2)] || null; }")
        if key:
            pt = page.evaluate("(k) => CAH.UI.hexPoint(k)", key)
            page.mouse.click(pt['x'], pt['y'])
            page.wait_for_timeout(250)
            page.screenshot(path=f"{OUT}/{tag}_07_preview.png")
            page.mouse.click(pt['x'], pt['y'])
            page.wait_for_timeout(350)
            built = page.evaluate("() => CAH.st.eco.buildings")
    res['e2e'] = {'before': before, 'after': built}
    page.click('#btn-end')
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/{tag}_08_resolve.png")
    # 드래프트가 열렸으면 첫 보상 선택
    if page.evaluate("() => !!(CAH.st && CAH.st.draft)"):
        page.evaluate("() => CAH.takeDraft(0)")
        page.wait_for_timeout(500)
    res['finalPhase'] = page.evaluate("() => CAH.st && CAH.st.phase")
    res['errs'] = errs
    b.close()
    return res


if __name__ == '__main__':
    out = {}
    with sync_playwright() as p:
        for W, H in SIZES:
            out[f"{W}x{H}"] = run(p, W, H)
    print(json.dumps(out, ensure_ascii=False, indent=1))
