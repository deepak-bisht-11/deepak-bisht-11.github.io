// Interactive sky: machine learning meets astrophysics
// (all labels, scores and training values are decorative simulations)
(() => {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // EDIT: tune the effect here
  const EINSTEIN_RADIUS = 80;   // lens strength in pixels
  const NETWORK_RADIUS = 230;   // how far the network reaches from the cursor
  const LINK_DISTANCE = 105;    // longest connection between two stars
  const STAR_DENSITY = 5500;    // smaller number = more stars

  // EDIT: the machine learning layer
  const LAYERS = [5, 8, 10, 10, 8, 4];  // neurons in each layer of the big network
  const CYCLE = 9000;                   // milliseconds per training animation
  const home = document.querySelector('.hero');

  let w, h, stars = [], waves = [], net = [], edges = [], spots = [], panel = null;
  const mouse = { x: 0, y: 0, on: false, strength: 0 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(450, Math.round(w * h / STAR_DENSITY));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - .5) * .12,
      vy: (Math.random() - .5) * .12,
      r: Math.random() * 1.3 + .3,
      phase: Math.random() * Math.PI * 2,
      color: ['255,255,255', '170,200,255', '255,220,180'][Math.floor(Math.random() * 3)]
    }));
    buildNetwork();
    layoutExtras();
    if (still) draw(CYCLE * .7);
  }

  function buildNetwork() {
    net = LAYERS.map((n, l) => Array.from({ length: n }, (_, i) => ({
      x: w * (.04 + .92 * l / (LAYERS.length - 1)) + (Math.random() - .5) * w * .05,
      y: h * (.06 + .88 * (i + .5) / n) + (Math.random() - .5) * h * .05,
      phase: Math.random() * 6.28
    })));
    edges = [];
    for (let l = 0; l < net.length - 1; l++)
      for (const a of net[l])
        for (const b of net[l + 1])
          if (Math.random() < .3) edges.push({ a, b, l, weight: .3 + Math.random() * .7 });
  }

  // Place the training panel and detections only where they don't cover content
  function layoutExtras() {
    panel = null;
    spots = [];
    if (!home || w <= 860) return;
    const intro = document.querySelector('.intro').getBoundingClientRect();
    const socials = document.querySelector('.socials').getBoundingClientRect();
    const orbit = document.querySelector('.orbit').getBoundingClientRect();
    if (h - socials.bottom > 175) panel = { x: intro.left, y: h - 160, w: 360, h: 118 };
    if (intro.top > 135) spots.push({ x: intro.left + 45, y: 72, type: 'galaxy', label: 'spiral galaxy', score: .97 });
    if (intro.top > 135) spots.push({ x: intro.left + 285, y: 82, type: 'planet', label: 'exoplanet', score: .94 });
    if (h - orbit.bottom > 100) spots.push({ x: orbit.left + orbit.width / 2, y: h - 92, type: 'hole', label: 'black hole', score: .91 });
  }

  // One training cycle: forward pass (left to right), then backpropagation
  function drawNetwork(t) {
    const p = (t % CYCLE) / CYCLE;
    const forward = p < .6;
    const front = (forward ? p / .6 : 1 - (p - .6) / .4) * (LAYERS.length - 1);
    const rgb = forward ? '110,231,255' : '255,138,190';
    const dim = w <= 860 ? .55 : 1;

    for (const e of edges) {
      const q = front - e.l;
      const live = q >= 0 && q <= 1;
      ctx.strokeStyle = live ? `rgba(${rgb},${.28 * e.weight * dim})` : `rgba(140,150,230,${.075 * dim})`;
      ctx.lineWidth = live ? 1.1 : .6;
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.lineTo(e.b.x, e.b.y);
      ctx.stroke();
      if (live && e.weight > .55) {
        ctx.fillStyle = `rgba(${rgb},${.85 * dim})`;
        ctx.beginPath();
        ctx.arc(e.a.x + (e.b.x - e.a.x) * q, e.a.y + (e.b.y - e.a.y) * q, 1.7, 0, 6.29);
        ctx.fill();
      }
    }
    net.forEach((layer, l) => layer.forEach(n => {
      const near = mouse.on ? Math.max(0, 1 - Math.hypot(n.x - mouse.x, n.y - mouse.y) / 180) : 0;
      const glow = Math.min(1, Math.max(0, 1 - Math.abs(front - l) * 1.6) * (.6 + .4 * Math.sin(n.phase + t * .004)) + near);
      ctx.fillStyle = `rgba(${rgb},${glow * .22 * dim})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 5 + glow * 9, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#080c1f';
      ctx.strokeStyle = `rgba(${glow > .15 ? rgb : '150,160,240'},${(.35 + glow * .65) * dim})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 4.5, 0, 6.29);
      ctx.fill();
      ctx.stroke();
    }));
  }

  function text(str, x, y, color, size = 11) {
    ctx.fillStyle = color;
    ctx.font = `${size}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.fillText(str, x, y);
  }

  // Cosmic objects that get scanned, boxed and classified
  function drawDetections(t) {
    spots.forEach((s, i) => {
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.type === 'galaxy') {
        ctx.rotate(t * .0001);
        for (let k = 0; k < 90; k++) {
          const r = 2 + (k % 45) * .55;
          const a = r * .17 + (k < 45 ? 0 : Math.PI);
          ctx.fillStyle = `rgba(190,200,255,${1 - r / 32})`;
          ctx.fillRect(Math.cos(a) * r + Math.sin(k * 7) * 2, Math.sin(a) * r * .65 + Math.cos(k * 5) * 2, 1.8, 1.8);
        }
      } else if (s.type === 'planet') {
        ctx.fillStyle = '#ffcf87';
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#17143d';
        ctx.beginPath(); ctx.arc(Math.sin(t * .0007) * 24, 3, 5, 0, 6.29); ctx.fill();
      } else {
        ctx.strokeStyle = '#ffad66';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(0, 0, 28, 8, -.2, 0, 6.29); ctx.stroke();
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.29); ctx.fill();
        ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.restore();

      const p = still ? .7 : ((t + i * 2100) % 6300) / 6300;
      const grow = Math.min(1, p / .2);
      const half = 34 + (1 - grow) * 18;
      ctx.strokeStyle = `rgba(110,231,255,${.3 + .6 * grow})`;
      ctx.lineWidth = 1.5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(s.x + sx * half, s.y + sy * (half - 10));
        ctx.lineTo(s.x + sx * half, s.y + sy * half);
        ctx.lineTo(s.x + sx * (half - 10), s.y + sy * half);
        ctx.stroke();
      }
      if (p < .35) {
        const y = s.y - half + (p / .35) * half * 2;
        ctx.beginPath(); ctx.moveTo(s.x - half, y); ctx.lineTo(s.x + half, y); ctx.stroke();
        text('classifying...', s.x + 46, s.y + 4, '#a7b0cc');
      } else {
        text(s.label, s.x + 46, s.y - 2, '#6ee7ff', 12);
        text(`p = ${(s.score * Math.min(1, .6 + (p - .35) * 2)).toFixed(2)}`, s.x + 46, s.y + 14, '#a7b0cc');
      }
    });
  }

  // A model learning to fit an exoplanet transit light curve
  function drawTraining(t) {
    if (!panel) return;
    const p = Math.min(1, (t % CYCLE) / CYCLE / .85);
    const fit = 1 - Math.exp(-5 * p);
    const { x, y } = panel;
    ctx.fillStyle = 'rgba(10,15,36,.78)';
    ctx.strokeStyle = 'rgba(167,139,250,.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(x, y, panel.w, panel.h);
    ctx.fill();
    ctx.stroke();
    text('training: transit light curve', x + 12, y + 19, '#eef2ff');
    text(`epoch ${String(Math.round(p * 100)).padStart(3, '0')}   loss ${(.02 + .9 * Math.exp(-4.5 * p)).toFixed(3)}`, x + 12, y + 36, '#a7b0cc');

    const dip = u => 1 / (1 + Math.exp((Math.abs(u - .5) - .17) * 45));
    const left = x + 12, width = panel.w - 24, top = y + 56;
    ctx.fillStyle = 'rgba(255,220,180,.85)';
    for (let k = 0; k < 70; k++) {
      const u = k / 69;
      ctx.fillRect(left + u * width, top + dip(u) * 40 + Math.sin(k * 91.7) * 4, 2, 2);
    }
    ctx.strokeStyle = '#6ee7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k <= 100; k++) {
      const u = k / 100;
      const guess = 20 + Math.sin(u * 14 + p * 9) * 14;
      const v = top + guess * (1 - fit) + dip(u) * 40 * fit;
      k ? ctx.lineTo(left + u * width, v) : ctx.moveTo(left, v);
    }
    ctx.stroke();
  }

  // Apparent position of a star behind a point lens:
  // theta = (beta + sqrt(beta^2 + 4 thetaE^2)) / 2
  function lens(x, y) {
    if (mouse.strength < .01) return [x, y];
    const dx = x - mouse.x, dy = y - mouse.y;
    const beta = Math.hypot(dx, dy) || .001;
    const thetaE = EINSTEIN_RADIUS * mouse.strength;
    const theta = (beta + Math.sqrt(beta * beta + 4 * thetaE * thetaE)) / 2;
    return [mouse.x + dx / beta * theta, mouse.y + dy / beta * theta];
  }

  // Expanding ripples push stars as they pass
  function ripple(x, y) {
    let ox = 0, oy = 0;
    for (const wv of waves) {
      const dx = x - wv.x, dy = y - wv.y;
      const d = Math.hypot(dx, dy) || .001;
      const gap = d - wv.radius;
      if (Math.abs(gap) < 50) {
        const push = Math.sin(gap / 50 * Math.PI) * 14 * wv.life;
        ox += dx / d * push;
        oy += dy / d * push;
      }
    }
    return [x + ox, y + oy];
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    mouse.strength += ((mouse.on ? 1 : 0) - mouse.strength) * .06;
    const near = [];
    drawNetwork(t);

    for (const s of stars) {
      if (!still) {
        s.x = (s.x + s.vx + w) % w;
        s.y = (s.y + s.vy + h) % h;
      }
      const [rx, ry] = ripple(s.x, s.y);
      const [x, y] = lens(rx, ry);
      const alpha = .55 + .35 * Math.sin(t * .0015 + s.phase);
      const d = Math.hypot(x - mouse.x, y - mouse.y);

      ctx.fillStyle = ctx.strokeStyle = `rgba(${s.color},${alpha})`;
      ctx.beginPath();
      if (mouse.strength > .1 && d < EINSTEIN_RADIUS * 1.8) {
        // Stretch stars into arcs around the lens
        const angle = Math.atan2(y - mouse.y, x - mouse.x);
        const span = Math.min(.5, (EINSTEIN_RADIUS * 1.8 - d) / 220) * mouse.strength;
        ctx.lineWidth = s.r * 1.4;
        ctx.lineCap = 'round';
        ctx.arc(mouse.x, mouse.y, d, angle - span, angle + span);
        ctx.stroke();
      } else {
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (mouse.on && d < NETWORK_RADIUS) near.push({ x, y, fade: 1 - d / NETWORK_RADIUS });
    }

    // Network links, with signals travelling along some of them
    ctx.lineWidth = .7;
    for (let i = 0; i < near.length; i++) {
      for (let j = i + 1; j < near.length; j++) {
        const a = near[i], b = near[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > LINK_DISTANCE) continue;
        const o = (1 - d / LINK_DISTANCE) * Math.min(a.fade, b.fade) * 1.6;
        ctx.strokeStyle = `rgba(110,231,255,${Math.min(o, .7)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if ((i + j) % 7 === 0) {
          const p = (t * .0007 + i * .13) % 1;
          ctx.fillStyle = `rgba(167,139,250,${Math.min(o * 2, 1)})`;
          ctx.beginPath();
          ctx.arc(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    for (const wv of waves) {
      ctx.strokeStyle = `rgba(167,139,250,${wv.life * .5})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(wv.x, wv.y, wv.radius, 0, Math.PI * 2);
      ctx.stroke();
      wv.radius += 5;
      wv.life -= .01;
    }
    waves = waves.filter(wv => wv.life > 0);

    drawDetections(t);
    drawTraining(t);

    if (!still) requestAnimationFrame(draw);
  }

  function move(e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.on = !still;
  }
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerdown', e => {
    move(e);
    if (!still) waves.push({ x: e.clientX, y: e.clientY, radius: 0, life: 1 });
  });
  window.addEventListener('pointerup', e => { if (e.pointerType === 'touch') mouse.on = false; });
  window.addEventListener('pointercancel', () => mouse.on = false);
  document.documentElement.addEventListener('pointerleave', () => mouse.on = false);
  window.addEventListener('resize', resize);
  window.addEventListener('load', () => { layoutExtras(); if (still) draw(CYCLE * .7); });
  window.addEventListener('scroll', () => { layoutExtras(); if (still) draw(CYCLE * .7); }, { passive: true });

  resize();
  if (!still) requestAnimationFrame(draw);
})();
