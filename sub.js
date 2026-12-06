/* Me(dley) - subscribe page */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (a, b, v) => Math.max(a, Math.min(b, v));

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

  /* ---------------- arrive: the cut panel lifts away ---------------- */
  (() => {
    const cut = $('.page-cut');
    const N = 24, o = { p: 0 };
    const jit = Array.from({ length: N + 1 }, (_, i) => (i % 2 ? 1.2 : -1.2));
    cut.style.display = 'block';
    gsap.to(o, {
      p: 1, duration: 0.8, ease: 'power3.inOut', delay: 0.1,
      onUpdate: () => {
        const base = 100 - 102 * o.p;
        const pts = jit.map((d, i) => `${100 - (i / N) * 100}% ${base + d}%`).join(',');
        cut.style.clipPath = `polygon(0% 0%, 100% 0%, ${pts})`;
      },
      onComplete: () => { cut.style.display = 'none'; },
    });
    gsap.from('.sub-page .sub-head > *, .sub-page .app', { y: 50, opacity: 0, duration: 0.8, stagger: 0.1, delay: 0.45, ease: 'power3.out' });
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
      if (scroll && (top < 0 || top > innerHeight * 0.5)) window.scrollTo({ top: app.getBoundingClientRect().top + scrollY - 90, behavior: 'smooth' });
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
    function resetHold() { if (tw) tw.kill(); gsap.set(fill, { strokeDashoffset: LEN, opacity: 0 }); }
    const start = (e) => {
      gsap.set(fill, { opacity: 1 });
      e.preventDefault();
      if (tw) tw.kill();
      tw = gsap.to(fill, { strokeDashoffset: 0, duration: 1.1, ease: 'none', onComplete: approve });
      gsap.to(hold, { scale: 0.94, duration: 0.3 });
    };
    const stop = () => {
      if (!tw || tw.progress() === 1) return;
      tw.kill();
      tw = gsap.to(fill, { strokeDashoffset: LEN, duration: 0.4, onComplete: () => gsap.set(fill, { opacity: 0 }) });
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

})();
