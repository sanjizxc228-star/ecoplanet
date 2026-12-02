# Қала бейнелері (AI-клиптер)

Сайт қала атын жазғанда алдымен осы папкадан клип іздейді. Клип болса — ол canvas-симуляцияның үстінен
ойнайды (дыбыссыз, цикл). Клип жоқ не жүктелмесе — симуляция көрсетіледі, сондықтан бос қалдыруға болады.

## Қалай қосу
1. Бейнені осы папкаға салыңыз, мысалы `videos/almaty.mp4` (16:9, 5–10 сек, 1080p, H.264 немесе WebM).
2. `index.json` ішіне слотқа файл атын жазыңыз:
   `{ "almaty": "almaty.mp4", "new-york": "new-york.mp4", "paris": "paris.mp4" }`
3. Слот атауы: Алматы → `almaty`, Нью-Йорк → `new-york`, қалғаны — ағылшынша атау кіші әріппен, сызықшамен
   (`san-francisco`, `tokyo`). Файл өлшемін 5–15 МБ шамасында ұстаңыз.

## Prompt үлгілері (Veo / Runway / Kling / Sora)
**Алматы — Сайын көшесі**
> Cinematic FPV drone shot flying low forward above Sain Street in Almaty, Kazakhstan, golden hour. Wide
> multi-lane avenue packed with heavy evening traffic, red tail lights on one side and white headlights on the
> other, green median with trees, Soviet-era and modern apartment blocks on both sides, snow-capped Trans-Ili
> Alatau mountains and the Kok-Tobe TV tower in the hazy distance. Smooth steady motion, realistic, 16:9.

**Нью-Йорк — Таймс-сквер**
> Cinematic drone shot slowly descending and flying forward over Times Square, New York City at dusk. Giant glowing
> LED billboards on skyscrapers, yellow taxis, buses, steam rising from the street, dense crowds in the pedestrian
> plaza, wet asphalt reflecting neon lights. Smooth steady motion, realistic, 16:9.

Ескерту: сайт браузерде жұмыс істейді, сондықтан кез келген қала үшін бейнені «лезде» генерациялау үшін
жеке сервер мен ақылы API (Veo, Runway және т.б.) керек. Дайын клиптер — ең қарапайым әрі тегін жол.
