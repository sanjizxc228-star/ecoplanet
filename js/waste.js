/* Қалдықтар: сұрыптау ойыны, калькулятор, журнал (браузерде сақталады) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // ---------- Ойын ----------
  const BINS = {
    paper: { e: '📄', n: 'Қағаз', c: '#4cc9f0' },
    plastic: { e: '🧴', n: 'Пластик', c: '#ffc857' },
    glass: { e: '🍾', n: 'Шыны', c: '#8bd17c' },
    metal: { e: '🥫', n: 'Металл', c: '#93b7c2' },
    organic: { e: '🍂', n: 'Органика', c: '#c08a5a' },
    hazard: { e: '🔋', n: 'Қауіпті', c: '#ff7a59' }
  };
  const ITEMS = [
    ['🍌', 'Банан қабығы', 'organic', 'Органикалық қалдық компостқа жарайды.'],
    ['📰', 'Газет', 'paper', 'Таза қағазды қайта өңдеуге болады.'],
    ['📦', 'Картон қорап', 'paper', 'Картонды жайып, құрғақ күйінде тапсырыңыз.'],
    ['🧴', 'Пластик бөтелке', 'plastic', 'PET бөтелкені шайып, қақпағымен бірге тапсырыңыз.'],
    ['🛍️', 'Пластик пакет', 'plastic', 'Пакет пластикке жатады. Қайта қолданған жақсы.'],
    ['🍾', 'Шыны бөтелке', 'glass', 'Шыны шексіз рет қайта өңделеді.'],
    ['🫙', 'Шыны банка', 'glass', 'Қақпағын бөлек салыңыз (металл).'],
    ['🥫', 'Консерві банкасы', 'metal', 'Металл банканы шайып тапсырыңыз.'],
    ['🥤', 'Алюминий банка', 'metal', 'Алюминийді қайта өңдеу энергияны көп үнемдейді.'],
    ['🔋', 'Батарейка', 'hazard', 'Батарейка қауіпті қалдық: арнайы жинау пунктіне.'],
    ['💡', 'Энергия үнемдегіш шам', 'hazard', 'Сынап бар, жалпы жәшікке тастамаңыз.'],
    ['💊', 'Мерзімі өткен дәрі', 'hazard', 'Дәріні аптекадағы арнайы жәшікке немесе қауіпті қалдық пунктіне.'],
    ['🍎', 'Алма сабағы', 'organic', 'Органика: компост немесе биоқалдық.'],
    ['🥚', 'Жұмыртқа қабығы', 'organic', 'Органика, компостқа өте жақсы.'],
    ['📄', 'Кеңсе қағазы', 'paper', 'Қағаз қайта өңделеді (степлерсіз жақсы).'],
    ['🥛', 'Сүт қорабы', 'paper', 'Көпқабатты қорап: көп пунктте қағазбен қабылданады, жергілікті талапты тексеріңіз.']
  ];

  let queue = [];
  let idx = 0;
  let score = 0;
  let streak = 0;
  let locked = false;
  const best = () => EcoUtil.store.get('eco_waste_best', 0);

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildBins() {
    const box = $('bins');
    box.innerHTML = '';
    Object.keys(BINS).forEach((k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bin';
      b.dataset.bin = k;
      b.style.setProperty('--c', BINS[k].c);
      b.innerHTML = '<span class="e">' + BINS[k].e + '</span>' + BINS[k].n;
      b.addEventListener('click', () => answer(k));
      b.addEventListener('dragover', (e) => { e.preventDefault(); b.classList.add('over'); });
      b.addEventListener('dragleave', () => b.classList.remove('over'));
      b.addEventListener('drop', (e) => { e.preventDefault(); b.classList.remove('over'); answer(k); });
      box.appendChild(b);
    });
  }

  function showItem() {
    const it = queue[idx];
    const el = $('gItem');
    el.textContent = it[0];
    el.setAttribute('aria-label', it[1]);
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    $('gName').textContent = it[1];
    $('gRound').textContent = String(idx + 1);
    $('gScore').textContent = String(score);
    $('gStreak').textContent = String(streak);
    $('gBest').textContent = String(best());
    locked = false;
    document.querySelectorAll('.bin').forEach((b) => b.classList.remove('right', 'wrong'));
  }

  function newGame() {
    queue = shuffle(ITEMS.slice()).slice(0, 10);
    idx = 0;
    score = 0;
    streak = 0;
    $('gFeedback').textContent = '';
    $('gFeedback').className = 'status';
    showItem();
  }

  function answer(bin) {
    if (locked) return;
    locked = true;
    const it = queue[idx];
    const ok = bin === it[2];
    const fb = $('gFeedback');
    if (ok) {
      streak++;
      score += 10 + Math.min(streak - 1, 5) * 2;
      fb.textContent = '✅ Дұрыс! ' + it[3];
      fb.className = 'status ok';
    } else {
      streak = 0;
      fb.textContent = '❌ Дұрыс жауап: ' + BINS[it[2]].n + '. ' + it[3];
      fb.className = 'status err';
    }
    document.querySelector('.bin[data-bin="' + bin + '"]').classList.add(ok ? 'right' : 'wrong');
    if (!ok) document.querySelector('.bin[data-bin="' + it[2] + '"]').classList.add('right');
    $('gScore').textContent = String(score);
    $('gStreak').textContent = String(streak);

    setTimeout(() => {
      idx++;
      if (idx >= queue.length) {
        if (score > best()) EcoUtil.store.set('eco_waste_best', score);
        $('gBest').textContent = String(best());
        fb.textContent = '🏁 Ойын аяқталды! Ұпайыңыз: ' + score + '. Қайта бастау үшін батырманы басыңыз.';
        fb.className = 'status ok';
        locked = true;
      } else {
        showItem();
      }
    }, ok ? 1300 : 2400);
  }

  $('gItem').addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'item'); });
  $('gRestart').addEventListener('click', newGame);

  // ---------- Калькулятор ----------
  // шамамен коэффициенттер: 1 кг қайта өңделгенде үнемделетін CO2 (кг), оқу мақсатында
  const FACTOR = { paper: 0.9, plastic: 1.5, glass: 0.3, metal: 4, organic: 0.3 };
  const NAMES = { paper: 'Қағаз', plastic: 'Пластик', glass: 'Шыны', metal: 'Металл', organic: 'Органика' };
  const inputs = Array.from(document.querySelectorAll('#calcForm input[data-type]'));

  function weekly() {
    const o = {};
    inputs.forEach((i) => { o[i.dataset.type] = Math.max(0, parseFloat(i.value) || 0); });
    return o;
  }

  function calc() {
    const w = weekly();
    const share = parseInt($('share').value, 10) / 100;
    $('shareOut').textContent = String(Math.round(share * 100));
    let year = 0;
    let co2 = 0;
    Object.keys(w).forEach((k) => { year += w[k] * 52; co2 += w[k] * 52 * share * FACTOR[k]; });
    $('rYear').textContent = Math.round(year) + ' кг';
    $('rCo2').textContent = Math.round(co2) + ' кг';
    $('rKm').textContent = Math.round(co2 / 0.17) + ' км';
  }
  inputs.forEach((i) => i.addEventListener('input', calc));
  $('share').addEventListener('input', calc);

  // ---------- Журнал ----------
  const LOCAL_KEY = 'eco_waste_local';

  function renderTotals(t) {
    const box = $('totals');
    box.innerHTML = '';
    const max = Math.max(1, ...Object.values(t));
    Object.keys(NAMES).forEach((k) => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = '<span>' + NAMES[k] + '</span><div class="bar-track"><div class="bar-fill"></div></div><span>' + (t[k] || 0).toFixed(1) + ' кг</span>';
      box.appendChild(row);
      const fill = row.querySelector('.bar-fill');
      requestAnimationFrame(() => { fill.style.width = ((t[k] || 0) / max) * 100 + '%'; });
    });
  }

  $('btnSaveLog').addEventListener('click', () => {
    const w = weekly();
    const t = EcoUtil.store.get(LOCAL_KEY, {});
    Object.keys(w).forEach((k) => { t[k] = (t[k] || 0) + w[k]; });
    EcoUtil.store.set(LOCAL_KEY, t);
    $('logStatus').textContent = 'Журналға сақталды.';
    $('logStatus').className = 'status ok';
    renderTotals(t);
  });

  buildBins();
  newGame();
  calc();
  renderTotals(EcoUtil.store.get(LOCAL_KEY, {}));
})();
