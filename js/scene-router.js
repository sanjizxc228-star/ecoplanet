/* Қала атына/координатасына қарай сахнаны таңдайды:
   Алматы → Сайын көшесі, Нью-Йорк → Таймс-сквер, қалғаны → жалпы қала силуэті. */
(function () {
  'use strict';

  // key — сахна пресеті (scene-corridor.js), video — videos/ папкасындағы слот атауы
  const PLACES = [
    { key: 'almaty', video: 'almaty', lat: 43.238, lng: 76.945, r: 0.45, re: /алматы|алма[\s-]?ата|almaty|alma[\s-]?ata/i },
    { key: 'nyc', video: 'new-york', lat: 40.7128, lng: -74.006, r: 0.5, re: /new[\s-]?york|нью[\s-]?йорк|ню[\s-]?йорк/i }
  ];

  function matchPlace(p) {
    if (!p) return null;
    const names = [p.name, p.en].filter(Boolean).join(' ');
    for (let i = 0; i < PLACES.length; i++) {
      const c = PLACES[i];
      if (typeof p.lat === 'number' && typeof p.lng === 'number') {
        if (Math.abs(p.lat - c.lat) < c.r && Math.abs(p.lng - c.lng) < c.r) return c;
      } else if (c.re.test(names)) return c;
    }
    return null;
  }

  // videos/ ішіндегі слот атауы: белгілі қала болса — оның слоты, әйтпесе ағылшынша атауы (paris, tokyo…)
  function videoSlug(p) {
    const m = matchPlace(p);
    if (m) return m.video;
    const en = String((p && (p.en || p.name)) || '').toLowerCase().trim();
    return en.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  class Router {
    constructor() {
      this.generic = new EcoDrone.scenes.city();
      this.corr = {};
      this.cur = this.generic;
      this.curKey = 'generic';
      this.placeId = '';
      this.trans = 1;
    }

    get shot() { return this.cur.shot || ''; }

    hud(t) {
      if (this.cur.hud) return this.cur.hud(t);
      return { alt: Math.round(120 + Math.sin(t * 0.4) * 7), spd: 12 };
    }

    setPlace(o) {
      if (o.name != null || o.lat != null) {
        const m = matchPlace(o);
        const key = m ? m.key : 'generic';
        const id = [o.name, o.lat, o.lng].join('|');
        if (key !== this.curKey) {
          this.curKey = key;
          this.cur = key === 'generic' ? this.generic : (this.corr[key] || (this.corr[key] = new EcoDrone.scenes.corridor(key)));
          this.trans = key === 'generic' ? 1 : 0; // жалпы сахна өз сканерін өзі көрсетеді
        }
        if (id !== this.placeId) {
          this.placeId = id;
          this.cur.setPlace(Object.assign({}, o, { aqi: null }));
          return;
        }
      }
      this.cur.setPlace(o);
    }

    draw(ctx, W, H, t, dt) {
      this.cur.draw(ctx, W, H, t, dt);
      if (this.trans < 1) {
        this.trans = Math.min(1, this.trans + dt / 0.9);
        const x = this.trans * (W + 200) - 100;
        const g = ctx.createLinearGradient(x - 90, 0, x + 10, 0);
        g.addColorStop(0, 'rgba(76,201,240,0)');
        g.addColorStop(1, 'rgba(76,201,240,0.35)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 90, 0, 100, H);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillRect(x + 9, 0, 2, H);
      }
    }
  }

  EcoDrone.matchPlace = matchPlace;
  EcoDrone.videoSlug = videoSlug;
  EcoDrone.scenes.router = Router;
})();
