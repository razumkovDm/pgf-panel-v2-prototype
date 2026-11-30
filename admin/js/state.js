/* ==========================================================================
   Scenor Admin — Состояние и доменные хелперы (admin/js/state.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};

  app.state = {
    tab: "overview",
    billingSubTab: "queue",
    paymentMethodsTab: "manual",
    viewState: "ready",
    scenario: "default",
    invoices: app.buildInitialInvoices(),
    invoiceFilter: "ALL",
    invoiceSearch: "",
    invoicesShown: app.KEYSET_LIMIT,
    selectedInvoiceId: "INV-2026-000142",
    mobileDetailOpen: { billing: false, users: false },
    paymentMethods: app.buildPaymentMethods(),
    users: app.buildInitialUsers(),
    userSearch: "",
    userFilter: "ALL",
    usersShown: app.KEYSET_LIMIT,
    selectedUserId: "USR-0002",
    licenses: app.buildInitialLicenses(),
    licenseSearch: "",
    licenseFilter: "ALL",
    plan: app.buildInitialPlan(),
    calcPreview: {
      period: "30",
      devices: 2,
      selectedModules: { seo: true }
    },
    plansSubTab: "plan",
    discounts: app.buildInitialDiscounts(),
    settings: app.buildInitialSettings(),
    invites: app.buildInitialInvites(),
    confirmedSettlements: {
      "bank_sber_1|2026-11-29|590000|rub|40817***8821|line-412": "INV-2026-000138"
    },
    auditLog: app.buildInitialAuditLog()
  };

  app.countPendingReviews = function () {
    return app.state.invoices.filter(function (inv) {
      return inv.status !== "PAID" &&
        inv.status !== "CREDITED_TO_BALANCE" &&
        inv.status !== "REJECTED" &&
        inv.status !== "DUPLICATE_INFLOW_LINKED";
    }).length;
  };

  app.isLicenseLockedByFullBlock = function (lic) {
    if (!lic) return false;
    var owner = app.state.users.find(function (u) { return u.id === lic.ownerId; });
    return lic.blockScope === "full" || Boolean(owner && owner.cabinetStatus === "FULL_ACCOUNT_BLOCKED");
  };

  app.getLicenseStatusLabel = function (lic) {
    var lSt = app.LICENSE_STATUS_META[lic.status] || { label: lic.status, cls: "badge--neutral" };
    if (lic.status !== "BLOCKED") return lSt;
    if (app.isLicenseLockedByFullBlock(lic)) {
      return {
        label: lic.blockScope === "license" ? "Заблокирована (вид 2 + вид 3)" : "Заблокирована (вид 3)",
        cls: lSt.cls
      };
    }
    if (lic.blockScope === "license") {
      return { label: "Заблокирована (вид 2)", cls: lSt.cls };
    }
    return lSt;
  };

  app.findDuplicateSettlementOwner = function (rawKey, currentInvoiceId) {
    var norm = rawKey.trim().toLowerCase();
    if (!norm) return null;
    if (app.state.confirmedSettlements[norm] && app.state.confirmedSettlements[norm] !== currentInvoiceId) {
      return app.state.confirmedSettlements[norm];
    }
    var clash = app.state.invoices.find(function (inv) {
      if (inv.id === currentInvoiceId) return false;
      if (inv.status === "REJECTED" || inv.status === "DUPLICATE_INFLOW_LINKED") return false;
      return inv.settlementKey && inv.settlementKey.trim().toLowerCase() === norm;
    });
    return clash ? clash.id : null;
  };

  app.resetDemoFilters = function () {
    var st = app.state;
    st.viewState = "ready";
    st.userSearch = "";
    st.userFilter = "ALL";
    st.invoiceSearch = "";
    st.invoiceFilter = "ALL";
    st.licenseSearch = "";
    st.licenseFilter = "ALL";
    st.mobileDetailOpen.billing = false;
    st.mobileDetailOpen.users = false;
  };

  app.applyScenario = function (sc) {
    var st = app.state;
    st.scenario = sc;
    if (sc === "duplicate_inflow") {
      st.selectedInvoiceId = "INV-2026-000141";
      st.billingSubTab = "queue";
      st.mobileDetailOpen.billing = true;
      return "billing";
    }
    if (sc === "last_admin") {
      st.selectedUserId = "USR-0001";
      st.mobileDetailOpen.users = true;
      return "users";
    }
    if (sc === "trial_reset") {
      st.selectedUserId = "USR-0003";
      st.mobileDetailOpen.users = true;
      return "users";
    }
    st.mobileDetailOpen.billing = false;
    st.mobileDetailOpen.users = false;
    return "overview";
  };
})(window);
