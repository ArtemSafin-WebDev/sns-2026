# Сборка для вёрстки сайта

Многостраничный сайт на Vite, Nunjucks, TypeScript и SCSS. Нужен Node.js 22.20+ из ветки 22.x или Node.js 24+.

```sh
npm ci
npm run dev
```

В режиме разработки главная страница доступна по адресу `/`. Адрес сервера Vite выводит в терминал. Правки общих шаблонов перезагружают открытые страницы.

## Страницы и ассеты

- HTML-страницы находятся в `src/pages/`. Чтобы добавить страницу `/contacts/`, создай `src/pages/contacts/index.html` по примеру `src/pages/index.html`. Vite подхватит её при сборке.
- Общий макет и подключаемые фрагменты находятся в `src/templates/layouts/` и `src/templates/partials/`. Пункты меню редактируются в `src/templates/partials/navigation.njk`, секции главной — в `src/templates/home/`.
- В шаблонах `pageUrl('contacts/index.html')` формирует ссылку на страницу из `src/pages/`, а `sourceUrl('assets/images/tower.webp')` подключает файл из `src/`.
- Скрипты лежат в `src/scripts/`, стили — в `src/styles/`. Общий макет подключает `main.ts` и `main.scss`.
- Все файлы изображений находятся в `src/assets/images/`, шрифты — в `src/assets/fonts/`, видео — в `src/assets/videos/`. Для прочих файлов, которые нужно скопировать в сборку как есть, создай `public/` рядом с `src/`.

## Сборка

```sh
npm run build
npm run preview
```

`npm run build` проверяет типы и сохраняет готовый статический сайт в `dist/`. `npm run preview` запускает локальный сервер для просмотра сборки. Проверку типов можно вызвать отдельно через `npm run typecheck`.

## Главная страница

- Общий контейнер, цвета, семейства шрифтов и единственный брейкпоинт лежат в `src/styles/_tokens.scss`. Флаг `--mobile` передаёт в скрипт текущую версию вёрстки.
- В `src/scripts/story.ts` функция `getFrames` задаёт положение фотографии и границы маски. Параметр `at` — пройденное расстояние в высотах экрана. Длина прокрутки задана в `.story--animated` в `src/styles/_story.scss`. При уменьшенном движении и недостаточной высоте окна секции идут обычным потоком.
- SNS Medium (500) подключён из `src/assets/fonts/sns-medium.woff2` для заголовков. Onest поставляется через Fontsource. Когда будет доступен TT Hoves (Medium, 500), добавьте его в `src/assets/fonts/` и объявите `@font-face` с именем из `--font-credit`.
- Ссылки на внешние разделы ведут на действующий сайт. Для подписки пока открывается черновик письма, интеграции с рассылкой нет.

## О компании

- Страница доступна по адресу `/about/`. Шаблоны секций находятся в `src/templates/about/`, стили — в `src/styles/_about.scss` и `src/styles/_history.scss`.
- Периоды истории и фотографии первых офисов задаются в `src/templates/about/history.njk`. Для следующих периодов имена файлов `era-ГОД.webp` и `era-ГОД-detail.webp` используют первый год периода.
- Лента истории, вложенная галерея и проекты спонсорства используют Swiper и общий компонент `src/templates/components/slider.njk`. Настройки находятся в `src/scripts/about.ts`.
