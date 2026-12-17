(() => {
  const titleElement = document.querySelector('#song-title');
  const songNumber = document.querySelector('#song-number');
  const contentElement = document.querySelector('#lyrics-content');
  const messageElement = document.querySelector('#lyrics-message');
  const lyricView = document.querySelector('#lyric-view');
  const homeLink = document.querySelector('#home-link');
  const previousSong = document.querySelector('#previous-song');
  const nextSong = document.querySelector('#next-song');
  const songLanguages = document.querySelector('#song-languages');
  const fontDown = document.querySelector('#font-down');
  const fontUp = document.querySelector('#font-up');
  const fontReset = document.querySelector('#font-reset');
  const fontValue = document.querySelector('#font-size-value');
  const fontTool = document.querySelector('#font-size-tool');
  const keepAwake = document.querySelector('#keep-awake');
  const fullscreenToggle = document.querySelector('#fullscreen-toggle');
  const fullscreenExit = document.querySelector('#fullscreen-exit');
  const autoScroll = document.querySelector('#auto-scroll');
  const scrollSpeed = document.querySelector('#scroll-speed');
  const speedOverlay = document.querySelector('#scroll-speed-overlay');
  const status = document.querySelector('#reader-status');
  let wakeLock = null;
  let fontScale = 1;
  let statusTimer;

  const showStatus = (message) => {
    if (!status) return;
    window.clearTimeout(statusTimer);
    status.textContent = message;
    status.classList.toggle('is-visible', true);
    statusTimer = window.setTimeout(() => status.classList.toggle('is-visible', false), 2000);
  };

  if (status) {
    document.addEventListener('click', (event) => {
      const theme = event.target.closest('[data-theme-toggle]');
      if (theme) showStatus(theme.getAttribute('aria-pressed') === 'true' ? 'Night mode on' : 'Night mode off');
    });
  }

  if (autoScroll && scrollSpeed) {
    let frame = null;
    let lastTime;
    let remainingPixels = 0;

    const stopScroll = () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
      lastTime = undefined;
      remainingPixels = 0;
      autoScroll.setAttribute('aria-pressed', 'false');
      if (speedOverlay) speedOverlay.hidden = true;
    };

    const scrollFrame = (time) => {
      const remainingHeight = lyricView.getBoundingClientRect().bottom - window.innerHeight;
      if (remainingHeight < 1) {
        stopScroll();
        return;
      }
      if (lastTime !== undefined) {
        remainingPixels += Math.min(time - lastTime, 50) * Number(scrollSpeed.value) / 1000;
        const pixels = Math.min(Math.floor(remainingPixels), Math.ceil(remainingHeight));
        if (pixels > 0) {
          window.scrollBy({ top: pixels, behavior: 'instant' });
          remainingPixels -= pixels;
        }
      }
      lastTime = time;
      frame = window.requestAnimationFrame(scrollFrame);
    };

    autoScroll.addEventListener('click', () => {
      if (frame !== null) {
        stopScroll();
        showStatus('Auto-scroll off');
        return;
      }
      autoScroll.setAttribute('aria-pressed', 'true');
      if (speedOverlay) speedOverlay.hidden = false;
      showStatus('Auto-scroll on');
      frame = window.requestAnimationFrame(scrollFrame);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopScroll();
    });
  }

  const applyFontScale = () => {
    fontScale = Math.min(1.35, Math.max(0.85, fontScale));
    lyricView.style.setProperty('--lyric-scale', fontScale);
    try { localStorage.setItem('lyrics-font-scale', fontScale); } catch { /* Storage is optional. */ }
    fontDown.disabled = fontScale <= 0.85;
    fontUp.disabled = fontScale >= 1.35;
    if (fontValue) fontValue.textContent = `${Math.round(fontScale * 100)}%`;
  };

  if (fontDown && fontUp) {
    try { fontScale = Number(localStorage.getItem('lyrics-font-scale')) || 1; } catch { /* Storage is optional. */ }
    const changeFontScale = (size) => {
      fontScale = size;
      applyFontScale();
      if (!fontTool?.open) showStatus(`Text size ${Math.round(fontScale * 100)}%`);
    };
    fontDown.addEventListener('click', () => changeFontScale(fontScale - 0.1));
    fontUp.addEventListener('click', () => changeFontScale(fontScale + 0.1));
    fontReset?.addEventListener('click', () => changeFontScale(1));
    applyFontScale();

    const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    let pinch = null;
    const endPinch = () => { pinch = null; };
    lyricView.addEventListener('touchstart', (event) => {
      endPinch();
      if (event.touches.length !== 2) return;
      const [a, b] = event.touches;
      if (!lyricView.contains(a.target) || !lyricView.contains(b.target)) return;
      const start = distance(a, b);
      if (!start) return;
      if (event.cancelable) event.preventDefault();
      const midpoint = document.elementFromPoint((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      pinch = { start, scale: fontScale, verse: midpoint?.closest('.lyrics-verse') };
    }, { passive: false });
    lyricView.addEventListener('touchmove', (event) => {
      if (!pinch || event.touches.length !== 2) return;
      if (event.cancelable) event.preventDefault();
      const [a, b] = event.touches;
      const steps = Math.round((distance(a, b) / pinch.start - 1) * 10);
      const percent = Math.max(85, Math.min(135, Math.round(pinch.scale * 100) + steps * 10));
      if (percent === Math.round(fontScale * 100)) return;
      // Keep the verse under the fingers in view as earlier lines reflow.
      const top = pinch.verse?.getBoundingClientRect().top;
      changeFontScale(percent / 100);
      if (pinch.verse) window.scrollBy(0, pinch.verse.getBoundingClientRect().top - top);
    }, { passive: false });
    lyricView.addEventListener('touchend', endPinch);
    lyricView.addEventListener('touchcancel', endPinch);
  }

  if (fontTool) {
    document.addEventListener('click', (event) => {
      if (fontTool.open && !fontTool.contains(event.target)) fontTool.open = false;
    });
    fontTool.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !fontTool.open) return;
      fontTool.open = false;
      fontTool.querySelector('summary').focus();
    });
  }

  const setWakeLock = async () => {
    keepAwake.disabled = true;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      keepAwake.setAttribute('aria-pressed', 'true');
      keepAwake.title = 'Screen is staying awake';
      showStatus('Keep screen awake on');
      wakeLock.addEventListener('release', () => {
        wakeLock = null;
        keepAwake.setAttribute('aria-pressed', 'false');
        keepAwake.title = 'Keep screen awake';
        showStatus('Keep screen awake off');
      });
    } catch {
      keepAwake.title = 'Screen wake lock unavailable';
      showStatus('Couldn’t keep the screen awake');
    } finally {
      keepAwake.disabled = false;
    }
  };
  if (keepAwake) {
    if (!navigator.wakeLock) {
      keepAwake.title = 'Screen wake lock unavailable';
      keepAwake.addEventListener('click', () => showStatus('Screen wake lock is unavailable here'));
    } else {
      keepAwake.addEventListener('click', () => wakeLock ? wakeLock.release() : setWakeLock());
    }
  }

  const syncFullscreenState = () => {
    const active = Boolean(document.fullscreenElement);
    document.body.classList.toggle('reader-fullscreen', active);
    if (fullscreenToggle) {
      fullscreenToggle.setAttribute('aria-pressed', String(active));
    }
    if (fullscreenExit) fullscreenExit.hidden = !active;
    showStatus(active ? 'Fullscreen on' : 'Fullscreen off');
  };

  const enterFullscreen = async () => {
    if (!document.documentElement.requestFullscreen) {
      showStatus('Fullscreen is unavailable here');
      return;
    }
    try {
      await document.documentElement.requestFullscreen();
      if (screen.orientation?.lock) await screen.orientation.lock('portrait').catch(() => {});
    } catch {
      showStatus('Couldn’t enter fullscreen');
    }
  };

  if (fullscreenToggle && fullscreenExit && typeof document.addEventListener === 'function') {
    fullscreenToggle.addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : enterFullscreen());
    fullscreenExit.addEventListener('click', () => document.exitFullscreen());
    document.addEventListener('fullscreenchange', syncFullscreenState);
  }

  const showError = (message) => {
    titleElement.textContent = 'Lyrics not found';
    contentElement.replaceChildren();
    messageElement.textContent = message;
    messageElement.classList.add('lyrics-error');
  };

  const appendLinkedText = (container, line) => {
    const urlPattern = /https?:\/\/[^\s]+/g;
    let cursor = 0;

    for (const match of line.matchAll(urlPattern)) {
      container.append(document.createTextNode(line.slice(cursor, match.index)));
      const link = document.createElement('a');
      link.href = match[0];
      link.textContent = match[0];
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      container.append(link);
      cursor = match.index + match[0].length;
    }

    container.append(document.createTextNode(line.slice(cursor)));
  };

  const renderLines = (lines) => {
    const fragment = document.createDocumentFragment();
    let verse = document.createElement('p');
    verse.className = 'lyrics-verse';

    const finishVerse = () => {
      if (verse.childNodes.length === 0) return;
      fragment.append(verse);
      verse = document.createElement('p');
      verse.className = 'lyrics-verse';
    };

    for (const line of lines) {
      if (!line) {
        finishVerse();
        continue;
      }
      if (verse.childNodes.length > 0) verse.append(document.createElement('br'));
      appendLinkedText(verse, line);
    }
    finishVerse();
    contentElement.replaceChildren(fragment);
  };

  const loadSong = () => {
    const showMissingSong = () => {
      document.title = '404 · Song not found · Christmas Carol Rounds';
      document.body.classList.add('missing-page');
    };
    const parameters = new URLSearchParams(window.location.search);
    const language = parameters.get('lang');
    const slug = parameters.get('song');
    const collection = window.CAROL_SONG_DATA?.[language];

    if (!window.CAROL_SONG_DATA) {
      showError('The songbook could not load. Check your connection and try again.');
      return;
    }
    if (!collection || !slug || !Array.isArray(collection.songs)) {
      showMissingSong();
      return;
    }

    try {
      const song = collection.songs.find((entry) => entry.slug === slug);

      if (collection.language !== language) {
        throw new Error(`Language mismatch for ${language}`);
      }
      homeLink.href = `${collection.indexFile}?lang=${encodeURIComponent(language)}`;

      if (!song) {
        showMissingSong();
        return;
      }

      document.documentElement.lang = collection.htmlLang;
      document.body.classList.add(language === 'ml' ? 'malayalam-page' : 'manglish-page');
      document.title = `${song.title} · Christmas Carol Rounds`;
      document.querySelector('meta[name="description"]').content = `${song.title} lyrics`;
      lyricView.classList.toggle('arima-Malayalam', language === 'ml');
      titleElement.textContent = song.title;
      messageElement.hidden = true;
      renderLines(song.lines);
      const listedSongs = collection.songs
        .filter((entry) => Number.isInteger(entry.order))
        .sort((a, b) => Number(!!a.extra) - Number(!!b.extra) || a.order - b.order);
      const position = listedSongs.findIndex((entry) => entry.slug === slug);
      if (songNumber && position >= 0) {
        songNumber.querySelector('strong').textContent = String(song.order).padStart(2, '0');
        songNumber.hidden = false;
      }
      const turnKey = 'lyrics-page-turn';
      try {
        const turn = JSON.parse(window.sessionStorage.getItem(turnKey));
        window.sessionStorage.removeItem(turnKey);
        if (turn?.search === window.location.search && Date.now() - turn.time < 10000) {
          lyricView.classList.add(turn.forward ? 'turn-next' : 'turn-previous');
        }
      } catch { /* Navigation still works without session storage. */ }
      const setSongLink = (element, entry) => {
        if (!entry) return;
        if (!element) return;
        const search = `?lang=${encodeURIComponent(language)}&song=${encodeURIComponent(entry.slug)}`;
        element.href = 'lyrics.html' + search;
        element.addEventListener('click', (event) => {
          if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          try {
            window.sessionStorage.setItem(turnKey, JSON.stringify({
              search, forward: element === nextSong, time: Date.now()
            }));
          } catch { /* Keep the native link behavior. */ }
        });
        element.hidden = false;
      };
      setSongLink(previousSong, listedSongs[position - 1]);
      setSongLink(nextSong, listedSongs[position + 1]);
      const alternateLanguage = language === 'ml' ? 'en' : 'ml';
      const alternateSong = window.CAROL_SONG_DATA[alternateLanguage]?.songs.find((entry) => entry.slug === slug);
      const reference = document.querySelector('#youtube-reference');
      const englishSong = language === 'en' ? song : alternateSong;
      const videoId = englishSong?.youtubeId ?? song.youtubeId ?? alternateSong?.youtubeId;
      reference.hidden = !videoId;
      if (videoId) {
        const id = encodeURIComponent(videoId);
        document.querySelector('#youtube-link').href = 'https://www.youtube.com/watch?v=' + id;
        const player = document.querySelector('#youtube-player');
        player.title = song.title + ' – YouTube';
        player.src = 'https://www.youtube-nocookie.com/embed/' + id;
      }
      if (songLanguages && alternateSong) {
        for (const songLanguage of ['ml', 'en']) {
          const link = document.querySelector('#song-language-' + songLanguage);
          link.href = `lyrics.html?lang=${songLanguage}&song=${encodeURIComponent(slug)}`;
          link.setAttribute('aria-current', songLanguage === language ? 'page' : 'false');
        }
        songLanguages.hidden = false;
      }
    } catch (error) {
      console.error(error);
      showError('The lyrics could not be loaded. Please refresh the page or return home.');
    }
  };

  loadSong();
})();
