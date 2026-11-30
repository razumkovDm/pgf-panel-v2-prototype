# Handoff: Админка Scenor — Срез 1 (#642 → #653 → #108 / #109)

## 1. Состав комплекта (`panel_v2_design/shared/` + `panel_v2_design/admin/`)

| Путь | Назначение |
|---|---|
| `../shared/tokens.css` | 7 `@font-face` (`Manrope` + `JetBrains Mono`) и `:root` дизайн-токены Направления A (Cobalt Flow `#606`, `#94A3B8` без `opacity`, `--focus-dark: #38BDF8`) |
| `../shared/base.css` | Общие каркасные стили и UI-примитивы (`demo-bar`, `app-shell`, `sidebar`, `topbar`, карточки, кнопки, бейджи, алерты, поля, таблицы, состояния, модалки, `user-picker`, тосты) |
| `../shared/ui.js` | Общие DOM/UI-утилиты (`window.PanelV2Shared`): `el`, `clearNode`, форматирование сумм, keyset-курсор, тосты, глобальные алерты, модалки с возвратом фокуса и `Escape`, `createUserPicker` |
| `../shared/assets/` | Единый набор локальных шрифтов (`LICENSE-*.txt`) и SVG Scenor Direction A (без дублирования в `admin/`) |
| `../shared/README.md` | Контракт общего слоя, порядок `<script defer>` и правила `file://`-совместимости |
| `index.html` | Статический кликабельный каркас `/admin`, `/admin/billing`, `/admin/users`, `/admin/licenses`, `/admin/plans`, `/admin/settings` (HTTP + `file://`, без сборщиков и `type="module"`) |
| `styles.css` | Только стили, специфичные для админки (бейдж `ADMIN + 2FA`, подвкладки, KPI/split-сетки, мини-список лицензий, аудит, калькулятор, превью чека, тумблеры режимов) |
| `js/data.js`, `js/state.js` | Справочники, начальные фикстуры, состояние и доменные хелперы (`window.AdminApp`) |
| `js/view-*.js` | Рендер 6 вкладок: `view-overview.js`, `view-billing.js`, `view-users.js`, `view-licenses.js`, `view-plans.js`, `view-settings.js` |
| `js/modals-*.js` | Модалки биллинга (`modals-billing.js`), пользователей/лицензий (`modals-users.js`), раздельных блокировок §13 (`modals-access.js`) |
| `js/app.js` | Тонкий оркестратор (`syncChrome`, `switchTab`, мобильный сайдбар, URL-параметры, `bindEvents`, старт) |
| `COPY_RU.md`, `STATES_AND_LINKS.md` | Русские тексты, маршруты и матрица состояний |
| `exports/*.png` | Скриншоты `1440×900` и `390×844` |

## 2. Инженерные заметки для `#108` / `#109`

1. **Обязательная 2FA для `ADMIN`:** вход в `/admin` требует подтверждённой Telegram 2FA.
2. **Единое решение по поступлению (`settlement_key`):** `inbound_settlements` с `UNIQUE(payment_channel, settlement_key)` и 1-к-1 привязкой к счёту/операции; при совпадении выписок без внешнего ID подсвечивается `POSSIBLE_DUPLICATE_INFLOW`.
3. **Ручные начисления баланса:** всегда маркируются `MANUAL_ADMIN_ADJUSTMENT` и исключаются из агрегатов реальных поступлений.
4. **Раздельные блокировки (§13, `F-642-R7`):** кабинет (`authEpoch+1`), лицензия (вид 2), полная блокировка (`authEpoch+1`, вид 3) с сохранением независимых блокировок вида 1 и вида 2 после снятия вида 3 и запретом снятия/блокировки последнего активного `ADMIN`.
5. **Безопасность ключей и тарифа:** raw-ключи не возвращаются в таблице пользователей и не пишутся в аудит (`Cache-Control: no-store`); смена цены тарифа версионируется без создания второго тарифа и не меняет `price_snapshot` выставленных счетов.
