// Interactive sky: gravitational lensing + a neural network of stars
(() => {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // EDIT: tune the effect here
  const EINSTEIN_RADIUS = 80;   // lens strength in pixels
  const NETWORK_RADIUS = 230;   // how far the network reaches from the cursor
  const LINK_DISTANCE = 105;    // longest connection between two stars
  const STAR_DENSITY = 4200;    // smaller number = more stars

  // EDIT: neurons that activate near the cursor
  const LAYERS = [5, 8, 10, 10, 8, 4];  // neurons in each layer
  const ACTIVATION_RADIUS = 200;        // how close the cursor must be, in pixels

  let w, h, stars = [], waves = [], net = [], edges = [];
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
    if (still) draw(0);
  }

  function buildNetwork() {
    net = LAYERS.map((n, l) => Array.from({ length: n }, (_, i) => ({
      x: w * (.04 + .92 * l / (LAYERS.length - 1)) + (Math.random() - .5) * w * .05,
      y: h * (.06 + .88 * (i + .5) / n) + (Math.random() - .5) * h * .05,
      glow: 0
    })));
    edges = [];
    for (let l = 0; l < net.length - 1; l++)
      for (const a of net[l])
        for (const b of net[l + 1])
          if (Math.random() < .3) edges.push({ a, b, offset: Math.random() });
  }

  function drawNeurons(t) {
    const nodes = net.flat();
    for (const n of nodes) {
      const target = mouse.on ? Math.max(0, 1 - Math.hypot(n.x - mouse.x, n.y - mouse.y) / ACTIVATION_RADIUS) : 0;
      n.glow += (target - n.glow) * .1;  // fade in and out smoothly
    }
    // Connections, with signals firing from activated neurons
    for (const e of edges) {
      const g = Math.max(e.a.glow, e.b.glow);
      ctx.strokeStyle = g > .05 ? `rgba(110,231,255,${.07 + g * .5})` : 'rgba(140,150,230,.07)';
      ctx.lineWidth = .6 + g;
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.lineTo(e.b.x, e.b.y);
      ctx.stroke();
      if (g > .15) {
        const p = (t * .0008 + e.offset) % 1;
        ctx.fillStyle = `rgba(190,170,255,${Math.min(1, g * 1.5)})`;
        ctx.beginPath();
        ctx.arc(e.a.x + (e.b.x - e.a.x) * p, e.a.y + (e.b.y - e.a.y) * p, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const n of nodes) {
      ctx.fillStyle = `rgba(110,231,255,${n.glow * .3})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 5 + n.glow * 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#080c1f';
      ctx.strokeStyle = n.glow > .1 ? `rgba(110,231,255,${.4 + n.glow * .6})` : 'rgba(150,160,240,.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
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
    drawNeurons(t);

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

  resize();
  if (!still) requestAnimationFrame(draw);
})();
