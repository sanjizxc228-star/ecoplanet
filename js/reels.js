/* Басты бет: TikTok-стиліндегі тік «Reels» лентасы (snap-scroll, like, қос шерту, тірі сахналар) */
(function () {
  'use strict';
  const mount = document.getElementById('reels');
  if (!mount) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = EcoUtil.store;
  const liked = store.get('eco_reel_likes', {});
  const saved = store.get('eco_reel_saves', {});

  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 2.8 5 6.2 5c2 0 3.2 1 3.8 2 .6-1 1.8-2 3.8-2 3.4 0 5.2 3.6 3.8 6.8C19.500 16.400 12 21 12 21z"/></svg>';
  const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 15V3M7.500 7.500 12 3l4.500 4.500"/></svg>';
  const SAVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.500L6 21z"/></svg>';

  const BEACH = {
    name: 'reel', seed: 5, kind: 'town', heading: -12, zoom: 1.5, speed: 36, boats: 1, plumes: 0.6, people: 4, vignette: 0.5, density: 0.95, oil: 0.2,
    deep: [26, 70, 60], mid: [48, 96, 78], shallow: [96, 122, 84], wet: [88, 76, 58], sand: [176, 154, 114], dry: [204, 184, 142],
    land: [64, 88, 58], foam: [200, 194, 172], tint: [60, 80, 90, 0.2], roofs: ['#b5654a', '#8e9aa3', '#c9b27a', '#5d7a86']
  };

  const REELS = [
    { id: 'smog', kind: 'city', stat: 'AQI 85', title: 'Смог қала үстінде', cap: 'Қыста жылыту мен көлік шығарындылары ауаны былғайды. Жоғарыдан қараңыз!', tags: '#ауа #смог #экология', likes: 1240 },
    { id: 'plastic', kind: 'beach', stat: '🧴', title: 'Жағажайдағы пластик', cap: 'Толқын әр күні жағаға қоқыс алып келеді. Дрон бейнесі: симуляция.', tags: '#пластик #теңіз #қоқыс', likes: 2310 },
    { id: 'co2', kind: 'co2', stat: '420', title: 'CO₂ деңгейі: 420+ ppm', cap: 'Индустрияға дейін ~280 ppm болған. Әр ppm — біздің таңдауымыз.', tags: '#климат #co2', likes: 980 },
    { id: 'aral', kind: 'aral', stat: '🌊', title: 'Арал: су қайда кетті?', cap: 'Қысқарған теңіз. Бірақ Кіші Арал қайта тіріле бастады.', tags: '#арал #қазақстан', likes: 1875 },
    { id: 'recycle', kind: 'recycle', stat: '♻️', title: '3 секундта сұрыптау', cap: 'Органика — компост. Пластик, шыны, металл — бөлек. Қағаз — өз жәшігіне.', tags: '#сұрыптау #қайтаөңдеу', likes: 3120 },
    { id: 'cta', kind: 'cta', stat: '🌍', title: 'Сен не істей аласың?', cap: 'Жағажайды тазалау бейнесін көр, сосын бір әдетті өзгерт.', tags: '#іс-қимыл #экопланет', likes: 760 }
  ];

  const wrap = document.createElement('div');
  wrap.className = 'reels-wrap';
  wrap.innerHTML = '<div class="reels-top"><b>Reels</b><span>EcoPlanet</span></div><div class="reels-scroll" tabindex="0" aria-label="Эко Reels лентасы"></div>' +
    '<div class="reels-nav"><button type="button" class="up" aria-label="Алдыңғы">▲</button><button type="button" class="down" aria-label="Келесі">▼</button></div>';
  mount.appendChild(wrap);
  const scroller = wrap.querySelector('.reels-scroll');
  const runners = [];

  function bgFor(r) {
    switch (r.kind) {
      case 'co2': return '<div class="rb co2"><div class="co2-num" data-to="420">0</div><div class="co2-unit">ppm</div><div class="co2-bars">' + Array.from({ length: 14 }, (_, i) => '<i style="--h:' + (30 + i * 5) + '%;--d:' + (i * 0.08) + 's"></i>').join('') + '</div></div>';
      case 'aral': return '<div class="rb aral"><div class="aral-sea"></div><div class="aral-sand"></div></div>';
      case 'recycle': return '<div class="rb recycle"><div class="rc-big">♻️</div><div class="rc-items"><span>🍌</span><span>🧴</span><span>🍾</span><span>📰</span></div><div class="rc-bins"><i style="background:#8a6a3a">🍂</i><i style="background:#d9a62e">🧴</i><i style="background:#3c8f5a">🍾</i><i style="background:#3a77b8">📄</i></div></div>';
      case 'cta': return '<div class="rb cta"><div class="cta-globe">🌍</div></div>';
      default: return '<canvas class="rb" aria-hidden="true"></canvas>';
    }
  }

  REELS.forEach((r, idx) => {
    const el = document.createElement('article');
    el.className = 'reel';
    el.dataset.id = r.id;
    const isL = !!liked[r.id];
    el.innerHTML = bgFor(r) +
      '<div class="reel-shade"></div>' +
      (r.kind === 'city' || r.kind === 'beach' ? '<div class="reel-stat">' + r.stat + '</div>' : '') +
      '<div class="reel-rail">' +
      '<button type="button" class="act like' + (isL ? ' on' : '') + '" aria-pressed="' + isL + '" aria-label="Ұнады">' + HEART + '<span>' + (r.likes + (isL ? 1 : 0)) + '</span></button>' +
      '<button type="button" class="act share" aria-label="Бөлісу">' + SHARE + '<span>Бөлісу</span></button>' +
      '<button type="button" class="act save' + (saved[r.id] ? ' on' : '') + '" aria-pressed="' + !!saved[r.id] + '" aria-label="Сақтау">' + SAVE + '<span>Сақтау</span></button>' +
      '<span class="disc" aria-hidden="true">🌍</span></div>' +
      '<div class="reel-cap"><div class="who"><span class="ring sm"><i>🌿</i></span><b>@ecoplanet</b><span class="follow">Жазылу</span></div>' +
      '<h3>' + r.title + '</h3><p>' + r.cap + '</p><small>' + r.tags + '</small>' +
      (r.kind === 'cta' ? '<a class="btn btn-primary" href="waste.html#solution">Тазалау бейнесі →</a>' : '') +
      '<div class="snd">♪ Original sound · EcoPlanet</div></div>';
    scroller.appendChild(el);

    const cv = el.querySelector('canvas.rb');
    if (cv) {
      let scene;
      if (r.kind === 'city') { scene = new EcoDrone.scenes.city(); scene.setPlace({ seed: EcoDrone.hash('Алматы|KZ'), aqi: 85 }); }
      else { scene = new EcoDrone.scenes.beach([BEACH]); scene.shotLen = Infinity; scene.fade = 0; scene.phase = 'play'; }
      runners.push(new EcoDrone.Runner(cv, scene));
    }

    // like / save / share
    const likeBtn = el.querySelector('.like');
    function setLike(on, burst) {
      liked[r.id] = on;
      likeBtn.classList.toggle('on', on);
      likeBtn.setAttribute('aria-pressed', String(on));
      likeBtn.querySelector('span').textContent = String(r.likes + (on ? 1 : 0));
      store.set('eco_reel_likes', liked);
      if (on && burst) burstAt(el, burst.x, burst.y);
    }
    likeBtn.addEventListener('click', () => setLike(!liked[r.id], null));
    el.addEventListener('dblclick', (e) => {
      const b = el.getBoundingClientRect();
      setLike(true, { x: e.clientX - b.left, y: e.clientY - b.top });
    });
    el.querySelector('.save').addEventListener('click', (e) => {
      const on = !saved[r.id];
      saved[r.id] = on;
      e.currentTarget.classList.toggle('on', on);
      e.currentTarget.setAttribute('aria-pressed', String(on));
      store.set('eco_reel_saves', saved);
    });
    el.querySelector('.share').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const data = { title: 'EcoPlanet', text: r.title, url: location.href.split('#')[0] + '#reels' };
      try {
        if (navigator.share) await navigator.share(data);
        else { await navigator.clipboard.writeText(data.url); btn.querySelector('span').textContent = 'Көшірілді'; setTimeout(() => { btn.querySelector('span').textContent = 'Бөлісу'; }, 1600); }
      } catch (err) { /* бас тартылды */ }
    });
  });

  function burstAt(reel, x, y) {
    const h = document.createElement('span');
    h.className = 'burst';
    h.textContent = '❤';
    h.style.left = x + 'px';
    h.style.top = y + 'px';
    reel.appendChild(h);
    setTimeout(() => h.remove(), 900);
  }

  // көрінген рилсті белсенді ету (анимациялар, CO₂ санауышы)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        en.target.classList.toggle('active', en.isIntersecting && en.intersectionRatio > 0.6);
        if (en.isIntersecting && en.intersectionRatio > 0.6) {
          const n = en.target.querySelector('.co2-num');
          if (n) countUp(n);
        }
      });
    }, { root: scroller, threshold: [0, 0.6, 1] });
    scroller.querySelectorAll('.reel').forEach((r) => io.observe(r));
  } else {
    scroller.querySelectorAll('.reel').forEach((r) => r.classList.add('active'));
  }

  function countUp(n) {
    const to = parseInt(n.dataset.to, 10);
    if (reduce) { n.textContent = String(to); return; }
    const t0 = performance.now();
    (function tick(t) {
      const p = Math.min(1, (t - t0) / 1600);
      n.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  const step = (d) => scroller.scrollBy({ top: d * scroller.clientHeight, behavior: reduce ? 'auto' : 'smooth' });
  wrap.querySelector('.up').addEventListener('click', () => step(-1));
  wrap.querySelector('.down').addEventListener('click', () => step(1));
  scroller.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  });
})();
