# 🌍 EcoPlanet — экология және қоршаған ортаны қорғау

Оқу жобасы: **экологиялық мониторинг, қалдықтарды басқару, климаттық өзгерістер**.

## Беттер
| Бет | Не істейді |
|---|---|
| `index.html` | Жаңа дизайн: анимациялы hero + мини-3D глобус, Қазақстан қалаларындағы ауа сапасы (тірі деректер) |
| `globe.html` | Интерактивті 3D Жер шары: нүктені басу → ұшып бару, ауа райы, **жергілікті уақыт**, AQI, 1980–2024 **климат графигі**, жаңбыр/найзағай/қар **эффектілері**, **Rain Lab** (жаңбыр демосы: қарқынды күшейту, найзағай, дыбыс), қала іздеу |
| `monitoring.html` | Кез келген қаланың ауа сапасы, ДДҰ нормасымен салыстыру, экологиялық хабарлама формасы (localStorage). Қала/ел атын жазғанда **дрон бейнесі** (симуляция) жаңарады, смог AQI-ға тәуелді |
| `waste.html` | Қалдықты сұрыптау ойыны, CO₂ калькуляторы, жеке журнал (localStorage), ластанған жағажайлар үстінен **дрон бейнесі** (5 кадр, симуляция) |
| ИИ көмекші **EcoBot** | Барлық беттерде (🤖), сайт тақырыбы бойынша қазақша/орысша жауап береді |

## Технологиялар
HTML5 · CSS3 · JavaScript · Docker (nginx) · Git/GitHub · GitHub Actions (CI/CD) · GitHub Pages

Сыртқы API (кілтсіз): Open-Meteo, BigDataCloud. Глобус: [globe.gl](https://globe.gl).

## Іске қосу
```bash
python3 -m http.server 8000          # немесе
docker compose up --build            # http://localhost:8080
```

## Сапаны тексеру (CI)
```bash
npm install
npm run lint        # HTML (html-validate) + CSS (stylelint)
```
`.github/workflows/ci.yml` әр push/PR кезінде HTML, CSS, JS синтаксисін және Docker build-ты тексереді.
`pages.yml` — `main` тармағын GitHub Pages-ке жариялайды (`Settings → Pages → Source: GitHub Actions`).

## Құрылым
```
├── index.html, globe.html, monitoring.html, waste.html
├── css/style.css
├── js/ drone.js scene-city.js scene-beach.js waste-video.js hero.js common.js home.js globe.js weather-fx.js climate-chart.js monitoring.js waste.js assistant.js
├── Dockerfile, docker-compose.yml
├── .github/workflows/ ci.yml pages.yml
└── GIT_GUIDE.md
```

## Команда
| Мүше | Жауапкершілік |
|---|---|
| Мүше 1 | Жер шары, ауа райы эффектілері, климат графигі |
| Мүше 2 | Мониторинг беті, ИИ көмекші |
| Мүше 3 | Қалдықтар беті, Docker, GitHub Actions, README |


## Жаңарту (4-бет)
- 5 кадр енді бір-бірінен өзгеше: бағыт, биіктік, құрлық түрі (қала, тығыз құрылыс, порт, мұнай жағалауы, үйінді), ауа райы мен жарық.
- «Шешім» бөлімі (`#solution`) және тазалау бейнесі: `js/waste-clean.js`.

## Жаңарту (v4): әлеуметтік интерфейс
- **Stories** (басты бет): Instagram-стиліндегі дөңгелек story қатары мен көрсеткіш (`js/stories.js`, `js/social.js`).
- **Reels** (басты бет): TikTok-стиліндегі тік лента, ❤ қос шерту, сақтау, бөлісу (`js/reels.js`).
- **Қала суреттері** (Жер беті): қала таңдалғанда сол жақта карусель + Story. Алдымен `img/cities/` папкасы, болмаса Wikipedia/Wikimedia Commons (автор мен лицензия көрсетіледі). Өз суретіңізді қосу: `img/cities/README.md`.
- Мобильде төменгі қойынды панелі (Instagram сияқты).
- Іздеу: Open-Meteo, қате болса OpenStreetMap Nominatim; хабарлама көрсетіледі.

## Жаңарту (v6): қалаға тән дрон бейнесі
- `monitoring.html`: қала атын жазғанда сахна қалаға қарай ауысады. **Алматы** — Сайын көшесі үстімен дрон ұшуы (тығыз трафик, Іле Алатауы, Көктөбе мұнарасы), **Нью-Йорк** — Таймс-сквер (LED экрандар, такси, жаяу жүргіншілер, бу мұржасы). Қалғандары — бұрынғы жалпы силуэт. Смог/түман қалыңдығы әр сахнада нақты AQI-ға тәуелді.
- Файлдар: `js/scene-corridor.js` (псевдо-3D сахна және пресеттер), `js/scene-router.js` (қала → сахна таңдау), `js/city-video.js` (дайын клип слоты).
- **Нағыз AI-бейне** қосу: `videos/README.md`. Клип болса, ол симуляцияның үстінен ойнайды, болмаса симуляция көрінеді.
- Жаңа қала сахнасын қосу: `scene-corridor.js` ішіндегі `PRESETS` және `scene-router.js` ішіндегі `PLACES`.
