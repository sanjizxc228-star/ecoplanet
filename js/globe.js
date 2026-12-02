/* Интерактивті Жер шары: басу -> ұшып бару, ауа райы, жергілікті уақыт, ауа сапасы, климат */
(function () {
  'use strict';

  const CITIES = [
    { n: 'Нью-Йорк', en: 'New York City', slug: 'new-york', lat: 40.7128, lng: -74.006 },
    { n: 'Алматы', en: 'Almaty', slug: 'almaty', lat: 43.238, lng: 76.945 },
    { n: 'Астана', en: 'Astana', slug: 'astana', lat: 51.169, lng: 71.449 },
    { n: 'Лондон', en: 'London', slug: 'london', lat: 51.5072, lng: -0.1276 },
    { n: 'Токио', en: 'Tokyo', slug: 'tokyo', lat: 35.6762, lng: 139.6503 },
    { n: 'Сидней', en: 'Sydney', slug: 'sydney', lat: -33.8688, lng: 151.2093 },
    { n: 'Рио-де-Жанейро', en: 'Rio de Janeiro', slug: 'rio-de-janeiro', lat: -22.9068, lng: -43.1729 },
    { n: 'Кейптаун', en: 'Cape Town', slug: 'cape-town', lat: -33.9249, lng: 18.4241 }
  ];

  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const fx = new WeatherFX($('fx'));
  fx.onLightning = () => {
    stage.classList.add('shake');
    setTimeout(() => stage.classList.remove('shake'), 380);
    RainAudio.thunder();
  };

  // ---------- Жаңбыр дыбысы (WebAudio, сыртқы файлсыз) ----------
  const RainAudio = (function () {
    let ac = null;
    let gain = null;
    let buf = null;
    let wantOn = false;
    let level = 0;
    function ensure() {
      if (ac) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      const len = ac.sampleRate * 2;
      buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 700;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 7500;
      gain = ac.createGain();
      gain.gain.value = 0;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(ac.destination);
      src.start();
      return true;
    }
    function apply() {
      if (!ac) return;
      if (ac.state === 'suspended') ac.resume();
      gain.gain.setTargetAtTime(wantOn && level > 0 ? Math.min(0.45, 0.03 + level * 0.055) : 0, ac.currentTime, 0.25);
    }
    return {
      enable(on) { wantOn = on; if (on && !ensure()) { wantOn = false; return false; } apply(); return on; },
      setLevel(k) { level = k; apply(); },
      thunder() {
        if (!ac || !wantOn || level <= 0) return;
        const t0 = ac.currentTime + 0.15 + Math.random() * 0.9;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 240;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(1, t0 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 2.8);
        src.connect(lp);
        lp.connect(g);
        g.connect(ac.destination);
        src.start(t0);
        src.stop(t0 + 3);
      }
    };
  })();

  let reqId = 0;
  let tz = null;
  let offsetSec = 0;
  let autoRotate = true;
  window.ecoContext = {};

  // ---------- Жер шары ----------
  const world = Globe()($('globeViz'))
    .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
    .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
    .backgroundImageUrl('https://unpkg.com/three-globe/example/img/night-sky.png')
    .atmosphereColor('#7fe3ff')
    .atmosphereAltitude(0.22)
    .pointsData(CITIES)
    .pointLat('lat')
    .pointLng('lng')
    .pointColor((d) => (d.sel ? '#ff7a59' : '#ffc857'))
    .pointAltitude(0.02)
    .pointRadius((d) => (d.sel ? 0.5 : 0.35))
    .pointLabel((d) => d.n)
    .onPointClick((d) => selectPlace(d.lat, d.lng, d.sel ? null : d.n))
    .onGlobeClick(({ lat, lng }) => selectPlace(lat, lng))
    .ringsData([])
    .ringColor(() => (t) => 'rgba(255,122,89,' + (1 - t) + ')')
    .ringMaxRadius(4)
    .ringPropagationSpeed(2)
    .ringRepeatPeriod(1100);

  const controls = world.controls();
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.45;

  function fit() {
    world.width(stage.clientWidth).height(stage.clientHeight);
    fx.resize();
  }
  fit();
  window.addEventListener('resize', fit);

  function setRotate(on) {
    autoRotate = on;
    controls.autoRotate = on;
    $('btnRotate').textContent = on ? '⏸ Айналуды тоқтату' : '▶ Айналдыру';
  }
  $('btnRotate').addEventListener('click', () => setRotate(!autoRotate));
  $('btnReset').addEventListener('click', () => {
    reqId++;
    fx.stop();
    clearFxButtons();
    labDetach();
    world.pointsData(CITIES).ringsData([]);
    world.pointOfView({ lat: 25, lng: 60, altitude: 2.4 }, 1500);
    $('placeCard').hidden = true;
    $('hint').hidden = false;
    resetPhotos();
    tz = null;
    window.ecoContext = {};
    setRotate(true);
  });

  // ---------- Қала батырмалары ----------
  const chips = $('cityChips');
  CITIES.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = c.n;
    b.addEventListener('click', () => selectPlace(c.lat, c.lng, c.n, c.en, c.slug));
    chips.appendChild(b);
  });

  // ---------- Ауа райы коды ----------
  function wmo(code, isDay) {
    if (code === 0) return { label: isDay ? 'Ашық аспан' : 'Ашық түн', fx: 'clear', k: 1, icon: isDay ? '☀️' : '🌙' };
    if (code <= 2) return { label: 'Ауыспалы бұлтты', fx: 'clouds', k: 1, icon: isDay ? '⛅' : '☁️' };
    if (code === 3) return { label: 'Бұлтты', fx: 'clouds', k: 1, icon: '☁️' };
    if (code === 45 || code === 48) return { label: 'Тұман', fx: 'fog', k: 1, icon: '🌫️' };
    if (code >= 51 && code <= 57) return { label: 'Сіркіреген жаңбыр', fx: 'rain', k: 0.6, icon: '🌦️' };
    if (code === 61) return { label: 'Әлсіз жаңбыр', fx: 'rain', k: 1, icon: '🌧️' };
    if (code === 63) return { label: 'Жаңбыр', fx: 'rain', k: 1.6, icon: '🌧️' };
    if (code === 65) return { label: 'Қатты жаңбыр', fx: 'rain', k: 2.4, icon: '🌧️' };
    if (code === 66 || code === 67) return { label: 'Мұзды жаңбыр', fx: 'rain', k: 1.6, icon: '🌧️' };
    if (code >= 71 && code <= 77) return { label: 'Қар', fx: 'snow', k: code >= 75 ? 2 : 1.2, icon: '❄️' };
    if (code >= 80 && code <= 82) return { label: 'Нөсер', fx: 'rain', k: code === 82 ? 2.8 : 1.8, icon: '🌧️' };
    if (code === 85 || code === 86) return { label: 'Қар нөсері', fx: 'snow', k: 2, icon: '🌨️' };
    if (code >= 95) return { label: 'Найзағай', fx: 'storm', k: 2.2, icon: '⛈️' };
    return { label: 'Белгісіз', fx: 'clouds', k: 1, icon: '🌡️' };
  }

  function clearFxButtons() {
    document.querySelectorAll('#fxBar .chip').forEach((b) => b.classList.remove('on'));
  }

  function applyFx(mode, k, isDay, fromLab) {
    fx.set(mode, k, isDay);
    clearFxButtons();
    const btn = document.querySelector('#fxBar [data-fx="' + mode + '"]');
    if (btn) btn.classList.add('on');
    if (!fromLab) labDetach();
  }

  // ---------- Rain Lab: жаңбыр демосы ----------
  const LEVELS = [
    { k: 0.7, name: 'Сіркіреген жаңбыр' },
    { k: 1.4, name: 'Жаңбыр' },
    { k: 2.3, name: 'Қатты жаңбыр' },
    { k: 3.4, name: 'Нөсер' },
    { k: 4.6, name: 'Құйынды нөсер' }
  ];
  const lab = { on: false, level: 2, bolt: false, sound: false };
  const meter = $('rainMeter').children;

  function labRender() {
    $('rainToggle').classList.toggle('on', lab.on);
    $('rainToggle').setAttribute('aria-pressed', String(lab.on));
    $('rainToggle').textContent = lab.on ? '✓ Демо қосулы · өшіру' : '▶ Жаңбыр демосын қосу';
    $('rainCtrl').hidden = !lab.on;
    for (let i = 0; i < meter.length; i++) {
      meter[i].classList.toggle('on', i < lab.level);
      meter[i].classList.toggle('hot', i >= 3);
    }
    $('rainLevelNo').textContent = String(lab.level);
    $('rainLevelName').textContent = LEVELS[lab.level - 1].name + (lab.bolt ? ' + найзағай' : '');
    $('rainLess').disabled = lab.level <= 1;
    $('rainMore').disabled = lab.level >= 5;
    $('rainMore').textContent = lab.level >= 5 ? 'Максимум' : '＋ Күшейту';
    $('rainBolt').classList.toggle('on', lab.bolt);
    $('rainBolt').setAttribute('aria-pressed', String(lab.bolt));
    $('rainBolt').textContent = lab.bolt ? '⚡ Найзағай қосулы' : '⚡ Найзағай қосу';
    $('rainSound').setAttribute('aria-pressed', String(lab.sound));
    $('rainSound').textContent = lab.sound ? '🔊 Дыбыс' : '🔇 Дыбыс';
  }

  function labStart() {
    lab.on = true;
    applyFx(lab.bolt ? 'storm' : 'rain', LEVELS[lab.level - 1].k, true, true);
    if (lab.bolt) fx.strike();
    RainAudio.setLevel(lab.level);
    labRender();
  }

  function labOff() {
    lab.on = false;
    fx.stop();
    clearFxButtons();
    RainAudio.setLevel(0);
    labRender();
  }

  // басқа эффект/орын таңдалғанда: демо күйін ғана тастаймыз
  function labDetach() {
    if (!lab.on) return;
    lab.on = false;
    RainAudio.setLevel(0);
    labRender();
  }

  $('rainToggle').addEventListener('click', () => (lab.on ? labOff() : labStart()));
  $('rainStop').addEventListener('click', labOff);
  $('rainMore').addEventListener('click', () => {
    if (lab.level >= 5) return;
    lab.level++;
    fx.setIntensity(LEVELS[lab.level - 1].k);
    RainAudio.setLevel(lab.level);
    labRender();
  });
  $('rainLess').addEventListener('click', () => {
    if (lab.level <= 1) return;
    lab.level--;
    fx.setIntensity(LEVELS[lab.level - 1].k);
    RainAudio.setLevel(lab.level);
    labRender();
  });
  $('rainBolt').addEventListener('click', () => {
    lab.bolt = !lab.bolt;
    applyFx(lab.bolt ? 'storm' : 'rain', LEVELS[lab.level - 1].k, true, true);
    if (lab.bolt) fx.strike();
    labRender();
  });
  $('rainSound').addEventListener('click', () => {
    lab.sound = RainAudio.enable(!lab.sound);
    RainAudio.setLevel(lab.on ? lab.level : 0);
    labRender();
  });
  labRender();

  // ---------- Іздеу (бірнеше нұсқа ұсынылады) ----------
  const sug = $('placeSuggest');
  const msg = $('searchMsg');
  let sugTimer = 0;
  let sugId = 0;
  const isCountry = (r) => /^PCL/.test(r.feature_code || '');

  function hideSuggest() { sugId++; sug.hidden = true; sug.innerHTML = ''; }

  function pickResult(r) {
    hideSuggest();
    msg.hidden = true;
    $('placeInput').value = r.name;
    const label = [r.name, r.country].filter(Boolean).join(', ');
    selectPlace(r.latitude, r.longitude, label, r.en || r.name);
  }

  function renderSuggest(list) {
    sug.innerHTML = '';
    list.forEach((r) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      const where = [r.admin1, r.country].filter(Boolean).join(', ');
      b.innerHTML = '<span>' + EcoUtil.escapeHtml(r.name) + ' <small>' + EcoUtil.escapeHtml(where) + '</small></span>' +
        '<span class="kind">' + (isCountry(r) ? 'ел' : 'қала') + '</span>';
      b.addEventListener('click', () => pickResult(r));
      li.appendChild(b);
      sug.appendChild(li);
    });
    sug.hidden = !list.length;
  }

  $('placeInput').addEventListener('input', () => {
    const v = $('placeInput').value.trim();
    clearTimeout(sugTimer);
    if (v.length < 2) { hideSuggest(); msg.hidden = true; return; }
    sugTimer = setTimeout(async () => {
      const id = ++sugId;
      try {
        const list = await EcoUtil.geocode(v, 6);
        if (id !== sugId) return;
        renderSuggest(list);
      } catch (err) { if (id === sugId) hideSuggest(); }
    }, 300);
  });
  $('placeInput').addEventListener('keydown', (e) => { if (e.key === 'Escape') hideSuggest(); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.stage-search')) hideSuggest(); });

  $('placeSearch').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearTimeout(sugTimer);
    const q = $('placeInput').value.trim();
    if (!q) return;
    hideSuggest();
    msg.hidden = false;
    msg.textContent = 'Іздеу…';
    try {
      const found = await EcoUtil.geocode(q, 6);
      if (!found.length) { msg.textContent = 'Табылмады: атауын басқаша жазып көріңіз'; return; }
      if (found.length > 1) {
        msg.textContent = 'Басқа нұсқалар да бар: тізімнен таңдаңыз';
        renderSuggest(found);
      } else {
        msg.hidden = true;
      }
      const r = found[0];
      $('placeInput').value = r.name;
      selectPlace(r.latitude, r.longitude, [r.name, r.country].filter(Boolean).join(', '), r.en || r.name);
    } catch (err) { msg.textContent = 'Желі қатесі: интернетті тексеріңіз'; }
  });

  const DEMO_K = { clear: 1, clouds: 1, rain: 1.8, storm: 2.4, snow: 1.6, fog: 1 };
  document.querySelectorAll('#fxBar [data-fx]').forEach((b) => {
    b.addEventListener('click', () => applyFx(b.dataset.fx, DEMO_K[b.dataset.fx], true));
  });

  // ---------- Уақыт ----------
  function tick() {
    if (!tz) return;
    const now = new Date();
    try {
      $('localTime').textContent = new Intl.DateTimeFormat('kk-KZ', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
      $('localDate').textContent = new Intl.DateTimeFormat('kk-KZ', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(now) + ' · ' + tz;
      window.ecoContext.time = $('localTime').textContent;
    } catch (e) { /* белгісіз белдеу */ }
  }
  setInterval(tick, 1000);

  function diffText(sec) {
    const userOffset = -new Date().getTimezoneOffset() * 60;
    const h = (sec - userOffset) / 3600;
    if (Math.abs(h) < 0.01) return 'Сіздің уақытыңызбен бірдей';
    const v = Number.isInteger(h) ? Math.abs(h) : Math.abs(h).toFixed(1);
    return 'Сіздің уақытыңыздан ' + v + ' сағат ' + (h > 0 ? 'алда' : 'артта');
  }

  // ---------- Деректер ----------
  async function getWeather(lat, lng) {
    return EcoUtil.getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lng +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,is_day' +
      '&wind_speed_unit=ms&timezone=auto');
  }
  async function getAir(lat, lng) {
    return EcoUtil.getJSON('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + lat + '&longitude=' + lng +
      '&current=european_aqi,pm2_5&timezone=auto');
  }
  async function getName(lat, lng) {
    const q = (lang) => EcoUtil.getJSON('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lng + '&localityLanguage=' + lang);
    const pickPlace = (j) => j.city || j.locality || j.principalSubdivision || '';
    let j = await q('kk');
    let place = pickPlace(j);
    // жергілікті жазу (араб, иероглиф т.б.) шықса — ағылшынша атауды аламыз
    if (place && !EcoUtil.isReadable(place)) {
      try { j = await q('en'); place = pickPlace(j); } catch (e) { /* kk нәтижесін қалдырамыз */ }
    }
    const country = EcoUtil.isReadable(j.countryName) ? j.countryName : '';
    return [place, country].filter(Boolean).join(', ');
  }

  const fmt = (v, unit, d = 0) => (v == null ? '–' : Number(v).toFixed(d) + ' ' + unit);

  // ---------- Қала суреттері (сол жақ баған + Story) ----------
  let photoList = [];
  let photoTitle = '';

  function resetPhotos() {
    photoList = [];
    photoTitle = '';
    $('photoRail').innerHTML = '';
    $('photoRail').hidden = true;
    $('photoStory').hidden = true;
    $('photoPlace').hidden = true;
    $('photoHint').hidden = false;
  }

  function renderPhotos(list, label) {
    photoList = list;
    photoTitle = label;
    const rail = $('photoRail');
    rail.innerHTML = '';
    rail.hidden = false;
    $('photoHint').hidden = true;
    $('photoStory').hidden = !list.length;
    if (!list.length) {
      rail.innerHTML = '<div class="ph ph-empty"><span>📷</span><b>' + EcoUtil.escapeHtml(label.split(',')[0]) + '</b><small>Сурет табылмады. Өз суретіңізді img/cities/ папкасына қосыңыз.</small></div>';
      return;
    }
    list.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ph';
      b.setAttribute('aria-label', 'Суретті ашу ' + (i + 1));
      const im = document.createElement('img');
      im.alt = label + ' · ' + (i + 1);
      im.loading = 'lazy';
      im.src = p.thumb;
      b.appendChild(im);
      if (p.credit) {
        const cap = document.createElement('span');
        cap.className = 'ph-credit';
        cap.textContent = p.credit;
        b.appendChild(cap);
      }
      b.addEventListener('click', () => openStory(i));
      rail.appendChild(b);
    });
    rail.scrollTop = 0;
    rail.scrollLeft = 0;
  }

  function openStory(start) {
    EcoStories.open({
      title: photoTitle.split(',')[0],
      emoji: '📍',
      start,
      slides: photoList.map((p) => ({ type: 'image', src: p.src, caption: photoTitle, credit: p.credit }))
    });
  }

  function showPhotos(lat, lng, label, en, slug, id) {
    $('photoHint').hidden = true;
    $('photoStory').hidden = true;
    $('photoPlace').hidden = false;
    $('photoPlace').textContent = '📍 ' + label;
    const rail = $('photoRail');
    rail.hidden = false;
    rail.innerHTML = '<div class="ph ph-skel" aria-label="Жүктелуде"></div><div class="ph ph-skel"></div><div class="ph ph-skel"></div>';
    EcoGallery.load({ lat, lng, name: label, en, slug }).then((list) => {
      if (id !== reqId) return;
      renderPhotos(list, label);
    }).catch(() => { if (id === reqId) renderPhotos([], label); });
  }

  $('photoStory').addEventListener('click', () => openStory(0));

  async function selectPlace(lat, lng, label, en, slug) {
    lng = ((lng + 540) % 360) - 180;
    lat = +lat.toFixed(3);
    lng = +lng.toFixed(3);
    const id = ++reqId;

    setRotate(false);
    fx.stop();
    clearFxButtons();
    labDetach();
    world.pointsData(CITIES.concat([{ n: label || 'Таңдалған нүкте', lat, lng, sel: true }])).ringsData([{ lat, lng }]);
    world.pointOfView({ lat, lng, altitude: 0.42 }, 1800);

    $('hint').hidden = true;
    $('placeCard').hidden = false;
    if (label) showPhotos(lat, lng, label, en, slug, id); else resetPhotos();
    $('placeName').textContent = label || 'Жүктелуде…';
    $('placeCoords').textContent = lat.toFixed(2) + '°, ' + lng.toFixed(2) + '°';
    $('wxIcon').textContent = '…';
    $('wxTemp').textContent = '--';
    $('wxLabel').textContent = 'Жүктелуде…';
    $('climateNote').textContent = 'Климат деректері жүктелуде…';
    $('climateChart').getContext('2d').clearRect(0, 0, 640, 320);

    const [wx, air, name] = await Promise.allSettled([getWeather(lat, lng), getAir(lat, lng), label ? Promise.resolve(label) : getName(lat, lng)]);
    if (id !== reqId) return;

    $('placeName').textContent = (name.status === 'fulfilled' && name.value) ? name.value : 'Мұхит / атаусыз аймақ';
    if (!label && name.status === 'fulfilled' && name.value) showPhotos(lat, lng, name.value, null, null, id);

    if (wx.status === 'fulfilled') {
      const w = wx.value;
      const c = w.current;
      const isDay = c.is_day === 1;
      const info = wmo(c.weather_code, isDay);
      tz = w.timezone;
      offsetSec = w.utc_offset_seconds;
      tick();
      $('timeDiff').textContent = diffText(offsetSec);
      $('wxIcon').textContent = info.icon;
      $('wxTemp').textContent = Math.round(c.temperature_2m) + ' °C';
      $('wxLabel').textContent = info.label;
      $('mFeels').textContent = fmt(c.apparent_temperature, '°C');
      $('mHum').textContent = fmt(c.relative_humidity_2m, '%');
      $('mWind').textContent = fmt(c.wind_speed_10m, 'м/с', 1);
      $('mPrec').textContent = fmt(c.precipitation, 'мм', 1);
      $('mPress').textContent = fmt(c.pressure_msl, 'гПа');
      $('mCloud').textContent = fmt(c.cloud_cover, '%');
      Object.assign(window.ecoContext, { place: $('placeName').textContent, temp: Math.round(c.temperature_2m), label: info.label });
      // камера жақындап болған соң эффектті қосамыз
      setTimeout(() => { if (id === reqId) applyFx(info.fx, info.k, isDay); }, 1400);
    } else {
      $('wxLabel').textContent = 'Ауа райы деректері қолжетімсіз';
      $('timeDiff').textContent = '';
    }

    if (air.status === 'fulfilled' && air.value.current) {
      const a = air.value.current;
      const info = EcoUtil.aqiInfo(a.european_aqi);
      $('mAqi').textContent = a.european_aqi == null ? '–' : Math.round(a.european_aqi) + ' · ' + info.label;
      $('mAqi').style.color = info.color;
      $('mPm').textContent = fmt(a.pm2_5, 'мкг/м³', 1);
      window.ecoContext.aqi = a.european_aqi == null ? null : Math.round(a.european_aqi);
    } else {
      $('mAqi').textContent = '–';
      $('mPm').textContent = '–';
    }

    Climate.load(lat, lng).then((d) => {
      if (id !== reqId) return;
      Climate.draw($('climateChart'), d);
      $('climateNote').textContent = Climate.describe(d);
    }).catch(() => {
      if (id === reqId) $('climateNote').textContent = 'Бұл нүкте үшін климат тарихын жүктеу мүмкін болмады.';
    });
  }

  world.pointOfView({ lat: 25, lng: 60, altitude: 2.4 }, 0);
})();
