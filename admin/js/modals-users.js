/* ==========================================================================
   Scenor Admin — Модалки пользователей и лицензий (admin/js/modals-users.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.openUserPerksModal = function (user) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Скидка, рефералка и приглашения (" + user.id + ")", function (body) {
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
        ui.closeModal();
        ui.showToast("Персональные параметры для " + user.id + " сохранены.");
        app.renderUsers();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  };

  app.openLicenseDevicesModal = function (lic) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Устройства и лимит отвязок (" + lic.id + ")", function (body) {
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
            ui.showToast("Устройство " + d.name + " отвязано от " + lic.id + ".");
            app.openLicenseDevicesModal(lic);
            app.renderLicenses();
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
        ui.closeModal();
        ui.showToast("Лимит отвязок для " + lic.id + " обновлён (" + lic.unbindsUsed + "/" + lic.unbindsLimit + ").");
        app.renderLicenses();
      });
      var closeBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
      closeBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, closeBtn]));
    });
  };

  app.openRoleModal = function (user, isLastActiveAdmin) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Роль и права пользователя (" + user.id + ")", function (body) {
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
        ui.closeModal();
        ui.showToast("Роль пользователя " + user.id + " обновлена: " + newRole + " (authEpoch=" + user.authEpoch + ").");
        app.renderUsers();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [saveBtn, cancelBtn]));
    });
  };

  app.openResetTrialModal = function (user) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Сброс отказа триала Q-TRIAL-1 (" + user.id + ")", function (body) {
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
        ui.closeModal();
        ui.showToast("Отказ триала для " + user.id + " сброшен.");
        app.renderActiveTab();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  };

  app.openIssueLicenseModal = function (preselectedUserId) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Ручная выдача лицензии", function (body) {
      var picker = ui.createUserPicker({
        inputId: "iss-user-search",
        preselectedUserId: preselectedUserId,
        users: state.users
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
        ui.closeModal();
        ui.showToast("Лицензия " + newId + " выдана (Cache-Control: no-store).");
        app.renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  };
})(window);
