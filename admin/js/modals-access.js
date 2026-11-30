/* ==========================================================================
   Scenor Admin — Модалки блокировок и разблокировок (§13, F-642-R7)
   (admin/js/modals-access.js)
   ========================================================================== */
(function (global) {
  "use strict";

  var app = global.AdminApp = global.AdminApp || {};
  var ui = global.PanelV2Shared;

  app.openBlockModal = function (user, kind, isLastActiveAdmin, preselectedLicId) {
    var state = app.state;
    var el = ui.el;
    var titles = {
      cabinet: "1. Блокировка кабинета (" + user.id + ")",
      license: "2. Блокировка конкретной лицензии (" + user.id + ")",
      full: "3. Полная блокировка аккаунта со всеми лицензиями (" + user.id + ")"
    };
    ui.openModal(titles[kind], function (body) {
      if (isLastActiveAdmin) {
        body.appendChild(el("div", { className: "alert alert--err" }, [
          el("div", { className: "alert__title", text: "409 LAST_ADMIN_PROTECTED" }),
          el("div", { text: "Нельзя заблокировать или снять права с последнего активного ADMIN (" + user.email + ")." })
        ]));
        var okBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        okBtn.addEventListener("click", ui.closeModal);
        body.appendChild(okBtn);
        return;
      }

      if (kind === "cabinet" && user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
        body.appendChild(el("div", { className: "alert alert--err" }, [
          el("div", { className: "alert__title", text: "409 BLOCK_SCOPE_CONFLICT" }),
          el("div", { text: "Для пользователя " + user.id + " уже действует полная блокировка аккаунта (вид 3). Применение блокировки кабинета (вид 1) поверх вида 3 запрещено (§13) — сначала снимите полную блокировку аккаунта." })
        ]));
        var conflictBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        conflictBtn.addEventListener("click", ui.closeModal);
        body.appendChild(conflictBtn);
        return;
      }

      if (kind === "cabinet" && user.cabinetStatus === "CABINET_BLOCKED") {
        body.appendChild(el("div", { className: "alert alert--warn" }, [
          el("div", { className: "alert__title", text: "Блокировка кабинета (вид 1) уже активна" }),
          el("div", { text: "Кабинет пользователя " + user.id + " уже заблокирован. Повторное применение не требуется." })
        ]));
        var alreadyCabBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        alreadyCabBtn.addEventListener("click", ui.closeModal);
        body.appendChild(alreadyCabBtn);
        return;
      }

      if (kind === "full" && user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
        body.appendChild(el("div", { className: "alert alert--warn" }, [
          el("div", { className: "alert__title", text: "Полная блокировка аккаунта (вид 3) уже активна" }),
          el("div", { text: "Аккаунт " + user.id + " и все его лицензии уже полностью заблокированы." })
        ]));
        var alreadyFullBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        alreadyFullBtn.addEventListener("click", ui.closeModal);
        body.appendChild(alreadyFullBtn);
        return;
      }

      if (kind === "license") {
        var userLics = state.licenses.filter(function (l) { return l.ownerId === user.id; });
        if (!userLics.length) {
          body.appendChild(el("div", { className: "alert alert--warn" }, [
            el("div", { className: "alert__title", text: "Нет лицензий для блокировки" }),
            el("div", { text: "У пользователя " + user.id + " (" + user.email + ") нет лицензий. Действие недоступно." })
          ]));
          var closeEmptyBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
          closeEmptyBtn.addEventListener("click", ui.closeModal);
          body.appendChild(closeEmptyBtn);
          return;
        }
        var licSel = el("select", { className: "select", id: "block-lic-select" });
        userLics.forEach(function (l) {
          var suffix = l.status === "BLOCKED"
            ? (l.blockScope === "full" ? " · забл. видом 3" : " · уже забл. видом 2")
            : "";
          licSel.appendChild(el("option", { value: l.id, text: l.id + " (" + l.modules + ")" + suffix }));
        });
        if (preselectedLicId && userLics.some(function (l) { return l.id === preselectedLicId; })) {
          licSel.value = preselectedLicId;
        }
        body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "block-lic-select", text: "Лицензия к блокировке" }), licSel]));
      } else {
        var authInfoText = "Будет выполнен немедленный инкремент authEpoch (" + user.authEpoch + " → " + (user.authEpoch + 1) + ") и запись в append-only аудит.";
        if (kind === "full" && user.cabinetStatus === "CABINET_BLOCKED") {
          authInfoText += " Независимая блокировка кабинета (вид 1) сохранится под полной блокировкой (вид 3): при снятии вида 3 кабинет вернётся в статус «Кабинет забл.» (CABINET_BLOCKED).";
        }
        body.appendChild(el("div", { className: "alert alert--info", text: authInfoText }));
      }

      var reasonInput = el("textarea", { className: "textarea", id: "block-reason-input", placeholder: "Обязательная причина блокировки..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "block-reason-input", text: "Причина блокировки (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var applyBtn = el("button", { type: "button", className: "btn btn--danger", text: "Применить блокировку" });
      applyBtn.addEventListener("click", function () {
        var reason = reasonInput.value.trim();
        if (reason.length < 5) {
          errBox.textContent = "Укажите обязательную причину (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        if (kind === "cabinet") {
          if (user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
            errBox.textContent = "409 BLOCK_SCOPE_CONFLICT: нельзя применить блокировку кабинета (вид 1) поверх полной блокировки (вид 3).";
            errBox.hidden = false;
            return;
          }
          if (user.cabinetStatus === "CABINET_BLOCKED") {
            errBox.textContent = "Блокировка кабинета (вид 1) уже активна.";
            errBox.hidden = false;
            return;
          }
          user.cabinetStatus = "CABINET_BLOCKED";
          delete user.prevCabinetStatusBeforeFullBlock;
          user.authEpoch += 1;
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Блокировка кабинета (вид 1, authEpoch=" + user.authEpoch + ") для " + user.id + ": " + reason);
        } else if (kind === "full") {
          if (user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
            errBox.textContent = "Полная блокировка аккаунта (вид 3) уже активна.";
            errBox.hidden = false;
            return;
          }
          var prevCabinetStatus = user.cabinetStatus;
          user.prevCabinetStatusBeforeFullBlock = prevCabinetStatus;
          user.cabinetStatus = "FULL_ACCOUNT_BLOCKED";
          user.authEpoch += 1;
          state.licenses.forEach(function (l) {
            if (l.ownerId === user.id) {
              if (l.status !== "BLOCKED") {
                l.prevStatusBeforeBlock = l.status;
                l.status = "BLOCKED";
                l.blockScope = "full";
              } else if (!l.blockScope) {
                l.blockScope = "full";
              }
            }
          });
          state.auditLog.unshift(
            "Сейчас · admin@scenor.ru · Полная блокировка аккаунта и лицензий (вид 3, authEpoch=" + user.authEpoch + ")" +
            (prevCabinetStatus === "CABINET_BLOCKED" ? " поверх независимой блокировки кабинета (вид 1)" : "") +
            " для " + user.id + ": " + reason
          );
        } else {
          var targetLicId = body.querySelector("#block-lic-select").value;
          var targetLic = state.licenses.find(function (l) { return l.id === targetLicId && l.ownerId === user.id; });
          if (!targetLic) {
            errBox.textContent = "Лицензия не принадлежит пользователю " + user.id + ".";
            errBox.hidden = false;
            return;
          }
          if (targetLic.status !== "BLOCKED") {
            targetLic.prevStatusBeforeBlock = targetLic.status;
          }
          targetLic.status = "BLOCKED";
          targetLic.blockScope = "license";
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Блокировка лицензии " + targetLic.id + " (вид 2) для " + user.id + ": " + reason);
        }
        ui.closeModal();
        ui.showToast("Блокировка (" + kind + ") применена и записана в аудит.");
        app.renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [applyBtn, cancelBtn]));
    });
  };

  app.openUnblockUserModal = function (user) {
    var state = app.state;
    var el = ui.el;
    var isFull = user.cabinetStatus === "FULL_ACCOUNT_BLOCKED";
    var title = isFull
      ? "Разблокировка аккаунта — вид 3 (" + user.id + ")"
      : "Разблокировка кабинета — вид 1 (" + user.id + ")";
    ui.openModal(title, function (body) {
      if (user.cabinetStatus === "ACTIVE") {
        body.appendChild(el("div", { className: "alert alert--info", text: "Аккаунт и кабинет пользователя " + user.id + " уже активны." }));
        var closeActiveBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        closeActiveBtn.addEventListener("click", ui.closeModal);
        body.appendChild(closeActiveBtn);
        return;
      }

      var keepsCabinetBlock = isFull && user.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED";
      var infoText = isFull
        ? "Снимается полная блокировка аккаунта (вид 3) и связанные с ней блокировки лицензий. Лицензии с независимой блокировкой (вид 2) останутся заблокированными."
        : "Снимается только блокировка кабинета (вид 1). Независимые блокировки отдельных лицензий (вид 2) не затрагиваются.";
      body.appendChild(el("div", { className: "alert alert--info", text: infoText }));

      if (keepsCabinetBlock) {
        body.appendChild(el("div", { className: "alert alert--warn" }, [
          el("div", { className: "alert__title", text: "Сохранится независимая блокировка кабинета (вид 1)" }),
          el("div", { text: "До полной блокировки (вид 3) у " + user.id + " уже действовала блокировка кабинета (вид 1). После снятия вида 3 статус вернётся в «Кабинет забл.» (CABINET_BLOCKED) — снять вид 1 можно отдельным действием с собственной причиной." })
        ]));
      }

      var reasonInput = el("textarea", { className: "textarea", id: "unblock-user-reason", placeholder: "Обязательная причина разблокировки..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "unblock-user-reason", text: "Причина разблокировки (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var applyBtn = el("button", { type: "button", className: "btn btn--ok", text: isFull ? "Разблокировать аккаунт" : "Разблокировать кабинет" });
      applyBtn.addEventListener("click", function () {
        if (user.cabinetStatus === "ACTIVE") {
          errBox.textContent = "Аккаунт и кабинет пользователя " + user.id + " уже активны.";
          errBox.hidden = false;
          return;
        }
        var reason = reasonInput.value.trim();
        if (reason.length < 5) {
          errBox.textContent = "Укажите обязательную причину разблокировки (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        if (user.cabinetStatus === "FULL_ACCOUNT_BLOCKED") {
          var restoredStatus = user.prevCabinetStatusBeforeFullBlock === "CABINET_BLOCKED" ? "CABINET_BLOCKED" : "ACTIVE";
          user.cabinetStatus = restoredStatus;
          delete user.prevCabinetStatusBeforeFullBlock;
          var keptIndependent = 0;
          state.licenses.forEach(function (l) {
            if (l.ownerId === user.id && l.status === "BLOCKED") {
              if (l.blockScope === "license") {
                keptIndependent += 1;
              } else {
                l.status = l.prevStatusBeforeBlock || "ACTIVE";
                delete l.prevStatusBeforeBlock;
                l.blockScope = null;
              }
            }
          });
          var auditNotes = [];
          if (restoredStatus === "CABINET_BLOCKED") {
            auditNotes.push("независимая блокировка кабинета (вид 1) сохранена (CABINET_BLOCKED)");
          }
          if (keptIndependent) {
            auditNotes.push("сохранено независимых блокировок лицензий (вид 2): " + keptIndependent);
          }
          var auditNoteText = auditNotes.length ? " · " + auditNotes.join("; ") : "";
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Разблокировка аккаунта (вид 3) для " + user.id + auditNoteText + ": " + reason);
          ui.closeModal();
          if (restoredStatus === "CABINET_BLOCKED") {
            ui.showToast(keptIndependent
              ? "Полная блокировка (вид 3) для " + user.id + " снята; кабинет остался заблокирован (вид 1, CABINET_BLOCKED), независимо заблокированных лицензий осталось: " + keptIndependent + "."
              : "Полная блокировка (вид 3) для " + user.id + " снята; независимая блокировка кабинета (вид 1, CABINET_BLOCKED) сохранена.");
          } else {
            ui.showToast(keptIndependent
              ? "Аккаунт " + user.id + " разблокирован; независимо заблокированных лицензий осталось: " + keptIndependent + "."
              : "Аккаунт " + user.id + " и его лицензии разблокированы.");
          }
        } else {
          user.cabinetStatus = "ACTIVE";
          delete user.prevCabinetStatusBeforeFullBlock;
          state.auditLog.unshift("Сейчас · admin@scenor.ru · Разблокировка кабинета (вид 1) для " + user.id + ": " + reason);
          ui.closeModal();
          ui.showToast("Кабинет " + user.id + " разблокирован. Независимые блокировки лицензий не затронуты.");
        }
        app.renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [applyBtn, cancelBtn]));
    });
  };

  app.openUnblockLicenseModal = function (lic) {
    var state = app.state;
    var el = ui.el;
    ui.openModal("Разблокировка лицензии — вид 2 (" + lic.id + ")", function (body) {
      if (app.isLicenseLockedByFullBlock(lic)) {
        body.appendChild(el("div", { className: "alert alert--err" }, [
          el("div", { className: "alert__title", text: "409 FULL_ACCOUNT_BLOCK_ACTIVE" }),
          el("div", { text: "Лицензия " + lic.id + " заблокирована в рамках полной блокировки аккаунта " + lic.ownerId + " (вид 3). Отдельная разблокировка лицензии запрещена (§13) — снимите полную блокировку аккаунта в карточке пользователя." })
        ]));
        var closeBlockedBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Закрыть" });
        closeBlockedBtn.addEventListener("click", ui.closeModal);
        body.appendChild(closeBlockedBtn);
        return;
      }

      body.appendChild(el("div", {
        className: "alert alert--info",
        text: "Снимается блокировка лицензии " + lic.id + " (" + lic.maskedKey + "). Статус кабинета владельца (" + lic.ownerId + ") не изменяется."
      }));

      var reasonInput = el("textarea", { className: "textarea", id: "unblock-lic-reason", placeholder: "Обязательная причина разблокировки лицензии..." });
      var errBox = el("div", { className: "alert alert--err", hidden: true });
      body.appendChild(el("div", { className: "field" }, [el("label", { className: "field__label", for: "unblock-lic-reason", text: "Причина разблокировки (обязательно)" }), reasonInput]));
      body.appendChild(errBox);

      var applyBtn = el("button", { type: "button", className: "btn btn--ok", text: "Разблокировать лицензию" });
      applyBtn.addEventListener("click", function () {
        if (app.isLicenseLockedByFullBlock(lic)) {
          errBox.textContent = "409 FULL_ACCOUNT_BLOCK_ACTIVE: снимите полную блокировку аккаунта владельца.";
          errBox.hidden = false;
          return;
        }
        var reason = reasonInput.value.trim();
        if (reason.length < 5) {
          errBox.textContent = "Укажите обязательную причину разблокировки (минимум 5 символов).";
          errBox.hidden = false;
          return;
        }
        lic.status = lic.prevStatusBeforeBlock || "ACTIVE";
        delete lic.prevStatusBeforeBlock;
        lic.blockScope = null;
        state.auditLog.unshift("Сейчас · admin@scenor.ru · Разблокировка лицензии " + lic.id + " (" + lic.ownerId + "): " + reason);
        ui.closeModal();
        ui.showToast("Лицензия " + lic.id + " разблокирована и записана в аудит.");
        app.renderActiveTab();
      });

      var cancelBtn = el("button", { type: "button", className: "btn btn--secondary", text: "Отмена" });
      cancelBtn.addEventListener("click", ui.closeModal);
      body.appendChild(el("div", { className: "action-row" }, [applyBtn, cancelBtn]));
    });
  };
})(window);
