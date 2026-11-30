/* ==========================================================================
   Scenor — Админка Scenor (Срез 1, Issue #642)
   Чистый JS без зависимостей и сборки. Строго textContent / createElement.
   ========================================================================== */
(function () {
  "use strict";

  var KEYSET_LIMIT = 20;

  var TAB_META = {
    overview: {
      route: "/admin",
      title: "Сводка администратора",
      subtitle: "Оперативные показатели и контроль очереди ручных счетов"
    },
    billing: {
      route: "/admin/billing",
      title: "Очередь ручных счетов и балансы",
      subtitle: "Сверка поступлений 1-к-1 (settlement_key) и ручная корректировка баланса"
    },
    users: {
      route: "/admin/users",
      title: "Пользователи и лицензии",
      subtitle: "Поиск (ключ скрыт в таблице), 3 вида блокировок (§13), лицензии и сброс Q-TRIAL-1"
    },
    plans: {
      route: "/admin/plans",
      title: "Тариф и режимы работы",
      subtitle: "Единственный основной тариф (§1), настройки триала и режимы панели (§15)"
    }
  };

  var INVOICE_STATUS_META = {
    UNDER_REVIEW: { short: "На проверке", label: "На проверке (UNDER_REVIEW)", cls: "badge--warn" },
    LATE_PAYMENT_REVIEW: { short: "Поздняя оплата", label: "Поздняя оплата (LATE_PAYMENT_REVIEW)", cls: "badge--warn" },
    UNDERPAID_REVIEW: { short: "Недоплата", label: "Недоплата (UNDERPAID_REVIEW)", cls: "badge--err" },
    OVERPAID_REVIEW: { short: "Переплата", label: "Переплата (OVERPAID_REVIEW)", cls: "badge--info" },
    DUPLICATE_PROOF_DETECTED: { short: "Дубль чека", label: "Дубль чека (DUPLICATE_PROOF_DETECTED)", cls: "badge--err" },
    PAID: { short: "Подтверждён", label: "Подтверждён (PAID)", cls: "badge--ok" },
    REJECTED: { short: "Отклонён", label: "Отклонён (REJECTED)", cls: "badge--neutral" },
    DUPLICATE_INFLOW_LINKED: { short: "Дубль выписки", label: "Дубль выписки (DUPLICATE_INFLOW_LINKED)", cls: "badge--neutral" }
  };

  function encodeCursor(iso, uuid) {
    var raw = "v2|" + iso + "|" + uuid;
    try {
      return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch (e) {
      return raw;
    }
  }

  function formatRub(minor) {
    var rub = Math.round(minor / 100);
    return rub.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "className") {
          node.className = attrs[k];
        } else if (k === "text") {
          node.textContent = attrs[k];
        } else if (k === "disabled") {
          node.disabled = Boolean(attrs[k]);
        } else if (k === "hidden") {
          node.hidden = Boolean(attrs[k]);
        } else if (k === "checked") {
          node.checked = Boolean(attrs[k]);
        } else if (k === "value") {
          node.value = attrs[k];
        } else {
          node.setAttribute(k, attrs[k]);
        }
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (ch) {
        if (ch === null || ch === undefined) return;
        if (typeof ch === "string") {
          node.appendChild(document.createTextNode(ch));
        } else {
          node.appendChild(ch);
        }
      });
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function buildInitialInvoices() {
    var base = [
      {
        id: "INV-2026-000142",
        uuid: "8a12f001-0001-4000-8000-000000000142",
        createdAt: "2026-11-30T04:55:12.142000Z",
        expiresAt: "2026-12-01T04:55:12Z",
        proofSubmittedAt: "2026-11-30T05:02:10Z",
        userEmail: "ivan.petrov@example.ru",
        userId: "USR-0002",
        amountMinor: 590000,
        heldMinor: 50000,
        config: "Scenor Pro · 365 дн. · 3 устр. · SEO-модуль",
        status: "UNDER_REVIEW",
        method: "Банковский перевод (СБП)",
        proofFile: "receipt_sber_3011.pdf",
        proofSha256: "8f3b219c4d8a10e2f7a199b04c11a8d2c91a",
        settlementKey: "",
        possibleDuplicate: null,
        qBill1Note: "Чек подан до истечения срока (expires_at); цена и резерв held_minor заморожены."
      },
      {
        id: "INV-2026-000141",
        uuid: "8a12f001-0001-4000-8000-000000000141",
        createdAt: "2026-11-30T03:40:00.141000Z",
        expiresAt: "2026-12-01T03:40:00Z",
        proofSubmittedAt: "2026-11-30T04:12:00Z",
        userEmail: "dmitry.k@example.ru",
        userId: "USR-0004",
        amountMinor: 590000,
        heldMinor: 0,
        config: "Scenor Pro · 365 дн. · 3 устр. · SEO-модуль",
        status: "UNDER_REVIEW",
        method: "Банковский перевод (выписка без внешнего ID)",
        proofFile: "sber_statement_crop.png",
        proofSha256: "3e19a01b77c201ff88901234abcd5678ef01",
        settlementKey: "bank_sber_1|2026-11-29|590000|RUB|40817***8821|line-412",
        possibleDuplicate: {
          linkedInvoiceId: "INV-2026-000138",
          reason: "Совпадение суммы 5 900 ₽, валюты RUB, даты валютирования (29.11) и плательщика 40817***8821 в оперативной/итоговой выписке без внешнего ID."
        },
        qBill1Note: ""
      },
      {
        id: "INV-2026-000140",
        uuid: "8a12f001-0001-4000-8000-000000000140",
        createdAt: "2026-11-29T22:15:00.140000Z",
        expiresAt: "2026-11-30T22:15:00Z",
        proofSubmittedAt: "2026-11-30T23:05:00Z",
        userEmail: "sergey.v@example.ru",
        userId: "USR-0005",
        amountMinor: 290000,
        heldMinor: 0,
        config: "Scenor Pro · 90 дн. · 2 устр. · без SEO",
        status: "LATE_PAYMENT_REVIEW",
        method: "Банковский перевод",
        proofFile: "late_transfer_check.jpg",
        proofSha256: "7c44d12a9910e43b21098765fedcba432100",
        settlementKey: "",
        possibleDuplicate: null,
        qBill1Note: "Чек подан после expires_at — автоматического исполнения по старой цене нет."
      },
      {
        id: "INV-2026-000139",
        uuid: "8a12f001-0001-4000-8000-000000000139",
        createdAt: "2026-11-29T20:10:00.139000Z",
        expiresAt: "2026-11-30T20:10:00Z",
        proofSubmittedAt: "2026-11-29T20:45:00Z",
        userEmail: "anna.m@example.ru",
        userId: "USR-0006",
        amountMinor: 390000,
        heldMinor: 0,
        config: "Scenor Pro · 180 дн. · 2 устр. · SEO-модуль",
        status: "UNDERPAID_REVIEW",
        method: "Криптовалюта (USDT TRC20)",
        proofFile: "tronscan_tx_3650.png",
        proofSha256: "11223344556677889900aabbccddeeff1122",
        settlementKey: "tron|9a8b7c6d5e4f3a2b1c0d|0",
        possibleDuplicate: null,
        qBill1Note: "Фактически поступило 3 650 ₽ вместо 3 900 ₽ (комиссия сети). Лицензия не выдаётся до решения."
      },
      {
        id: "INV-2026-000137",
        uuid: "8a12f001-0001-4000-8000-000000000137",
        createdAt: "2026-11-29T18:30:00.137000Z",
        expiresAt: "2026-11-30T18:30:00Z",
        proofSubmittedAt: "2026-11-29T19:01:00Z",
        userEmail: "nikita.b@example.ru",
        userId: "USR-0007",
        amountMinor: 190000,
        heldMinor: 0,
        config: "Scenor Pro · 30 дн. · 1 устр. · SEO-модуль",
        status: "OVERPAID_REVIEW",
        method: "Банковский перевод",
        proofFile: "overpay_2500.pdf",
        proofSha256: "aa99bb88cc77dd66ee55ff44332211009988",
        settlementKey: "bank_tinkoff|UETR-99182736",
        possibleDuplicate: null,
        qBill1Note: "Поступило 2 500 ₽ вместо 1 900 ₽ (излишек 600 ₽ на основной баланс или возврат)."
      },
      {
        id: "INV-2026-000136",
        uuid: "8a12f001-0001-4000-8000-000000000136",
        createdAt: "2026-11-29T16:12:00.136000Z",
        expiresAt: "2026-11-30T16:12:00Z",
        proofSubmittedAt: "2026-11-29T16:40:00Z",
        userEmail: "elena.r@example.ru",
        userId: "USR-0008",
        amountMinor: 590000,
        heldMinor: 0,
        config: "Scenor Pro · 365 дн. · 3 устр. · SEO-модуль",
        status: "DUPLICATE_PROOF_DETECTED",
        method: "Банковский перевод",
        proofFile: "receipt_sber_3011.pdf",
        proofSha256: "8f3b219c4d8a10e2f7a199b04c11a8d2c91a",
        settlementKey: "",
        possibleDuplicate: {
          linkedInvoiceId: "INV-2026-000142",
          reason: "Совпадение proof_sha256 загруженного чека с уже открытым счётом INV-2026-000142."
        },
        qBill1Note: ""
      }
    ];

    var statuses = ["UNDER_REVIEW", "UNDER_REVIEW", "LATE_PAYMENT_REVIEW", "UNDERPAID_REVIEW", "OVERPAID_REVIEW"];
    for (var i = 135; i >= 118; i--) {
      var st = statuses[(135 - i) % statuses.length];
      var day = i >= 126 ? "29" : "28";
      var hr = String(10 + (i % 12)).padStart(2, "0");
      base.push({
        id: "INV-2026-000" + i,
        uuid: "8a12f001-0001-4000-8000-000000000" + i,
        createdAt: "2026-11-" + day + "T" + hr + ":05:00.000" + i + "Z",
        expiresAt: "2026-11-30T" + hr + ":05:00Z",
        proofSubmittedAt: "2026-11-" + day + "T" + hr + ":22:00Z",
        userEmail: "client" + i + "@example.ru",
        userId: "USR-00" + (10 + (135 - i)),
        amountMinor: (i % 2 === 0 ? 590000 : 190000),
        heldMinor: 0,
        config: i % 2 === 0 ? "Scenor Pro · 365 дн. · 3 устр." : "Scenor Pro · 30 дн. · 1 устр.",
        status: st,
        method: i % 3 === 0 ? "USDT TRC20" : "Банковский перевод",
        proofFile: "proof_" + i + ".pdf",
        proofSha256: "hash000" + i + "abcdef1234567890",
        settlementKey: st === "UNDER_REVIEW" ? "" : "bank_acc_1|UETR-00" + i,
        possibleDuplicate: null,
        qBill1Note: ""
      });
    }
    return base;
  }

  function buildInitialUsers() {
    var list = [
      {
        id: "USR-0001",
        email: "admin@scenor.ru",
        telegram: "@scenor_admin",
        role: "ADMIN",
        cabinetStatus: "ACTIVE",
        authEpoch: 1,
        mainBalanceMinor: 0,
        bonusBalanceMinor: 0,
        licensesCount: 1,
        registeredAt: "2026-01-15",
        trialRefusal: null,
        searchKeys: ["PGF-2026-ADMN-0001"]
      },
      {
        id: "USR-0002",
        email: "ivan.petrov@example.ru",
        telegram: "@ivan_pg",
        role: "USER",
        cabinetStatus: "ACTIVE",
        authEpoch: 2,
        mainBalanceMinor: 150000,
        bonusBalanceMinor: 30000,
        licensesCount: 2,
        registeredAt: "2026-08-12",
        trialRefusal: null,
        searchKeys: ["PGF-2026-DEMO-9912", "PGF-2026-DEMO-9913"]
      },
      {
        id: "USR-0003",
        email: "olga.smirnova@example.ru",
        telegram: "@olga_seo",
        role: "USER",
        cabinetStatus: "ACTIVE",
        authEpoch: 1,
        mainBalanceMinor: 0,
        bonusBalanceMinor: 15000,
        licensesCount: 1,
        registeredAt: "2026-11-24",
        trialRefusal: "TRIAL_LOCAL_DATA_TOO_OLD",
        searchKeys: ["PGF-2026-TRL1-4401"]
      },
      {
        id: "USR-0004",
        email: "dmitry.k@example.ru",
        telegram: "@dmitry_k",
        role: "USER",
        cabinetStatus: "ACTIVE",
        authEpoch: 1,
        mainBalanceMinor: 50000,
        bonusBalanceMinor: 0,
        licensesCount: 1,
        registeredAt: "2026-10-03",
        trialRefusal: null,
        searchKeys: ["PGF-2026-PRO1-7721"]
      }
    ];
    for (var i = 5; i <= 22; i++) {
      list.push({
        id: "USR-" + String(i).padStart(4, "0"),
        email: "user" + i + "@example.ru",
        telegram: "@user_" + i,
        role: "USER",
        cabinetStatus: i === 9 ? "CABINET_BLOCKED" : "ACTIVE",
        authEpoch: i === 9 ? 4 : 1,
        mainBalanceMinor: (i % 4) * 50000,
        bonusBalanceMinor: (i % 3) * 10000,
        licensesCount: 1,
        registeredAt: "2026-11-" + String((i % 28) + 1).padStart(2, "0"),
        trialRefusal: null,
        searchKeys: ["PGF-2026-USR" + i + "-10" + i]
      });
    }
    return list;
  }

  function buildInitialLicenses() {
    return [
      {
        id: "LIC-9012",
        maskedKey: "PGF-••••-9912",
        rawKeyForSearchOnly: "PGF-2026-DEMO-9912",
        ownerId: "USR-0002",
        ownerEmail: "ivan.petrov@example.ru",
        modules: "Desktop + SEO",
        status: "ACTIVE",
        periodEnd: "2027-08-12",
        unbindsUsed: 2,
        unbindsLimit: 3
      },
      {
        id: "LIC-9011",
        maskedKey: "PGF-••••-9913",
        rawKeyForSearchOnly: "PGF-2026-DEMO-9913",
        ownerId: "USR-0002",
        ownerEmail: "ivan.petrov@example.ru",
        modules: "Desktop",
        status: "ACTIVE",
        periodEnd: "2026-12-30",
        unbindsUsed: 0,
        unbindsLimit: 3
      },
      {
        id: "LIC-9010",
        maskedKey: "PGF-••••-7721",
        rawKeyForSearchOnly: "PGF-2026-PRO1-7721",
        ownerId: "USR-0004",
        ownerEmail: "dmitry.k@example.ru",
        modules: "Desktop + SEO",
        status: "ACTIVE",
        periodEnd: "2026-12-15",
        unbindsUsed: 3,
        unbindsLimit: 3
      },
      {
        id: "LIC-9009",
        maskedKey: "PGF-••••-4401",
        rawKeyForSearchOnly: "PGF-2026-TRL1-4401",
        ownerId: "USR-0003",
        ownerEmail: "olga.smirnova@example.ru",
        modules: "Desktop",
        status: "TRIAL_BLOCKED",
        periodEnd: "—",
        unbindsUsed: 0,
        unbindsLimit: 0
      }
    ];
  }

  var state = {
    tab: "overview",
    viewState: "ready",
    scenario: "default",
    globalAlert: null,
    invoices: buildInitialInvoices(),
    invoiceFilter: "ALL",
    invoiceSearch: "",
    invoicesShown: KEYSET_LIMIT,
    selectedInvoiceId: "INV-2026-000142",
    mobileDetailOpen: { billing: false, users: false },
    users: buildInitialUsers(),
    userSearch: "",
    usersShown: KEYSET_LIMIT,
    selectedUserId: "USR-0002",
    licenses: buildInitialLicenses(),
    plan: {
      name: "Scenor Pro",
      description: "Единый основной тариф desktop-клиента Scenor с гибким числом устройств и модулями",
      priceMonthRub: 1900,
      priceYearRub: 19000,
      baseDevices: 1,
      extraDeviceRub: 600,
      seoMode: "SEPARATE",
      modules: [
        { code: "seo", name: "SEO-модуль", mode: "SEPARATE", priceMonthRub: 700, priceYearRub: 7000, note: "Поддержан в V1 (#553)" },
        { code: "browser_ai", name: "Browser AI", mode: "DISABLED", priceMonthRub: 1200, priceYearRub: 12000, note: "Требует поддержки в devgpt и handshake (#195)" }
      ],
      trialDays: 14,
      trialBoundaryRule: "Момент начала триала (UTC, §4.1)",
      history: [
        { version: "v1.4", date: "2026-11-20 14:10", author: "admin@scenor.ru", summary: "База: 1 900/19 000 ₽ · SEO: отдельно (700/7 000 ₽)" },
        { version: "v1.3", date: "2026-10-05 09:30", author: "admin@scenor.ru", summary: "База: 1 700/17 000 ₽ · SEO: включён" }
      ]
    },
    settings: {
      visibility: "PUBLIC_WITH_PRICES",
      registration: "OPEN",
      salesPaused: false,
      maintenance: false
    },
    auditLog: [
      "30.11 04:00 · SYSTEM · Бэкап чистой БД V2 завершён (142 МБ, проверка восстановления PASS)",
      "29.11 21:14 · admin@scenor.ru · Подтверждён счёт INV-2026-000138 (settlement_key: bank_sber_1|...|line-412)"
    ]
  };

  function showToast(msg) {
    var toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      toast.hidden = true;
    }, 4200);
  }

  function setGlobalAlert(kind, title, text) {
    var box = document.getElementById("global-alert");
    clearNode(box);
    box.className = "alert alert--" + kind;
    box.appendChild(el("div", { className: "alert__title", text: title }));
    if (text) {
      box.appendChild(el("div", { text: text }));
    }
    box.hidden = false;
  }

  function clearGlobalAlert() {
    var box = document.getElementById("global-alert");
    clearNode(box);
    box.hidden = true;
  }

  function openModal(title, builderFn) {
    var backdrop = document.getElementById("admin-modal-backdrop");
    var titleEl = document.getElementById("modal-title");
    var bodyEl = document.getElementById("modal-body");
    titleEl.textContent = title;
    clearNode(bodyEl);
    builderFn(bodyEl);
    backdrop.hidden = false;
    var firstInput = bodyEl.querySelector("input, select, textarea, button");
    if (firstInput) firstInput.focus();
  }

  function closeModal() {
    document.getElementById("admin-modal-backdrop").hidden = true;
  }

  function countPendingReviews() {
    return state.invoices.filter(function (inv) {
      return inv.status !== "PAID" && inv.status !== "REJECTED" && inv.status !== "DUPLICATE_INFLOW_LINKED";
    }).length;
  }

  function syncChrome() {
    var meta = TAB_META[state.tab] || TAB_META.overview;
    document.getElementById("demo-route-display").textContent = meta.route;
    document.getElementById("topbar-title").textContent = meta.title;
    document.getElementById("topbar-subtitle").textContent = meta.subtitle;

    var pendingCount = countPendingReviews();
    document.getElementById("nav-billing-count").textContent = String(pendingCount);

    var adminUser = state.users.find(function (u) { return u.id === "USR-0001"; });
    document.getElementById("sidebar-admin-epoch").textContent = String(adminUser ? adminUser.authEpoch : 1);

    var modeBadge = document.getElementById("topbar-mode-badge");
    modeBadge.textContent = state.settings.visibility +
      (state.settings.salesPaused ? " · ПРОДАЖИ НА ПАУЗЕ" : "") +
      (state.settings.maintenance ? " · ОБСЛУЖИВАНИЕ ВКЛ" : " · Обслуживание ВЫКЛ");
    modeBadge.className = "badge " + (state.settings.maintenance || state.settings.salesPaused ? "badge--warn" : "badge--info");

    document.querySelectorAll(".nav-item[data-tab]").forEach(function (btn) {
      if (btn.getAttribute("data-tab") === state.tab) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    document.querySelectorAll(".demo-seg__btn[data-view-state]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-view-state") === state.viewState ? "true" : "false");
    });

    var isReady = state.viewState === "ready";
    document.getElementById("state-loading").hidden = state.viewState !== "loading";
    document.getElementById("state-empty").hidden = state.viewState !== "empty";
    document.getElementById("state-error").hidden = state.viewState !== "error";
    document.getElementById("admin-workspace").hidden = !isReady;

    document.getElementById("view-overview").hidden = state.tab !== "overview";
    document.getElementById("view-billing").hidden = state.tab !== "billing";
    document.getElementById("view-users").hidden = state.tab !== "users";
    document.getElementById("view-plans").hidden = state.tab !== "plans";
  }

  /* ========================================================================
     TAB 1: СВОДКА (/admin)
     ======================================================================== */
  function renderOverview() {
    var root = document.getElementById("view-overview");
    clearNode(root);

    var pendingCount = countPendingReviews();

    var kpiGrid = el("div", { className: "kpi-grid" }, [
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Реальные поступления (день / мес.)" }),
        el("span", { className: "kpi-card__value", text: "42 900 ₽ / 618 400 ₽" }),
        el("span", { className: "kpi-card__hint", text: "Без учёта ручных начислений (§4)" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Активные лицензии / Триалы" }),
        el("span", { className: "kpi-card__value", text: "1 284 / 94" }),
        el("span", { className: "kpi-card__hint", text: "Триал: " + state.plan.trialDays + " дн. · Desktop + SEO" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Очередь ручных счетов" }),
        el("span", { className: "kpi-card__value", text: pendingCount + " к проверке" }),
        el("span", { className: "kpi-card__hint", text: "UNDER_REVIEW и разбор отклонений" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Открытые тикеты / споры" }),
        el("span", { className: "kpi-card__value", text: "5 / 1" }),
        el("span", { className: "kpi-card__hint", text: "Детальный разбор — в Срезе 2 (/admin/tickets)" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Режим видимости / обслуживания" }),
        el("span", { className: "kpi-card__value", text: state.settings.maintenance ? "MAINTENANCE" : "Штатный" }),
        el("span", { className: "kpi-card__hint", text: state.settings.visibility + " · " + state.settings.registration })
      ])
    ]);
    root.appendChild(kpiGrid);

    var twoCol = el("div", { className: "two-col-grid" });

    // Быстрые действия
    var quickCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Быстрые действия ADMIN" }),
          el("p", { className: "card__desc", text: "Подтверждение оплат выполняется только в авторизованной веб-панели (§5.1)" })
        ]),
        el("span", { className: "badge badge--ok", text: "2FA Telegram активна" })
      ]),
      el("div", { className: "action-row" }, [
        el("button", {
          type: "button",
          className: "btn btn--primary",
          text: "Проверить счета (" + pendingCount + ")"
        }),
        el("button", {
          type: "button",
          className: "btn btn--secondary",
          text: "Найти пользователя / ключ"
        }),
        el("button", {
          type: "button",
          className: "btn btn--secondary",
          text: "Тариф и режимы панели"
        })
      ])
    ]);
    var qBtns = quickCard.querySelectorAll("button");
    qBtns[0].addEventListener("click", function () { switchTab("billing"); });
    qBtns[1].addEventListener("click", function () { switchTab("users"); });
    qBtns[2].addEventListener("click", function () { switchTab("plans"); });
    twoCol.appendChild(quickCard);

    // Статус последнего бэкапа и агрегаты баланса
    var backupCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Состояние инфраструктуры и бэкапа" }),
          el("p", { className: "card__desc", text: "Последняя проверка чистой БД V2" })
        ]),
        el("span", { className: "badge badge--ok", text: "PASS" })
      ]),
      el("dl", { className: "kv-list" }, [
        el("dt", { text: "Последний бэкап" }),
        el("dd", { text: "30.11.2026 04:00 UTC · 142 МБ" }),
        el("dt", { text: "Проверка восстановления" }),
        el("dd", { text: "Автоматический restore-тест: PASS" }),
        el("dt", { text: "Суммарный баланс" }),
        el("dd", { text: "Основной: 184 500 ₽ · Бонусный: 21 300 ₽" }),
        el("dt", { text: "Handshake API" }),
        el("dd", { text: "Активен (не прерывается при MAINTENANCE)" })
      ])
    ]);
    twoCol.appendChild(backupCard);
    root.appendChild(twoCol);

    // Превью очереди ручных счетов (ограниченное превью — 5 записей)
    var previewCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Ближайшие счета на проверке (превью 5 из " + pendingCount + ")" }),
          el("p", { className: "card__desc", text: "Агрегированное превью; полная сверка с settlement_key — в разделе «Счета и балансы»" })
        ])
      ])
    ]);

    var tblWrap = el("div", { className: "table-wrap" });
    var tbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "Счёт" }),
        el("th", { text: "Пользователь" }),
        el("th", { text: "Сумма" }),
        el("th", { text: "Статус" }),
        el("th", { text: "Действие" })
      ]))
    ]);
    var tbody = el("tbody");
    state.invoices.slice(0, 5).forEach(function (inv) {
      var stMeta = INVOICE_STATUS_META[inv.status] || { label: inv.status, cls: "badge--neutral" };
      var openBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Сверить" });
      openBtn.addEventListener("click", function () {
        state.selectedInvoiceId = inv.id;
        state.mobileDetailOpen.billing = true;
        switchTab("billing");
      });
      tbody.appendChild(el("tr", null, [
        el("td", { className: "mono", text: inv.id }),
        el("td", { text: inv.userEmail }),
        el("td", { text: formatRub(inv.amountMinor) }),
        el("td", null, el("span", { className: "badge " + stMeta.cls, text: stMeta.label })),
        el("td", null, openBtn)
      ]));
    });
    tbl.appendChild(tbody);
    tblWrap.appendChild(tbl);
    previewCard.appendChild(tblWrap);
    root.appendChild(previewCard);
  }

  /* ========================================================================
     TAB 2: ОЧЕРЕДЬ РУЧНЫХ СЧЕТОВ И БАЛАНСЫ (/admin/billing)
     ======================================================================== */
  function renderBilling() {
    var root = document.getElementById("view-billing");
    clearNode(root);

    // Верхняя карточка фильтров и ручной корректировки баланса
    var topCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Очередь ручных счетов (keyset limit=20)" }),
          el("p", { className: "card__desc", text: "Все 5 статусов проверки · 1-к-1 привязка settlement_key · защита от двойного зачёта (§5.1)" })
        ]),
        el("button", { type: "button", className: "btn btn--warn", id: "btn-open-balance-modal", text: "Ручная корректировка баланса" })
      ])
    ]);

    topCard.querySelector("#btn-open-balance-modal").addEventListener("click", openBalanceAdjustModal);

    var filterDefs = [
      { id: "ALL", label: "Все (" + state.invoices.length + ")", title: "Все статусы" },
      { id: "UNDER_REVIEW", label: "На проверке", title: "UNDER_REVIEW" },
      { id: "LATE_PAYMENT_REVIEW", label: "Поздняя оплата", title: "LATE_PAYMENT_REVIEW" },
      { id: "UNDERPAID_REVIEW", label: "Недоплата", title: "UNDERPAID_REVIEW" },
      { id: "OVERPAID_REVIEW", label: "Переплата", title: "OVERPAID_REVIEW" },
      { id: "DUPLICATE_PROOF_DETECTED", label: "Дубль чека", title: "DUPLICATE_PROOF_DETECTED" }
    ];

    var pills = el("div", { className: "filter-pills", role: "group", "aria-label": "Фильтр по статусам проверки счёта" });
    filterDefs.forEach(function (f) {
      var b = el("button", {
        type: "button",
        className: "filter-pill",
        "data-status": f.id,
        title: f.title,
        "aria-pressed": state.invoiceFilter === f.id ? "true" : "false",
        text: f.label
      });
      b.addEventListener("click", function () {
        state.invoiceFilter = f.id;
        state.invoicesShown = KEYSET_LIMIT;
        renderBilling();
      });
      pills.appendChild(b);
    });
    topCard.appendChild(pills);
    root.appendChild(topCard);

    var filtered = state.invoices.filter(function (inv) {
      if (state.invoiceFilter === "ALL") return true;
      return inv.status === state.invoiceFilter;
    });

    var visible = filtered.slice(0, state.invoicesShown);
    var hasMore = filtered.length > state.invoicesShown;
    var lastItem = visible.length ? visible[visible.length - 1] : null;
    var nextCursor = hasMore && lastItem ? encodeCursor(lastItem.createdAt, lastItem.uuid) : null;

    var split = el("div", { className: "split-grid" + (state.mobileDetailOpen.billing ? " is-detail-open" : "") });

    // Левая колонка: таблица счетов + keyset-пагинация
    var listCard = el("div", { className: "card split-list", id: "billing-list-card" });
    var tblWrap = el("div", { className: "table-wrap" });
    var tbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "Счёт" }),
        el("th", { text: "Пользователь" }),
        el("th", { text: "Сумма" }),
        el("th", { text: "Статус" })
      ]))
    ]);
    var tbody = el("tbody");
    visible.forEach(function (inv) {
      var stMeta = INVOICE_STATUS_META[inv.status] || { short: inv.status, label: inv.status, cls: "badge--neutral" };
      var tr = el("tr", { className: inv.id === state.selectedInvoiceId ? "is-selected" : "" });
      var selBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm mono", text: inv.id });
      selBtn.addEventListener("click", function () {
        state.selectedInvoiceId = inv.id;
        state.mobileDetailOpen.billing = true;
        renderBilling();
      });
      tr.appendChild(el("td", null, selBtn));
      tr.appendChild(el("td", { text: inv.userEmail }));
      tr.appendChild(el("td", { text: formatRub(inv.amountMinor) }));
      tr.appendChild(el("td", null, el("span", { className: "badge " + stMeta.cls, title: inv.status, text: stMeta.short || stMeta.label })));
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tblWrap.appendChild(tbl);
    listCard.appendChild(tblWrap);

    var pagBar = el("div", { className: "pagination-bar" }, [
      el("span", {
        text: "Показано " + visible.length + " из " + filtered.length + " · nextCursor: " + (nextCursor ? nextCursor.slice(0, 26) + "…" : "null (конец списка)")
      })
    ]);
    if (hasMore) {
      var moreBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Показать ещё (limit=20)" });
      moreBtn.addEventListener("click", function () {
        state.invoicesShown += KEYSET_LIMIT;
        renderBilling();
      });
      pagBar.appendChild(moreBtn);
    }
    listCard.appendChild(pagBar);
    split.appendChild(listCard);

    // Правая колонка: Карточка сверки выбранного счёта
    var selected = state.invoices.find(function (inv) { return inv.id === state.selectedInvoiceId; }) || visible[0];
    var detailCard = el("div", { className: "card split-detail", id: "billing-detail-card" });
    if (!selected) {
      detailCard.appendChild(el("p", { className: "muted", text: "Выберите счёт из списка для сверки." }));
    } else {
      var stMeta2 = INVOICE_STATUS_META[selected.status] || { label: selected.status, cls: "badge--neutral" };
      var backToBillList = el("button", { type: "button", className: "btn btn--secondary btn--sm mobile-back-btn", text: "← Назад к списку" });
      backToBillList.addEventListener("click", function () {
        state.mobileDetailOpen.billing = false;
        renderBilling();
      });
      detailCard.appendChild(el("div", { className: "card__head" }, [
        el("div", null, [
          el("h3", { className: "card__title mono", text: "Сверка " + selected.id }),
          el("p", { className: "card__desc", text: "Подтверждение и отклонение — только в авторизованной веб-панели (§5.1)" })
        ]),
        el("div", { className: "action-row" }, [
          backToBillList,
          el("span", { className: "badge " + stMeta2.cls, text: stMeta2.label })
        ])
      ]));

      if (selected.possibleDuplicate) {
        detailCard.appendChild(el("div", { className: "alert alert--err", style: "margin-bottom: 12px;" }, [
          el("div", { className: "alert__title", text: "POSSIBLE_DUPLICATE_INFLOW · Связан со счётом " + selected.possibleDuplicate.linkedInvoiceId }),
          el("div", { text: selected.possibleDuplicate.reason })
        ]));
      }

      if (selected.qBill1Note) {
        detailCard.appendChild(el("div", { className: "alert alert--info", style: "margin-bottom: 12px;" }, [
          el("div", { className: "alert__title", text: "Примечание сверки" }),
          el("div", { text: selected.qBill1Note })
        ]));
      }

      detailCard.appendChild(el("dl", { className: "kv-list", style: "margin-bottom: 14px;" }, [
        el("dt", { text: "Зафиксировано (price_snapshot)" }),
        el("dd", { text: formatRub(selected.amountMinor) + " · " + selected.config }),
        el("dt", { text: "Резерв held_minor" }),
        el("dd", { text: selected.heldMinor ? formatRub(selected.heldMinor) + " (заморожен до решения)" : "0 ₽" }),
        el("dt", { text: "Способ и чек" }),
        el("dd", { text: selected.method + " · " + selected.proofFile }),
        el("dt", { text: "proof_sha256" }),
        el("dd", { className: "mono", text: selected.proofSha256 }),
        el("dt", { text: "Подача чека / срок" }),
        el("dd", { text: selected.proofSubmittedAt + " (срок: " + selected.expiresAt + ")" })
      ]));

      var skInput = el("input", {
        type: "text",
        className: "input mono",
        id: "settlement-key-input",
        value: selected.settlementKey,
        placeholder: "Например: bank_acc_1|UETR-99182736 или tron|tx_hash|0"
      });
      var skField = el("div", { className: "field", style: "margin-bottom: 12px;" }, [
        el("label", { className: "field__label", for: "settlement-key-input", text: "Ключ фактического поступления (settlement_key, 1-к-1)" }),
        skInput,
        el("span", { className: "field__hint", text: "UNIQUE(payment_channel, settlement_key) — одно поступление нельзя привязать ко второму счёту (409 DUPLICATE_PAYMENT_SETTLEMENT)." })
      ]);
      detailCard.appendChild(skField);

      var isFinal = selected.status === "PAID" || selected.status === "REJECTED" || selected.status === "DUPLICATE_INFLOW_LINKED";
      var btnConfirm = el("button", {
        type: "button",
        className: "btn btn--primary",
        disabled: isFinal,
        text: "Подтвердить оплату"
      });
      btnConfirm.addEventListener("click", function () {
        var val = skInput.value.trim();
        if (!val) {
          showToast("Укажите settlement_key для 1-к-1 привязки поступления.");
          skInput.focus();
          return;
        }
        selected.settlementKey = val;
        selected.status = "PAID";
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Подтверждён счёт " + selected.id + " (settlement_key: " + val + ")");
        showToast("Счёт " + selected.id + " подтверждён (PAID). Назначение исполнено по price_snapshot.");
        syncChrome();
        renderBilling();
      });

      var btnReject = el("button", {
        type: "button",
        className: "btn btn--danger",
        disabled: isFinal,
        text: "Отклонить"
      });
      btnReject.addEventListener("click", function () {
        openRejectInvoiceModal(selected);
      });

      var actRow = el("div", { className: "action-row" }, [btnConfirm, btnReject]);

      if (selected.possibleDuplicate && !isFinal) {
        var btnDup = el("button", {
          type: "button",
          className: "btn btn--secondary",
          text: "Пометить дублем выписки (DUPLICATE_INFLOW_LINKED)"
        });
        btnDup.addEventListener("click", function () {
          selected.status = "DUPLICATE_INFLOW_LINKED";
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Счёт " + selected.id + " помечен как DUPLICATE_INFLOW_LINKED (" + selected.possibleDuplicate.linkedInvoiceId + ")");
          showToast("Второе исполнение заблокировано: строка связана с " + selected.possibleDuplicate.linkedInvoiceId);
          syncChrome();
          renderBilling();
        });
        actRow.appendChild(btnDup);
      }

      detailCard.appendChild(actRow);
    }

    split.appendChild(detailCard);
    root.appendChild(split);
  }

  function openRejectInvoiceModal(invoice) {
    openModal("Отклонение счёта " + invoice.id, function (body) {
      var reasonInput = el("textarea", {
        className: "textarea",
        id: "reject-reason-input",
        placeholder: "Укажите обязательную причину отклонения (передаётся пользователю и в аудит)..."
      });
      var errMsg = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "alert alert--warn", text: "При отклонении после срока резерв held_minor возвращается на баланс. Отклонение выполняется только в веб-панели." }));
      body.appendChild(el("div", { className: "field" }, [
        el("label", { className: "field__label", for: "reject-reason-input", text: "Причина отклонения (обязательно)" }),
        reasonInput
      ]));
      body.appendChild(errMsg);

      var submitBtn = el("button", { type: "button", className: "btn btn--danger", text: "Отклонить счёт" });
      submitBtn.addEventListener("click", function () {
        var reason = reasonInput.value.trim();
        if (reason.length < 5) {
          errMsg.textContent = "Введите причину отклонения (минимум 5 символов).";
          errMsg.hidden = false;
          return;
        }
        invoice.status = "REJECTED";
        invoice.qBill1Note = "Отклонён администратором: " + reason;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Отклонён счёт " + invoice.id + " (причина: " + reason + ")");
        closeModal();
        showToast("Счёт " + invoice.id + " отклонён. Причина записана в аудит.");
        syncChrome();
        renderBilling();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [submitBtn, cancelBtn]));
    });
  }

  function openBalanceAdjustModal() {
    openModal("Ручная корректировка баланса", function (body) {
      body.appendChild(el("div", { className: "alert alert--warn" }, [
        el("div", { className: "alert__title", text: "Источник: MANUAL_ADMIN_ADJUSTMENT" }),
        el("div", { text: "Ручное начисление — не учитывается как реальное поступление денег в отчётах и сводке (§3.4, §4)." })
      ]));

      var userSel = el("select", { className: "select", id: "adj-user-select" });
      state.users.slice(0, 6).forEach(function (u) {
        userSel.appendChild(el("option", { value: u.id, text: u.id + " · " + u.email }));
      });
      var typeSel = el("select", { className: "select", id: "adj-type-select" }, [
        el("option", { value: "main", text: "Основной баланс (main_balance)" }),
        el("option", { value: "bonus", text: "Бонусный баланс (bonus_balance)" })
      ]);
      var amtInput = el("input", { type: "number", className: "input", id: "adj-amount-input", value: "500", placeholder: "Сумма в ₽ (можно отрицательную)" });
      var reasonInput = el("textarea", { className: "textarea", id: "adj-reason-input", placeholder: "Обязательная причина корректировки..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-user-select", text: "Пользователь" }), userSel]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-type-select", text: "Тип счёта баланса" }), typeSel]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-amount-input", text: "Сумма корректировки (₽)" }), amtInput]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-reason-input", text: "Причина (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var saveBtn = el("button", { type: "button", className: "btn btn--primary", text: "Применить корректировку" });
      saveBtn.addEventListener("click", function () {
        var reason = reasonInput.value.trim();
        var rub = Number(amtInput.value);
        if (!Number.isFinite(rub) || rub === 0) {
          errBox.textContent = "Укажите ненулевую сумму в рублях.";
          errBox.hidden = false;
          return;
        }
        if (reason.length < 5) {
          errBox.textContent = "Укажите обязательную причину корректировки (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        var target = state.users.find(function (u) { return u.id === userSel.value; });
        if (target) {
          if (typeSel.value === "main") {
            target.mainBalanceMinor = Math.max(0, target.mainBalanceMinor + Math.round(rub * 100));
          } else {
            target.bonusBalanceMinor = Math.max(0, target.bonusBalanceMinor + Math.round(rub * 100));
          }
        }
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Ручная корректировка " + typeSel.value + " для " + userSel.value + " на " + rub + " ₽ (MANUAL_ADMIN_ADJUSTMENT): " + reason);
        closeModal();
        showToast("Корректировка применена с пометкой «не реальное поступление денег».");
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  }

  /* ========================================================================
     TAB 3: ПОЛЬЗОВАТЕЛИ И ЛИЦЕНЗИИ (/admin/users и /admin/licenses)
     ======================================================================== */
  function renderUsers() {
    var root = document.getElementById("view-users");
    clearNode(root);

    // Поиск пользователей (ключ — только предикат поиска!)
    var searchCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Поиск пользователей" }),
          el("p", { className: "card__desc", text: "Инвариант §3.4: лицензионный ключ используется только как предикат поиска и никогда не отображается в таблице пользователей." })
        ])
      ])
    ]);

    var searchInput = el("input", {
      type: "search",
      className: "input",
      id: "user-search-input",
      value: state.userSearch,
      placeholder: "ID, email, @telegram или ключ (например PGF-2026-DEMO-9912)..."
    });
    var searchBtn = el("button", { type: "button", className: "btn btn--primary", text: "Найти" });
    var clearSearchBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Сбросить" });

    function applySearch() {
      state.userSearch = searchInput.value.trim();
      state.usersShown = KEYSET_LIMIT;
      renderUsers();
    }
    searchBtn.addEventListener("click", applySearch);
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") applySearch();
    });
    clearSearchBtn.addEventListener("click", function () {
      state.userSearch = "";
      renderUsers();
    });

    searchCard.appendChild(el("div", { className: "action-row" }, [
      el("div", { style: "flex: 1; min-width: 240px;" }, searchInput),
      searchBtn,
      clearSearchBtn
    ]));

    if (state.userSearch) {
      searchCard.appendChild(el("div", {
        className: "muted",
        style: "margin-top: 8px; font-size: 12.5px;",
        text: "Активный запрос: «" + state.userSearch + "»"
      }));
    }
    root.appendChild(searchCard);

    var qLower = state.userSearch.toLowerCase();
    var filteredUsers = state.users.filter(function (u) {
      if (!qLower) return true;
      var byKey = u.searchKeys.some(function (k) { return k.toLowerCase().indexOf(qLower) !== -1; });
      return u.id.toLowerCase().indexOf(qLower) !== -1 ||
        u.email.toLowerCase().indexOf(qLower) !== -1 ||
        u.telegram.toLowerCase().indexOf(qLower) !== -1 ||
        byKey;
    });

    var split = el("div", { className: "split-grid" + (state.mobileDetailOpen.users ? " is-detail-open" : "") });

    // Левая колонка: Таблица пользователей (без raw-ключей!)
    var usersCard = el("div", { className: "card split-list", id: "users-list-card" });
    var uTblWrap = el("div", { className: "table-wrap" });
    var uTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "ID" }),
        el("th", { text: "Email / Telegram" }),
        el("th", { text: "Роль" }),
        el("th", { text: "Статус / authEpoch" }),
        el("th", { text: "Баланс" })
      ]))
    ]);
    var uTbody = el("tbody");
    var visibleUsers = filteredUsers.slice(0, state.usersShown);
    visibleUsers.forEach(function (u) {
      var tr = el("tr", { className: u.id === state.selectedUserId ? "is-selected" : "" });
      var selBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm mono", text: u.id });
      selBtn.addEventListener("click", function () {
        state.selectedUserId = u.id;
        state.mobileDetailOpen.users = true;
        renderUsers();
      });

      var matchedByKeyOnly = qLower && u.searchKeys.some(function (k) { return k.toLowerCase().indexOf(qLower) !== -1; });
      var contactCol = el("td", null, [
        el("div", { text: u.email }),
        el("div", { className: "muted", style: "font-size: 12px;", text: u.telegram + (matchedByKeyOnly ? " · найдено по ключу (ключ скрыт)" : "") })
      ]);

      var stCls = u.cabinetStatus === "ACTIVE" ? "badge--ok" : "badge--err";
      tr.appendChild(el("td", null, selBtn));
      tr.appendChild(contactCol);
      tr.appendChild(el("td", null, el("span", { className: u.role === "ADMIN" ? "badge badge--plan" : "badge badge--neutral", text: u.role })));
      tr.appendChild(el("td", null, el("span", { className: "badge " + stCls, text: u.cabinetStatus + " · epoch:" + u.authEpoch })));
      tr.appendChild(el("td", { text: formatRub(u.mainBalanceMinor) + " / " + formatRub(u.bonusBalanceMinor) }));
      uTbody.appendChild(tr);
    });
    if (!visibleUsers.length) {
      uTbody.appendChild(el("tr", null, el("td", { colspan: "5", className: "muted", text: "Пользователи по запросу не найдены." })));
    }
    uTbl.appendChild(uTbody);
    uTblWrap.appendChild(uTbl);
    usersCard.appendChild(uTblWrap);

    var uPag = el("div", { className: "pagination-bar" }, [
      el("span", { text: "Показано " + visibleUsers.length + " из " + filteredUsers.length + " (limit=20)" })
    ]);
    if (filteredUsers.length > state.usersShown) {
      var uMore = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Показать ещё" });
      uMore.addEventListener("click", function () {
        state.usersShown += KEYSET_LIMIT;
        renderUsers();
      });
      uPag.appendChild(uMore);
    }
    usersCard.appendChild(uPag);
    split.appendChild(usersCard);

    // Правая колонка: Карточка пользователя (3 раздельные блокировки §13 + защита последнего ADMIN + сброс Q-TRIAL-1)
    var selUser = state.users.find(function (u) { return u.id === state.selectedUserId; }) || visibleUsers[0];
    var userDetail = el("div", { className: "card split-detail", id: "user-detail-card" });
    if (!selUser) {
      userDetail.appendChild(el("p", { className: "muted", text: "Выберите пользователя из таблицы." }));
    } else {
      var activeAdmins = state.users.filter(function (u) { return u.role === "ADMIN" && u.cabinetStatus === "ACTIVE"; }).length;
      var isLastActiveAdmin = selUser.role === "ADMIN" && selUser.cabinetStatus === "ACTIVE" && activeAdmins <= 1;

      var backToUserList = el("button", { type: "button", className: "btn btn--secondary btn--sm mobile-back-btn", text: "← Назад к списку" });
      backToUserList.addEventListener("click", function () {
        state.mobileDetailOpen.users = false;
        renderUsers();
      });

      userDetail.appendChild(el("div", { className: "card__head" }, [
        el("div", null, [
          el("h3", { className: "card__title", text: selUser.id + " · " + selUser.email }),
          el("p", { className: "card__desc", text: selUser.telegram + " · Регистрация: " + selUser.registeredAt })
        ]),
        el("div", { className: "action-row" }, [
          backToUserList,
          el("span", { className: "badge " + (selUser.cabinetStatus === "ACTIVE" ? "badge--ok" : "badge--err"), text: selUser.cabinetStatus })
        ])
      ]));

      if (isLastActiveAdmin) {
        userDetail.appendChild(el("div", { className: "alert alert--warn", style: "margin-bottom: 12px;" }, [
          el("div", { className: "alert__title", text: "Защита последнего активного ADMIN (§3.4)" }),
          el("div", { text: "Блокировка кабинета/аккаунта и снятие роли ADMIN для этого пользователя заблокированы." })
        ]));
      }

      if (selUser.trialRefusal) {
        userDetail.appendChild(el("div", { className: "alert alert--err", style: "margin-bottom: 12px;" }, [
          el("div", { className: "alert__title", text: "Отказ триала: " + selUser.trialRefusal + " (Q-TRIAL-1)" }),
          el("div", { text: "Повтор триала заблокирован по аккаунту и HWID. Доступен административный сброс с обязательной причиной." })
        ]));
      }

      userDetail.appendChild(el("dl", { className: "kv-list", style: "margin-bottom: 14px;" }, [
        el("dt", { text: "Роль / authEpoch" }),
        el("dd", { text: selUser.role + " · authEpoch = " + selUser.authEpoch }),
        el("dt", { text: "Основной / бонусный" }),
        el("dd", { text: formatRub(selUser.mainBalanceMinor) + " / " + formatRub(selUser.bonusBalanceMinor) }),
        el("dt", { text: "Статус триала" }),
        el("dd", { text: selUser.trialRefusal ? selUser.trialRefusal : "Отказов нет" })
      ]));

      userDetail.appendChild(el("h4", { style: "margin: 0 0 8px; font-size: 13.5px;", text: "Три раздельных действия блокировки (§13)" }));
      var b1 = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "1. Блокировка кабинета (authEpoch+1)" });
      var b2 = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "2. Блокировка конкретной лицензии" });
      var b3 = el("button", { type: "button", className: "btn btn--danger btn--sm", text: "3. Полная блокировка аккаунта + лицензий (authEpoch+1)" });

      b1.addEventListener("click", function () { openBlockModal(selUser, "cabinet", isLastActiveAdmin); });
      b2.addEventListener("click", function () { openBlockModal(selUser, "license", false); });
      b3.addEventListener("click", function () { openBlockModal(selUser, "full", isLastActiveAdmin); });

      var blockStack = el("div", { className: "action-stack", style: "margin-bottom: 12px;" }, [b1, b2, b3]);
      userDetail.appendChild(blockStack);

      if (selUser.trialRefusal) {
        var resetTrialBtn = el("button", { type: "button", className: "btn btn--warn btn--sm", text: "Сбросить отказ триала (Q-TRIAL-1)" });
        resetTrialBtn.addEventListener("click", function () { openResetTrialModal(selUser); });
        userDetail.appendChild(resetTrialBtn);
      }
    }
    split.appendChild(userDetail);
    root.appendChild(split);

    // Реестр и управление лицензиями (/admin/licenses)
    var licCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Реестр лицензий (/admin/licenses)" }),
          el("p", { className: "card__desc", text: "Мутации под Subscription FOR UPDATE · key-bearing ответы с Cache-Control: no-store · ключи не попадают в аудит" })
        ]),
        el("button", { type: "button", className: "btn btn--primary", id: "btn-issue-license", text: "Выдать лицензию вручную" })
      ])
    ]);
    licCard.querySelector("#btn-issue-license").addEventListener("click", openIssueLicenseModal);

    var lTblWrap = el("div", { className: "table-wrap" });
    var lTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "ID / Маска" }),
        el("th", { text: "Владелец" }),
        el("th", { text: "Модули" }),
        el("th", { text: "Статус / Срок" }),
        el("th", { text: "Отвязки (30 дн.)" }),
        el("th", { text: "Действия" })
      ]))
    ]);
    var lTbody = el("tbody");
    state.licenses.forEach(function (lic) {
      var btnExtend = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Продлить +30д" });
      btnExtend.addEventListener("click", function () {
        lic.periodEnd = "2027-01-30";
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Продлена лицензия " + lic.id + " (+30 дн.)");
        showToast("Лицензия " + lic.id + " продлена до " + lic.periodEnd);
        renderUsers();
      });

      var btnReissue = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Перевыпуск / отзыв" });
      btnReissue.addEventListener("click", function () {
        showToast("Ключ " + lic.id + " перевыпущен (Cache-Control: no-store, ключ не записан в аудит).");
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Перевыпуск ключа " + lic.id + " (raw-ключ не логируется)");
      });

      var btnUnbind = el("button", { type: "button", className: "btn btn--warn btn--sm", text: "Сброс отвязок" });
      btnUnbind.addEventListener("click", function () {
        lic.unbindsUsed = 0;
        lic.unbindsLimit = Math.max(3, lic.unbindsLimit);
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Сброшен счётчик отвязок для " + lic.id + " (лимит " + lic.unbindsLimit + "/30 дн.)");
        showToast("Лимит отвязок для " + lic.id + " сброшен (0/" + lic.unbindsLimit + " за 30 дн.).");
        renderUsers();
      });

      lTbody.appendChild(el("tr", null, [
        el("td", null, [el("div", { className: "mono", text: lic.id }), el("div", { className: "muted mono", style: "font-size: 12px;", text: lic.maskedKey })]),
        el("td", { text: lic.ownerEmail }),
        el("td", { text: lic.modules }),
        el("td", null, [el("span", { className: "badge " + (lic.status === "ACTIVE" ? "badge--ok" : "badge--err"), text: lic.status }), el("div", { className: "muted", style: "font-size: 12px;", text: "до " + lic.periodEnd })]),
        el("td", { text: lic.unbindsUsed + " / " + lic.unbindsLimit }),
        el("td", null, el("div", { className: "action-row" }, [btnExtend, btnReissue, btnUnbind]))
      ]));
    });
    lTbl.appendChild(lTbody);
    lTblWrap.appendChild(lTbl);
    licCard.appendChild(lTblWrap);
    root.appendChild(licCard);
  }

  function openBlockModal(user, kind, isLastActiveAdmin) {
    var titles = {
      cabinet: "1. Блокировка кабинета (" + user.id + ")",
      license: "2. Блокировка конкретной лицензии (" + user.id + ")",
      full: "3. Полная блокировка аккаунта со всеми лицензиями (" + user.id + ")"
    };
    openModal(titles[kind], function (body) {
      if (isLastActiveAdmin) {
        body.appendChild(el("div", { className: "alert alert--err" }, [
          el("div", { className: "alert__title", text: "409 LAST_ADMIN_PROTECTED" }),
          el("div", { text: "Нельзя заблокировать или снять права с последнего активного ADMIN (" + user.email + ")." })
        ]));
        var okBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        okBtn.addEventListener("click", closeModal);
        body.appendChild(okBtn);
        return;
      }

      if (kind === "license") {
        var userLics = state.licenses.filter(function (l) { return l.ownerId === user.id; });
        var licSel = el("select", { className: "select", id: "block-lic-select" });
        (userLics.length ? userLics : state.licenses.slice(0, 1)).forEach(function (l) {
          licSel.appendChild(el("option", { value: l.id, text: l.id + " (" + l.modules + ")" }));
        });
        body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "block-lic-select", text: "Лицензия к блокировке" }), licSel]));
      } else {
        body.appendChild(el("div", { className: "alert alert--info", text: "Будет выполнен немедленный инкремент authEpoch (" + user.authEpoch + " → " + (user.authEpoch + 1) + ") и запись в append-only аудит." }));
      }

      var reasonInput = el("textarea", { className: "textarea", id: "block-reason-input", placeholder: "Обязательная причина блокировки..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "block-reason-input", text: "Причина блокировки (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var applyBtn = el("button", { type: "button", className: "btn btn--danger", text: "Применить блокировку" });
      applyBtn.addEventListener("click", function () {
        var reason = reasonInput.value.trim();
        if (reason.length < 5) {
          errBox.textContent = "Укажите обязательную причину (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        if (kind === "cabinet") {
          user.cabinetStatus = "CABINET_BLOCKED";
          user.authEpoch += 1;
        } else if (kind === "full") {
          user.cabinetStatus = "FULL_ACCOUNT_BLOCKED";
          user.authEpoch += 1;
          state.licenses.forEach(function (l) {
            if (l.ownerId === user.id) l.status = "BLOCKED";
          });
        } else {
          var targetLicId = body.querySelector("#block-lic-select").value;
          var targetLic = state.licenses.find(function (l) { return l.id === targetLicId; });
          if (targetLic) targetLic.status = "BLOCKED";
        }
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Блокировка (" + kind + ") для " + user.id + ": " + reason);
        closeModal();
        showToast("Блокировка (" + kind + ") применена и записана в аудит.");
        renderUsers();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [applyBtn, cancelBtn]));
    });
  }

  function openResetTrialModal(user) {
    openModal("Сброс отказа триала Q-TRIAL-1 (" + user.id + ")", function (body) {
      body.appendChild(el("div", { className: "alert alert--info", text: "Сбрасывает постоянную блокировку после TRIAL_LOCAL_DATA_TOO_OLD для аккаунта и HWID." }));
      var reasonInput = el("textarea", { className: "textarea", id: "trial-reset-reason", placeholder: "Обязательная причина административного сброса..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "trial-reset-reason", text: "Причина сброса (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var btn = el("button", { type: "button", className: "btn btn--warn", text: "Сбросить отказ триала" });
      btn.addEventListener("click", function () {
        var r = reasonInput.value.trim();
        if (r.length < 5) {
          errBox.textContent = "Укажите обязательную причину сброса (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        user.trialRefusal = null;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Сброс отказа триала Q-TRIAL-1 для " + user.id + ": " + r);
        closeModal();
        showToast("Отказ триала для " + user.id + " сброшен.");
        renderUsers();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  }

  function openIssueLicenseModal() {
    openModal("Ручная выдача лицензии", function (body) {
      var userSel = el("select", { className: "select", id: "iss-user" });
      state.users.slice(0, 6).forEach(function (u) {
        userSel.appendChild(el("option", { value: u.id, text: u.id + " · " + u.email }));
      });
      var moduleChecks = [];
      var modWrap = el("div", { className: "action-stack" }, [
        el("span", { className: "field__label", text: "Модули (к базовому Desktop)" })
      ]);
      state.plan.modules.forEach(function (m) {
        if (m.mode === "DISABLED") return;
        var cb = el("input", { type: "checkbox", checked: m.mode === "INCLUDED" || m.code === "seo" });
        moduleChecks.push({ mod: m, cb: cb });
        modWrap.appendChild(el("label", { className: "action-row", style: "font-weight: 600; font-size: 13.5px;" }, [
          cb,
          el("span", { text: m.name + " (" + m.code + ")" + (m.mode === "INCLUDED" ? " · включён в тариф" : " · +" + m.priceMonthRub + " ₽/мес") })
        ]));
      });
      var daysInput = el("input", { type: "number", className: "input", id: "iss-days", value: "30" });
      var reasonInput = el("textarea", { className: "textarea", id: "iss-reason", placeholder: "Причина / ссылка на inbound_settlements..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "iss-user", text: "Пользователь" }), userSel]));
      body.appendChild(modWrap);
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "iss-days", text: "Срок действия (дней)" }), daysInput]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "iss-reason", text: "Основание выдачи (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var btn = el("button", { type: "button", className: "btn btn--primary", text: "Выдать лицензию" });
      btn.addEventListener("click", function () {
        var r = reasonInput.value.trim();
        if (r.length < 4) {
          errBox.textContent = "Укажите основание выдачи.";
          errBox.hidden = false;
          return;
        }
        var target = state.users.find(function (u) { return u.id === userSel.value; });
        var newId = "LIC-" + String(9013 + state.licenses.length);
        var chosenMods = ["Desktop"];
        moduleChecks.forEach(function (item) {
          if (item.cb.checked) chosenMods.push(item.mod.name);
        });
        state.licenses.unshift({
          id: newId,
          maskedKey: "PGF-••••-" + String(1000 + state.licenses.length),
          rawKeyForSearchOnly: "PGF-2026-MAN-" + String(1000 + state.licenses.length),
          ownerId: userSel.value,
          ownerEmail: target ? target.email : userSel.value,
          modules: chosenMods.join(" + "),
          status: "ACTIVE",
          periodEnd: "2026-12-30",
          unbindsUsed: 0,
          unbindsLimit: 3
        });
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Ручная выдача " + newId + " для " + userSel.value + ": " + r);
        closeModal();
        showToast("Лицензия " + newId + " выдана (Cache-Control: no-store).");
        renderUsers();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  }

  /* ========================================================================
     TAB 4: ТАРИФ И РЕЖИМЫ РАБОТЫ (/admin/plans и /admin/settings)
     ======================================================================== */
  function renderPlans() {
    var root = document.getElementById("view-plans");
    clearNode(root);

    var grid = el("div", { className: "two-col-grid" });

    // Левая колонка: Редактор единственного основного тарифа + настройки триала
    var planCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Основной платный тариф (/admin/plans)" }),
          el("p", { className: "card__desc", text: "При смене цены новый тариф не создаётся (§1); изменения не затрагивают оплаченные периоды и выставленные счета." })
        ]),
        el("span", { className: "badge badge--info", text: state.plan.history[0].version })
      ])
    ]);

    planCard.appendChild(el("div", { className: "alert alert--warn", style: "margin-bottom: 12px;" }, [
      el("div", { className: "alert__title", text: "Защита действующих счетов и подписок" }),
      el("div", { text: "Уже оплаченные периоды и выставленные ручные счета сохраняют свой зафиксированный price_snapshot." })
    ]));

    var nameInput = el("input", { type: "text", className: "input", id: "plan-name", value: state.plan.name });
    var priceMInput = el("input", { type: "number", className: "input", id: "plan-price-m", value: String(state.plan.priceMonthRub) });
    var priceYInput = el("input", { type: "number", className: "input", id: "plan-price-y", value: String(state.plan.priceYearRub) });
    var baseDevInput = el("input", { type: "number", className: "input", id: "plan-base-devices", min: "1", value: String(state.plan.baseDevices) });
    var extraDevInput = el("input", { type: "number", className: "input", id: "plan-extra-dev", value: String(state.plan.extraDeviceRub) });
    var trialDaysInput = el("input", { type: "number", className: "input", id: "plan-trial-days", value: String(state.plan.trialDays) });

    planCard.appendChild(el("div", { className: "action-stack" }, [
      el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-name", text: "Название тарифа" }), nameInput]),
      el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-price-m", text: "База 30 дн. (₽)" }), priceMInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-price-y", text: "База 365 дн. (₽)" }), priceYInput])
      ]),
      el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-base-devices", text: "Устройств в базовом тарифе (шт.)" }), baseDevInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-extra-dev", text: "Доп. устройство (₽/мес)" }), extraDevInput])
      ]),
      el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-trial-days", text: "Триал (дней, по умолчанию 14)" }), trialDaysInput]),
        el("div", { className: "field" }, [el("span", { className: "field__label", text: "Граница возраста БД триала" }), el("span", { className: "field__hint", text: state.plan.trialBoundaryRule })])
      ])
    ]));

    // Блок модулей тарифа (SEO, Browser AI и новые модули)
    var modHeader = el("div", { className: "card__head", style: "margin: 18px 0 8px;" }, [
      el("div", null, [
        el("h3", { className: "card__title", style: "font-size: 14.5px;", text: "Модули тарифа (цены и доступность)" }),
        el("p", { className: "card__desc", text: "Для каждого модуля задаётся режим и цена за 30/365 дн. Новый функциональный модуль также требует поддержки в devgpt и handshake." })
      ]),
      el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-add-module", text: "+ Добавить модуль" })
    ]);
    modHeader.querySelector("#btn-add-module").addEventListener("click", openAddModuleModal);
    planCard.appendChild(modHeader);

    var mWrap = el("div", { className: "table-wrap" });
    var mTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "Модуль" }),
        el("th", { text: "Режим" }),
        el("th", { text: "30 дн. (₽)" }),
        el("th", { text: "365 дн. (₽)" })
      ]))
    ]);
    var mBody = el("tbody");
    var modControls = [];
    state.plan.modules.forEach(function (m) {
      var modeSel = el("select", { className: "select", "aria-label": "Режим модуля " + m.name }, [
        el("option", { value: "INCLUDED", text: "Включён в базу" }),
        el("option", { value: "SEPARATE", text: "Отдельно (опция)" }),
        el("option", { value: "DISABLED", text: "Недоступен" })
      ]);
      modeSel.value = m.mode;

      var p30Input = el("input", {
        type: "number",
        className: "input",
        style: "min-width: 82px;",
        value: String(m.priceMonthRub),
        "aria-label": "Цена 30 дн. для " + m.name
      });
      var p365Input = el("input", {
        type: "number",
        className: "input",
        style: "min-width: 90px;",
        value: String(m.priceYearRub),
        "aria-label": "Цена 365 дн. для " + m.name
      });
      var p30Note = el("span", { className: "muted", style: "font-size: 12.5px;" });
      var p365Note = el("span", { className: "muted", style: "font-size: 12.5px;" });

      function syncPriceCells() {
        var mode = modeSel.value;
        var isSep = mode === "SEPARATE";
        p30Input.hidden = !isSep;
        p365Input.hidden = !isSep;
        p30Note.hidden = isSep;
        p365Note.hidden = isSep;
        var label = mode === "INCLUDED" ? "Входит в тариф" : "—";
        p30Note.textContent = label;
        p365Note.textContent = label;
      }
      syncPriceCells();
      modeSel.addEventListener("change", syncPriceCells);

      modControls.push({ mod: m, modeSel: modeSel, p30Input: p30Input, p365Input: p365Input });

      mBody.appendChild(el("tr", null, [
        el("td", null, [
          el("div", { style: "font-weight: 700;", text: m.name }),
          el("div", { className: "muted mono", style: "font-size: 11.5px;", text: m.code + (m.note ? " · " + m.note : "") })
        ]),
        el("td", null, modeSel),
        el("td", null, [p30Input, p30Note]),
        el("td", null, [p365Input, p365Note])
      ]));
    });
    mTbl.appendChild(mBody);
    mWrap.appendChild(mTbl);
    planCard.appendChild(mWrap);

    var savePlanBtn = el("button", { type: "button", className: "btn btn--primary", style: "margin-top: 14px;", text: "Сохранить новую версию тарифа" });
    savePlanBtn.addEventListener("click", function () {
      state.plan.name = nameInput.value.trim() || "Scenor Pro";
      state.plan.priceMonthRub = Number(priceMInput.value) || 1900;
      state.plan.priceYearRub = Number(priceYInput.value) || 19000;
      state.plan.baseDevices = Math.max(1, Number(baseDevInput.value) || 1);
      state.plan.extraDeviceRub = Number(extraDevInput.value) || 600;
      state.plan.trialDays = Number(trialDaysInput.value) || 14;
      var modSummaryParts = [];
      modControls.forEach(function (mc) {
        mc.mod.mode = mc.modeSel.value;
        mc.mod.priceMonthRub = Number(mc.p30Input.value) || 0;
        mc.mod.priceYearRub = Number(mc.p365Input.value) || 0;
        if (mc.mod.code === "seo") state.plan.seoMode = mc.mod.mode;
        modSummaryParts.push(mc.mod.code + ":" + mc.mod.mode + (mc.mod.mode === "SEPARATE" ? "(" + mc.mod.priceMonthRub + "/" + mc.mod.priceYearRub + "₽)" : ""));
      });
      var nextVer = "v1." + (4 + state.plan.history.length - 1);
      state.plan.history.unshift({
        version: nextVer,
        date: "30.11.2026 сейчас",
        author: "admin@scenor.ru",
        summary: "База (" + state.plan.baseDevices + " устр.): " + state.plan.priceMonthRub + "/" + state.plan.priceYearRub + " ₽ · " + modSummaryParts.join(", ") + " · Триал: " + state.plan.trialDays + " дн."
      });
      showToast("Сохранена версия " + nextVer + " единого тарифа. Действующие счета не изменены.");
      renderPlans();
    });
    planCard.appendChild(savePlanBtn);

    // Версионированная история
    planCard.appendChild(el("h3", { className: "card__title", style: "margin: 18px 0 8px; font-size: 14.5px;", text: "Версионированная история тарифа" }));
    var hWrap = el("div", { className: "table-wrap" });
    var hTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "Версия" }),
        el("th", { text: "Дата" }),
        el("th", { text: "Изменения" })
      ]))
    ]);
    var hBody = el("tbody");
    state.plan.history.forEach(function (h) {
      hBody.appendChild(el("tr", null, [
        el("td", { className: "mono", text: h.version }),
        el("td", { text: h.date }),
        el("td", { text: h.summary })
      ]));
    });
    hTbl.appendChild(hBody);
    hWrap.appendChild(hTbl);
    planCard.appendChild(hWrap);
    grid.appendChild(planCard);

    // Правая колонка: Независимые переключатели режимов (/admin/settings)
    var settingsCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Режимы работы панели (/admin/settings)" }),
          el("p", { className: "card__desc", text: "Независимые переключатели видимости, регистрации, продаж и техобслуживания (§3.1, §15)" })
        ])
      ])
    ]);

    var visSel = el("select", { className: "select", id: "set-visibility" }, [
      el("option", { value: "PUBLIC_WITH_PRICES", text: "PUBLIC_WITH_PRICES (публичная с ценами)" }),
      el("option", { value: "PUBLIC_PRICES_AUTH_ONLY", text: "PUBLIC_PRICES_AUTH_ONLY (цены после входа)" }),
      el("option", { value: "PRIVATE_AUTH_ONLY", text: "PRIVATE_AUTH_ONLY (закрытая, только вход)" })
    ]);
    visSel.value = state.settings.visibility;
    visSel.addEventListener("change", function () {
      state.settings.visibility = visSel.value;
      syncChrome();
      showToast("Видимость переключена: " + visSel.value);
    });

    var regSel = el("select", { className: "select", id: "set-registration" }, [
      el("option", { value: "OPEN", text: "OPEN (свободная регистрация)" }),
      el("option", { value: "INVITE_ONLY", text: "INVITE_ONLY (по приглашениям)" }),
      el("option", { value: "CLOSED", text: "CLOSED (регистрация закрыта)" })
    ]);
    regSel.value = state.settings.registration;
    regSel.addEventListener("change", function () {
      state.settings.registration = regSel.value;
      syncChrome();
      showToast("Регистрация переключена: " + regSel.value);
    });

    var salesBtn = el("button", {
      type: "button",
      className: state.settings.salesPaused ? "btn btn--warn btn--sm" : "btn btn--secondary btn--sm",
      text: state.settings.salesPaused ? "Включена (снять паузу)" : "Выключена (поставить паузу)"
    });
    salesBtn.addEventListener("click", function () {
      state.settings.salesPaused = !state.settings.salesPaused;
      syncChrome();
      renderPlans();
      showToast("SALES_PAUSED: " + (state.settings.salesPaused ? "ВКЛ" : "ВЫКЛ"));
    });

    var maintBtn = el("button", {
      type: "button",
      className: state.settings.maintenance ? "btn btn--danger btn--sm" : "btn btn--secondary btn--sm",
      text: state.settings.maintenance ? "Включён (выключить)" : "Выключен (включить)"
    });
    maintBtn.addEventListener("click", function () {
      state.settings.maintenance = !state.settings.maintenance;
      syncChrome();
      renderPlans();
      showToast("MAINTENANCE: " + (state.settings.maintenance ? "ВКЛ (/docs, /wiki и handshake работают)" : "ВЫКЛ"));
    });

    settingsCard.appendChild(el("div", { className: "action-stack" }, [
      el("div", { className: "field" }, [el("label", { className: "field__label", for: "set-visibility", text: "Режим видимости витрины" }), visSel]),
      el("div", { className: "field" }, [el("label", { className: "field__label", for: "set-registration", text: "Режим регистрации" }), regSel]),
      el("div", { className: "mode-row" }, [
        el("div", { className: "mode-row__info" }, [
          el("span", { className: "mode-row__title", text: "Пауза продаж (SALES_PAUSED)" }),
          el("span", { className: "mode-row__desc", text: "Останавливает новые покупки и выставление счетов, не затрагивая уже выданные лицензии." })
        ]),
        salesBtn
      ]),
      el("div", { className: "mode-row" }, [
        el("div", { className: "mode-row__info" }, [
          el("span", { className: "mode-row__title", text: "Режим техобслуживания (MAINTENANCE)" }),
          el("span", { className: "mode-row__desc", text: "Справка /docs, /wiki и POST /api/licenses/handshake действующих лицензий продолжают работать (§15)." })
        ]),
        maintBtn
      ])
    ]));

    settingsCard.appendChild(el("div", { className: "alert alert--info", style: "margin-top: 14px;" }, [
      el("div", { className: "alert__title", text: "Инвариант §15 при MAINTENANCE" }),
      el("div", { text: "Даже при включённом режиме техобслуживания разделы /docs, /wiki и desktop handshake не останавливаются." })
    ]));

    grid.appendChild(settingsCard);
    root.appendChild(grid);
  }

  function openAddModuleModal() {
    openModal("Добавить модуль к тарифу", function (body) {
      body.appendChild(el("div", { className: "alert alert--info" }, [
        el("div", { className: "alert__title", text: "Как работают модули в Scenor" }),
        el("div", { text: "Цены и доступность настраиваются здесь без правки кода. Чтобы новый функциональный модуль работал у клиента, его код также должен быть поддержан в devgpt и POST /api/licenses/handshake." })
      ]));

      var codeInput = el("input", { type: "text", className: "input mono", id: "mod-code", placeholder: "например: proxy_rotator" });
      var nameInput = el("input", { type: "text", className: "input", id: "mod-name", placeholder: "например: Ротатор прокси" });
      var modeSel = el("select", { className: "select", id: "mod-mode" }, [
        el("option", { value: "SEPARATE", text: "Отдельно (доп. опция)" }),
        el("option", { value: "INCLUDED", text: "Включён в базовый тариф" }),
        el("option", { value: "DISABLED", text: "Недоступен (черновик)" })
      ]);
      var p30Input = el("input", { type: "number", className: "input", id: "mod-p30", value: "900" });
      var p365Input = el("input", { type: "number", className: "input", id: "mod-p365", value: "9000" });
      var priceRow = el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "mod-p30", text: "Цена 30 дн. (₽)" }), p30Input]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "mod-p365", text: "Цена 365 дн. (₽)" }), p365Input])
      ]);
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      modeSel.addEventListener("change", function () {
        priceRow.hidden = modeSel.value !== "SEPARATE";
      });

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "mod-code", text: "Код модуля (entitlement key)" }), codeInput]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "mod-name", text: "Название модуля" }), nameInput]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "mod-mode", text: "Режим в тарифе" }), modeSel]));
      body.appendChild(priceRow);
      body.appendChild(errBox);

      var addBtn = el("button", { type: "button", className: "btn btn--primary", text: "Добавить модуль" });
      addBtn.addEventListener("click", function () {
        var code = codeInput.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
        var name = nameInput.value.trim();
        if (!code || name.length < 2) {
          errBox.textContent = "Укажите код и название модуля.";
          errBox.hidden = false;
          return;
        }
        if (state.plan.modules.some(function (m) { return m.code === code; })) {
          errBox.textContent = "Модуль с таким кодом уже существует.";
          errBox.hidden = false;
          return;
        }
        state.plan.modules.push({
          code: code,
          name: name,
          mode: modeSel.value,
          priceMonthRub: Number(p30Input.value) || 0,
          priceYearRub: Number(p365Input.value) || 0,
          note: "Добавлен в админке"
        });
        closeModal();
        showToast("Модуль «" + name + "» добавлен. Нажмите «Сохранить новую версию тарифа» для фиксации.");
        renderPlans();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [addBtn, cancelBtn]));
    });
  }

  function renderActiveTab() {
    syncChrome();
    if (state.tab === "overview") renderOverview();
    else if (state.tab === "billing") renderBilling();
    else if (state.tab === "users") renderUsers();
    else if (state.tab === "plans") renderPlans();
  }

  function switchTab(tabName) {
    if (!TAB_META[tabName]) tabName = "overview";
    state.tab = tabName;
    closeMobileSidebar();
    renderActiveTab();
  }

  function openMobileSidebar() {
    document.getElementById("app-sidebar").classList.add("is-open");
    document.getElementById("sidebar-backdrop").hidden = false;
  }

  function closeMobileSidebar() {
    document.getElementById("app-sidebar").classList.remove("is-open");
    document.getElementById("sidebar-backdrop").hidden = true;
  }

  function applyUrlParams() {
    var params = new URLSearchParams(window.location.search);
    var tabParam = params.get("tab");
    var stateParam = params.get("state");
    var qParam = params.get("q");
    var invParam = params.get("invoice");

    if (tabParam) {
      if (tabParam === "licenses") {
        state.tab = "users";
      } else if (tabParam === "settings") {
        state.tab = "plans";
      } else if (TAB_META[tabParam]) {
        state.tab = tabParam;
      } else {
        setGlobalAlert("warn", "Неизвестный раздел URL", "Параметр tab=«" + tabParam + "» не найден. Открыта сводка /admin.");
      }
    }

    if (stateParam && ["ready", "loading", "empty", "error"].indexOf(stateParam) !== -1) {
      state.viewState = stateParam;
    }

    if (qParam) {
      state.userSearch = qParam;
      if (!tabParam) state.tab = "users";
      setGlobalAlert("info", "Применён URL-поиск", "Параметр ?q=«" + qParam + "» выведен безопасно через textContent.");
    }

    if (invParam) {
      var found = state.invoices.find(function (i) { return i.id === invParam; });
      if (found) {
        state.selectedInvoiceId = found.id;
        if (!tabParam) state.tab = "billing";
      } else {
        setGlobalAlert("warn", "Счёт не найден", "Счёт ?invoice=«" + invParam + "» отсутствует в очереди.");
      }
    }
  }

  function bindEvents() {
    document.querySelectorAll(".nav-item[data-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        clearGlobalAlert();
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    document.querySelectorAll(".nav-item[data-stub-route]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var r = btn.getAttribute("data-stub-route");
        closeMobileSidebar();
        setGlobalAlert("info", "Срез 2 админки — " + r, "Раздел «" + r + "» входит в Срез 2 админки и не входит в Срез 1 (#642).");
      });
    });

    document.querySelectorAll(".demo-seg__btn[data-view-state]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.viewState = btn.getAttribute("data-view-state");
        renderActiveTab();
      });
    });

    document.getElementById("demo-scenario-select").addEventListener("change", function (e) {
      var sc = e.target.value;
      state.scenario = sc;
      clearGlobalAlert();
      if (sc === "duplicate_inflow") {
        state.selectedInvoiceId = "INV-2026-000141";
        state.mobileDetailOpen.billing = true;
        switchTab("billing");
      } else if (sc === "last_admin") {
        state.selectedUserId = "USR-0001";
        state.mobileDetailOpen.users = true;
        switchTab("users");
      } else if (sc === "trial_reset") {
        state.selectedUserId = "USR-0003";
        state.mobileDetailOpen.users = true;
        switchTab("users");
      } else {
        state.mobileDetailOpen.billing = false;
        state.mobileDetailOpen.users = false;
        switchTab("overview");
      }
    });

    document.getElementById("btn-test-xss").addEventListener("click", function () {
      var payload = "<img src=x onerror=alert(1)>";
      state.userSearch = payload;
      setGlobalAlert("info", "XSS-тест через textContent", "В поиск передан payload: " + payload);
      switchTab("users");
    });

    document.getElementById("btn-reset-demo").addEventListener("click", function () {
      state.viewState = "ready";
      state.userSearch = "";
      state.invoiceFilter = "ALL";
      clearGlobalAlert();
      try {
        window.history.replaceState({}, "", window.location.pathname);
      } catch (e) {}
      switchTab("overview");
      showToast("Состояние макета сброшено.");
    });

    document.getElementById("btn-retry-error").addEventListener("click", function () {
      state.viewState = "ready";
      try {
        var u = new URL(window.location.href);
        u.searchParams.delete("state");
        window.history.replaceState({}, "", u.toString());
      } catch (e) {}
      renderActiveTab();
    });

    document.getElementById("btn-empty-reset").addEventListener("click", function () {
      state.viewState = "ready";
      renderActiveTab();
    });

    document.getElementById("btn-open-sidebar").addEventListener("click", openMobileSidebar);
    document.getElementById("btn-close-sidebar").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);
    document.getElementById("btn-close-modal").addEventListener("click", closeModal);
    document.getElementById("admin-modal-backdrop").addEventListener("click", function (e) {
      if (e.target.id === "admin-modal-backdrop") closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeModal();
        closeMobileSidebar();
      }
    });
  }

  applyUrlParams();
  bindEvents();
  renderActiveTab();
})();
