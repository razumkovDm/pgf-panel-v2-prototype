/* ==========================================================================
   Scenor Admin — Оркестратор и привязка событий (admin/js/app.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.syncChrome = function () {
    var state = app.state;
    var meta = app.TAB_META[state.tab] || app.TAB_META.overview;
    document.getElementById("demo-route-display").textContent = meta.route;
    document.getElementById("topbar-title").textContent = meta.title;
    document.getElementById("topbar-subtitle").textContent = meta.subtitle;

    var pendingCount = app.countPendingReviews();
    document.getElementById("nav-billing-count").textContent = String(pendingCount);

    var adminUser = state.users.find(function (u) { return u.id === "USR-0001"; });
    document.getElementById("sidebar-admin-epoch").textContent = String(adminUser ? adminUser.authEpoch : 1);

    var visLabel = app.VISIBILITY_LABELS[state.settings.visibility] || state.settings.visibility;
    var modeBadge = document.getElementById("topbar-mode-badge");
    modeBadge.textContent = visLabel +
      (state.settings.salesPaused ? " · Продажи на паузе" : "") +
      (state.settings.maintenance ? " · Техобслуживание ВКЛ" : " · Обслуживание выкл");
    modeBadge.className = "badge " + (state.settings.maintenance ? "badge--err" : (state.settings.salesPaused ? "badge--warn" : "badge--info"));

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
  };

  app.renderActiveTab = function () {
    app.syncChrome();
    var tab = app.state.tab;
    if (tab === "overview") app.renderOverview();
    else if (tab === "billing") app.renderBilling();
    else if (tab === "users") app.renderUsers();
    else if (tab === "licenses") app.renderLicenses();
    else if (tab === "plans") app.renderPlans();
    else if (tab === "settings") app.renderSettings();
  };

  app.switchTab = function (tabName) {
    if (!app.TAB_META[tabName]) tabName = "overview";
    app.state.tab = tabName;
    app.closeMobileSidebar();
    app.renderActiveTab();
  };

  app.openMobileSidebar = function () {
    document.getElementById("app-sidebar").classList.add("is-open");
    document.getElementById("sidebar-backdrop").hidden = false;
  };

  app.closeMobileSidebar = function () {
    document.getElementById("app-sidebar").classList.remove("is-open");
    document.getElementById("sidebar-backdrop").hidden = true;
  };

  app.applyUrlParams = function () {
    var state = app.state;
    var params = new URLSearchParams(window.location.search);
    var tabParam = params.get("tab");
    var stateParam = params.get("state");
    var qParam = params.get("q");
    var invParam = params.get("invoice");

    if (tabParam) {
      if (app.TAB_META[tabParam]) {
        state.tab = tabParam;
      } else {
        ui.setGlobalAlert("warn", "Неизвестный раздел URL", "Параметр tab=«" + tabParam + "» не найден. Открыта сводка /admin.");
      }
    }

    if (stateParam && ["ready", "loading", "empty", "error"].indexOf(stateParam) !== -1) {
      state.viewState = stateParam;
    }

    if (qParam) {
      state.userSearch = qParam;
      if (!tabParam) state.tab = "users";
      ui.setGlobalAlert("info", "Применён URL-поиск", "Параметр ?q=«" + qParam + "» выведен безопасно через textContent.");
    }

    if (invParam) {
      var found = state.invoices.find(function (i) { return i.id === invParam; });
      if (found) {
        state.selectedInvoiceId = found.id;
        state.mobileDetailOpen.billing = true;
        if (!tabParam) state.tab = "billing";
      } else {
        ui.setGlobalAlert("warn", "Счёт не найден", "Счёт ?invoice=«" + invParam + "» отсутствует в очереди.");
      }
    }
  };

  app.bindEvents = function () {
    var state = app.state;

    document.querySelectorAll(".nav-item[data-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ui.clearGlobalAlert();
        app.switchTab(btn.getAttribute("data-tab"));
      });
    });

    document.querySelectorAll(".nav-item[data-stub-route]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var r = btn.getAttribute("data-stub-route");
        app.closeMobileSidebar();
        ui.setGlobalAlert("info", "Срез 2 админки — " + r, "Раздел «" + r + "» входит в Срез 2 админки и не входит в Срез 1 (#642).");
      });
    });

    document.querySelectorAll(".demo-seg__btn[data-view-state]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.viewState = btn.getAttribute("data-view-state");
        app.renderActiveTab();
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
      app.switchTab("settings");
    });

    document.getElementById("demo-scenario-select").addEventListener("change", function (e) {
      ui.clearGlobalAlert();
      var targetTab = app.applyScenario(e.target.value);
      app.switchTab(targetTab);
    });

    document.getElementById("btn-test-xss").addEventListener("click", function () {
      var payload = "<img src=x onerror=alert(1)>";
      state.userSearch = payload;
      ui.setGlobalAlert("info", "XSS-тест через textContent", "В поиск передан payload: " + payload);
      app.switchTab("users");
    });

    document.getElementById("btn-reset-demo").addEventListener("click", function () {
      app.resetDemoFilters();
      ui.clearGlobalAlert();
      try {
        window.history.replaceState({}, "", window.location.pathname);
      } catch (e) {}
      app.switchTab("overview");
      ui.showToast("Состояние макета сброшено.");
    });

    document.getElementById("btn-retry-error").addEventListener("click", function () {
      state.viewState = "ready";
      try {
        var u = new URL(window.location.href);
        u.searchParams.delete("state");
        window.history.replaceState({}, "", u.toString());
      } catch (e) {}
      app.renderActiveTab();
    });

    document.getElementById("btn-empty-reset").addEventListener("click", function () {
      state.viewState = "ready";
      app.renderActiveTab();
    });

    document.getElementById("btn-open-sidebar").addEventListener("click", app.openMobileSidebar);
    document.getElementById("btn-close-sidebar").addEventListener("click", app.closeMobileSidebar);
    document.getElementById("sidebar-backdrop").addEventListener("click", app.closeMobileSidebar);

    ui.bindModalDismiss({
      backdropId: "admin-modal-backdrop",
      titleId: "modal-title",
      bodyId: "modal-body",
      closeBtnId: "btn-close-modal"
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        app.closeMobileSidebar();
      }
    });
  };

  app.init = function () {
    app.applyUrlParams();
    app.bindEvents();
    app.renderActiveTab();
  };

  app.init();
})(window);
