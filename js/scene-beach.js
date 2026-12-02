/* Сахна «жағажай үстінен дрон»: ластанған су мен жағалау және тазалау режимі (иллюстрациялық симуляция).
   Әр кадр өз параметрлерімен ерекшеленеді: бағыт, биіктік, айналу, құрлық түрі, ауа райы, жарық. */
(function () {
  'use strict';
  const { rng, lerp, clamp, smooth } = EcoDrone;

  const CH = 600; // әлем «кесіндісінің» биіктігі
  const STEP = 3;
  const rgba = (c, a) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')';
  const mixA = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  const BAG = ['#f3f6f8', '#cfe3f0', '#2b2f33', '#e8d7a8', '#9ec5e0', '#f0f0f0'];
  const BOTTLE = ['#8fd0ef', '#a8e6c1', '#e9f4f8', '#f2a65a', '#c4e2ee'];
  const CAN = ['#c9ced3', '#d9473f', '#4aa3df', '#e0b84a'];
  const CRATE = ['#b7773c', '#3a77b8', '#c34a3a'];
  const SPECK = ['#f3f6f8', '#4aa3df', '#e0603a', '#e0b84a', '#7fb36b', '#b7773c', '#2b2f33'];
  const SKIN = ['#e0b08a', '#c68a5e', '#8d5a3a', '#f0c9a4'];
  const SHIRT = ['#e0603a', '#3a77b8', '#f2c14e', '#d94f8a', '#5aa86a', '#f3f6f8', '#7a5ac0'];
  const UMB = ['#e0603a', '#f2c14e', '#3a9bd9', '#d94f8a', '#5aa86a'];
  const CONT = ['#c0452f', '#2f6fb0', '#d9a62e', '#3c8f5a', '#cfd3d6', '#8a4aa0'];

  class BeachScene {
    constructor(shots, opts = {}) {
      this.shots = shots;
      this.index = 0;
      this.shot = shots[0];
      this.shotLen = opts.cleanup ? Infinity : 10;
      this.cleanup = !!opts.cleanup;
      this.shotT = 0;
      this.cam = this.shot.seed * 500;
      this.phase = this.cleanup ? 'play' : 'in';
      this.fade = this.cleanup ? 0 : 1;
      this.pending = null;
      this.cache = new Map();
      this.W = 960;
      this.H = 540;
      this.onShot = null;
      this.started = !this.cleanup;
      this.cleanT = 0;
      this.cleanY = -400;
      this.collected = 0;
      this.birds = [];
      const R = rng(7);
      for (let i = 0; i < 7; i++) this.birds.push({ x: R() * 1000, y: R() * 540, v: 28 + R() * 30, ph: R() * 6, s: 0.8 + R() * 0.5 });
    }

    // ---------- Бақылау ----------
    goto(i) {
      if (i === this.index && this.phase !== 'out') return;
      this.pending = ((i % this.shots.length) + this.shots.length) % this.shots.length;
      this.phase = 'out';
    }

    next() { this.goto(this.index + 1); }

    // тазалау режимі: бастау / қайта бастау
    begin() { this.started = true; this.cleanT = 0; this.collected = 0; this.cleanY = -400; }
    reset() { this.started = false; this.cleanT = 0; this.collected = 0; this.cleanY = -400; }

    advance(dt) {
      if (!dt) return;
      const s = this.shot;
      this.cam += dt * (s.speed || 40);
      this.shotT += dt;
      if (this.cleanup) {
        if (this.started) {
          this.cleanT += dt;
          const e = smooth(clamp(this.cleanT / 11, 0, 1));
          this.cleanY = lerp(-300, this.H * 0.4, e);
          if (e > 0.55) this.collected += dt * 3.1;
        }
        return;
      }
      if (this.phase === 'in') {
        this.fade = Math.max(0, this.fade - dt / 0.9);
        if (this.fade === 0) this.phase = 'play';
      } else if (this.phase === 'play') {
        if (this.shotT > this.shotLen) {
          this.pending = (this.index + 1) % this.shots.length;
          this.phase = 'out';
        }
      } else if (this.phase === 'out') {
        this.fade = Math.min(1, this.fade + dt / 0.7);
        if (this.fade === 1) {
          this.index = this.pending;
          this.shot = this.shots[this.index];
          this.cam = this.shot.seed * 500;
          this.shotT = 0;
          this.phase = 'in';
          this.cache.clear();
          if (this.onShot) this.onShot(this.index, this.shot);
        }
      }
    }

    // ---------- Геометрия ----------
    shoreX(wy) {
      const s = this.shot;
      const k = s.curve == null ? 1 : s.curve;
      return this.W * 0.46 + (Math.sin(wy * 0.0042 + s.seed) * this.W * 0.07 + Math.sin(wy * 0.0113 + s.seed * 1.7) * this.W * 0.025) * k +
        Math.sin(wy * 0.031 + s.seed * 3) * (s.jag == null ? 4 : s.jag) + (s.jag > 6 ? Math.sin(wy * 0.09 + s.seed) * s.jag * 0.5 : 0);
    }

    sandW(wy) {
      return (this.shot.sandBase || 78) + 26 * Math.sin(wy * 0.008 + this.shot.seed * 2) + 10 * Math.sin(wy * 0.023);
    }

    // таза аймақ коэффициенті (0 — лас, 1 — таза)
    cleanAt(y) {
      if (!this.shot.cl) return 0;
      return smooth(clamp((this.cleanY - y) / 44 + 0.5, 0, 1));
    }

    // айтылған зат тазалау сызығына жақындағанда кішірейіп жоғалады
    vis(y) {
      if (!this.shot.cl) return 1;
      return clamp((y - (this.cleanY - 4)) / 30, 0, 1);
    }

    // ---------- Кесінділерді жасау ----------
    chunk(ci) {
      let c = this.cache.get(ci);
      if (c) return c;
      const s = this.shot;
      const kind = s.kind || (s.dump ? 'dump' : 'town');
      const R = rng(s.seed * 7919 + ci * 104729);
      const top = ci * CH;
      c = { rip: [], oil: [], sea: [], sand: [], bld: [], piles: [], patches: [], heaps: [], boats: [], plumes: [], ships: [], plat: [], tanks: [], pumps: [], ppl: [], umb: [], piers: [] };

      for (let i = 0; i < 46; i++) c.rip.push({ wy: top + R() * CH, d: -(R() * 420), l: 10 + R() * 26, a: 0.05 + R() * 0.09 });
      for (let i = 0; i < 16; i++) c.patches.push({ wy: top + R() * CH, d: R() * 460, r: 40 + R() * 110, dark: R() < 0.5 });

      const nOil = Math.round(s.oil * 5 * R() + (R() < s.oil ? 1 : 0));
      for (let i = 0; i < nOil; i++) c.oil.push({ wy: top + R() * CH, d: -(40 + R() * 230), rx: 26 + R() * 70, ry: 18 + R() * 46, hue: R() * 360, rot: R() * 3 });

      const nSea = Math.round(26 + s.density * 80);
      for (let i = 0; i < nSea; i++) {
        const it = this.makeItem(R, 'sea');
        it.wy = top + R() * CH;
        it.d = -(8 + Math.pow(R(), 1.7) * 330);
        c.sea.push(it);
      }

      const nSand = Math.round(40 + s.density * 190);
      for (let i = 0; i < nSand; i++) {
        const it = this.makeItem(R, 'sand');
        it.wy = top + R() * CH;
        it.f = 0.12 + Math.pow(R(), 0.75) * 0.85;
        c.sand.push(it);
      }

      // --- теңіздегі ерекшеліктер
      for (let i = 0; i < (s.boats || 0); i++) {
        c.boats.push({ wy: top + R() * CH, d: -(70 + R() * 240), col: ['#2f6fb0', '#e0603a', '#f2c14e', '#3c8f5a', '#f3f6f8'][Math.floor(R() * 5)], rot: (R() - 0.5) * 0.5, ph: R() * 6 });
      }
      if (s.plumes && R() < s.plumes) c.plumes.push({ wy: top + 80 + R() * (CH - 160), len: 170 + R() * 130, w: 22 + R() * 18, ph: R() * 6 });
      if (s.ships && R() < s.ships) c.ships.push({ wy: top + 80 + R() * (CH - 160), d: -(210 + R() * 90), len: 100 + R() * 40, hullCol: ['#2b3a4a', '#6b2f2a', '#26453a'][Math.floor(R() * 3)], ph: R() * 6, cont: Array.from({ length: 24 }, () => Math.floor(R() * CONT.length)) });
      if (s.platform && R() < s.platform) c.plat.push({ wy: top + 100 + R() * (CH - 200), d: -(170 + R() * 120), ph: R() * 6 });

      // --- құрлық түрлері
      const sandLitter = (n, f0, f1) => {
        for (let i = 0; i < n; i++) {
          const it = this.makeItem(R, 'sand');
          it.wy = top + R() * CH;
          it.f = f0 + R() * (f1 - f0);
          c.sand.push(it);
        }
      };

      if (kind === 'dump') {
        const nH = 5 + Math.floor(R() * 3);
        for (let i = 0; i < nH; i++) {
          const h = { wy: top + R() * CH, d: 50 + R() * 290, r: 26 + R() * 44, specks: [], ph: R() * 6, burn: R() < 0.4 };
          for (let k = 0; k < 46; k++) {
            const a = R() * 6.283;
            const rr = Math.sqrt(R()) * h.r * 0.95;
            h.specks.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, w: 2 + R() * 4, col: SPECK[Math.floor(R() * SPECK.length)] });
          }
          c.heaps.push(h);
        }
        sandLitter(160, 1.05, 4.45);
      } else {
        sandLitter(Math.round(14 + s.density * 40), 1.05, 2.15);
        let lanes;
        let hRange = [34, 88];
        let roofs = s.roofs;
        if (kind === 'slum') { lanes = [{ d: 40, w: [20, 36], p: 0.04 }, { d: 100, w: [22, 40], p: 0.05 }, { d: 168, w: [22, 40], p: 0.08 }, { d: 236, w: [24, 44], p: 0.1 }]; hRange = [22, 52]; }
        else if (kind === 'industrial') { lanes = [{ d: 70, w: [70, 130], p: 0.15 }, { d: 215, w: [60, 120], p: 0.3 }]; hRange = [38, 70]; }
        else if (kind === 'desert') { lanes = [{ d: 90, w: [30, 60], p: 0.62 }, { d: 230, w: [34, 70], p: 0.7 }]; hRange = [26, 56]; }
        else lanes = [{ d: 54, w: [44, 82], p: 0.1 }, { d: 150, w: [50, 90], p: 0.22 }, { d: 262, w: [56, 100], p: 0.3 }];
        lanes.forEach((ln) => {
          let wy = top + R() * 30;
          while (wy < top + CH) {
            const h = hRange[0] + R() * (hRange[1] - hRange[0]);
            const w = ln.w[0] + R() * (ln.w[1] - ln.w[0]);
            if (R() > ln.p) c.bld.push({ wy, d: ln.d + R() * 8, w, h, col: roofs[Math.floor(R() * roofs.length)], ac: R() < 0.6 && kind !== 'slum', tarp: kind === 'slum', ph: R() * 5 });
            wy += h + 6 + R() * (kind === 'slum' ? 8 : 22);
          }
        });
        if (kind === 'industrial' || kind === 'desert') {
          const nT = kind === 'industrial' ? 3 : 2;
          for (let i = 0; i < nT; i++) c.tanks.push({ wy: top + R() * CH, d: (kind === 'industrial' ? 120 : 170) + R() * 130, r: 16 + R() * 14 });
        }
        if (kind === 'desert') {
          for (let i = 0; i < 4; i++) c.pumps.push({ wy: top + R() * CH, d: 60 + R() * 290, ph: R() * 6, a: (R() - 0.5) * 1.2 });
        }
        if (s.pier && R() < s.pier) c.piers.push({ wy: top + 60 + R() * (CH - 120), len: 90 + R() * 120, w: 9 + R() * 9 });
      }

      // адамдар мен шатырлар
      for (let i = 0; i < (s.people || 0); i++) {
        c.ppl.push({ wy: top + R() * CH, f: 0.12 + R() * 0.85, col: SHIRT[Math.floor(R() * SHIRT.length)], skin: SKIN[Math.floor(R() * SKIN.length)], rot: R() * 6.283, ph: R() * 6, walk: R() < 0.4 });
      }
      for (let i = 0; i < (s.umbrellas || 0); i++) {
        c.umb.push({ wy: top + R() * CH, f: 0.25 + R() * 0.65, col: UMB[Math.floor(R() * UMB.length)], r: 10 + R() * 4 });
      }

      const nP = s.density > 0.3 ? 1 + (R() < s.density ? 1 : 0) : 0;
      for (let i = 0; i < nP; i++) {
        const onSea = R() < 0.45;
        const p = { wy: top + 60 + R() * (CH - 120), sea: onSea, d: onSea ? -(30 + R() * 90) : null, f: 0.2 + R() * 0.55, items: [], label: onSea ? (R() < 0.5 ? 'ПЛАСТИК' : 'ҚАЛҚЫП ЖҮРГЕН ҚОҚЫС') : (R() < 0.5 ? 'ҚОҚЫС ЖИНАЛЫМЫ' : 'ПЛАСТИК'), ph: R() * 6 };
        for (let k = 0; k < 24; k++) {
          const it = this.makeItem(R, onSea ? 'sea' : 'sand');
          it.ox = (R() - 0.5) * 54;
          it.oy = (R() - 0.5) * 38;
          p.items.push(it);
        }
        c.piles.push(p);
      }
      if (c.oil.length) c.oil[0].label = 'МҰНАЙ ДАҒЫ';
      this.cache.set(ci, c);
      return c;
    }

    makeItem(R, where) {
      const r = R();
      let k;
      if (where === 'sea') k = r < 0.34 ? 'bag' : r < 0.62 ? 'bottle' : r < 0.7 ? 'can' : r < 0.82 ? 'foam' : r < 0.88 ? 'crate' : r < 0.92 ? 'tire' : r < 0.97 ? 'net' : 'bottle';
      else k = r < 0.26 ? 'bag' : r < 0.52 ? 'bottle' : r < 0.64 ? 'can' : r < 0.74 ? 'crate' : r < 0.8 ? 'tire' : r < 0.9 ? 'net' : 'foam';
      const it = { k, rot: R() * 6.283, ph: R() * 6.283, s: 0.8 + R() * 0.6 };
      if (k === 'bag') { it.col = BAG[Math.floor(R() * BAG.length)]; it.f = [0, 1, 2, 3, 4, 5].map(() => 0.6 + R() * 0.55); it.s *= 5.5; }
      else if (k === 'bottle') { it.col = BOTTLE[Math.floor(R() * BOTTLE.length)]; it.cap = SPECK[Math.floor(R() * 5)]; }
      else if (k === 'can') it.col = CAN[Math.floor(R() * CAN.length)];
      else if (k === 'crate') { it.col = CRATE[Math.floor(R() * CRATE.length)]; it.s *= 1.1; }
      else if (k === 'net') { it.len = 14 + R() * 26; it.bend = (R() - 0.5) * 18; }
      else if (k === 'foam') it.s *= 7;
      return it;
    }

    // ---------- Салу: қоқыс ----------
    drawItem(ctx, it, x, y, onSand, sc) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(it.rot);
      const s = it.s * (sc == null ? 1 : sc);
      switch (it.k) {
        case 'bag': {
          if (onSand) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(1.5, 2, s, s * 0.8, 0, 0, 6.283); ctx.fill(); }
          ctx.fillStyle = it.col;
          ctx.globalAlpha = onSand ? 0.95 : 0.82;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * 6.283;
            const px = Math.cos(a) * s * it.f[i];
            const py = Math.sin(a) * s * it.f[i] * 0.8;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#fff';
          ctx.fillRect(-s * 0.3, -s * 0.15, s * 0.5, s * 0.12);
          break;
        }
        case 'bottle': {
          const w = 3.4 * s;
          const l = 11 * s;
          if (onSand) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-w / 2 + 1.5, -l / 2 + 2, w, l); }
          ctx.fillStyle = it.col;
          ctx.globalAlpha = 0.92;
          ctx.fillRect(-w / 2, -l / 2, w, l);
          ctx.globalAlpha = 0.7;
          ctx.fillStyle = '#fff';
          ctx.fillRect(-w / 2 + 0.6, -l / 2 + 1, 0.9, l - 2);
          ctx.globalAlpha = 1;
          ctx.fillStyle = it.cap;
          ctx.fillRect(-w * 0.35, -l / 2 - 1.8, w * 0.7, 2.2);
          break;
        }
        case 'can':
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.beginPath(); ctx.arc(1.2, 1.6, 2.8 * s, 0, 6.283); ctx.fill();
          ctx.fillStyle = it.col;
          ctx.beginPath(); ctx.arc(0, 0, 2.8 * s, 0, 6.283); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath(); ctx.arc(-0.7, -0.7, 1, 0, 6.283); ctx.fill();
          break;
        case 'crate':
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.fillRect(-6 * s + 2, -4.5 * s + 2.5, 12 * s, 9 * s);
          ctx.fillStyle = it.col;
          ctx.fillRect(-6 * s, -4.5 * s, 12 * s, 9 * s);
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 1;
          ctx.strokeRect(-6 * s + 1.5, -4.5 * s + 1.5, 12 * s - 3, 9 * s - 3);
          break;
        case 'tire':
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath(); ctx.arc(2, 2.5, 8 * s, 0, 6.283); ctx.fill();
          ctx.strokeStyle = '#1b1d1f';
          ctx.lineWidth = 5 * s;
          ctx.beginPath(); ctx.arc(0, 0, 6 * s, 0, 6.283); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(0, 0, 8 * s, 0.3, 2); ctx.stroke();
          break;
        case 'net':
          ctx.strokeStyle = onSand ? '#5a7a46' : '#6f9a64';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-it.len / 2 * (sc == null ? 1 : sc), 0);
          ctx.quadraticCurveTo(0, it.bend, it.len / 2 * (sc == null ? 1 : sc), 0);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
          break;
        default: {
          ctx.globalAlpha = onSand ? 0.5 : 0.55;
          ctx.fillStyle = rgba(this.shot.foam, 1);
          ctx.beginPath();
          ctx.ellipse(0, 0, s, s * 0.6, 0, 0, 6.283);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // ---------- Салу: ерекшеліктер ----------
    drawPerson(ctx, x, y, col, skin, rot, t, ph, walk) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(2, 2.5, 5.5, 3, 0, 0, 6.283); ctx.fill();
      ctx.rotate(rot);
      const sw = walk ? Math.sin(t * 5 + ph) * 1.4 : 0;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 0, 5.2, 2.7, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = skin;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(-3 + sw, -7); ctx.moveTo(3, -1); ctx.lineTo(3 - sw, -7); ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, 6.283); ctx.fill();
      ctx.restore();
    }

    drawBoat(ctx, b, x, y, t) {
      ctx.save();
      ctx.translate(x, y + Math.sin(t * 0.9 + b.ph) * 2);
      ctx.rotate(b.rot + Math.sin(t * 0.6 + b.ph) * 0.05);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-2, 14); ctx.lineTo(-7, 30); ctx.moveTo(2, 14); ctx.lineTo(7, 30); ctx.stroke();
      ctx.strokeStyle = '#4a3a2a';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-13, -6); ctx.lineTo(13, -6); ctx.moveTo(-13, 6); ctx.lineTo(13, 6); ctx.stroke();
      ctx.fillStyle = '#d8d2c0';
      ctx.beginPath(); ctx.ellipse(-13, 0, 1.6, 10, 0, 0, 6.283); ctx.ellipse(13, 0, 1.6, 10, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = b.col;
      ctx.beginPath(); ctx.ellipse(0, 0, 4.4, 16, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-1, -12, 2, 20);
      ctx.restore();
    }

    drawShip(ctx, sp, x, y, t) {
      ctx.save();
      ctx.translate(x, y);
      const L = sp.len;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(-5, L / 2); ctx.lineTo(-22, L / 2 + 70); ctx.lineTo(22, L / 2 + 70); ctx.lineTo(5, L / 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(6, 5, 13, L / 2, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = sp.hullCol;
      ctx.beginPath();
      ctx.moveTo(0, -L / 2 - 14);
      ctx.quadraticCurveTo(14, -L / 2 + 4, 12, -L / 2 + 22);
      ctx.lineTo(12, L / 2);
      ctx.lineTo(-12, L / 2);
      ctx.lineTo(-12, -L / 2 + 22);
      ctx.quadraticCurveTo(-14, -L / 2 + 4, 0, -L / 2 - 14);
      ctx.fill();
      let i = 0;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 3; col++) {
          ctx.fillStyle = CONT[sp.cont[i++ % sp.cont.length]];
          ctx.fillRect(-10 + col * 7, -L / 2 + 26 + row * ((L - 60) / 8), 6, (L - 60) / 8 - 1.5);
        }
      }
      ctx.fillStyle = '#e8ecef';
      ctx.fillRect(-10, L / 2 - 26, 20, 20);
      ctx.restore();
    }

    drawTank(ctx, x, y, r) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(x + 7, y + 9, r, 0, 6.283); ctx.fill();
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, '#f4f6f7');
      g.addColorStop(1, '#a9b2b8');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.18, 0, 6.283); ctx.stroke();
    }

    drawPump(ctx, p, x, y, t) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.a);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-5, -10, 12, 28);
      ctx.fillStyle = '#4a5560';
      ctx.fillRect(-6, -12, 12, 26);
      const k = Math.sin(t * 1.5 + p.ph);
      ctx.fillStyle = '#d9a62e';
      ctx.fillRect(-4, -9 + k * 4, 8, 8);
      ctx.fillStyle = '#c0452f';
      ctx.fillRect(-1.5, 2 - k * 4, 3, 12);
      ctx.strokeStyle = '#2b3138';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 16); ctx.stroke();
      ctx.restore();
    }

    // тазалаушылар тобы: еріктілер, трактор, қайық
    drawCrew(ctx, t) {
      const y0 = this.cleanY;
      const wy = this.cam + y0;
      const sx = this.shoreX(wy);
      const sw = this.sandW(wy);
      ctx.save();
      ctx.translate(sx, y0);
      ctx.scale(1.5, 1.5);
      ctx.translate(-sx, -y0);
      const ppl = [
        { dx: 18, dy: -16, c: '#ffb703' }, { dx: 30, dy: 10, c: '#8bd17c' }, { dx: 46, dy: -6, c: '#ff7a59' },
        { dx: 58, dy: 18, c: '#ffb703' }, { dx: 8, dy: 22, c: '#8bd17c' }, { dx: -14, dy: -4, c: '#ffb703' },
        { dx: -28, dy: 14, c: '#ff7a59' }, { dx: sw - 20, dy: -12, c: '#8bd17c' }
      ];
      ppl.forEach((p, i) => {
        const x = sx + p.dx + Math.sin(t * 0.8 + i) * 2;
        const y = y0 + p.dy + Math.sin(t * 1.3 + i * 2) * 1.5;
        // қап
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(x + 2, y + 15, 5, 4, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = i % 2 ? '#2f6f4a' : '#2b4a7a';
        ctx.beginPath(); ctx.ellipse(x, y + 13, 5, 4.4, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.ellipse(x - 1.5, y + 12, 1.8, 1.3, 0, 0, 6.283); ctx.fill();
        this.drawPerson(ctx, x, y, p.c, SKIN[i % 4], 0, t, i, true);
        ctx.strokeStyle = '#8a6a3a';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x + 4, y - 3); ctx.lineTo(x + 4, y - 15); ctx.stroke();
      });
      // жағажай тазалайтын трактор
      const tx = sx + sw * 0.6;
      const ty = y0 - 6 + Math.sin(t * 22) * 0.4;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(tx - 9, ty - 11, 24, 40);
      ctx.fillStyle = '#1d1f22';
      ctx.fillRect(tx - 13, ty - 4, 5, 14); ctx.fillRect(tx + 8, ty - 4, 5, 14);
      ctx.fillStyle = '#f28c28';
      ctx.fillRect(tx - 9, ty - 8, 18, 26);
      ctx.fillStyle = '#2b3a46';
      ctx.fillRect(tx - 6, ty - 2, 12, 9);
      ctx.fillStyle = '#c9ced3';
      ctx.fillRect(tx - 17, ty - 20, 34, 9);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(tx - 16 + k * 4.4, ty - 20); ctx.lineTo(tx - 16 + k * 4.4, ty - 11); ctx.stroke(); }
      // қайық (теңіздегі қоқыс жинау)
      const bx = sx - 74 + Math.sin(t * 0.7) * 3;
      const by = y0 + 4 + Math.sin(t * 0.9) * 2;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.moveTo(bx - 3, by + 18); ctx.lineTo(bx - 10, by + 44); ctx.lineTo(bx + 10, by + 44); ctx.lineTo(bx + 3, by + 18); ctx.fill();
      ctx.fillStyle = '#f3f6f8';
      ctx.beginPath(); ctx.ellipse(bx, by, 9, 20, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#e0603a';
      ctx.fillRect(bx - 9, by - 2, 18, 3);
      ctx.strokeStyle = '#6a8a9a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(bx, by - 22, 14, Math.PI, 0); ctx.stroke();
      this.drawPerson(ctx, bx, by + 4, '#ffb703', SKIN[1], 0, t, 3, false);
      this.drawPerson(ctx, bx, by - 6, '#8bd17c', SKIN[2], 0, t, 5, false);
      ctx.restore();
    }

    // ---------- Негізгі салу ----------
    draw(ctx, W, H, t, dt) {
      this.W = W;
      this.H = H;
      this.advance(dt);
      const s = this.shot;
      const cam = this.cam;
      const cl = s.cl;
      const flip = s.flip ? -1 : 1;
      const zoom = s.zoom || 1.04;
      const heading = (s.heading || 0) * Math.PI / 180;
      const ang = heading + Math.sin(t * 0.22) * 0.005;
      const sway = Math.sin(t * 0.31) * 7;
      const ca = Math.abs(Math.cos(ang));
      const sa = Math.abs(Math.sin(ang));
      const hy = ((W / 2) * sa + (H / 2) * ca) / Math.min(zoom, 1.4) + 26;
      const hx = ((W / 2) * ca + (H / 2) * sa) / Math.min(zoom, 1.4) + 46;
      const yMin = H / 2 - hy;
      const yMax = H / 2 + hy;
      const xMin = W / 2 - hx;
      const xMax = W / 2 + hx;

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.rotate(ang);
      ctx.scale(flip, 1);
      ctx.translate(-W / 2 + sway, -H / 2);

      // теңіз негізі
      const base = ctx.createLinearGradient(xMin, 0, W * 0.5, 0);
      base.addColorStop(0, rgba(s.deep, 1));
      base.addColorStop(1, rgba(s.mid, 1));
      ctx.fillStyle = base;
      ctx.fillRect(xMin - 20, yMin - 10, xMax - xMin + 40, yMax - yMin + 20);

      // жолақтар: құрлық, құм, ылғал құм, таяз су
      for (let y = Math.floor(yMin / STEP) * STEP; y < yMax; y += STEP) {
        const wy = cam + y;
        const sx = this.shoreX(wy);
        const sw = this.sandW(wy);
        const k = cl ? this.cleanAt(y) : 0;
        const mk = (a, b) => (k > 0 ? mixA(a, b, k) : a);

        if (k > 0) {
          const bg = ctx.createLinearGradient(xMin, 0, W * 0.5, 0);
          bg.addColorStop(0, rgba(mixA(s.deep, cl.deep, k), 1));
          bg.addColorStop(1, rgba(mixA(s.mid, cl.mid, k), 1));
          ctx.fillStyle = bg;
          ctx.fillRect(xMin - 20, y, sx - xMin + 30, STEP + 1);
        }

        ctx.fillStyle = rgba(mk(s.land, cl ? cl.land : s.land), 1);
        ctx.fillRect(sx + sw - 1, y, xMax + 40 - (sx + sw), STEP + 1);

        if (s.road !== false && (s.kind || 'town') !== 'dump') {
          ctx.fillStyle = s.kind === 'desert' ? '#8a7f6a' : '#4a4d52';
          ctx.fillRect(sx + sw + 12, y, 34, STEP + 1);
          if (Math.floor(wy / 26) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(sx + sw + 28, y, 2, STEP + 1); }
        }

        const sh = mk(s.shallow, cl ? cl.shallow : s.shallow);
        const gs = ctx.createLinearGradient(sx - 140, 0, sx, 0);
        gs.addColorStop(0, rgba(sh, 0));
        gs.addColorStop(1, rgba(sh, 0.96));
        ctx.fillStyle = gs;
        ctx.fillRect(sx - 140, y, 141, STEP + 1);

        const gd = ctx.createLinearGradient(sx, 0, sx + sw, 0);
        gd.addColorStop(0, rgba(mk(s.wet, cl ? cl.wet : s.wet), 1));
        gd.addColorStop(0.14, rgba(mk(s.sand, cl ? cl.sand : s.sand), 1));
        gd.addColorStop(1, rgba(mk(s.dry, cl ? cl.dry : s.dry), 1));
        ctx.fillStyle = gd;
        ctx.fillRect(sx - 1, y, sw + 2, STEP + 1);
      }

      const c0 = Math.floor((cam + yMin - 80) / CH);
      const c1 = Math.floor((cam + yMax + 80) / CH);
      const chunks = [];
      for (let ci = c0; ci <= c1; ci++) chunks.push(this.chunk(ci));
      const inY = (y, m) => y > yMin - m && y < yMax + m;

      // құрлық дақтары, толқын сызықтары, жылтыр
      chunks.forEach((c) => {
        c.patches.forEach((p) => {
          const y = p.wy - cam;
          if (!inY(y, 140)) return;
          const x = this.shoreX(p.wy) + this.sandW(p.wy) + p.d;
          const g = ctx.createRadialGradient(x, y, 0, x, y, p.r);
          g.addColorStop(0, p.dark ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.07)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - p.r, y - p.r, p.r * 2, p.r * 2);
        });
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        c.rip.forEach((r) => {
          const y = r.wy - cam;
          if (!inY(y, 10)) return;
          const x = this.shoreX(r.wy) + r.d + Math.sin(t * 0.6 + r.wy) * 4;
          ctx.globalAlpha = r.a;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + r.l, y + 1.5);
          ctx.stroke();
          if (s.glint && Math.sin(t * 2.6 + r.wy * 3) > 0.93) {
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(x + r.l / 2, y, 1.7, 0, 6.283); ctx.fill();
          }
        });
        ctx.globalAlpha = 1;
      });

      // өзен/кәріз ағыны (қоңыр ізі)
      chunks.forEach((c) => c.plumes.forEach((p) => {
        const y = p.wy - cam;
        if (!inY(y, 60)) return;
        const kk = 1 - this.cleanAt(y);
        if (kk <= 0.01) return;
        ctx.save();
        ctx.globalAlpha = kk;
        ctx.translate(this.shoreX(p.wy) - 2, y);
        const g = ctx.createLinearGradient(0, 0, -p.len, 0);
        g.addColorStop(0, 'rgba(110,84,50,0.78)');
        g.addColorStop(1, 'rgba(110,84,50,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -p.w * 0.4);
        ctx.quadraticCurveTo(-p.len * 0.5, -p.w * 0.6, -p.len, -p.w * 1.3);
        ctx.lineTo(-p.len, p.w * 1.3);
        ctx.quadraticCurveTo(-p.len * 0.5, p.w * 0.6, 0, p.w * 0.4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(210,190,150,0.35)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const u = ((t * 0.12 + i / 4 + p.ph) % 1);
          ctx.beginPath();
          ctx.moveTo(-u * p.len, -p.w * (0.3 + u * 0.7) * (i % 2 ? 1 : -1) * 0.8);
          ctx.lineTo(-u * p.len - 22, -p.w * (0.3 + u * 0.7) * (i % 2 ? 1 : -1) * 0.8);
          ctx.stroke();
        }
        ctx.restore();
      }));

      // мұнай дақтары
      chunks.forEach((c) => c.oil.forEach((o) => {
        const y = o.wy - cam;
        if (!inY(y, 120)) return;
        const kk = 1 - this.cleanAt(y);
        if (kk <= 0.01) return;
        const x = this.shoreX(o.wy) + o.d + Math.sin(t * 0.3 + o.hue) * 6;
        ctx.save();
        ctx.globalAlpha = kk;
        ctx.translate(x, y);
        ctx.rotate(o.rot + Math.sin(t * 0.2 + o.hue) * 0.08);
        ctx.scale(1, o.ry / o.rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, o.rx);
        g.addColorStop(0, 'rgba(8,8,14,0.7)');
        g.addColorStop(0.65, 'rgba(26,20,40,0.5)');
        g.addColorStop(1, 'rgba(26,20,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, o.rx, 0, 6.283); ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'hsla(' + ((o.hue + t * 40) % 360) + ',80%,62%,0.22)';
        ctx.beginPath(); ctx.arc(0, 0, o.rx * 0.78, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = 'hsla(' + ((o.hue + 120 + t * 40) % 360) + ',80%,62%,0.16)';
        ctx.beginPath(); ctx.arc(0, 0, o.rx * 0.55, 0, 6.283); ctx.stroke();
        ctx.restore();
      }));

      // толқындар мен көбік
      ctx.lineJoin = 'round';
      for (let k = 0; k < 5; k++) {
        const ph = (t * 13 + k * 62) % 310;
        ctx.strokeStyle = rgba(s.foam, (1 - ph / 310) * 0.34);
        ctx.lineWidth = 1.4 + (1 - ph / 310) * 2.2;
        ctx.beginPath();
        for (let y = yMin; y < yMax; y += 8) {
          const wy = cam + y;
          const x = this.shoreX(wy) - 8 - ph + Math.sin(wy * 0.03 + t * 0.7 + k) * 5;
          if (y === yMin) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 5;
      ctx.strokeStyle = rgba(s.foam, 0.55);
      ctx.beginPath();
      for (let y = yMin; y < yMax; y += 6) {
        const wy = cam + y;
        const x = this.shoreX(wy) - 5 + Math.sin(wy * 0.05 + t * 0.9) * 5;
        if (y === yMin) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.stroke();

      // айлақтар, кемелер, платформалар, қайықтар
      chunks.forEach((c) => {
        c.piers.forEach((p) => {
          const y = p.wy - cam;
          if (!inY(y, 40)) return;
          const x = this.shoreX(p.wy);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x - p.len + 5, y - p.w / 2 + 6, p.len + 20, p.w);
          ctx.fillStyle = '#8a6a44';
          ctx.fillRect(x - p.len, y - p.w / 2, p.len + 22, p.w);
          ctx.strokeStyle = 'rgba(0,0,0,0.3)';
          ctx.lineWidth = 1;
          for (let u = x - p.len; u < x + 20; u += 7) { ctx.beginPath(); ctx.moveTo(u, y - p.w / 2); ctx.lineTo(u, y + p.w / 2); ctx.stroke(); }
        });
        c.ships.forEach((sp) => {
          const y = sp.wy - cam;
          if (!inY(y, 140)) return;
          this.drawShip(ctx, sp, this.shoreX(sp.wy) + sp.d, y, t);
        });
        c.plat.forEach((p) => {
          const y = p.wy - cam;
          if (!inY(y, 60)) return;
          const x = this.shoreX(p.wy) + p.d;
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(x - 16 + 7, y - 16 + 9, 40, 40);
          ctx.fillStyle = '#5a6670';
          ctx.fillRect(x - 20, y - 20, 40, 40);
          ctx.strokeStyle = '#c9ced3';
          ctx.lineWidth = 2;
          ctx.strokeRect(x - 18, y - 18, 36, 36);
          ctx.fillStyle = '#d9a62e';
          ctx.beginPath(); ctx.arc(x - 6, y + 4, 9, 0, 6.283); ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x - 6, y + 4, 6, 0, 6.283); ctx.stroke();
          ctx.fillStyle = '#c0452f';
          ctx.fillRect(x + 6, y - 14, 10, 14);
          const fl = 0.6 + 0.4 * Math.sin(t * 9 + p.ph);
          const g = ctx.createRadialGradient(x + 16, y - 16, 0, x + 16, y - 16, 22);
          g.addColorStop(0, 'rgba(255,200,90,' + (0.85 * fl) + ')');
          g.addColorStop(1, 'rgba(255,120,30,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - 8, y - 38, 48, 48);
        });
        c.boats.forEach((b) => {
          const y = b.wy - cam;
          if (!inY(y, 40)) return;
          this.drawBoat(ctx, b, this.shoreX(b.wy) + b.d, y, t);
        });
      });

      // су бетіндегі қоқыс
      chunks.forEach((c) => c.sea.forEach((it) => {
        const y = it.wy - cam + Math.cos(t * 0.6 + it.ph) * 2;
        if (!inY(y, 30)) return;
        const v = this.vis(y);
        if (v <= 0) return;
        const x = this.shoreX(it.wy) + it.d + Math.sin(t * 0.8 + it.ph) * 3;
        this.drawItem(ctx, it, x, y - (1 - v) * 5, false, v);
      }));

      // құрлықтағы заттар
      const pathPipes = s.kind === 'industrial' || s.kind === 'desert';
      if (pathPipes) {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let y = yMin; y < yMax; y += 10) { const wy = cam + y; const x = this.shoreX(wy) + this.sandW(wy) + 58 + 8; if (y === Math.floor(yMin / 10) * 10 || y === yMin) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.stroke();
        ctx.strokeStyle = '#d9a62e';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      chunks.forEach((c) => {
        c.bld.forEach((b) => {
          const y = b.wy - cam;
          if (!inY(y, 110)) return;
          const x = this.shoreX(b.wy) + this.sandW(b.wy) + b.d;
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(x + 6, y + 8, b.w, b.h);
          ctx.fillStyle = b.col;
          ctx.fillRect(x, y, b.w, b.h);
          if (b.tarp) {
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let u = 4; u < b.w; u += 6) { ctx.moveTo(x + u, y); ctx.lineTo(x + u, y + b.h); }
            ctx.stroke();
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.fillRect(x + b.w * 0.2, y + b.h * 0.2, 5, 5);
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(x, y, b.w, 3);
            ctx.fillStyle = 'rgba(0,0,0,0.14)';
            ctx.fillRect(x, y + b.h - 3, b.w, 3);
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 4.5, y + 4.5, b.w - 9, b.h - 9);
          }
          if (b.ac) {
            ctx.fillStyle = '#d6dadd';
            ctx.fillRect(x + b.w * 0.2, y + b.h * 0.3, 8, 6);
            ctx.fillRect(x + b.w * 0.6, y + b.h * 0.55, 7, 6);
          }
        });
        c.tanks.forEach((tk) => {
          const y = tk.wy - cam;
          if (!inY(y, 60)) return;
          this.drawTank(ctx, this.shoreX(tk.wy) + this.sandW(tk.wy) + tk.d, y, tk.r);
        });
        c.pumps.forEach((p) => {
          const y = p.wy - cam;
          if (!inY(y, 40)) return;
          this.drawPump(ctx, p, this.shoreX(p.wy) + this.sandW(p.wy) + p.d, y, t);
        });
        c.heaps.forEach((h) => {
          const y = h.wy - cam;
          if (!inY(y, 90)) return;
          const x = this.shoreX(h.wy) + this.sandW(h.wy) + h.d;
          const g = ctx.createRadialGradient(x, y, 0, x, y, h.r);
          g.addColorStop(0, '#5a4e42');
          g.addColorStop(0.8, '#3a322b');
          g.addColorStop(1, 'rgba(40,34,28,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, h.r, 0, 6.283); ctx.fill();
          h.specks.forEach((p) => { ctx.fillStyle = p.col; ctx.globalAlpha = 0.85; ctx.fillRect(x + p.x, y + p.y, p.w, p.w * 0.7); });
          ctx.globalAlpha = 1;
          if (h.burn) {
            const fl = 0.7 + 0.3 * Math.sin(t * 11 + h.ph) * Math.sin(t * 7.3 + h.ph);
            ctx.globalCompositeOperation = 'lighter';
            const fg = ctx.createRadialGradient(x, y, 0, x, y, h.r * 0.9);
            fg.addColorStop(0, 'rgba(255,170,60,' + (0.8 * fl) + ')');
            fg.addColorStop(0.5, 'rgba(255,90,20,' + (0.35 * fl) + ')');
            fg.addColorStop(1, 'rgba(255,60,0,0)');
            ctx.fillStyle = fg;
            ctx.fillRect(x - h.r, y - h.r, h.r * 2, h.r * 2);
            ctx.globalCompositeOperation = 'source-over';
          }
          for (let q = 0; q < 3; q++) {
            const u = ((t * 0.09 + h.ph + q / 3) % 1);
            ctx.fillStyle = h.burn ? 'rgba(60,56,60,' + (0.3 * (1 - u)) + ')' : 'rgba(190,190,195,' + (0.2 * (1 - u)) + ')';
            ctx.beginPath(); ctx.arc(x + u * 70, y - u * 50, 12 + u * 34, 0, 6.283); ctx.fill();
          }
        });
        c.umb.forEach((u) => {
          const y = u.wy - cam;
          if (!inY(y, 30)) return;
          const x = this.shoreX(u.wy) + 14 + (this.sandW(u.wy) - 20) * u.f;
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.beginPath(); ctx.arc(x + 4, y + 5, u.r, 0, 6.283); ctx.fill();
          ctx.fillStyle = u.col;
          ctx.beginPath(); ctx.arc(x, y, u.r, 0, 6.283); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          for (let a = 0; a < 6; a += 2) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, u.r, a * 1.047, (a + 1) * 1.047); ctx.fill(); }
        });
      });

      // құмдағы қоқыс
      chunks.forEach((c) => c.sand.forEach((it) => {
        const y = it.wy - cam;
        if (!inY(y, 30)) return;
        const v = this.vis(y);
        if (v <= 0) return;
        const x = this.shoreX(it.wy) + (it.f <= 1 ? 14 + (this.sandW(it.wy) - 20) * it.f : this.sandW(it.wy) + 14 + (it.f - 1) * 90);
        this.drawItem(ctx, it, x, y - (1 - v) * 5, true, v);
      }));

      // адамдар
      chunks.forEach((c) => c.ppl.forEach((p) => {
        const y = p.wy - cam + (p.walk ? Math.sin(t * 0.5 + p.ph) * 14 : 0);
        if (!inY(y, 30)) return;
        const x = this.shoreX(p.wy) + 14 + (this.sandW(p.wy) - 20) * p.f;
        this.drawPerson(ctx, x, y, p.col, p.skin, p.rot, t, p.ph, p.walk);
      }));

      // қоқыс үйінділері + анықтау жақтаулары
      const boxes = [];
      chunks.forEach((c) => {
        c.piles.forEach((p) => {
          const y = p.wy - cam;
          if (!inY(y, 50)) return;
          const v = this.vis(y);
          if (v <= 0) return;
          const cx = p.sea ? this.shoreX(p.wy) + p.d : this.shoreX(p.wy) + 14 + (this.sandW(p.wy) - 20) * p.f;
          if (!p.sea) {
            const g = ctx.createRadialGradient(cx, y, 0, cx, y, 34);
            g.addColorStop(0, 'rgba(30,26,22,0.45)');
            g.addColorStop(1, 'rgba(30,26,22,0)');
            ctx.fillStyle = g;
            ctx.fillRect(cx - 34, y - 34, 68, 68);
          }
          p.items.forEach((it) => {
            const bob = p.sea ? Math.sin(t * 0.8 + it.ph) * 1.6 : 0;
            this.drawItem(ctx, it, cx + it.ox * v, y + it.oy * v + bob, !p.sea, v);
          });
          if (v >= 1) boxes.push({ x: cx, y, w: 70, h: 52, label: p.label, col: '#ffc857', ph: p.ph });
        });
        c.oil.forEach((o) => {
          if (!o.label) return;
          const y = o.wy - cam;
          if (y < 60 || y > H - 40 || this.cleanAt(y) > 0.02) return;
          boxes.push({ x: this.shoreX(o.wy) + o.d, y, w: o.rx * 1.7, h: o.ry * 1.7, label: o.label, col: '#ff7a59', ph: o.hue });
        });
      });

      if (this.cleanup) {
        if (this.started) this.drawCrew(ctx, t);
        if (this.started && this.cleanY > -50) {
          const wy = cam + this.cleanY;
          boxes.push({ line: true, x: this.shoreX(wy) + 160, y: this.cleanY });
          ctx.strokeStyle = 'rgba(139,209,124,0.7)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([10, 8]);
          ctx.lineDashOffset = -t * 18;
          ctx.beginPath(); ctx.moveTo(xMin, this.cleanY); ctx.lineTo(xMax, this.cleanY); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // құстар (үстінен көрінісі)
      this.birds.forEach((b) => {
        if (dt) {
          b.y -= b.v * dt * 0.9;
          b.x += b.v * dt * 0.5;
          if (b.y < -30) { b.y = H + 30; b.x = Math.random() * W; }
          if (b.x > W + 30) b.x = -30;
        }
        const fl = Math.sin(t * 9 + b.ph) * 0.55;
        ctx.save();
        ctx.translate(b.x + 14, b.y + 20);
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath(); ctx.ellipse(0, 0, 3 * b.s, 7 * b.s, -0.4, 0, 6.283); ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(0.45);
        ctx.fillStyle = '#f5f7f8';
        ctx.beginPath(); ctx.ellipse(0, 0, 2.4 * b.s, 6.5 * b.s, 0, 0, 6.283); ctx.fill();
        ctx.strokeStyle = '#eef1f2';
        ctx.lineWidth = 2.2 * b.s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.lineTo(-11 * b.s, -3 + fl * 5);
        ctx.moveTo(0, -1);
        ctx.lineTo(11 * b.s, -3 + fl * 5);
        ctx.stroke();
        ctx.restore();
      });

      // анықтау жақтаулары (мәтін айналмайтындай кері бұрылады)
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'bottom';
      boxes.forEach((b) => {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(-ang);
        ctx.scale(flip, 1);
        if (b.line) {
          ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
          const label = 'ТАЗАЛАУ ЖЕЛІСІ ▲';
          const tw = ctx.measureText(label).width + 12;
          ctx.fillStyle = 'rgba(6,40,24,0.85)';
          ctx.fillRect(-tw / 2, -9, tw, 16);
          ctx.fillStyle = '#8bd17c';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, -tw / 2 + 6, 0);
          ctx.restore();
          return;
        }
        if (b.y < 70 || b.y > H - 50) { ctx.restore(); return; }
        const a = 0.65 + 0.35 * Math.sin(t * 3 + b.ph);
        const hw = b.w / 2;
        const hh = b.h / 2;
        const L = 9;
        ctx.strokeStyle = b.col;
        ctx.globalAlpha = a;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        [[-hw, -hh, 1, 1], [hw, -hh, -1, 1], [-hw, hh, 1, -1], [hw, hh, -1, -1]].forEach((q) => {
          ctx.moveTo(q[0], q[1] + q[3] * L); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0] + q[2] * L, q[1]);
        });
        ctx.stroke();
        const tw = ctx.measureText(b.label).width + 10;
        ctx.fillStyle = 'rgba(6,20,28,0.75)';
        ctx.fillRect(-hw, -hh - 15, tw, 14);
        ctx.fillStyle = b.col;
        ctx.fillText(b.label, -hw + 5, -hh - 3);
        ctx.restore();
      });

      ctx.restore();

      // жаңбыр (экран кеңістігінде)
      if (s.rain) {
        ctx.strokeStyle = 'rgba(210,230,245,0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 150; i++) {
          const u = (i * 0.6180339 + t * (0.9 + (i % 5) * 0.08)) % 1;
          const x = ((i * 137.5) % (W + 60)) - 20 + u * 22;
          const y = u * (H + 40) - 20;
          ctx.moveTo(x, y);
          ctx.lineTo(x - 4, y + 15);
        }
        ctx.stroke();
      }

      // түс градациясы, виньетка, ауысу
      const tint = cl ? mixA(s.tint, cl.tint || s.tint, this.cleanAt(H * 0.5)) : s.tint;
      ctx.fillStyle = rgba(tint, s.tint[3]);
      ctx.fillRect(0, 0, W, H);
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,' + (s.vignette || 0.5) + ')');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
      if (this.fade > 0) {
        ctx.fillStyle = 'rgba(2,10,14,' + smooth(clamp(this.fade, 0, 1)) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  EcoDrone.scenes.beach = BeachScene;
})();
