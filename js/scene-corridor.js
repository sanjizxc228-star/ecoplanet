/* Сахна «дрон көше бойымен ұшады»: перспективалы псевдо-3D.
   Пресеттер: Алматы (Сайын көшесі, тығыз трафик) және Нью-Йорк (Таймс-сквер).
   Түман/смог қалыңдығы нақты AQI-ға тәуелді. Жаңа қала қосу: PRESETS ішіне жаңа нысан қосыңыз. */
(function () {
  'use strict';
  const { rng, lerp, clamp } = EcoDrone;

  const F = 640;      // фокус қашықтығы (px)
  const ZN = 18;      // жақын жазықтық (м)
  const ZF = 520;     // көрініс шегі (м)
  const LW = 580;     // әлем қайталанатын ұзындық (м)

  const mod = (a, n) => ((a % n) + n) % n;
  const mixA = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const rgb = (c, a) => (a == null
    ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
    : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')');

  // түсті түманмен араластыру: c·k → fog (f үлесінде)
  const fg = (c, k, f, fogC) => 'rgb(' +
    ((c[0] * k * (1 - f) + fogC[0] * f) | 0) + ',' +
    ((c[1] * k * (1 - f) + fogC[1] * f) | 0) + ',' +
    ((c[2] * k * (1 - f) + fogC[2] * f) | 0) + ')';

  const hash01 = (a, b, c) => {
    let x = Math.imul(a * 131 + b * 977 + c * 7919 + 13, 2654435761);
    x ^= x >>> 15;
    x = Math.imul(x, 2246822519);
    x ^= x >>> 13;
    return (x >>> 0) % 1000 / 1000;
  };

  const BUF_WARM = new Float64Array(8 * 3000);
  const BUF_COOL = new Float64Array(8 * 3000);

  // ---------- Пресеттер ----------
  const PRESETS = {
    almaty: {
      key: 'almaty',
      label: 'Сайын көшесі',
      shot: 'Сайын көшесі · дрон',
      seed: 7771,
      camH: 30, camBob: 1.4, sway: 2.6, hy: 0.41, vcam: 15,
      alt: 34, spd: 15,
      ground: [96, 90, 80],
      lamps: 0.55,
      lit: 0.1, cool: 0.04,
      strips: [
        { x0: -27, x1: 27, c: [138, 133, 122] },
        { x0: -19.5, x1: 19.5, c: [46, 48, 56] },
        { x0: -2.6, x1: 2.6, c: [62, 90, 54] }
      ],
      dashes: [-16.1, -12.7, -9.4, -6.0, 6.0, 9.4, 12.7, 16.1].map((x) => ({ x, len: 5.5, per: 14, c: [236, 236, 226] })),
      solids: [{ x: -19.3, c: [226, 226, 216] }, { x: 19.3, c: [226, 226, 216] }, { x: -2.6, c: [210, 205, 190] }, { x: 2.6, c: [210, 205, 190] }],
      cross: { per: 180, phase: 40, xs: [[-19.5, -2.6], [2.6, 19.5]] },
      palette(h) {
        return {
          top: mixA([38, 84, 160], [104, 106, 116], h),
          mid: mixA([128, 140, 192], [168, 150, 130], h),
          hor: mixA([255, 196, 140], [206, 166, 120], h),
          fog: mixA([232, 200, 170], [192, 160, 122], h)
        };
      }
    },
    nyc: {
      key: 'nyc',
      label: 'Таймс-сквер',
      shot: 'Таймс-сквер · дрон',
      seed: 1010,
      camH: 24, camBob: 2.6, sway: 1.8, hy: 0.4, vcam: 7,
      alt: 26, spd: 7,
      ground: [34, 34, 46],
      lamps: 0,
      lit: 0.5, cool: 0.18,
      strips: [
        { x0: -28, x1: 28, c: [92, 90, 104] },
        { x0: -8, x1: 8, c: [28, 29, 37] }
      ],
      dashes: [{ x: -4, len: 4, per: 11, c: [230, 230, 235] }, { x: 4, len: 4, per: 11, c: [230, 230, 235] }],
      solids: [{ x: -0.22, c: [236, 196, 60] }, { x: 0.22, c: [236, 196, 60] }, { x: -8, c: [200, 200, 205] }, { x: 8, c: [200, 200, 205] }],
      cross: { per: 96, phase: 30, xs: [[-8, 8]] },
      palette(h) {
        return {
          top: mixA([8, 10, 38], [46, 42, 58], h),
          mid: mixA([62, 32, 98], [98, 68, 86], h),
          hor: mixA([240, 92, 124], [206, 120, 102], h),
          fog: mixA([98, 58, 112], [138, 98, 94], h)
        };
      }
    }
  };

  // ---------- Генерация сахна нысандарын ----------
  const PAL_BUILD_ALMATY = [[200, 192, 178], [178, 170, 162], [214, 198, 172], [152, 158, 170], [188, 162, 142], [124, 134, 146], [226, 218, 200]];
  const PAL_BUILD_NYC = [[40, 44, 64], [76, 52, 50], [52, 56, 78], [64, 60, 72], [88, 64, 58], [34, 38, 52]];
  const CAR_COLORS = [[236, 236, 238], [220, 222, 226], [30, 32, 38], [120, 124, 132], [148, 40, 44], [40, 70, 130], [190, 192, 196], [236, 236, 238], [30, 32, 38]];
  const PED_COLORS = [[30, 30, 40], [180, 40, 50], [40, 80, 160], [230, 230, 235], [200, 150, 60], [60, 120, 80], [110, 60, 140], [20, 20, 24]];
  const SKIN = [[240, 200, 170], [200, 150, 110], [140, 96, 70], [90, 60, 44]];

  function genBuildings(S, R, o) {
    let id = 0;
    [-1, 1].forEach((side) => {
      let z = R() * 20;
      while (z < LW) {
        const d = o.d[0] + R() * (o.d[1] - o.d[0]);
        let h = o.h[0] + Math.pow(R(), o.hp) * (o.h[1] - o.h[0]);
        if (R() < o.tower) h *= 1.5;
        const col = o.pal[Math.floor(R() * o.pal.length)];
        const e = {
          kind: 0, side, id: id++, rs: S.cfg.vcam,
          xi: o.xi[0] + R() * (o.xi[1] - o.xi[0]),
          w: o.w[0] + R() * (o.w[1] - o.w[0]),
          d, h, zw: z + d, col, colW: 4 + (R() < 0.3 ? 1 : 0), boards: []
        };
        if (o.boards && R() < o.boards) {
          const n = 1 + Math.floor(R() * 3);
          for (let i = 0; i < n; i++) {
            const u0 = R() * 0.45;
            const y0 = 5 + R() * 24;
            e.boards.push({
              u0, u1: Math.min(0.98, u0 + 0.3 + R() * 0.55),
              y0, y1: y0 + 8 + R() * 22,
              hue: R() * 360, sp: 10 + R() * 50, fl: 3 + R() * 9, ph: R() * 6.28
            });
          }
        }
        S.ents.push(e);
        z += d + (R() < o.gapP ? 6 + R() * 16 : 0.5);
      }
    });
  }

  function genTraffic(S, R, lanes, types) {
    const total = types.reduce((s, t) => s + t.w, 0);
    let id = 0;
    lanes.forEach((ln) => {
      const rs = ln.dir > 0 ? S.cfg.vcam - ln.v : S.cfg.vcam + ln.v;
      let z = R() * 30;
      while (z < LW) {
        let pick = R() * total;
        let T = types[0];
        for (let i = 0; i < types.length; i++) { pick -= types[i].w; if (pick <= 0) { T = types[i]; break; } }
        const col = T.cols[Math.floor(R() * T.cols.length)];
        S.ents.push({
          kind: 1, id: id++, x: ln.x + (R() - 0.5) * 0.35, zw: z, rs, dir: ln.dir,
          len: T.len, w: T.w2, bh: T.bh, ch: T.ch, col, type: T.type, brake: R() < 0.35, ph: R() * 6.28
        });
        z += T.len + 1.8 + Math.min(70, -Math.log(1 - R()) * ln.gap);
      }
    });
  }

  function genPeds(S, R, count, ranges) {
    for (let i = 0; i < count; i++) {
      const rg = ranges[Math.floor(R() * ranges.length)];
      const walk = (R() < 0.5 ? 1 : -1) * (0.7 + R() * 0.9);
      S.ents.push({
        kind: 2, id: i, x: lerp(rg[0], rg[1], R()), zw: R() * LW, rs: S.cfg.vcam - walk,
        col: PED_COLORS[Math.floor(R() * PED_COLORS.length)], skin: SKIN[Math.floor(R() * SKIN.length)], ph: R() * 6.28
      });
    }
  }

  function buildAlmaty(S, R) {
    genBuildings(S, R, {
      xi: [28, 36], w: [20, 45], d: [26, 56], h: [22, 78], hp: 1.4, tower: 0.07, gapP: 0.22, pal: PAL_BUILD_ALMATY
    });
    const cars = { type: 'car', len: 4.5, w2: 1.85, bh: 0.78, ch: 0.62, cols: CAR_COLORS };
    const suv = { type: 'car', len: 4.8, w2: 1.95, bh: 0.95, ch: 0.68, cols: CAR_COLORS };
    const taxi = { type: 'car', len: 4.5, w2: 1.85, bh: 0.78, ch: 0.62, cols: [[244, 196, 40], [244, 196, 40], [230, 230, 232]] };
    const bus = { type: 'bus', len: 11.5, w2: 2.5, bh: 3.0, ch: 0, cols: [[220, 226, 220], [60, 140, 90], [230, 230, 232]] };
    const types = [{ w: 56, ...cars }, { w: 24, ...suv }, { w: 9, ...taxi }, { w: 4, ...bus }];
    const lanes = [];
    const vR = [9.5, 11.5, 8.5, 12, 10];
    const vL = [11.5, 13.5, 10, 12.5, 11];
    for (let k = 0; k < 5; k++) {
      lanes.push({ x: 2.6 + 3.38 * (k + 0.5), dir: 1, v: vR[k], gap: 8 });
      lanes.push({ x: -(2.6 + 3.38 * (k + 0.5)), dir: -1, v: vL[k], gap: 13 });
    }
    genTraffic(S, R, lanes, types);
    // ағаштар (жиек + медиан) және шамдар
    let id = 0;
    for (let z = 0; z < LW; z += 9) {
      [-24.6, 24.6].forEach((x) => S.ents.push({ kind: 3, id: id++, x, zw: z + R() * 3, rs: S.cfg.vcam, s: 0.8 + R() * 0.5, g: R() }));
    }
    for (let z = 0; z < LW; z += 8) S.ents.push({ kind: 3, id: id++, x: 0, zw: z + R() * 2, rs: S.cfg.vcam, s: 0.7 + R() * 0.5, g: R() });
    for (let z = 0; z < LW; z += 34) {
      S.ents.push({ kind: 4, id: id++, x: -22.4, zw: z, rs: S.cfg.vcam, side: -1 });
      S.ents.push({ kind: 4, id: id++, x: 22.4, zw: z + 17, rs: S.cfg.vcam, side: 1 });
    }
  }

  function buildNyc(S, R) {
    genBuildings(S, R, {
      xi: [30, 32], w: [26, 40], d: [22, 46], h: [58, 135], hp: 1.0, tower: 0.04, gapP: 0, pal: PAL_BUILD_NYC, boards: 0.9
    });
    const taxi = { type: 'taxi', len: 4.6, w2: 1.85, bh: 0.8, ch: 0.62, cols: [[246, 196, 24]] };
    const dark = { type: 'car', len: 4.6, w2: 1.9, bh: 0.85, ch: 0.62, cols: [[24, 24, 30], [40, 42, 50], [230, 230, 234]] };
    const suv = { type: 'car', len: 5.0, w2: 2.0, bh: 1.0, ch: 0.7, cols: [[20, 20, 24], [30, 32, 40]] };
    const bus = { type: 'bus', len: 12, w2: 2.55, bh: 3.1, ch: 0, cols: [[236, 238, 242], [40, 96, 168]] };
    const van = { type: 'bus', len: 6, w2: 2.1, bh: 2.3, ch: 0, cols: [[236, 236, 238], [150, 90, 40]] };
    const types = [{ w: 58, ...taxi }, { w: 18, ...dark }, { w: 10, ...suv }, { w: 5, ...bus }, { w: 9, ...van }];
    genTraffic(S, R, [
      { x: 2, dir: 1, v: 4.5, gap: 16 }, { x: 6, dir: 1, v: 5.5, gap: 16 },
      { x: -2, dir: -1, v: 5.5, gap: 18 }, { x: -6, dir: -1, v: 6, gap: 18 }
    ], types);
    genPeds(S, R, 420, [[9, 27], [-27, -9], [9, 27], [-27, -9], [-8.5, 8.5]]);
    // бу шығатын мұржалар
    S.ents.push({ kind: 5, id: 1, x: -9.2, zw: 70, rs: S.cfg.vcam }, { kind: 5, id: 2, x: 10, zw: 270, rs: S.cfg.vcam }, { kind: 5, id: 3, x: -10, zw: 460, rs: S.cfg.vcam });
  }

  // ---------- Сахна ----------
  class CorridorScene {
    constructor(key) {
      this.cfg = PRESETS[key];
      this.key = key;
      this.label = this.cfg.label;
      this.shot = this.cfg.shot;
      this.haze = 0.15;
      this.target = 0.15;
      this.ents = [];
      const R = rng(this.cfg.seed);
      if (key === 'almaty') buildAlmaty(this, R); else buildNyc(this, R);
      this.back = rng(this.cfg.seed + 5);
      this.ridge = { a: this.back() * 6, b: this.back() * 6, c: this.back() * 6, d: this.back() * 6 };
      this.sky = [];
      const Rs = rng(this.cfg.seed + 9);
      // NYC горизонт силуэті
      for (let i = 0; i < 46; i++) this.sky.push({ x: Rs(), w: 0.018 + Rs() * 0.03, h: 24 + Math.pow(Rs(), 1.6) * 150, id: i });
    }

    setPlace(o) {
      if (o.aqi !== undefined) this.target = o.aqi == null ? 0.18 : clamp(o.aqi / 90, 0.06, 1);
    }

    hud() { return { alt: this.cfg.alt, spd: this.cfg.spd }; }

    draw(ctx, W, H, t, dt) {
      const C = this.cfg;
      this.haze += (this.target - this.haze) * Math.min(1, dt * 1.6);
      const h = this.haze;
      const P = C.palette(h);
      const fogC = P.fog;
      const cx = W / 2;
      const cam = {
        cx,
        hy: H * C.hy + Math.sin(t * 0.27) * 5,
        camH: C.camH + Math.sin(t * 0.45) * C.camBob,
        camX: Math.sin(t * 0.33) * C.sway
      };
      const hy = cam.hy;
      const fogD = 270 - 150 * h;
      const fogF = (z) => clamp(1 - Math.exp(-Math.pow(z / fogD, 1.6)), 0, 0.97);

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(1.05, 1.05);
      ctx.rotate(Math.sin(t * 0.22) * 0.008);
      ctx.translate(-W / 2, -H / 2);

      // аспан
      const sky = ctx.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, rgb(P.top));
      sky.addColorStop(0.6, rgb(P.mid));
      sky.addColorStop(1, rgb(P.hor));
      ctx.fillStyle = sky;
      ctx.fillRect(-40, -40, W + 80, hy + 40);

      const yaw = Math.sin(t * 0.12) * 16;
      if (this.key === 'almaty') this.backdropAlmaty(ctx, W, H, cx, hy, t, h, P, yaw);
      else this.backdropNyc(ctx, W, H, cx, hy, t, h, P, yaw);

      // жер
      const gg = ctx.createLinearGradient(0, hy, 0, H);
      gg.addColorStop(0, rgb(fogC));
      gg.addColorStop(0.35, rgb(mixA(C.ground, fogC, 0.35)));
      gg.addColorStop(1, rgb(C.ground));
      ctx.fillStyle = gg;
      ctx.fillRect(-40, hy - 1, W + 80, H - hy + 60);

      this.drawGround(ctx, cam, t, H, fogC, fogF);

      // мөлдір түман жолдың алыс жағында
      const fo = ctx.createLinearGradient(0, hy, 0, hy + 210);
      fo.addColorStop(0, rgb(fogC, 0.97));
      fo.addColorStop(1, rgb(fogC, 0));
      ctx.fillStyle = fo;
      ctx.fillRect(-40, hy, W + 80, 212);

      // нысандарды алыстан жақынға қарай сұрыптап салу
      const ents = this.ents;
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        const far = 20 + mod(e.zw - e.rs * t - 20, LW);
        e.zf = far;
        e.z = e.kind === 0 ? far - e.d : far;
        e.key = far;
      }
      ents.sort((a, b) => b.key - a.key);

      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        if (e.z >= ZF) continue;
        const f = fogF(e.kind === 0 ? Math.max(e.z, ZN) + e.d * 0.4 : e.z);
        if (e.kind === 0) this.drawBuilding(ctx, e, cam, W, H, t, h, f, P);
        else if (e.kind === 1) this.drawCar(ctx, e, cam, t, f, fogC);
        else if (e.kind === 2) this.drawPed(ctx, e, cam, t, f, fogC);
        else if (e.kind === 3) this.drawTree(ctx, e, cam, f, fogC, h);
        else if (e.kind === 4) this.drawLamp(ctx, e, cam, f, fogC);
        else this.drawSteam(ctx, e, cam, t, f, fogC);
      }

      // жалпы смог пердесі
      const sm = ctx.createLinearGradient(0, hy - 150, 0, hy + 90);
      sm.addColorStop(0, rgb(fogC, 0));
      sm.addColorStop(0.65, rgb(fogC, 0.1 + h * 0.4));
      sm.addColorStop(1, rgb(fogC, 0));
      ctx.fillStyle = sm;
      ctx.fillRect(-40, hy - 150, W + 80, 240);

      if (this.key === 'nyc') this.bloomNyc(ctx, W, H, cx, hy, t, h);
      else this.sunGlowAlmaty(ctx, W, H, cx, hy, h);

      ctx.restore();

      // виньетка
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.65);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    }

    // ----- жер: жол, жаяу жол, белгілер -----
    drawGround(ctx, cam, t, H, fogC, fogF) {
      const C = this.cfg;
      const { cx, hy, camH, camX } = cam;
      const X = (x, z) => cx + (x - camX) * F / z;
      const Y = (z) => hy + camH * F / z;
      const quad = (x0, x1, z0, z1) => {
        ctx.beginPath();
        ctx.moveTo(X(x0, z1), Y(z1)); ctx.lineTo(X(x1, z1), Y(z1));
        ctx.lineTo(X(x1, z0), Y(z0)); ctx.lineTo(X(x0, z0), Y(z0));
        ctx.closePath(); ctx.fill();
      };
      C.strips.forEach((s) => { ctx.fillStyle = rgb(s.c); quad(s.x0, s.x1, ZN, ZF); });
      const off = t * C.vcam;
      // үзік сызықтар
      C.dashes.forEach((d) => {
        ctx.fillStyle = rgb(d.c);
        const n0 = Math.floor((off + ZN - d.len) / d.per);
        for (let n = n0; n * d.per - off < ZF; n++) {
          const za = Math.max(n * d.per - off, ZN);
          const zb = n * d.per - off + d.len;
          if (zb <= ZN) continue;
          quad(d.x - 0.09, d.x + 0.09, za, zb);
        }
      });
      C.solids.forEach((s) => { ctx.fillStyle = rgb(s.c); quad(s.x - 0.09, s.x + 0.09, ZN, ZF); });
      // жаяу жүргінші өткелі
      const cr = C.cross;
      ctx.fillStyle = 'rgba(240,240,232,0.9)';
      const m0 = Math.floor((off + ZN - 4) / cr.per);
      for (let m = m0; m * cr.per + cr.phase - off < ZF; m++) {
        const z0 = m * cr.per + cr.phase - off;
        if (z0 + 3.4 <= ZN) continue;
        cr.xs.forEach((r) => {
          for (let x = r[0] + 0.4; x < r[1] - 0.3; x += 1.1) quad(x, x + 0.55, Math.max(z0, ZN), z0 + 3.4);
        });
      }
    }

    // ----- ғимарат -----
    drawBuilding(ctx, e, cam, W, H, t, h, f, P) {
      const C = this.cfg;
      const fogC = P.fog;
      const { cx, hy, camH, camX } = cam;
      const X = (x, z) => cx + (x - camX) * F / z;
      const Y = (y, z) => hy + (camH - y) * F / z;
      const z1 = e.zf;
      const zn = e.z;
      const z0 = Math.max(zn, ZN);
      if (z1 <= ZN + 0.5) return;
      const xs = e.side * e.xi;
      const xo = e.side * (e.xi + e.w);
      const xa = Math.min(xs, xo);
      const xb = Math.max(xs, xo);
      const cut = zn < ZN;

      // жарық бағыты: Алматыда күн оң жақ қасбетті жарықтандырады, Нью-Йоркте — бәрі күңгірт
      let kSide = 0.86;
      let tint = null;
      if (this.key === 'almaty') {
        if (e.side > 0) { kSide = 1.03; tint = [255, 214, 160]; } else { kSide = 0.72; tint = [60, 70, 110]; }
      }
      let sideC = e.col;
      if (tint) sideC = mixA(e.col, tint, 0.2);
      const cSide = fg(sideC, kSide, f, fogC);
      const cNear = fg(e.col, 0.7, f, fogC);
      const cTop = fg(e.col, 0.55, f, fogC);

      // бүйір қасбет
      ctx.fillStyle = cSide;
      ctx.beginPath();
      ctx.moveTo(X(xs, z0), Y(e.h, z0)); ctx.lineTo(X(xs, z1), Y(e.h, z1));
      ctx.lineTo(X(xs, z1), Y(0, z1)); ctx.lineTo(X(xs, z0), Y(0, z0));
      ctx.closePath(); ctx.fill();
      // алдыңғы қабырға (көрінсе)
      if (!cut) {
        ctx.fillStyle = cNear;
        ctx.fillRect(X(xa, z0), Y(e.h, z0), X(xb, z0) - X(xa, z0), Y(0, z0) - Y(e.h, z0));
      }
      // шатыр
      if (e.h < camH) {
        ctx.fillStyle = cTop;
        ctx.beginPath();
        ctx.moveTo(X(xa, z0), Y(e.h, z0)); ctx.lineTo(X(xb, z0), Y(e.h, z0));
        ctx.lineTo(X(xb, z1), Y(e.h, z1)); ctx.lineTo(X(xa, z1), Y(e.h, z1));
        ctx.closePath(); ctx.fill();
      }

      // терезелер
      const fh = 3.4;
      const rows = Math.max(1, Math.floor((e.h - 1) / fh));
      const cols = Math.max(1, Math.floor(e.d / e.colW));
      const cw = e.d / cols;
      const alpha = 1 - f;
      if (alpha > 0.06) {
        const litP = C.lit * (1 - h * 0.25);
        const coolP = C.cool;
        let nW = 0;
        let nC = 0;
        const doDark = z0 < 330;
        if (doDark) ctx.beginPath();
        for (let r = 0; r < rows; r++) {
          const ya = 1 + r * fh;
          const yb = ya + 1.8;
          const s1 = Y(ya, z0); const s2 = Y(yb, z0); const s3 = Y(ya, z1); const s4 = Y(yb, z1);
          const mn = Math.min(s1, s2, s3, s4);
          const mx = Math.max(s1, s2, s3, s4);
          if (mx < -8 || mn > H + 8) continue;
          for (let c = 0; c < cols; c++) {
            const za = zn + (c + 0.16) * cw;
            const zb = za + cw * 0.64;
            if (zb <= ZN + 0.5) continue;
            const zaC = Math.max(za, ZN);
            const xA = X(xs, zaC); const xB = X(xs, zb);
            const a1 = Y(yb, zaC); const a2 = Y(yb, zb); const b2 = Y(ya, zb); const b1 = Y(ya, zaC);
            if (doDark) { ctx.moveTo(xA, a1); ctx.lineTo(xB, a2); ctx.lineTo(xB, b2); ctx.lineTo(xA, b1); ctx.closePath(); }
            const hv = hash01(e.id, r, c);
            if (hv < litP && nW < 2990) {
              const o = nW * 8; nW++;
              BUF_WARM[o] = xA; BUF_WARM[o + 1] = a1; BUF_WARM[o + 2] = xB; BUF_WARM[o + 3] = a2;
              BUF_WARM[o + 4] = xB; BUF_WARM[o + 5] = b2; BUF_WARM[o + 6] = xA; BUF_WARM[o + 7] = b1;
            } else if (hv < litP + coolP && nC < 2990) {
              const o = nC * 8; nC++;
              BUF_COOL[o] = xA; BUF_COOL[o + 1] = a1; BUF_COOL[o + 2] = xB; BUF_COOL[o + 3] = a2;
              BUF_COOL[o + 4] = xB; BUF_COOL[o + 5] = b2; BUF_COOL[o + 6] = xA; BUF_COOL[o + 7] = b1;
            }
          }
        }
        if (doDark) {
          ctx.fillStyle = this.key === 'nyc' ? 'rgba(8,10,24,' + (0.55 * alpha) + ')' : 'rgba(30,44,70,' + (0.5 * alpha) + ')';
          ctx.fill();
        }
        const flush = (buf, n, color) => {
          if (!n) return;
          ctx.beginPath();
          for (let i = 0; i < n; i++) {
            const o = i * 8;
            ctx.moveTo(buf[o], buf[o + 1]); ctx.lineTo(buf[o + 2], buf[o + 3]); ctx.lineTo(buf[o + 4], buf[o + 5]); ctx.lineTo(buf[o + 6], buf[o + 7]);
            ctx.closePath();
          }
          ctx.fillStyle = color;
          ctx.fill();
        };
        flush(BUF_WARM, nW, 'rgba(255,208,128,' + (0.9 * alpha) + ')');
        flush(BUF_COOL, nC, 'rgba(176,214,255,' + (0.85 * alpha) + ')');
      }

      // жарнама экрандары (Таймс-сквер)
      for (let i = 0; i < e.boards.length; i++) {
        const b = e.boards[i];
        const za = Math.max(zn + b.u0 * e.d, ZN);
        const zb = zn + b.u1 * e.d;
        if (zb <= ZN + 1 || za >= zb) continue;
        const hue = (b.hue + t * b.sp) % 360;
        const fl = 0.78 + 0.22 * Math.sin(t * b.fl + b.ph);
        const A = clamp(1 - f * 0.55, 0, 1) * fl;
        const poly = (ya, yb, aa, bb) => {
          ctx.beginPath();
          ctx.moveTo(X(xs, aa), Y(yb, aa)); ctx.lineTo(X(xs, bb), Y(yb, bb));
          ctx.lineTo(X(xs, bb), Y(ya, bb)); ctx.lineTo(X(xs, aa), Y(ya, aa));
          ctx.closePath(); ctx.fill();
        };
        const hh = (b.y1 - b.y0) / 3;
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = 'hsla(' + ((hue + k * 55) % 360 | 0) + ',92%,' + (48 + k * 5) + '%,' + A.toFixed(3) + ')';
          poly(b.y0 + hh * k, b.y0 + hh * (k + 1) - 0.4, za, zb);
        }
        // жүгіретін жарық жолағы
        const u = (t * 0.45 + b.ph) % 1;
        const sa = za + (zb - za) * u;
        const sb = Math.min(zb, sa + (zb - za) * 0.12);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * A).toFixed(3) + ')';
        poly(b.y0, b.y1, sa, sb);
        // жарқыл
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'hsla(' + (hue | 0) + ',95%,55%,' + (0.16 * A).toFixed(3) + ')';
        poly(b.y0 - 3, b.y1 + 3, za, zb);
        // жолдағы шағылысу
        const rx0 = e.side * 0.5;
        const rx1 = e.side * 8;
        ctx.fillStyle = 'hsla(' + (hue | 0) + ',95%,55%,' + (0.07 * A).toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(X(rx0, zb), Y(0, zb)); ctx.lineTo(X(rx1, zb), Y(0, zb));
        ctx.lineTo(X(rx1, za), Y(0, za)); ctx.lineTo(X(rx0, za), Y(0, za));
        ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // ----- көлік -----
    drawCar(ctx, e, cam, t, f, fogC) {
      const { cx, hy, camH, camX } = cam;
      const z = e.z;
      if (z < ZN) return;
      const z1 = z + e.len;
      const X = (x, zz) => cx + (x - camX) * F / zz;
      const Y = (y, zz) => hy + (camH - y) * F / zz;
      const xl = e.x - e.w / 2;
      const xr = e.x + e.w / 2;
      const c = e.col;
      const wpx = e.w * F / z;
      const front = e.dir < 0; // қарсы келе жатқан көлік: біз оның алдын көреміз
      if (wpx < 1.4) return;

      const yb0 = 0.18;
      const yb1 = yb0 + e.bh;
      const isBus = e.type === 'bus';
      const sideX = e.x < camX ? xr : xl; // көрінетін бүйір

      const box = (x0, x1, za, zb, ya, yb, cT, cN, cS) => {
        // бүйір
        ctx.fillStyle = cS;
        const sx = (e.x < camX) ? x1 : x0;
        ctx.beginPath();
        ctx.moveTo(X(sx, za), Y(yb, za)); ctx.lineTo(X(sx, zb), Y(yb, zb));
        ctx.lineTo(X(sx, zb), Y(ya, zb)); ctx.lineTo(X(sx, za), Y(ya, za));
        ctx.closePath(); ctx.fill();
        // төбе
        ctx.fillStyle = cT;
        ctx.beginPath();
        ctx.moveTo(X(x0, za), Y(yb, za)); ctx.lineTo(X(x1, za), Y(yb, za));
        ctx.lineTo(X(x1, zb), Y(yb, zb)); ctx.lineTo(X(x0, zb), Y(yb, zb));
        ctx.closePath(); ctx.fill();
        // алдыңғы/артқы бет
        ctx.fillStyle = cN;
        ctx.fillRect(X(x0, za), Y(yb, za), X(x1, za) - X(x0, za), Y(ya, za) - Y(yb, za));
      };

      if (z > 300) {
        ctx.fillStyle = fg(c, 0.9, f, fogC);
        ctx.fillRect(X(xl, z), Y(yb1 + (isBus ? 0 : e.ch), z), wpx, (e.bh + (isBus ? 0 : e.ch)) * F / z);
        ctx.fillStyle = front ? 'rgba(255,246,214,0.9)' : 'rgba(255,50,40,0.85)';
        const ly = Y(0.7, z);
        ctx.fillRect(X(xl, z), ly, Math.max(1, wpx * 0.2), Math.max(1, 0.2 * F / z));
        ctx.fillRect(X(xr, z) - Math.max(1, wpx * 0.2), ly, Math.max(1, wpx * 0.2), Math.max(1, 0.2 * F / z));
        return;
      }

      // көлеңке
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(X(xl - 0.1, z), Y(0.02, z) - 1, wpx + 0.2 * F / z, Math.max(2, 0.35 * F / z));

      box(xl, xr, z, z1, yb0, yb1, fg(c, 1.1, f, fogC), fg(c, 0.95, f, fogC), fg(c, 0.74, f, fogC));
      if (isBus) {
        // терезе жолағы
        const ya = yb1 - 1.15;
        ctx.fillStyle = fg([26, 34, 48], 1, f, fogC);
        ctx.fillRect(X(xl + 0.15, z), Y(yb1 - 0.25, z), X(xr - 0.15, z) - X(xl + 0.15, z), (0.95) * F / z);
        const sx = (e.x < camX) ? xr : xl;
        ctx.beginPath();
        ctx.moveTo(X(sx, z + 0.6), Y(yb1 - 0.25, z + 0.6)); ctx.lineTo(X(sx, z1 - 0.6), Y(yb1 - 0.25, z1 - 0.6));
        ctx.lineTo(X(sx, z1 - 0.6), Y(ya, z1 - 0.6)); ctx.lineTo(X(sx, z + 0.6), Y(ya, z + 0.6));
        ctx.closePath(); ctx.fill();
      } else {
        const zc0 = z + e.len * 0.2;
        const zc1 = z + e.len * 0.78;
        const yc1 = yb1 + e.ch;
        box(xl + 0.14, xr - 0.14, zc0, zc1, yb1, yc1, fg(c, 1.0, f, fogC), fg([24, 32, 44], 1, f, fogC), fg(c, 0.6, f, fogC));
        if (e.type === 'taxi') {
          ctx.fillStyle = 'rgba(255,255,230,0.95)';
          ctx.fillRect(X(e.x - 0.3, zc0 + 1.2), Y(yc1 + 0.22, zc0 + 1.2), 0.6 * F / (zc0 + 1.2), 0.22 * F / (zc0 + 1.2));
        }
      }
      // жарықтар
      const ly0 = Y(0.78, z);
      const lh = Math.max(1.2, 0.2 * F / z);
      const lw = Math.max(1.4, 0.42 * F / z);
      let col;
      let glow;
      if (front) { col = '#fff6d6'; glow = 'rgba(255,240,200,0.32)'; } else {
        const br = e.brake && Math.sin(t * 0.6 + e.ph) > -0.2;
        col = br ? '#ff4a3e' : '#c42a26';
        glow = br ? 'rgba(255,60,40,0.4)' : 'rgba(255,60,40,0.16)';
      }
      const gl = lw * 2.4;
      ctx.fillStyle = glow;
      ctx.fillRect(X(xl, z) - gl * 0.5, ly0 - gl * 0.5 + lh * 0.5, lw + gl, gl);
      ctx.fillRect(X(xr, z) - lw - gl * 0.5, ly0 - gl * 0.5 + lh * 0.5, lw + gl, gl);
      ctx.fillStyle = col;
      ctx.fillRect(X(xl, z) + 0.02 * F / z, ly0, lw, lh);
      ctx.fillRect(X(xr, z) - lw - 0.02 * F / z, ly0, lw, lh);
    }

    // ----- адам -----
    drawPed(ctx, e, cam, t, f, fogC) {
      const { cx, hy, camH, camX } = cam;
      const z = e.z;
      if (z < ZN || z > 380) return;
      const k = F / z;
      const x = e.x + Math.sin(t * 1.3 + e.ph) * 0.12;
      const sx = cx + (x - camX) * k;
      const base = hy + camH * k;
      const bob = Math.abs(Math.sin(t * 6 + e.ph)) * 0.05 * k;
      const hgt = 1.74 * k;
      if (z > 170) {
        ctx.fillStyle = fg(e.col, 1, f, fogC);
        ctx.fillRect(sx - 0.28 * k, base - hgt - bob, 0.56 * k, hgt);
        return;
      }
      ctx.fillStyle = fg([24, 24, 30], 1, f, fogC);
      ctx.fillRect(sx - 0.2 * k, base - 0.85 * k - bob, 0.4 * k, 0.85 * k);
      ctx.fillStyle = fg(e.col, 1, f, fogC);
      ctx.fillRect(sx - 0.27 * k, base - 1.5 * k - bob, 0.54 * k, 0.72 * k);
      ctx.fillStyle = fg(e.skin, 1, f, fogC);
      ctx.beginPath();
      ctx.arc(sx, base - 1.62 * k - bob, 0.14 * k, 0, 6.283);
      ctx.fill();
    }

    // ----- ағаш -----
    drawTree(ctx, e, cam, f, fogC, h) {
      const { cx, hy, camH, camX } = cam;
      const z = e.z;
      if (z < ZN) return;
      const k = F / z;
      const sx = cx + (e.x - camX) * k;
      const base = hy + camH * k;
      ctx.fillStyle = fg([62, 44, 32], 1, f, fogC);
      ctx.fillRect(sx - 0.14 * k, base - 3.6 * k, 0.28 * k, 3.6 * k);
      const g = e.g;
      const crown = g < 0.65 ? [58 + g * 40, 104 + g * 30, 50] : [172, 146, 54];
      ctx.fillStyle = fg(crown, 0.9, f, fogC);
      ctx.beginPath();
      ctx.ellipse(sx, base - 5.8 * k * e.s, 1.7 * k * e.s, 3.2 * k * e.s, 0, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = fg(crown, 1.12, f, fogC);
      ctx.beginPath();
      ctx.ellipse(sx - 0.4 * k, base - 6.4 * k * e.s, 1.0 * k * e.s, 2.2 * k * e.s, 0, 0, 6.283);
      ctx.fill();
    }

    // ----- көше шамы -----
    drawLamp(ctx, e, cam, f, fogC) {
      const { cx, hy, camH, camX } = cam;
      const z = e.z;
      if (z < ZN) return;
      const k = F / z;
      const sx = cx + (e.x - camX) * k;
      const base = hy + camH * k;
      const top = base - 9 * k;
      ctx.strokeStyle = fg([40, 42, 48], 1, f, fogC);
      ctx.lineWidth = Math.max(1, 0.22 * k);
      ctx.beginPath();
      ctx.moveTo(sx, base); ctx.lineTo(sx, top); ctx.lineTo(sx - e.side * 2.6 * k, top - 0.4 * k);
      ctx.stroke();
      const lx = sx - e.side * 2.6 * k;
      const on = this.cfg.lamps;
      if (on > 0) {
        ctx.globalCompositeOperation = 'lighter';
        const r = Math.max(3, 2.4 * k);
        const gr = ctx.createRadialGradient(lx, top - 0.4 * k, 0, lx, top - 0.4 * k, r);
        gr.addColorStop(0, 'rgba(255,214,140,' + (0.7 * on * (1 - f)).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,190,100,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(lx - r, top - 0.4 * k - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // ----- бу шығатын мұржа (Нью-Йорк) -----
    drawSteam(ctx, e, cam, t, f, fogC) {
      const { cx, hy, camH, camX } = cam;
      const z = e.z;
      if (z < ZN) return;
      const k = F / z;
      const sx = cx + (e.x - camX) * k;
      const base = hy + camH * k;
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = fg(i % 2 ? [240, 240, 240] : [240, 110, 30], 1, f, fogC);
        ctx.fillRect(sx - (0.7 - i * 0.12) * k, base - (0.45 * (i + 1)) * k, (1.4 - i * 0.24) * k, 0.46 * k);
      }
      for (let i = 0; i < 7; i++) {
        const age = (t * 0.28 + i / 7) % 1;
        const r = (0.5 + age * 2.4) * k;
        ctx.fillStyle = 'rgba(255,226,236,' + (0.34 * (1 - age) * (1 - f * 0.5)).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(sx + age * 1.6 * k, base - (1.4 + age * 8) * k, r, 0, 6.283);
        ctx.fill();
      }
    }

    // ----- Алматы фоны: Іле Алатауы, Көктөбе мұнарасы -----
    backdropAlmaty(ctx, W, H, cx, hy, t, h, P, yaw) {
      const sxn = cx - 230 + yaw * 0.4;
      const syn = hy - 26;
      const sg = ctx.createRadialGradient(sxn, syn, 0, sxn, syn, 360);
      sg.addColorStop(0, 'rgba(255,224,160,' + (0.85 - h * 0.4) + ')');
      sg.addColorStop(1, 'rgba(255,170,110,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sxn - 360, syn - 360, 720, 720);
      ctx.fillStyle = 'rgba(255,244,206,' + (1 - h * 0.5) + ')';
      ctx.beginPath(); ctx.arc(sxn, syn, 30 - h * 5, 0, 6.283); ctx.fill();

      const R = this.ridge;
      const mt = (amp, base, par, col, snow) => {
        ctx.beginPath();
        ctx.moveTo(-40, hy + 4);
        for (let x = -40; x <= W + 40; x += 6) {
          const u = x + yaw * par + par * 400;
          const y = hy - base - amp * (1 - Math.abs(Math.sin(u * 0.0046 + R.a))) * 0.9 - amp * 0.35 * Math.sin(u * 0.012 + R.b) - amp * 0.12 * Math.sin(u * 0.033 + R.c) - amp * 0.05 * Math.sin(u * 0.09 + R.d);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W + 40, hy + 4);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, hy - base - amp * 1.1, 0, hy);
        g.addColorStop(0, rgb(col));
        g.addColorStop(0.75, rgb(mixA(col, P.fog, 0.45 + h * 0.3)));
        g.addColorStop(1, rgb(P.fog));
        ctx.fillStyle = g;
        ctx.fill();
        if (snow) {
          const sgd = ctx.createLinearGradient(0, hy - base - amp * 1.1, 0, hy - base - amp * 0.35);
          sgd.addColorStop(0, 'rgba(250,246,240,' + (0.92 - h * 0.5) + ')');
          sgd.addColorStop(1, 'rgba(250,246,240,0)');
          ctx.fillStyle = sgd;
          ctx.fill();
        }
      };
      mt(170, 62, 0.5, mixA([86, 104, 148], [150, 132, 112], h * 0.8), true);
      mt(100, 30, 1.0, mixA([62, 74, 112], [128, 112, 98], h * 0.8), true);

      // Көктөбе төбесі мен теледидар мұнарасы
      const tx = cx + 250 + yaw * 1.2;
      ctx.fillStyle = rgb(mixA([70, 84, 78], P.fog, 0.35 + h * 0.3));
      ctx.beginPath();
      ctx.moveTo(tx - 190, hy + 2);
      for (let x = -190; x <= 190; x += 10) ctx.lineTo(tx + x, hy - 30 * Math.exp(-(x * x) / 15000) - 6 * Math.sin(x * 0.06));
      ctx.lineTo(tx + 190, hy + 2);
      ctx.closePath(); ctx.fill();
      const tb = hy - 31;
      const tcol = rgb(mixA([52, 56, 66], P.fog, 0.3 + h * 0.4));
      ctx.fillStyle = tcol;
      ctx.beginPath();
      ctx.moveTo(tx - 4, tb); ctx.lineTo(tx - 1.3, tb - 70); ctx.lineTo(tx + 1.3, tb - 70); ctx.lineTo(tx + 4, tb);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(tx - 4, tb - 52, 8, 5);
      ctx.fillRect(tx - 0.7, tb - 100, 1.4, 30);
      if (Math.floor(t * 1.2) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,60,50,0.95)';
        ctx.beginPath(); ctx.arc(tx, tb - 100, 2.2, 0, 6.283); ctx.fill();
      }
      // алыстағы қала көріністері
      ctx.fillStyle = rgb(mixA([110, 108, 120], P.fog, 0.55));
      for (let i = 0; i < 28; i++) {
        const bx = cx - 330 + i * 24 + Math.sin(i * 7.3) * 8;
        ctx.fillRect(bx, hy - 6 - Math.abs(Math.sin(i * 3.1)) * 22, 14 + (i % 3) * 5, 30);
      }
    }

    // ----- Нью-Йорк фоны: Таймс-сквер мұнарасы, Эмпайр-стейт -----
    backdropNyc(ctx, W, H, cx, hy, t, h, P, yaw) {
      const fogC = P.fog;
      // горизонт силуэттері
      this.sky.forEach((b) => {
        const bx = (b.x * (W + 200)) - 100 + yaw * 0.6;
        const bw = b.w * W * 1.4;
        ctx.fillStyle = rgb(mixA([30, 28, 54], fogC, 0.5 + h * 0.25));
        ctx.fillRect(bx, hy - b.h, bw, b.h + 4);
        ctx.fillStyle = 'rgba(255,208,130,' + (0.5 - h * 0.2) + ')';
        for (let y = hy - b.h + 6; y < hy - 4; y += 9) {
          for (let x = bx + 3; x < bx + bw - 4; x += 7) {
            if (hash01(b.id, (y * 3) | 0, (x * 5) | 0) < 0.3) ctx.fillRect(x, y, 2.5, 3.5);
          }
        }
      });
      // Эмпайр-стейт
      const ex = cx - 250 + yaw * 0.8;
      ctx.fillStyle = rgb(mixA([36, 34, 62], fogC, 0.42 + h * 0.25));
      ctx.fillRect(ex - 26, hy - 120, 52, 124);
      ctx.fillRect(ex - 19, hy - 160, 38, 42);
      ctx.fillRect(ex - 12, hy - 192, 24, 34);
      ctx.fillRect(ex - 6, hy - 206, 12, 16);
      ctx.fillRect(ex - 1, hy - 244, 2, 40);
      const pul = 0.6 + 0.4 * Math.sin(t * 1.4);
      ctx.fillStyle = 'rgba(255,80,110,' + (0.6 * pul) + ')';
      ctx.fillRect(ex - 12, hy - 192, 24, 5);
      ctx.fillStyle = 'rgba(120,150,255,' + (0.6 * (1 - pul * 0.6)) + ')';
      ctx.fillRect(ex - 6, hy - 206, 12, 4);

      // Таймс-сквер мұнарасы: LED экранмен қапталған
      const tw = 78;
      const th = 250;
      const tx = cx + yaw * 0.5;
      ctx.fillStyle = rgb(mixA([20, 20, 34], fogC, 0.25 + h * 0.2));
      ctx.fillRect(tx - tw, hy - th, tw * 2, th + 6);
      const cellW = 13;
      const cellH = 13;
      for (let y = 0; y < th - 8; y += cellH) {
        for (let x = -tw + 3; x < tw - 6; x += cellW) {
          const n = hash01(((x + tw) / cellW) | 0, (y / cellH) | 0, 3);
          const hue = (n * 360 + t * 38 + y * 0.7) % 360;
          const fl = 0.5 + 0.5 * Math.sin(t * (2 + n * 4) + n * 20);
          ctx.fillStyle = 'hsla(' + (hue | 0) + ',92%,' + (38 + fl * 22) + '%,' + (0.78 - h * 0.18) + ')';
          ctx.fillRect(tx + x, hy - th + 4 + y, cellW - 2, cellH - 2);
        }
      }
      // ең үстіндегі жарқыраған шар
      const bx = tx;
      const by = hy - th - 12;
      ctx.fillStyle = rgb(mixA([60, 60, 80], fogC, 0.3));
      ctx.fillRect(bx - 1, by + 4, 2, 12);
      ctx.globalCompositeOperation = 'lighter';
      const bg = ctx.createRadialGradient(bx, by, 0, bx, by, 26);
      bg.addColorStop(0, 'rgba(255,250,240,0.95)');
      bg.addColorStop(0.3, 'rgba(255,200,120,0.5)');
      bg.addColorStop(1, 'rgba(255,120,80,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(bx - 26, by - 26, 52, 52);
      ctx.globalCompositeOperation = 'source-over';
    }

    bloomNyc(ctx, W, H, cx, hy, t, h) {
      ctx.globalCompositeOperation = 'lighter';
      const hue = (310 + Math.sin(t * 0.3) * 40);
      const g = ctx.createRadialGradient(cx, hy - 40, 0, cx, hy - 40, 480);
      g.addColorStop(0, 'hsla(' + (hue | 0) + ',90%,60%,' + (0.3 - h * 0.1) + ')');
      g.addColorStop(1, 'hsla(' + (hue | 0) + ',90%,50%,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      const g2 = ctx.createLinearGradient(0, H * 0.7, 0, H);
      g2.addColorStop(0, 'rgba(90,140,255,0)');
      g2.addColorStop(1, 'rgba(120,110,255,0.1)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, H * 0.7, W, H * 0.3);
      ctx.globalCompositeOperation = 'source-over';
    }

    sunGlowAlmaty(ctx, W, H, cx, hy, h) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx - 230, hy - 26, 0, cx - 230, hy - 26, 520);
      g.addColorStop(0, 'rgba(255,190,110,' + (0.26 - h * 0.1) + ')');
      g.addColorStop(1, 'rgba(255,150,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  CorridorScene.PRESETS = PRESETS;
  EcoDrone.scenes.corridor = CorridorScene;
})();
