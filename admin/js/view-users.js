/* ==========================================================================
   Scenor Admin — Вкладка 3: Пользователи (/admin/users) (admin/js/view-users.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.renderUsers = function () {
    var state = app.state;
    var el = ui.el;
    var root = document.getElementById("view-users");
    ui.clearNode(root);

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
      state.usersShown = app.KEYSET_LIMIT;
      app.renderUsers();
    }
    searchBtn.addEventListener("click", applySearch);
    searchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applySearch(); });
    clearSearchBtn.addEventListener("click", function () { state.userSearch = ""; state.userFilter = "ALL"; app.renderUsers(); });

    searchCard.appendChild(el("div", { className: "action-row", style: "margin-bottom: 10px;" }, [
      el("div", { style: "flex: 1; min-width: 240px;" }, searchInput),
      searchBtn,
      clearSearchBtn
    ]));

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
        state.usersShown = app.KEYSET_LIMIT;
        app.renderUsers();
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
        app.renderUsers();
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

      var stMeta = app.USER_STATUS_META[u.cabinetStatus] || { label: u.cabinetStatus, cls: "badge--neutral" };
      var hasUnderlyingCabBlock = u.cabinetStatus === "FULL_ACCOUNT_BLOCKED" && u.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED";
      var stTitle = u.cabinetStatus + (hasUnderlyingCabBlock ? " (+ вид 1: CABINET_BLOCKED)" : "") + " · authEpoch=" + u.authEpoch;
      var balText = ui.formatRub(u.mainBalanceMinor) + (u.bonusBalanceMinor ? " (+" + ui.formatRub(u.bonusBalanceMinor) + ")" : "");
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
        state.usersShown += app.KEYSET_LIMIT;
        app.renderUsers();
      });
      uPag.appendChild(uMore);
    }
    usersCard.appendChild(uPag);
    split.appendChild(usersCard);

    var selUser = state.users.find(function (u) { return u.id === state.selectedUserId; }) || visibleUsers[0];
    var userDetail = el("div", { className: "card split-detail", id: "user-detail-card" });
    if (!selUser) {
      userDetail.appendChild(el("p", { className: "muted", text: "Выберите пользователя из таблицы." }));
    } else {
      var activeAdmins = state.users.filter(function (u) { return u.role === "ADMIN" && u.cabinetStatus === "ACTIVE"; }).length;
      var isLastActiveAdmin = selUser.role === "ADMIN" && selUser.cabinetStatus === "ACTIVE" && activeAdmins <= 1;
      var uStMeta = app.USER_STATUS_META[selUser.cabinetStatus] || { label: selUser.cabinetStatus, cls: "badge--neutral" };
      var uHasUnderlyingCab = selUser.cabinetStatus === "FULL_ACCOUNT_BLOCKED" && selUser.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED";
      var uStTitle = selUser.cabinetStatus + (uHasUnderlyingCab ? " (+ вид 1: CABINET_BLOCKED)" : "") + " · authEpoch=" + selUser.authEpoch;

      var backToUserList = el("button", { type: "button", className: "btn btn--secondary btn--sm mobile-back-btn", text: "← Назад к списку" });
      backToUserList.addEventListener("click", function () {
        state.mobileDetailOpen.users = false;
        app.renderUsers();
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
        el("dd", { text: ui.formatRub(selUser.mainBalanceMinor) + " / " + ui.formatRub(selUser.bonusBalanceMinor) }),
        el("dt", { text: "Скидка и рефералка" }),
        el("dd", { text: perksSummary }),
        el("dt", { text: "Статус триала" }),
        el("dd", { text: selUser.trialRefusal ? selUser.trialRefusal : "Отказов нет" })
      ]));

      var quickIssueBtn = el("button", { type: "button", className: "btn btn--primary btn--sm", text: "+ Выдать лицензию" });
      quickIssueBtn.addEventListener("click", function () { app.openIssueLicenseModal(selUser.id); });
      var quickRoleBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-change-role", text: "Роль и права (RBAC)" });
      quickRoleBtn.addEventListener("click", function () { app.openRoleModal(selUser, isLastActiveAdmin); });
      var quickPerksBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", id: "btn-user-perks", text: "Скидка и рефералка" });
      quickPerksBtn.addEventListener("click", function () { app.openUserPerksModal(selUser); });
      var quickBalBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Корректировка баланса" });
      quickBalBtn.addEventListener("click", function () { app.openBalanceAdjustModal(selUser.id); });
      var quickRow = el("div", { className: "action-row", style: "margin-bottom: 12px;" }, [quickIssueBtn, quickRoleBtn, quickPerksBtn, quickBalBtn]);
      if (selUser.trialRefusal) {
        var resetTrialBtn = el("button", { type: "button", className: "btn btn--warn btn--sm", text: "Сбросить отказ триала (Q-TRIAL-1)" });
        resetTrialBtn.addEventListener("click", function () { app.openResetTrialModal(selUser); });
        quickRow.appendChild(resetTrialBtn);
      }
      userDetail.appendChild(quickRow);

      var userLics = state.licenses.filter(function (l) { return l.ownerId === selUser.id; });
      userDetail.appendChild(el("hr", { className: "divider" }));
      userDetail.appendChild(el("h4", { style: "margin: 0 0 8px; font-size: 13.5px;", text: "Лицензии пользователя (" + userLics.length + ")" }));
      if (!userLics.length) {
        userDetail.appendChild(el("p", { className: "muted", style: "margin: 0 0 10px; font-size: 13px;", text: "У пользователя пока нет лицензий." }));
      } else {
        var licStack = el("div", { className: "action-stack", style: "margin-bottom: 12px;" });
        userLics.forEach(function (lic) {
          var lSt = app.getLicenseStatusLabel(lic);
          var lockedByFull = lic.status === "BLOCKED" && app.isLicenseLockedByFullBlock(lic);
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
              app.openUnblockLicenseModal(lic);
            } else {
              state.licenseSearch = lic.id;
              app.switchTab("licenses");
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

      b1.addEventListener("click", function () { app.openBlockModal(selUser, "cabinet", isLastActiveAdmin); });
      b2.addEventListener("click", function () { app.openBlockModal(selUser, "license", false); });
      b3.addEventListener("click", function () { app.openBlockModal(selUser, "full", isLastActiveAdmin); });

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
          app.openUnblockUserModal(selUser);
        });
        blockStack.appendChild(unblockBtn);
      }
      userDetail.appendChild(blockStack);
    }
    split.appendChild(userDetail);
    root.appendChild(split);
  };
})(window);
