(() => {
  const tabs = [...document.querySelectorAll('[data-version]')];
  const panel = document.querySelector('#version-panel');
  const landings = Object.fromEntries([...document.querySelectorAll('[data-landing]')]
    .map(frame => [frame.dataset.landing, frame]));
  const landingUrls = Object.fromEntries(Object.keys(landings)
    .map(version => [version, new URL(`./${version}/index.html`, location.href)]));
  const shared = document.querySelector('#shared-frame');
  const destinationName = document.querySelector('#destination-name');
  const returnButton = document.querySelector('#return-to-landing');
  const toggle = document.querySelector('.compare__toggle');
  const changes = document.querySelector('#audit-changes');
  const prototypeRoot = new URL('../', location.href);
  const prototypeLanding = new URL('landing/', prototypeRoot);
  const screens = new Map([
    ['help', 'Справка'], ['checkout', 'Оформление'], ['licenses', 'Мои лицензии'],
    ['devices', 'Устройства'], ['billing', 'Баланс и счета']
  ]);
  const landingSections = {
    hero: ['.hero', '.hero'],
    showcase: ['.showcase', '#showcase'],
    features: ['#features', '#features'],
    start: ['#start', '#start'],
    pricing: ['#pricing', '#pricing'],
    trial: ['#trial', '#trial'],
    trust: ['#trust', '#trust'],
    faq: ['#faq', '#faq'],
    final: ['.final-cta', '.final-cta'],
    footer: ['footer', 'footer'],
    audience: ['#audience', '#features'],
    reviews: ['#reviews-template', '#trust'],
    help: ['#help', '#faq']
  };
  const lastAlignment = new WeakMap();
  const pendingAlignment = new WeakMap();
  const linkedDocuments = new WeakSet();
  let activeVersion = readVersion();
  let sharedView = null;

  function readVersion() {
    return new URLSearchParams(location.search).get('tab') === 'old' ? 'old' : 'new';
  }

  function updateView() {
    const tab = tabs.find(button => button.dataset.version === activeVersion);
    for (const button of tabs) {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', tab.id);
    const visibleFrame = sharedView?.frame ?? landings[activeVersion];
    for (const frame of [...Object.values(landings), shared]) {
      frame.hidden = frame !== visibleFrame;
      frame.inert = frame.hidden;
    }
    destinationName.textContent = sharedView ? sharedView.name + ' · общий экран' : '';
    returnButton.parentElement.hidden = !sharedView;
  }

  function selectVersion(version, updateUrl = true) {
    const previous = landings[activeVersion];
    if (version !== activeVersion && !sharedView) {
      const context = pendingAlignment.get(previous) ?? capturePosition(previous);
      if (context) pendingAlignment.set(landings[version], context);
    }
    activeVersion = version;
    if (updateUrl && version !== new URLSearchParams(location.search).get('tab')) {
      const url = new URL(location.href);
      url.searchParams.set('tab', version);
      try {
        history.replaceState(history.state, '', url);
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
      }
    }
    updateView();
    alignLanding(landings[version]);
  }

  function landingDocument(frame) {
    const doc = frame.contentDocument;
    return doc?.location.pathname === landingUrls[frame.dataset.landing].pathname ? doc : null;
  }

  function headerHeight(doc) {
    return doc.querySelector('#public-shell .site-header')?.getBoundingClientRect().height ?? 0;
  }

  function capturePosition(frame) {
    const doc = landingDocument(frame);
    if (!doc) return null;
    const win = doc.defaultView;
    const y = win.scrollY;
    const screen = doc.querySelector('[data-screen-tab][aria-selected="true"]')?.dataset.screenTab;
    const previous = lastAlignment.get(frame);
    if (previous?.doc === doc && previous.width === win.innerWidth && Math.abs(previous.y - y) <= 1) {
      return { ...previous.context, screen };
    }
    const side = frame.dataset.landing === 'old' ? 0 : 1;
    const sections = [];
    const seen = new Set();
    for (const [key, selectors] of Object.entries(landingSections)) {
      const element = doc.querySelector(selectors[side]);
      if (!element?.getClientRects().length || seen.has(element)) continue;
      const rect = element.getBoundingClientRect();
      seen.add(element);
      sections.push({ key, element, top: rect.top, height: rect.height });
    }
    const offset = headerHeight(doc);
    const anchor = sections.find(section => section.element.id && '#' + section.element.id === doc.location.hash
      && Math.abs(section.top - offset) < 48);
    const current = anchor ?? sections
      .filter(section => section.top <= offset + 2 && section.top + section.height > offset
        && (section.element.id !== 'trial' || win.innerWidth <= 820))
      .sort((a, b) => b.top - a.top)[0];
    const ratio = current ? Math.max(0, (offset - current.top) / current.height) : 0;
    return { doc, width: win.innerWidth, y, key: y > 0 ? current?.key : undefined, ratio, screen };
  }

  async function alignLanding(frame) {
    const context = pendingAlignment.get(frame);
    const doc = landingDocument(frame);
    if (!context || !doc || doc.readyState !== 'complete') return;
    await doc.fonts.ready;
    if (frame.hidden || landingDocument(frame) !== doc || pendingAlignment.get(frame) !== context) return;
    pendingAlignment.delete(frame);
    const win = doc.defaultView;
    if (context.screen && [undefined, 'hero', 'showcase'].includes(context.key)) {
      const matchingTab = [...doc.querySelectorAll('[data-screen-tab]')]
        .find(tab => tab.dataset.screenTab === context.screen);
      if (matchingTab?.getAttribute('aria-selected') === 'false') matchingTab.click();
    }
    const side = frame.dataset.landing === 'old' ? 0 : 1;
    const selector = landingSections[context.key]?.[side];
    const element = selector ? doc.querySelector(selector) : null;
    const rect = element?.getClientRects().length ? element.getBoundingClientRect() : null;
    const top = context.doc === doc && context.width === win.innerWidth
      ? context.y
      : rect ? win.scrollY + rect.top - headerHeight(doc) + rect.height * context.ratio : 0;
    win.scrollTo({ top, behavior: 'instant' });
    lastAlignment.set(frame, { doc, width: win.innerWidth, y: win.scrollY, context });
  }

  function screenName(url) {
    if (url.origin !== prototypeRoot.origin || !url.pathname.startsWith(prototypeRoot.pathname)) return;
    const [folder, file, extra] = url.pathname.slice(prototypeRoot.pathname.length).split('/');
    if (!extra && (!file || file === 'index.html')) return screens.get(folder);
  }

  function showSharedScreen(url, addHistory = true) {
    const name = screenName(url);
    if (!name) return;
    if (addHistory) history.pushState({ comparisonScreen: url.href }, '');
    sharedView = { frame: shared, name };
    if (shared.contentDocument?.URL !== url.href) shared.contentWindow.location.replace(url.href);
    updateView();
  }

  function returnToLanding() {
    const borrowedFrame = sharedView?.frame;
    if (borrowedFrame?.dataset.landing && !landingDocument(borrowedFrame)) {
      borrowedFrame.src = landingUrls[borrowedFrame.dataset.landing];
    }
    sharedView = null;
    if (history.state?.comparisonScreen) history.replaceState(null, '');
    updateView();
    alignLanding(landings[activeVersion]);
  }

  function connectLanding(frame) {
    const doc = landingDocument(frame);
    if (!doc) {
      // Browsers without the Navigation API can still keep an opened destination in view.
      const href = frame.contentDocument?.URL;
      const name = href && screenName(new URL(href));
      if (name && !frame.hidden) {
        sharedView = { frame, name };
        updateView();
      }
      return;
    }
    if (sharedView?.frame === frame) returnToLanding();
    if (!linkedDocuments.has(doc)) {
      linkedDocuments.add(doc);
      doc.addEventListener('click', event => {
        const link = event.target.closest?.('a[href]');
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
          || event.shiftKey || event.altKey || !link || (link.target && link.target !== '_self')) return;
        const url = new URL(link.href);
        if (!screenName(url)) return;
        event.preventDefault();
        showSharedScreen(url);
      });
      doc.defaultView.navigation?.addEventListener('navigate', event => {
        const url = new URL(event.destination.url);
        if (!event.cancelable || event.navigationType === 'traverse' || !screenName(url)) return;
        event.preventDefault();
        showSharedScreen(url);
      });
    }
    alignLanding(frame);
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectVersion(tab.dataset.version));
    tab.addEventListener('keydown', event => {
      const next = {
        Home: tabs[0], End: tabs.at(-1),
        ArrowLeft: tabs.find(button => button !== tab),
        ArrowRight: tabs.find(button => button !== tab)
      }[event.key];
      if (!tabs.includes(next)) return;
      event.preventDefault();
      next.focus();
      selectVersion(next.dataset.version);
    });
  }
  toggle.addEventListener('click', () => {
    changes.hidden = !changes.hidden;
    toggle.setAttribute('aria-expanded', String(!changes.hidden));
  });
  changes.parentElement.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !changes.hidden) {
      toggle.click();
      toggle.focus();
    }
  });
  returnButton.addEventListener('click', () => {
    returnToLanding();
    tabs.find(tab => tab.dataset.version === activeVersion).focus();
  });
  shared.addEventListener('load', () => {
    if (sharedView?.frame !== shared) return;
    const href = shared.contentDocument?.URL;
    if (!href) return;
    const url = new URL(href);
    if (url.origin === prototypeLanding.origin
      && [prototypeLanding.pathname, prototypeLanding.pathname + 'index.html'].includes(url.pathname)) {
      const target = new URL(landingUrls[activeVersion]);
      target.search = url.search;
      target.hash = url.hash;
      const frame = landings[activeVersion];
      pendingAlignment.delete(frame);
      returnToLanding();
      frame.contentWindow.location.replace(target.href);
      return;
    }
    const name = screenName(url);
    if (name) {
      sharedView.name = name;
      updateView();
    }
  });
  function restoreView() {
    const screen = history.state?.comparisonScreen && new URL(history.state.comparisonScreen);
    if (screen && screenName(screen)) showSharedScreen(screen, false);
    else if (sharedView?.frame === shared) returnToLanding();
    selectVersion(readVersion(), false);
  }
  window.addEventListener('popstate', restoreView);
  for (const [version, frame] of Object.entries(landings)) {
    frame.addEventListener('load', () => connectLanding(frame));
    if (!frame.hasAttribute('src')) frame.src = landingUrls[version];
    connectLanding(frame);
  }
  restoreView();
})();
