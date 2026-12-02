/* Басты бет: жұлдызды фон, мини-глобус, карточкалардағы жарық эффектісі */
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Жұлдыздар мен қалқыған бөлшектер ----------
  const cv = document.getElementById('heroBg');
  if (cv) {
    const ctx = cv.getContext('2d');
    let w = 0;
    let h = 0;
    let stars = [];
    let visible = true;
    let mx = 0;
    let my = 0;

    const resize = () => {
      const r = cv.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      cv.width = w * d;
      cv.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const n = Math.round((w * h) / 9000);
      stars = [];
      for (let i = 0; i < n; i++) {
        stars.push({ x: Math.random() * w, y: Math.random() * h, z: 0.2 + Math.random() * 0.8, p: Math.random() * 6.28, spore: Math.random() < 0.12 });
      }
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', (e) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en) => { visible = en[0].isIntersecting; }, { threshold: 0 }).observe(cv);
    }

    let t = 0;
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (visible && !document.hidden) {
        t += dt;
        ctx.clearRect(0, 0, w, h);
        for (const s of stars) {
          if (s.spore) {
            s.y -= 6 * s.z * dt;
            s.x += Math.sin(t * 0.5 + s.p) * 6 * dt;
            if (s.y < -5) { s.y = h + 5; s.x = Math.random() * w; }
          }
          const x = s.x + mx * 14 * s.z;
          const y = s.y + my * 10 * s.z;
          const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.9 * s.z + s.p));
          ctx.globalAlpha = s.spore ? 0.5 : tw * 0.8 * s.z;
          ctx.fillStyle = s.spore ? '#8bd17c' : '#d8f1ff';
          ctx.beginPath();
          ctx.arc(x, y, s.spore ? 1.8 * s.z : 1.1 * s.z, 0, 6.283);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (!reduce) requestAnimationFrame(frame);
    };
    if (reduce) frame(performance.now()); else requestAnimationFrame(frame);
  }

  // ---------- Мини-глобус ----------
  const wrap = document.getElementById('heroGlobeWrap');
  const el = document.getElementById('heroGlobe');
  if (wrap && el && typeof window.Globe === 'function') {
    try {
      const cities = [
        { n: 'Алматы', lat: 43.238, lng: 76.945 },
        { n: 'Астана', lat: 51.169, lng: 71.449 },
        { n: 'Шымкент', lat: 42.315, lng: 69.587 },
        { n: 'Ақтау', lat: 43.65, lng: 51.15 }
      ];
      const arcs = [[0, 1], [1, 3], [2, 0], [3, 2]].map((p) => ({
        sLat: cities[p[0]].lat, sLng: cities[p[0]].lng, eLat: cities[p[1]].lat, eLng: cities[p[1]].lng
      }));
      const g = window.Globe()(el)
        .backgroundColor('rgba(0,0,0,0)')
        .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
        .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
        .atmosphereColor('#7fe3ff')
        .atmosphereAltitude(0.2)
        .pointsData(cities)
        .pointLat('lat')
        .pointLng('lng')
        .pointColor(() => '#ffc857')
        .pointAltitude(0.03)
        .pointRadius(0.5)
        .pointLabel((d) => d.n)
        .arcsData(arcs)
        .arcStartLat('sLat').arcStartLng('sLng').arcEndLat('eLat').arcEndLng('eLng')
        .arcColor(() => ['rgba(139,209,124,0.9)', 'rgba(76,201,240,0.9)'])
        .arcStroke(0.45)
        .arcDashLength(0.4)
        .arcDashGap(0.25)
        .arcDashAnimateTime(2600)
        .arcAltitudeAutoScale(0.35)
        .ringsData([cities[0]])
        .ringLat('lat').ringLng('lng')
        .ringColor(() => (u) => 'rgba(255,200,87,' + (1 - u) + ')')
        .ringMaxRadius(5)
        .ringPropagationSpeed(2.4)
        .ringRepeatPeriod(1400)
        .onGlobeReady(() => wrap.classList.add('live'));

      const fit = () => g.width(el.clientWidth).height(el.clientHeight);
      fit();
      window.addEventListener('resize', fit);
      g.pointOfView({ lat: 40, lng: 68, altitude: 2.1 }, 0);
      const c = g.controls();
      c.autoRotate = !reduce;
      c.autoRotateSpeed = 0.7;
      c.enableZoom = false;
      c.enablePan = false;
    } catch (e) {
      /* WebGL жоқ: CSS-планета қалады */
    }
  }

  // ---------- Карточкадағы жарық ----------
  document.querySelectorAll('.spot').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });
})();
