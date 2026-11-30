/* ==========================================================================
   Scenor Admin — Вкладка 1: Сводка (/admin) (admin/js/view-overview.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.renderOverview = function () {
    var state = app.state;
    var el = ui.el;
    var root = document.getElementById("view-overview");
    ui.clearNode(root);

    var pendingCount = app.countPendingReviews();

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
        el("span", { className: "kpi-card__hint", text: (app.VISIBILITY_LABELS[state.settings.visibility] || "") + " · " + (app.REGISTRATION_LABELS[state.settings.registration] || "") })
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
    qBtns[0].addEventListener("click", function () { app.switchTab("billing"); });
    qBtns[1].addEventListener("click", function () { app.switchTab("users"); });
    qBtns[2].addEventListener("click", function () { app.openIssueLicenseModal(); });
    qBtns[3].addEventListener("click", function () { app.switchTab("plans"); });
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
      var stMeta = app.INVOICE_STATUS_META[inv.status] || { short: inv.status, label: inv.status, cls: "badge--neutral" };
      var openBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Сверить" });
      function goInvoice() {
        state.selectedInvoiceId = inv.id;
        state.billingSubTab = "queue";
        state.mobileDetailOpen.billing = true;
        app.switchTab("billing");
      }
      openBtn.addEventListener("click", function (e) { e.stopPropagation(); goInvoice(); });
      var tr = el("tr", { className: "is-clickable" }, [
        el("td", null, el("span", { className: "id-chip", text: inv.id })),
        el("td", { text: inv.userEmail }),
        el("td", { className: "nowrap", text: ui.formatRub(inv.amountMinor) }),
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
  };
})(window);
