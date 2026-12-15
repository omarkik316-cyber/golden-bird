/* أدواتي: الحركة (GSAP + Flip + ScrollTrigger + DrawSVG). كل شي هنا يوقف إذا الجهاز طالب حركة أقل. */
(() => {
  const FX = {};
  window.FX = FX;
  if (typeof gsap === 'undefined') return;
  gsap.registerPlugin(Flip, ScrollTrigger, DrawSVGPlugin);

  let motion = false;
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    motion = true;
    return () => { motion = false; };
  });

  const q = s => document.querySelector(s);
  let listShown = false, batch = [], countsDone = false;

  /* ---------- البداية ---------- */
  FX.intro = () => {
    const aside = q('#tabs');
    if (aside) aside.classList.add('has-pill');
    const bar = q('#bar');
    ScrollTrigger.create({
      trigger: '.hero', start: 'bottom top+=1',
      onEnter: () => bar.classList.add('stuck'),
      onLeaveBack: () => bar.classList.remove('stuck')
    });
    const bird = q('.bird');
    if (bird) bird.addEventListener('pointerenter', () => FX.flap());
    if (bird) bird.addEventListener('click', () => FX.flap());
    if (!motion) return;

    gsap.set('.bird .wingWrap', { svgOrigin: '42 36' });
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from('.bird path', { drawSVG: 0, duration: 1.4, ease: 'power2.inOut', stagger: 0.09 }, 0)
      .from('.bird path', { fillOpacity: 0, duration: 0.9 }, 1.05)
      .from('.bird .eye', { scale: 0, transformOrigin: '50% 50%', duration: 0.45, ease: 'back.out(3)' }, 1.25)
      .from('.hero h1', { y: 34, opacity: 0, duration: 0.85 }, 0.15)
      .from('.hero .lede', { y: 18, opacity: 0, duration: 0.7 }, 0.32)
      .from('.hero .chip', { y: 14, opacity: 0, duration: 0.6 }, 0.48)
      .from('.term', { x: -44, opacity: 0, duration: 0.95 }, 0.25)
      .from('.bar .bin > :not(.hide)', { y: -10, opacity: 0, duration: 0.45, stagger: 0.04, clearProps: 'transform,opacity' }, 0.45);

    gsap.to('.bird .wing', { rotation: 9, svgOrigin: '42 36', duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.7 });
    gsap.to('.bird', { y: -4, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.7 });
    gsap.to('.hero', { '--gx': '82%', '--gy': '45%', duration: 11, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    gsap.to('.hero .hin', {
      yPercent: 9, opacity: 0.5, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
  };

  /* ---------- رفرفة الطائر ---------- */
  FX.flap = () => {
    if (!motion) return;
    gsap.to('.bird .wingWrap', {
      keyframes: [{ rotation: 24, duration: 0.11 }, { rotation: -8, duration: 0.14 }, { rotation: 18, duration: 0.11 }, { rotation: 0, duration: 0.32 }],
      svgOrigin: '42 36', ease: 'sine.inOut', overwrite: true
    });
  };

  /* ---------- مؤشر القسم ---------- */
  FX.pill = (box, btn, instant) => {
    const p = box && box.querySelector('.pill');
    if (!p) return;
    if (!btn) { gsap.set(p, { opacity: 0 }); return; }
    const v = { x: btn.offsetLeft, y: btn.offsetTop, width: btn.offsetWidth, height: btn.offsetHeight, opacity: 1 };
    if (!motion || instant || !p._placed) { gsap.set(p, v); p._placed = true; }
    else gsap.to(p, { ...v, duration: 0.5, ease: 'power3.out', overwrite: true });
    if (box.scrollWidth > box.clientWidth) {
      btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: motion ? 'smooth' : 'auto' });
    }
  };

  /* ---------- الأرقام ---------- */
  FX.counts = els => {
    if (!motion || countsDone) return;
    countsDone = true;
    els.forEach(el => {
      const n = +el.textContent || 0;
      if (!n) return;
      const o = { v: 0 };
      el.textContent = '0';
      gsap.to(o, { v: n, duration: 1.3, ease: 'power2.out', delay: 0.6, onUpdate: () => { el.textContent = Math.round(o.v); } });
    });
  };

  /* ---------- القائمة ---------- */
  FX.beforeList = () => (motion && listShown ? Flip.getState('#list .row') : null);
  FX.afterList = state => {
    batch.forEach(t => t.kill());
    batch = [];
    const rows = gsap.utils.toArray('#list .row');
    if (!motion) { listShown = true; return; }
    if (!listShown) {
      listShown = true;
      const vh = innerHeight;
      const inView = rows.filter(r => r.getBoundingClientRect().top < vh);
      const below = rows.filter(r => r.getBoundingClientRect().top >= vh);
      gsap.from(inView, { y: 30, opacity: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out', delay: 0.35, clearProps: 'transform,opacity' });
      if (below.length) {
        gsap.set(below, { y: 34, opacity: 0 });
        batch = ScrollTrigger.batch(below, {
          start: 'top 94%', once: true,
          onEnter: b => gsap.to(b, { y: 0, opacity: 1, stagger: 0.08, duration: 0.65, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity' })
        });
      }
      return;
    }
    if (state) {
      Flip.from(state, {
        targets: rows, duration: 0.55, ease: 'power3.inOut', stagger: 0.015, nested: true, prune: true,
        onEnter: els => gsap.fromTo(els, { opacity: 0, y: 20, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity' })
      });
    } else {
      gsap.from(rows, { opacity: 0, y: 16, duration: 0.4, stagger: 0.04, clearProps: 'transform,opacity' });
    }
    ScrollTrigger.refresh();
  };

  /* ---------- شرارة التشغيل ---------- */
  FX.burst = el => {
    if (!el) return;
    FX.flap();
    if (!motion) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let k = 0; k < 16; k++) {
      const s = document.createElement('i');
      s.className = 'spark';
      document.body.append(s);
      const a = Math.random() * Math.PI * 2, d = 36 + Math.random() * 80;
      gsap.set(s, { x: cx, y: cy, scale: 0.6 + Math.random() * 0.9 });
      gsap.to(s, { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d - 12, scale: 0, opacity: 0, duration: 0.65 + Math.random() * 0.45, ease: 'power3.out', onComplete: () => s.remove() });
    }
    gsap.fromTo(el, { scale: 0.92 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1,0.45)', clearProps: 'transform' });
  };

  /* ---------- النوافذ والتنبيهات ---------- */
  FX.dialog = d => {
    if (!motion) return;
    gsap.fromTo(d, { opacity: 0, y: 18, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out', clearProps: 'transform,opacity' });
  };
  FX.toast = t => {
    if (!motion) return;
    gsap.fromTo(t, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.7)', clearProps: 'transform,opacity' });
  };
  FX.swap = img => {
    if (!motion) return;
    gsap.fromTo(img, { opacity: 0, scale: 0.985 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' });
  };

  /* ---------- الطرفية: أوامرك تنكتب لحالها ---------- */
  const term = { k: 0, timer: 0, started: false, static: false };
  FX.terminal = (get, show) => {
    if (term.started) return;
    term.started = true;
    const out = q('#typed');
    const firstLine = c => (String(c).split('\n').find(l => l.trim()) || String(c)).trim();
    const step = () => {
      const list = get();
      if (!list.length) { out.textContent = ''; show(null); term.timer = setTimeout(step, 2000); return; }
      const it = list[term.k++ % list.length];
      show(it);
      let text = firstLine(it.code);
      if (text.length > 110) text = text.slice(0, 110) + '…';
      if (!motion) { out.textContent = text; term.static = true; return; }
      let n = 0;
      out.textContent = '';
      const type = () => {
        out.textContent = text.slice(0, ++n);
        term.timer = n < text.length ? setTimeout(type, 26 + Math.random() * 46) : setTimeout(erase, list.length > 1 ? 3200 : 9000);
      };
      const erase = () => {
        n = Math.max(0, n - 4);
        out.textContent = text.slice(0, n);
        term.timer = n > 0 ? setTimeout(erase, 14) : setTimeout(step, 380);
      };
      type();
    };
    FX.termKick = () => { if (term.static) { clearTimeout(term.timer); term.k = 0; step(); } };
    step();
  };
})();
