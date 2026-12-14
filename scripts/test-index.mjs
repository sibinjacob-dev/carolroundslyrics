import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

class MockElement {
  constructor(language, kind) {
    this.dataset = kind === 'tab' ? { languageTab: language } : { languagePanel: language };
    this.hidden = false;
    this.attributes = {};
    this.listeners = {};
    this.classes = new Set(language === 'ml' && kind === 'tab' ? ['active'] : []);
    this.classList = {
      toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name)
    };
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  addEventListener(name, listener) {
    this.listeners[name] = listener;
  }
}

const tabs = [new MockElement('ml', 'tab'), new MockElement('en', 'tab')];
const panels = [new MockElement('ml', 'panel'), new MockElement('en', 'panel')];
const titles = ['ml', 'en'].map((language) => ({ dataset: { languageTitle: language }, hidden: language === 'en' }));
const searches = ['ml', 'en'].map((language) => {
  const input = new MockElement(language, 'search');
  input.dataset = { songSearch: language };
  input.value = '';
  return input;
});
const counts = [{}, {}];
const songItems = [
  [{ textContent: 'കണ്ണും കണ്ണും', dataset: { searchTitles: 'Kannum Kannum' } }],
  [{ textContent: 'Kannum Kannum', dataset: { searchTitles: 'കണ്ണും കണ്ണും' } }]
];
panels.forEach((panel, index) => {
  panel.querySelectorAll = () => songItems[index];
});
const bodyClasses = new Set();
globalThis.window = {
  location: { search: '?lang=en', href: 'file:///site/index.html?lang=en' },
  history: { replaceState: () => {} }
};
globalThis.document = {
  documentElement: { lang: '' },
  body: { classList: { toggle: (name, enabled) => enabled ? bodyClasses.add(name) : bodyClasses.delete(name) } },
  querySelectorAll: (selector) => ({
    '[data-language-tab]': tabs,
    '[data-language-panel]': panels,
    '[data-language-title]': titles,
    '[data-song-search]': searches
  })[selector] ?? [],
  querySelector: (selector) => ({
    '[data-language-panel="ml"]': panels[0],
    '[data-language-panel="en"]': panels[1],
    '[data-song-count="ml"]': counts[0],
    '[data-song-count="en"]': counts[1]
  })[selector]
};

const indexScript = await readFile(new URL('./index.js', import.meta.url), 'utf8');
vm.runInThisContext(indexScript);

assert.equal(tabs[1].classes.has('active'), true);
assert.equal(panels[0].hidden, true);
assert.equal(panels[1].hidden, false);
assert.deepEqual(titles.map((title) => title.hidden), [true, false]);
assert.equal(document.documentElement.lang, 'en');

tabs[0].listeners.click({ preventDefault: () => {} });
assert.equal(tabs[0].classes.has('active'), true);
assert.equal(panels[0].hidden, false);
assert.equal(panels[1].hidden, true);
assert.deepEqual(titles.map((title) => title.hidden), [false, true]);

searches[0].value = '  KANNUM   KANNUM  ';
searches[0].listeners.input();
assert.equal(songItems[0][0].hidden, false);
assert.equal(searches[1].value, searches[0].value);

searches[1].value = 'കണ്ണും';
searches[1].listeners.input();
assert.equal(songItems[1][0].hidden, false);
assert.equal(counts[1].textContent, '1 song found');

searches[1].value = 'unmatched';
searches[1].listeners.input();
assert.deepEqual(songItems.map(([item]) => item.hidden), [true, true]);

searches[0].value = '';
searches[0].listeners.input();
assert.deepEqual(songItems.map(([item]) => item.hidden), [false, false]);

console.log('Verified the shared index language switcher and bilingual search.');
