/* ==========================================================================
   Scenor Admin — Модалки биллинга (admin/js/modals-billing.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.openAddPaymentMethodModal = function () {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Добавить ручной способ оплаты", function (body) {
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
        ui.closeModal();
        ui.showToast("Ручной способ оплаты «" + name + "» добавлен.");
        app.renderBilling();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [addBtn, cancelBtn]));
    });
  };

  app.openEditPaymentMethodModal = function (pm) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Настройка: " + pm.name, function (body) {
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
        ui.closeModal();
        ui.showToast("Реквизиты способа оплаты сохранены (действующие счета сохраняют свой снимок).");
        app.renderBilling();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  };

  app.openReceiptPreviewModal = function (inv) {
    var el = ui.el;
    ui.openModal("Просмотр чека — " + inv.id, function (body) {
      body.appendChild(el("div", { className: "receipt-preview" }, [
        el("div", { style: "font-weight: 800; font-size: 14.5px;", text: "Файл: " + inv.proofFile }),
        el("div", { text: "Плательщик: " + inv.userEmail + " (" + inv.userId + ")" }),
        el("div", { text: "Способ оплаты: " + inv.method }),
        el("div", { text: "Сумма в счёте (price_snapshot): " + ui.formatRub(inv.amountMinor) }),
        el("div", { text: "Фактически в чеке / выписке: " + ui.formatRub(inv.actualMinor || inv.amountMinor) }),
        el("div", { text: "Загружен: " + inv.proofSubmittedAt + " (срок счёта до " + inv.expiresAt + ")" }),
        el("div", { className: "mono muted", style: "word-break: break-all;", text: "proof_sha256: " + inv.proofSha256 })
      ]));

      var copyHashBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Скопировать SHA-256" });
      copyHashBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(inv.proofSha256).then(function () {
            ui.showToast("SHA-256 чека скопирован.");
          }, function () {
            ui.showToast("SHA-256: " + inv.proofSha256);
          });
        } else {
          ui.showToast("SHA-256: " + inv.proofSha256);
        }
      });
      var closeBtn = el("button", { type: "button", className: "btn btn--primary", text: "Закрыть" });
      closeBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [copyHashBtn, closeBtn]));
    });
  };

  app.openRejectInvoiceModal = function (invoice) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Отклонение счёта " + invoice.id, function (body) {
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
        ui.closeModal();
        ui.showToast("Счёт " + invoice.id + " отклонён. Причина записана в аудит.");
        app.syncChrome();
        app.renderBilling();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [submitBtn, cancelBtn]));
    });
  };

  app.openBalanceAdjustModal = function (preselectedUserId) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Ручная корректировка баланса", function (body) {
      body.appendChild(el("div", { className: "alert alert--warn" }, [
        el("div", { className: "alert__title", text: "Источник: MANUAL_ADMIN_ADJUSTMENT" }),
        el("div", { text: "Ручное начисление — не учитывается как реальное поступление денег в отчётах и сводке (§3.4, §4)." })
      ]));

      var picker = ui.createUserPicker({
        inputId: "adj-user-search",
        preselectedUserId: preselectedUserId,
        users: state.users
      });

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
        ui.closeModal();
        ui.showToast("Корректировка применена с пометкой «не реальное поступление денег».");
        app.renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  };
})(window);
