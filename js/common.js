/* Ортақ утилиталар: мәзір, көріну анимациясы, санауыштар, AQI */
(function () {
  'use strict';

  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  const here = location.pathname.split('/').pop() || 'index.html';

  // Төменгі қойынды панелі (Instagram/TikTok сияқты, мобильде көрінеді)
  const ICONS = {
    'index.html': '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    'globe.html': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
    'monitoring.html': '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
    'waste.html': '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>'
  };
  const LABELS = { 'index.html': 'Басты', 'globe.html': 'Жер', 'monitoring.html': 'Ауа', 'waste.html': 'Қалдық' };
  if (!document.querySelector('.tabbar')) {
    const bar = document.createElement('nav');
    bar.className = 'tabbar';
    bar.setAttribute('aria-label', 'Негізгі мәзір');
    bar.innerHTML = Object.keys(ICONS).map((h) =>
      '<a href="' + h + '"' + (h === here ? ' class="active" aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[h] + '</svg><span>' + LABELS[h] + '</span></a>'
    ).join('');
    document.body.appendChild(bar);
  }
  document.querySelectorAll('.nav a').forEach((a) => {
    if (a.getAttribute('href') === here) a.classList.add('active');
  });

  // Сандарды санау анимациясы + бөлімдердің көріну эффектісі
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animateCount(el) {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    if (reduce) { el.textContent = target.toFixed(dec); return; }
    const t0 = performance.now();
    const dur = 1400;
    (function tick(t) {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        e.target.querySelectorAll('[data-count]').forEach(animateCount);
        io.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    document.querySelectorAll('[data-count]').forEach(animateCount);
  }

  const AQI_LEVELS = [
    { max: 20, label: 'Өте жақсы', color: '#34d399' },
    { max: 40, label: 'Жақсы', color: '#a3e635' },
    { max: 60, label: 'Орташа', color: '#fbbf24' },
    { max: 80, label: 'Нашар', color: '#fb923c' },
    { max: 100, label: 'Өте нашар', color: '#f87171' },
    { max: Infinity, label: 'Өте қауіпті', color: '#c084fc' }
  ];

  window.EcoUtil = {
    aqiInfo(v) {
      if (v == null || Number.isNaN(v)) return { label: 'Деректер жоқ', color: '#93b7c2' };
      return AQI_LEVELS.find((l) => v <= l.max);
    },
    escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },
    async getJSON(url, opts) {
      const r = await fetch(url, opts);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    },
    // Іздеу: Open-Meteo (ru + en біріктіріледі), болмаса OpenStreetMap Nominatim.
    // Әр нәтижеде name — оқуға болатын атау (кирилл/латын), en — ағылшынша атау (суреттер үшін).
    // Араб, иероглиф т.б. жазулар автоматты түрде латынша атауға ауыстырылады.
    cleanQuery(q) {
      return String(q || '')
        .replace(/(^|\s)(село|деревня|посёлок|поселок|пос\.|город|г\.|с\.|д\.|аул|ауыл|қала|қаласы|ауылы|village|town|city|settlement)(?=\s|$)/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    },
    isReadable(s) {
      const t = String(s || '').trim();
      return !!t && /^[\p{Script=Latin}\p{Script=Cyrillic}\d\s.,'’\-–()]+$/u.test(t);
    },
    async geocode(q, count) {
      const n = count || 1;
      const query = EcoUtil.cleanQuery(q) || String(q || '').trim();
      if (!query) return [];
      const enc = encodeURIComponent(query);
      let failed = 0;
      const om = async (lang) => {
        const j = await EcoUtil.getJSON('https://geocoding-api.open-meteo.com/v1/search?name=' + enc + '&count=' + Math.max(n, 8) + '&language=' + lang);
        return j.results || [];
      };
      const pick = (r, en) => {
        const ok = EcoUtil.isReadable;
        const name = ok(r.name) ? r.name : (en && ok(en.name) ? en.name : (r.name || ''));
        return Object.assign({}, r, {
          name,
          en: en && ok(en.name) ? en.name : (ok(r.name) ? r.name : ''),
          admin1: ok(r.admin1) ? r.admin1 : (en && ok(en.admin1) ? en.admin1 : ''),
          country: ok(r.country) ? r.country : (en && ok(en.country) ? en.country : (r.country || ''))
        });
      };
      try {
        const [ru, en] = await Promise.all([
          om('ru').catch(() => { failed++; return []; }),
          om('en').catch(() => { failed++; return []; })
        ]);
        const base = ru.length ? ru : en;
        if (base.length) {
          const byId = new Map(en.map((x) => [x.id, x]));
          return base.map((r) => pick(r, byId.get(r.id))).slice(0, n);
        }
      } catch (e) { failed++; }
      const nom = async (lang) => {
        const j = await EcoUtil.getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&accept-language=' + lang + '&limit=' + Math.max(n, 6) + '&q=' + enc);
        return j.map((r) => ({
          id: r.place_id,
          name: r.name || String(r.display_name).split(',')[0],
          admin1: r.address && (r.address.state || r.address.region) || '',
          country: r.address && r.address.country || '',
          country_code: r.address && r.address.country_code ? r.address.country_code.toUpperCase() : '',
          feature_code: r.addresstype === 'country' ? 'PCLI' : '',
          latitude: parseFloat(r.lat),
          longitude: parseFloat(r.lon)
        }));
      };
      try {
        const [ru, en] = await Promise.all([nom('ru').catch(() => { failed++; return []; }), nom('en').catch(() => { failed++; return []; })]);
        const base = ru.length ? ru : en;
        if (base.length) {
          const byId = new Map(en.map((x) => [x.id, x]));
          return base.map((r) => pick(r, byId.get(r.id))).slice(0, n);
        }
      } catch (e) { failed++; }
      if (failed >= 4) throw new Error('network');
      return [];
    },
    store: {
      get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
    }
  };
})();
