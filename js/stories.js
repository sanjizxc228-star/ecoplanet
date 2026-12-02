/* Instagram-стиліндегі Stories көрсеткіші: прогресс-жолақтар, жанына басу, ұстап тұру, пернетақта */
(function () {
  'use strict';
  const DURATION = 5200;
  let root = null;
  let st = null;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function build() {
    root = document.createElement('div');
    root.className = 'story';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Story');
    root.innerHTML =
      '<div class="story-frame">' +
      '<div class="story-bars"></div>' +
      '<header class="story-head"><span class="ring sm"><i class="story-av"></i></span><b class="story-title"></b><small>Қазір</small><button type="button" class="story-close" aria-label="Жабу">✕</button></header>' +
      '<div class="story-slide"></div>' +
      '<button type="button" class="story-tap prev" aria-label="Алдыңғы"></button>' +
      '<button type="button" class="story-tap next" aria-label="Келесі"></button>' +
      '</div>';
    document.body.appendChild(root);
    root.addEventListener('click', (e) => { if (e.target === root) close(); });
    root.querySelector('.story-close').addEventListener('click', close);
    root.querySelector('.prev').addEventListener('click', () => go(st.i - 1));
    root.querySelector('.next').addEventListener('click', () => go(st.i + 1));
    const frame = root.querySelector('.story-frame');
    frame.addEventListener('pointerdown', () => { if (st) st.hold = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => frame.addEventListener(ev, () => { if (st) st.hold = false; }));
    document.addEventListener('keydown', (e) => {
      if (!st) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') go(st.i + 1);
      else if (e.key === 'ArrowLeft') go(st.i - 1);
    });
  }

  function slideHTML(s) {
    if (s.type === 'image') {
      return '<div class="s-img"><img class="bg" alt="" src="' + esc(s.src) + '"><img class="fg" alt="' + esc(s.caption || '') + '" src="' + esc(s.src) + '"></div>' +
        '<div class="s-cap">' + (s.caption ? '<p>' + esc(s.caption) + '</p>' : '') + (s.credit ? '<small>' + esc(s.credit) + '</small>' : '') + '</div>';
    }
    return '<div class="s-card" style="background:' + esc(s.bg || 'linear-gradient(160deg,#0f4a52,#06202b)') + '">' +
      (s.emoji ? '<div class="s-emoji">' + esc(s.emoji) + '</div>' : '') +
      (s.stat ? '<div class="s-stat">' + esc(s.stat) + '</div>' : '') +
      '<h3>' + esc(s.title || '') + '</h3><p>' + esc(s.text || '') + '</p>' +
      (s.href ? '<a class="btn btn-primary" href="' + esc(s.href) + '">' + esc(s.cta || 'Көру') + '</a>' : '') + '</div>';
  }

  function renderBars() {
    const bars = root.querySelector('.story-bars');
    bars.innerHTML = st.slides.map(() => '<span><i></i></span>').join('');
  }

  function show(i) {
    st.i = i;
    st.t = 0;
    const box = root.querySelector('.story-slide');
    box.innerHTML = slideHTML(st.slides[i]);
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    root.querySelectorAll('.story-bars span').forEach((b, k) => { b.firstChild.style.width = k < i ? '100%' : '0%'; });
    const nx = st.slides[i + 1];
    if (nx && nx.type === 'image') { const im = new Image(); im.src = nx.src; }
  }

  function go(i) {
    if (!st) return;
    if (i < 0) { show(0); return; }
    if (i >= st.slides.length) { close(); return; }
    show(i);
  }

  function loop(now) {
    if (!st) return;
    const dt = now - st.last;
    st.last = now;
    if (!st.hold && !st.wait && !document.hidden) {
      st.t += dt;
      const bar = root.querySelectorAll('.story-bars span')[st.i];
      if (bar) bar.firstChild.style.width = Math.min(100, (st.t / DURATION) * 100) + '%';
      if (st.t >= DURATION) go(st.i + 1);
    }
    st.raf = requestAnimationFrame(loop);
  }

  function close() {
    if (!st) return;
    cancelAnimationFrame(st.raf);
    st = null;
    root.hidden = true;
    document.body.classList.remove('story-open');
    if (root._prev && root._prev.focus) root._prev.focus();
  }

  // opts: { title, emoji, slides?: [], load?: () => Promise<slides> }
  function open(opts) {
    if (!root) build();
    if (st) close();
    root._prev = document.activeElement;
    root.hidden = false;
    document.body.classList.add('story-open');
    root.querySelector('.story-title').textContent = opts.title || '';
    root.querySelector('.story-av').textContent = opts.emoji || '🌍';
    st = { slides: [], i: 0, t: 0, hold: false, wait: false, last: performance.now(), raf: 0 };
    const finish = (slides) => {
      if (!st) return;
      if (!slides || !slides.length) slides = [{ type: 'card', emoji: '🖼️', title: 'Сурет табылмады', text: 'Бұл жер үшін ашық сурет табылмады. Басқа орынды таңдап көріңіз.' }];
      st.slides = slides;
      st.wait = false;
      renderBars();
      show(Math.min(opts.start || 0, slides.length - 1));
    };
    if (opts.slides) {
      finish(opts.slides);
    } else {
      st.wait = true;
      root.querySelector('.story-slide').innerHTML = '<div class="s-card"><div class="spin"></div><p>Суреттер жүктелуде…</p></div>';
      const my = st;
      opts.load().then((s) => { if (st === my) finish(s); }).catch(() => { if (st === my) finish([]); });
    }
    st.raf = requestAnimationFrame((n) => { if (st) { st.last = n; loop(n); } });
    root.querySelector('.story-close').focus();
  }

  // Басты беттегі дөңгелек «story» қатары
  function mount(row, items) {
    row.innerHTML = '';
    items.forEach((it) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'story-item';
      b.innerHTML = '<span class="ring"><i>' + esc(it.emoji) + '</i></span><span class="lbl">' + esc(it.title) + '</span>';
      b.addEventListener('click', () => { b.classList.add('seen'); open(it); });
      row.appendChild(b);
    });
  }

  window.EcoStories = { open, close, mount };
})();
