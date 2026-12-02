/* Қалдықтар беті: ластанған жағажайлар үстінен дрон бейнесі (5 кадр) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const canvas = $('beachCanvas');
  if (!canvas || !window.EcoDrone) return;

  // Әр кадр өзгеше: бағыт (heading), айна (flip), биіктік (zoom), құрлық түрі (kind), ауа райы мен жарық
  const SHOTS = [
    {
      name: 'Манила, Филиппиндер', place: 'Манила шығанағы', lat: 14.5547, lng: 120.9772, seed: 3,
      text: 'Жаңбырлы күн: ағын сулар қоқысты теңізге әкеледі, жағалауда қоңыр із пайда болады. Балықшылардың қайықтары лас су арқылы өтеді.',
      kind: 'town', heading: -16, zoom: 1.12, speed: 36, boats: 3, plumes: 0.85, rain: true, people: 5, vignette: 0.55,
      deep: [26, 70, 60], mid: [48, 96, 78], shallow: [96, 122, 84], wet: [88, 76, 58], sand: [176, 154, 114], dry: [204, 184, 142],
      land: [64, 88, 58], foam: [200, 194, 172], tint: [60, 80, 90, 0.26], density: 0.9, oil: 0.1,
      roofs: ['#b5654a', '#8e9aa3', '#c9b27a', '#5d7a86', '#a24c3d', '#d8d2c4']
    },
    {
      name: 'Мумбай, Үндістан', place: 'Джуху жағажайы', lat: 19.099, lng: 72.8265, seed: 11,
      text: 'Тығыз қала мен жағажай қатар: адамдар көп жерде қоқыс сызығы құм бойымен созылады. Шатырлар мен жағалау бір-біріне өте жақын.',
      kind: 'slum', flip: true, heading: 14, zoom: 1.3, speed: 30, people: 28, umbrellas: 4, boats: 1, curve: 1.6, vignette: 0.5,
      deep: [34, 78, 92], mid: [60, 104, 108], shallow: [108, 128, 112], wet: [82, 72, 60], sand: [190, 168, 128], dry: [214, 194, 154],
      land: [110, 104, 82], foam: [206, 200, 182], tint: [170, 130, 80, 0.2], density: 0.8, oil: 0.08,
      roofs: ['#3a6fb5', '#d9822b', '#8a9aa6', '#b5452f', '#5da08a', '#c9b27a']
    },
    {
      name: 'Лагос, Нигерия', place: 'Атлант жағалауы', lat: 6.4237, lng: 3.4115, seed: 19,
      text: 'Күн ашық, порт пен өнеркәсіп жақын. Су бетінде мұнай дағы мен қалқып жүрген пластик, ал қашықта жүк кемесі өтіп барады.',
      kind: 'industrial', heading: 0, zoom: 1.0, speed: 52, ships: 0.75, pier: 0.7, glint: true, people: 4, curve: 0.3, jag: 2, sandBase: 100, vignette: 0.4,
      deep: [10, 62, 84], mid: [24, 100, 118], shallow: [68, 146, 142], wet: [96, 82, 62], sand: [214, 190, 140], dry: [232, 212, 164],
      land: [96, 108, 84], foam: [226, 224, 210], tint: [0, 0, 0, 0], density: 0.5, oil: 0.95,
      roofs: ['#8a9aa6', '#c9ced3', '#6a7c8c', '#a8b4bc', '#b5754a']
    },
    {
      name: 'Ақтау, Қазақстан', place: 'Каспий жағалауы', lat: 43.6532, lng: 51.198, seed: 27,
      text: 'Алтын сағат, шөлді жағалау. Каспий — жабық су айдыны: мұнай өндіру нысандары мен жағалаудағы қоқыс оның экожүйесіне қауіп төндіреді.',
      kind: 'desert', heading: 26, zoom: 1.18, speed: 44, platform: 0.8, glint: true, boats: 1, people: 2, jag: 9, vignette: 0.45,
      deep: [18, 96, 126], mid: [32, 132, 152], shallow: [96, 176, 172], wet: [150, 134, 108], sand: [214, 196, 150], dry: [226, 210, 168],
      land: [170, 148, 108], foam: [236, 238, 232], tint: [255, 170, 90, 0.18], density: 0.4, oil: 0.55,
      roofs: ['#d9c9a8', '#b8a88a', '#a07a58', '#e4dccb']
    },
    {
      name: 'Жағалаудағы қоқыс үйіндісі', place: 'Жинақталған көрініс · кеш', lat: null, lng: null, seed: 33,
      text: 'Кешкі қараңғы, үйінділер түтіндеп тұр. Заңсыз үйінді желмен және жаңбырмен суға таралады: жердің ластануы судың ластануына айналады.',
      kind: 'dump', heading: -32, zoom: 1.4, speed: 58, vignette: 0.7,
      deep: [30, 70, 80], mid: [52, 90, 92], shallow: [108, 112, 92], wet: [74, 62, 50], sand: [150, 130, 104], dry: [126, 108, 88],
      land: [78, 66, 52], foam: [190, 180, 160], tint: [30, 20, 60, 0.42], density: 1, oil: 0.2, roofs: []
    }
  ];

  const scene = new EcoDrone.scenes.beach(SHOTS);
  const cine = $('beachCine');
  const box = $('chapters');
  const btns = [];

  SHOTS.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chapter';
    b.textContent = (i + 1) + '. ' + s.name.split(',')[0];
    b.addEventListener('click', () => scene.goto(i));
    box.appendChild(b);
    btns.push(b);
  });

  const fmtCoord = (s) => (s.lat == null ? 'Бірнеше жағалаудың жинақталған суреті' : Math.abs(s.lat).toFixed(2) + '° ' + (s.lat >= 0 ? 'N' : 'S') + ' · ' + Math.abs(s.lng).toFixed(2) + '° ' + (s.lng >= 0 ? 'E' : 'W'));

  scene.onShot = (i, s) => {
    $('cineName').textContent = s.name;
    $('cineSub').textContent = s.place + ' · ' + fmtCoord(s);
    $('cineBlurb').textContent = s.text;
    btns.forEach((b, k) => { b.classList.toggle('on', k === i); b.style.setProperty('--p', '0%'); });
  };
  scene.onShot(0, SHOTS[0]);

  const runner = new EcoDrone.Runner(canvas, scene, {
    onFrame(t) {
      $('cineTime').textContent = EcoDrone.fmtTime(t);
      $('hudAlt').textContent = String(Math.round(120 + Math.sin(t * 0.35) * 6));
      const p = Math.min(100, (scene.shotT / scene.shotLen) * 100);
      btns[scene.index].style.setProperty('--p', p + '%');
    }
  });

  $('cinePlay').addEventListener('click', () => {
    const playing = runner.toggle();
    cine.classList.toggle('paused', !playing);
    $('cinePlay').textContent = playing ? '❚❚' : '▶';
    $('cinePlay').setAttribute('aria-label', playing ? 'Бейнені тоқтату' : 'Бейнені ойнату');
  });
})();
