/* إيمو — الوش */
(function () {
  const canvas = document.getElementById('face');
  const ctx = canvas.getContext('2d');
  const CYAN = '#2ec5ff';
  let mood = 'neutral';
  let talking = false;
  let blinkUntil = 0;
  let nextBlink = performance.now() + 2200;
  let w = 0, h = 0, dpr = 1;

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = rect.width; h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 150));

  function rounded(x, y, rw, rh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + rw, y, x + rw, y + rh, r);
    ctx.arcTo(x + rw, y + rh, x, y + rh, r);
    ctx.arcTo(x, y + rh, x, y, r);
    ctx.arcTo(x, y, x + rw, y, r);
    ctx.closePath();
  }

  function heart(cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.72);
    ctx.bezierCurveTo(cx + s * 1.15, cy - s * 0.1, cx + s * 0.55, cy - s * 0.95, cx, cy - s * 0.28);
    ctx.bezierCurveTo(cx - s * 0.55, cy - s * 0.95, cx - s * 1.15, cy - s * 0.1, cx, cy + s * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  function drawEyes(kind, ex, ey, ew, eh) {
    const lx = ex - ew * 0.78, rx = ex + ew * 0.78;
    const blink = performance.now() < blinkUntil;
    if (kind === 'line') {
      ctx.lineWidth = Math.max(3, eh * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lx - ew / 2, ey); ctx.lineTo(lx + ew / 2, ey);
      ctx.moveTo(rx - ew / 2, ey); ctx.lineTo(rx + ew / 2, ey); ctx.stroke();
      return;
    }
    if (kind === 'happy') {
      ctx.lineWidth = Math.max(4, eh * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(lx, ey + eh * 0.12, ew * 0.42, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.beginPath(); ctx.arc(rx, ey + eh * 0.12, ew * 0.42, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      return;
    }
    if (kind === 'heart') {
      heart(lx, ey, ew * 0.52); heart(rx, ey, ew * 0.52);
      return;
    }
    if (kind === 'angry') {
      // عين مائلة من جوه + حواجب
      const h2 = blink ? eh * 0.12 : eh;
      [lx, rx].forEach((cx, i) => {
        const dir = i === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(cx - ew / 2, ey - h2 / 2 + (dir > 0 ? 0 : h2 * 0.42));
        ctx.lineTo(cx + ew / 2, ey - h2 / 2 + (dir > 0 ? h2 * 0.42 : 0));
        ctx.lineTo(cx + ew / 2, ey + h2 / 2);
        ctx.lineTo(cx - ew / 2, ey + h2 / 2);
        ctx.closePath(); ctx.fill();
      });
      return;
    }
    if (kind === 'surprised') {
      const r = ew * 0.56;
      ctx.beginPath(); ctx.arc(lx, ey, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(rx, ey, r, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (kind === 'tired') {
      const hh = blink ? eh * 0.1 : eh * 0.42;
      rounded(lx - ew / 2, ey - hh / 2 + eh * 0.08, ew, hh, hh / 2); ctx.fill();
      rounded(rx - ew / 2, ey - hh / 2 + eh * 0.08, ew, hh, hh / 2); ctx.fill();
      return;
    }
    if (kind === 'cool') {
      // نضارة
      const hh = eh * 0.5;
      ctx.lineWidth = Math.max(3, eh * 0.1);
      rounded(lx - ew * 0.62, ey - hh / 2, ew * 1.24, hh, hh / 3);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      rounded(rx - ew * 0.62, ey - hh / 2, ew * 1.24, hh, hh / 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx + ew * 0.62, ey); ctx.lineTo(rx - ew * 0.62, ey); ctx.stroke();
      return;
    }
    // neutral / sad / thinking
    const hh = blink ? eh * 0.1 : eh;
    const r = Math.min(ew, hh) * 0.42;
    rounded(lx - ew / 2, ey - hh / 2, ew, hh, r); ctx.fill();
    rounded(rx - ew / 2, ey - hh / 2, ew, hh, r); ctx.fill();
  }

  function drawMouth(kind, mx, my, ew, eh, t) {
    ctx.lineCap = 'round';
    const open = talking ? (Math.sin(t / 90) * 0.5 + 0.5) : 0;
    const mw = ew * 0.9;
    ctx.lineWidth = Math.max(4, eh * 0.14);
    if (talking) {
      const mh = eh * (0.12 + open * 0.34);
      rounded(mx - mw / 2, my - mh / 2, mw, mh, mh / 2); ctx.fill();
      return;
    }
    if (kind === 'smile') {
      ctx.beginPath(); ctx.arc(mx, my - eh * 0.28, mw * 0.5, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
      return;
    }
    if (kind === 'bigsmile') {
      ctx.beginPath(); ctx.arc(mx, my - eh * 0.34, mw * 0.62, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
      return;
    }
    if (kind === 'frown') {
      ctx.beginPath(); ctx.arc(mx, my + eh * 0.34, mw * 0.5, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
      return;
    }
    if (kind === 'flat') {
      ctx.beginPath(); ctx.moveTo(mx - mw * 0.32, my); ctx.lineTo(mx + mw * 0.32, my); ctx.stroke();
      return;
    }
    if (kind === 'o') {
      const r = eh * 0.16;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.stroke();
      return;
    }
    if (kind === 'dot') {
      const r = eh * 0.07;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
      return;
    }
    // default small smile
    ctx.beginPath(); ctx.arc(mx, my - eh * 0.2, mw * 0.34, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  }

  const PRESETS = {
    neutral:   { eyes: 'round',  mouth: 'smile' },
    happy:     { eyes: 'happy',  mouth: 'bigsmile' },
    love:      { eyes: 'heart',  mouth: 'bigsmile' },
    angry:     { eyes: 'angry',  mouth: 'frown' },
    sad:       { eyes: 'round',  mouth: 'frown' },
    surprised: { eyes: 'surprised', mouth: 'o' },
    tired:     { eyes: 'tired',  mouth: 'flat' },
    sleep:     { eyes: 'line',   mouth: 'flat' },
    thinking:  { eyes: 'round',  mouth: 'dot' },
    cool:      { eyes: 'cool',   mouth: 'smile' }
  };

  function frame(now) {
    if (!w) resize();
    const preset = PRESETS[mood] || PRESETS.neutral;
    ctx.clearRect(0, 0, w, h);

    // خلفية الشاشة
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(46,197,255,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // رمشة
    if (now > nextBlink) {
      blinkUntil = now + 130;
      nextBlink = now + 2400 + Math.random() * 4200;
    }

    const bob = Math.sin(now / 1400) * Math.min(6, h * 0.012);
    const ew = Math.min(w * 0.115, h * 0.19);
    const eh = ew * 1.12;
    const ex = w / 2;
    const ey = h * 0.44 + bob;

    ctx.save();
    ctx.fillStyle = CYAN;
    ctx.strokeStyle = CYAN;
    ctx.shadowColor = 'rgba(46,197,255,0.45)';
    ctx.shadowBlur = Math.max(10, ew * 0.35);
    drawEyes(preset.eyes, ex, ey, ew, eh);
    drawMouth(preset.mouth, ex, ey + eh * 1.02, ew, eh, now);
    ctx.restore();

    requestAnimationFrame(frame);
  }

  window.Face = {
    set(m) { if (PRESETS[m]) mood = m; },
    get() { return mood; },
    talking(on) { talking = !!on; },
    resize
  };

  resize();
  requestAnimationFrame(frame);
})();
