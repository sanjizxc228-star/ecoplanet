/* Сахна «қала үстінен дрон»: қала атына қарай силуэт, AQI-ға қарай смог (иллюстрациялық симуляция) */
(function () {
  'use strict';
  const { rng, lerp, clamp, mix } = EcoDrone;

  const TW = 2000; // бір қабаттың қайталанатын ені
  const SPEED = [7, 16, 34, 68];
  const BASE = [0.71, 0.745, 0.8, 0.9];

  const mixArr = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const rgb = (c, a = 1) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')';

  class CityScene {
    constructor() {
      this.haze = 0.18;
      this.target = 0.18;
      this.smoke = 0;
      this.parts = [];
      this.dust = [];
      this.cars = [];
      this.swipe = 1;
      this.seed = 1;
      this.build(1);
      const R = rng(99);
      for (let i = 0; i < 9; i++) this.cars.push({ x: R() * 1400, lane: i % 3, v: 120 + R() * 90, dir: i % 2 ? 1 : -1, w: 10 + R() * 8 });
      for (let i = 0; i < 90; i++) this.dust.push({ x: R() * 1500, y: R() * 540, v: 40 + R() * 90, r: 0.6 + R() * 1.6, a: R() });
      this.emit = 0;
    }

    setPlace(opts) {
      if (opts.seed != null && opts.seed !== this.seed) {
        this.seed = opts.seed;
        this.build(opts.seed);
        this.swipe = 0;
      }
      const aqi = opts.aqi;
      this.target = aqi == null ? 0.18 : clamp(aqi / 90, 0.06, 1);
      this.smoke = aqi == null ? 0.2 : clamp((aqi - 30) / 60, 0, 1);
    }

    build(seed) {
      const R = rng(seed);
      this.ridge = { a: R() * 6, b: R() * 6, c: R() * 6 };
      this.layers = [0, 1, 2, 3].map((l) => {
        const hMin = [36, 56, 80, 110][l];
        const hMax = [100, 150, 220, 320][l];
        const wMin = [16, 24, 32, 42][l];
        const wMax = [40, 56, 76, 104][l];
        const bl = [];
        let x = -20;
        let i = 0;
        while (x < TW) {
          const w = wMin + R() * (wMax - wMin);
          let h = hMin + Math.pow(R(), 1.7) * (hMax - hMin);
          const tower = R() < 0.07;
          if (tower) h *= 1.55;
          bl.push({ x, w, h, tower, step: R() < 0.3, id: i++, chim: null });
          x += w + (R() < 0.22 ? R() * 16 : 0);
        }
        if (l === 1 || l === 2) {
          for (let k = 0; k < 2; k++) {
            const b = bl[Math.floor(R() * bl.length)];
            b.chim = { dx: b.w * (0.3 + R() * 0.4), h: 34 + R() * 34 };
          }
        }
        return bl;
      });
    }

    palette() {
      const h = this.haze;
      return {
        top: mixArr([16, 40, 88], [78, 82, 94], h),
        mid: mixArr([104, 92, 152], [150, 128, 112], h),
        hor: mixArr([255, 168, 108], [190, 150, 108], h),
        haze: mixArr([164, 150, 176], [160, 132, 98], h)
      };
    }

    draw(ctx, W, H, t, dt) {
      this.haze += (this.target - this.haze) * Math.min(1, dt * 1.6);
      if (this.swipe < 1) this.swipe = Math.min(1, this.swipe + dt / 0.9);
      const h = this.haze;
      const P = this.palette();

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(1.04, 1.04);
      ctx.rotate(Math.sin(t * 0.25) * 0.006);
      ctx.translate(-W / 2, -H / 2 + Math.sin(t * 0.5) * 4);

      // аспан
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.75);
      sky.addColorStop(0, rgb(P.top));
      sky.addColorStop(0.55, rgb(P.mid));
      sky.addColorStop(1, rgb(P.hor));
      ctx.fillStyle = sky;
      ctx.fillRect(-30, -30, W + 60, H + 60);

      // күн
      const sx = W * 0.7;
      const sy = H * 0.6;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 300);
      sg.addColorStop(0, 'rgba(255,214,150,' + (0.7 - h * 0.35) + ')');
      sg.addColorStop(1, 'rgba(255,170,110,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 300, sy - 300, 600, 600);
      ctx.fillStyle = 'rgba(255,238,190,' + (1 - h * 0.55) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, 38 - h * 6, 0, 6.283); ctx.fill();

      // тау сілемі
      const off0 = (t * 3) % 1000;
      ctx.fillStyle = rgb(mixArr(mixArr(P.mid, [40, 50, 90], 0.55), P.haze, h * 0.7));
      ctx.beginPath();
      ctx.moveTo(-10, H);
      for (let x = -10; x <= W + 10; x += 12) {
        const u = x + off0;
        const y = H * 0.6 - 40 * Math.sin(u * 0.004 + this.ridge.a) - 26 * Math.sin(u * 0.011 + this.ridge.b) - 12 * Math.sin(u * 0.03 + this.ridge.c);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W + 10, H);
      ctx.closePath();
      ctx.fill();

      // қалалық қабаттар
      for (let l = 0; l < 4; l++) {
        const depth = l / 3;
        const baseY = H * BASE[l];
        const off = (t * SPEED[l]) % TW;
        const dark = mixArr([46, 52, 84], [10, 14, 26], depth);
        const col = mixArr(dark, P.haze, (1 - depth) * (0.25 + h * 0.6));
        const colTop = mixArr(col, P.hor, 0.12 * (1 - depth));
        const lit = l >= 2;
        for (let tile = 0; tile * TW - off < W + 100; tile++) {
          const ox = tile * TW - off;
          const bl = this.layers[l];
          for (let i = 0; i < bl.length; i++) {
            const b = bl[i];
            const x = ox + b.x;
            if (x > W + 40 || x + b.w < -40) continue;
            const y = baseY - b.h;
            const g = ctx.createLinearGradient(0, y, 0, baseY);
            g.addColorStop(0, rgb(colTop));
            g.addColorStop(1, rgb(col));
            ctx.fillStyle = g;
            ctx.fillRect(x, y, b.w, b.h + 2);
            if (b.step) ctx.fillRect(x + b.w * 0.2, y - 9 - l * 2, b.w * 0.6, 10 + l * 2);
            if (b.tower) {
              ctx.fillRect(x + b.w * 0.47, y - 28, 2, 28);
              if (lit && Math.floor(t * 1.4 + b.id) % 2 === 0) {
                ctx.fillStyle = 'rgba(255,70,60,0.95)';
                ctx.beginPath(); ctx.arc(x + b.w * 0.47 + 1, y - 28, 2.2, 0, 6.283); ctx.fill();
              }
            }
            if (b.chim) {
              ctx.fillStyle = rgb(mixArr(col, [0, 0, 0], 0.2));
              ctx.fillRect(x + b.chim.dx, y - b.chim.h, 6 + l, b.chim.h + 2);
              ctx.fillStyle = 'rgba(255,90,60,0.9)';
              ctx.fillRect(x + b.chim.dx, y - b.chim.h, 6 + l, 2);
              if (this.smoke > 0.05 && x > 0 && x < W) {
                this.emit += dt * (1 + this.smoke * 5);
                if (this.emit > 1 && this.parts.length < 160) {
                  this.emit = 0;
                  this.parts.push({ x: x + b.chim.dx + 3, y: y - b.chim.h, r: 3 + l * 1.5, life: 0, vx: -SPEED[l] * 0.8 + 8, l });
                }
              }
            }
            if (lit) {
              const cw = 8;
              const ch = 12;
              const cols = Math.floor((b.w - 6) / cw);
              const rows = Math.floor((b.h - 8) / ch);
              ctx.fillStyle = 'rgba(255,214,130,' + (0.85 - h * 0.35) + ')';
              for (let cy = 0; cy < rows; cy++) {
                for (let cx = 0; cx < cols; cx++) {
                  const hv = Math.imul(b.id * 73856093 ^ cx * 19349663 ^ cy * 83492791 ^ this.seed, 2654435761) >>> 0;
                  if ((hv % 100) < 34) ctx.fillRect(x + 4 + cx * cw, y + 6 + cy * ch, 4, 6);
                }
              }
            }
          }
        }
        // қабат арасындағы смог
        const hg = ctx.createLinearGradient(0, baseY - 260, 0, baseY + 40);
        hg.addColorStop(0, rgb(P.haze, 0));
        hg.addColorStop(0.7, rgb(P.haze, h * (0.55 - l * 0.1) + 0.04));
        hg.addColorStop(1, rgb(P.haze, h * (0.7 - l * 0.12) + 0.06));
        ctx.fillStyle = hg;
        ctx.fillRect(-30, baseY - 260, W + 60, H - baseY + 300);

        if (l === 2) this.drawSmoke(ctx, dt, h);
      }

      // жол
      const roadY = H * 0.88;
      ctx.fillStyle = '#12161f';
      ctx.fillRect(-30, roadY, W + 60, H - roadY + 40);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(-30, roadY, W + 60, 2);
      const dashOff = (t * 260) % 80;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let x = -80; x < W + 80; x += 80) {
        ctx.fillRect(x - dashOff, roadY + (H - roadY) * 0.45, 40, 3);
      }
      this.cars.forEach((c) => {
        c.x += c.dir * c.v * dt;
        if (c.x > W + 80) c.x = -80;
        if (c.x < -80) c.x = W + 80;
        const y = roadY + 10 + c.lane * ((H - roadY - 16) / 3.4);
        ctx.fillStyle = c.dir < 0 ? 'rgba(255,244,214,0.95)' : 'rgba(255,60,60,0.95)';
        const g = ctx.createRadialGradient(c.x, y, 0, c.x, y, 26);
        g.addColorStop(0, c.dir < 0 ? 'rgba(255,240,200,0.5)' : 'rgba(255,60,60,0.45)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(c.x - 26, y - 26, 52, 52);
        ctx.fillStyle = c.dir < 0 ? '#fff6d8' : '#ff4a4a';
        ctx.fillRect(c.x - c.w / 2, y - 1.5, 3.5, 3);
        ctx.fillRect(c.x + c.w / 2 - 3.5, y - 1.5, 3.5, 3);
      });

      // шаң бөлшектері
      ctx.fillStyle = 'rgba(230,214,190,1)';
      const nd = Math.round(this.dust.length * clamp(h * 1.2, 0.1, 1));
      for (let i = 0; i < nd; i++) {
        const d = this.dust[i];
        d.x -= d.v * dt;
        d.y += Math.sin(t + d.a * 6) * 0.15;
        if (d.x < -10) { d.x = W + 10; d.y = Math.random() * H; }
        ctx.globalAlpha = 0.12 + 0.28 * d.a * h;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // виньетка + қала ауысқандағы сканер сызығы
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.65);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
      if (this.swipe < 1) {
        const x = this.swipe * (W + 200) - 100;
        const g = ctx.createLinearGradient(x - 90, 0, x + 10, 0);
        g.addColorStop(0, 'rgba(76,201,240,0)');
        g.addColorStop(1, 'rgba(76,201,240,0.35)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 90, 0, 100, H);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillRect(x + 9, 0, 2, H);
      }
    }

    drawSmoke(ctx, dt, h) {
      const col = mixArr([80, 80, 88], [120, 100, 80], h);
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y -= (16 + p.l * 6) * dt;
        p.r += dt * 9;
        if (p.life > 6) { this.parts.splice(i, 1); continue; }
        ctx.fillStyle = rgb(col, 0.28 * (1 - p.life / 6));
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
  }

  EcoDrone.scenes.city = CityScene;
  EcoDrone.mixColor = mix;
})();
