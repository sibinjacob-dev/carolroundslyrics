import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

class MockNode {
  constructor(tagName = '') {
    this.tagName = tagName;
    this.childNodes = [];
    this.className = '';
    this.hidden = false;
    this.textContent = '';
    this.listeners = {};
    this.attributes = {};
    this.style = { setProperty: (name, value) => { this.style[name] = value; } };
    this.classList = {
      add: (name) => { this.className = `${this.className} ${name}`.trim(); },
      toggle: (name, enabled) => {
        const names = new Set(this.className.split(/\s+/).filter(Boolean));
        enabled ? names.add(name) : names.delete(name);
        this.className = [...names].join(' ');
      }
    };
  }

  append(...nodes) {
    this.childNodes.push(...nodes);
  }

  replaceChildren(...nodes) {
    this.childNodes = nodes;
  }

  addEventListener(name, listener) {
    this.listeners[name] = listener;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }
}

const dataScript = await readFile(new URL('./song-data.js', import.meta.url), 'utf8');
const lyricScript = await readFile(new URL('./lyrics.js', import.meta.url), 'utf8');
const appScript = await readFile(new URL('./app.js', import.meta.url), 'utf8');
const preferences = new Map();
const session = new Map();

function render(search, prepareSongs) {
  const elements = {
    '#youtube-reference': new MockNode('section'),
    '#youtube-link': new MockNode('a'),
    '#youtube-player': new MockNode('iframe'),
    '#song-title': new MockNode('h1'),
    '#lyrics-content': new MockNode('div'),
    '#lyrics-message': new MockNode('p'),
    '#lyric-view': new MockNode('main'),
    '#home-link': new MockNode('a'),
    '#previous-song': new MockNode('a'),
    '#next-song': new MockNode('a'),
    '#song-languages': new MockNode('div'),
    '#song-language-ml': new MockNode('a'),
    '#song-language-en': new MockNode('a'),
    '[data-theme-toggle]': new MockNode('button'),
    '#font-down': new MockNode('button'),
    '#font-up': new MockNode('button'),
    '#font-reset': new MockNode('button'),
    '#font-size-value': new MockNode('span'),
    '#auto-scroll': new MockNode('button'),
    '#keep-awake': new MockNode('button'),
    '#reader-status': new MockNode('p'),
    '#scroll-speed': Object.assign(new MockNode('input'), { value: '60' }),
    '#scroll-speed-overlay': Object.assign(new MockNode('label'), { hidden: true }),
    'meta[name="description"]': new MockNode('meta')
  };

  let scrollTop = 0;
  let nextFrame = 0;
  const events = {};
  const frames = new Map();
  elements['#lyric-view'].getBoundingClientRect = () => ({ bottom: 805 - scrollTop });
  globalThis.window = {
    location: { search },
    sessionStorage: {
      getItem: key => session.get(key) ?? null,
      setItem: (key, value) => session.set(key, value),
      removeItem: key => session.delete(key)
    },
    innerHeight: 800,
    addEventListener: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    scrollBy: ({ top }) => { scrollTop += top; },
    requestAnimationFrame: (callback) => { frames.set(++nextFrame, callback); return nextFrame; },
    cancelAnimationFrame: (id) => frames.delete(id)
  };
  globalThis.document = {
    body: new MockNode('body'),
    documentElement: new MockNode('html'),
    title: '',
    addEventListener: (name, listener) => { (events[name] ??= []).push(listener); },
    querySelectorAll: (selector) => elements[selector] ? [elements[selector]] : [],
    querySelector: (selector) => elements[selector],
    createDocumentFragment: () => new MockNode('fragment'),
    createElement: (tagName) => new MockNode(tagName),
    createTextNode: (text) => Object.assign(new MockNode('text'), { textContent: text })
  };

  const context = vm.createContext({
    window: globalThis.window,
    document: globalThis.document,
    localStorage: { getItem: (key) => preferences.get(key), setItem: (key, value) => preferences.set(key, value) },
    navigator: {},
    URLSearchParams,
    console
  });
  vm.runInContext(appScript, context);
  vm.runInContext(dataScript, context);
  prepareSongs?.(context.window.CAROL_SONG_DATA);
  vm.runInContext(lyricScript, context);
  const advanceFrame = (time) => {
    const [id, callback] = frames.entries().next().value;
    frames.delete(id);
    callback(time);
  };
  const theme = elements['[data-theme-toggle]'];
  theme.getAttribute = (name) => theme.attributes[name];
  const toggleTheme = () => events.click.forEach((listener) => listener({ target: { closest: () => theme } }));
  return { document: globalThis.document, elements, advanceFrame, toggleTheme, scrollTop: () => scrollTop };
}

for (const language of ['ml', 'en']) {
  const first = render(`?lang=${language}&song=kannumkannum`);
  first.elements['#next-song'].listeners.click({});
  const second = render(`?lang=${language}&song=chandranumtharangalum`);
  assert.match(second.elements['#lyric-view'].className, /turn-next/);
  second.elements['#previous-song'].listeners.click({});
  const back = render(`?lang=${language}&song=kannumkannum`);
  assert.match(back.elements['#lyric-view'].className, /turn-previous/);
  assert.equal(session.size, 0);
  const { elements } = render(`?lang=${language}&song=gabriyelinte`);
  assert.match(elements['#previous-song'].href, /song=marthya-kula-paapam$/);
  assert.match(elements['#next-song'].href, /song=daivam-pirakkunnu$/);
}

const english = render('?lang=en&song=kannumkannum', (data) => {
  for (const collection of Object.values(data)) {
    delete collection.songs.find(song => song.slug === 'kannumkannum').youtubeId;
  }
});
assert.equal(english.elements['#youtube-reference'].hidden, true);
assert.ok(!english.elements['#youtube-player'].src);
const linked = render('?lang=ml&song=kannumkannum', (data) => {
  data.en.songs.find(song => song.slug === 'kannumkannum').youtubeId = 'testID_1234';
});
assert.equal(linked.elements['#youtube-reference'].hidden, false);
assert.equal(linked.elements['#youtube-link'].href, 'https://www.youtube.com/watch?v=testID_1234');
assert.equal(linked.elements['#youtube-player'].src, 'https://www.youtube-nocookie.com/embed/testID_1234');
assert.equal(english.elements['#song-title'].textContent, 'Kannum Kannum Kaathirunnu');
assert.equal(english.elements['#home-link'].href, 'index.html?lang=en');
assert.equal(english.elements['#lyrics-message'].hidden, true);
assert.ok(english.elements['#lyrics-content'].childNodes.length > 0);
assert.equal(english.elements['#song-language-ml'].href, 'lyrics.html?lang=ml&song=kannumkannum');
assert.equal(english.elements['#song-language-en'].attributes['aria-current'], 'page');
assert.equal(english.elements['#next-song'].href, 'lyrics.html?lang=en&song=chandranumtharangalum');
english.toggleTheme();
assert.equal(english.elements['#reader-status'].textContent, 'Night mode on');
english.elements['#font-up'].listeners.click();
assert.equal(english.elements['#reader-status'].textContent, 'Text size 110%');
assert.match(english.document.documentElement.className, /night-theme/);
english.elements['#keep-awake'].listeners.click();
assert.equal(english.elements['#reader-status'].textContent, 'Screen wake lock is unavailable here');

const scroll = english.elements['#auto-scroll'];
const speedOverlay = english.elements['#scroll-speed-overlay'];
assert.equal(speedOverlay.hidden, true);
scroll.listeners.click();
assert.equal(speedOverlay.hidden, false);
assert.equal(english.elements['#reader-status'].textContent, 'Auto-scroll on');
scroll.listeners.click();
assert.equal(speedOverlay.hidden, true);
assert.equal(english.elements['#reader-status'].textContent, 'Auto-scroll off');
scroll.listeners.click();
assert.equal(scroll.attributes['aria-pressed'], 'true');
assert.equal(speedOverlay.hidden, false);
for (const time of [0, 50, 100, 150]) english.advanceFrame(time);
assert.equal(english.scrollTop(), 5);
assert.equal(scroll.attributes['aria-pressed'], 'false');
assert.equal(speedOverlay.hidden, true);

const malayalam = render('?lang=ml&song=aadi-aadi-paduvaan');
assert.equal(malayalam.elements['#song-title'].textContent, 'ആടി ആടി പാടുവാനായി');
assert.equal(malayalam.elements['#home-link'].href, 'index.html?lang=ml');
assert.match(malayalam.elements['#lyric-view'].className, /arima-Malayalam/);
assert.match(malayalam.document.documentElement.className, /night-theme/);
assert.equal(malayalam.elements['[data-theme-toggle]'].attributes['aria-pressed'], 'true');
assert.equal(malayalam.elements['#lyric-view'].style['--lyric-scale'], 1.1);
assert.equal(malayalam.elements['#font-size-value'].textContent, '110%');
malayalam.elements['#font-reset'].listeners.click();
assert.equal(malayalam.elements['#font-size-value'].textContent, '100%');
assert.equal(malayalam.elements['#lyric-view'].style['--lyric-scale'], 1);
assert.equal(preferences.get('lyrics-font-scale'), 1);
assert.equal(malayalam.elements['#song-language-en'].href, 'lyrics.html?lang=en&song=aadi-aadi-paduvaan');
assert.equal(malayalam.elements['#song-language-ml'].attributes['aria-current'], 'page');
assert.match(malayalam.elements['#previous-song'].href, /lyrics\.html\?lang=ml&song=/);

for (const search of ['', '?lang=en&song=unknown', '?lang=ml&song=unknown']) {
  const missing = render(search);
  assert.match(missing.document.body.className, /missing-page/);
  assert.match(missing.document.title, /404/);
}

const reader = render('?lang=en&song=kannumkannum');
const view = reader.elements['#lyric-view'];
view.contains = target => target === view;
reader.document.elementFromPoint = () => null;
const touch = clientX => ({ clientX, clientY: 50, target: view });
const gesture = width => ({ touches: [touch(0), touch(width)] });
const scale = () => view.style['--lyric-scale'];
reader.elements['#font-reset'].listeners.click();
view.listeners.touchstart({ touches: [touch(0)] });
view.listeners.touchmove({ touches: [touch(50)], cancelable: true, preventDefault: assert.fail });
assert.equal(scale(), 1);
view.listeners.touchstart(gesture(100));
view.listeners.touchmove(gesture(110));
assert.equal(scale(), 1.1);
assert.equal(preferences.get('lyrics-font-scale'), 1.1);
view.listeners.touchmove(gesture(200));
assert.equal(scale(), 1.35);
view.listeners.touchmove(gesture(40));
assert.equal(scale(), .85);
view.listeners.touchend();
view.listeners.touchmove(gesture(100));
assert.equal(scale(), .85);
view.listeners.touchstart(gesture(100));
view.listeners.touchcancel();
view.listeners.touchmove(gesture(200));
assert.equal(scale(), .85);

console.log('Verified bilingual lyrics, song navigation, saved reading preferences, and auto-scroll.');
