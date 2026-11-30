/* ==========================================================================
   Scenor Admin — Вкладка 5: Тариф и триал (/admin/plans) (admin/js/view-plans.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.renderPlans = function () {
    var state = app.state;
    var el = ui.el;
    var root = document.getElementById("view-plans");
    ui.clearNode(root);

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
    tabPlan.addEventListener("click", function () { state.plansSubTab = "plan"; app.renderPlans(); });
    tabDisc.addEventListener("click", function () { state.plansSubTab = "discounts"; app.renderPlans(); });
    pSubtabs.appendChild(tabPlan);
    pSubtabs.appendChild(tabDisc);
    root.appendChild(pSubtabs);

    if (state.plansSubTab === "discounts") {
      app.renderDiscountsTab(root);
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

    var modHeader = el("div", { className: "card__head", style: "margin: 20px 0 8px;" }, [
      el("div", null, [
        el("h3", { className: "card__title", style: "font-size: 15px;", text: "Модули тарифа (цены и доступность)" }),
        el("p", { className: "card__desc", text: "Поля цены отображаются только для режима «Отдельно (опция)». Новый функциональный модуль также требует поддержки в devgpt и handshake." })
      ]),
      el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-add-module", text: "+ Добавить модуль" })
    ]);
    modHeader.querySelector("#btn-add-module").addEventListener("click", app.openAddModuleModal);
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
          modNames.push(mc.mod.name + " (+" + ui.formatRubPlain(p) + ")");
        }
      });
      var total = basePrice + extraCost + modCost;
      calcTotalEl.textContent = ui.formatRubPlain(total);
      calcBreakdownEl.textContent = "База (" + baseDevs + " устр.): " + ui.formatRubPlain(basePrice) +
        (extraDevs ? " + " + extraDevs + " доп. устр.: " + ui.formatRubPlain(extraCost) : "") +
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
      ui.showToast("Сохранена версия " + nextVer + " единого тарифа. Действующие счета не изменены.");
      app.renderPlans();
    });
    planCard.appendChild(savePlanBtn);
    root.appendChild(planCard);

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
  };

  app.openAddModuleModal = function () {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Добавить модуль к тарифу", function (body) {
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
        ui.closeModal();
        ui.showToast("Модуль «" + name + "» добавлен. Нажмите «Сохранить новую версию тарифа» для фиксации.");
        app.renderPlans();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [addBtn, cancelBtn]));
    });
  };

  app.renderDiscountsTab = function (root) {
    var state = app.state;
    var el = ui.el;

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
      ui.showToast("Базовый реферальный процент обновлён: " + state.discounts.referralPct + "%.");
    });
    refCard.appendChild(el("div", { className: "action-row" }, [
      el("div", { className: "field", style: "max-width: 240px;" }, [
        el("label", { className: "field__label", for: "disc-ref-pct", text: "Реферальное вознаграждение (%)" }),
        refPctInput
      ]),
      saveRefBtn
    ]));
    root.appendChild(refCard);

    var promoCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Промокоды и промоакции" }),
          el("p", { className: "card__desc", text: "Действуют только на новые счета; уже выставленные счета сохраняют свой price_snapshot." })
        ]),
        el("button", { type: "button", className: "btn btn--primary btn--sm", id: "btn-add-promo", text: "+ Создать промокод" })
      ])
    ]);
    promoCard.querySelector("#btn-add-promo").addEventListener("click", app.openAddPromoModal);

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
        ui.showToast("Промокод " + pr.code + (pr.active ? " включён." : " отключён."));
        app.renderPlans();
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
  };

  app.openAddPromoModal = function () {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Создать промокод", function (body) {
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
        ui.closeModal();
        ui.showToast("Промокод " + code + " создан.");
        app.renderPlans();
      });
      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [btn, cancelBtn]));
    });
  };
})(window);
