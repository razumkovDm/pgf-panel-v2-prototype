(() => {
  'use strict';

  // Same demo tariff and cfg format as the reference landing and checkout.
  // In the product these settings come from the panel.
  const plan = {
    baseDevices: 1,
    maxExtraDevices: 9,
    trialDays: 14,
    personalDiscount: 10,
    bonusBalance: 500,
    periods: {
      30: { base: 2900, device: 700, seo: 1200 },
      90: { base: 8100, device: 1950, seo: 3300 },
      180: { base: 15000, device: 3600, seo: 6000 },
      365: { base: 27600, device: 6600, seo: 10800 }
    }
  };
  const promotions = new Map([
    ['SCENOR500', { fixed: 500 }],
    ['PGF500', { fixed: 500 }],
    ['START5', { percent: 5 }]
  ]);
  const state = {
    visibility: 'PUBLIC_WITH_PRICES',
    auth: 'guest',
    registration: 'OPEN',
    seoMode: 'addon',
    trialEnabled: true,
    salesPaused: false,
    maintenance: false,
    invalid: false,
    days: 30,
    extraDevices: 0,
    seo: false,
    cfgError: '',
    promo: '',
    promoError: '',
    useBonus: false
  };
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const show = (element, visible) => element.classList.toggle('is-hidden', !visible);
  const setText = (selector, value) => { $(selector).textContent = value; };
  const isUser = () => state.auth === 'user';
  const hasSeo = () => state.seoMode === 'included' || (state.seoMode === 'addon' && state.seo);
  const devices = () => plan.baseDevices + state.extraDevices;
  const cfg = () => `${state.days}d-${devices()}pc-seo${hasSeo() ? 1 : 0}`;
  const billing = (trial = false) => '../../checkout/index.html?' + (trial ? 'trial=1' : 'cfg=' + encodeURIComponent(cfg()));
  const rubles = new Intl.NumberFormat('ru-RU');
  const dayPlural = new Intl.PluralRules('ru-RU');
  const rub = value => rubles.format(value) + '\u00a0₽';
  const periodLabel = days => days + ' ' + ({ one: 'день', few: 'дня' }[dayPlural.select(days)] || 'дней');

  function applyCfg(value) {
    if (!value) return;
    const match = /^(\d{1,3})d-(\d{1,2})pc-seo([01])$/.exec(value.trim());
    if (!match) {
      state.cfgError = 'Формат конфигурации не распознан. Выберите доступные параметры.';
      return;
    }
    const days = Number(match[1]);
    const extra = Number(match[2]) - plan.baseDevices;
    if (!Object.hasOwn(plan.periods, days)) {
      state.cfgError = 'Запрошенный срок недоступен. Выберите один из сроков тарифа.';
      return;
    }
    if (extra < 0 || extra > plan.maxExtraDevices) {
      state.cfgError = 'Число ПК выходит за пределы тарифа. Выберите от 1 до 10 ПК.';
      return;
    }
    if (match[3] === '1' && state.seoMode === 'disabled') {
      state.cfgError = 'Опция SEO из сохранённой конфигурации сейчас отключена. Выберите доступные параметры.';
      return;
    }
    state.days = days;
    state.extraDevices = extra;
    state.seo = match[3] === '1';
  }

  function calculate() {
    const period = plan.periods[state.days];
    const extras = state.extraDevices * period.device;
    const seo = hasSeo() && state.seoMode === 'addon' ? period.seo : 0;
    const gross = period.base + extras + seo;
    const personal = isUser() ? Math.round(gross * plan.personalDiscount / 100) : 0;
    const afterPersonal = gross - personal;
    const promotion = isUser() ? promotions.get(state.promo) : undefined;
    const promo = promotion
      ? Math.min(afterPersonal, promotion.fixed ?? Math.round(afterPersonal * promotion.percent / 100))
      : 0;
    const bonuses = isUser() && state.useBonus ? Math.min(plan.bonusBalance, afterPersonal - promo) : 0;
    return { period, extras, seo, gross, personal, promo, bonuses, total: afterPersonal - promo - bonuses };
  }

  function unavailableReason() {
    if (state.salesPaused) return 'Новые покупки временно на паузе. Действующие лицензии продолжают работать.';
    if (state.invalid) return 'Эта конфигурация недоступна в текущих настройках тарифа.';
    return state.cfgError;
  }

  function addCostRow(list, label, value) {
    const line = document.createElement('div');
    const term = document.createElement('dt');
    const amount = document.createElement('dd');
    term.textContent = label;
    amount.textContent = value;
    line.append(term, amount);
    list.append(line);
  }

  function renderCalculator() {
    const cost = calculate();
    $$('[data-period]').forEach(radio => {
      const days = Number(radio.dataset.period);
      radio.disabled = false;
      radio.checked = days === state.days;
      radio.parentElement.querySelector('.period-pill__hint').textContent = rub(plan.periods[days].base);
    });
    setText('#demo-devices-count', state.extraDevices);
    setText('#demo-extra-dev-unit-price', '+' + rub(cost.period.device) + ' за ПК');
    $('#demo-dev-minus').disabled = state.extraDevices === 0;
    $('#demo-dev-plus').disabled = state.extraDevices === plan.maxExtraDevices;
    const seo = $('#demo-seo-toggle');
    seo.checked = hasSeo();
    seo.disabled = state.seoMode !== 'addon';
    const seoLabel = { included: 'Включён', disabled: 'Недоступен', addon: '+' + rub(cost.period.seo) };
    const seoBadge = $('#demo-seo-badge');
    seoBadge.textContent = seoLabel[state.seoMode];
    seoBadge.classList.toggle('seo-state-badge--disabled', state.seoMode === 'disabled');
    setText('#demo-seo-hint', state.seoMode === 'disabled'
      ? 'Подключение SEO отключено в настройках тарифа.'
      : 'На все ПК выбранной лицензии.');

    show($('#user-benefits-box'), isUser());
    show($('#guest-benefits-note'), !isUser());
    const promoStatus = $('#demo-promo-status');
    promoStatus.textContent = state.promoError || (state.promo ? 'Промокод применён' : '');
    show(promoStatus, Boolean(promoStatus.textContent));
    promoStatus.classList.toggle('promo-status--err', Boolean(state.promoError));
    setText('#demo-bonus-applied', cost.bonuses ? '−' + rub(cost.bonuses) : rub(0));

    setText('#demo-price-amount', rub(cost.total));
    setText('#demo-price-before-discount', rub(cost.gross));
    show($('#demo-price-before-discount'), cost.total < cost.gross);
    setText('#demo-period-label', periodLabel(state.days));
    setText('#demo-total-devices', devices());
    const breakdown = $('#demo-price-breakdown');
    breakdown.replaceChildren();
    addCostRow(breakdown, 'Desktop · 1 ПК', rub(cost.period.base));
    if (cost.extras) addCostRow(breakdown, 'Доп. ПК × ' + state.extraDevices, '+' + rub(cost.extras));
    if (hasSeo()) addCostRow(breakdown, 'SEO на лицензию', cost.seo ? '+' + rub(cost.seo) : 'Включён');
    if (cost.personal) addCostRow(breakdown, 'Скидка ' + plan.personalDiscount + '%', '−' + rub(cost.personal));
    if (cost.promo) addCostRow(breakdown, 'Промокод', '−' + rub(cost.promo));
    if (cost.bonuses) addCostRow(breakdown, 'Бонусы', '−' + rub(cost.bonuses));

    const reason = unavailableReason();
    setText('#calc-error-box', reason);
    show($('#calc-error-box'), Boolean(reason) && !state.salesPaused);
    const buyButton = $('#buy-subscription-btn');
    setButtonEnabled(buyButton, !reason);
    buyButton.textContent = state.salesPaused ? 'Покупки на паузе' : 'Перейти к оформлению';
  }

  function setButtonEnabled(button, enabled) {
    button.disabled = !enabled;
    if (enabled) button.removeAttribute('aria-disabled');
    else button.setAttribute('aria-disabled', 'true');
  }

  function setLink(link, href) {
    if (href) {
      link.href = href;
      link.removeAttribute('aria-disabled');
      link.removeAttribute('tabindex');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.tabIndex = -1;
    }
  }

  function canTrial() {
    return state.trialEnabled && !state.salesPaused && !state.maintenance
      && (state.registration === 'OPEN' || isUser());
  }

  function renderStorefront() {
    const privateGuest = state.visibility === 'PRIVATE_AUTH_ONLY' && !isUser();
    const gated = state.visibility === 'PUBLIC_PRICES_AUTH_ONLY' && !isUser();
    const trial = canTrial();
    show($('#public-shell'), !privateGuest);
    show($('#private-shell'), privateGuest);
    show($('#banner-maintenance'), state.maintenance);
    show($('#private-banner-maintenance'), state.maintenance);
    show($('#banner-sales-paused'), state.salesPaused && !state.maintenance);
    show($('#price-public-block'), !gated);
    show($('#price-auth-gate'), gated);
    show($('#plan-demo-badge'), !gated);
    show($('#trial'), trial);
    show($('#footer-trial-item'), trial);
    show($('#private-register-link'), state.registration === 'OPEN');
    show($('#private-invite-note'), state.registration !== 'OPEN');
    $('#pricing-grid').classList.toggle('pricing-grid--single', !trial);

    $$('[data-auth-link]').forEach(link => {
      link.textContent = isUser() ? 'В кабинет' : 'Войти';
      link.href = isUser() ? '../../licenses/index.html' : '/login';
    });
    $$('[data-primary-pricing-cta]').forEach(link => {
      link.textContent = state.salesPaused ? 'Покупки на паузе' : gated ? 'Войти, чтобы увидеть цены' : 'Тариф и стоимость';
      setLink(link, state.salesPaused ? '' : gated ? '/login?next=/%23pricing' : '#pricing');
    });
    $$('[data-trial-cta]').forEach(control => {
      show(control, trial);
      if (control instanceof HTMLButtonElement) setButtonEnabled(control, trial);
      else setLink(control, trial ? '#trial' : '');
    });
    const notes = [];
    if (state.registration === 'INVITE_ONLY' && !isUser()) notes.push('Регистрация доступна по приглашению.');
    if (!state.trialEnabled && !state.salesPaused && !state.maintenance) notes.push('Пробный период временно отключён.');
    if (state.salesPaused && state.maintenance) notes.push('Новые покупки временно на паузе.');
    setText('#hero-status-note', notes.join(' '));
    show($('#hero-status-note'), notes.length > 0);
    renderCalculator();
  }

  const settings = {
    '#ctrl-visibility': 'visibility',
    '#ctrl-auth': 'auth',
    '#ctrl-registration': 'registration',
    '#ctrl-seo-mode': 'seoMode',
    '#ctrl-trial': 'trialEnabled',
    '#ctrl-paused': 'salesPaused',
    '#ctrl-maintenance': 'maintenance',
    '#ctrl-invalid-cfg': 'invalid'
  };
  const presetSettings = new Map([
    ['prices_auth', { visibility: 'PUBLIC_PRICES_AUTH_ONLY' }],
    ['private', { visibility: 'PRIVATE_AUTH_ONLY' }],
    ['maintenance', { maintenance: true }],
    ['paused', { salesPaused: true }],
    ['invite', { registration: 'INVITE_ONLY' }],
    ['user', { auth: 'user' }],
    ['PUBLIC_WITH_PRICES', { visibility: 'PUBLIC_WITH_PRICES' }],
    ['PUBLIC_PRICES_AUTH_ONLY', { visibility: 'PUBLIC_PRICES_AUTH_ONLY' }],
    ['PRIVATE_AUTH_ONLY', { visibility: 'PRIVATE_AUTH_ONLY' }],
    ['MAINTENANCE', { maintenance: true }],
    ['SALES_PAUSED', { salesPaused: true }]
  ]);
  const params = new URLSearchParams(location.search);

  function syncSettings() {
    for (const [selector, setting] of Object.entries(settings)) {
      const input = $(selector);
      if (input.type === 'checkbox') input.checked = state[setting];
      else input.value = state[setting];
    }
  }

  function initSettings() {
    const preset = presetSettings.get(params.get('state') ?? params.get('mode'));
    if (preset) Object.assign(state, preset);
    const seoMode = params.get('seo');
    if (['addon', 'included', 'disabled'].includes(seoMode)) state.seoMode = seoMode;
    state.invalid = params.get('invalid') === '1';
    applyCfg(params.get('cfg'));
    syncSettings();
    show($('#preview-controls'), params.get('clean') !== '1');
    for (const [selector, setting] of Object.entries(settings)) {
      $(selector).addEventListener('change', ({ target }) => {
        state[setting] = target.type === 'checkbox' ? target.checked : target.value;
        if (setting === 'seoMode') state.cfgError = '';
        renderStorefront();
      });
    }
  }

  function initCalculator() {
    $$('[data-period]').forEach(radio => radio.addEventListener('change', () => {
      state.days = Number(radio.dataset.period);
      state.cfgError = '';
      renderCalculator();
    }));
    for (const [selector, delta] of [['#demo-dev-minus', -1], ['#demo-dev-plus', 1]]) {
      $(selector).addEventListener('click', () => {
        state.extraDevices = Math.max(0, Math.min(plan.maxExtraDevices, state.extraDevices + delta));
        state.cfgError = '';
        renderCalculator();
        if ($(selector).disabled) $(delta > 0 ? '#demo-dev-minus' : '#demo-dev-plus').focus();
      });
    }
    $('#demo-seo-toggle').addEventListener('change', ({ target }) => {
      state.seo = target.checked;
      state.cfgError = '';
      renderCalculator();
    });
    $('#demo-promo-form').addEventListener('submit', event => {
      event.preventDefault();
      const code = $('#demo-promo-input').value.trim().toUpperCase();
      state.promo = promotions.has(code) ? code : '';
      state.promoError = code && !state.promo ? 'Промокод не найден. Попробуйте SCENOR500 или START5.' : '';
      renderCalculator();
    });
    $('#demo-bonus-toggle').addEventListener('change', ({ target }) => {
      state.useBonus = target.checked;
      renderCalculator();
    });
  }

  function initShowcase() {
    const tabs = $$('[data-screen-tab]');
    const panels = $$('[data-screen-panel]');
    const rail = $$('[data-dv2-nav]');
    function activate(tab, focus = false) {
      const key = tab.dataset.screenTab;
      tabs.forEach(button => {
        const active = button === tab;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', String(active));
        button.tabIndex = active ? 0 : -1;
      });
      panels.forEach(panel => show(panel, panel.dataset.screenPanel === key));
      rail.forEach(item => item.classList.toggle('is-active', item.dataset.dv2Nav === key));
      if (focus) tab.focus();
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', event => {
        const target = {
          Home: 0, End: tabs.length - 1,
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          ArrowRight: (index + 1) % tabs.length
        }[event.key];
        if (!Number.isInteger(target)) return;
        event.preventDefault();
        activate(tabs[target], true);
      });
    });
    $$('[data-show-screen]').forEach(link => link.addEventListener('click', () => {
      activate(tabs.find(tab => tab.dataset.screenTab === link.dataset.showScreen), true);
    }));
    show($('.showcase__tabs'), true);
    activate(tabs[0]);
  }

  function initMobileNav() {
    const toggle = $('#nav-toggle');
    const drawer = $('#mobile-drawer');
    const mobile = matchMedia('(max-width: 1140px)');
    const setOpen = open => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      drawer.classList.toggle('is-open', open);
      document.body.classList.toggle('drawer-open', open);
    };
    show(toggle, true);
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    drawer.addEventListener('click', event => {
      if (event.target.closest('a[href]')) setOpen(false);
    });
    mobile.addEventListener('change', event => { if (!event.matches) setOpen(false); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && drawer.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    $('#ctrl-visibility').addEventListener('change', () => setOpen(false));
    $('#ctrl-auth').addEventListener('change', () => setOpen(false));
  }

  const dialog = $('#flow-backdrop');
  let flow = { next: 'account', register: false };

  function renderAuth() {
    const buying = flow.next === 'buy';
    const trial = flow.next === 'trial';
    const destinations = { buy: '/app/billing/checkout', trial: 'trial', pricing: '/#pricing', account: '/app' };
    const route = flow.register ? '/register' : '/login';
    setText('#flow-route-badge', route + '?next=' + encodeURIComponent(destinations[flow.next])
      + (buying ? '&cfg=' + encodeURIComponent(cfg()) : ''));
    setText('#flow-modal-title', trial ? 'Оформление пробного периода'
      : buying ? 'Вход перед оформлением подписки'
        : flow.next === 'pricing' ? 'Вход для просмотра цен' : 'Вход в кабинет Scenor');
    const invite = flow.register && state.registration === 'INVITE_ONLY';
    show($('#flow-invite-field'), invite);
    $('#flow-invite-input').disabled = !invite;
    for (const [selector, selected] of [['#flow-tab-login', !flow.register], ['#flow-tab-register', flow.register]]) {
      $(selector).setAttribute('aria-pressed', String(selected));
      $(selector).classList.toggle('is-active', selected);
    }
    setText('#flow-auth-submit', flow.register ? 'Зарегистрироваться и продолжить' : 'Войти и продолжить');
    setText('#flow-auth-hint', buying ? 'Срок, число ПК и SEO сохранятся при переходе к оформлению.'
      : trial ? 'Для пробного периода потребуется подтверждение email.'
        : flow.next === 'pricing' ? 'После входа вы вернётесь к калькулятору.' : '');
    show($('#flow-auth-error'), false);
    show($('#flow-auth-view'), true);
    show($('#flow-checkout-view'), false);
    show($('#flow-cfg-summary'), buying);
    if (buying) {
      setText('#flow-cfg-text', `${periodLabel(state.days)} · ${devices()} ПК · SEO ${hasSeo() ? 'выбран' : 'не выбран'}`);
      setText('#flow-cfg-price', 'Предварительный итог — ' + rub(calculate().total));
    }
  }

  function openAuth(next, register = false) {
    flow = { next, register };
    renderAuth();
    show(dialog, true);
    dialog.showModal();
  }

  function showCheckout() {
    const trial = flow.next === 'trial';
    const cost = calculate();
    show($('#flow-auth-view'), false);
    show($('#flow-checkout-view'), true);
    show($('#flow-cfg-summary'), false);
    setText('#flow-modal-title', trial ? 'Пробный период Scenor' : 'Оформление подписки Scenor');
    setText('#flow-route-badge', '/app/billing/checkout?' + (trial ? 'trial=1' : 'cfg=' + cfg()));
    setText('#flow-checkout-cfg-code', trial ? 'trial=1' : 'cfg=' + cfg());
    $('#flow-open-checkout-page').href = billing(trial);
    const rows = $('#flow-checkout-rows');
    rows.replaceChildren();
    const values = trial ? [
      ['Пробный период', periodLabel(plan.trialDays)], ['Устройства', '1 ПК'], ['К оплате', rub(0)]
    ] : [
      ['Срок', periodLabel(state.days)], ['Устройства', devices() + ' ПК'],
      ['SEO-аудит', hasSeo() ? 'Выбран' : 'Не выбран'], ['К оплате (демо)', rub(cost.total)]
    ];
    for (const [label, value] of values) {
      const row = document.createElement('tr');
      const name = document.createElement('td');
      const amount = document.createElement('td');
      name.textContent = label;
      amount.textContent = value;
      row.append(name, amount);
      rows.append(row);
    }
    show($('#flow-invoice-created'), false);
    show($('#flow-trial-activated'), false);
    const action = $('#flow-create-invoice-btn');
    action.textContent = trial ? 'Активировать пробный период (демо)' : 'Выставить счёт (демо)';
    action.disabled = false;
    $('#flow-open-checkout-page').focus();
  }

  function goToPricing() {
    $('#pricing-title').tabIndex = -1;
    $('#pricing-title').focus({ preventScroll: true });
    $('#pricing').scrollIntoView();
  }

  let toastTimer;
  function showRoute(route) {
    const toast = $('#route-toast');
    toast.textContent = 'Маршрут панели ' + route + ' · в макете';
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3500);
  }

  function initFlow() {
    $('#flow-close-btn').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => show(dialog, false));
    for (const [selector, register] of [['#flow-tab-login', false], ['#flow-tab-register', true]]) {
      $(selector).addEventListener('click', () => {
        flow.register = register;
        renderAuth();
      });
    }
    $('#buy-subscription-btn').addEventListener('click', () => {
      if (unavailableReason()) return;
      if (isUser()) location.href = billing();
      else openAuth('buy');
    });
    $('#trial-start-btn').addEventListener('click', () => {
      if (!canTrial()) return;
      if (isUser()) location.href = billing(true);
      else openAuth('trial');
    });
    $('#flow-auth-form').addEventListener('submit', event => {
      event.preventDefault();
      if (flow.register && state.registration === 'INVITE_ONLY'
        && !($('#flow-invite-input').value.trim() || params.get('invite')?.trim())) {
        setText('#flow-auth-error', 'Укажите код приглашения, например INVITE-DEMO.');
        show($('#flow-auth-error'), true);
        $('#flow-invite-input').focus();
        return;
      }
      state.auth = 'user';
      syncSettings();
      renderStorefront();
      if (flow.next === 'buy' || flow.next === 'trial') {
        showCheckout();
      } else {
        dialog.close();
        if (flow.next === 'pricing') goToPricing();
        else location.href = '../../licenses/index.html';
      }
    });
    $('#private-login-form').addEventListener('submit', event => {
      event.preventDefault();
      state.auth = 'user';
      syncSettings();
      renderStorefront();
      $('#top').focus();
    });
    $('#flow-create-invoice-btn').addEventListener('click', () => {
      show($(flow.next === 'trial' ? '#flow-trial-activated' : '#flow-invoice-created'), true);
      $('#flow-create-invoice-btn').disabled = true;
    });
    $('#flow-back-to-calc-btn').addEventListener('click', () => {
      dialog.close();
      goToPricing();
    });
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href.startsWith('/')) return;
      event.preventDefault();
      if (link.matches('[data-auth-link]')) openAuth('account');
      else if (link.matches('[data-primary-pricing-cta], #login-to-see-prices-btn')) openAuth('pricing');
      else if (link.matches('#private-register-link')) openAuth('account', true);
      else showRoute(href);
    });
  }

  for (const element of $$('[data-trial-days]')) element.textContent = plan.trialDays;
  initSettings();
  initShowcase();
  initMobileNav();
  initCalculator();
  initFlow();
  renderStorefront();
})();
