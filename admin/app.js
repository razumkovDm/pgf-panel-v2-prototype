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
      subtitle: "Оперативные показатели, контроль очереди счетов и журнал сессии"
    },
    billing: {
      route: "/admin/billing",
      title: "Счета и оплаты",
      subtitle: "Очередь ручных счетов, сверка 1-к-1 (settlement_key), балансы и способы оплаты"
    },
    users: {
      route: "/admin/users",
      title: "Пользователи",
      subtitle: "Поиск (ключ скрыт в таблице), 3 вида блокировок (§13), лицензии пользователя и сброс триала"
    },
    licenses: {
      route: "/admin/licenses",
      title: "Лицензии",
      subtitle: "Реестр лицензий, ручная выдача, продление, перевыпуск (no-store) и сброс отвязок"
    },
    plans: {
      route: "/admin/plans",
      title: "Тариф и триал",
      subtitle: "Единственный основной тариф (§1), модули, живой калькулятор и версионированная история"
    },
    settings: {
      route: "/admin/settings",
      title: "Режимы работы панели",
      subtitle: "Видимость витрины, регистрация, пауза продаж и техобслуживание (§3.1, §15)"
    }
  };

  var VISIBILITY_LABELS = {
    PUBLIC_WITH_PRICES: "Публичная с ценами",
    PUBLIC_PRICES_AUTH_ONLY: "Цены после входа",
    PRIVATE_AUTH_ONLY: "Закрытая (только вход)"
  };

  var REGISTRATION_LABELS = {
    OPEN: "Свободная регистрация",
    INVITE_ONLY: "По приглашениям",
    CLOSED: "Регистрация закрыта"
  };

  var USER_STATUS_META = {
    ACTIVE: { label: "Активен", cls: "badge--ok" },
    CABINET_BLOCKED: { label: "Кабинет забл.", cls: "badge--warn" },
    FULL_ACCOUNT_BLOCKED: { label: "Полная блок.", cls: "badge--err" }
  };

  var LICENSE_STATUS_META = {
    ACTIVE: { label: "Активна", cls: "badge--ok" },
    BLOCKED: { label: "Заблокирована", cls: "badge--err" },
    TRIAL_BLOCKED: { label: "Отказ триала", cls: "badge--warn" }
  };

  var INVOICE_STATUS_META = {
    UNDER_REVIEW: { short: "На проверке", label: "На проверке (UNDER_REVIEW)", cls: "badge--warn" },
    LATE_PAYMENT_REVIEW: { short: "Поздняя оплата", label: "Поздняя оплата (LATE_PAYMENT_REVIEW)", cls: "badge--warn" },
    UNDERPAID_REVIEW: { short: "Недоплата", label: "Недоплата (UNDERPAID_REVIEW)", cls: "badge--err" },
    OVERPAID_REVIEW: { short: "Переплата", label: "Переплата (OVERPAID_REVIEW)", cls: "badge--info" },
    DUPLICATE_PROOF_DETECTED: { short: "Дубль чека", label: "Дубль чека (DUPLICATE_PROOF_DETECTED)", cls: "badge--err" },
    PAID: { short: "Подтверждён", label: "Подтверждён (PAID)", cls: "badge--ok" },
    CREDITED_TO_BALANCE: { short: "Зачтён на баланс", label: "Зачтён на баланс (CREDITED_TO_BALANCE)", cls: "badge--info" },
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

  function formatRubPlain(rub) {
    return Math.round(rub).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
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
        expiresAt: "2026-12-01 04:55 UTC",
        proofSubmittedAt: "2026-11-30 05:02 UTC",
        userEmail: "ivan.petrov@example.ru",
        userId: "USR-0002",
        amountMinor: 590000,
        actualMinor: 590000,
        heldMinor: 50000,
        config: "Scenor Pro · 365 дн. · 3 устр. · SEO-модуль",
        status: "UNDER_REVIEW",
        method: "Банковский перевод (СБП)",
        proofFile: "receipt_sber_3011.pdf",
        proofSha256: "8f3b219c4d8a10e2f7a199b04c11a8d2c91a",
        settlementKey: "",
        possibleDuplicate: null,
        qBill1Note: "Чек подан до истечения срока; цена и резерв held_minor заморожены."
      },
      {
        id: "INV-2026-000141",
        uuid: "8a12f001-0001-4000-8000-000000000141",
        createdAt: "2026-11-30T03:40:00.141000Z",
        expiresAt: "2026-12-01 03:40 UTC",
        proofSubmittedAt: "2026-11-30 04:12 UTC",
        userEmail: "dmitry.k@example.ru",
        userId: "USR-0004",
        amountMinor: 590000,
        actualMinor: 590000,
        heldMinor: 0,
        config: "Scenor Pro · 365 дн. · 3 устр. · SEO-модуль",
        status: "UNDER_REVIEW",
        method: "Банковский перевод (выписка без внешнего ID)",
        proofFile: "sber_statement_crop.png",
        proofSha256: "3e19a01b77c201ff88901234abcd5678ef01",
        settlementKey: "bank_sber_1|2026-11-29|590000|RUB|40817***8821|line-412",
        possibleDuplicate: {
          linkedInvoiceId: "INV-2026-000138",
          reason: "Совпадение суммы 5 900 ₽, валюты RUB, даты валютирования (29.11) и плательщика 40817***8821 в выписке без внешнего ID."
        },
        qBill1Note: ""
      },
      {
        id: "INV-2026-000140",
        uuid: "8a12f001-0001-4000-8000-000000000140",
        createdAt: "2026-11-29T22:15:00.140000Z",
        expiresAt: "2026-11-30 22:15 UTC",
        proofSubmittedAt: "2026-11-30 23:05 UTC",
        userEmail: "sergey.v@example.ru",
        userId: "USR-0005",
        amountMinor: 290000,
        actualMinor: 290000,
        heldMinor: 0,
        config: "Scenor Pro · 90 дн. · 2 устр. · без SEO",
        status: "LATE_PAYMENT_REVIEW",
        method: "Банковский перевод",
        proofFile: "late_transfer_check.jpg",
        proofSha256: "7c44d12a9910e43b21098765fedcba432100",
        settlementKey: "",
        possibleDuplicate: null,
        qBill1Note: "Чек подан после срока оплаты — автоматического исполнения по старой цене нет."
      },
      {
        id: "INV-2026-000139",
        uuid: "8a12f001-0001-4000-8000-000000000139",
        createdAt: "2026-11-29T20:10:00.139000Z",
        expiresAt: "2026-11-30 20:10 UTC",
        proofSubmittedAt: "2026-11-29 20:45 UTC",
        userEmail: "anna.m@example.ru",
        userId: "USR-0006",
        amountMinor: 390000,
        actualMinor: 365000,
        heldMinor: 0,
        config: "Scenor Pro · 180 дн. · 2 устр. · SEO-модуль",
        status: "UNDERPAID_REVIEW",
        method: "Криптовалюта (USDT TRC20)",
        proofFile: "tronscan_tx_3650.png",
        proofSha256: "11223344556677889900aabbccddeeff1122",
        settlementKey: "tron|9a8b7c6d5e4f3a2b1c0d|0",
        possibleDuplicate: null,
        qBill1Note: "Фактически поступило 3 650 ₽ вместо 3 900 ₽ (недоплата 250 ₽). Лицензия не выдаётся до итогового решения."
      },
      {
        id: "INV-2026-000137",
        uuid: "8a12f001-0001-4000-8000-000000000137",
        createdAt: "2026-11-29T18:30:00.137000Z",
        expiresAt: "2026-11-30 18:30 UTC",
        proofSubmittedAt: "2026-11-29 19:01 UTC",
        userEmail: "nikita.b@example.ru",
        userId: "USR-0007",
        amountMinor: 190000,
        actualMinor: 250000,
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
        expiresAt: "2026-11-30 16:12 UTC",
        proofSubmittedAt: "2026-11-29 16:40 UTC",
        userEmail: "elena.r@example.ru",
        userId: "USR-0008",
        amountMinor: 590000,
        actualMinor: 590000,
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
      var amt = i % 2 === 0 ? 590000 : 190000;
      base.push({
        id: "INV-2026-000" + i,
        uuid: "8a12f001-0001-4000-8000-000000000" + i,
        createdAt: "2026-11-" + day + "T" + hr + ":05:00.000" + i + "Z",
        expiresAt: "2026-11-30 " + hr + ":05 UTC",
        proofSubmittedAt: "2026-11-" + day + " " + hr + ":22 UTC",
        userEmail: "client" + i + "@example.ru",
        userId: "USR-00" + (10 + (135 - i)),
        amountMinor: amt,
        actualMinor: st === "UNDERPAID_REVIEW" ? amt - 20000 : (st === "OVERPAID_REVIEW" ? amt + 30000 : amt),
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
        unbindsLimit: 3,
        devices: [
          { id: "DEV-101", name: "WORKSTATION-WIN11", hwid: "hwid:8a2f...c910", lastSeen: "30.11 05:10 UTC" },
          { id: "DEV-102", name: "LAPTOP-OFFICE", hwid: "hwid:4b11...e224", lastSeen: "29.11 19:44 UTC" }
        ]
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
        unbindsLimit: 3,
        devices: [
          { id: "DEV-103", name: "HOME-PC-01", hwid: "hwid:99c1...a012", lastSeen: "30.11 04:20 UTC" }
        ]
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
        unbindsLimit: 3,
        devices: [
          { id: "DEV-104", name: "SEO-SERVER-02", hwid: "hwid:33fa...7781", lastSeen: "30.11 05:00 UTC" }
        ]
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
        unbindsLimit: 0,
        devices: []
      }
    ];
  }

  function buildPaymentMethods() {
    return [
      {
        id: "pm-bank-sbp",
        name: "Банковский перевод (СБП / карта)",
        channel: "BANK_TRANSFER",
        enabled: true,
        requisites: "СБП +7 (900) 000-11-22 · Получатель: ИП Сценор · Назначение: код счёта PGF-...",
        minRub: 500,
        maxRub: 150000,
        feePct: 0,
        roles: "USER, RESELLER"
      },
      {
        id: "pm-usdt-trc20",
        name: "Криптовалюта (USDT TRC20)",
        channel: "CRYPTO",
        enabled: true,
        requisites: "Сеть: TRON (TRC20) · Адрес: TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE",
        minRub: 1000,
        maxRub: 500000,
        feePct: 1,
        roles: "USER, RESELLER"
      },
      {
        id: "pm-manual-invoice",
        name: "Счёт по реквизитам (юрлица / реселлеры)",
        channel: "MANUAL_INVOICE",
        enabled: false,
        requisites: "Р/с 40802810000000000123 · БИК 044525974",
        minRub: 5000,
        maxRub: 1000000,
        feePct: 0,
        roles: "RESELLER"
      }
    ];
  }

  var state = {
    tab: "overview",
    billingSubTab: "queue",
    paymentMethodsTab: "manual",
    viewState: "ready",
    scenario: "default",
    invoices: buildInitialInvoices(),
    invoiceFilter: "ALL",
    invoiceSearch: "",
    invoicesShown: KEYSET_LIMIT,
    selectedInvoiceId: "INV-2026-000142",
    mobileDetailOpen: { billing: false, users: false },
    paymentMethods: buildPaymentMethods(),
    users: buildInitialUsers(),
    userSearch: "",
    userFilter: "ALL",
    usersShown: KEYSET_LIMIT,
    selectedUserId: "USR-0002",
    licenses: buildInitialLicenses(),
    licenseSearch: "",
    licenseFilter: "ALL",
    plan: {
      name: "Scenor Pro",
      description: "Единый основной тариф desktop-клиента Scenor с гибким числом устройств и подключаемыми модулями.",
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
        { version: "v1.4", date: "2026-11-20 14:10", author: "admin@scenor.ru", summary: "База (1 устр.): 1 900/19 000 ₽ · SEO: отдельно (700/7 000 ₽)" },
        { version: "v1.3", date: "2026-10-05 09:30", author: "admin@scenor.ru", summary: "База (1 устр.): 1 700/17 000 ₽ · SEO: включён" }
      ]
    },
    calcPreview: {
      period: "30",
      devices: 2,
      selectedModules: { seo: true }
    },
    plansSubTab: "plan",
    discounts: {
      referralPct: 10,
      promos: [
        { code: "WELCOME15", discountPct: 15, expiresAt: "2026-12-31", uses: "18 / 100", active: true },
        { code: "YEARLY20", discountPct: 20, expiresAt: "2026-12-15", uses: "7 / 50", active: true }
      ]
    },
    settings: {
      visibility: "PUBLIC_WITH_PRICES",
      registration: "OPEN",
      salesPaused: false,
      maintenance: false,
      invoiceTtlHours: 24
    },
    invites: [
      { code: "SCENOR-INV-8F3A", uses: "1 / 5", createdBy: "admin@scenor.ru", active: true },
      { code: "SCENOR-INV-2D9C", uses: "0 / 1", createdBy: "admin@scenor.ru", active: true }
    ],
    confirmedSettlements: {
      "bank_sber_1|2026-11-29|590000|rub|40817***8821|line-412": "INV-2026-000138"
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
      return inv.status !== "PAID" &&
        inv.status !== "CREDITED_TO_BALANCE" &&
        inv.status !== "REJECTED" &&
        inv.status !== "DUPLICATE_INFLOW_LINKED";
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

    var visLabel = VISIBILITY_LABELS[state.settings.visibility] || state.settings.visibility;
    var modeBadge = document.getElementById("topbar-mode-badge");
    modeBadge.textContent = visLabel +
      (state.settings.salesPaused ? " · Продажи на паузе" : "") +
      (state.settings.maintenance ? " · Техобслуживание ВКЛ" : " · Обслуживание выкл");
    modeBadge.className = "badge " + (state.settings.maintenance ? "badge--err" : (state.settings.salesPaused ? "badge--warn" : "badge--info"));

    // Глобальный баннер при включённом обслуживании / паузе продаж
    var banner = document.getElementById("global-mode-banner");
    var bannerText = document.getElementById("global-mode-banner-text");
    if (state.settings.maintenance || state.settings.salesPaused) {
      var parts = [];
      if (state.settings.maintenance) parts.push("Включён режим техобслуживания (MAINTENANCE) — /docs, /wiki и handshake продолжают работать");
      if (state.settings.salesPaused) parts.push("Продажи поставлены на паузу (SALES_PAUSED)");
      bannerText.textContent = parts.join(" · ");
      banner.className = "global-mode-banner" + (state.settings.maintenance ? " global-mode-banner--err" : "");
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }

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

    ["overview", "billing", "users", "licenses", "plans", "settings"].forEach(function (t) {
      document.getElementById("view-" + t).hidden = state.tab !== t;
    });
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
        el("span", { className: "kpi-card__hint", text: "Триал: " + state.plan.trialDays + " дн. · Desktop + модули" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Очередь ручных счетов" }),
        el("span", { className: "kpi-card__value", text: pendingCount + " к проверке" }),
        el("span", { className: "kpi-card__hint", text: "На проверке и разбор отклонений" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Открытые тикеты / споры" }),
        el("span", { className: "kpi-card__value", text: "5 / 1" }),
        el("span", { className: "kpi-card__hint", text: "Детальный разбор — в Срезе 2 (/admin/tickets)" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-card__label", text: "Режим работы панели" }),
        el("span", { className: "kpi-card__value", text: state.settings.maintenance ? "Обслуживание" : "Штатный" }),
        el("span", { className: "kpi-card__hint", text: (VISIBILITY_LABELS[state.settings.visibility] || "") + " · " + (REGISTRATION_LABELS[state.settings.registration] || "") })
      ])
    ]);
    root.appendChild(kpiGrid);

    var twoCol = el("div", { className: "two-col-grid" });

    var quickCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Быстрые действия ADMIN" }),
          el("p", { className: "card__desc", text: "Подтверждение оплат выполняется только в авторизованной веб-панели (§5.1)" })
        ]),
        el("span", { className: "badge badge--ok", text: "2FA Telegram активна" })
      ]),
      el("div", { className: "action-row" }, [
        el("button", { type: "button", className: "btn btn--primary", text: "Проверить счета (" + pendingCount + ")" }),
        el("button", { type: "button", className: "btn btn--secondary", text: "Найти пользователя / ключ" }),
        el("button", { type: "button", className: "btn btn--secondary", text: "Выдать лицензию" }),
        el("button", { type: "button", className: "btn btn--secondary", text: "Тариф и модули" })
      ])
    ]);
    var qBtns = quickCard.querySelectorAll("button");
    qBtns[0].addEventListener("click", function () { switchTab("billing"); });
    qBtns[1].addEventListener("click", function () { switchTab("users"); });
    qBtns[2].addEventListener("click", function () { openIssueLicenseModal(); });
    qBtns[3].addEventListener("click", function () { switchTab("plans"); });
    twoCol.appendChild(quickCard);

    var backupCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Состояние инфраструктуры и бэкапа" }),
          el("p", { className: "card__desc", text: "Последняя проверка чистой БД V2" })
        ]),
        el("span", { className: "badge badge--ok", text: "Проверено" })
      ]),
      el("dl", { className: "kv-list" }, [
        el("dt", { text: "Последний бэкап" }),
        el("dd", { text: "30.11.2026 04:00 UTC · 142 МБ" }),
        el("dt", { text: "Проверка восстановления" }),
        el("dd", { text: "Автоматический restore-тест: PASS" }),
        el("dt", { text: "Суммарный баланс" }),
        el("dd", { text: "Основной: 184 500 ₽ · Бонусный: 21 300 ₽" }),
        el("dt", { text: "Handshake API" }),
        el("dd", { text: "Активен (работает и в режиме техобслуживания)" })
      ])
    ]);
    twoCol.appendChild(backupCard);
    root.appendChild(twoCol);

    // Превью очереди счетов
    var previewCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Ближайшие счета на проверке (5 из " + pendingCount + ")" }),
          el("p", { className: "card__desc", text: "Нажмите на строку или кнопку «Сверить», чтобы перейти к карточке счёта" })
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
      var stMeta = INVOICE_STATUS_META[inv.status] || { short: inv.status, label: inv.status, cls: "badge--neutral" };
      var openBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Сверить" });
      function goInvoice() {
        state.selectedInvoiceId = inv.id;
        state.billingSubTab = "queue";
        state.mobileDetailOpen.billing = true;
        switchTab("billing");
      }
      openBtn.addEventListener("click", function (e) { e.stopPropagation(); goInvoice(); });
      var tr = el("tr", { className: "is-clickable" }, [
        el("td", null, el("span", { className: "id-chip", text: inv.id })),
        el("td", { text: inv.userEmail }),
        el("td", { className: "nowrap", text: formatRub(inv.amountMinor) }),
        el("td", null, el("span", { className: "badge " + stMeta.cls, title: inv.status, text: stMeta.short || stMeta.label })),
        el("td", null, openBtn)
      ]);
      tr.addEventListener("click", goInvoice);
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tblWrap.appendChild(tbl);
    previewCard.appendChild(tblWrap);
    root.appendChild(previewCard);

    // Лента последних действий сессии (#13)
    var auditCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Последние действия (аудит сессии)" }),
          el("p", { className: "card__desc", text: "Записи append-only журнала аудита (полный поиск — в Срезе 2 /admin/audit)" })
        ])
      ])
    ]);
    var auditUl = el("ul", { className: "audit-list" });
    state.auditLog.slice(0, 6).forEach(function (entry) {
      auditUl.appendChild(el("li", { text: entry }));
    });
    auditCard.appendChild(auditUl);
    root.appendChild(auditCard);
  }

  /* ========================================================================
     TAB 2: СЧЕТА И ОПЛАТЫ (/admin/billing)
     ======================================================================== */
  function renderBilling() {
    var root = document.getElementById("view-billing");
    clearNode(root);

    // Подвкладки: Очередь счетов | Способы оплаты (#7)
    var subtabs = el("div", { className: "subtabs", role: "tablist", "aria-label": "Подразделы биллинга" });
    var tabQueue = el("button", {
      type: "button",
      className: "subtab-btn",
      role: "tab",
      "aria-selected": state.billingSubTab === "queue" ? "true" : "false",
      text: "Очередь счетов (" + countPendingReviews() + ")"
    });
    var tabMethods = el("button", {
      type: "button",
      className: "subtab-btn",
      role: "tab",
      "aria-selected": state.billingSubTab === "methods" ? "true" : "false",
      text: "Способы оплаты (" + state.paymentMethods.filter(function (m) { return m.enabled; }).length + ")"
    });
    tabQueue.addEventListener("click", function () { state.billingSubTab = "queue"; renderBilling(); });
    tabMethods.addEventListener("click", function () { state.billingSubTab = "methods"; renderBilling(); });
    subtabs.appendChild(tabQueue);
    subtabs.appendChild(tabMethods);
    root.appendChild(subtabs);

    if (state.billingSubTab === "methods") {
      renderPaymentMethods(root);
      return;
    }

    // Верхняя карточка: поиск + фильтры + корректировка баланса
    var topCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Очередь ручных счетов" }),
          el("p", { className: "card__desc", text: "Сверка 1-к-1 (settlement_key) и защита от повторного зачёта одного поступления (§5.1)" })
        ]),
        el("button", { type: "button", className: "btn btn--warn", id: "btn-open-balance-modal", text: "Ручная корректировка баланса" })
      ])
    ]);
    topCard.querySelector("#btn-open-balance-modal").addEventListener("click", function () { openBalanceAdjustModal(); });

    // Поиск по счетам (#10)
    var invSearchInput = el("input", {
      type: "search",
      className: "input",
      id: "billing-search-input",
      value: state.invoiceSearch,
      placeholder: "Поиск по номеру счёта, email или settlement_key..."
    });
    var invSearchBtn = el("button", { type: "button", className: "btn btn--primary btn--sm", text: "Найти" });
    var invClearBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Сбросить" });
    function applyInvSearch() {
      state.invoiceSearch = invSearchInput.value.trim();
      state.invoicesShown = KEYSET_LIMIT;
      renderBilling();
    }
    invSearchBtn.addEventListener("click", applyInvSearch);
    invSearchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applyInvSearch(); });
    invClearBtn.addEventListener("click", function () { state.invoiceSearch = ""; renderBilling(); });

    topCard.appendChild(el("div", { className: "action-row", style: "margin-bottom: 12px;" }, [
      el("div", { style: "flex: 1; min-width: 220px;" }, invSearchInput),
      invSearchBtn,
      invClearBtn
    ]));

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

    var qInv = state.invoiceSearch.toLowerCase();
    var filtered = state.invoices.filter(function (inv) {
      if (state.invoiceFilter !== "ALL" && inv.status !== state.invoiceFilter) return false;
      if (!qInv) return true;
      return inv.id.toLowerCase().indexOf(qInv) !== -1 ||
        inv.userEmail.toLowerCase().indexOf(qInv) !== -1 ||
        inv.settlementKey.toLowerCase().indexOf(qInv) !== -1;
    });

    var visible = filtered.slice(0, state.invoicesShown);
    var hasMore = filtered.length > state.invoicesShown;
    var lastItem = visible.length ? visible[visible.length - 1] : null;
    var nextCursor = hasMore && lastItem ? encodeCursor(lastItem.createdAt, lastItem.uuid) : null;

    var split = el("div", { className: "split-grid" + (state.mobileDetailOpen.billing ? " is-detail-open" : "") });

    // Левая колонка: таблица счетов (клик по всей строке!)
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
      var tr = el("tr", { className: "is-clickable" + (inv.id === state.selectedInvoiceId ? " is-selected" : "") });
      function selectInv() {
        state.selectedInvoiceId = inv.id;
        state.mobileDetailOpen.billing = true;
        renderBilling();
      }
      tr.addEventListener("click", selectInv);
      var selBtn = el("button", { type: "button", className: "id-chip", text: inv.id });
      selBtn.addEventListener("click", function (e) { e.stopPropagation(); selectInv(); });
      tr.appendChild(el("td", null, selBtn));
      tr.appendChild(el("td", { text: inv.userEmail }));
      tr.appendChild(el("td", { className: "nowrap", text: formatRub(inv.amountMinor) }));
      tr.appendChild(el("td", null, el("span", { className: "badge " + stMeta.cls, title: inv.status, text: stMeta.short || stMeta.label })));
      tbody.appendChild(tr);
    });
    if (!visible.length) {
      tbody.appendChild(el("tr", null, el("td", { colspan: "4", className: "muted", text: "Счета по выбранным условиям не найдены." })));
    }
    tbl.appendChild(tbody);
    tblWrap.appendChild(tbl);
    listCard.appendChild(tblWrap);

    var pagBar = el("div", { className: "pagination-bar" }, [
      el("span", {
        title: "Keyset v2 · limit=20 · nextCursor: " + (nextCursor || "null"),
        text: "Показано " + visible.length + " из " + filtered.length + (hasMore ? " (по 20 на страницу)" : " · конец списка")
      })
    ]);
    if (hasMore) {
      var moreBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Показать ещё 20" });
      moreBtn.addEventListener("click", function () {
        state.invoicesShown += KEYSET_LIMIT;
        renderBilling();
      });
      pagBar.appendChild(moreBtn);
    }
    listCard.appendChild(pagBar);
    split.appendChild(listCard);

    // Правая колонка: Карточка сверки выбранного счёта (sticky на десктопе)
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
          el("p", { className: "card__desc", text: "Подтверждение и отклонение — только в веб-панели (§5.1)" })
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

      var openReceiptBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Открыть чек" });
      openReceiptBtn.addEventListener("click", function () { openReceiptPreviewModal(selected); });

      detailCard.appendChild(el("dl", { className: "kv-list", style: "margin-bottom: 14px;" }, [
        el("dt", { text: "Зафиксировано" }),
        el("dd", { text: formatRub(selected.amountMinor) + " · " + selected.config }),
        el("dt", { text: "Фактически пришло" }),
        el("dd", { text: formatRub(selected.actualMinor || selected.amountMinor) }),
        el("dt", { text: "Резерв баланса" }),
        el("dd", { text: selected.heldMinor ? formatRub(selected.heldMinor) + " (held_minor заморожен)" : "0 ₽" }),
        el("dt", { text: "Способ и чек" }),
        el("dd", null, el("div", { className: "action-row" }, [el("span", { text: selected.method + " · " + selected.proofFile }), openReceiptBtn])),
        el("dt", { text: "Подача / срок" }),
        el("dd", { text: selected.proofSubmittedAt + " (до " + selected.expiresAt + ")" })
      ]));

      var skInput = el("input", {
        type: "text",
        className: "input mono",
        id: "settlement-key-input",
        value: selected.settlementKey,
        placeholder: "Например: bank_acc_1|UETR-99182736 или tron|tx_hash|0"
      });
      detailCard.appendChild(el("div", { className: "field", style: "margin-bottom: 12px;" }, [
        el("label", { className: "field__label", for: "settlement-key-input", text: "Ключ фактического поступления (settlement_key, 1-к-1)" }),
        skInput,
        el("span", { className: "field__hint", text: "Одно поступление нельзя привязать ко второму счёту (UNIQUE settlement_key → 409 DUPLICATE_PAYMENT_SETTLEMENT)." })
      ]));

      var skErrBox = el("div", { className: "alert alert--err", id: "settlement-error", hidden: true, style: "margin-bottom: 12px;" });
      detailCard.appendChild(skErrBox);

      var isFinal = selected.status === "PAID" ||
        selected.status === "CREDITED_TO_BALANCE" ||
        selected.status === "REJECTED" ||
        selected.status === "DUPLICATE_INFLOW_LINKED";

      function findDuplicateSettlementOwner(rawKey, currentInvoiceId) {
        var norm = rawKey.trim().toLowerCase();
        if (!norm) return null;
        if (state.confirmedSettlements[norm] && state.confirmedSettlements[norm] !== currentInvoiceId) {
          return state.confirmedSettlements[norm];
        }
        var clash = state.invoices.find(function (inv) {
          if (inv.id === currentInvoiceId) return false;
          if (inv.status === "REJECTED" || inv.status === "DUPLICATE_INFLOW_LINKED") return false;
          return inv.settlementKey && inv.settlementKey.trim().toLowerCase() === norm;
        });
        return clash ? clash.id : null;
      }

      function finalizeWithSettlement(statusToSet, logSuffix, toastText) {
        var val = skInput.value.trim();
        if (!val) {
          clearNode(skErrBox);
          skErrBox.appendChild(el("div", { className: "alert__title", text: "Требуется settlement_key" }));
          skErrBox.appendChild(el("div", { text: "Укажите ключ фактического поступления для 1-к-1 привязки." }));
          skErrBox.hidden = false;
          showToast("Укажите settlement_key для 1-к-1 привязки поступления.");
          skInput.focus();
          return;
        }
        var dupOwner = findDuplicateSettlementOwner(val, selected.id);
        if (dupOwner) {
          clearNode(skErrBox);
          skErrBox.appendChild(el("div", { className: "alert__title", text: "409 DUPLICATE_PAYMENT_SETTLEMENT" }));
          skErrBox.appendChild(el("div", { text: "Поступление «" + val + "» уже закреплено за счётом " + dupOwner + ". Повторное исполнение невозможно (UNIQUE settlement_key)." }));
          skErrBox.hidden = false;
          state.auditLog.unshift("Сейчас · admin@scenor.ru · 409 DUPLICATE_PAYMENT_SETTLEMENT для " + selected.id + " (ключ «" + val + "» уже закреплён за " + dupOwner + ")");
          showToast("409 DUPLICATE_PAYMENT_SETTLEMENT: поступление уже закреплено за " + dupOwner + ". Второго исполнения нет.");
          skInput.focus();
          return;
        }
        skErrBox.hidden = true;
        selected.settlementKey = val;
        selected.status = statusToSet;
        state.confirmedSettlements[val.toLowerCase()] = selected.id;
        if (statusToSet === "CREDITED_TO_BALANCE") {
          var creditedUser = state.users.find(function (u) { return u.id === selected.userId; });
          if (creditedUser) {
            creditedUser.mainBalanceMinor += (selected.actualMinor || 0);
          }
        }
        state.auditLog.unshift("Сейчас · admin@scenor.ru · " + selected.id + " → " + logSuffix + " (settlement_key: " + val + ")");
        showToast(toastText);
        syncChrome();
        renderBilling();
      }

      var actRow = el("div", { className: "action-row" });

      if (selected.status === "UNDERPAID_REVIEW" && !isFinal) {
        var btnUnderCredit = el("button", { type: "button", className: "btn btn--primary", text: "Зачесть факт (" + formatRub(selected.actualMinor) + ") на баланс" });
        btnUnderCredit.addEventListener("click", function () {
          finalizeWithSettlement(
            "CREDITED_TO_BALANCE",
            "недоплата зачтена на основной баланс (CREDITED_TO_BALANCE, без выдачи лицензии)",
            "Фактическая сумма " + formatRub(selected.actualMinor) + " зачтена на основной баланс (CREDITED_TO_BALANCE). Лицензия не выдана."
          );
        });
        actRow.appendChild(btnUnderCredit);
      } else if (selected.status === "OVERPAID_REVIEW" && !isFinal) {
        var diffMinor = Math.max(0, selected.actualMinor - selected.amountMinor);
        var btnOverCredit = el("button", { type: "button", className: "btn btn--primary", text: "Подтвердить + " + formatRub(diffMinor) + " на баланс" });
        btnOverCredit.addEventListener("click", function () {
          finalizeWithSettlement("PAID", "подтверждён с зачислением излишка " + formatRub(diffMinor) + " на баланс", "Счёт подтверждён, излишек " + formatRub(diffMinor) + " зачислен на основной баланс.");
        });
        actRow.appendChild(btnOverCredit);
      } else {
        var btnConfirm = el("button", { type: "button", className: "btn btn--primary", disabled: isFinal, text: "Подтвердить оплату" });
        btnConfirm.addEventListener("click", function () {
          finalizeWithSettlement("PAID", "подтверждён (PAID)", "Счёт " + selected.id + " подтверждён. Назначение исполнено по зафиксированным условиям.");
        });
        actRow.appendChild(btnConfirm);
      }

      var btnReject = el("button", { type: "button", className: "btn btn--danger", disabled: isFinal, text: "Отклонить" });
      btnReject.addEventListener("click", function () { openRejectInvoiceModal(selected); });
      actRow.appendChild(btnReject);

      if (selected.possibleDuplicate && !isFinal) {
        var btnDup = el("button", { type: "button", className: "btn btn--secondary", text: "Пометить дублем выписки" });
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

  function renderPaymentMethods(root) {
    var card = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Способы оплаты (§5.1)" }),
          el("p", { className: "card__desc", text: "Разделение на ручную проверку (V1) и будущие автоматические шлюзы за портом PaymentGateway (Этап R2)" })
        ]),
        state.paymentMethodsTab === "manual"
          ? el("button", { type: "button", className: "btn btn--primary btn--sm", id: "btn-add-pm", text: "+ Добавить ручной способ" })
          : el("span", { className: "badge badge--plan", text: "Этап R2 · PaymentGateway" })
      ])
    ]);

    var addPmBtn = card.querySelector("#btn-add-pm");
    if (addPmBtn) addPmBtn.addEventListener("click", openAddPaymentMethodModal);

    // Вкладки разделения: Ручные (V1) | Автоматические (R2)
    var pmTabs = el("div", { className: "filter-pills", role: "tablist", style: "margin-bottom: 14px;", "aria-label": "Тип способов оплаты" });
    var tabManual = el("button", {
      type: "button",
      className: "filter-pill",
      role: "tab",
      "aria-pressed": state.paymentMethodsTab === "manual" ? "true" : "false",
      text: "Ручные способы (" + state.paymentMethods.length + ")"
    });
    var tabAuto = el("button", {
      type: "button",
      className: "filter-pill",
      role: "tab",
      "aria-pressed": state.paymentMethodsTab === "auto" ? "true" : "false",
      text: "Автоматические шлюзы (Этап R2)"
    });
    tabManual.addEventListener("click", function () { state.paymentMethodsTab = "manual"; renderBilling(); });
    tabAuto.addEventListener("click", function () { state.paymentMethodsTab = "auto"; renderBilling(); });
    pmTabs.appendChild(tabManual);
    pmTabs.appendChild(tabAuto);
    card.appendChild(pmTabs);

    var stack = el("div", { className: "action-stack" });

    if (state.paymentMethodsTab === "manual") {
      state.paymentMethods.forEach(function (pm) {
        var toggleBtn = el("button", {
          type: "button",
          className: pm.enabled ? "btn btn--warn btn--sm" : "btn btn--ok btn--sm",
          text: pm.enabled ? "Отключить" : "Включить"
        });
        toggleBtn.addEventListener("click", function () {
          pm.enabled = !pm.enabled;
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Способ оплаты «" + pm.name + "»: " + (pm.enabled ? "ВКЛ" : "ВЫКЛ"));
          showToast("Способ оплаты «" + pm.name + "» " + (pm.enabled ? "включён." : "отключён."));
          renderBilling();
        });

        var editBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Настроить" });
        editBtn.addEventListener("click", function () { openEditPaymentMethodModal(pm); });

        stack.appendChild(el("div", { className: "mode-row" }, [
          el("div", { className: "mode-row__info" }, [
            el("div", { className: "action-row" }, [
              el("span", { className: "mode-row__title", text: pm.name }),
              el("span", { className: "badge " + (pm.enabled ? "badge--ok" : "badge--neutral"), text: pm.enabled ? "Активен" : "Отключён" })
            ]),
            el("span", { className: "mode-row__desc", text: pm.requisites }),
            el("span", { className: "mode-row__desc", text: "Лимиты: " + formatRubPlain(pm.minRub) + " – " + formatRubPlain(pm.maxRub) + " · Комиссия: " + pm.feePct + "% · Роли: " + pm.roles })
          ]),
          el("div", { className: "action-row" }, [editBtn, toggleBtn])
        ]));
      });
    } else {
      card.appendChild(el("div", { className: "alert alert--info", style: "margin-bottom: 12px;" }, [
        el("div", { className: "alert__title", text: "Заложено архитектурно (порт PaymentGateway, ТЗ §5.1 / §18)" }),
        el("div", { text: "В первом релизе (V1) работают ручные переводы с проверкой в веб-панели. Автоматические шлюзы подключаются на этапе R2 без переделки счетов и балансов — каждый провайдер реализует единый порт PaymentGateway." })
      ]));

      var plannedGateways = [
        {
          name: "Банковский эквайринг и СБП API",
          desc: "Мгновенная оплата по QR-коду СБП и картами с автоматическим webhook-подтверждением и 1-к-1 привязкой external_op_id.",
          meta: "Порт: PaymentGateway · Webhook подпись HMAC · Идемпотентность"
        },
        {
          name: "Крипто-процессинг (USDT / TON / BTC)",
          desc: "Автоматический мониторинг входящих транзакций по уникальному адресу/memo и автоматическая сверка суммы с price_snapshot.",
          meta: "Порт: PaymentGateway · settlement_key = (network, tx_hash, vout)"
        },
        {
          name: "Автоматические фискальные чеки и возвраты",
          desc: "Формирование чеков и программный возврат при спорах/переплатах без ручного перевода.",
          meta: "Этап R2 · После подключения платёжных провайдеров"
        }
      ];

      plannedGateways.forEach(function (gw) {
        stack.appendChild(el("div", { className: "mode-row" }, [
          el("div", { className: "mode-row__info" }, [
            el("div", { className: "action-row" }, [
              el("span", { className: "mode-row__title", text: gw.name }),
              el("span", { className: "badge badge--plan", text: "Запланировано · R2" })
            ]),
            el("span", { className: "mode-row__desc", text: gw.desc }),
            el("span", { className: "mode-row__desc mono", style: "font-size: 11.5px;", text: gw.meta })
          ]),
          el("button", { type: "button", className: "btn btn--secondary btn--sm", disabled: true, text: "Доступно в R2" })
        ]));
      });
    }

    card.appendChild(stack);
    root.appendChild(card);
  }

  function openAddPaymentMethodModal() {
    openModal("Добавить ручной способ оплаты", function (body) {
      var nameInput = el("input", { type: "text", className: "input", id: "new-pm-name", placeholder: "Например: Криптовалюта (USDT TON) или Тинькофф" });
      var chSel = el("select", { className: "select", id: "new-pm-ch" }, [
        el("option", { value: "BANK_TRANSFER", text: "Банковский перевод / СБП" }),
        el("option", { value: "CRYPTO", text: "Криптовалюта (сеть / адрес)" }),
        el("option", { value: "MANUAL_INVOICE", text: "Счёт по реквизитам" })
      ]);
      var reqInput = el("textarea", { className: "textarea", id: "new-pm-req", placeholder: "Реквизиты, сеть/кошелёк и инструкции клиенту..." });
      var minInput = el("input", { type: "number", className: "input", id: "new-pm-min", value: "500" });
      var maxInput = el("input", { type: "number", className: "input", id: "new-pm-max", value: "200000" });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "new-pm-name", text: "Название способа" }), nameInput]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "new-pm-ch", text: "Тип канала" }), chSel]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "new-pm-req", text: "Реквизиты и инструкция" }), reqInput]));
      body.appendChild(el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "new-pm-min", text: "Мин. сумма (₽)" }), minInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "new-pm-max", text: "Макс. сумма (₽)" }), maxInput])
      ]));
      body.appendChild(errBox);

      var addBtn = el("button", { type: "button", className: "btn btn--primary", text: "Добавить способ" });
      addBtn.addEventListener("click", function () {
        var name = nameInput.value.trim();
        var req = reqInput.value.trim();
        if (name.length < 3 || req.length < 5) {
          errBox.textContent = "Укажите название и реквизиты способа оплаты.";
          errBox.hidden = false;
          return;
        }
        state.paymentMethods.push({
          id: "pm-" + Date.now(),
          name: name,
          channel: chSel.value,
          enabled: true,
          requisites: req,
          minRub: Number(minInput.value) || 0,
          maxRub: Number(maxInput.value) || 0,
          feePct: 0,
          roles: "USER, RESELLER"
        });
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Добавлен ручной способ оплаты «" + name + "»");
        closeModal();
        showToast("Ручной способ оплаты «" + name + "» добавлен.");
        renderBilling();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [addBtn, cancelBtn]));
    });
  }

  function openEditPaymentMethodModal(pm) {
    openModal("Настройка: " + pm.name, function (body) {
      var reqInput = el("textarea", { className: "textarea", id: "pm-req" });
      reqInput.value = pm.requisites;
      var minInput = el("input", { type: "number", className: "input", id: "pm-min", value: String(pm.minRub) });
      var maxInput = el("input", { type: "number", className: "input", id: "pm-max", value: String(pm.maxRub) });
      var feeInput = el("input", { type: "number", className: "input", id: "pm-fee", value: String(pm.feePct) });
      var rolesSel = el("select", { className: "select", id: "pm-roles" }, [
        el("option", { value: "USER, RESELLER", text: "USER и RESELLER" }),
        el("option", { value: "USER", text: "Только USER" }),
        el("option", { value: "RESELLER", text: "Только RESELLER" })
      ]);
      rolesSel.value = pm.roles;

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "pm-req", text: "Реквизиты и инструкции клиенту" }), reqInput]));
      body.appendChild(el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "pm-min", text: "Мин. сумма (₽)" }), minInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "pm-max", text: "Макс. сумма (₽)" }), maxInput])
      ]));
      body.appendChild(el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "pm-fee", text: "Комиссия (%)" }), feeInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "pm-roles", text: "Доступность по ролям" }), rolesSel])
      ]));

      var saveBtn = el("button", { type: "button", className: "btn btn--primary", text: "Сохранить" });
      saveBtn.addEventListener("click", function () {
        pm.requisites = reqInput.value.trim() || pm.requisites;
        pm.minRub = Number(minInput.value) || 0;
        pm.maxRub = Number(maxInput.value) || 0;
        pm.feePct = Number(feeInput.value) || 0;
        pm.roles = rolesSel.value;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Обновлены настройки способа оплаты «" + pm.name + "»");
        closeModal();
        showToast("Реквизиты способа оплаты сохранены (действующие счета сохраняют свой снимок).");
        renderBilling();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  }

  function openReceiptPreviewModal(inv) {
    openModal("Просмотр чека — " + inv.id, function (body) {
      body.appendChild(el("div", { className: "receipt-preview" }, [
        el("div", { style: "font-weight: 800; font-size: 14.5px;", text: "Файл: " + inv.proofFile }),
        el("div", { text: "Плательщик: " + inv.userEmail + " (" + inv.userId + ")" }),
        el("div", { text: "Способ оплаты: " + inv.method }),
        el("div", { text: "Сумма в счёте (price_snapshot): " + formatRub(inv.amountMinor) }),
        el("div", { text: "Фактически в чеке / выписке: " + formatRub(inv.actualMinor || inv.amountMinor) }),
        el("div", { text: "Загружен: " + inv.proofSubmittedAt + " (срок счёта до " + inv.expiresAt + ")" }),
        el("div", { className: "mono muted", style: "word-break: break-all;", text: "proof_sha256: " + inv.proofSha256 })
      ]));

      var copyHashBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Скопировать SHA-256" });
      copyHashBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(inv.proofSha256).then(function () {
            showToast("SHA-256 чека скопирован.");
          }, function () {
            showToast("SHA-256: " + inv.proofSha256);
          });
        } else {
          showToast("SHA-256: " + inv.proofSha256);
        }
      });
      var closeBtn = el("button", { type: "button", className: "btn btn--primary", text: "Закрыть" });
      closeBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [copyHashBtn, closeBtn]));
    });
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

  function createUserPicker(inputId, preselectedUserId) {
    var selectedUser = preselectedUserId
      ? (state.users.find(function (u) { return u.id === preselectedUserId; }) || null)
      : null;

    var wrap = el("div", { className: "user-picker" });
    var searchInput = el("input", {
      type: "search",
      className: "input",
      id: inputId,
      placeholder: "Введите ID, email или @telegram..."
    });
    var selectedBox = el("div", { className: "user-picker__selected", hidden: true });
    var listBox = el("div", { className: "user-picker__list" });
    var hintEl = el("span", {
      className: "field__hint",
      text: "Живой поиск на сервере (макс. 5 совпадений) — удобно при 2 000+ пользователей."
    });

    function renderPicker() {
      clearNode(selectedBox);
      clearNode(listBox);

      if (selectedUser) {
        searchInput.hidden = true;
        listBox.hidden = true;
        hintEl.hidden = true;
        selectedBox.hidden = false;

        var changeBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Изменить" });
        changeBtn.addEventListener("click", function () {
          selectedUser = null;
          searchInput.value = "";
          renderPicker();
          searchInput.focus();
        });

        selectedBox.appendChild(el("div", null, [
          el("span", { className: "mono", style: "font-weight: 700;", text: selectedUser.id }),
          el("span", { text: " · " + selectedUser.email + " (" + selectedUser.telegram + ")" })
        ]));
        selectedBox.appendChild(changeBtn);
        return;
      }

      searchInput.hidden = false;
      hintEl.hidden = false;
      selectedBox.hidden = true;

      var q = searchInput.value.trim().toLowerCase();
      var matches = state.users.filter(function (u) {
        if (!q) return true;
        return u.id.toLowerCase().indexOf(q) !== -1 ||
          u.email.toLowerCase().indexOf(q) !== -1 ||
          u.telegram.toLowerCase().indexOf(q) !== -1;
      }).slice(0, 5);

      if (!matches.length) {
        listBox.hidden = false;
        listBox.appendChild(el("div", { className: "muted", style: "padding: 8px 11px; font-size: 13px;", text: "Пользователи не найдены — уточните ID, email или @telegram." }));
        return;
      }

      listBox.hidden = false;
      matches.forEach(function (u) {
        var itemBtn = el("button", { type: "button", className: "user-picker__item" }, [
          el("span", null, [
            el("span", { className: "mono", style: "font-weight: 700;", text: u.id }),
            el("span", { text: " · " + u.email })
          ]),
          el("span", { className: "muted", style: "font-size: 12px;", text: u.telegram })
        ]);
        itemBtn.addEventListener("click", function () {
          selectedUser = u;
          renderPicker();
        });
        listBox.appendChild(itemBtn);
      });
    }

    searchInput.addEventListener("input", renderPicker);
    wrap.appendChild(searchInput);
    wrap.appendChild(selectedBox);
    wrap.appendChild(listBox);
    wrap.appendChild(hintEl);
    renderPicker();

    return {
      root: wrap,
      getSelectedUser: function () { return selectedUser; }
    };
  }

  function openBalanceAdjustModal(preselectedUserId) {
    openModal("Ручная корректировка баланса", function (body) {
      body.appendChild(el("div", { className: "alert alert--warn" }, [
        el("div", { className: "alert__title", text: "Источник: MANUAL_ADMIN_ADJUSTMENT" }),
        el("div", { text: "Ручное начисление — не учитывается как реальное поступление денег в отчётах и сводке (§3.4, §4)." })
      ]));

      var picker = createUserPicker("adj-user-search", preselectedUserId);

      var typeSel = el("select", { className: "select", id: "adj-type-select" }, [
        el("option", { value: "main", text: "Основной баланс (main_balance)" }),
        el("option", { value: "bonus", text: "Бонусный баланс (bonus_balance)" })
      ]);
      var amtInput = el("input", { type: "number", className: "input", id: "adj-amount-input", value: "500" });
      var reasonInput = el("textarea", { className: "textarea", id: "adj-reason-input", placeholder: "Обязательная причина корректировки..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-user-search", text: "Пользователь (поиск)" }), picker.root]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-type-select", text: "Тип счёта баланса" }), typeSel]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-amount-input", text: "Сумма корректировки (₽, можно отрицательную)" }), amtInput]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "adj-reason-input", text: "Причина (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var saveBtn = el("button", { type: "button", className: "btn btn--primary", text: "Применить корректировку" });
      saveBtn.addEventListener("click", function () {
        var target = picker.getSelectedUser();
        if (!target) {
          errBox.textContent = "Выберите пользователя через поиск.";
          errBox.hidden = false;
          return;
        }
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
        if (typeSel.value === "main") {
          target.mainBalanceMinor = Math.max(0, target.mainBalanceMinor + Math.round(rub * 100));
        } else {
          target.bonusBalanceMinor = Math.max(0, target.bonusBalanceMinor + Math.round(rub * 100));
        }
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Ручная корректировка " + typeSel.value + " для " + target.id + " на " + rub + " ₽ (MANUAL_ADMIN_ADJUSTMENT): " + reason);
        closeModal();
        showToast("Корректировка применена с пометкой «не реальное поступление денег».");
        renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  }

  /* ========================================================================
     TAB 3: ПОЛЬЗОВАТЕЛИ (/admin/users)
     ======================================================================== */
  function renderUsers() {
    var root = document.getElementById("view-users");
    clearNode(root);

    var searchCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Поиск и фильтры пользователей" }),
          el("p", { className: "card__desc", text: "Инвариант §3.4: лицензионный ключ используется только для поиска и никогда не отображается в таблице." })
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
    searchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applySearch(); });
    clearSearchBtn.addEventListener("click", function () { state.userSearch = ""; state.userFilter = "ALL"; renderUsers(); });

    searchCard.appendChild(el("div", { className: "action-row", style: "margin-bottom: 10px;" }, [
      el("div", { style: "flex: 1; min-width: 240px;" }, searchInput),
      searchBtn,
      clearSearchBtn
    ]));

    // Быстрые фильтры пользователей (#9)
    var uFilters = [
      { id: "ALL", label: "Все (" + state.users.length + ")" },
      { id: "ADMIN", label: "Админы" },
      { id: "RESELLER", label: "Реселлеры" },
      { id: "BLOCKED", label: "Заблокированные" },
      { id: "TRIAL_REFUSED", label: "Отказ триала" }
    ];
    var uPills = el("div", { className: "filter-pills", role: "group", "aria-label": "Фильтр пользователей" });
    uFilters.forEach(function (f) {
      var btn = el("button", {
        type: "button",
        className: "filter-pill",
        "aria-pressed": state.userFilter === f.id ? "true" : "false",
        text: f.label
      });
      btn.addEventListener("click", function () {
        state.userFilter = f.id;
        state.usersShown = KEYSET_LIMIT;
        renderUsers();
      });
      uPills.appendChild(btn);
    });
    searchCard.appendChild(uPills);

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
      if (state.userFilter === "ADMIN" && u.role !== "ADMIN") return false;
      if (state.userFilter === "RESELLER" && u.role !== "RESELLER") return false;
      if (state.userFilter === "BLOCKED" && u.cabinetStatus === "ACTIVE") return false;
      if (state.userFilter === "TRIAL_REFUSED" && !u.trialRefusal) return false;
      if (!qLower) return true;
      var byKey = u.searchKeys.some(function (k) { return k.toLowerCase().indexOf(qLower) !== -1; });
      return u.id.toLowerCase().indexOf(qLower) !== -1 ||
        u.email.toLowerCase().indexOf(qLower) !== -1 ||
        u.telegram.toLowerCase().indexOf(qLower) !== -1 ||
        byKey;
    });

    var split = el("div", { className: "split-grid" + (state.mobileDetailOpen.users ? " is-detail-open" : "") });

    // Левая колонка: Таблица пользователей (компактная, без обрезки на 1440px, кликабельные строки, без raw-ключей)
    var usersCard = el("div", { className: "card split-list", id: "users-list-card" });
    var uTblWrap = el("div", { className: "table-wrap" });
    var uTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "ID" }),
        el("th", { text: "Пользователь" }),
        el("th", { text: "Статус" }),
        el("th", { text: "Баланс" })
      ]))
    ]);
    var uTbody = el("tbody");
    var visibleUsers = filteredUsers.slice(0, state.usersShown);
    visibleUsers.forEach(function (u) {
      var tr = el("tr", { className: "is-clickable" + (u.id === state.selectedUserId ? " is-selected" : "") });
      function selectUser() {
        state.selectedUserId = u.id;
        state.mobileDetailOpen.users = true;
        renderUsers();
      }
      tr.addEventListener("click", selectUser);

      var selBtn = el("button", { type: "button", className: "id-chip", text: u.id });
      selBtn.addEventListener("click", function (e) { e.stopPropagation(); selectUser(); });

      var matchedByKeyOnly = qLower && u.searchKeys.some(function (k) { return k.toLowerCase().indexOf(qLower) !== -1; });
      var roleSuffix = u.role === "ADMIN"
        ? " · ADMIN"
        : (u.role === "RESELLER" ? " · Реселлер (" + (u.resellerDiscountPct || 20) + "%)" : "");
      var contactCol = el("td", null, [
        el("div", { style: "font-weight: 600;", text: u.email }),
        el("div", { className: "muted", style: "font-size: 12px;", text: u.telegram + roleSuffix + (matchedByKeyOnly ? " · найден по ключу (скрыт)" : "") })
      ]);

      var stMeta = USER_STATUS_META[u.cabinetStatus] || { label: u.cabinetStatus, cls: "badge--neutral" };
      var hasUnderlyingCabBlock = u.cabinetStatus === "FULL_ACCOUNT_BLOCKED" && u.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED";
      var stTitle = u.cabinetStatus + (hasUnderlyingCabBlock ? " (+ вид 1: CABINET_BLOCKED)" : "") + " · authEpoch=" + u.authEpoch;
      var balText = formatRub(u.mainBalanceMinor) + (u.bonusBalanceMinor ? " (+" + formatRub(u.bonusBalanceMinor) + ")" : "");
      tr.appendChild(el("td", null, selBtn));
      tr.appendChild(contactCol);
      tr.appendChild(el("td", null, el("span", { className: "badge " + stMeta.cls, title: stTitle, text: stMeta.label })));
      tr.appendChild(el("td", { className: "nowrap", text: balText }));
      uTbody.appendChild(tr);
    });
    if (!visibleUsers.length) {
      uTbody.appendChild(el("tr", null, el("td", { colspan: "4", className: "muted", text: "Пользователи по запросу не найдены." })));
    }
    uTbl.appendChild(uTbody);
    uTblWrap.appendChild(uTbl);
    usersCard.appendChild(uTblWrap);

    var uPag = el("div", { className: "pagination-bar" }, [
      el("span", { title: "Keyset v2 · limit=20", text: "Показано " + visibleUsers.length + " из " + filteredUsers.length })
    ]);
    if (filteredUsers.length > state.usersShown) {
      var uMore = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Показать ещё 20" });
      uMore.addEventListener("click", function () {
        state.usersShown += KEYSET_LIMIT;
        renderUsers();
      });
      uPag.appendChild(uMore);
    }
    usersCard.appendChild(uPag);
    split.appendChild(usersCard);

    // Правая колонка: Карточка пользователя (sticky на десктопе)
    var selUser = state.users.find(function (u) { return u.id === state.selectedUserId; }) || visibleUsers[0];
    var userDetail = el("div", { className: "card split-detail", id: "user-detail-card" });
    if (!selUser) {
      userDetail.appendChild(el("p", { className: "muted", text: "Выберите пользователя из таблицы." }));
    } else {
      var activeAdmins = state.users.filter(function (u) { return u.role === "ADMIN" && u.cabinetStatus === "ACTIVE"; }).length;
      var isLastActiveAdmin = selUser.role === "ADMIN" && selUser.cabinetStatus === "ACTIVE" && activeAdmins <= 1;
      var uStMeta = USER_STATUS_META[selUser.cabinetStatus] || { label: selUser.cabinetStatus, cls: "badge--neutral" };
      var uHasUnderlyingCab = selUser.cabinetStatus === "FULL_ACCOUNT_BLOCKED" && selUser.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED";
      var uStTitle = selUser.cabinetStatus + (uHasUnderlyingCab ? " (+ вид 1: CABINET_BLOCKED)" : "") + " · authEpoch=" + selUser.authEpoch;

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
          el("span", { className: "badge " + uStMeta.cls, title: uStTitle, text: uStMeta.label })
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

      var roleDesc = selUser.role === "RESELLER"
        ? "RESELLER (скидка " + (selUser.resellerDiscountPct || 20) + "%) · authEpoch = " + selUser.authEpoch
        : selUser.role + " · authEpoch = " + selUser.authEpoch;

      var perksSummary = "Скидка: " + (selUser.personalDiscountPct || 0) + "% · Реф.: " +
        (selUser.role === "RESELLER" ? "откл. (Q-REF-1)" : (selUser.referralPct !== undefined ? selUser.referralPct : state.discounts.referralPct) + "%") +
        " · Инвайты: " + (selUser.canInvite ? "разрешены" : "нет");

      userDetail.appendChild(el("dl", { className: "kv-list", style: "margin-bottom: 12px;" }, [
        el("dt", { text: "Роль / authEpoch" }),
        el("dd", { text: roleDesc }),
        el("dt", { text: "Основной / бонусный" }),
        el("dd", { text: formatRub(selUser.mainBalanceMinor) + " / " + formatRub(selUser.bonusBalanceMinor) }),
        el("dt", { text: "Скидка и рефералка" }),
        el("dd", { text: perksSummary }),
        el("dt", { text: "Статус триала" }),
        el("dd", { text: selUser.trialRefusal ? selUser.trialRefusal : "Отказов нет" })
      ]));

      // Быстрые действия по пользователю (#9)
      var quickIssueBtn = el("button", { type: "button", className: "btn btn--primary btn--sm", text: "+ Выдать лицензию" });
      quickIssueBtn.addEventListener("click", function () { openIssueLicenseModal(selUser.id); });
      var quickRoleBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-change-role", text: "Роль и права (RBAC)" });
      quickRoleBtn.addEventListener("click", function () { openRoleModal(selUser, isLastActiveAdmin); });
      var quickPerksBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-user-perks", text: "Скидка и рефералка" });
      quickPerksBtn.addEventListener("click", function () { openUserPerksModal(selUser); });
      var quickBalBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Корректировка баланса" });
      quickBalBtn.addEventListener("click", function () { openBalanceAdjustModal(selUser.id); });
      var quickRow = el("div", { className: "action-row", style: "margin-bottom: 12px;" }, [quickIssueBtn, quickRoleBtn, quickPerksBtn, quickBalBtn]);
      if (selUser.trialRefusal) {
        var resetTrialBtn = el("button", { type: "button", className: "btn btn--warn btn--sm", text: "Сбросить отказ триала (Q-TRIAL-1)" });
        resetTrialBtn.addEventListener("click", function () { openResetTrialModal(selUser); });
        quickRow.appendChild(resetTrialBtn);
      }
      userDetail.appendChild(quickRow);

      // Лицензии этого пользователя прямо в карточке (#5)
      var userLics = state.licenses.filter(function (l) { return l.ownerId === selUser.id; });
      userDetail.appendChild(el("hr", { className: "divider" }));
      userDetail.appendChild(el("h4", { style: "margin: 0 0 8px; font-size: 13.5px;", text: "Лицензии пользователя (" + userLics.length + ")" }));
      if (!userLics.length) {
        userDetail.appendChild(el("p", { className: "muted", style: "margin: 0 0 10px; font-size: 13px;", text: "У пользователя пока нет лицензий." }));
      } else {
        var licStack = el("div", { className: "action-stack", style: "margin-bottom: 12px;" });
        userLics.forEach(function (lic) {
          var lSt = getLicenseStatusLabel(lic);
          var lockedByFull = lic.status === "BLOCKED" && isLicenseLockedByFullBlock(lic);
          var toggleLicBtn = el("button", {
            type: "button",
            className: lic.status === "BLOCKED"
              ? (lockedByFull ? "btn btn--secondary btn--sm" : "btn btn--ok btn--sm")
              : "btn btn--secondary btn--sm",
            disabled: lockedByFull,
            title: lockedByFull
              ? "Лицензия заблокирована в рамках полной блокировки аккаунта (вид 3). Снятие возможно только через разблокировку аккаунта."
              : (lic.status === "BLOCKED" ? "Снять блокировку лицензии (вид 2)" : "Открыть лицензию в реестре"),
            text: lic.status === "BLOCKED"
              ? (lockedByFull ? "Только через аккаунт (вид 3)" : "Разблокировать")
              : "Открыть в реестре"
          });
          toggleLicBtn.addEventListener("click", function () {
            if (lic.status === "BLOCKED") {
              openUnblockLicenseModal(lic);
            } else {
              state.licenseSearch = lic.id;
              switchTab("licenses");
            }
          });
          licStack.appendChild(el("div", { className: "mini-lic-item" }, [
            el("div", null, [
              el("div", { className: "mono", style: "font-weight: 700; font-size: 13px;", text: lic.id + " · " + lic.maskedKey }),
              el("div", { className: "muted", style: "font-size: 12px;", text: lic.modules + " · до " + lic.periodEnd + " · отвязок: " + lic.unbindsUsed + "/" + lic.unbindsLimit })
            ]),
            el("div", { className: "action-row" }, [
              el("span", { className: "badge " + lSt.cls, text: lSt.label }),
              toggleLicBtn
            ])
          ]));
        });
        userDetail.appendChild(licStack);
      }

      userDetail.appendChild(el("hr", { className: "divider" }));
      userDetail.appendChild(el("h4", { style: "margin: 0 0 8px; font-size: 13.5px;", text: "Три раздельных действия блокировки (§13)" }));
      var isFullBlocked = selUser.cabinetStatus === "FULL_ACCOUNT_BLOCKED";
      var isCabinetBlocked = selUser.cabinetStatus === "CABINET_BLOCKED";
      var hasUnderlyingCabinetBlock = isFullBlocked && selUser.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED";
      var b1 = el("button", {
        type: "button",
        className: "btn btn--secondary btn--sm",
        disabled: isFullBlocked || isCabinetBlocked,
        title: hasUnderlyingCabinetBlock
          ? "Блокировка кабинета (вид 1) уже активна под полной блокировкой (вид 3) и сохранится после снятия вида 3."
          : (isFullBlocked
            ? "Недоступно при полной блокировке аккаунта (вид 3). Сначала снимите полную блокировку аккаунта."
            : (isCabinetBlocked ? "Блокировка кабинета (вид 1) уже активна." : "Заблокировать только доступ к веб-кабинету (authEpoch+1); лицензии не затрагиваются")),
        text: isFullBlocked
          ? "1. Блокировка кабинета (недоступно при виде 3)"
          : (isCabinetBlocked ? "1. Блокировка кабинета (уже активна)" : "1. Блокировка кабинета (authEpoch+1)")
      });
      var b2 = el("button", {
        type: "button",
        className: "btn btn--secondary btn--sm",
        disabled: !userLics.length,
        title: userLics.length ? "Заблокировать выбранную лицензию пользователя" : "У пользователя нет лицензий",
        text: userLics.length ? "2. Блокировка конкретной лицензии" : "2. Блокировка конкретной лицензии (нет лицензий)"
      });
      var b3 = el("button", {
        type: "button",
        className: "btn btn--danger btn--sm",
        disabled: isFullBlocked,
        title: isFullBlocked ? "Полная блокировка аккаунта (вид 3) уже активна." : "Заблокировать аккаунт и все его лицензии (authEpoch+1)",
        text: isFullBlocked ? "3. Полная блокировка аккаунта + лицензий (уже активна)" : "3. Полная блокировка аккаунта + лицензий (authEpoch+1)"
      });

      b1.addEventListener("click", function () { openBlockModal(selUser, "cabinet", isLastActiveAdmin); });
      b2.addEventListener("click", function () { openBlockModal(selUser, "license", false); });
      b3.addEventListener("click", function () { openBlockModal(selUser, "full", isLastActiveAdmin); });

      var blockStack = el("div", { className: "action-stack" }, [b1, b2, b3]);
      if (selUser.cabinetStatus !== "ACTIVE") {
        var unblockLabel = selUser.cabinetStatus === "FULL_ACCOUNT_BLOCKED"
          ? "Разблокировать аккаунт (с причиной)"
          : "Разблокировать кабинет (с причиной)";
        var unblockTitle = hasUnderlyingCabinetBlock
          ? "Снимает полную блокировку (вид 3); независимая блокировка кабинета (вид 1) сохранится."
          : "";
        var unblockBtn = el("button", { type: "button", className: "btn btn--ok btn--sm", title: unblockTitle, text: unblockLabel });
        unblockBtn.addEventListener("click", function () {
          openUnblockUserModal(selUser);
        });
        blockStack.appendChild(unblockBtn);
      }
      userDetail.appendChild(blockStack);
    }
    split.appendChild(userDetail);
    root.appendChild(split);
  }

  /* ========================================================================
     TAB 4: ЛИЦЕНЗИИ (/admin/licenses) — отдельный полноширинный экран (#5)
     ======================================================================== */
  function renderLicenses() {
    var root = document.getElementById("view-licenses");
    clearNode(root);

    var topCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Реестр лицензий" }),
          el("p", { className: "card__desc", text: "Мутации под Subscription FOR UPDATE · key-bearing ответы с Cache-Control: no-store · ключи не пишутся в аудит" })
        ]),
        el("button", { type: "button", className: "btn btn--primary", id: "btn-issue-license", text: "+ Выдать лицензию вручную" })
      ])
    ]);
    topCard.querySelector("#btn-issue-license").addEventListener("click", function () { openIssueLicenseModal(); });

    var licSearchInput = el("input", {
      type: "search",
      className: "input",
      id: "lic-search-input",
      value: state.licenseSearch,
      placeholder: "Поиск по ID лицензии, email владельца или ключу..."
    });
    var licSearchBtn = el("button", { type: "button", className: "btn btn--primary btn--sm", text: "Найти" });
    var licClearBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Сбросить" });
    function applyLicSearch() {
      state.licenseSearch = licSearchInput.value.trim();
      renderLicenses();
    }
    licSearchBtn.addEventListener("click", applyLicSearch);
    licSearchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applyLicSearch(); });
    licClearBtn.addEventListener("click", function () { state.licenseSearch = ""; state.licenseFilter = "ALL"; renderLicenses(); });

    topCard.appendChild(el("div", { className: "action-row", style: "margin-bottom: 10px;" }, [
      el("div", { style: "flex: 1; min-width: 220px;" }, licSearchInput),
      licSearchBtn,
      licClearBtn
    ]));

    var lFilters = [
      { id: "ALL", label: "Все (" + state.licenses.length + ")" },
      { id: "ACTIVE", label: "Активные" },
      { id: "BLOCKED", label: "Заблокированные" },
      { id: "TRIAL_BLOCKED", label: "Отказ триала" }
    ];
    var lPills = el("div", { className: "filter-pills" });
    lFilters.forEach(function (f) {
      var b = el("button", {
        type: "button",
        className: "filter-pill",
        "aria-pressed": state.licenseFilter === f.id ? "true" : "false",
        text: f.label
      });
      b.addEventListener("click", function () { state.licenseFilter = f.id; renderLicenses(); });
      lPills.appendChild(b);
    });
    topCard.appendChild(lPills);
    root.appendChild(topCard);

    var qLic = state.licenseSearch.toLowerCase();
    var filteredLics = state.licenses.filter(function (lic) {
      if (state.licenseFilter !== "ALL" && lic.status !== state.licenseFilter) return false;
      if (!qLic) return true;
      return lic.id.toLowerCase().indexOf(qLic) !== -1 ||
        lic.ownerEmail.toLowerCase().indexOf(qLic) !== -1 ||
        lic.rawKeyForSearchOnly.toLowerCase().indexOf(qLic) !== -1;
    });

    var listCard = el("div", { className: "card" });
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
    filteredLics.forEach(function (lic) {
      var lSt = getLicenseStatusLabel(lic);
      var lockedByFull = lic.status === "BLOCKED" && isLicenseLockedByFullBlock(lic);

      var btnExtend = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Продлить +30д" });
      btnExtend.addEventListener("click", function () {
        lic.periodEnd = "2027-01-30";
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Продлена лицензия " + lic.id + " (+30 дн.)");
        showToast("Лицензия " + lic.id + " продлена до " + lic.periodEnd);
        renderLicenses();
      });

      var btnReissue = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Перевыпуск" });
      btnReissue.addEventListener("click", function () {
        showToast("Ключ " + lic.id + " перевыпущен (Cache-Control: no-store, ключ не записан в аудит).");
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Перевыпуск ключа " + lic.id + " (raw-ключ не логируется)");
      });

      var devCount = (lic.devices || []).length;
      var btnUnbind = el("button", { type: "button", className: "btn btn--warn btn--sm", text: "Устройства (" + devCount + ") / отвязки" });
      btnUnbind.addEventListener("click", function () {
        openLicenseDevicesModal(lic);
      });

      var btnBlockToggle = el("button", {
        type: "button",
        className: lic.status === "BLOCKED"
          ? (lockedByFull ? "btn btn--secondary btn--sm" : "btn btn--ok btn--sm")
          : "btn btn--danger btn--sm",
        disabled: lockedByFull,
        title: lockedByFull
          ? "Лицензия заблокирована в рамках полной блокировки аккаунта (вид 3). Отдельная разблокировка запрещена — снимите полную блокировку аккаунта владельца."
          : (lic.status === "BLOCKED" ? "Снять блокировку лицензии (вид 2)" : "Заблокировать лицензию (вид 2)"),
        text: lic.status === "BLOCKED"
          ? (lockedByFull ? "Только через аккаунт (вид 3)" : "Разблокировать")
          : "Заблокировать"
      });
      btnBlockToggle.addEventListener("click", function () {
        if (lic.status === "BLOCKED") {
          openUnblockLicenseModal(lic);
        } else {
          var owner = state.users.find(function (u) { return u.id === lic.ownerId; }) || { id: lic.ownerId, email: lic.ownerEmail, authEpoch: 1 };
          openBlockModal(owner, "license", false, lic.id);
        }
      });

      lTbody.appendChild(el("tr", null, [
        el("td", null, [el("div", { className: "mono", style: "font-weight: 700;", text: lic.id }), el("div", { className: "muted mono", style: "font-size: 12px;", text: lic.maskedKey })]),
        el("td", { text: lic.ownerEmail }),
        el("td", { text: lic.modules }),
        el("td", null, [el("span", { className: "badge " + lSt.cls, text: lSt.label }), el("div", { className: "muted", style: "font-size: 12px;", text: "до " + lic.periodEnd })]),
        el("td", { className: "nowrap", text: lic.unbindsUsed + " / " + lic.unbindsLimit }),
        el("td", null, el("div", { className: "action-row" }, [btnExtend, btnReissue, btnUnbind, btnBlockToggle]))
      ]));
    });
    if (!filteredLics.length) {
      lTbody.appendChild(el("tr", null, el("td", { colspan: "6", className: "muted", text: "Лицензии по запросу не найдены." })));
    }
    lTbl.appendChild(lTbody);
    lTblWrap.appendChild(lTbl);
    listCard.appendChild(lTblWrap);
    root.appendChild(listCard);
  }

  function openUserPerksModal(user) {
    openModal("Скидка, рефералка и приглашения (" + user.id + ")", function (body) {
      var discInput = el("input", { type: "number", className: "input", id: "perk-disc", min: "0", max: "60", value: String(user.personalDiscountPct || 0) });
      var refInput = el("input", {
        type: "number",
        className: "input",
        id: "perk-ref",
        min: "0",
        max: "50",
        disabled: user.role === "RESELLER",
        value: String(user.referralPct !== undefined ? user.referralPct : state.discounts.referralPct)
      });
      var inviteCheck = el("input", { type: "checkbox", id: "perk-invite", checked: Boolean(user.canInvite) });

      if (user.role === "RESELLER") {
        body.appendChild(el("div", { className: "alert alert--warn", text: "Для роли RESELLER реферальная программа отключена по правилу Q-REF-1 (действует реселлерская скидка)." }));
      }
      body.appendChild(el("div", { className: "field" }, [
        el("label", { className: "field__label", for: "perk-disc", text: "Персональная скидка клиента (%)" }),
        discInput
      ]));
      body.appendChild(el("div", { className: "field" }, [
        el("label", { className: "field__label", for: "perk-ref", text: "Индивидуальный реферальный % (по умолчанию " + state.discounts.referralPct + "%)" }),
        refInput
      ]));
      body.appendChild(el("label", { className: "action-row", style: "font-weight: 700; font-size: 13.5px;" }, [
        inviteCheck,
        el("span", { text: "Разрешить пользователю приглашать других (для режима INVITE_ONLY)" })
      ]));

      var saveBtn = el("button", { type: "button", className: "btn btn--primary", text: "Сохранить параметры" });
      saveBtn.addEventListener("click", function () {
        user.personalDiscountPct = Math.max(0, Math.min(60, Number(discInput.value) || 0));
        if (user.role !== "RESELLER") {
          user.referralPct = Math.max(0, Math.min(50, Number(refInput.value) || 0));
        }
        user.canInvite = inviteCheck.checked;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Параметры " + user.id + ": скидка " + user.personalDiscountPct + "%, реф. " + (user.referralPct || 0) + "%, инвайты=" + (user.canInvite ? "ДА" : "НЕТ"));
        closeModal();
        showToast("Персональные параметры для " + user.id + " сохранены.");
        renderUsers();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  }

  function openLicenseDevicesModal(lic) {
    openModal("Устройства и лимит отвязок (" + lic.id + ")", function (body) {
      var devs = lic.devices || [];
      body.appendChild(el("div", { className: "field__label", text: "Привязанные устройства (" + devs.length + ")" }));
      if (!devs.length) {
        body.appendChild(el("p", { className: "muted", style: "margin: 0;", text: "Нет активных привязанных устройств." }));
      } else {
        var devStack = el("div", { className: "action-stack" });
        devs.forEach(function (d) {
          var unbindDevBtn = el("button", { type: "button", className: "btn btn--danger btn--sm", text: "Отвязать (админ)" });
          unbindDevBtn.addEventListener("click", function () {
            lic.devices = lic.devices.filter(function (x) { return x.id !== d.id; });
            state.auditLog.unshift("Сейчас · admin@scenor.ru · Админ-отвязка устройства " + d.name + " от " + lic.id + " (без расхода клиентской квоты)");
            showToast("Устройство " + d.name + " отвязано от " + lic.id + ".");
            openLicenseDevicesModal(lic);
            renderLicenses();
          });
          devStack.appendChild(el("div", { className: "mini-lic-item" }, [
            el("div", null, [
              el("div", { style: "font-weight: 700; font-size: 13px;", text: d.name }),
              el("div", { className: "muted mono", style: "font-size: 11.5px;", text: d.hwid + " · handshake: " + d.lastSeen })
            ]),
            unbindDevBtn
          ]));
        });
        body.appendChild(devStack);
      }

      body.appendChild(el("hr", { className: "divider" }));
      var limInput = el("input", { type: "number", className: "input", id: "lic-unbind-limit", min: "0", max: "50", value: String(lic.unbindsLimit) });
      var resetCheck = el("input", { type: "checkbox", id: "lic-unbind-reset", checked: lic.unbindsUsed > 0 });
      var reasonInput = el("input", { type: "text", className: "input", id: "lic-unbind-reason", placeholder: "Причина изменения / сброса лимита..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [
        el("label", { className: "field__label", for: "lic-unbind-limit", text: "Индивидуальный лимит отвязок за 30 дн. (сейчас использовано: " + lic.unbindsUsed + ")" }),
        limInput
      ]));
      body.appendChild(el("label", { className: "action-row", style: "font-weight: 700; font-size: 13.5px;" }, [
        resetCheck,
        el("span", { text: "Сбросить текущий счётчик отвязок в 0" })
      ]));
      body.appendChild(el("div", { className: "field" }, [
        el("label", { className: "field__label", for: "lic-unbind-reason", text: "Причина (обязательно)" }),
        reasonInput
      ]));
      body.appendChild(errBox);

      var saveBtn = el("button", { type: "button", className: "btn btn--primary", text: "Применить лимит / сброс" });
      saveBtn.addEventListener("click", function () {
        var r = reasonInput.value.trim();
        if (r.length < 3) {
          errBox.textContent = "Укажите причину изменения лимита отвязок.";
          errBox.hidden = false;
          return;
        }
        lic.unbindsLimit = Math.max(0, Number(limInput.value) || 0);
        if (resetCheck.checked) lic.unbindsUsed = 0;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Лимит отвязок " + lic.id + " → " + lic.unbindsUsed + "/" + lic.unbindsLimit + " (" + r + ")");
        closeModal();
        showToast("Лимит отвязок для " + lic.id + " обновлён (" + lic.unbindsUsed + "/" + lic.unbindsLimit + ").");
        renderLicenses();
      });
      var closeBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
      closeBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, closeBtn]));
    });
  }

  function openRoleModal(user, isLastActiveAdmin) {
    openModal("Роль и права пользователя (" + user.id + ")", function (body) {
      body.appendChild(el("div", { className: "alert alert--info" }, [
        el("div", { className: "alert__title", text: "Ролевая модель (RBAC + permissions, §3.4 / §13)" }),
        el("div", { text: "В V1 доступны роли Клиент (USER), Реселлер (RESELLER) и Администратор (ADMIN с обязательной 2FA). Архитектурно заложены будущие роли сотрудников (поддержка, финансы, контент) по матрице разрешений." })
      ]));

      var roleSel = el("select", { className: "select", id: "role-select" }, [
        el("option", { value: "USER", text: "USER — Обычный клиент" }),
        el("option", { value: "RESELLER", text: "RESELLER — Реселлер (со скидкой)" }),
        el("option", { value: "ADMIN", text: "ADMIN — Администратор (2FA Telegram обязательна)" }),
        el("option", { value: "STAFF_FUTURE", text: "Сотрудник (поддержка / финансы / контент) — Этап R2 (RBAC)", disabled: true })
      ]);
      roleSel.value = user.role;

      var discInput = el("input", {
        type: "number",
        className: "input",
        id: "reseller-discount-input",
        min: "1",
        max: "60",
        value: String(user.resellerDiscountPct || 20)
      });
      var resellerBox = el("div", { className: "action-stack", hidden: user.role !== "RESELLER" }, [
        el("div", { className: "field" }, [
          el("label", { className: "field__label", for: "reseller-discount-input", text: "Реселлерская скидка (%)" }),
          discInput
        ]),
        el("div", { className: "alert alert--warn", text: "По правилу Q-REF-1 реселлеры не участвуют в реферальной программе." })
      ]);

      var adminWarnBox = el("div", {
        className: "alert alert--warn",
        hidden: user.role !== "ADMIN",
        text: "Для входа в /admin пользователю потребуется подтвердить 2FA через Telegram-бота (§3.4)."
      });

      var lastAdminBox = el("div", {
        className: "alert alert--err",
        hidden: true,
        text: "409 LAST_ADMIN_PROTECTED — нельзя снять права с последнего активного ADMIN (" + user.email + ")."
      });

      function syncRoleUI() {
        var r = roleSel.value;
        resellerBox.hidden = r !== "RESELLER";
        adminWarnBox.hidden = r !== "ADMIN";
        lastAdminBox.hidden = !(isLastActiveAdmin && r !== "ADMIN");
      }
      roleSel.addEventListener("change", syncRoleUI);
      syncRoleUI();

      var reasonInput = el("textarea", {
        className: "textarea",
        id: "role-reason-input",
        placeholder: "Обязательная причина смены роли (записывается в аудит)..."
      });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [
        el("label", { className: "field__label", for: "role-select", text: "Назначаемая роль" }),
        roleSel
      ]));
      body.appendChild(resellerBox);
      body.appendChild(adminWarnBox);
      body.appendChild(lastAdminBox);
      body.appendChild(el("div", { className: "field" }, [
        el("label", { className: "field__label", for: "role-reason-input", text: "Причина изменения роли (обязательно)" }),
        reasonInput
      ]));
      body.appendChild(errBox);

      var saveBtn = el("button", { type: "button", className: "btn btn--primary", text: "Сохранить роль" });
      saveBtn.addEventListener("click", function () {
        var newRole = roleSel.value;
        if (isLastActiveAdmin && newRole !== "ADMIN") {
          errBox.textContent = "409 LAST_ADMIN_PROTECTED: сначала назначьте второго активного ADMIN.";
          errBox.hidden = false;
          return;
        }
        var reason = reasonInput.value.trim();
        if (reason.length < 4) {
          errBox.textContent = "Укажите причину изменения роли (минимум 4 символа).";
          errBox.hidden = false;
          return;
        }
        var prevRole = user.role;
        user.role = newRole;
        if (newRole === "RESELLER") {
          user.resellerDiscountPct = Math.max(1, Math.min(60, Number(discInput.value) || 20));
        }
        if (prevRole !== newRole) {
          user.authEpoch += 1;
        }
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Смена роли " + user.id + ": " + prevRole + " → " + newRole + (newRole === "RESELLER" ? " (скидка " + user.resellerDiscountPct + "%)" : "") + " · authEpoch=" + user.authEpoch + " (" + reason + ")");
        closeModal();
        showToast("Роль пользователя " + user.id + " обновлена: " + newRole + " (authEpoch=" + user.authEpoch + ").");
        renderUsers();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  }

  function isLicenseLockedByFullBlock(lic) {
    if (!lic) return false;
    var owner = state.users.find(function (u) { return u.id === lic.ownerId; });
    return lic.blockScope === "full" || Boolean(owner && owner.cabinetStatus === "FULL_ACCOUNT_BLOCKED");
  }

  function getLicenseStatusLabel(lic) {
    var lSt = LICENSE_STATUS_META[lic.status] || { label: lic.status, cls: "badge--neutral" };
    if (lic.status !== "BLOCKED") return lSt;
    if (isLicenseLockedByFullBlock(lic)) {
      return {
        label: lic.blockScope === "license" ? "Заблокирована (вид 2 + вид 3)" : "Заблокирована (вид 3)",
        cls: lSt.cls
      };
    }
    if (lic.blockScope === "license") {
      return { label: "Заблокирована (вид 2)", cls: lSt.cls };
    }
    return lSt;
  }

  function openBlockModal(user, kind, isLastActiveAdmin, preselectedLicId) {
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

      if (kind === "cabinet" && user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
        body.appendChild(el("div", { className: "alert alert--err" }, [
          el("div", { className: "alert__title", text: "409 BLOCK_SCOPE_CONFLICT" }),
          el("div", { text: "Для пользователя " + user.id + " уже действует полная блокировка аккаунта (вид 3). Применение блокировки кабинета (вид 1) поверх вида 3 запрещено (§13) — сначала снимите полную блокировку аккаунта." })
        ]));
        var conflictBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        conflictBtn.addEventListener("click", closeModal);
        body.appendChild(conflictBtn);
        return;
      }

      if (kind === "cabinet" && user.cabinetStatus === "CABINET_BLOCKED") {
        body.appendChild(el("div", { className: "alert alert--warn" }, [
          el("div", { className: "alert__title", text: "Блокировка кабинета (вид 1) уже активна" }),
          el("div", { text: "Кабинет пользователя " + user.id + " уже заблокирован. Повторное применение не требуется." })
        ]));
        var alreadyCabBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        alreadyCabBtn.addEventListener("click", closeModal);
        body.appendChild(alreadyCabBtn);
        return;
      }

      if (kind === "full" && user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
        body.appendChild(el("div", { className: "alert alert--warn" }, [
          el("div", { className: "alert__title", text: "Полная блокировка аккаунта (вид 3) уже активна" }),
          el("div", { text: "Аккаунт " + user.id + " и все его лицензии уже полностью заблокированы." })
        ]));
        var alreadyFullBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        alreadyFullBtn.addEventListener("click", closeModal);
        body.appendChild(alreadyFullBtn);
        return;
      }

      if (kind === "license") {
        var userLics = state.licenses.filter(function (l) { return l.ownerId === user.id; });
        if (!userLics.length) {
          body.appendChild(el("div", { className: "alert alert--warn" }, [
            el("div", { className: "alert__title", text: "Нет лицензий для блокировки" }),
            el("div", { text: "У пользователя " + user.id + " (" + user.email + ") нет лицензий. Действие недоступно." })
          ]));
          var closeEmptyBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
          closeEmptyBtn.addEventListener("click", closeModal);
          body.appendChild(closeEmptyBtn);
          return;
        }
        var licSel = el("select", { className: "select", id: "block-lic-select" });
        userLics.forEach(function (l) {
          var suffix = l.status === "BLOCKED"
            ? (l.blockScope === "full" ? " · забл. видом 3" : " · уже забл. видом 2")
            : "";
          licSel.appendChild(el("option", { value: l.id, text: l.id + " (" + l.modules + ")" + suffix }));
        });
        if (preselectedLicId && userLics.some(function (l) { return l.id === preselectedLicId; })) {
          licSel.value = preselectedLicId;
        }
        body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "block-lic-select", text: "Лицензия к блокировке" }), licSel]));
      } else {
        var authInfoText = "Будет выполнен немедленный инкремент authEpoch (" + user.authEpoch + " → " + (user.authEpoch + 1) + ") и запись в append-only аудит.";
        if (kind === "full" && user.cabinetStatus === "CABINET_BLOCKED") {
          authInfoText += " Независимая блокировка кабинета (вид 1) сохранится под полной блокировкой (вид 3): при снятии вида 3 кабинет вернётся в статус «Кабинет забл.» (CABINET_BLOCKED).";
        }
        body.appendChild(el("div", { className: "alert alert--info", text: authInfoText }));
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
          if (user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
            errBox.textContent = "409 BLOCK_SCOPE_CONFLICT: нельзя применить блокировку кабинета (вид 1) поверх полной блокировки (вид 3).";
            errBox.hidden = false;
            return;
          }
          if (user.cabinetStatus === "CABINET_BLOCKED") {
            errBox.textContent = "Блокировка кабинета (вид 1) уже активна.";
            errBox.hidden = false;
            return;
          }
          user.cabinetStatus = "CABINET_BLOCKED";
          delete user.prevCabinetStatusBeforeFullBlock;
          user.authEpoch += 1;
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Блокировка кабинета (вид 1, authEpoch=" + user.authEpoch + ") для " + user.id + ": " + reason);
        } else if (kind === "full") {
          if (user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
            errBox.textContent = "Полная блокировка аккаунта (вид 3) уже активна.";
            errBox.hidden = false;
            return;
          }
          var prevCabinetStatus = user.cabinetStatus;
          user.prevCabinetStatusBeforeFullBlock = prevCabinetStatus;
          user.cabinetStatus = "FULL_ACCOUNT_BLOCKED";
          user.authEpoch += 1;
          state.licenses.forEach(function (l) {
            if (l.ownerId === user.id) {
              if (l.status !== "BLOCKED") {
                l.prevStatusBeforeBlock = l.status;
                l.status = "BLOCKED";
                l.blockScope = "full";
              } else if (!l.blockScope) {
                l.blockScope = "full";
              }
            }
          });
          state.auditLog.unshift(
            "Сейчас · admin@scenor.ru · Полная блокировка аккаунта и лицензий (вид 3, authEpoch=" + user.authEpoch + ")" +
            (prevCabinetStatus === "CABINET_BLOCKED" ? " поверх независимой блокировки кабинета (вид 1)" : "") +
            " для " + user.id + ": " + reason
          );
        } else {
          var targetLicId = body.querySelector("#block-lic-select").value;
          var targetLic = state.licenses.find(function (l) { return l.id === targetLicId && l.ownerId === user.id; });
          if (!targetLic) {
            errBox.textContent = "Лицензия не принадлежит пользователю " + user.id + ".";
            errBox.hidden = false;
            return;
          }
          if (targetLic.status !== "BLOCKED") {
            targetLic.prevStatusBeforeBlock = targetLic.status;
          }
          targetLic.status = "BLOCKED";
          targetLic.blockScope = "license";
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Блокировка лицензии " + targetLic.id + " (вид 2) для " + user.id + ": " + reason);
        }
        closeModal();
        showToast("Блокировка (" + kind + ") применена и записана в аудит.");
        renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [applyBtn, cancelBtn]));
    });
  }

  function openUnblockUserModal(user) {
    var isFull = user.cabinetStatus === "FULL_ACCOUNT_BLOCKED";
    var title = isFull
      ? "Разблокировка аккаунта — вид 3 (" + user.id + ")"
      : "Разблокировка кабинета — вид 1 (" + user.id + ")";
    openModal(title, function (body) {
      if (user.cabinetStatus === "ACTIVE") {
        body.appendChild(el("div", { className: "alert alert--info", text: "Аккаунт и кабинет пользователя " + user.id + " уже активны." }));
        var closeActiveBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        closeActiveBtn.addEventListener("click", closeModal);
        body.appendChild(closeActiveBtn);
        return;
      }

      var keepsCabinetBlock = isFull && user.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED";
      var infoText = isFull
        ? "Снимается полная блокировка аккаунта (вид 3) и связанные с ней блокировки лицензий. Лицензии с независимой блокировкой (вид 2) останутся заблокированными."
        : "Снимается только блокировка кабинета (вид 1). Независимые блокировки отдельных лицензий (вид 2) не затрагиваются.";
      body.appendChild(el("div", { className: "alert alert--info", text: infoText }));

      if (keepsCabinetBlock) {
        body.appendChild(el("div", { className: "alert alert--warn" }, [
          el("div", { className: "alert__title", text: "Сохранится независимая блокировка кабинета (вид 1)" }),
          el("div", { text: "До полной блокировки (вид 3) у " + user.id + " уже действовала блокировка кабинета (вид 1). После снятия вида 3 статус вернётся в «Кабинет забл.» (CABINET_BLOCKED) — снять вид 1 можно отдельным действием с собственной причиной." })
        ]));
      }

      var reasonInput = el("textarea", { className: "textarea", id: "unblock-user-reason", placeholder: "Обязательная причина разблокировки..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "unblock-user-reason", text: "Причина разблокировки (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var applyBtn = el("button", { type: "button", className: "btn btn--ok", text: isFull ? "Разблокировать аккаунт" : "Разблокировать кабинет" });
      applyBtn.addEventListener("click", function () {
        if (user.cabinetStatus === "ACTIVE") {
          errBox.textContent = "Аккаунт и кабинет пользователя " + user.id + " уже активны.";
          errBox.hidden = false;
          return;
        }
        var reason = reasonInput.value.trim();
        if (reason.length < 5) {
          errBox.textContent = "Укажите обязательную причину разблокировки (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        if (user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
          var restoredStatus = user.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED" ? "CABINET_BLOCKED" : "ACTIVE";
          user.cabinetStatus = restoredStatus;
          delete user.prevCabinetStatusBeforeFullBlock;
          var keptIndependent = 0;
          state.licenses.forEach(function (l) {
            if (l.ownerId === user.id && l.status === "BLOCKED") {
              if (l.blockScope === "license") {
                keptIndependent += 1;
              } else {
                l.status = l.prevStatusBeforeBlock || "ACTIVE";
                delete l.prevStatusBeforeBlock;
                l.blockScope = null;
              }
            }
          });
          var auditNotes = [];
          if (restoredStatus === "CABINET_BLOCKED") {
            auditNotes.push("независимая блокировка кабинета (вид 1) сохранена (CABINET_BLOCKED)");
          }
          if (keptIndependent) {
            auditNotes.push("сохранено независимых блокировок лицензий (вид 2): " + keptIndependent);
          }
          var auditNoteText = auditNotes.length ? " · " + auditNotes.join("; ") : "";
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Разблокировка аккаунта (вид 3) для " + user.id + auditNoteText + ": " + reason);
          closeModal();
          if (restoredStatus === "CABINET_BLOCKED") {
            showToast(keptIndependent
              ? "Полная блокировка (вид 3) для " + user.id + " снята; кабинет остался заблокирован (вид 1, CABINET_BLOCKED), независимо заблокированных лицензий осталось: " + keptIndependent + "."
              : "Полная блокировка (вид 3) для " + user.id + " снята; независимая блокировка кабинета (вид 1, CABINET_BLOCKED) сохранена.");
          } else {
            showToast(keptIndependent
              ? "Аккаунт " + user.id + " разблокирован; независимо заблокированных лицензий осталось: " + keptIndependent + "."
              : "Аккаунт " + user.id + " и его лицензии разблокированы.");
          }
        } else {
          user.cabinetStatus = "ACTIVE";
          delete user.prevCabinetStatusBeforeFullBlock;
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Разблокировка кабинета (вид 1) для " + user.id + ": " + reason);
          closeModal();
          showToast("Кабинет " + user.id + " разблокирован. Независимые блокировки лицензий не затронуты.");
        }
        renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [applyBtn, cancelBtn]));
    });
  }

  function openUnblockLicenseModal(lic) {
    openModal("Разблокировка лицензии — вид 2 (" + lic.id + ")", function (body) {
      if (isLicenseLockedByFullBlock(lic)) {
        body.appendChild(el("div", { className: "alert alert--err" }, [
          el("div", { className: "alert__title", text: "409 FULL_ACCOUNT_BLOCK_ACTIVE" }),
          el("div", { text: "Лицензия " + lic.id + " заблокирована в рамках полной блокировки аккаунта " + lic.ownerId + " (вид 3). Отдельная разблокировка лицензии запрещена (§13) — снимите полную блокировку аккаунта в карточке пользователя." })
        ]));
        var closeBlockedBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        closeBlockedBtn.addEventListener("click", closeModal);
        body.appendChild(closeBlockedBtn);
        return;
      }

      body.appendChild(el("div", {
        className: "alert alert--info",
        text: "Снимается блокировка лицензии " + lic.id + " (" + lic.maskedKey + "). Статус кабинета владельца (" + lic.ownerId + ") не изменяется."
      }));

      var reasonInput = el("textarea", { className: "textarea", id: "unblock-lic-reason", placeholder: "Обязательная причина разблокировки лицензии..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "unblock-lic-reason", text: "Причина разблокировки (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var applyBtn = el("button", { type: "button", className: "btn btn--ok", text: "Разблокировать лицензию" });
      applyBtn.addEventListener("click", function () {
        if (isLicenseLockedByFullBlock(lic)) {
          errBox.textContent = "409 FULL_ACCOUNT_BLOCK_ACTIVE: снимите полную блокировку аккаунта владельца.";
          errBox.hidden = false;
          return;
        }
        var reason = reasonInput.value.trim();
        if (reason.length < 5) {
          errBox.textContent = "Укажите обязательную причину разблокировки (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        lic.status = lic.prevStatusBeforeBlock || "ACTIVE";
        delete lic.prevStatusBeforeBlock;
        lic.blockScope = null;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Разблокировка лицензии " + lic.id + " (" + lic.ownerId + "): " + reason);
        closeModal();
        showToast("Лицензия " + lic.id + " разблокирована и записана в аудит.");
        renderActiveTab();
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
        renderActiveTab();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  }

  function openIssueLicenseModal(preselectedUserId) {
    openModal("Ручная выдача лицензии", function (body) {
      var picker = createUserPicker("iss-user-search", preselectedUserId);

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
          el("span", { text: m.name + " (" + m.code + ")" + (m.mode === "INCLUDED" ? " · входит в тариф" : " · +" + m.priceMonthRub + " ₽/мес") })
        ]));
      });
      var daysInput = el("input", { type: "number", className: "input", id: "iss-days", value: "30" });
      var reasonInput = el("textarea", { className: "textarea", id: "iss-reason", placeholder: "Причина / ссылка на inbound_settlements..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "iss-user-search", text: "Пользователь (поиск)" }), picker.root]));
      body.appendChild(modWrap);
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "iss-days", text: "Срок действия (дней)" }), daysInput]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "iss-reason", text: "Основание выдачи (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var btn = el("button", { type: "button", className: "btn btn--primary", text: "Выдать лицензию" });
      btn.addEventListener("click", function () {
        var target = picker.getSelectedUser();
        if (!target) {
          errBox.textContent = "Выберите пользователя через поиск.";
          errBox.hidden = false;
          return;
        }
        if (target.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
          errBox.textContent = "409 FULL_ACCOUNT_BLOCK_ACTIVE: аккаунт " + target.id + " полностью заблокирован (вид 3). Сначала снимите полную блокировку аккаунта.";
          errBox.hidden = false;
          return;
        }
        var r = reasonInput.value.trim();
        if (r.length < 4) {
          errBox.textContent = "Укажите основание выдачи.";
          errBox.hidden = false;
          return;
        }
        var newId = "LIC-" + String(9013 + state.licenses.length);
        var chosenMods = ["Desktop"];
        moduleChecks.forEach(function (item) {
          if (item.cb.checked) chosenMods.push(item.mod.name);
        });
        state.licenses.unshift({
          id: newId,
          maskedKey: "PGF-••••-" + String(1000 + state.licenses.length),
          rawKeyForSearchOnly: "PGF-2026-MAN-" + String(1000 + state.licenses.length),
          ownerId: target.id,
          ownerEmail: target.email,
          modules: chosenMods.join(" + "),
          status: "ACTIVE",
          periodEnd: "2026-12-30",
          unbindsUsed: 0,
          unbindsLimit: 3
        });
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Ручная выдача " + newId + " для " + target.id + ": " + r);
        closeModal();
        showToast("Лицензия " + newId + " выдана (Cache-Control: no-store).");
        renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  }

  /* ========================================================================
     TAB 5: ТАРИФ И ТРИАЛ (/admin/plans) — полноширинный редактор + калькулятор (#6, #11)
     ======================================================================== */
  function renderPlans() {
    var root = document.getElementById("view-plans");
    clearNode(root);

    // Подвкладки: Основной тариф и триал | Промокоды и рефералка (/admin/discounts)
    var pSubtabs = el("div", { className: "subtabs", role: "tablist", "aria-label": "Подразделы тарифа и скидок" });
    var tabPlan = el("button", {
      type: "button",
      className: "subtab-btn",
      role: "tab",
      "aria-selected": state.plansSubTab === "plan" ? "true" : "false",
      text: "Основной тариф и триал"
    });
    var tabDisc = el("button", {
      type: "button",
      className: "subtab-btn",
      role: "tab",
      "aria-selected": state.plansSubTab === "discounts" ? "true" : "false",
      text: "Промокоды и рефералка (" + state.discounts.promos.filter(function (p) { return p.active; }).length + ")"
    });
    tabPlan.addEventListener("click", function () { state.plansSubTab = "plan"; renderPlans(); });
    tabDisc.addEventListener("click", function () { state.plansSubTab = "discounts"; renderPlans(); });
    pSubtabs.appendChild(tabPlan);
    pSubtabs.appendChild(tabDisc);
    root.appendChild(pSubtabs);

    if (state.plansSubTab === "discounts") {
      renderDiscountsTab(root);
      return;
    }

    var planCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Основной платный тариф" }),
          el("p", { className: "card__desc", text: "При смене цены новый тариф не создаётся (§1); изменения сохраняются в версионированную историю." })
        ]),
        el("span", { className: "badge badge--info", text: state.plan.history[0].version })
      ])
    ]);

    planCard.appendChild(el("div", { className: "alert alert--warn", style: "margin-bottom: 14px;" }, [
      el("div", { className: "alert__title", text: "Защита действующих счетов и подписок" }),
      el("div", { text: "Уже оплаченные периоды и выставленные ручные счета сохраняют свой зафиксированный снимок условий (price_snapshot)." })
    ]));

    var nameInput = el("input", { type: "text", className: "input", id: "plan-name", value: state.plan.name });
    var descInput = el("textarea", { className: "textarea", id: "plan-desc", style: "min-height: 60px;" });
    descInput.value = state.plan.description;
    var priceMInput = el("input", { type: "number", className: "input", id: "plan-price-m", value: String(state.plan.priceMonthRub) });
    var priceYInput = el("input", { type: "number", className: "input", id: "plan-price-y", value: String(state.plan.priceYearRub) });
    var baseDevInput = el("input", { type: "number", className: "input", id: "plan-base-devices", min: "1", value: String(state.plan.baseDevices) });
    var extraDevInput = el("input", { type: "number", className: "input", id: "plan-extra-dev", value: String(state.plan.extraDeviceRub) });
    var trialDaysInput = el("input", { type: "number", className: "input", id: "plan-trial-days", value: String(state.plan.trialDays) });

    var topGrid = el("div", { className: "split-grid" });

    var fieldsBox = el("div", { className: "action-stack" }, [
      el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-name", text: "Название тарифа" }), nameInput]),
      el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-desc", text: "Описание тарифа (для витрины /pricing)" }), descInput]),
      el("div", { className: "three-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-price-m", text: "База 30 дн. (₽)" }), priceMInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-price-y", text: "База 365 дн. (₽)" }), priceYInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-extra-dev", text: "Доп. устройство (₽/мес)" }), extraDevInput])
      ]),
      el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-base-devices", text: "Устройств в базовом тарифе (шт.)" }), baseDevInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "plan-trial-days", text: "Триал (дней, по умолчанию 14)" }), trialDaysInput])
      ]),
      el("div", { className: "field" }, [el("span", { className: "field__label", text: "Граница возраста локальной БД триала" }), el("span", { className: "field__hint", text: state.plan.trialBoundaryRule })])
    ]);
    topGrid.appendChild(fieldsBox);

    // Живой калькулятор предпросмотра для клиента (#11)
    var calcCard = el("div", { className: "calc-preview" });
    var calcPeriodSel = el("select", { className: "select", id: "calc-period" }, [
      el("option", { value: "30", text: "30 дней (1 мес.)" }),
      el("option", { value: "365", text: "365 дней (1 год)" })
    ]);
    calcPeriodSel.value = state.calcPreview.period;
    var calcDevInput = el("input", { type: "number", className: "input", id: "calc-devices", min: "1", value: String(state.calcPreview.devices) });
    var calcTotalEl = el("div", { className: "calc-preview__total" });
    var calcBreakdownEl = el("div", { className: "muted", style: "font-size: 12.5px;" });

    calcCard.appendChild(el("div", { style: "font-weight: 800; font-size: 14.5px;", text: "Как увидит клиент (предпросмотр)" }));
    calcCard.appendChild(el("div", { className: "two-col-grid" }, [
      el("div", { className: "field" }, [el("label", { className: "field__label", for: "calc-period", text: "Срок" }), calcPeriodSel]),
      el("div", { className: "field" }, [el("label", { className: "field__label", for: "calc-devices", text: "Всего устройств" }), calcDevInput])
    ]));
    calcCard.appendChild(calcTotalEl);
    calcCard.appendChild(calcBreakdownEl);
    topGrid.appendChild(calcCard);
    planCard.appendChild(topGrid);

    // Полноширинная таблица модулей тарифа (#2 — ничего не сжимается!)
    var modHeader = el("div", { className: "card__head", style: "margin: 20px 0 8px;" }, [
      el("div", null, [
        el("h3", { className: "card__title", style: "font-size: 15px;", text: "Модули тарифа (цены и доступность)" }),
        el("p", { className: "card__desc", text: "Поля цены отображаются только для режима «Отдельно (опция)». Новый функциональный модуль также требует поддержки в devgpt и handshake." })
      ]),
      el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-add-module", text: "+ Добавить модуль" })
    ]);
    modHeader.querySelector("#btn-add-module").addEventListener("click", openAddModuleModal);
    planCard.appendChild(modHeader);

    var mWrap = el("div", { className: "table-wrap" });
    var mTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "Модуль" }),
        el("th", { text: "Режим в тарифе" }),
        el("th", { text: "Цена 30 дн. (₽)" }),
        el("th", { text: "Цена 365 дн. (₽)" })
      ]))
    ]);
    var mBody = el("tbody");
    var modControls = [];

    function recalcPreview() {
      var isYear = calcPeriodSel.value === "365";
      var months = isYear ? 12 : 1;
      var basePrice = isYear ? (Number(priceYInput.value) || 0) : (Number(priceMInput.value) || 0);
      var baseDevs = Math.max(1, Number(baseDevInput.value) || 1);
      var wantDevs = Math.max(baseDevs, Number(calcDevInput.value) || baseDevs);
      var extraDevs = Math.max(0, wantDevs - baseDevs);
      var extraCost = extraDevs * (Number(extraDevInput.value) || 0) * months;
      var modCost = 0;
      var modNames = [];
      modControls.forEach(function (mc) {
        if (mc.modeSel.value === "INCLUDED") {
          modNames.push(mc.mod.name + " (включён)");
        } else if (mc.modeSel.value === "SEPARATE") {
          var p = isYear ? (Number(mc.p365Input.value) || 0) : (Number(mc.p30Input.value) || 0);
          modCost += p;
          modNames.push(mc.mod.name + " (+" + formatRubPlain(p) + ")");
        }
      });
      var total = basePrice + extraCost + modCost;
      calcTotalEl.textContent = formatRubPlain(total);
      calcBreakdownEl.textContent = "База (" + baseDevs + " устр.): " + formatRubPlain(basePrice) +
        (extraDevs ? " + " + extraDevs + " доп. устр.: " + formatRubPlain(extraCost) : "") +
        (modNames.length ? " · Модули: " + modNames.join(", ") : "");
    }

    state.plan.modules.forEach(function (m) {
      var modeSel = el("select", { className: "select", style: "min-width: 185px;", "aria-label": "Режим модуля " + m.name }, [
        el("option", { value: "INCLUDED", text: "Включён в базу" }),
        el("option", { value: "SEPARATE", text: "Отдельно (опция)" }),
        el("option", { value: "DISABLED", text: "Недоступен" })
      ]);
      modeSel.value = m.mode;

      var p30Input = el("input", {
        type: "number",
        className: "input",
        style: "min-width: 100px;",
        value: String(m.priceMonthRub),
        "aria-label": "Цена 30 дн. для " + m.name
      });
      var p365Input = el("input", {
        type: "number",
        className: "input",
        style: "min-width: 110px;",
        value: String(m.priceYearRub),
        "aria-label": "Цена 365 дн. для " + m.name
      });
      var p30Note = el("span", { className: "muted", style: "font-size: 13px;" });
      var p365Note = el("span", { className: "muted", style: "font-size: 13px;" });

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
        recalcPreview();
      }
      modeSel.addEventListener("change", syncPriceCells);
      p30Input.addEventListener("input", recalcPreview);
      p365Input.addEventListener("input", recalcPreview);

      modControls.push({ mod: m, modeSel: modeSel, p30Input: p30Input, p365Input: p365Input });
      syncPriceCells();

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

    [priceMInput, priceYInput, baseDevInput, extraDevInput, calcDevInput].forEach(function (inp) {
      inp.addEventListener("input", recalcPreview);
    });
    calcPeriodSel.addEventListener("change", function () {
      state.calcPreview.period = calcPeriodSel.value;
      recalcPreview();
    });
    recalcPreview();

    var savePlanBtn = el("button", { type: "button", className: "btn btn--primary", style: "margin-top: 16px;", text: "Сохранить новую версию тарифа" });
    savePlanBtn.addEventListener("click", function () {
      state.plan.name = nameInput.value.trim() || "Scenor Pro";
      state.plan.description = descInput.value.trim() || state.plan.description;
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
      state.auditLog.unshift("Сейчас · admin@scenor.ru · Сохранена версия тарифа " + nextVer);
      showToast("Сохранена версия " + nextVer + " единого тарифа. Действующие счета не изменены.");
      renderPlans();
    });
    planCard.appendChild(savePlanBtn);
    root.appendChild(planCard);

    // Версионированная история отдельной карточкой
    var histCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("h3", { className: "card__title", text: "Версионированная история тарифа" })
      ])
    ]);
    var hWrap = el("div", { className: "table-wrap" });
    var hTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "Версия" }),
        el("th", { text: "Дата" }),
        el("th", { text: "Автор" }),
        el("th", { text: "Изменения" })
      ]))
    ]);
    var hBody = el("tbody");
    state.plan.history.forEach(function (h) {
      hBody.appendChild(el("tr", null, [
        el("td", { className: "mono", text: h.version }),
        el("td", { className: "nowrap", text: h.date }),
        el("td", { text: h.author }),
        el("td", { text: h.summary })
      ]));
    });
    hTbl.appendChild(hBody);
    hWrap.appendChild(hTbl);
    histCard.appendChild(hWrap);
    root.appendChild(histCard);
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
        el("option", { value: "SEPARATE", text: "Отдельно (опция)" }),
        el("option", { value: "INCLUDED", text: "Включён в базу" }),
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

  function renderDiscountsTab(root) {
    // Реферальная программа (§5.3)
    var refCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Базовая реферальная программа (/admin/discounts)" }),
          el("p", { className: "card__desc", text: "Бонусное начисление с реальных оплат приглашённых; реселлеры исключены по правилу Q-REF-1 (§5.3)." })
        ])
      ])
    ]);
    var refPctInput = el("input", { type: "number", className: "input", id: "disc-ref-pct", min: "0", max: "50", value: String(state.discounts.referralPct) });
    var saveRefBtn = el("button", { type: "button", className: "btn btn--primary", text: "Сохранить реферальный %" });
    saveRefBtn.addEventListener("click", function () {
      state.discounts.referralPct = Math.max(0, Math.min(50, Number(refPctInput.value) || 0));
      state.auditLog.unshift("Сейчас · admin@scenor.ru · Базовый реферальный процент → " + state.discounts.referralPct + "%");
      showToast("Базовый реферальный процент обновлён: " + state.discounts.referralPct + "%.");
    });
    refCard.appendChild(el("div", { className: "action-row" }, [
      el("div", { className: "field", style: "max-width: 240px;" }, [
        el("label", { className: "field__label", for: "disc-ref-pct", text: "Реферальное вознаграждение (%)" }),
        refPctInput
      ]),
      saveRefBtn
    ]));
    root.appendChild(refCard);

    // Промокоды
    var promoCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Промокоды и промоакции" }),
          el("p", { className: "card__desc", text: "Действуют только на новые счета; уже выставленные счета сохраняют свой price_snapshot." })
        ]),
        el("button", { type: "button", className: "btn btn--primary btn--sm", id: "btn-add-promo", text: "+ Создать промокод" })
      ])
    ]);
    promoCard.querySelector("#btn-add-promo").addEventListener("click", openAddPromoModal);

    var pWrap = el("div", { className: "table-wrap" });
    var pTbl = el("table", { className: "data-table" }, [
      el("thead", null, el("tr", null, [
        el("th", { text: "Промокод" }),
        el("th", { text: "Скидка" }),
        el("th", { text: "Действует до" }),
        el("th", { text: "Использований" }),
        el("th", { text: "Статус" }),
        el("th", { text: "Действие" })
      ]))
    ]);
    var pBody = el("tbody");
    state.discounts.promos.forEach(function (pr) {
      var togBtn = el("button", {
        type: "button",
        className: pr.active ? "btn btn--warn btn--sm" : "btn btn--ok btn--sm",
        text: pr.active ? "Отключить" : "Включить"
      });
      togBtn.addEventListener("click", function () {
        pr.active = !pr.active;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Промокод " + pr.code + ": " + (pr.active ? "ВКЛ" : "ВЫКЛ"));
        showToast("Промокод " + pr.code + (pr.active ? " включён." : " отключён."));
        renderPlans();
      });
      pBody.appendChild(el("tr", null, [
        el("td", null, el("span", { className: "id-chip", text: pr.code })),
        el("td", { text: pr.discountPct + "%" }),
        el("td", { className: "nowrap", text: pr.expiresAt }),
        el("td", { className: "nowrap", text: pr.uses }),
        el("td", null, el("span", { className: "badge " + (pr.active ? "badge--ok" : "badge--neutral"), text: pr.active ? "Активен" : "Отключён" })),
        el("td", null, togBtn)
      ]));
    });
    pTbl.appendChild(pBody);
    pWrap.appendChild(pTbl);
    promoCard.appendChild(pWrap);
    root.appendChild(promoCard);
  }

  function openAddPromoModal() {
    openModal("Создать промокод", function (body) {
      var codeInput = el("input", { type: "text", className: "input mono", id: "promo-code", placeholder: "Например: SPRING25" });
      var pctInput = el("input", { type: "number", className: "input", id: "promo-pct", min: "1", max: "80", value: "15" });
      var limInput = el("input", { type: "number", className: "input", id: "promo-lim", min: "1", value: "50" });
      var expInput = el("input", { type: "text", className: "input", id: "promo-exp", value: "2026-12-31" });
      var errBox = el("div", { className: "alert alert--err", hidden: true });

      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "promo-code", text: "Код промокода" }), codeInput]));
      body.appendChild(el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "promo-pct", text: "Скидка (%)" }), pctInput]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "promo-lim", text: "Лимит активаций" }), limInput])
      ]));
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "promo-exp", text: "Действует до (ГГГГ-ММ-ДД)" }), expInput]));
      body.appendChild(errBox);

      var btn = el("button", { type: "button", className: "btn btn--primary", text: "Создать промокод" });
      btn.addEventListener("click", function () {
        var code = codeInput.value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
        if (code.length < 3) {
          errBox.textContent = "Укажите код (минимум 3 латинских символа или цифры).";
          errBox.hidden = false;
          return;
        }
        state.discounts.promos.unshift({
          code: code,
          discountPct: Math.max(1, Math.min(80, Number(pctInput.value) || 10)),
          expiresAt: expInput.value.trim() || "2026-12-31",
          uses: "0 / " + (Number(limInput.value) || 50),
          active: true
        });
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Создан промокод " + code + " (" + pctInput.value + "%)");
        closeModal();
        showToast("Промокод " + code + " создан.");
        renderPlans();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  }

  /* ========================================================================
     TAB 6: РЕЖИМЫ ПАНЕЛИ (/admin/settings) — отдельный экран + подтверждение (#6, #12)
     ======================================================================== */
  function renderSettings() {
    var root = document.getElementById("view-settings");
    clearNode(root);

    var settingsCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Режимы доступа, счетов и обслуживания" }),
          el("p", { className: "card__desc", text: "Независимые переключатели видимости, регистрации, срока счетов, продаж и техобслуживания (§3.1, §5.1, §15)" })
        ])
      ])
    ]);

    var visSel = el("select", { className: "select", id: "set-visibility" }, [
      el("option", { value: "PUBLIC_WITH_PRICES", text: "Публичная с ценами (PUBLIC_WITH_PRICES)" }),
      el("option", { value: "PUBLIC_PRICES_AUTH_ONLY", text: "Цены после входа (PUBLIC_PRICES_AUTH_ONLY)" }),
      el("option", { value: "PRIVATE_AUTH_ONLY", text: "Закрытая, только вход (PRIVATE_AUTH_ONLY)" })
    ]);
    visSel.value = state.settings.visibility;
    visSel.addEventListener("change", function () {
      state.settings.visibility = visSel.value;
      state.auditLog.unshift("Сейчас · admin@scenor.ru · Видимость витрины → " + visSel.value);
      syncChrome();
      showToast("Видимость переключена: " + (VISIBILITY_LABELS[visSel.value] || visSel.value));
    });

    var regSel = el("select", { className: "select", id: "set-registration" }, [
      el("option", { value: "OPEN", text: "Свободная регистрация (OPEN)" }),
      el("option", { value: "INVITE_ONLY", text: "По приглашениям (INVITE_ONLY)" }),
      el("option", { value: "CLOSED", text: "Регистрация закрыта (CLOSED)" })
    ]);
    regSel.value = state.settings.registration;
    regSel.addEventListener("change", function () {
      state.settings.registration = regSel.value;
      state.auditLog.unshift("Сейчас · admin@scenor.ru · Режим регистрации → " + regSel.value);
      syncChrome();
      renderSettings();
      showToast("Регистрация переключена: " + (REGISTRATION_LABELS[regSel.value] || regSel.value));
    });

    // Срок действия ручного счёта по умолчанию (24 ч, §5.1)
    var ttlInput = el("input", { type: "number", className: "input", id: "set-invoice-ttl", min: "1", max: "168", value: String(state.settings.invoiceTtlHours) });
    var saveTtlBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-save-ttl", text: "Сохранить срок" });
    saveTtlBtn.addEventListener("click", function () {
      state.settings.invoiceTtlHours = Math.max(1, Math.min(168, Number(ttlInput.value) || 24));
      state.auditLog.unshift("Сейчас · admin@scenor.ru · Срок действия ручного счёта по умолчанию → " + state.settings.invoiceTtlHours + " ч");
      showToast("Срок действия новых ручных счетов: " + state.settings.invoiceTtlHours + " ч (действующие счета не изменены).");
    });

    var salesBtn = el("button", {
      type: "button",
      className: state.settings.salesPaused ? "btn btn--warn btn--sm" : "btn btn--secondary btn--sm",
      text: state.settings.salesPaused ? "Включена — снять паузу" : "Выключена — поставить паузу"
    });
    salesBtn.addEventListener("click", function () {
      if (!state.settings.salesPaused) {
        confirmCriticalMode(
          "Поставить продажи на паузу (SALES_PAUSED)?",
          "Новые покупки и выставление счетов будут временно остановлены. Уже выданные лицензии продолжат работать.",
          function () {
            state.settings.salesPaused = true;
            state.auditLog.unshift("Сейчас · admin@scenor.ru · Включена пауза продаж (SALES_PAUSED)");
            syncChrome();
            renderSettings();
            showToast("Пауза продаж включена.");
          }
        );
      } else {
        state.settings.salesPaused = false;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Снята пауза продаж (SALES_PAUSED)");
        syncChrome();
        renderSettings();
        showToast("Пауза продаж снята.");
      }
    });

    var maintBtn = el("button", {
      type: "button",
      className: state.settings.maintenance ? "btn btn--danger btn--sm" : "btn btn--secondary btn--sm",
      text: state.settings.maintenance ? "Включён — выключить" : "Выключен — включить"
    });
    maintBtn.addEventListener("click", function () {
      if (!state.settings.maintenance) {
        confirmCriticalMode(
          "Включить режим техобслуживания (MAINTENANCE)?",
          "Клиентский кабинет перейдёт в режим обслуживания. Справка /docs, /wiki и POST /api/licenses/handshake действующих лицензий продолжат работать (§15).",
          function () {
            state.settings.maintenance = true;
            state.auditLog.unshift("Сейчас · admin@scenor.ru · Включён режим техобслуживания (MAINTENANCE)");
            syncChrome();
            renderSettings();
            showToast("Режим техобслуживания включён (/docs, /wiki и handshake работают).");
          }
        );
      } else {
        state.settings.maintenance = false;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Выключен режим техобслуживания (MAINTENANCE)");
        syncChrome();
        renderSettings();
        showToast("Режим техобслуживания выключен.");
      }
    });

    settingsCard.appendChild(el("div", { className: "action-stack" }, [
      el("div", { className: "two-col-grid" }, [
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "set-visibility", text: "Режим видимости витрины" }), visSel]),
        el("div", { className: "field" }, [el("label", { className: "field__label", for: "set-registration", text: "Режим регистрации" }), regSel])
      ]),
      el("div", { className: "mode-row" }, [
        el("div", { className: "mode-row__info" }, [
          el("label", { className: "mode-row__title", for: "set-invoice-ttl", text: "Срок действия ручного счёта по умолчанию (часов, §5.1)" }),
          el("span", { className: "mode-row__desc", text: "Задаёт expires_at = created_at + N ч для новых счетов (по умолчанию 24 ч). Выставленные счета не меняются." })
        ]),
        el("div", { className: "action-row" }, [
          el("div", { style: "width: 90px;" }, ttlInput),
          saveTtlBtn
        ])
      ]),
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

    root.appendChild(settingsCard);

    // Блок приглашений (инвайт-коды для INVITE_ONLY)
    var invCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Приглашения (инвайт-коды для INVITE_ONLY)" }),
          el("p", { className: "card__desc", text: state.settings.registration === "INVITE_ONLY" ? "Режим INVITE_ONLY активен — новые регистрации возможны только по коду." : "Инвайт-коды применяются при переключении регистрации в режим INVITE_ONLY." })
        ]),
        el("button", { type: "button", className: "btn btn--primary btn--sm", id: "btn-gen-invite", text: "+ Сгенерировать инвайт-код" })
      ])
    ]);
    invCard.querySelector("#btn-gen-invite").addEventListener("click", function () {
      var rnd = Math.floor(1000 + Math.random() * 8999).toString(16).toUpperCase();
      var code = "SCENOR-INV-" + rnd;
      state.invites.unshift({ code: code, uses: "0 / 1", createdBy: "admin@scenor.ru", active: true });
      state.auditLog.unshift("Сейчас · admin@scenor.ru · Сгенерирован инвайт-код " + code);
      showToast("Создан инвайт-код: " + code);
      renderSettings();
    });

    var invStack = el("div", { className: "action-stack" });
    state.invites.forEach(function (inv) {
      var copyBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Копировать" });
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(inv.code).then(function () { showToast("Инвайт " + inv.code + " скопирован."); }, function () { showToast("Инвайт: " + inv.code); });
        } else {
          showToast("Инвайт: " + inv.code);
        }
      });
      var revBtn = el("button", { type: "button", className: "btn btn--danger btn--sm", disabled: !inv.active, text: inv.active ? "Отозвать" : "Отозван" });
      revBtn.addEventListener("click", function () {
        inv.active = false;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Отозван инвайт-код " + inv.code);
        showToast("Инвайт-код " + inv.code + " отозван.");
        renderSettings();
      });
      invStack.appendChild(el("div", { className: "mini-lic-item" }, [
        el("div", null, [
          el("span", { className: "id-chip", text: inv.code }),
          el("span", { className: "muted", style: "margin-left: 8px; font-size: 12.5px;", text: "Использований: " + inv.uses + " · " + inv.createdBy })
        ]),
        el("div", { className: "action-row" }, [
          el("span", { className: "badge " + (inv.active ? "badge--ok" : "badge--neutral"), text: inv.active ? "Активен" : "Отозван" }),
          copyBtn,
          revBtn
        ])
      ]));
    });
    invCard.appendChild(invStack);
    root.appendChild(invCard);
  }

  function confirmCriticalMode(title, desc, onConfirm) {
    openModal(title, function (body) {
      body.appendChild(el("div", { className: "alert alert--warn", text: desc }));
      var yesBtn = el("button", { type: "button", className: "btn btn--danger", text: "Подтвердить включение" });
      yesBtn.addEventListener("click", function () {
        closeModal();
        onConfirm();
      });
      var noBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      noBtn.addEventListener("click", closeModal);
      body.appendChild(el("div", { className: "action-row" }, [yesBtn, noBtn]));
    });
  }

  function renderActiveTab() {
    syncChrome();
    if (state.tab === "overview") renderOverview();
    else if (state.tab === "billing") renderBilling();
    else if (state.tab === "users") renderUsers();
    else if (state.tab === "licenses") renderLicenses();
    else if (state.tab === "plans") renderPlans();
    else if (state.tab === "settings") renderSettings();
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
      if (TAB_META[tabParam]) {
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
        state.mobileDetailOpen.billing = true;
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

    var toggleDemoBtn = document.getElementById("btn-toggle-demo-bar");
    var demoBar = document.getElementById("demo-bar");
    toggleDemoBtn.addEventListener("click", function () {
      var expanded = demoBar.classList.toggle("is-expanded");
      toggleDemoBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
      toggleDemoBtn.textContent = expanded ? "Демо ▴" : "Демо ▾";
    });

    document.getElementById("btn-banner-go-settings").addEventListener("click", function () {
      switchTab("settings");
    });

    document.getElementById("demo-scenario-select").addEventListener("change", function (e) {
      var sc = e.target.value;
      state.scenario = sc;
      clearGlobalAlert();
      if (sc === "duplicate_inflow") {
        state.selectedInvoiceId = "INV-2026-000141";
        state.billingSubTab = "queue";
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
      state.userFilter = "ALL";
      state.invoiceSearch = "";
      state.invoiceFilter = "ALL";
      state.licenseSearch = "";
      state.licenseFilter = "ALL";
      state.mobileDetailOpen.billing = false;
      state.mobileDetailOpen.users = false;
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
