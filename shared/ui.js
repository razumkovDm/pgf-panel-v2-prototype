/* ==========================================================================
   Scenor — Общие DOM/UI-утилиты (panel_v2_design/shared/ui.js)
   Чистый JS без сборки и type="module". Строго textContent / createElement.
   Единый глобальный неймспейс: window.PanelV2Shared
   ========================================================================== */
(function (global) {
  "use strict";

  var modalConfig = {
    backdropId: "admin-modal-backdrop",
    titleId: "modal-title",
    bodyId: "modal-body",
    closeBtnId: "btn-close-modal"
  };

  var lastFocusedEl = null;
  var lastFocusedId = null;
  var pendingFocusRestoreToken = 0;
  var modalDismissBound = false;
  var toastTimer = null;

  function focusWithoutScroll(target) {
    if (!target || typeof target.focus !== "function") return;
    try {
      target.focus({ preventScroll: true });
    } catch (e) {
      try {
        target.focus();
      } catch (e2) {}
    }
  }

  function scheduleFocusRestore(backdropId, restoreTarget, restoreId) {
    var token = ++pendingFocusRestoreToken;
    var run = function () {
      if (token !== pendingFocusRestoreToken) return;
      if (isModalOpen({ backdropId: backdropId })) return;

      var backdrop = document.getElementById(backdropId);
      var active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        active !== document.documentElement &&
        (!backdrop || !backdrop.contains(active))
      ) {
        return;
      }

      var target = null;
      if (restoreTarget && document.contains(restoreTarget) && (!backdrop || !backdrop.contains(restoreTarget))) {
        target = restoreTarget;
      } else if (restoreId) {
        var successor = document.getElementById(restoreId);
        if (successor && document.contains(successor) && (!backdrop || !backdrop.contains(successor))) {
          target = successor;
        }
      }

      if (target && !target.disabled && !target.hidden && (!target.closest || !target.closest("[hidden]"))) {
        focusWithoutScroll(target);
      }
    };

    if (typeof Promise === "function") {
      Promise.resolve().then(run);
    } else {
      setTimeout(run, 0);
    }
  }

  function encodeCursor(iso, uuid) {
    var raw = "v2|" + iso + "|" + uuid;
    try {
      return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch (e) {
      return raw;
    }
  }

  function formatRub(minor) {
    var rub = Math.round(minor / 100);
    return rub.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }

  function formatRubPlain(rub) {
    return Math.round(rub).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "className") {
          node.className = attrs[k];
        } else if (k === "text") {
          node.textContent = attrs[k];
        } else if (k === "disabled") {
          node.disabled = Boolean(attrs[k]);
        } else if (k === "hidden") {
          node.hidden = Boolean(attrs[k]);
        } else if (k === "checked") {
          node.checked = Boolean(attrs[k]);
        } else if (k === "value") {
          node.value = attrs[k];
        } else {
          node.setAttribute(k, attrs[k]);
        }
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (ch) {
        if (ch === null || ch === undefined) return;
        if (typeof ch === "string") {
          node.appendChild(document.createTextNode(ch));
        } else {
          node.appendChild(ch);
        }
      });
    }
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function showToast(msg, opts) {
    var toastId = (opts && opts.toastId) || "toast";
    var durationMs = (opts && opts.durationMs) || 4200;
    var toast = document.getElementById(toastId);
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.hidden = true;
    }, durationMs);
  }

  function setGlobalAlert(kind, title, text, opts) {
    var alertId = (opts && opts.alertId) || "global-alert";
    var box = document.getElementById(alertId);
    if (!box) return;
    clearNode(box);
    box.className = "alert alert--" + kind;
    box.appendChild(el("div", { className: "alert__title", text: title }));
    if (text) {
      box.appendChild(el("div", { text: text }));
    }
    box.hidden = false;
  }

  function clearGlobalAlert(opts) {
    var alertId = (opts && opts.alertId) || "global-alert";
    var box = document.getElementById(alertId);
    if (!box) return;
    clearNode(box);
    box.hidden = true;
  }

  function configureModal(opts) {
    if (!opts) return;
    if (opts.backdropId) modalConfig.backdropId = opts.backdropId;
    if (opts.titleId) modalConfig.titleId = opts.titleId;
    if (opts.bodyId) modalConfig.bodyId = opts.bodyId;
    if (opts.closeBtnId) modalConfig.closeBtnId = opts.closeBtnId;
  }

  function isModalOpen(opts) {
    var backdropId = (opts && opts.backdropId) || modalConfig.backdropId;
    var backdrop = document.getElementById(backdropId);
    return Boolean(backdrop && !backdrop.hidden);
  }

  function openModal(title, builderFn, opts) {
    var backdropId = (opts && opts.backdropId) || modalConfig.backdropId;
    var titleId = (opts && opts.titleId) || modalConfig.titleId;
    var bodyId = (opts && opts.bodyId) || modalConfig.bodyId;

    var backdrop = document.getElementById(backdropId);
    var titleEl = document.getElementById(titleId);
    var bodyEl = document.getElementById(bodyId);
    if (!backdrop || !titleEl || !bodyEl) return;

    pendingFocusRestoreToken += 1;

    if (backdrop.hidden) {
      lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      lastFocusedId = lastFocusedEl && lastFocusedEl.id ? lastFocusedEl.id : null;
    }

    titleEl.textContent = title;
    clearNode(bodyEl);
    if (typeof builderFn === "function") {
      builderFn(bodyEl);
    }
    backdrop.hidden = false;

    var firstInput = bodyEl.querySelector("input:not([hidden]):not(:disabled), select:not([hidden]):not(:disabled), textarea:not([hidden]):not(:disabled), button:not([hidden]):not(:disabled)");
    if (firstInput && typeof firstInput.focus === "function") {
      focusWithoutScroll(firstInput);
    } else {
      var closeBtn = document.getElementById((opts && opts.closeBtnId) || modalConfig.closeBtnId);
      if (closeBtn && typeof closeBtn.focus === "function") {
        focusWithoutScroll(closeBtn);
      }
    }
  }

  function closeModal(opts) {
    var backdropId = (opts && opts.backdropId) || modalConfig.backdropId;
    var backdrop = document.getElementById(backdropId);
    if (!backdrop || backdrop.hidden) return;
    backdrop.hidden = true;
    var restoreTarget = lastFocusedEl;
    var restoreId = lastFocusedId;
    lastFocusedEl = null;
    lastFocusedId = null;
    scheduleFocusRestore(backdropId, restoreTarget, restoreId);
  }

  function bindModalDismiss(opts) {
    if (opts) configureModal(opts);
    if (modalDismissBound) return;
    modalDismissBound = true;

    var closeBtn = document.getElementById(modalConfig.closeBtnId);
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        closeModal();
      });
    }

    var backdrop = document.getElementById(modalConfig.backdropId);
    if (backdrop) {
      backdrop.addEventListener("click", function (e) {
        if (e.target && e.target.id === modalConfig.backdropId) {
          closeModal();
        }
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isModalOpen()) {
        closeModal();
      }
    });
  }

  function createUserPicker(configOrInputId, preselectedUserIdArg, usersArg) {
    var cfg = typeof configOrInputId === "object" && configOrInputId !== null
      ? configOrInputId
      : {
        inputId: configOrInputId,
        preselectedUserId: preselectedUserIdArg,
        users: usersArg
      };

    var usersList = Array.isArray(cfg.users) ? cfg.users : [];
    var inputId = cfg.inputId || "user-picker-search";
    var preselectedUserId = cfg.preselectedUserId || null;
    var maxResults = cfg.maxResults || 5;
    var placeholder = cfg.placeholder || "Введите ID, email или @telegram...";
    var hintText = cfg.hintText || "Живой поиск на сервере (макс. 5 совпадений) — удобно при 2 000+ пользователей.";
    var emptyText = cfg.emptyText || "Пользователи не найдены — уточните ID, email или @telegram.";

    var selectedUser = preselectedUserId
      ? (usersList.find(function (u) { return u.id === preselectedUserId; }) || null)
      : null;

    var wrap = el("div", { className: "user-picker" });
    var searchInput = el("input", {
      type: "search",
      className: "input",
      id: inputId,
      placeholder: placeholder
    });
    var selectedBox = el("div", { className: "user-picker__selected", hidden: true });
    var listBox = el("div", { className: "user-picker__list" });
    var hintEl = el("span", {
      className: "field__hint",
      text: hintText
    });

    function renderPicker() {
      clearNode(selectedBox);
      clearNode(listBox);

      if (selectedUser) {
        searchInput.hidden = true;
        listBox.hidden = true;
        hintEl.hidden = true;
        selectedBox.hidden = false;

        var changeBtn = el("button", { type: "button", className: "btn btn--secondary btn--sm", text: "Изменить" });
        changeBtn.addEventListener("click", function () {
          selectedUser = null;
          searchInput.value = "";
          renderPicker();
          searchInput.focus();
        });

        selectedBox.appendChild(el("div", null, [
          el("span", { className: "mono", style: "font-weight: 700;", text: selectedUser.id }),
          el("span", { text: " · " + selectedUser.email + " (" + selectedUser.telegram + ")" })
        ]));
        selectedBox.appendChild(changeBtn);
        return;
      }

      searchInput.hidden = false;
      hintEl.hidden = false;
      selectedBox.hidden = true;

      var q = searchInput.value.trim().toLowerCase();
      var matches = usersList.filter(function (u) {
        if (!q) return true;
        return u.id.toLowerCase().indexOf(q) !== -1 ||
          u.email.toLowerCase().indexOf(q) !== -1 ||
          u.telegram.toLowerCase().indexOf(q) !== -1;
      }).slice(0, maxResults);

      if (!matches.length) {
        listBox.hidden = false;
        listBox.appendChild(el("div", {
          className: "muted",
          style: "padding: 8px 11px; font-size: 13px;",
          text: emptyText
        }));
        return;
      }

      listBox.hidden = false;
      matches.forEach(function (u) {
        var itemBtn = el("button", { type: "button", className: "user-picker__item" }, [
          el("span", null, [
            el("span", { className: "mono", style: "font-weight: 700;", text: u.id }),
            el("span", { text: " · " + u.email })
          ]),
          el("span", { className: "muted", style: "font-size: 12px;", text: u.telegram })
        ]);
        itemBtn.addEventListener("click", function () {
          selectedUser = u;
          renderPicker();
        });
        listBox.appendChild(itemBtn);
      });
    }

    searchInput.addEventListener("input", renderPicker);
    wrap.appendChild(searchInput);
    wrap.appendChild(selectedBox);
    wrap.appendChild(listBox);
    wrap.appendChild(hintEl);
    renderPicker();

    return {
      root: wrap,
      getSelectedUser: function () { return selectedUser; }
    };
  }

  global.PanelV2Shared = {
    el: el,
    clearNode: clearNode,
    formatRub: formatRub,
    formatRubPlain: formatRubPlain,
    encodeCursor: encodeCursor,
    showToast: showToast,
    setGlobalAlert: setGlobalAlert,
    clearGlobalAlert: clearGlobalAlert,
    configureModal: configureModal,
    isModalOpen: isModalOpen,
    openModal: openModal,
    closeModal: closeModal,
    bindModalDismiss: bindModalDismiss,
    createUserPicker: createUserPicker
  };
})(window);
