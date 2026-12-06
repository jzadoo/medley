/* Me(dley) — interactions */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (a, b, v) => Math.max(a, Math.min(b, v));
  gsap.registerPlugin(ScrollTrigger);

  // always start at the top (no scroll restore, no #hash jump)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);

  /* ---------------- smooth scroll ---------------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollToTarget = (t) => {
    if (lenis) lenis.scrollTo(t, { duration: 1.6 });
    else if (t === 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    else t.scrollIntoView({ behavior: 'smooth' });
  };
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const t = id === '#top' ? 0 : $(id);
    if (t === null) return;
    e.preventDefault();
    scrollToTarget(t);
  }));

  /* ---------------- scissors cursor ---------------- */
  if (fine) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('.cursor'), svg = $('svg', cur), label = $('.cursor-label');
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y, lx = x, ang = 0;
    addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; cur.style.opacity = 1; });
    document.addEventListener('mouseleave', () => { cur.style.opacity = 0; });
    gsap.ticker.add(() => {
      cx += (x - cx) * 0.4; cy += (y - cy) * 0.4;
      const vx = x - lx; lx = x;
      ang += (clamp(-28, 28, -vx * 1.4) - ang) * 0.12;
      cur.style.transform = `translate(${cx}px, ${cy}px)`;
      svg.style.transform = `translate(-52px, -28px) rotate(${ang}deg)`;
    });
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('a, button, label, input, [data-cursor], .sticker');
      cur.classList.toggle('is-hover', !!t);
      const txt = (t && t.dataset.cursor) || '';
      label.textContent = txt;
      cur.classList.toggle('has-label', !!txt);
    });
    addEventListener('pointerdown', () => cur.classList.add('snip'));
    addEventListener('pointerup', () => setTimeout(() => cur.classList.remove('snip'), 90));
  }

  /* ---------------- progress cut line ---------------- */
  const snipEl = $('.progress-snip'), cutEl = $('.progress-cut');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (s) => { const p = (s.progress * 100).toFixed(2) + '%'; snipEl.style.left = p; cutEl.style.width = p; },
  });

  /* ================= HERO: physics letters ================= */
  const LETTERS = [
    { n: 'M', w: 147, h: 137, x: -1, y: 15 }, { n: 'e', w: 81, h: 98, x: 147, y: 46 },
    { n: 'lp', w: 65, h: 172, x: 232, y: -1 }, { n: 'd', w: 97, h: 117, x: 284, y: 24 },
    { n: 'l', w: 49, h: 133, x: 374, y: 7 }, { n: 'e2', w: 86, h: 90, x: 426, y: 53 },
    { n: 'y', w: 90, h: 120, x: 508, y: 60 }, { n: 'rp', w: 69, h: 159, x: 582, y: 10 },
  ];
  const LOGO_W = 651, LOGO_H = 180;
  const FLOOR = 0.7; // the dashed cut line is the floor (keep in sync with --floor in CSS)

  const hero = (() => {
    const stage = $('.hero-stage');
    const lettersEl = $('.hero-letters');
    const scraps = $$('.hero-pieces > *');
    const tidyBtn = $('.pill-tidy');
    const hint = $('.hero-hint');
    const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Query, Events } = Matter;

    const engine = Engine.create();
    engine.gravity.y = 1.1;
    const world = engine.world;
    let W = 0, H = 0, s = 1, walls = [], items = [], letters = [], running = true, t0 = performance.now();

    const imgs = LETTERS.map((m) => {
      const img = new Image();
      img.src = `assets/letters/${m.n}.png`; img.alt = ''; img.draggable = false;
      lettersEl.appendChild(img);
      return img;
    });

    function home(m) {
      const ox = W / 2 - (LOGO_W * s) / 2, oy = H * 0.37 - (LOGO_H * s) / 2;
      return { x: ox + (m.x + m.w / 2) * s, y: oy + (m.y + m.h / 2) * s };
    }

    function build() {
      Composite.clear(world, false, true);
      W = stage.clientWidth; H = stage.clientHeight;
      s = Math.min((W * (W < 700 ? 0.86 : 0.56)) / LOGO_W, (H * 0.26) / LOGO_H, 1.4);
      hint.style.top = H * 0.37 - (LOGO_H * s) / 2 - 46 + 'px';
      const th = 200;
      walls = [
        Bodies.rectangle(W / 2, H * FLOOR + th / 2, W * 3, th, { isStatic: true }),
        Bodies.rectangle(-th / 2, H / 2 - 1000, th, H + 2000, { isStatic: true }),
        Bodies.rectangle(W + th / 2, H / 2 - 1000, th, H + 2000, { isStatic: true }),
        Bodies.rectangle(W / 2, -2400, W * 3, th, { isStatic: true }),
      ];
      Composite.add(world, walls);
      items = []; letters = [];

      LETTERS.forEach((m, i) => {
        const el = imgs[i];
        const w = m.w * s, h = m.h * s;
        el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.visibility = 'visible';
        const p = home(m);
        const body = Bodies.rectangle(p.x, p.y, w * 0.86, h * 0.9, {
          chamfer: { radius: Math.min(w, h) * 0.2 }, restitution: 0.3, friction: 0.5, frictionAir: 0.012, density: 0.0018,
        });
        Body.setStatic(body, true);
        const it = { el, body, w, h, m, i, letter: true, dropped: false };
        items.push(it); letters.push(it);
        Composite.add(world, body);
      });

      const k = W < 700 ? 0.7 : 1;
      scraps.forEach((el, i) => {
        if (W < 700 && i >= 7) { el.style.visibility = 'hidden'; return; }
        if (el.dataset.w) el.style.setProperty('--w', el.dataset.w * k + 'px');
        el.style.visibility = 'visible';
        const w = el.offsetWidth, h = el.offsetHeight;
        const side = i % 2 ? 0.92 : 0.08;
        const x = clamp(w / 2 + 4, W - w / 2 - 4, W * side + (Math.random() - 0.5) * W * 0.1);
        const body = Bodies.rectangle(x, -160 - i * 140, w, h, {
          chamfer: { radius: Math.min(w, h) * (el.classList.contains('round') ? 0.5 : 0.12) },
          restitution: 0.25, friction: 0.6, frictionAir: 0.02, density: 0.001, angle: (Math.random() - 0.5) * 0.8,
        });
        items.push({ el, body, w, h });
        Composite.add(world, body);
      });
      Composite.add(world, mc);
      sync();
    }

    function sync() {
      for (const o of items) {
        const { x, y } = o.body.position;
        o.el.style.transform = `translate(${x - o.w / 2}px, ${y - o.h / 2}px) rotate(${o.body.angle}rad)`;
      }
    }

    // mouse
    const mouse = Mouse.create(stage);
    ['mousewheel', 'DOMMouseScroll', 'wheel'].forEach((ev) => stage.removeEventListener(ev, mouse.mousewheel));
    ['touchstart', 'touchmove', 'touchend'].forEach((ev) => {
      stage.removeEventListener(ev, ev === 'touchstart' ? mouse.mousedown : ev === 'touchmove' ? mouse.mousemove : mouse.mouseup);
    });
    addEventListener('mouseup', (e) => mouse.mouseup(e));
    const mc = MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.2, damping: 0.12, render: { visible: false } } });

    function drop(it, kick = 0) {
      if (!it.dropped) {
        it.dropped = true;
        Body.setStatic(it.body, false);
        Body.setVelocity(it.body, { x: (Math.random() - 0.5) * 6 + kick, y: -4 - Math.random() * 3 });
        Body.setAngularVelocity(it.body, (Math.random() - 0.5) * 0.15);
      }
      tidyBtn.classList.add('show');
      hint.style.opacity = 0;
    }

    Events.on(mc, 'mousedown', () => {
      const hit = Query.point(letters.map((l) => l.body), mouse.position)[0];
      if (hit) drop(letters.find((l) => l.body === hit));
      else poke(mouse.position);
    });
    // touch: tap a letter to drop it
    stage.addEventListener('touchstart', (e) => {
      const r = stage.getBoundingClientRect(), t = e.touches[0];
      const p = { x: t.clientX - r.left, y: t.clientY - r.top };
      const hit = Query.point(letters.map((l) => l.body), p)[0];
      if (hit) drop(letters.find((l) => l.body === hit));
      else poke(p);
    }, { passive: true });

    function poke(p) {
      for (const o of items) {
        if (o.body.isStatic) continue;
        const dx = o.body.position.x - p.x, dy = o.body.position.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 260) {
          const f = (1 - d / 260) * 0.06 * o.body.mass;
          Body.applyForce(o.body, o.body.position, { x: (dx / (d || 1)) * f, y: (dy / (d || 1)) * f - f * 0.6 });
        }
      }
    }

    tidyBtn.addEventListener('click', () => {
      letters.forEach((it, i) => {
        const from = { x: it.body.position.x, y: it.body.position.y, a: it.body.angle };
        const to = home(it.m);
        Body.setStatic(it.body, true);
        it.tidying = true;
        const target = Math.round(from.a / (Math.PI * 2)) * Math.PI * 2;
        gsap.to(from, {
          x: to.x, y: to.y, a: target, duration: 0.9, delay: i * 0.05, ease: 'back.out(1.4)',
          onUpdate: () => { Body.setPosition(it.body, { x: from.x, y: from.y }); Body.setAngle(it.body, from.a); },
          onComplete: () => { it.tidying = false; it.dropped = false; Body.setAngle(it.body, 0); },
        });
      });
      tidyBtn.classList.remove('show');
    });

    gsap.ticker.add(() => {
      if (!running) return;
      const t = (performance.now() - t0) / 1000;
      for (const it of letters) {
        if (it.dropped || it.tidying) continue;
        const p = home(it.m);
        Body.setPosition(it.body, { x: p.x, y: p.y + Math.sin(t * 1.6 + it.i * 0.7) * 5 });
        Body.setAngle(it.body, Math.sin(t * 1.1 + it.i) * 0.03);
      }
      Engine.update(engine, 1000 / 60);
      sync();
    });

    let rT;
    addEventListener('resize', () => {
      clearTimeout(rT);
      rT = setTimeout(() => { if (Math.abs(stage.clientWidth - W) > 40 || Math.abs(stage.clientHeight - H) > 120) build(); }, 250);
    });

    // intro: letters pop in one by one
    function intro() {
      build();
      letters.forEach((it) => { it.el.style.opacity = 0; });
      gsap.fromTo(letters.map((l) => l.el), { opacity: 0, scale: 0.4 }, {
        opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', stagger: 0.07, delay: 0.15,
        onUpdate() {}, clearProps: 'scale',
      });
    }
    return { intro, setRunning: (v) => { running = v; } };
  })();

  /* hero → cut */
  (() => {
    const reveal = $('.hero-reveal');
    const N = 28;
    const jitter = Array.from({ length: N + 1 }, (_, i) => (i % 2 ? 1 : -1) * (0.4 + Math.random() * 0.9));
    const setClip = (p) => {
      if (p <= 0.001) { reveal.style.clipPath = 'polygon(0 101%, 100% 101%, 100% 101%, 0 101%)'; return; }
      const base = 100 - 100 * p;
      const pts = [];
      for (let i = 0; i <= N; i++) pts.push(`${(i / N) * 100}% ${clamp(0, 100, base + jitter[i] * (1 - p * 0.6))}%`);
      reveal.style.clipPath = `polygon(${pts.join(',')}, 100% 100%, 0% 100%)`;
    };
    setClip(0);
    const proxy = { p: 0 };
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: '.hero', start: 'top top', end: '+=140%', scrub: 0.6, pin: true, anticipatePin: 1,
      },
    });
    tl.to('.cutline-label', { opacity: 0, duration: 0.08 }, 0)
      .to('.cutline-scissors', { left: '100%', ease: 'none', duration: 0.5 }, 0)
      .to('.cutline-gap', { width: '100%', ease: 'none', duration: 0.5 }, 0)
      .to('.hero-bottom', { y: -60, opacity: 0, duration: 0.3 }, 0.25)
      .to('.hero-hint', { opacity: 0, duration: 0.1 }, 0)
      .to(proxy, { p: 1, duration: 0.5, ease: 'power2.in', onUpdate: () => setClip(proxy.p) }, 0.48);
  })();

  ScrollTrigger.create({ trigger: '.story', start: 'top top', onToggle: (st) => hero.setRunning(!st.isActive), onLeaveBack: () => hero.setRunning(true) });

  /* ================= STORY: scatter → bundle ================= */
  (() => {
    const frags = $$('.frag');
    const spots = [
      [4, 10, -8], [24, 5, 6], [47, 3, -4], [70, 7, 8], [87, 20, -6], [86, 50, 5], [76, 76, -7], [55, 84, 9],
      [24, 66, -5], [7, 68, 7], [2, 40, -10], [17, 28, 4], [64, 24, -9], [91, 82, 6], [36, 20, 8], [40, 64, -3],
    ];
    frags.forEach((f, i) => {
      const [l, t, r] = spots[i % spots.length];
      gsap.set(f, { left: l + '%', top: t + '%', rotation: r });
      f.dataset.depth = (0.4 + Math.random() * 1.2).toFixed(2);
    });

    // mouse parallax (independent from GSAP transforms via CSS translate)
    if (fine) {
      const field = $('.scatter');
      field.addEventListener('pointermove', (e) => {
        const r = field.getBoundingClientRect();
        const mx = (e.clientX - r.left) / r.width - 0.5, my = (e.clientY - r.top) / r.height - 0.5;
        frags.forEach((f) => { const d = +f.dataset.depth; f.style.translate = `${-mx * 30 * d}px ${-my * 24 * d}px`; });
      });
    }

    const lp = $('.scatter-paren.lp'), rp = $('.scatter-paren.rp');
    gsap.set([lp, rp], { left: '50%', top: '58%', yPercent: -50, opacity: 0 });
    gsap.set(lp, { x: () => -innerWidth * 0.7 });
    gsap.set(rp, { x: () => innerWidth * 0.7 });
    gsap.set('.scatter-t2', { yPercent: 30 });

    const tl = gsap.timeline({
      scrollTrigger: { trigger: '.scatter', start: 'top top', end: '+=190%', scrub: 0.8, pin: true, anticipatePin: 1, invalidateOnRefresh: true },
    });
    tl.to({}, { duration: 0.12 });
    frags.forEach((f, i) => {
      tl.to(f, {
        x: () => innerWidth * 0.5 - (f.offsetLeft + f.offsetWidth / 2) + (Math.random() - 0.5) * innerWidth * 0.16,
        y: () => innerHeight * 0.58 - (f.offsetTop + f.offsetHeight / 2) + (Math.random() - 0.5) * innerHeight * 0.2,
        rotation: () => (Math.random() - 0.5) * 40,
        scale: 0.62,
        duration: 0.42,
        ease: 'power2.inOut',
      }, 0.12 + (i % 8) * 0.012);
    });
    tl.to('.scatter-t1', { opacity: 0, yPercent: -30, duration: 0.18 }, 0.22)
      .to('.scatter-foot', { opacity: 0, duration: 0.1 }, 0.2)
      .to('.scatter-t2', { opacity: 1, yPercent: 0, duration: 0.2 }, 0.5)
      .to(lp, { x: () => -Math.min(innerWidth * 0.26, 420) - lp.offsetWidth, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' }, 0.55)
      .to(rp, { x: () => Math.min(innerWidth * 0.26, 420), opacity: 1, duration: 0.3, ease: 'back.out(1.6)' }, 0.55)
      .to({}, { duration: 0.15 });
  })();

  /* ================= SWAP: Me( ___ ) ================= */
  (() => {
    const word = $('.swap-word'), kind = $('.swap-kind'), input = $('.swap-input');
    const dots = $$('.swap-dots i');
    const line = $('.swap-line');
    const moving = [$('.swap-me'), $('.swap-line .lp'), $('.swap-line .rp')];
    // size of the whole line so any word fits the screen
    const phFor = (n) => Math.min(innerHeight * 0.3, innerWidth * (innerWidth < 700 ? 0.15 : 0.21), (innerWidth * 0.9) / (1.95 + n * 0.42));
    let ph = phFor(4);
    line.style.setProperty('--ph', ph + 'px');
    const PALETTE = [['#82beed', '#fde0cf'], ['#ffc7c9', '#35b27a'], ['#d1f367', '#7262d6'], ['#a498e8', '#faef80'], ['#8fdcb4', '#392f2d'], ['#392f2d', '#ffffff']];
    const STAGES = [
      { w: 'dley', bg: '#392f2d', fg: '#ffffff', k: 'a medley of everything you are' },
      { w: 'trip', bg: '#82beed', fg: '#fde0cf', k: 'a story with an end → fold-out' },
      { w: 'friend', bg: '#ffc7c9', fg: '#35b27a', k: 'a story that never ends → ring binder' },
      { w: 'exhibition', bg: '#d1f367', fg: '#7262d6', k: 'a bundle that keeps stacking → pocket folder' },
      { w: 'music', bg: '#a498e8', fg: '#faef80', k: 'a year, in data → poster' },
    ];
    let cur = '', stage = -1, typed = false;

    const chip = (ch, s, i) => {
      const c = document.createElement('span');
      c.className = 'chip';
      c.textContent = ch === ' ' ? '\u00a0' : ch;
      const [bg, fg] = s ? [s.bg, s.fg] : PALETTE[i % PALETTE.length];
      c.style.background = bg; c.style.color = fg;
      c.style.setProperty('--r', ((Math.random() - 0.5) * 14).toFixed(1) + 'deg');
      return c;
    };

    function setWord(text, style, mode) {
      const old = [...word.children].filter((c) => !c.classList.contains('leaving'));
      let keep = 0;
      if (mode === 'type') while (keep < old.length && keep < text.length && old[keep].dataset.ch === text[keep]) keep++;
      const before = moving.map((e) => e.getBoundingClientRect().left);
      gsap.killTweensOf(line); gsap.set(line, { scale: 1 });
      const newPh = phFor(text.length), ratio = ph / newPh;
      old.slice(keep).forEach((c) => {
        const l = c.offsetLeft, t = c.offsetTop;
        c.classList.add('leaving'); c.style.left = l + 'px'; c.style.top = t + 'px';
        gsap.to(c, { y: 140 + Math.random() * 90, x: (Math.random() - 0.5) * 90, rotation: (Math.random() - 0.5) * 100, opacity: 0, duration: 0.65, ease: 'power2.in', onComplete: () => c.remove() });
      });
      ph = newPh; line.style.setProperty('--ph', ph + 'px');
      const fresh = [...text.slice(keep)].map((ch, i) => { const c = chip(ch, style, keep + i); c.dataset.ch = ch; return c; });
      fresh.forEach((c) => word.appendChild(c));
      moving.forEach((e) => { gsap.killTweensOf(e); gsap.set(e, { x: 0 }); });
      const lr = line.getBoundingClientRect(), cx = lr.left + lr.width / 2;
      moving.forEach((e, i) => {
        const a = e.getBoundingClientRect().left;
        const d = (before[i] - (cx + (a - cx) * ratio)) / ratio;
        if (Math.abs(d) > 0.5) gsap.fromTo(e, { x: d }, { x: 0, duration: 0.65, ease: 'back.out(1.3)' });
      });
      if (Math.abs(ratio - 1) > 0.01) gsap.fromTo(line, { scale: ratio }, { scale: 1, duration: 0.65, ease: 'back.out(1.3)' });
      if (fresh.length) gsap.from(fresh, { y: -90, scale: 0.2, rotation: () => (Math.random() - 0.5) * 70, opacity: 0, duration: 0.55, ease: 'back.out(2.2)', stagger: mode === 'type' ? 0 : 0.06, delay: mode === 'type' ? 0 : 0.12 });
      cur = text;
    }

    function setKind(t) {
      if (kind.textContent === t) return;
      gsap.to(kind, { opacity: 0, y: -8, duration: 0.15, onComplete: () => { kind.textContent = t; gsap.fromTo(kind, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3 }); } });
    }

    function goStage(i) {
      if (i === stage) return;
      stage = i;
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
      if (typed) return;
      setWord(STAGES[i].w, STAGES[i], 'swap');
      setKind(STAGES[i].k);
    }
    goStage(0);
    addEventListener('resize', () => { ph = phFor(cur.length); line.style.setProperty('--ph', ph + 'px'); });

    ScrollTrigger.create({
      trigger: '.swap-pin', start: 'top top', end: '+=260%', pin: true, anticipatePin: 1,
      onUpdate: (st) => goStage(Math.min(STAGES.length - 1, Math.floor(st.progress * STAGES.length * 0.999))),
    });

    input.addEventListener('input', () => {
      const v = input.value.toLowerCase().slice(0, 12);
      if (v.trim()) {
        typed = true;
        setWord(v, null, 'type');
        setKind('whatever you collect — it is still you.');
      } else {
        typed = false;
        const s = STAGES[Math.max(0, stage)];
        setWord(s.w, s, 'swap'); setKind(s.k);
      }
    });
  })();

  /* ================= MANIFESTO ================= */
  gsap.from('.manifesto-title', {
    y: 60, opacity: 0, duration: 1, ease: 'power3.out',
    scrollTrigger: { trigger: '.manifesto-title', start: 'top 80%' },
  });
  $$('.edits li').forEach((li) => {
    gsap.timeline({ scrollTrigger: { trigger: li, start: 'top 82%' } })
      .to(li, { '--strike': 1, duration: 0.45, ease: 'power2.inOut' })
      .to(li, { '--write': 1, duration: 0.9, ease: 'power1.inOut' }, '+=0.05');
  });

  /* ================= RITUAL ================= */
  (() => {
    const steps = $$('.ritual-steps li');
    const setStep = (p) => {
      const k = p < 0.12 ? 0 : p < 0.38 ? 1 : p < 0.64 ? 2 : 3;
      steps.forEach((li, i) => li.classList.toggle('on', i === k));
    };
    setStep(0);
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: '.ritual-pin', start: 'top top', end: '+=170%', scrub: 0.6, pin: true, anticipatePin: 1,
        onUpdate: (st) => setStep(st.progress),
      },
    });
    tl.from('.draft', { y: 80, rotation: 6, opacity: 0, duration: 0.12 }, 0)
      .to('.draft-out .x', { scale: 1, opacity: 1, duration: 0.06, ease: 'back.out(3)' }, 0.16)
      .to('.draft-out', { y: 40, rotation: -10, opacity: 0.25, scale: 0.88, filter: 'grayscale(1)', duration: 0.12 }, 0.22)
      .to('.draft-sentence .strike', { scaleX: 1, duration: 0.1, ease: 'none' }, 0.4)
      .to('.draft-sentence .ai-says', { opacity: 0.45, duration: 0.05 }, 0.45)
      .to('.draft-hand', { clipPath: 'inset(0 0% 0 0)', duration: 0.14, ease: 'none' }, 0.5)
      .to('.draft-approve', { backgroundColor: '#e2475b', scale: 1.08, duration: 0.05 }, 0.7)
      .to('.stamp', { opacity: 0.92, scale: 1, duration: 0.08, ease: 'back.out(2.5)' }, 0.74)
      .to('.draft', { rotation: -1, duration: 0.08 }, 0.76)
      .to({}, { duration: 0.15 });
  })();

  /* ================= SHORTS: deck + lightbox ================= */
  (() => {
    const cards = $$('.sf');
    const io = new IntersectionObserver((ents) => ents.forEach((e) => {
      const v = $('video', e.target);
      if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
    }), { threshold: 0.2 });
    cards.forEach((c) => io.observe(c));

    if (innerWidth > 760) {
      const deck = $('.deck');
      const rots = [-14, 9, -6, 16];
      gsap.timeline({ scrollTrigger: { trigger: '.shorts-pin', start: 'top top', end: '+=90%', scrub: 0.6, pin: true, anticipatePin: 1, invalidateOnRefresh: true } })
        .fromTo('.shorts-title', { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25 }, 0)
        .fromTo(cards, {
          x: (i, el) => deck.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2) + (i - 1.5) * 14,
          y: (i) => 40 + i * 6, rotation: (i) => rots[i], scale: 0.86,
        }, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.75, ease: 'power2.inOut' }, 0.05)
        .fromTo('.shorts-hint', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.15 }, 0.75)
        .to({}, { duration: 0.1 });
    }

    const lb = $('.lightbox'), lbv = $('video', lb), frame = $('.lb-frame'), cap = $('.lb-cap');
    const filmV = $('.film-video'), filmBtn = $('.film-sound');
    const META = {
      trip: ['#82beed', '(trip) — a story with an end'], friend: ['#ffc7c9', '(friend) — a story that never ends'],
      exhibition: ['#c7df5c', '(exhibition) — a bundle that keeps stacking'], music: ['#a498e8', '(music) — a year, in data'],
    };
    function open(k) {
      const [bg, text] = META[k];
      frame.style.setProperty('--bg', bg); cap.textContent = text;
      lbv.src = `assets/video/${k}.mp4`; lbv.muted = false;
      filmV.muted = true; filmV.pause(); filmBtn.classList.remove('on'); filmBtn.firstChild.textContent = 'sound off';
      lb.hidden = false;
      if (lenis) lenis.stop();
      lbv.play().catch(() => { lbv.muted = true; lbv.play().catch(() => {}); });
      gsap.fromTo(frame, { scale: 0.75, rotation: -5, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.6)' });
    }
    function close() {
      lbv.pause(); lb.hidden = true;
      if (lenis) lenis.start();
      if (ScrollTrigger.isInViewport(filmV)) filmV.play().catch(() => {});
    }
    $$('.sf, .watch').forEach((el) => el.addEventListener('click', () => open(el.dataset.v)));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.closest('.lb-close')) close(); });
    lbv.addEventListener('click', () => { if (lbv.paused) lbv.play(); else lbv.pause(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lb.hidden) close(); });
  })();

  /* ================= BUNDLES ================= */
  gsap.from('.kind', {
    y: 80, opacity: 0, rotation: () => (Math.random() - 0.5) * 20, duration: 0.8, stagger: 0.08, ease: 'back.out(1.6)',
    scrollTrigger: { trigger: '.kinds', start: 'top 85%' },
  });

  function makeFold(el) {
    const n = +el.dataset.n, ratio = +el.dataset.ratio, src = el.dataset.src;
    const axisX = el.classList.contains('fold-x');
    const root = document.createElement('div'); root.className = 'fold-root'; el.appendChild(root);
    const panels = [];
    let parent = root;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div');
      p.className = 'fold-panel' + (i ? ' child' : '');
      p.style.backgroundImage = `url(${src})`;
      const sh = document.createElement('div'); sh.className = 'shade'; p.appendChild(sh);
      parent.appendChild(p); panels.push(p); parent = p;
    }
    let W = 0, H = 0, deg = 80;
    const size = () => {
      W = el.clientWidth; H = W / ratio;
      el.style.height = H + 'px'; root.style.width = W + 'px'; root.style.height = H + 'px';
      panels.forEach((p, i) => {
        p.style.backgroundSize = `${W}px ${H}px`;
        if (axisX) { p.style.width = W / n + 'px'; p.style.height = H + 'px'; p.style.backgroundPosition = `${(-i * W) / n}px 0`; }
        else { p.style.width = W + 'px'; p.style.height = H / n + 'px'; p.style.backgroundPosition = `0 ${(-i * H) / n}px`; }
      });
    };
    const set = (d) => {
      deg = d;
      const r = (d * Math.PI) / 180;
      panels.forEach((p, i) => {
        const a = i === 0 ? d : i % 2 ? -2 * d : 2 * d;
        p.style.transform = axisX ? `rotateY(${a}deg)` : `rotateX(${-a}deg)`;
        p.firstChild.style.opacity = ((i % 2 ? 0.3 : 0.04) * Math.sin(r)).toFixed(3);
      });
      const shrink = ((axisX ? W : H) * (1 - Math.cos(r))) / 2;
      root.style.transform = axisX ? `translateX(${shrink}px)` : `translateY(${shrink}px)`;
    };
    size(); set(deg);
    addEventListener('resize', () => { size(); set(deg); });
    return { set, get deg() { return deg; } };
  }

  // "living paper": a looping video of the same object, aligned on top of the still image.
  // box = where the video sits relative to the still (percent of its width/height).
  function addLive(host, still, src, box, maskSrc) {
    const v = document.createElement('video');
    if (maskSrc) {
      // show the video only inside the object's cut-out shape (hides any off-white video background)
      const ms = `${(10000 / box.width).toFixed(3)}% ${(10000 / box.height).toFixed(3)}%`;
      const mp = `${((-box.left / (box.width - 100)) * 100).toFixed(3)}% ${((-box.top / (box.height - 100)) * 100).toFixed(3)}%`;
      for (const k of ['maskImage', 'webkitMaskImage']) v.style[k] = `url(${maskSrc})`;
      for (const k of ['maskSize', 'webkitMaskSize']) v.style[k] = ms;
      for (const k of ['maskPosition', 'webkitMaskPosition']) v.style[k] = mp;
      for (const k of ['maskRepeat', 'webkitMaskRepeat']) v.style[k] = 'no-repeat';
    }
    v.className = 'live-paper'; v.src = src; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('aria-hidden', 'true');
    Object.assign(v.style, { left: box.left + '%', top: box.top + '%', width: box.width + '%', height: box.height + '%' });
    host.appendChild(v);
    let on = false, visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (on && visible) v.play().catch(() => {}); else v.pause(); }).observe(host);
    return (want) => {
      if (want === on) return;
      on = want;
      gsap.to(v, { opacity: want ? 1 : 0, duration: 0.7, ease: 'power1.inOut', overwrite: true });
      gsap.to(still, { opacity: want ? 0 : 1, duration: 0.7, ease: 'power1.inOut', overwrite: true });
      if (want) { v.currentTime = 0; if (visible) v.play().catch(() => {}); } else v.pause();
    };
  }

  // trip: unfold, then the paper comes alive
  (() => {
    const el = $('.b-trip .fold');
    const f = makeFold(el);
    const setLive = addLive(el, $('.fold-root', el), 'assets/video/trip-live.mp4', { left: -5.24, top: -85.74, width: 110.47, height: 270.03 }, 'assets/img/trip.webp');
    const o = { d: 82 };
    gsap.timeline({
      scrollTrigger: {
        trigger: '.b-trip .bundle-pin', start: 'top top', end: '+=170%', scrub: 0.7, pin: true, anticipatePin: 1,
        onUpdate: (st) => setLive(st.progress > 0.7),
      },
    })
      .to(o, { d: 0, duration: 0.7, ease: 'power1.inOut', onUpdate: () => f.set(o.d) }, 0.05)
      .to({}, { duration: 0.35 });
  })();

  // friend: pendulum swing
  (() => {
    const wrap = $('.swing-wrap'), sw = $('.swing'), card = $('.new-card');
    let ang = 0, vel = 0, lastX = null, inView = false;
    wrap.addEventListener('pointermove', (e) => { if (lastX !== null) vel += clamp(-3, 3, (e.clientX - lastX) * 0.02); lastX = e.clientX; });
    wrap.addEventListener('pointerleave', () => { lastX = null; });
    wrap.addEventListener('click', (e) => { const r = wrap.getBoundingClientRect(); vel += (e.clientX < r.left + r.width / 2 ? 1 : -1) * 2.6; });
    ScrollTrigger.create({ trigger: wrap, start: 'top bottom', end: 'bottom top', onToggle: (s) => { inView = s.isActive; } });
    gsap.ticker.add(() => {
      if (!inView) return;
      const t = performance.now() / 1000;
      vel += -ang * 0.02; vel *= 0.955; ang = clamp(-24, 24, ang + vel);
      sw.style.transform = `rotate(${ang + Math.sin(t * 1.3) * 0.8}deg)`;
    });
    // a new card arrives and clips on
    gsap.set(card, { left: '78%', top: '-8%', opacity: 0, zIndex: 2 });
    const tl = gsap.timeline({ paused: true })
      .fromTo(card, { y: -160, rotation: -30, opacity: 0 }, { y: 0, rotation: 8, opacity: 1, duration: 0.8, ease: 'bounce.out' })
      .to(card, { left: '44%', top: '0%', scale: 0.35, rotation: -10, duration: 0.7, ease: 'power2.in', delay: 0.9 })
      .to(card, { opacity: 0, duration: 0.15, onComplete: () => { vel += 3.2; } });
    const setLive = addLive(sw, $('img', sw), 'assets/video/friend-live.mp4', { left: -4.84, top: -26.0, width: 109.18, height: 154.88 }, 'assets/img/friend.webp');
    ScrollTrigger.create({
      trigger: '.b-friend', start: 'top 40%',
      onEnter: () => { tl.restart(); setLive(true); }, onEnterBack: () => tl.restart(), onLeaveBack: () => setLive(false),
    });
    gsap.from('.b-friend .bundle-copy', { x: -60, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.b-friend', start: 'top 60%' } });
  })();

  // exhibition: folder opens, then the tickets come alive
  (() => {
    const folder = $('.folder');
    const setLive = addLive(folder, [$('.folder-right'), $('.folder-leaf')], 'assets/video/exhibition-live.mp4', { left: -14.32, top: -27.15, width: 128.46, height: 152.99 }, 'assets/img/exhibition.webp');
    gsap.timeline({
      scrollTrigger: {
        trigger: '.b-exhibition .bundle-pin', start: 'top top', end: '+=170%', scrub: 0.7, pin: true, anticipatePin: 1,
        onUpdate: (st) => setLive(st.progress > 0.7),
      },
    })
      .fromTo('.folder-leaf', { rotationY: 180 }, { rotationY: 0, duration: 0.6, ease: 'power2.inOut' }, 0.08)
      .fromTo('.folder', { rotation: -4, scale: 0.9 }, { rotation: 0, scale: 1, duration: 0.6 }, 0.08)
      .to({}, { duration: 0.35 });
  })();

  // music: poster unfold
  (() => {
    const el = $('.b-music .fold');
    const f = makeFold(el);
    const setLive = addLive(el, $('.fold-root', el), 'assets/video/music-live.mp4', { left: -14.99, top: -1.04, width: 130.02, height: 101.46 }, 'assets/img/music.webp');
    const o = { d: 84 };
    gsap.timeline({
      scrollTrigger: {
        trigger: '.b-music .bundle-pin', start: 'top top', end: '+=170%', scrub: 0.7, pin: true, anticipatePin: 1,
        onUpdate: (st) => setLive(st.progress > 0.7),
      },
    })
      .to(o, { d: 0, duration: 0.65, ease: 'power1.inOut', onUpdate: () => f.set(o.d) }, 0.05)
      .to({}, { duration: 0.35 });
  })();

  ['.b-trip', '.b-exhibition', '.b-music'].forEach((b) => {
    gsap.from(`${b} .bundle-copy > *`, { y: 40, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: b, start: 'top 65%' } });
  });

  // background tint per bundle
  const setBg = (c) => gsap.to(document.body, { backgroundColor: c, duration: 0.6, overwrite: true });
  ScrollTrigger.create({ trigger: '.bundles-intro', start: 'top 60%', end: 'bottom 40%', onEnter: () => setBg('#ffffff'), onEnterBack: () => setBg('#ffffff') });
  $$('.bundle').forEach((b) => {
    ScrollTrigger.create({ trigger: b, start: 'top 55%', end: 'bottom 45%', onEnter: () => setBg(b.dataset.tint), onEnterBack: () => setBg(b.dataset.tint) });
  });
  ScrollTrigger.create({ trigger: '.year', start: 'top 60%', onEnter: () => setBg('#ffffff'), onLeaveBack: () => setBg($('.b-music').dataset.tint) });

  /* ================= YEAR ================= */
  gsap.fromTo('.boxshot-img', { y: 90, rotation: -3, scale: 0.92, opacity: 0 }, {
    y: 0, rotation: 0, scale: 1, opacity: 1, ease: 'power2.out',
    scrollTrigger: { trigger: '.boxshot', start: 'top 95%', end: 'top 35%', scrub: 0.6 },
  });
  gsap.from('.boxshot-note', { opacity: 0, y: 12, duration: 0.6, stagger: 0.2, scrollTrigger: { trigger: '.boxshot', start: 'top 45%' } });

  // stickers
  (() => {
    const lid = $('.boxshot');
    $$('.sticker').forEach((st) => {
      let sx = 0, sy = 0, dx = 0, dy = 0, bx = 0, by = 0, rot = 0;
      st.addEventListener('pointerdown', (e) => {
        st.setPointerCapture(e.pointerId);
        sx = e.clientX; sy = e.clientY; bx = dx; by = dy;
        st.classList.add('dragging');
        gsap.to(st, { scale: 1.12, duration: 0.2 });
      });
      st.addEventListener('pointermove', (e) => {
        if (!st.classList.contains('dragging')) return;
        dx = bx + e.clientX - sx; dy = by + e.clientY - sy;
        gsap.set(st, { x: dx, y: dy, rotation: clamp(-20, 20, (e.movementX || 0) * 2) });
      });
      const end = () => {
        if (!st.classList.contains('dragging')) return;
        st.classList.remove('dragging');
        const r = st.getBoundingClientRect(), L = lid.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        if (cx > L.left && cx < L.right && cy > L.top && cy < L.bottom) {
          rot = (Math.random() - 0.5) * 24;
          st.classList.add('placed');
          gsap.to(st, { scale: 1, rotation: rot, duration: 0.35, ease: 'back.out(3)' });
        } else {
          dx = dy = 0; st.classList.remove('placed');
          gsap.to(st, { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.7)' });
        }
      };
      st.addEventListener('pointerup', end);
      st.addEventListener('pointercancel', end);
    });
  })();

  gsap.from('.shelf-title', { y: 50, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.shelf', start: 'top 75%' } });
  gsap.from('.spine', {
    y: 140, opacity: 0, rotation: () => (Math.random() - 0.5) * 30, duration: 0.9, stagger: 0.12, ease: 'back.out(1.4)',
    scrollTrigger: { trigger: '.shelf-row', start: 'top 85%' },
  });

  /* ================= FILM ================= */
  (() => {
    const screen = $('.film-screen'), v = $('.film-video'), btn = $('.film-sound');
    const reel = [
      { src: 'assets/video/trip.mp4', bg: '#82beed' }, { src: 'assets/video/friend.mp4', bg: '#ffc7c9' },
      { src: 'assets/video/exhibition.mp4', bg: '#c7df5c' }, { src: 'assets/video/music.mp4', bg: '#a498e8' },
    ];
    let reelMode = false, ri = 0, inView = false;
    const play = () => { if (inView) v.play().catch(() => {}); };
    function startReel() {
      if (reelMode) return;
      reelMode = true; v.loop = false; v.classList.remove('cover');
      const tag = document.createElement('span'); tag.className = 'film-reel-tag'; tag.textContent = 'medley reel';
      screen.appendChild(tag);
      setReel(0);
    }
    function setReel(i) { ri = i % reel.length; v.src = reel[ri].src; screen.style.backgroundColor = reel[ri].bg; play(); }
    v.addEventListener('ended', () => { if (reelMode) setReel(ri + 1); });
    v.addEventListener('error', startReel);
    v.classList.add('cover'); screen.style.backgroundColor = '#000';
    v.src = 'main_video/main.mp4';

    const toggle = () => {
      v.muted = !v.muted;
      btn.classList.toggle('on', !v.muted);
      btn.firstChild.textContent = v.muted ? 'sound off' : 'sound on';
      $('.film-screen').dataset.cursor = v.muted ? 'sound on' : 'sound off';
      if (!v.muted) v.play().catch(() => {});
    };
    screen.addEventListener('click', toggle);

    ScrollTrigger.create({
      trigger: '.film', start: 'top 70%', end: 'bottom 30%',
      onToggle: (st) => { inView = st.isActive; if (inView) play(); else v.pause(); },
    });

    const lp = $('.film-paren.lp'), rp = $('.film-paren.rp');
    const st = { p: 0 };
    const apply = () => {
      const w = screen.offsetWidth, h = screen.offsetHeight;
      const maxS = Math.min((innerWidth * 0.94) / w, (innerHeight * 0.86) / h);
      const s0 = 0.62, sc = s0 + (maxS - s0) * st.p;
      screen.style.transform = `scale(${sc})`;
      screen.style.borderRadius = `${28 - 14 * st.p}px`;
      const off = ((sc - 1) * w) / 2;
      const fade = clamp(0, 1, 1 - (st.p - 0.6) / 0.4);
      lp.style.transform = `translateX(${-off}px) rotate(${-8 * st.p}deg)`;
      rp.style.transform = `translateX(${off}px) rotate(${8 * st.p}deg)`;
      lp.style.opacity = rp.style.opacity = fade;
    };
    apply();
    addEventListener('resize', apply);
    gsap.to(st, {
      p: 1, ease: 'none', onUpdate: apply,
      scrollTrigger: { trigger: '.film-pin', start: 'top top', end: '+=110%', scrub: 0.6, pin: true, anticipatePin: 1 },
    });
  })();

  /* ================= SUBSCRIBE ================= */
  (() => {
    const app = $('.app');
    const stepsEls = $$('.step', app);
    const order = ['0', 'scan', '1', '2', '3', 'done'];
    const dash = $('.app-dash'), snip = $('.app-snip');
    const err = $('.form-err');
    function go(s, scroll = true) {
      stepsEls.forEach((el) => el.classList.toggle('active', el.dataset.s === s));
      app.dataset.step = s;
      const p = order.indexOf(s) / (order.length - 1);
      dash.style.width = p * 100 + '%';
      snip.style.left = `calc(${p * 100}% - ${p * 28}px)`;
      const top = app.getBoundingClientRect().top;
      if (scroll && (top < 0 || top > innerHeight * 0.5)) scrollToTarget(app);
    }
    go('0', false);

    function shake(el) { gsap.fromTo(el, { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' }); }

    const scanLines = ['reading 2,413 photos…', 'found a place you keep going back to…', 'noticed 7 museum tickets…', 'counting your most-played songs…', 'drafting your bundles…'];
    function scan() {
      go('scan');
      const line = $('.scan-line');
      scanLines.forEach((t, i) => setTimeout(() => { line.textContent = t; gsap.fromTo(line, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3 }); }, i * 560));
      setTimeout(() => { go('1'); gsap.from('.cand', { y: 30, opacity: 0, stagger: 0.08, duration: 0.5, ease: 'back.out(1.6)' }); }, scanLines.length * 560 + 200);
    }

    app.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (!b) return;
      const to = b.dataset.go;
      const cur = app.dataset.step;
      if (to === 'scan') {
        if (!$$('.src input:checked').length) return shake(b);
        return scan();
      }
      if (to === '2' && cur === '1' && !$$('.cand > input:checked').length) return shake(b);
      if (to === '3' && cur === '2') {
        const name = $('#f-name').value.trim(), email = $('#f-email').value.trim();
        if (!name) { err.textContent = 'What should we write on your box?'; $('#f-name').focus(); return shake(b); }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'That email looks a little off.'; $('#f-email').focus(); return shake(b); }
        err.textContent = '';
        fillSummary();
      }
      if (to === 'restart') { resetHold(); return go('0'); }
      go(to);
    });

    // add your own bundle
    const own = $('.own-name'), ask = $('.own-ask'), q = $('.own-q');
    const guess = (t) => {
      t = t.toLowerCase();
      if (/(cat|dog|pet|friend|club|love|mom|dad|sister|brother|team|us|band|crew)/.test(t)) return 'ring binder';
      if (/(trip|travel|move|moving|festival|tour|vacation|wedding|camp)/.test(t)) return 'fold-out';
      if (/(music|song|playlist|closet|outfit|shopping|clothes|book|movie|steps)/.test(t)) return 'poster';
      return 'pocket folder';
    };
    const kindText = { 'fold-out': 'has a beginning and an end', 'ring binder': "doesn't really end", 'pocket folder': 'keeps stacking up', 'poster': 'piles up as data all year' };
    own.addEventListener('input', () => {
      const t = own.value.trim();
      ask.hidden = t.length < 2;
      if (t.length < 2) return;
      const g = guess(t);
      q.textContent = `“${t}” feels like something that ${kindText[g]}. Right?`;
      $$('.own-kinds button').forEach((b) => b.classList.toggle('suggested', b.dataset.k === g));
    });
    own.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const s = $('.own-kinds .suggested'); if (s) s.click(); } });
    const shapeFor = { 'fold-out': 'fold-s', 'ring binder': 'ring-s', 'pocket folder': 'folder-s', 'poster': 'poster-s' };
    $$('.own-kinds button').forEach((b) => b.addEventListener('click', () => {
      const t = own.value.trim(); if (!t) return;
      const k = b.dataset.k;
      const lab = document.createElement('label');
      lab.className = 'cand'; lab.style.setProperty('--c', b.style.getPropertyValue('--c'));
      lab.innerHTML = `<input type="checkbox" checked><i class="shape ${shapeFor[k]}"></i><span class="cand-body"><input class="cand-name" aria-label="Bundle name"><small>added by you · ${k}</small></span>`;
      $('.cand-name', lab).value = t;
      $('.cands').appendChild(lab);
      gsap.from(lab, { y: 20, opacity: 0, rotation: -3, duration: 0.5, ease: 'back.out(2)' });
      own.value = ''; ask.hidden = true;
    }));

    function fillSummary() {
      $('.sum-name').textContent = $('#f-name').value.trim();
      const plan = $('input[name=plan]:checked').value;
      $('.sum-plan').textContent = plan === 'year' ? 'Whole year · ₩89,000' : 'Seasonal · ₩24,900 / season';
      const wrap = $('.sum-bundles'); wrap.innerHTML = '';
      $$('.cand').forEach((c) => {
        if (!$(':scope > input', c).checked) return;
        const i = document.createElement('i');
        i.style.setProperty('--c', c.style.getPropertyValue('--c'));
        i.textContent = $('.cand-name', c).value || 'untitled';
        wrap.appendChild(i);
      });
    }

    // press & hold to approve
    const hold = $('.hold'), fill = $('.hold-fill');
    const LEN = 339.3;
    let tw = null;
    function resetHold() { if (tw) tw.kill(); gsap.set(fill, { strokeDashoffset: LEN }); }
    const start = (e) => {
      e.preventDefault();
      if (tw) tw.kill();
      tw = gsap.to(fill, { strokeDashoffset: 0, duration: 1.1, ease: 'none', onComplete: approve });
      gsap.to(hold, { scale: 0.94, duration: 0.3 });
    };
    const stop = () => {
      if (!tw || tw.progress() === 1) return;
      tw.kill();
      tw = gsap.to(fill, { strokeDashoffset: LEN, duration: 0.4 });
      gsap.to(hold, { scale: 1, duration: 0.3 });
    };
    hold.addEventListener('pointerdown', start);
    hold.addEventListener('pointerup', stop);
    hold.addEventListener('pointerleave', stop);
    hold.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start(e); });
    hold.addEventListener('keyup', stop);

    function approve() {
      gsap.to(hold, { scale: 1, duration: 0.2 });
      const name = $('#f-name').value.trim() || 'friend';
      $('.done-name').textContent = name;
      $('.box-label').textContent = `for ${name} · winter 2026`;
      $('.order-no').textContent = 'MD-26W-' + Math.floor(1000 + Math.random() * 9000);
      go('done');
      confetti();
      const tl = gsap.timeline({ delay: 0.3 });
      tl.set('.box-lid', { rotationX: 0 })
        .set('.mini', { y: -60, opacity: 1 })
        .from('.box', { y: 60, opacity: 0, duration: 0.5, ease: 'back.out(1.6)' })
        .to('.mini', { y: 40, duration: 0.45, stagger: 0.12, ease: 'power2.in' }, '+=0.1')
        .to('.box-lid', { rotationX: -178, duration: 0.7, ease: 'power2.inOut' }, '+=0.05')
        .to('.box-label', { opacity: 1, duration: 0.3 })
        .to('.box', { y: -16, duration: 0.18, ease: 'power2.out' })
        .to('.box', { y: 0, duration: 0.4, ease: 'bounce.out' })
        .from(['.done-title', '.step[data-s=done] .muted', '.order', '.done-slogan'], { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, '-=0.6');
    }

    function confetti() {
      const box = $('.confetti');
      const cols = ['#82beed', '#ffc7c9', '#d1f367', '#a498e8', '#faef80', '#8fdcb4'];
      for (let i = 0; i < 60; i++) {
        const c = document.createElement('i');
        c.style.background = cols[i % cols.length];
        c.style.left = Math.random() * 100 + '%';
        c.style.width = 8 + Math.random() * 14 + 'px';
        c.style.height = 10 + Math.random() * 18 + 'px';
        if (i % 4 === 0) c.style.borderRadius = '50%';
        box.appendChild(c);
        gsap.to(c, {
          y: innerHeight + 80, x: (Math.random() - 0.5) * 300, rotation: (Math.random() - 0.5) * 720,
          duration: 1.6 + Math.random() * 1.6, delay: Math.random() * 0.4, ease: 'power1.in', onComplete: () => c.remove(),
        });
      }
    }
  })();

  /* ---------------- boot ---------------- */
  const boot = () => { hero.intro(); ScrollTrigger.refresh(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(boot));
  else addEventListener('load', boot);
  addEventListener('load', () => ScrollTrigger.refresh());
})();
