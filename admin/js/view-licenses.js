/* ==========================================================================
   Scenor Admin — Вкладка 4: Лицензии (/admin/licenses) (admin/js/view-licenses.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.renderLicenses = function () {
    var state = app.state;
    var el = ui.el;
    var root = document.getElementById("view-licenses");
    ui.clearNode(root);

    var topCard = el("div", { className: "card" }, [
      el("div", { className: "card__head" }, [
        el("div", null, [
          el("h2", { className: "card__title", text: "Реестр лицензий" }),
          el("p", { className: "card__desc", text: "Мутации под Subscription FOR UPDATE · key-bearing ответы с Cache-Control: no-store · ключи не пишутся в аудит" })
        ]),
        el("button", { type: "button", className: "btn btn--primary", id: "btn-issue-license", text: "+ Выдать лицензию вручную" })
      ])
    ]);
    topCard.querySelector("#btn-issue-license").addEventListener("click", function () { app.openIssueLicenseModal(); });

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
      app.renderLicenses();
    }
    licSearchBtn.addEventListener("click", applyLicSearch);
    licSearchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applyLicSearch(); });
    licClearBtn.addEventListener("click", function () { state.licenseSearch = ""; state.licenseFilter = "ALL"; app.renderLicenses(); });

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
      b.addEventListener("click", function () { state.licenseFilter = f.id; app.renderLicenses(); });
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
      var lSt = app.getLicenseStatusLabel(lic);
      var lockedByFull = lic.status === "BLOCKED" && app.isLicenseLockedByFullBlock(lic);

      var btnExtend = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Продлить +30д" });
      btnExtend.addEventListener("click", function () {
        lic.periodEnd = "2027-01-30";
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Продлена лицензия " + lic.id + " (+30 дн.)");
        ui.showToast("Лицензия " + lic.id + " продлена до " + lic.periodEnd);
        app.renderLicenses();
      });

      var btnReissue = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Перевыпуск" });
      btnReissue.addEventListener("click", function () {
        ui.showToast("Ключ " + lic.id + " перевыпущен (Cache-Control: no-store, ключ не записан в аудит).");
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Перевыпуск ключа " + lic.id + " (raw-ключ не логируется)");
      });

      var devCount = (lic.devices || []).length;
      var btnUnbind = el("button", { type: "button", className: "btn btn--warn btn--sm", text: "Устройства (" + devCount + ") / отвязки" });
      btnUnbind.addEventListener("click", function () {
        app.openLicenseDevicesModal(lic);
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
          app.openUnblockLicenseModal(lic);
        } else {
          var owner = state.users.find(function (u) { return u.id === lic.ownerId; }) || { id: lic.ownerId, email: lic.ownerEmail, authEpoch: 1 };
          app.openBlockModal(owner, "license", false, lic.id);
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
  };
})(window);
