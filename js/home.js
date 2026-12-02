/* Басты бет: Қазақстан қалаларындағы тірі AQI */
(function () {
  'use strict';
  const CITIES = [
    { n: 'Алматы', lat: 43.238, lng: 76.945 },
    { n: 'Астана', lat: 51.169, lng: 71.449 },
    { n: 'Шымкент', lat: 42.315, lng: 69.587 },
    { n: 'Ақтау', lat: 43.65, lng: 51.15 }
  ];
  const box = document.getElementById('liveAqi');
  const url = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' +
    CITIES.map((c) => c.lat).join(',') + '&longitude=' + CITIES.map((c) => c.lng).join(',') +
    '&current=european_aqi,pm2_5&timezone=auto';

  EcoUtil.getJSON(url).then((data) => {
    const arr = Array.isArray(data) ? data : [data];
    box.innerHTML = '';
    arr.forEach((d, i) => {
      const aqi = d.current ? d.current.european_aqi : null;
      const pm = d.current ? d.current.pm2_5 : null;
      const info = EcoUtil.aqiInfo(aqi);
      const el = document.createElement('article');
      el.className = 'card aqi-card';
      el.style.setProperty('--c', info.color);
      el.innerHTML = '<div class="city">' + CITIES[i].n + '</div>' +
        '<div class="val">' + (aqi == null ? '–' : Math.round(aqi)) + '</div>' +
        '<div>' + info.label + '</div>' +
        '<div class="muted">PM2.5: ' + (pm == null ? '–' : pm.toFixed(1)) + ' мкг/м³</div>';
      box.appendChild(el);
      if (i === 0) {
        const tag = document.getElementById('orbAqi');
        if (tag && aqi != null) tag.textContent = 'AQI ' + Math.round(aqi);
        const kpi = document.getElementById('kpiAqi');
        if (kpi && aqi != null) { kpi.textContent = Math.round(aqi); kpi.style.color = info.color; }
      }
    });
  }).catch(() => {
    box.innerHTML = '<p class="muted">Деректерді жүктеу мүмкін болмады. Интернет байланысын тексеріңіз.</p>';
  });
})();
