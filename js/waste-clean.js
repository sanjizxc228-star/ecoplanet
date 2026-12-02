/* Қалдықтар беті, «Шешім»: жағажайды тазалау бейнесі (симуляция) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const canvas = $('cleanCanvas');
  if (!canvas || !window.EcoDrone) return;

  const SHOT = {
    name: 'Жағажайды тазалау', place: 'Тазалау акциясы', lat: null, lng: null, seed: 41,
    kind: 'town', heading: -8, zoom: 1.15, speed: 34, boats: 1, vignette: 0.45, glint: true, density: 0.9, oil: 0.35,
    deep: [30, 76, 70], mid: [52, 98, 84], shallow: [100, 124, 88], wet: [86, 74, 56], sand: [172, 150, 110], dry: [200, 180, 138],
    land: [90, 96, 62], foam: [200, 194, 172], tint: [90, 80, 60, 0.16],
    roofs: ['#b5654a', '#8e9aa3', '#c9b27a', '#5d7a86', '#d8d2c4'],
    // тазартылған аймақтың палитрасы
    cl: {
      deep: [14, 100, 140], mid: [28, 140, 166], shallow: [120, 210, 206], wet: [150, 130, 100], sand: [228, 208, 162], dry: [242, 226, 180],
      land: [74, 130, 66], tint: [255, 235, 190]
    }
  };

  const scene = new EcoDrone.scenes.beach([SHOT], { cleanup: true });
  const runner = new EcoDrone.Runner(canvas, scene, {
    onFrame(t) {
      $('cleanTime').textContent = EcoDrone.fmtTime(scene.started ? scene.cleanT : 0);
      $('cleanAlt').textContent = String(Math.round(110 + Math.sin(t * 0.35) * 5));
      if (scene.started) {
        $('cleanKg').textContent = String(Math.round(scene.collected));
        if (scene.cleanT > 13) $('cleanSub').textContent = 'Жағажай таза ✓ · еріктілер жұмысын жалғастыруда';
        else if (scene.cleanT > 1) $('cleanSub').textContent = 'Тазалау жүріп жатыр…';
      }
    }
  });
  runner.pause(); // бастау түймесін басқанша тұрады

  function start() {
    scene.begin();
    runner.play();
    $('cleanStart').hidden = true;
    $('cleanCount').hidden = false;
    $('cleanPlay').disabled = false;
    $('cleanRestart').disabled = false;
    $('cleanPlay').textContent = '❚❚';
    $('cleanSub').textContent = 'Ластанған жағалау · тазалау басталды';
    $('cleanCine').classList.remove('paused');
  }

  $('cleanStart').addEventListener('click', start);
  $('cleanRestart').addEventListener('click', start);
  $('cleanPlay').addEventListener('click', () => {
    const playing = runner.toggle();
    $('cleanCine').classList.toggle('paused', !playing);
    $('cleanPlay').textContent = playing ? '❚❚' : '▶';
    $('cleanPlay').setAttribute('aria-label', playing ? 'Бейнені тоқтату' : 'Бейнені ойнату');
  });
})();
