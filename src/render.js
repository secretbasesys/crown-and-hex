/* ============================================================
   크라운 앤 헥스 — 보드 렌더러 (캔버스)
   ============================================================ */
(function (C) {
  'use strict';

  const R = {};
  C.Render = R;

  let canvas = null, ctx = null, layer = null;
  let W = 0, H = 0, S = 30, OX = 0, OY = 0, DPR = 1;
  let imgs = {}, t0 = 0, raf = null;
  let parts = [], floats = [], pulses = [];
  let lastKey = null;

  R.setup = function (cv, fxLayer) {
    canvas = cv; ctx = cv.getContext('2d'); layer = fxLayer;
    t0 = performance.now();
    R.resize();
    if (raf) cancelAnimationFrame(raf);
    const loop = (t) => { R.draw(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  };

  R.asset = function (name) {
    if (!name) return null;
    if (imgs[name]) return imgs[name];
    const src = (C.assetMap && C.assetMap[name]) || ('assets/' + name + '.webp');
    const img = new Image();
    img.onload = () => { imgs[name] = img; };
    img.src = src;
    imgs[name] = null;
    return null;
  };
  R.preload = function () {
    const names = [];
    Object.keys(C.TERRAIN).forEach(t => names.push(C.TERRAIN[t].sprite));
    Object.keys(C.BUILD).forEach(b => names.push(C.BUILD[b].sprite));
    names.push('i_grain', 'i_wood', 'i_iron', 'i_gold', 'i_prestige', 'bg_title', 'bg_ending');
    C.SEASON.forEach(s => names.push(s.icon));
    names.forEach(n => {
      if (imgs[n]) return;
      const img = new Image();
      const src = (C.assetMap && C.assetMap[n]) || ('assets/' + n + '.webp');
      img.onload = () => { imgs[n] = img; };
      img.src = src;
    });
  };

  R.resize = function () {
    if (!canvas) return;
    const wrap = canvas.parentElement;
    const rect = wrap.getBoundingClientRect();
    W = Math.max(120, Math.floor(rect.width));
    H = Math.max(120, Math.floor(rect.height));
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';

    // 헥스 크기: 보드 전체가 들어가도록
    const bw = Math.sqrt(3) * (2 * C.RADIUS + 1);   // 단위 s
    const bh = 1.5 * (2 * C.RADIUS) + 2;
    const pad = 10;
    S = Math.max(14, Math.min((W - pad * 2) / bw, (H - pad * 2) / bh));
    OX = W / 2;
    OY = H / 2;
  };

  R.center = function (key) {
    const h = C.HEX.parse(key);
    const w = Math.sqrt(3) * S;
    return { x: OX + w * (h.q + h.r / 2), y: OY + 1.5 * S * h.r };
  };

  R.screenToHex = function (px, py) {
    const w = Math.sqrt(3) * S;
    const x = (px - OX) / S, y = (py - OY) / S;
    const q = (Math.sqrt(3) / 3 * x - 1 / 3 * y);
    const r = (2 / 3 * y);
    // cube round
    let cq = q, cr = r, cs = -q - r;
    let rq = Math.round(cq), rr = Math.round(cr), rs = Math.round(cs);
    const dq = Math.abs(rq - cq), dr = Math.abs(rr - cr), ds = Math.abs(rs - cs);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    const key = C.HEX.key(rq, rr);
    return C.st && C.st.board[key] ? key : null;
  };

  function hexPath(x, y, s, shrink) {
    const w = Math.sqrt(3) * s * (shrink || 1), h = 2 * s * (shrink || 1);
    ctx.beginPath();
    ctx.moveTo(x, y - h / 2);
    ctx.lineTo(x + w / 2, y - h / 4);
    ctx.lineTo(x + w / 2, y + h / 4);
    ctx.lineTo(x, y + h / 2);
    ctx.lineTo(x - w / 2, y + h / 4);
    ctx.lineTo(x - w / 2, y - h / 4);
    ctx.closePath();
  }

  R.draw = function (t) {
    if (!ctx || !C.st) return;
    const st = C.st;
    const time = (t || performance.now()) - t0;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const eco = st.eco || C.evaluate(st);
    const keys = Object.keys(st.board);
    const placeSet = C.placeableSet();
    const targetSet = C.targetSet();
    const season = C.SEASON[Math.floor((st.turn - 1) / 5) % 4];

    // 지형
    keys.forEach(k => {
      const hx = st.board[k];
      const p = R.center(k);
      ctx.save();
      hexPath(p.x, p.y, S * 0.995);
      ctx.clip();
      const img = R.asset(C.TERRAIN[hx.t].sprite);
      if (img) {
        const sz = Math.round(2 * S * 1.06);
        ctx.drawImage(img, Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
      } else {
        ctx.fillStyle = C.TERRAIN[hx.t].color;
        ctx.fillRect(p.x - S, p.y - S, S * 2, S * 2);
      }
      // 계절 색조
      ctx.fillStyle = season.tint;
      ctx.globalAlpha = hx.t === 'river' ? 0.05 : 0.1;
      ctx.fillRect(p.x - S, p.y - S, S * 2, S * 2);
      ctx.globalAlpha = 1;
      if (hx.b) { ctx.fillStyle = 'rgba(20,14,8,0.16)'; ctx.fillRect(p.x - S, p.y - S, S * 2, S * 2); }
      ctx.restore();

      // 테두리
      ctx.save();
      hexPath(p.x, p.y, S * 0.995);
      ctx.strokeStyle = 'rgba(28,20,12,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });

    // 건물
    keys.forEach(k => {
      const hx = st.board[k];
      if (!hx.b) return;
      const p = R.center(k);
      const def = C.BUILD[hx.b.t];
      const img = R.asset(def.sprite);
      const sz = S * 2.12;
      // 바닥 그림자
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#12100a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + S * 0.30, S * 0.60, S * 0.22, 0, 0, 7);
      ctx.fill();
      ctx.restore();
      if (img) {
        ctx.drawImage(img, p.x - sz / 2, p.y - sz * 0.60, sz, sz);
      } else {
        ctx.fillStyle = '#e8d5a8';
        ctx.beginPath(); ctx.arc(p.x, p.y, S * 0.55, 0, 7); ctx.fill();
      }
      // 티어 표식
      if (hx.b.t !== 'capital') {
        const c = eco.consumers.filter(x => x.key === k)[0];
        if (c && c.tier >= 1) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x + S * 0.5, p.y - S * 0.42, Math.max(2.6, S * (c.tier >= 2 ? 0.13 : 0.1)), 0, 7);
          ctx.fillStyle = C.TIER_COLOR[c.tier];
          if (c.tier >= 3) { ctx.shadowColor = C.TIER_COLOR[3]; ctx.shadowBlur = 6; }
          ctx.fill();
          ctx.strokeStyle = 'rgba(25,18,10,0.65)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.restore();
        }
        if (c && c.tier === 0) {
          ctx.save();
          ctx.font = 'bold ' + Math.round(S * 0.34) + 'px sans-serif';
          ctx.fillStyle = '#ffd9c8';
          ctx.textAlign = 'center';
          ctx.fillText('!', p.x + S * 0.5, p.y - S * 0.3);
          ctx.restore();
        }
      }
      if (hx.b.route) {
        ctx.save();
        ctx.strokeStyle = '#f2d98a'; ctx.lineWidth = Math.max(1, S * 0.06);
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(p.x, p.y, S * 0.62, 0, 7); ctx.stroke();
        ctx.restore();
      }
    });

    // 공급로 (건물 위 곡선 + 흐르는 점 + 방향 표시)
    eco.links.forEach(l => {
      const a = R.center(l.a), b = R.center(l.b);
      const cons = eco.consumers.filter(c => c.key === l.b)[0];
      const tier = cons ? cons.tier : 1;
      const col = C.TIER_COLOR[tier];
      let h = 0;
      for (let i = 0; i < l.a.length; i++) h = (h * 31 + l.a.charCodeAt(i)) % 997;
      const ph = ((time / 1600) + h / 997) % 1;
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const bend = Math.min(S * 0.5, len * 0.14);
      const cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend;
      const at = (t) => ({
        x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cx + t * t * b.x,
        y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * cy + t * t * b.y
      });
      const p1 = at(0.90), p2 = at(1);
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cx, cy, b.x, b.y);
      ctx.strokeStyle = 'rgba(22,14,6,0.5)';
      ctx.lineWidth = Math.max(2.4, S * 0.12);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.globalAlpha = tier >= 3 ? 0.95 : tier === 2 ? 0.82 : 0.6;
      ctx.lineWidth = Math.max(1.2, S * (tier >= 2 ? 0.06 : 0.045));
      ctx.stroke();
      // 방향 표시
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = col;
      ctx.beginPath();
      const ah = Math.max(3.4, S * 0.16);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(ang - 0.5) * ah, b.y - Math.sin(ang - 0.5) * ah);
      ctx.lineTo(b.x - Math.cos(ang + 0.5) * ah, b.y - Math.sin(ang + 0.5) * ah);
      ctx.closePath();
      ctx.fill();
      // 흐르는 점
      const dot = at(ph);
      ctx.shadowColor = col; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.arc(dot.x, dot.y, Math.max(1.6, S * 0.055), 0, 7); ctx.fill();
      ctx.restore();
    });

    // 배치 가능 하이라이트
    const pulse = 0.5 + 0.5 * Math.sin(time / 320);
    Object.keys(placeSet).forEach(k => {
      const p = R.center(k);
      ctx.save();
      hexPath(p.x, p.y, S * 0.93);
      ctx.fillStyle = 'rgba(255,224,140,' + (0.1 + 0.12 * pulse) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,236,170,' + (0.55 + 0.35 * pulse) + ')';
      ctx.lineWidth = Math.max(1.5, S * 0.07);
      ctx.stroke();
      ctx.restore();
    });

    // 칙령 대상 하이라이트
    Object.keys(targetSet).forEach(k => {
      const p = R.center(k);
      ctx.save();
      hexPath(p.x, p.y, S * 0.9);
      ctx.strokeStyle = 'rgba(160,220,255,' + (0.6 + 0.35 * pulse) + ')';
      ctx.lineWidth = Math.max(1.5, S * 0.08);
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.restore();
    });

    // 미리보기
    if (st.preview) {
      const p = R.center(st.preview);
      const card = st.sel ? C.CARD[st.hand[st.sel.i]] : null;
      ctx.save();
      hexPath(p.x, p.y, S * 0.93);
      ctx.fillStyle = 'rgba(255,246,210,0.2)';
      ctx.fill();
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = Math.max(2, S * 0.1);
      ctx.stroke();
      ctx.restore();
      if (card) {
        const img = R.asset(C.BUILD[card.build].sprite);
        if (img) {
          ctx.save(); ctx.globalAlpha = 0.72;
          const sz = S * 2.12;
          ctx.drawImage(img, p.x - sz / 2, p.y - sz * 0.60, sz, sz);
          ctx.restore();
        }
        // 소비 건물 미리보기: 연결될 생산 건물을 점선으로 보여 준다
        const def = C.BUILD[card.build];
        if (def.kind === 'consumer') {
          const reach = eco.link2 ? 2 : 1;
          const near = eco.producers.filter(pr => pr.res === def.need &&
            C.HEX.dist(C.HEX.parse(pr.key), C.HEX.parse(st.preview)) <= reach);
          near.forEach(pr => {
            const q = R.center(pr.key);
            ctx.save();
            ctx.strokeStyle = 'rgba(255,236,170,0.85)';
            ctx.lineWidth = Math.max(1.2, S * 0.055);
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(q.x, q.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(255,246,210,0.9)';
            ctx.lineWidth = Math.max(1.4, S * 0.05);
            ctx.beginPath(); ctx.arc(q.x, q.y, S * 0.52, 0, 7); ctx.stroke();
            ctx.restore();
          });
        }
      }
    }

    // 승급 펄스
    pulses = pulses.filter(p => p.life > 0);
    pulses.forEach(p => {
      const k = 1 - p.life / p.max;
      const col = C.TIER_COLOR[p.tier] || '#ffe08a';
      ctx.save();
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, S * (1.2 + k * 1.4));
      glow.addColorStop(0, 'rgba(255,240,190,' + Math.max(0, (1 - k) * 0.32) + ')');
      glow.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, S * (1.2 + k * 1.4), 0, 7); ctx.fill();
      ctx.strokeStyle = col;
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.95);
      for (let r = 0; r < 2; r++) {
        ctx.lineWidth = Math.max(1.5, S * 0.1 * (1 - k * 0.6));
        ctx.beginPath();
        ctx.arc(p.x, p.y, S * (0.55 + k * 1.5 + r * 0.42), 0, 7);
        ctx.stroke();
      }
      ctx.restore();
      p.life -= 16;
    });

    // 파티클
    const now = performance.now();
    parts = parts.filter(p => p.life > 0);
    parts.forEach(p => {
      const k = 1 - p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      const size = Math.max(2, S * 0.11) * (1 - k * 0.4);
      ctx.fillRect(p.x + p.vx * k * 26, p.y + p.vy * k * 26 - k * k * 30, size, size);
      ctx.restore();
      p.life -= 16;
    });

    // 바깥 테두리
    ctx.save();
    ctx.strokeStyle = 'rgba(20,14,8,0.18)';
    ctx.lineWidth = 2;
    ctx.restore();
  };

  R.tierPulse = function (key, tier) {
    const p = R.center(key);
    pulses.push({ x: p.x, y: p.y, tier: tier || 2, life: 1100, max: 1100 });
  };

  R.burst = function (key, color) {
    const p = R.center(key);
    const col = color || '#ffe08a';
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.5;
      parts.push({
        x: p.x, y: p.y, vx: Math.cos(a) * (0.5 + Math.random()), vy: Math.sin(a) * (0.5 + Math.random()) - 0.4,
        life: 520, max: 520, color: i % 3 === 0 ? '#fff8d8' : col
      });
    }
  };

  R.float = function (key, text, color) {
    if (!layer) return;
    const p = R.center(key);
    const el = document.createElement('div');
    el.className = 'floater';
    el.textContent = text;
    el.style.color = color || '#ffe08a';
    el.style.left = p.x + 'px';
    el.style.top = (p.y - S * 0.5) + 'px';
    layer.appendChild(el);
    setTimeout(() => { el.remove(); }, 1400);
  };

  R.shake = function (key) {
    // 미구현: UI에서 캔버스 흔들기
    const el = canvas;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  };
})(window.CAH);
