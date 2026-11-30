# Handoff: Админка Scenor — Срез 1 (#642 → #108 / #109)

## 1. Состав комплекта (`panel_v2_design/admin/`)

| Файл | Назначение |
|---|---|
| `index.html` | Статический кликабельный макет `/admin`, `/admin/billing`, `/admin/users`, `/admin/licenses`, `/admin/plans`, `/admin/settings` |
| `styles.css` | Стили Направления A (Cobalt Flow `#606`), 7 `@font-face` (`Manrope` + `JetBrains Mono`), `#94A3B8` без `opacity`, `--focus-dark: #38BDF8` |
| `app.js` | Чистый JS (`node --check` PASS), строго `textContent`/`createElement`, keyset `limit=20`, 5 статусов проверки счёта, `settlement_key` 1-к-1, 3 вида блокировок (§13) |
| `assets/` | Побайтная копия `billing/assets/` (SVG + локальные шрифты с `LICENSE-*.txt`) |
| `COPY_RU.md`, `STATES_AND_LINKS.md` | Русские тексты, маршруты и матрица состояний |
| `exports/*.png` | Скриншоты `1440×900` и `390×844` |

## 2. Инженерные заметки для `#108` / `#109`

1. **Обязательная 2FA для `ADMIN`:** вход в `/admin` требует подтверждённой Telegram 2FA.
2. **Единое решение по поступлению (`settlement_key`):** `inbound_settlements` с `UNIQUE(payment_channel, settlement_key)` и 1-к-1 привязкой к счёту/операции; при совпадении выписок без внешнего ID подсвечивается `POSSIBLE_DUPLICATE_INFLOW`.
3. **Ручные начисления баланса:** всегда маркируются `MANUAL_ADMIN_ADJUSTMENT` и исключаются из агрегатов реальных поступлений.
4. **Раздельные блокировки (§13):** кабинет (`authEpoch+1`), лицензия, полная блокировка (`authEpoch+1`), с запретом снятия/блокировки последнего активного `ADMIN`.
5. **Безопасность ключей и тарифа:** raw-ключи не возвращаются в таблице пользователей и не пишутся в аудит (`Cache-Control: no-store`); смена цены тарифа версионируется без создания второго тарифа и не меняет `price_snapshot` выставленных счетов.
