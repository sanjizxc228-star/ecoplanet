/* Климат өзгерісі: Open-Meteo (ERA5) архивінен 1980–2024 орташа жылдық температура */
const Climate = (() => {
  'use strict';

  async function load(lat, lng) {
    const url = 'https://archive-api.open-meteo.com/v1/archive?latitude=' + lat + '&longitude=' + lng +
      '&start_date=1980-01-01&end_date=2024-12-31&daily=temperature_2m_mean&timezone=GMT';
    const j = await EcoUtil.getJSON(url);
    const t = j.daily.time;
    const v = j.daily.temperature_2m_mean;
    const sum = {};
    const cnt = {};
    for (let i = 0; i < t.length; i++) {
      if (v[i] == null) continue;
      const y = t[i].slice(0, 4);
      sum[y] = (sum[y] || 0) + v[i];
      cnt[y] = (cnt[y] || 0) + 1;
    }
    const years = [];
    const vals = [];
    Object.keys(sum).sort().forEach((y) => {
      if (cnt[y] >= 330) { years.push(+y); vals.push(sum[y] / cnt[y]); }
    });
    if (years.length < 20) throw new Error('not enough data');

    const n = years.length;
    const mx = years.reduce((a, b) => a + b, 0) / n;
    const my = vals.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) { num += (years[i] - mx) * (vals[i] - my); den += (years[i] - mx) ** 2; }
    const slope = num / den;
    const avg = (from, to) => {
      const sel = vals.filter((_, i) => years[i] >= from && years[i] <= to);
      return sel.reduce((a, b) => a + b, 0) / sel.length;
    };
    const early = avg(1980, 1999);
    const late = avg(2005, 2024);
    return { years, vals, slope, intercept: my - slope * mx, early, late, delta: late - early };
  }

  function draw(canvas, d) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const pad = { l: 44, r: 12, t: 14, b: 28 };
    const min = Math.floor(Math.min(...d.vals) - 0.5);
    const max = Math.ceil(Math.max(...d.vals) + 0.5);
    const x0 = d.years[0];
    const x1 = d.years[d.years.length - 1];
    const bw = (W - pad.l - pad.r) / d.years.length;
    const yOf = (v) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
    const t0 = performance.now();

    function frame(t) {
      const p = Math.min(1, (t - t0) / 900);
      const e = 1 - Math.pow(1 - p, 3);
      ctx.clearRect(0, 0, W, H);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#93b7c2';
      ctx.strokeStyle = 'rgba(213,235,240,0.12)';
      ctx.lineWidth = 1;
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        const val = min + ((max - min) * i) / steps;
        const y = yOf(val);
        ctx.beginPath();
        ctx.moveTo(pad.l, y);
        ctx.lineTo(W - pad.r, y);
        ctx.stroke();
        ctx.fillText(val.toFixed(1) + '°', 4, y + 4);
      }
      d.years.forEach((yr, i) => {
        const v = d.vals[i];
        const z = (v - Math.min(...d.vals)) / (Math.max(...d.vals) - Math.min(...d.vals) || 1);
        ctx.fillStyle = 'hsl(' + (215 - z * 215) + ',78%,56%)';
        const yTop = yOf(min + (v - min) * e);
        ctx.fillRect(pad.l + i * bw + 1, yTop, Math.max(1, bw - 2), yOf(min) - yTop);
        if (yr % 10 === 0) {
          ctx.fillStyle = '#93b7c2';
          ctx.fillText(String(yr), pad.l + i * bw - 8, H - 8);
        }
      });
      // тренд сызығы
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad.l + bw / 2, yOf(d.intercept + d.slope * x0));
      ctx.lineTo(pad.l + bw / 2 + (W - pad.l - pad.r - bw) * e, yOf(d.intercept + d.slope * (x0 + (x1 - x0) * e)));
      ctx.stroke();
      ctx.setLineDash([]);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function describe(d) {
    const sign = d.delta >= 0 ? '+' : '';
    return 'Соңғы 20 жылда (2005–2024) орташа температура 1980–1999 жылдармен салыстырғанда ' +
      sign + d.delta.toFixed(1) + ' °C өзгерді. Сызықтық тренд: ' + (d.slope * 10 >= 0 ? '+' : '') +
      (d.slope * 10).toFixed(2) + ' °C / онжылдық (ақ сызық). Ось нөлден басталмайды. Дереккөз: Open-Meteo / ERA5.';
  }

  return { load, draw, describe };
})();

window.Climate = Climate;
