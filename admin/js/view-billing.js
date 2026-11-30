/* ==========================================================================
   Scenor Admin — Вкладка 2: Счета и оплаты (/admin/billing) (admin/js/view-billing.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.renderBilling = function () {
    var state = app.state;
    var el = ui.el;
    var root = document.getElementById("view-billing");
    ui.clearNode(root);

    var subtabs = el("div", { className: "subtabs", role: "tablist", "aria-label": "Подразделы биллинга" });
    var tabQueue = el("button", {
      type: "button",
      className: "subtab-btn",
      role: "tab",
      "aria-selected": state.billingSubTab === "queue" ? "true" : "false",
      text: "Очередь счетов (" + app.countPendingReviews() + ")"
    });
    var tabMethods = el("button", {
      type: "button",
      className: "subtab-btn",
      role: "tab",
      "aria-selected": state.billingSubTab === "methods" ? "true" : "false",
      text: "Способы оплаты (" + state.paymentMethods.filter(function (m) { return m.enabled; }).length + ")"
    });
    tabQueue.addEventListener("click", function () { state.billingSubTab = "queue"; app.renderBilling(); });
    tabMethods.addEventListener("click", function () { state.billingSubTab = "methods"; app.renderBilling(); });
    subtabs.appendChild(tabQueue);
    subtabs.appendChild(tabMethods);
    root.appendChild(subtabs);

    if (state.billingSubTab === "methods") {
      app.renderPaymentMethods(root);
      return;
    }

    var topCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Очередь ручных счетов" }),
          el("p", { className: "card__desc", text: "Сверка 1-к-1 (settlement_key) и защита от повторного зачёта одного поступления (§5.1)" })
        ]),
        el("button", { type: "button", className: "btn btn--warn", id: "btn-open-balance-modal", text: "Ручная корректировка баланса" })
      ])
    ]);
    topCard.querySelector("#btn-open-balance-modal").addEventListener("click", function () { app.openBalanceAdjustModal(); });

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
      state.invoicesShown = app.KEYSET_LIMIT;
      app.renderBilling();
    }
    invSearchBtn.addEventListener("click", applyInvSearch);
    invSearchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applyInvSearch(); });
    invClearBtn.addEventListener("click", function () { state.invoiceSearch = ""; app.renderBilling(); });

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
        state.invoicesShown = app.KEYSET_LIMIT;
        app.renderBilling();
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
    var nextCursor = hasMore && lastItem ? ui.encodeCursor(lastItem.createdAt, lastItem.uuid) : null;

    var split = el("div", { className: "split-grid" + (state.mobileDetailOpen.billing ? " is-detail-open" : "") });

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
      var stMeta = app.INVOICE_STATUS_META[inv.status] || { short: inv.status, label: inv.status, cls: "badge--neutral" };
      var tr = el("tr", { className: "is-clickable" + (inv.id === state.selectedInvoiceId ? " is-selected" : "") });
      function selectInv() {
        state.selectedInvoiceId = inv.id;
        state.mobileDetailOpen.billing = true;
        app.renderBilling();
      }
      tr.addEventListener("click", selectInv);
      var selBtn = el("button", { type: "button", className: "id-chip", text: inv.id });
      selBtn.addEventListener("click", function (e) { e.stopPropagation(); selectInv(); });
      tr.appendChild(el("td", null, selBtn));
      tr.appendChild(el("td", { text: inv.userEmail }));
      tr.appendChild(el("td", { className: "nowrap", text: ui.formatRub(inv.amountMinor) }));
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
        state.invoicesShown += app.KEYSET_LIMIT;
        app.renderBilling();
      });
      pagBar.appendChild(moreBtn);
    }
    listCard.appendChild(pagBar);
    split.appendChild(listCard);

    var selected = state.invoices.find(function (inv) { return inv.id === state.selectedInvoiceId; }) || visible[0];
    var detailCard = el("div", { className: "card split-detail", id: "billing-detail-card" });
    if (!selected) {
      detailCard.appendChild(el("p", { className: "muted", text: "Выберите счёт из списка для сверки." }));
    } else {
      var stMeta2 = app.INVOICE_STATUS_META[selected.status] || { label: selected.status, cls: "badge--neutral" };
      var backToBillList = el("button", { type: "button", className: "btn btn--secondary btn--sm mobile-back-btn", text: "← Назад к списку" });
      backToBillList.addEventListener("click", function () {
        state.mobileDetailOpen.billing = false;
        app.renderBilling();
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
      openReceiptBtn.addEventListener("click", function () { app.openReceiptPreviewModal(selected); });

      detailCard.appendChild(el("dl", { className: "kv-list", style: "margin-bottom: 14px;" }, [
        el("dt", { text: "Зафиксировано" }),
        el("dd", { text: ui.formatRub(selected.amountMinor) + " · " + selected.config }),
        el("dt", { text: "Фактически пришло" }),
        el("dd", { text: ui.formatRub(selected.actualMinor || selected.amountMinor) }),
        el("dt", { text: "Резерв баланса" }),
        el("dd", { text: selected.heldMinor ? ui.formatRub(selected.heldMinor) + " (held_minor заморожен)" : "0 ₽" }),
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

      function finalizeWithSettlement(statusToSet, logSuffix, toastText) {
        var val = skInput.value.trim();
        if (!val) {
          ui.clearNode(skErrBox);
          skErrBox.appendChild(el("div", { className: "alert__title", text: "Требуется settlement_key" }));
          skErrBox.appendChild(el("div", { text: "Укажите ключ фактического поступления для 1-к-1 привязки." }));
          skErrBox.hidden = false;
          ui.showToast("Укажите settlement_key для 1-к-1 привязки поступления.");
          skInput.focus();
          return;
        }
        var dupOwner = app.findDuplicateSettlementOwner(val, selected.id);
        if (dupOwner) {
          ui.clearNode(skErrBox);
          skErrBox.appendChild(el("div", { className: "alert__title", text: "409 DUPLICATE_PAYMENT_SETTLEMENT" }));
          skErrBox.appendChild(el("div", { text: "Поступление «" + val + "» уже закреплено за счётом " + dupOwner + ". Повторное исполнение невозможно (UNIQUE settlement_key)." }));
          skErrBox.hidden = false;
          state.auditLog.unshift("Сейчас · admin@scenor.ru · 409 DUPLICATE_PAYMENT_SETTLEMENT для " + selected.id + " (ключ «" + val + "» уже закреплён за " + dupOwner + ")");
          ui.showToast("409 DUPLICATE_PAYMENT_SETTLEMENT: поступление уже закреплено за " + dupOwner + ". Второго исполнения нет.");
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
        ui.showToast(toastText);
        app.syncChrome();
        app.renderBilling();
      }

      var actRow = el("div", { className: "action-row" });

      if (selected.status === "UNDERPAID_REVIEW" && !isFinal) {
        var btnUnderCredit = el("button", { type: "button", className: "btn btn--primary", text: "Зачесть факт (" + ui.formatRub(selected.actualMinor) + ") на баланс" });
        btnUnderCredit.addEventListener("click", function () {
          finalizeWithSettlement(
            "CREDITED_TO_BALANCE",
            "недоплата зачтена на основной баланс (CREDITED_TO_BALANCE, без выдачи лицензии)",
            "Фактическая сумма " + ui.formatRub(selected.actualMinor) + " зачтена на основной баланс (CREDITED_TO_BALANCE). Лицензия не выдана."
          );
        });
        actRow.appendChild(btnUnderCredit);
      } else if (selected.status === "OVERPAID_REVIEW" && !isFinal) {
        var diffMinor = Math.max(0, selected.actualMinor - selected.amountMinor);
        var btnOverCredit = el("button", { type: "button", className: "btn btn--primary", text: "Подтвердить + " + ui.formatRub(diffMinor) + " на баланс" });
        btnOverCredit.addEventListener("click", function () {
          finalizeWithSettlement("PAID", "подтверждён с зачислением излишка " + ui.formatRub(diffMinor) + " на баланс", "Счёт подтверждён, излишек " + ui.formatRub(diffMinor) + " зачислен на основной баланс.");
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
      btnReject.addEventListener("click", function () { app.openRejectInvoiceModal(selected); });
      actRow.appendChild(btnReject);

      if (selected.possibleDuplicate && !isFinal) {
        var btnDup = el("button", { type: "button", className: "btn btn--secondary", text: "Пометить дублем выписки" });
        btnDup.addEventListener("click", function () {
          selected.status = "DUPLICATE_INFLOW_LINKED";
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Счёт " + selected.id + " помечен как DUPLICATE_INFLOW_LINKED (" + selected.possibleDuplicate.linkedInvoiceId + ")");
          ui.showToast("Второе исполнение заблокировано: строка связана с " + selected.possibleDuplicate.linkedInvoiceId);
          app.syncChrome();
          app.renderBilling();
        });
        actRow.appendChild(btnDup);
      }

      detailCard.appendChild(actRow);
    }

    split.appendChild(detailCard);
    root.appendChild(split);
  };

  app.renderPaymentMethods = function (root) {
    var state = app.state;
    var el = ui.el;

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
    if (addPmBtn) addPmBtn.addEventListener("click", app.openAddPaymentMethodModal);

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
    tabManual.addEventListener("click", function () { state.paymentMethodsTab = "manual"; app.renderBilling(); });
    tabAuto.addEventListener("click", function () { state.paymentMethodsTab = "auto"; app.renderBilling(); });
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
          ui.showToast("Способ оплаты «" + pm.name + "» " + (pm.enabled ? "включён." : "отключён."));
          app.renderBilling();
        });

        var editBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Настроить" });
        editBtn.addEventListener("click", function () { app.openEditPaymentMethodModal(pm); });

        stack.appendChild(el("div", { className: "mode-row" }, [
          el("div", { className: "mode-row__info" }, [
            el("div", { className: "action-row" }, [
              el("span", { className: "mode-row__title", text: pm.name }),
              el("span", { className: "badge " + (pm.enabled ? "badge--ok" : "badge--neutral"), text: pm.enabled ? "Активен" : "Отключён" })
            ]),
            el("span", { className: "mode-row__desc", text: pm.requisites }),
            el("span", { className: "mode-row__desc", text: "Лимиты: " + ui.formatRubPlain(pm.minRub) + " – " + ui.formatRubPlain(pm.maxRub) + " · Комиссия: " + pm.feePct + "% · Роли: " + pm.roles })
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
  };
})(window);
