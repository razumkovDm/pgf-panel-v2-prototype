(() => {
  const tabs = [...document.querySelectorAll('[data-version]')];
  const panel = document.querySelector('#version-panel');
  const frame = document.querySelector('#version-frame');
  const toggle = document.querySelector('.compare__toggle');
  const changes = document.querySelector('#audit-changes');

  function readVersion() {
    return new URLSearchParams(location.search).get('tab') === 'old' ? 'old' : 'new';
  }

  function displayVersion(version) {
    const tab = tabs.find(button => button.dataset.version === version);
    for (const button of tabs) {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', tab.id);
    frame.title = tab.textContent + ' главной Scenor';
    const target = version === 'old' ? './old/index.html' : './new/index.html';
    if (frame.getAttribute('src') !== target) frame.src = target;
  }

  function selectVersion(version) {
    if (version !== new URLSearchParams(location.search).get('tab')) {
      const url = new URL(location.href);
      url.searchParams.set('tab', version);
      try {
        history.replaceState(null, '', url);
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
        location.search = url.search;
        return;
      }
    }
    displayVersion(version);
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
  window.addEventListener('popstate', () => displayVersion(readVersion()));
  displayVersion(readVersion());
})();
