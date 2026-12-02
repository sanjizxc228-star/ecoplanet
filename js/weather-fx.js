/* Ауа райы эффектілері: жаңбыр, экран әйнегіндегі тамшылар, найзағай, қар, тұман, бұлт, күн */
class WeatherFX {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = 'none';
    this.k = 1;
    this.isDay = true;
    this.items = [];
    this.glass = [];
    this.bolts = [];
    this.flash = 0;
    this.nextBolt = 1;
    this.raf = 0;
    this.last = 0;
    this.time = 0;
    this.onLightning = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const r = this.c.getBoundingClientRect();
    const d = window.devicePixelRatio || 1;
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.c.width = this.w * d;
    this.c.height = this.h * d;
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  static rand(a, b) { return a + Math.random() * (b - a); }

  count() {
    const area = (this.w * this.h) / 800000;
    switch (this.mode) {
      case 'rain': return Math.min(1000, Math.round(170 * this.k * area + 60));
      case 'storm': return Math.min(1200, Math.round(240 * this.k * area + 90));
      case 'snow': return Math.min(320, Math.round(110 * this.k * area + 50));
      case 'fog': return 8;
      case 'clouds': return 9;
      case 'clear': return this.isDay ? 0 : 110;
      default: return 0;
    }
  }

  spawn(initial) {
    const R = WeatherFX.rand;
    const { w, h } = this;
    switch (this.mode) {
      case 'rain':
      case 'storm':
        return { x: R(-120, w + 120), y: initial ? R(0, h) : R(-120, 0), len: R(12, 30), v: R(850, 1300), a: R(0.25, 0.65) };
      case 'snow':
        return { x: R(0, w), y: initial ? R(0, h) : R(-20, 0), r: R(1, 4), v: R(25, 85), ph: R(0, 6.28), sw: R(14, 42) };
      case 'fog':
      case 'clouds':
        return { x: R(-300, w), y: R(0, h * 0.75), r: R(160, 340), v: R(8, 26), a: R(0.09, 0.22) };
      default:
        return { x: R(0, w), y: R(0, h), r: R(0.5, 1.8), ph: R(0, 6.28) };
    }
  }

  set(mode, k = 1, isDay = true) {
    this.resize();
    this.mode = mode;
    this.k = k;
    this.isDay = isDay;
    this.items = [];
    this.glass = [];
    this.bolts = [];
    this.flash = 0;
    const n = this.count();
    for (let i = 0; i < n; i++) this.items.push(this.spawn(true));
    this.nextBolt = 0.8 + Math.random() * 1.5;
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame((t) => this.loop(t));
    }
  }

  // Эффектіні тоқтатпай қарқынды өзгерту (жаңбыр демосы үшін)
  setIntensity(k) {
    this.k = k;
    const n = this.count();
    while (this.items.length < n) this.items.push(this.spawn(true));
    if (this.items.length > n) this.items.length = n;
  }

  // Найзағайды дереу соғу
  strike() {
    this.bolts.push(this.makeBolt());
    this.flash = 1;
    if (typeof this.onLightning === 'function') this.onLightning();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.mode = 'none';
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  loop(t) {
    if (this.mode === 'none') { this.raf = 0; return; }
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this.time += dt;
    this.step(dt);
    this.raf = requestAnimationFrame((tt) => this.loop(tt));
  }

  makeBolt() {
    const R = WeatherFX.rand;
    const { w, h } = this;
    const pts = [];
    let x = R(w * 0.15, w * 0.85);
    let y = 0;
    const endY = R(h * 0.5, h * 0.88);
    while (y < endY) {
      pts.push([x, y]);
      x += R(-45, 45);
      y += R(18, 46);
    }
    const branches = [];
    for (let i = 3; i < pts.length - 2; i++) {
      if (Math.random() < 0.28) {
        let bx = pts[i][0];
        let by = pts[i][1];
        const dir = Math.random() < 0.5 ? -1 : 1;
        const b = [[bx, by]];
        for (let k = 0; k < 4; k++) {
          bx += dir * R(10, 45);
          by += R(14, 34);
          b.push([bx, by]);
        }
        branches.push(b);
      }
    }
    return { pts, branches, life: 1 };
  }

  drawPath(pts) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  step(dt) {
    const ctx = this.ctx;
    const { w, h } = this;
    ctx.clearRect(0, 0, w, h);

    const tintMap = { rain: 0.26, storm: 0.45, snow: 0.1, fog: 0.16, clouds: 0.12, clear: 0 };
    const tint = (tintMap[this.mode] || 0) + (this.isDay ? 0 : 0.3);
    if (tint > 0) {
      ctx.fillStyle = 'rgba(8,16,32,' + Math.min(0.7, tint) + ')';
      ctx.fillRect(0, 0, w, h);
    }

    if (this.mode === 'rain' || this.mode === 'storm') this.drawRain(dt);
    else if (this.mode === 'snow') this.drawSnow(dt);
    else if (this.mode === 'fog' || this.mode === 'clouds') this.drawClouds(dt);
    else if (this.mode === 'clear') this.drawClear();

    if (this.flash > 0) {
      ctx.fillStyle = 'rgba(205,225,255,' + (this.flash * 0.55) + ')';
      ctx.fillRect(0, 0, w, h);
      this.flash -= dt * 3.4;
    }
  }

  drawRain(dt) {
    const ctx = this.ctx;
    const { w, h } = this;
    const R = WeatherFX.rand;
    const storm = this.mode === 'storm';
    const slant = (storm ? 0.38 : 0.16) + Math.min(0.2, Math.max(0, this.k - 1.5) * 0.05);

    // жоғарыдағы қара бұлттар
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.4);
    g.addColorStop(0, 'rgba(10,15,25,' + (storm ? 0.7 : 0.5) + ')');
    g.addColorStop(1, 'rgba(10,15,25,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h * 0.4);

    // найзағай
    if (storm) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.strike();
        if (this.k > 3.4 && Math.random() < 0.5) this.bolts.push(this.makeBolt());
        this.nextBolt = R(1.6, 5) / Math.max(0.7, this.k / 2.2);
      }
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const b of this.bolts) {
        const alpha = b.life * (Math.random() > 0.85 ? 0.4 : 1);
        ctx.shadowColor = '#a5c8ff';
        ctx.shadowBlur = 26;
        ctx.strokeStyle = 'rgba(255,255,255,' + alpha + ')';
        ctx.lineWidth = 3.2;
        this.drawPath(b.pts);
        ctx.lineWidth = 1.5;
        b.branches.forEach((br) => this.drawPath(br));
        ctx.shadowBlur = 0;
        b.life -= dt * 2.2;
      }
      this.bolts = this.bolts.filter((b) => b.life > 0);
    }

    // жаңбыр сызықтары
    ctx.strokeStyle = 'rgba(190,212,242,0.55)';
    ctx.lineWidth = 1 + Math.min(1.2, this.k * 0.14);
    ctx.beginPath();
    for (const d of this.items) {
      ctx.globalAlpha = d.a;
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * slant, d.y + d.len);
      d.y += d.v * dt;
      d.x -= d.v * slant * dt;
      if (d.y > h + 30) Object.assign(d, this.spawn(false));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    this.drawGlass(dt);
  }

  // Экран әйнегіндегі тамшылар: өседі, ауырлағанда ағып түседі
  drawGlass(dt) {
    const ctx = this.ctx;
    const { w, h } = this;
    const R = WeatherFX.rand;
    if (Math.random() < dt * 4 * this.k && this.glass.length < 55) {
      this.glass.push({ x: R(0, w), y: R(0, h * 0.92), r: 0, rMax: R(3, 9.5), vy: 0, slide: false, trail: [], life: R(7, 14) });
    }
    for (const d of this.glass) {
      if (d.r < d.rMax) d.r += dt * 6;
      else if (!d.slide && d.rMax > 5.5 && Math.random() < dt * 0.9) d.slide = true;
      if (d.slide) {
        d.vy = Math.min(170, d.vy + dt * 70);
        d.y += d.vy * dt;
        d.x += Math.sin(d.y * 0.05) * 0.25;
        d.trail.push([d.x, d.y]);
        if (d.trail.length > 28) d.trail.shift();
        d.r -= dt * 0.35;
      } else {
        d.life -= dt;
      }
      if (d.trail.length > 1) {
        ctx.strokeStyle = 'rgba(200,222,255,0.2)';
        ctx.lineWidth = Math.max(1, d.r * 0.55);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(d.trail[0][0], d.trail[0][1]);
        for (const p of d.trail) ctx.lineTo(p[0], p[1]);
        ctx.stroke();
      }
      const fade = d.slide ? 1 : Math.max(0, Math.min(1, d.life / 2));
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.r, d.r * 1.25, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(190,215,255,0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.4, Math.max(0.5, d.r * 0.25), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    this.glass = this.glass.filter((d) => d.r > 1.4 && d.y < h + 30 && d.life > 0);
  }

  drawSnow(dt) {
    const ctx = this.ctx;
    const { h } = this;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (const f of this.items) {
      f.y += f.v * dt;
      f.x += Math.sin(this.time + f.ph) * f.sw * dt;
      if (f.y > h + 8) Object.assign(f, this.spawn(false));
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawClouds(dt) {
    const ctx = this.ctx;
    const { w } = this;
    const fog = this.mode === 'fog';
    for (const b of this.items) {
      b.x += b.v * dt;
      if (b.x - b.r > w) b.x = -b.r;
      const a = fog ? b.a * 1.5 : b.a;
      const col = fog ? '215,225,235' : '232,238,248';
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, 'rgba(' + col + ',' + a + ')');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
  }

  drawClear() {
    const ctx = this.ctx;
    const { w, h } = this;
    if (this.isDay) {
      const cx = w * 0.82;
      const cy = h * 0.16;
      const R = Math.min(w, h) * 0.55;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, 'rgba(255,236,150,0.6)');
      g.addColorStop(0.35, 'rgba(255,200,80,0.2)');
      g.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.time * 0.06);
      ctx.fillStyle = 'rgba(255,230,140,0.07)';
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(R * 1.4, -R * 0.07);
        ctx.lineTo(R * 1.4, R * 0.07);
        ctx.fill();
      }
      ctx.restore();
    } else {
      for (const s of this.items) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 1.5 + s.ph));
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}

window.WeatherFX = WeatherFX;
