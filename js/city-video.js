/* Қала бейнесінің слоты: videos/index.json ішінде қалаға клип көрсетілсе (AI-бейне, mp4/webm),
   ол canvas симуляциясының үстінен ойнайды. Клип жоқ не жүктелмесе — симуляция көрінеді. */
(function () {
  'use strict';

  const video = document.createElement('video');
  video.className = 'cine-video';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('aria-hidden', 'true');

  let stage = null;
  let index = null;     // { slug: { src, poster?, prompt? } | "file.mp4" }
  let loading = null;
  let wanted = '';      // қазір сұралған слот
  let shown = '';       // қазір көрсетіліп тұрған слот
  let paused = false;
  let onChange = null;

  function loadIndex() {
    if (!loading) {
      loading = fetch('videos/index.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}))
        .then((j) => { index = j && typeof j === 'object' ? j : {}; return index; });
    }
    return loading;
  }

  function hide() {
    shown = '';
    video.classList.remove('on');
    if (stage) stage.classList.remove('has-video');
    video.pause();
    if (onChange) onChange(null);
  }

  video.addEventListener('playing', () => {
    if (!wanted || shown === wanted) return;
    shown = wanted;
    video.classList.add('on');
    if (stage) stage.classList.add('has-video');
    if (onChange) onChange(shown);
  });
  video.addEventListener('error', () => {
    // файл жоқ немесе бұзылған: тыныш түрде симуляцияға қайту
    if (video.getAttribute('src')) hide();
  });

  async function setSlug(slug) {
    wanted = slug || '';
    const idx = await loadIndex();
    if (slug !== wanted) return; // сұрау ескірді
    const entry = slug && idx[slug];
    if (!entry) { video.removeAttribute('src'); video.load(); hide(); return; }
    if (shown === slug) return;
    const src = typeof entry === 'string' ? 'videos/' + entry : entry.src;
    if (entry.poster) video.poster = entry.poster; else video.removeAttribute('poster');
    video.src = src;
    if (!paused) video.play().catch(() => {});
  }

  window.EcoVideo = {
    init(stageEl, canvasEl, cb) {
      stage = stageEl;
      onChange = cb || null;
      canvasEl.insertAdjacentElement('afterend', video);
      loadIndex();
    },
    setPlace(place) { return setSlug(EcoDrone.videoSlug(place)); },
    setPaused(p) {
      paused = !!p;
      if (!shown && !video.getAttribute('src')) return;
      if (paused) video.pause(); else video.play().catch(() => {});
    },
    get active() { return shown; }
  };
})();
