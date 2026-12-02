# Git нұсқаулығы для команды (3 человека)

Критерии требуют: **у каждого свои commit-ы, минимум 2 ветки, merge, Pull Request**. Проект уже собран целиком, поэтому
чтобы у каждого были честные коммиты, разделите файлы между участниками и закоммитьте **каждый свою часть** в **своей ветке**.

## 0. Подготовка (один раз у каждого)
```bash
git config --global user.name  "Ваше Имя"
git config --global user.email "you@example.com"
```

## 1. Создать репозиторий (Участник 3, он же «владелец»)
```bash
cd ecoplanet
git init -b main
git add README.md .gitignore GIT_GUIDE.md
git commit -m "docs: add README and repo config"
git remote add origin https://github.com/<логин>/ecoplanet.git
git push -u origin main
```
На GitHub: **Settings → Collaborators** — добавьте остальных. Остальные: `git clone https://github.com/<логин>/ecoplanet.git`.

## 2. Кто какие файлы коммитит
| Участник | Ветка | Файлы |
|---|---|---|
| 1 | `feature/globe` | `globe.html`, `js/globe.js`, `js/weather-fx.js`, `js/climate-chart.js` |
| 2 | `feature/monitoring` | `monitoring.html`, `js/monitoring.js`, `js/assistant.js` |
| 3 | `feature/waste-docker-ci` | `waste.html`, `js/waste.js`, `Dockerfile`, `docker-compose.yml`, `.github/**`, `package.json`, `.htmlvalidate.json`, `.stylelintrc.json` |

Общие файлы (`index.html`, `css/style.css`, `js/common.js`, `js/home.js`) — Участник 3 коммитит в `main` сразу после шага 1, остальные подтягивают: `git pull`.

## 3. Работа в ветке (пример для Участника 1)
```bash
git pull origin main
git switch -c feature/globe

git add globe.html
git commit -m "feat(globe): add globe page markup"
git add js/weather-fx.js
git commit -m "feat(globe): rain, lightning, snow and fog effects"
git add js/climate-chart.js js/globe.js
git commit -m "feat(globe): weather, local time and climate chart on click"

git push -u origin feature/globe
```
Делайте **несколько небольших коммитов** (по файлу или по смыслу), а не один большой.

## 4. Pull Request
1. На GitHub нажмите **Compare & pull request** для ветки `feature/globe`.
2. Base: `main`, compare: `feature/globe`. Опишите, что сделано.
3. Дождитесь зелёной галочки **GitHub Actions (CI)**.
4. Другой участник делает review → **Merge pull request**.

## 5. Merge локально (тоже покажите в защите)
```bash
git switch main
git pull origin main
git merge feature/monitoring     # объединить ветки
git push origin main
```

## 6. Конфликт (если случился)
Откройте файл, найдите `<<<<<<<`, `=======`, `>>>>>>>`, оставьте нужный вариант, затем:
```bash
git add <файл>
git commit -m "merge: resolve conflict in <файл>"
```
Чтобы показать конфликт намеренно: двое меняют одну и ту же строку в `css/style.css` в разных ветках.

## 7. Полезное
```bash
git log --oneline --graph --all    # показать ветки и коммиты (удобно для скриншота)
git status
git branch -a
```

## 8. GitHub Pages
**Settings → Pages → Source → GitHub Actions**. После merge в `main` запустится `pages.yml`, ссылка появится во вкладке Actions / Pages.

## Конвенция сообщений коммитов
`feat:` новая функция · `fix:` исправление · `docs:` документация · `style:` оформление · `ci:` workflow · `chore:` прочее
