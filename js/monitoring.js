/* Мониторинг: қала бойынша ауа сапасы + экологиялық хабарламалар (браузерде сақталады) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // ---------- Ауа сапасы ----------
  const POLLUTANTS = [
    { key: 'pm2_5', name: 'PM2.5', unit: 'мкг/м³', who: 15 },
    { key: 'pm10', name: 'PM10', unit: 'мкг/м³', who: 45 },
    { key: 'nitrogen_dioxide', name: 'NO₂', unit: 'мкг/м³', who: 25 },
    { key: 'sulphur_dioxide', name: 'SO₂', unit: 'мкг/м³', who: 40 },
    { key: 'ozone', name: 'O₃', unit: 'мкг/м³', who: 100 },
    { key: 'carbon_monoxide', name: 'CO', unit: 'мкг/м³', who: 4000 }
  ];

  function setStatus(el, text, cls) {
    el.textContent = text;
    el.className = 'status' + (cls ? ' ' + cls : '');
  }

  // ---------- Дрон бейнесі ----------
  const NOTE_SIM = 'Иллюстрациялық симуляция: смог пен түтін қалыңдығы нақты AQI-ға тәуелді.';
  const scene = new EcoDrone.scenes.router();
  const runner = new EcoDrone.Runner($('cityCanvas'), scene, {
    onFrame(t) {
      const hud = scene.hud(t);
      $('cineTime').textContent = EcoDrone.fmtTime(t);
      $('hudAlt').textContent = String(Math.round(hud.alt));
      $('hudSpd').textContent = String(Math.round(hud.spd));
    }
  });
  // дайын AI-клип болса (videos/ папкасы) — ол симуляцияның үстінен ойнайды
  EcoVideo.init($('cineStage'), $('cityCanvas'), (slug) => {
    $('cineNote').textContent = slug ? 'AI-генерацияланған бейне. AQI көрсеткіші нақты деректен алынады.' : NOTE_SIM;
  });
  scene.setPlace({ name: 'Алматы', lat: 43.238, lng: 76.945 }); // бастапқы көрініс: Сайын көшесі
  EcoVideo.setPlace({ name: 'Алматы', lat: 43.238, lng: 76.945 });
  $('cinePlay').addEventListener('click', () => {
    const playing = runner.toggle();
    EcoVideo.setPaused(!playing);
    $('cine').classList.toggle('paused', !playing);
    $('cinePlay').textContent = playing ? '❚❚' : '▶';
    $('cinePlay').setAttribute('aria-label', playing ? 'Бейнені тоқтату' : 'Бейнені ойнату');
  });

  const seedOf = (p) => EcoDrone.hash(p.name + '|' + (p.country_code || ''));
  const coords = (lat, lng) => Math.abs(lat).toFixed(2) + '° ' + (lat >= 0 ? 'N' : 'S') + ' · ' + Math.abs(lng).toFixed(2) + '° ' + (lng >= 0 ? 'E' : 'W');
  const isCountry = (p) => String(p.feature_code || '').indexOf('PCL') === 0;

  function showPlace(p, extra) {
    const geo = { name: p.name, en: p.en, lat: p.latitude, lng: p.longitude };
    scene.setPlace(Object.assign({ seed: seedOf(p) }, geo));
    EcoVideo.setPlace(geo);
    $('cineName').textContent = p.name;
    $('cineSub').textContent = [isCountry(p) ? 'Ел' : p.admin1, !isCountry(p) ? p.country : null].filter(Boolean).join(', ') +
      (p.latitude != null ? (p.admin1 || !isCountry(p) ? ' · ' : '') + coords(p.latitude, p.longitude) : '') + (extra ? ' · ' + extra : '') +
      (scene.shot ? ' · ' + scene.shot : '');
    if (extra) $('cineAqi').hidden = true; // жаңа қала жазылып жатыр: ескі AQI көрсеткіші жасырылады
  }

  // ---------- Жазған сайын ұсыныстар + бейне жаңаруы ----------
  const sug = $('suggest');
  let sugTimer = 0;
  let sugId = 0;

  function hideSuggest() { sug.hidden = true; sug.innerHTML = ''; }

  function renderSuggest(list) {
    sug.innerHTML = '';
    list.forEach((r) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.innerHTML = '<span>' + EcoUtil.escapeHtml(r.name) + ' <small>' + EcoUtil.escapeHtml([r.admin1, r.country].filter(Boolean).join(', ')) + '</small></span>' +
        '<span class="kind">' + (isCountry(r) ? 'ел' : 'қала') + '</span>';
      b.addEventListener('click', () => {
        $('cityInput').value = r.name;
        hideSuggest();
        checkCity(r.name, r);
      });
      li.appendChild(b);
      sug.appendChild(li);
    });
    sug.hidden = !list.length;
  }

  async function suggest(q) {
    const id = ++sugId;
    try {
      const list = await EcoUtil.geocode(q, 6);
      if (id !== sugId) return;
      renderSuggest(list);
      if (list.length) showPlace(list[0], 'табылды'); else $('cineSub').textContent = 'Табылмады: атауын басқаша жазып көріңіз';
    } catch (e) { if (id === sugId) hideSuggest(); }
  }

  $('cityInput').addEventListener('input', () => {
    const v = $('cityInput').value.trim();
    clearTimeout(sugTimer);
    $('cineName').textContent = v || '…';
    if (v.length < 2) { sugId++; hideSuggest(); $('cineSub').textContent = 'Қала не елдің атын жазыңыз'; return; }
    $('cineSub').textContent = 'Іздеу…';
    sugTimer = setTimeout(() => suggest(v), 280);
  });
  $('cityInput').addEventListener('keydown', (e) => { if (e.key === 'Escape') hideSuggest(); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.cine-search')) hideSuggest(); });

  async function checkCity(name, preset) {
    const status = $('aqiStatus');
    setStatus(status, 'Іздеу…');
    $('aqiResult').hidden = true;
    $('cineAqi').hidden = true;
    sugId++;
    hideSuggest();
    try {
      let p = preset;
      if (!p) {
        const found = await EcoUtil.geocode(name, 1);
        if (!found.length) { setStatus(status, 'Қала немесе ел табылмады. Атауын басқаша жазып көріңіз.', 'err'); $('cineSub').textContent = 'Табылмады'; return; }
        p = found[0];
      }
      showPlace(p);
      const cur = POLLUTANTS.map((x) => x.key).concat(['european_aqi']).join(',');
      const air = await EcoUtil.getJSON('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + p.latitude + '&longitude=' + p.longitude +
        '&current=' + cur + '&hourly=pm2_5&forecast_days=2&timezone=auto');
      render(p, air);
      setStatus(status, '');
      $('aqiHint').hidden = true;
      const ai = EcoUtil.aqiInfo(air.current.european_aqi);
      scene.setPlace({ aqi: air.current.european_aqi });
      $('cineAqi').hidden = false;
      $('cineAqi').style.setProperty('--c', ai.color);
      $('cineAqiVal').textContent = air.current.european_aqi == null ? '–' : String(Math.round(air.current.european_aqi));
      $('cineAqiLabel').textContent = ai.label;
    } catch (e) {
      setStatus(status, 'Деректерді жүктеу мүмкін болмады. Интернетті тексеріп, қайталап көріңіз.', 'err');
    }
  }

  function render(place, air) {
    const c = air.current;
    const aqi = c.european_aqi;
    const info = EcoUtil.aqiInfo(aqi);
    $('aqiResult').hidden = false;
    $('aqiNum').textContent = aqi == null ? '–' : Math.round(aqi);
    $('aqiNum').style.color = info.color;
    $('aqiLabel').textContent = info.label;
    $('aqiPlace').textContent = [place.name, place.admin1, place.country].filter(Boolean).join(', ');
    const pos = aqi == null ? 0 : Math.min(100, aqi);
    requestAnimationFrame(() => { $('aqiMarker').style.left = 'calc(' + pos + '% - 2px)'; });

    const box = $('pollutants');
    box.innerHTML = '';
    POLLUTANTS.forEach((p) => {
      const v = c[p.key];
      const ratio = v == null ? null : v / p.who;
      const el = document.createElement('div');
      el.className = 'pollutant';
      let whoTxt = '';
      if (ratio != null) {
        whoTxt = '<div class="who ' + (ratio > 1 ? 'over' : 'under') + '">' +
          (ratio > 1 ? 'ДДҰ нормасынан ' + ratio.toFixed(1) + '× жоғары' : 'ДДҰ нормасы шегінде') + '</div>';
      }
      el.innerHTML = '<div class="name">' + p.name + '</div><div class="v">' + (v == null ? '–' : v.toFixed(1)) +
        ' <small class="muted">' + p.unit + '</small></div>' + whoTxt;
      box.appendChild(el);
    });
    drawPm($('pmChart'), air.hourly.pm2_5, air.hourly.time, c.time);
  }

  function drawPm(canvas, vals, times, nowIso) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const pad = { l: 40, r: 8, t: 12, b: 24 };
    const n = Math.min(48, vals.length);
    const max = Math.max(20, ...vals.slice(0, n).filter((v) => v != null)) * 1.1;
    const bw = (W - pad.l - pad.r) / n;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#93b7c2';
    ctx.strokeStyle = 'rgba(213,235,240,0.12)';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (H - pad.t - pad.b) * (1 - i / 4);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
      ctx.fillText(((max * i) / 4).toFixed(0), 6, y + 4);
    }
    let nowIdx = times.indexOf(nowIso);
    if (nowIdx < 0) nowIdx = 0;
    for (let i = 0; i < n; i++) {
      const v = vals[i];
      if (v == null) continue;
      const h = (v / max) * (H - pad.t - pad.b);
      ctx.fillStyle = v <= 15 ? '#34d399' : v <= 35 ? '#fbbf24' : v <= 55 ? '#fb923c' : '#f87171';
      ctx.globalAlpha = i < nowIdx ? 0.4 : 1;
      ctx.fillRect(pad.l + i * bw + 1, H - pad.b - h, Math.max(1, bw - 2), h);
      ctx.globalAlpha = 1;
      if (i % 6 === 0) {
        ctx.fillStyle = '#93b7c2';
        ctx.fillText(times[i].slice(11, 16), pad.l + i * bw - 10, H - 6);
      }
    }
    const x = pad.l + nowIdx * bw + bw / 2;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, H - pad.b); ctx.stroke();
    ctx.lineWidth = 1;
  }

  $('cityForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('cityInput').value.trim();
    if (v) checkCity(v);
  });

  // ---------- Хабарламалар ----------
  const CATS = { air: 'Ауа', water: 'Су', waste: 'Қоқыс', forest: 'Орман', noise: 'Шу', other: 'Басқа' };
  const COLORS = ['#34d399', '#a3e635', '#fbbf24', '#fb923c', '#f87171'];
  const LOCAL_KEY = 'eco_reports_local';

  $('sev').addEventListener('input', () => { $('sevOut').textContent = $('sev').value; });

  $('btnGeo').addEventListener('click', () => {
    if (!navigator.geolocation) { setStatus($('repStatus'), 'Браузер геолокацияны қолдамайды.', 'err'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { $('repLocation').value = pos.coords.latitude.toFixed(4) + ', ' + pos.coords.longitude.toFixed(4); },
      () => setStatus($('repStatus'), 'Орынды анықтау мүмкін болмады. Қолмен енгізіңіз.', 'err')
    );
  });

  function renderReports(list) {
    const box = $('repList');
    box.innerHTML = '';
    if (!list.length) { box.innerHTML = '<p class="muted">Әзірге хабарлама жоқ. Біріншісін қалдырыңыз.</p>'; return; }
    list.forEach((r) => {
      const el = document.createElement('article');
      el.className = 'report';
      el.style.setProperty('--c', COLORS[Math.max(0, Math.min(4, r.severity - 1))]);
      el.innerHTML = '<header><strong>' + EcoUtil.escapeHtml(r.location) + '</strong>' +
        '<span class="badge">' + (CATS[r.category] || 'Басқа') + '</span>' +
        '<span class="badge">Қауіп: ' + r.severity + '/5</span></header>' +
        '<p>' + EcoUtil.escapeHtml(r.description) + '</p>' +
        '<small class="muted">' + EcoUtil.escapeHtml(r.author) + ' · ' + EcoUtil.escapeHtml(r.created_at || '') + '</small>';
      box.appendChild(el);
    });
  }

  function loadReports() {
    renderReports(EcoUtil.store.get(LOCAL_KEY, []));
  }

  $('reportForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const data = {
      author: f.author.value.trim(),
      location: f.location.value.trim(),
      category: f.category.value,
      severity: parseInt(f.severity.value, 10),
      description: f.description.value.trim(),
      created_at: new Date().toISOString().slice(0, 16).replace('T', ' ')
    };
    const list = EcoUtil.store.get(LOCAL_KEY, []);
    list.unshift(data);
    EcoUtil.store.set(LOCAL_KEY, list.slice(0, 50));
    setStatus($('repStatus'), 'Рақмет! Хабарлама сақталды.', 'ok');
    f.reset();
    $('sevOut').textContent = '3';
    loadReports();
  });

  checkCity('Алматы');
  loadReports();
})();
