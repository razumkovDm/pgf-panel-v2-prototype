/* ==========================================================================
   Scenor Admin — Справочники и начальные фикстуры (admin/js/data.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};

  app.KEYSET_LIMIT = 20;

  app.TAB_META = {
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

  app.VISIBILITY_LABELS = {
    PUBLIC_WITH_PRICES: "Публичная с ценами",
    PUBLIC_PRICES_AUTH_ONLY: "Цены после входа",
    PRIVATE_AUTH_ONLY: "Закрытая (только вход)"
  };

  app.REGISTRATION_LABELS = {
    OPEN: "Свободная регистрация",
    INVITE_ONLY: "По приглашениям",
    CLOSED: "Регистрация закрыта"
  };

  app.USER_STATUS_META = {
    ACTIVE: { label: "Активен", cls: "badge--ok" },
    CABINET_BLOCKED: { label: "Кабинет забл.", cls: "badge--warn" },
    FULL_ACCOUNT_BLOCKED: { label: "Полная блок.", cls: "badge--err" }
  };

  app.LICENSE_STATUS_META = {
    ACTIVE: { label: "Активна", cls: "badge--ok" },
    BLOCKED: { label: "Заблокирована", cls: "badge--err" },
    TRIAL_BLOCKED: { label: "Отказ триала", cls: "badge--warn" }
  };

  app.INVOICE_STATUS_META = {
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

  app.buildInitialInvoices = function () {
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
  };

  app.buildInitialUsers = function () {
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
  };

  app.buildInitialLicenses = function () {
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
  };

  app.buildPaymentMethods = function () {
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
  };

  app.buildInitialPlan = function () {
    return {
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
    };
  };

  app.buildInitialDiscounts = function () {
    return {
      referralPct: 10,
      promos: [
        { code: "WELCOME15", discountPct: 15, expiresAt: "2026-12-31", uses: "18 / 100", active: true },
        { code: "YEARLY20", discountPct: 20, expiresAt: "2026-12-15", uses: "7 / 50", active: true }
      ]
    };
  };

  app.buildInitialSettings = function () {
    return {
      visibility: "PUBLIC_WITH_PRICES",
      registration: "OPEN",
      salesPaused: false,
      maintenance: false,
      invoiceTtlHours: 24
    };
  };

  app.buildInitialInvites = function () {
    return [
      { code: "SCENOR-INV-8F3A", uses: "1 / 5", createdBy: "admin@scenor.ru", active: true },
      { code: "SCENOR-INV-2D9C", uses: "0 / 1", createdBy: "admin@scenor.ru", active: true }
    ];
  };

  app.buildInitialAuditLog = function () {
    return [
      "30.11 04:00 · SYSTEM · Бэкап чистой БД V2 завершён (142 МБ, проверка восстановления PASS)",
      "29.11 21:14 · admin@scenor.ru · Подтверждён счёт INV-2026-000138 (settlement_key: bank_sber_1|...|line-412)"
    ];
  };
})(window);
