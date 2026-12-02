/* Қала суреттері: алдымен жергілікті img/cities/<slug>/ папкасы, болмаса Wikipedia/Wikimedia Commons (авторы мен лицензиясымен) */
(function () {
  'use strict';
  const cache = new Map();
  let manifest = null;

  const stripTags = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  const getJSON = (u) => EcoUtil.getJSON(u);
  const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  async function localPhotos(slug) {
    if (!slug) return [];
    if (manifest === null) {
      try { manifest = await getJSON('img/cities/index.json'); } catch (e) { manifest = {}; }
    }
    return (manifest[slug] || []).map((f) => ({ src: 'img/cities/' + slug + '/' + f, thumb: 'img/cities/' + slug + '/' + f, credit: 'Жергілікті сурет' }));
  }

  function parseInfo(json, order) {
    const pages = json && json.query && json.query.pages ? Object.values(json.query.pages) : [];
    const out = [];
    pages.forEach((p) => {
      const ii = p.imageinfo && p.imageinfo[0];
      if (!ii || !ii.thumburl) return;
      if (!/\.jpe?g$/i.test(ii.url || '')) return;
      if (ii.width < 700 || ii.height < 420) return;
      const md = ii.extmetadata || {};
      const artist = stripTags(md.Artist && md.Artist.value);
      const lic = stripTags(md.LicenseShortName && md.LicenseShortName.value);
      out.push({
        src: ii.thumburl,
        thumb: ii.thumburl,
        credit: ['Wikimedia Commons', artist && artist.length < 60 ? artist : '', lic].filter(Boolean).join(' · '),
        order: order ? order.indexOf(p.title) : p.index || 0
      });
    });
    return out.sort((a, b) => a.order - b.order);
  }

  // Координата бойынша жақын мақала: аттас басқа жерді шатастырмау үшін
  async function titleByGeo(host, name, lat, lng) {
    if (lat == null || !name) return '';
    const api = 'https://' + host + '.wikipedia.org/w/api.php';
    const j = await getJSON(api + '?action=query&format=json&origin=*&list=geosearch&gslimit=30&gsradius=10000&gscoord=' + lat + '%7C' + lng);
    const low = name.toLowerCase();
    const hit = ((j.query && j.query.geosearch) || []).find((x) => x.title.toLowerCase().includes(low));
    return hit ? hit.title : '';
  }

  async function wikiPhotos(host, query, lat, lng) {
    const api = 'https://' + host + '.wikipedia.org/w/api.php';
    let title = '';
    try { title = await titleByGeo(host, query, lat, lng); } catch (e) { title = ''; }
    if (!title) {
      const os = await getJSON(api + '?action=opensearch&format=json&origin=*&limit=1&namespace=0&search=' + encodeURIComponent(query));
      title = os && os[1] && os[1][0];
    }
    if (!title) return [];
    const im = await getJSON(api + '?action=query&format=json&origin=*&prop=images&imlimit=80&titles=' + encodeURIComponent(title));
    const page = Object.values(im.query.pages)[0];
    const bad = /(flag|map|locator|logo|coat|seal|symbol|icon|signature|diagram|chart|graph|plan|scheme|карта|флаг|герб)/i;
    const files = (page.images || []).map((x) => 'File:' + x.title.replace(/^[^:]+:/, '')).filter((t) => /\.jpe?g$/i.test(t) && !bad.test(t)).slice(0, 30);
    if (!files.length) return [];
    const info = await getJSON('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=900&titles=' + encodeURIComponent(files.join('|')));
    return parseInfo(info, files);
  }

  async function geoPhotos(lat, lng, radius) {
    const j = await getJSON('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=' + lat + '%7C' + lng +
      '&ggsradius=' + (radius || 6000) + '&ggsnamespace=6&ggslimit=40&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=900');
    return parseInfo(j, null);
  }

  // opts: { lat, lng, name, en, slug }
  async function load(opts) {
    const key = (opts.slug || opts.en || opts.name || '') + '|' + Math.round(opts.lat) + '|' + Math.round(opts.lng);
    if (cache.has(key)) return cache.get(key);
    const job = (async () => {
      const slug = opts.slug || slugify(opts.en);
      let list = await localPhotos(slug);
      if (list.length) return list;
      // сурет іздеуге тек оқылатын (латын/кирилл) атау қолданамыз
      const pickName = [opts.en, String(opts.name || '').split(',')[0].trim()].find((x) => x && EcoUtil.isReadable(x)) || '';
      const q = String(pickName).split(',')[0].trim();
      if (q) {
        const host = /[а-яәғқңөұүһі]/i.test(q) ? 'ru' : 'en';
        try { list = await wikiPhotos(host, q, opts.lat, opts.lng); } catch (e) { list = []; }
      }
      if (list.length < 4 && opts.lat != null) {
        for (const radius of [6000, 20000]) {
          try {
            const extra = await geoPhotos(opts.lat, opts.lng, radius);
            const seen = new Set(list.map((x) => x.src));
            extra.forEach((x) => { if (!seen.has(x.src)) list.push(x); });
          } catch (e) { /* желі жоқ */ }
          if (list.length >= 4) break;
        }
      }
      return list.slice(0, 10);
    })();
    cache.set(key, job);
    job.then((l) => { if (!l.length) cache.delete(key); }).catch(() => cache.delete(key));
    return job;
  }

  window.EcoGallery = { load, slugify };
})();
