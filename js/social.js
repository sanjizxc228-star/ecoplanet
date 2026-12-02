/* Басты бет: Instagram-стиліндегі Stories қатары */
(function () {
  'use strict';
  const row = document.getElementById('storyRow');
  if (!row || !window.EcoStories) return;

  const card = (emoji, title, text, bg, extra) => Object.assign({ type: 'card', emoji, title, text, bg }, extra || {});

  async function almatyAir() {
    const slides = [];
    try {
      const j = await EcoUtil.getJSON('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=43.238&longitude=76.945&current=european_aqi,pm2_5&timezone=auto');
      const a = j.current.european_aqi;
      const info = EcoUtil.aqiInfo(a);
      slides.push(card('🏙️', 'Алматы: қазір ' + info.label.toLowerCase(), 'PM2.5: ' + Math.round(j.current.pm2_5) + ' мкг/м³. ДДҰ тәуліктік нормасы — 15 мкг/м³.', 'linear-gradient(160deg,#274a63,#0d1f2a)', { stat: 'AQI ' + Math.round(a) }));
    } catch (e) {
      slides.push(card('🏙️', 'Алматы ауасы', 'Тікелей деректер қазір қолжетімсіз. Мониторинг бетінде кейін тексеріңіз.', 'linear-gradient(160deg,#274a63,#0d1f2a)'));
    }
    slides.push(card('🚗', 'Смог неден шығады?', 'Қыста үй жылыту, көлік шығарындылары және ауа қозғалысының әлсіздігі ауаны нашарлатады.', 'linear-gradient(160deg,#5b4a36,#1c1a20)'));
    slides.push(card('📍', 'Өз қалаңды тексер', 'Кез келген қала не елдің ауа сапасын көріңіз.', 'linear-gradient(160deg,#0f4a52,#06202b)', { href: 'monitoring.html', cta: 'Мониторингке өту' }));
    return slides;
  }

  const cityStory = (title, emoji, en, lat, lng) => ({
    title, emoji,
    load: async () => {
      const list = await EcoGallery.load({ lat, lng, name: title, en });
      return list.map((p) => ({ type: 'image', src: p.src, caption: title, credit: p.credit }));
    }
  });

  EcoStories.mount(row, [
    { title: 'Алматы ауасы', emoji: '🏙️', load: almatyAir },
    { title: 'Арал', emoji: '🌊', slides: [
      card('🌊', 'Арал теңізі', 'Бір кездегі әлемдегі ең үлкен көлдердің бірі қысқарып кетті: өзендердің суы суғаруға кетті.', 'linear-gradient(160deg,#274a63,#c9a86a)'),
      card('🌱', 'Үміт бар', 'Кіші Аралды бөгет арқылы ішінара қалпына келтірді: су деңгейі көтеріліп, балық қайта пайда болды.', 'linear-gradient(160deg,#1d5a36,#0d3a3d)')
    ] },
    { title: 'Пластик', emoji: '🧴', slides: [
      card('🧴', 'Пластик бөтелке', 'Табиғатта ыдырауы ~450 жылға созылуы мүмкін (шамамен баға).', 'linear-gradient(160deg,#1f5b7a,#06202b)', { stat: '~450 жыл' }),
      card('🌊', 'Мұхитқа не барады?', 'Жыл сайын миллиондаған тонна пластик су айдындарына түседі.', 'linear-gradient(160deg,#0f4a52,#06202b)'),
      card('🎬', 'Дрон бейнесін көр', 'Ластанған жағажайлар үстінен ұшамыз.', 'linear-gradient(160deg,#4a3a1f,#06202b)', { href: 'waste.html', cta: 'Қалдықтар беті' })
    ] },
    { title: 'Сұрыптау', emoji: '♻️', slides: [
      card('🍌', 'Органика', 'Тамақ қалдығын компостқа бер: полигонда ол метан бөледі.', 'linear-gradient(160deg,#4a3a1f,#1c1a20)'),
      card('🧃', 'Қайта өңделетін', 'Пластик, шыны, металл, қағаз — бөлек жәшікке.', 'linear-gradient(160deg,#1d5a36,#0d3a3d)'),
      card('🎮', 'Ойнап үйрен', 'Сұрыптау ойынын тексер.', 'linear-gradient(160deg,#0f4a52,#06202b)', { href: 'waste.html#gameTitle', cta: 'Ойынға өту' })
    ] },
    { title: 'Климат', emoji: '🌡️', slides: [
      card('🌡️', 'Жылыну', 'Өнеркәсіпке дейінгі дәуірмен салыстырғанда шамамен +1,2 °C.', 'linear-gradient(160deg,#6a2f2a,#1c1a20)', { stat: '+1,2 °C' }),
      card('☁️', 'CO₂', 'Атмосферада 420+ ppm: индустрияға дейін ~280 ppm болған.', 'linear-gradient(160deg,#274a63,#06202b)', { stat: '420+ ppm' }),
      card('🌍', 'Өз қалаңның климатын көр', 'Жерді айналдырып, 1980–2024 графигін ашыңыз.', 'linear-gradient(160deg,#0f4a52,#06202b)', { href: 'globe.html', cta: 'Жерге өту' })
    ] },
    cityStory('Нью-Йорк', '🗽', 'New York City', 40.7128, -74.006),
    cityStory('Токио', '🗼', 'Tokyo', 35.6762, 139.6503),
    cityStory('Лондон', '🎡', 'London', 51.5072, -0.1276),
    cityStory('Сидней', '🦘', 'Sydney', -33.8688, 151.2093)
  ]);
})();
