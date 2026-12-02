/* Дрон-бейне қозғалтқышы: canvas-та сахна салады, ойнату/тоқтату, көрінбей қалғанда үнемдеу */
(function () {
  'use strict';

  const LOGICAL_H = 540; // сахна әрқашан 540 «пиксель» биіктікте есептеледі, экранға масштабталады

  class Runner {
    constructor(canvas, scene, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.scene = scene;
      this.onFrame = opts.onFrame || null;
      this.t = 0;
      this.last = 0;
      this.raf = 0;
      this.playing = false;
      this.visible = true;
      this.userPaused = false;
      this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.resize = this.resize.bind(this);
      this.resize();
      window.addEventListener('resize', this.resize);

      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          this.visible = entries[0].isIntersecting;
          this.sync();
        }, { threshold: 0.05 }).observe(canvas);
      }
      document.addEventListener('visibilitychange', () => this.sync());

      if (this.reduce) {
        this.userPaused = true;
        this.drawFrame(0);
      }
      this.sync();
    }

    resize() {
      const r = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cssW = Math.max(1, r.width);
      const cssH = Math.max(1, r.height);
      this.scale = cssH / LOGICAL_H;
      this.W = cssW / this.scale;
      this.H = LOGICAL_H;
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.px = dpr * this.scale;
      if (this.scene.resize) this.scene.resize(this.W, this.H);
      if (!this.playing) this.drawFrame(0);
    }

    drawFrame(dt) {
      const ctx = this.ctx;
      ctx.setTransform(this.px, 0, 0, this.px, 0, 0);
      this.scene.draw(ctx, this.W, this.H, this.t, dt);
      if (this.onFrame) this.onFrame(this.t);
    }

    sync() {
      const should = !this.userPaused && this.visible && !document.hidden;
      if (should && !this.playing) {
        this.playing = true;
        this.last = performance.now();
        this.raf = requestAnimationFrame((n) => this.loop(n));
      } else if (!should && this.playing) {
        this.playing = false;
        cancelAnimationFrame(this.raf);
      }
    }

    loop(now) {
      if (!this.playing) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      this.drawFrame(dt);
      this.raf = requestAnimationFrame((n) => this.loop(n));
    }

    play() { this.userPaused = false; this.sync(); }
    pause() { this.userPaused = true; this.sync(); }
    toggle() { if (this.userPaused) this.play(); else this.pause(); return !this.userPaused; }
  }

  // ---------- Ортақ көмекшілер ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(str) {
    let h = 2166136261;
    const s = String(str || '').toLowerCase();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  function mix(c1, c2, t) {
    return 'rgb(' + Math.round(lerp(c1[0], c2[0], t)) + ',' + Math.round(lerp(c1[1], c2[1], t)) + ',' + Math.round(lerp(c1[2], c2[2], t)) + ')';
  }

  function fmtTime(t) {
    const s = Math.floor(t);
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  window.EcoDrone = { Runner, rng, hash, lerp, clamp, smooth, mix, fmtTime, scenes: {} };
})();
