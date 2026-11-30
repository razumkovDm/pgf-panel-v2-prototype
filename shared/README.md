# Общий слой `panel_v2_design/shared/`

Единый переиспользуемый слой статических прототипов Scenor Design V2 (Направление A · Cobalt Flow `#606`). Устраняет дублирование шрифтов, SVG, дизайн-токенов, каркасных стилей и базовых UI-утилит между экранами `panel_v2_design/`.

## 1. Состав слоя

| Путь | Назначение |
|---|---|
| `assets/fonts/*` | Локальные шрифты `Manrope` (400–800) и `JetBrains Mono` (400, 600) + `LICENSE-*.txt` |
| `assets/svg/*` | Логотипы и компактная иконка Scenor Direction A |
| `tokens.css` | 7 `@font-face` (`./assets/fonts/...`) и `:root` дизайн-токены (`--brand-*`, `--st-*`, `--focus-*`) |
| `base.css` | Каркас (`demo-bar`, `app-shell`, `sidebar`, `topbar`, `content`), карточки, кнопки, бейджи, алерты, поля, таблицы, состояния (`loading`/`empty`/`error`), модалки, `user-picker`, тосты и базовый адаптив |
| `ui.js` | DOM/UI-утилиты в единственном глобальном неймспейсе `window.PanelV2Shared` (`IIFE` + `'use strict'`) |

## 2. Порядок подключения в `<screen>/index.html`

```html
<head>
  <link rel="icon" type="image/svg+xml" href="../shared/assets/svg/direction-a-mark-compact-16.svg">
  <link rel="stylesheet" href="../shared/tokens.css">
  <link rel="stylesheet" href="../shared/base.css">
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  ...
  <script defer src="../shared/ui.js"></script>
  <script defer src="./js/data.js"></script>
  <script defer src="./js/state.js"></script>
  <!-- экранные view-*.js и modals-*.js -->
  <script defer src="./js/app.js"></script>
</body>
```

- Все `<script defer>` выполняются строго в порядке объявления после парсинга DOM.
- CSS-каскад: `tokens.css` → `base.css` → экранный `./styles.css` (локальные компоненты и оверрайды).

## 3. Совместимость с `file://` и HTTP (GitHub Pages)

- **Никаких сборщиков, `type="module"`, `import`/`export` или `fetch()` локальных JSON/HTML** — браузеры блокируют ES-модули и `fetch()` по `file://` из-за CORS.
- Все пути к ресурсам — только относительные (`../shared/...`, `./js/...`, `./assets/...`).
- Весь рендер — строго через `document.createElement` / `textContent` (`PanelV2Shared.el`); `innerHTML` и `eval` запрещены.

## 4. Глобальные неймспейсы и лимиты модулей

- `window.PanelV2Shared` — единственный глобальный объект общего слоя:
  - DOM и форматирование: `el(tag, attrs, children)`, `clearNode(node)`, `formatRub(minor)`, `formatRubPlain(rub)`, `encodeCursor(iso, uuid)`.
  - Обратная связь: `showToast(msg, opts)`, `setGlobalAlert(kind, title, text, opts)`, `clearGlobalAlert(opts)`.
  - Модалки: `configureModal(opts)`, `bindModalDismiss(opts)`, `openModal(title, builderFn, opts)` (с отложенным возвратом фокуса на триггер или его преемника по `id` с `{preventScroll: true}`, закрытием по `Escape` и клику на backdrop), `closeModal(opts)`, `isModalOpen(opts)`.
  - Поиск пользователя: `createUserPicker({ inputId, preselectedUserId, users, maxResults, placeholder, hintText, emptyText })`.
- Экранный неймспейс — один объект на экран (например, `window.AdminApp`), без разрозненных глобальных функций в `window`.
- Ориентир размера: **≤400–500 строк на каждый JS-модуль** (читаемое форматирование, без склейки кода), `shared/base.css` ≤900 строк, экранный `styles.css` ≤400 строк.
