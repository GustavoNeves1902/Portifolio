/* Portfólio — Gustavo Neves · camada de movimento */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const mouse = { x: innerWidth / 2, y: innerHeight / 2, active: false };
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.active = false; });

  /* ---------- Título: letra por letra ---------- */
  const title = $('#hero-title');
  if (title) {
    title.setAttribute('aria-label', title.innerText.replace(/\s+/g, ' ').trim());
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          [...n.textContent].forEach(c => {
            const s = document.createElement('span');
            s.className = 'ch';
            s.setAttribute('aria-hidden', 'true');
            s.textContent = c;
            s.style.animationDelay = (0.15 + i++ * 0.05) + 's';
            frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(title);
    title.style.animation = 'none';
  }

  /* ---------- Linha "digitada" ---------- */
  const typed = $('[data-type]');
  if (typed && !reduce) {
    const full = typed.textContent;
    typed.setAttribute('aria-label', full);
    typed.textContent = '';
    let k = 0;
    const tick = () => {
      typed.textContent = full.slice(0, ++k);
      if (k < full.length) setTimeout(tick, 28 + Math.random() * 45);
    };
    setTimeout(tick, 500);
  }

  /* ---------- Títulos das seções: palavra por palavra ---------- */
  $$('.split').forEach(h => {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement('span');
            w.className = 'w';
            const inner = document.createElement('span');
            inner.textContent = part;
            inner.style.setProperty('--i', i++);
            w.appendChild(inner);
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(h);
  });

  if (reduce) return; // daqui pra baixo, só movimento

  document.documentElement.classList.add('motion');

  /* ---------- Revelar ao rolar ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal], .split').forEach(el => io.observe(el));

  /* ---------- Contador 60+ ---------- */
  $$('[data-count]').forEach(el => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '';
    el.textContent = '0' + suf;
    new IntersectionObserver(([e], obs) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const t0 = performance.now();
      const step = t => {
        const p = clamp((t - t0) / 1600, 0, 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suf;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 }).observe(el);
  });

  /* ---------- Fundo: constelação que reage ao mouse ---------- */
  const cv = $('#bg'), ctx = cv.getContext('2d');
  let W, H, dpr, pts = [];
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(clamp(W * H / 16000, 30, 95));
    pts = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.6 + 0.6, z: Math.random() * 0.6 + 0.4
    }));
  };
  resize();
  addEventListener('resize', resize);

  /* ---------- Cursor ---------- */
  const cursor = $('.cursor');
  const cur = { x: mouse.x, y: mouse.y };
  if (fine) {
    document.addEventListener('pointerover', e => {
      const t = e.target;
      cursor.classList.toggle('drag', !!t.closest('.drag'));
      cursor.textContent = t.closest('.drag') ? 'ARRASTE' : '';
      cursor.classList.toggle('link', !t.closest('.drag') && !!t.closest('a, button'));
    });
  }

  /* ---------- Polaroids: parallax + arrastar com inércia ---------- */
  const layers = $$('[data-depth]').map(el => ({
    el, depth: +el.dataset.depth, px: 0, py: 0, dx: 0, dy: 0, vx: 0, vy: 0, held: false
  }));
  layers.filter(l => l.el.classList.contains('drag')).forEach(l => {
    let sx, sy, lx, ly, lt;
    l.el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      l.held = true; l.el.classList.add('grabbing');
      l.el.setPointerCapture(e.pointerId);
      sx = e.clientX - l.dx; sy = e.clientY - l.dy;
      lx = e.clientX; ly = e.clientY; lt = performance.now();
      l.el.parentElement.appendChild(l.el); // traz para frente
    });
    l.el.addEventListener('pointermove', e => {
      if (!l.held) return;
      const now = performance.now(), dt = Math.max(now - lt, 1);
      l.vx = (e.clientX - lx) / dt * 16; l.vy = (e.clientY - ly) / dt * 16;
      lx = e.clientX; ly = e.clientY; lt = now;
      l.dx = e.clientX - sx; l.dy = e.clientY - sy;
    });
    const up = () => { l.held = false; l.el.classList.remove('grabbing'); };
    l.el.addEventListener('pointerup', up);
    l.el.addEventListener('pointercancel', up);
  });

  /* ---------- Faixa amarela guiada pela rolagem ---------- */
  const marquee = $('#marquee');
  let mx = 0, dir = 1, vel = 0, lastY = scrollY;

  /* ---------- Linha do tempo e números grandes ---------- */
  const line = $('#timeline-line');
  const bigs = $$('.big-num');
  const header = $('.site-header');
  const root = document.documentElement;

  /* ---------- Loop principal ---------- */
  const frame = () => {
    const y = scrollY;
    const dy = y - lastY; lastY = y;
    vel = lerp(vel, dy, 0.1);
    if (Math.abs(dy) > 0.5) dir = Math.sign(dy);

    // barra de progresso + cabeçalho
    const max = root.scrollHeight - innerHeight;
    root.style.setProperty('--p', max > 0 ? y / max : 0);
    header.classList.toggle('scrolled', y > 40);

    // faixa
    if (marquee) {
      mx -= (1.1 + Math.abs(vel) * 0.6) * dir;
      const half = marquee.scrollWidth / 2;
      if (mx <= -half) mx += half;
      if (mx > 0) mx -= half;
      marquee.style.transform = `translateX(${mx}px) skewX(${clamp(-vel * 0.4, -12, 12)}deg)`;
    }

    // linha do tempo cresce com a rolagem
    if (line) {
      const r = line.parentElement.getBoundingClientRect();
      line.style.setProperty('--t', clamp((innerHeight * 0.6 - r.top) / r.height, 0, 1));
    }

    // números: parallax + preenchimento
    bigs.forEach(b => {
      const r = b.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; // -1..1
      b.style.transform = `translateY(${c * -60}px)`;
      b.style.setProperty('--fill', clamp((0.85 - (r.top / innerHeight)) / 0.5, 0, 1) * 100 + '%');
    });

    // polaroids e selo
    const nx = (mouse.x / innerWidth - 0.5), ny = (mouse.y / innerHeight - 0.5);
    layers.forEach(l => {
      l.px = lerp(l.px, -nx * l.depth, 0.06);
      l.py = lerp(l.py, -ny * l.depth + y * l.depth * -0.004, 0.06);
      if (!l.held && (l.vx || l.vy)) {
        l.dx += l.vx; l.dy += l.vy; l.vx *= 0.92; l.vy *= 0.92;
        // quica nas bordas para a foto não sumir da tela
        const bx = innerWidth * 0.35, by = 260;
        if (Math.abs(l.dx) > bx) { l.dx = Math.sign(l.dx) * bx; l.vx *= -0.6; }
        if (Math.abs(l.dy) > by) { l.dy = Math.sign(l.dy) * by; l.vy *= -0.6; }
        if (Math.abs(l.vx) < 0.05 && Math.abs(l.vy) < 0.05) l.vx = l.vy = 0;
      }
      const rot = l.held ? clamp(l.vx * 0.8, -12, 12) : 0;
      l.el.style.transform = `translate(${l.px + l.dx}px, ${l.py + l.dy}px) rotate(${rot}deg)`;
    });

    // cursor
    if (fine) {
      cur.x = lerp(cur.x, mouse.x, 0.2); cur.y = lerp(cur.y, mouse.y, 0.2);
      cursor.style.transform = `translate(${cur.x}px, ${cur.y}px)`;
      cursor.classList.toggle('on', mouse.active);
    }

    // constelação
    ctx.clearRect(0, 0, W, H);
    const off = y * 0.15;
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (mouse.active) {
        const ddx = p.x - mouse.x, ddy = ((p.y - off * p.z) % H + H) % H - mouse.y;
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < 22000) { const f = (1 - d2 / 22000) * 0.6; p.x += ddx / 60 * f; p.y += ddy / 60 * f; }
      }
      if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20;
      p.sy = ((p.y - off * p.z) % H + H) % H;
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j], ddx = a.x - b.x, ddy = a.sy - b.sy, d2 = ddx * ddx + ddy * ddy;
        if (d2 < 15000) {
          ctx.strokeStyle = `rgba(245,183,0,${(1 - d2 / 15000) * 0.18})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x, a.sy); ctx.lineTo(b.x, b.sy); ctx.stroke();
        }
      }
      if (mouse.active) {
        const ddx = a.x - mouse.x, ddy = a.sy - mouse.y, d2 = ddx * ddx + ddy * ddy;
        if (d2 < 32000) {
          ctx.strokeStyle = `rgba(245,183,0,${(1 - d2 / 32000) * 0.4})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.sy); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
      ctx.fillStyle = `rgba(244,241,234,${0.25 + a.z * 0.45})`;
      ctx.beginPath(); ctx.arc(a.x, a.sy, a.r, 0, Math.PI * 2); ctx.fill();
    }

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  if (!fine) return; // efeitos de mouse abaixo

  /* ---------- Brilho nos cartões ---------- */
  $$('article[style*="#16181C"], .ct').forEach(el => {
    el.classList.add('glow');
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', e.clientX - r.left + 'px');
      el.style.setProperty('--my', e.clientY - r.top + 'px');
    });
  });

  /* ---------- Inclinação 3D nos cartões de contato ---------- */
  $$('.ct').forEach(el => {
    el.classList.add('tilt');
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transition = 'transform .12s, background .35s, color .35s, translate .35s';
      el.style.transform = `perspective(800px) rotateX(${-y * 12}deg) rotateY(${x * 14}deg)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1), background .35s, color .35s, translate .35s';
      el.style.transform = '';
    });
  });

  /* ---------- Botões magnéticos ---------- */
  $$('a[style*="min-height"], header nav a').forEach(el => {
    el.classList.add('magnet');
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      el.style.transform = `translate(${x * 0.3}px, ${y * 0.4}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
})();
