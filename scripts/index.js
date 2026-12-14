(() => {
  const tabs = [...document.querySelectorAll('[data-language-tab]')];
  const panels = [...document.querySelectorAll('[data-language-panel]')];
  const titles = [...document.querySelectorAll('[data-language-title]')];
  const supportedLanguages = new Set(tabs.map((tab) => tab.dataset.languageTab));

  const selectLanguage = (requestedLanguage, updateUrl = false) => {
    const language = supportedLanguages.has(requestedLanguage) ? requestedLanguage : 'ml';

    for (const tab of tabs) {
      const selected = tab.dataset.languageTab === language;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-current', selected ? 'page' : 'false');
    }

    for (const panel of panels) {
      panel.hidden = panel.dataset.languagePanel !== language;
    }

    for (const title of titles) {
      title.hidden = title.dataset.languageTitle !== language;
    }

    document.documentElement.lang = language === 'ml' ? 'ml' : 'en';
    document.body.classList.toggle('malayalam-page', language === 'ml');
    document.body.classList.toggle('manglish-page', language === 'en');

    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', language);
      try {
        window.history.replaceState(null, '', url);
      } catch {
        // The selected panel still works if file:// history updates are blocked.
      }
    }
  };

  for (const tab of tabs) {
    tab.addEventListener('click', (event) => {
      event.preventDefault();
      selectLanguage(tab.dataset.languageTab, true);
    });
  }

  const normalizeSearch = (value) => value.normalize('NFC').toLocaleLowerCase().trim().replace(/\s+/g, ' ');
  const searches = [...document.querySelectorAll('[data-song-search]')].map((input) => {
    const panel = document.querySelector(`[data-language-panel="${input.dataset.songSearch}"]`);
    const items = [...panel.querySelectorAll('ol li')];
    const count = document.querySelector(`[data-song-count="${input.dataset.songSearch}"]`);
    const update = (value) => {
      if (input.value !== value) input.value = value;
      const query = normalizeSearch(value);
      let visible = 0;
      for (const item of items) {
        const matches = normalizeSearch(item.textContent).includes(query)
          || normalizeSearch(item.dataset.searchTitles ?? '').includes(query);
        item.hidden = !matches;
        if (matches) visible += 1;
      }
      count.textContent = query ? `${visible} song${visible === 1 ? '' : 's'} found` : `${items.length} songs`;
    };
    return { input, update };
  });

  for (const { input, update } of searches) {
    input.addEventListener('input', () => {
      const value = input.value;
      for (const search of searches) search.update(value);
    });
    update(input.value);
  }

  selectLanguage(new URLSearchParams(window.location.search).get('lang'));
})();
