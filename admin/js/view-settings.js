/* ==========================================================================
   Scenor Admin — Вкладка 6: Режимы панели (/admin/settings)
   (admin/js/view-settings.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.renderSettings = function () {
    var state = app.state;
    var el = ui.el;
    var root = document.getElementById("view-settings");
    ui.clearNode(root);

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
      app.syncChrome();
      ui.showToast("Видимость переключена: " + (app.VISIBILITY_LABELS[visSel.value] || visSel.value));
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
      app.syncChrome();
      app.renderSettings();
      ui.showToast("Регистрация переключена: " + (app.REGISTRATION_LABELS[regSel.value] || regSel.value));
    });

    var ttlInput = el("input", { type: "number", className: "input", id: "set-invoice-ttl", min: "1", max: "168", value: String(state.settings.invoiceTtlHours) });
    var saveTtlBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-save-ttl", text: "Сохранить срок" });
    saveTtlBtn.addEventListener("click", function () {
      state.settings.invoiceTtlHours = Math.max(1, Math.min(168, Number(ttlInput.value) || 24));
      state.auditLog.unshift("Сейчас · admin@scenor.ru · Срок действия ручного счёта по умолчанию → " + state.settings.invoiceTtlHours + " ч");
      ui.showToast("Срок действия новых ручных счетов: " + state.settings.invoiceTtlHours + " ч (действующие счета не изменены).");
    });

    var salesBtn = el("button", {
      type: "button",
      className: state.settings.salesPaused ? "btn btn--warn btn--sm" : "btn btn--secondary btn--sm",
      text: state.settings.salesPaused ? "Включена — снять паузу" : "Выключена — поставить паузу"
    });
    salesBtn.addEventListener("click", function () {
      if (!state.settings.salesPaused) {
        app.confirmCriticalMode(
          "Поставить продажи на паузу (SALES_PAUSED)?",
          "Новые покупки и выставление счетов будут временно остановлены. Уже выданные лицензии продолжат работать.",
          function () {
            state.settings.salesPaused = true;
            state.auditLog.unshift("Сейчас · admin@scenor.ru · Включена пауза продаж (SALES_PAUSED)");
            app.syncChrome();
            app.renderSettings();
            ui.showToast("Пауза продаж включена.");
          }
        );
      } else {
        state.settings.salesPaused = false;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Снята пауза продаж (SALES_PAUSED)");
        app.syncChrome();
        app.renderSettings();
        ui.showToast("Пауза продаж снята.");
      }
    });

    var maintBtn = el("button", {
      type: "button",
      className: state.settings.maintenance ? "btn btn--danger btn--sm" : "btn btn--secondary btn--sm",
      text: state.settings.maintenance ? "Включён — выключить" : "Выключен — включить"
    });
    maintBtn.addEventListener("click", function () {
      if (!state.settings.maintenance) {
        app.confirmCriticalMode(
          "Включить режим техобслуживания (MAINTENANCE)?",
          "Клиентский кабинет перейдёт в режим обслуживания. Справка /docs, /wiki и POST /api/licenses/handshake действующих лицензий продолжат работать (§15).",
          function () {
            state.settings.maintenance = true;
            state.auditLog.unshift("Сейчас · admin@scenor.ru · Включён режим техобслуживания (MAINTENANCE)");
            app.syncChrome();
            app.renderSettings();
            ui.showToast("Режим техобслуживания включён (/docs, /wiki и handshake работают).");
          }
        );
      } else {
        state.settings.maintenance = false;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Выключен режим техобслуживания (MAINTENANCE)");
        app.syncChrome();
        app.renderSettings();
        ui.showToast("Режим техобслуживания выключен.");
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
      ui.showToast("Создан инвайт-код: " + code);
      app.renderSettings();
    });

    var invStack = el("div", { className: "action-stack" });
    state.invites.forEach(function (inv) {
      var copyBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Копировать" });
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(inv.code).then(function () { ui.showToast("Инвайт " + inv.code + " скопирован."); }, function () { ui.showToast("Инвайт: " + inv.code); });
        } else {
          ui.showToast("Инвайт: " + inv.code);
        }
      });
      var revBtn = el("button", { type: "button", className: "btn btn--danger btn--sm", disabled: !inv.active, text: inv.active ? "Отозвать" : "Отозван" });
      revBtn.addEventListener("click", function () {
        inv.active = false;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Отозван инвайт-код " + inv.code);
        ui.showToast("Инвайт-код " + inv.code + " отозван.");
        app.renderSettings();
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
  };

  app.confirmCriticalMode = function (title, desc, onConfirm) {
    var el = ui.el;
    ui.openModal(title, function (body) {
      body.appendChild(el("div", { className: "alert alert--warn", text: desc }));
      var yesBtn = el("button", { type: "button", className: "btn btn--danger", text: "Подтвердить включение" });
      yesBtn.addEventListener("click", function () {
        ui.closeModal();
        onConfirm();
      });
      var noBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      noBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [yesBtn, noBtn]));
    });
  };
})(window);
