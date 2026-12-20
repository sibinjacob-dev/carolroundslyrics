import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');
const siteUrl = 'https://sibinjacob-dev.github.io/carolroundslyrics/';
const socialImage = new URL('img/carol-rounds-preview.png?v=3', siteUrl).href;

const readProjectFile = (relativePath) => readFile(path.join(projectRoot, relativePath), 'utf8');
const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

function render(template, values) {
  return template.replace(/{{([A-Za-z][A-Za-z0-9]*)}}/g, (token, key) => {
    if (!(key in values)) {
      throw new Error(`Missing template value for ${token}`);
    }
    return values[key];
  });
}

const [baseTemplate, songTemplate, indexTemplate, footerTemplate, englishSource, malayalamSource, logoSource] = await Promise.all([
  readProjectFile('templates/base.html'),
  readProjectFile('templates/song.html'),
  readProjectFile('templates/index.html'),
  readProjectFile('templates/footer.html'),
  readProjectFile('SongsEnglish/songs.json'),
  readProjectFile('SongsMalayalam/songs.json'),
  readProjectFile('img/carol-rounds.svg')
]);
const collections = [JSON.parse(englishSource), JSON.parse(malayalamSource)];
const songs = collections.flatMap((collection) => collection.songs.map((song) => ({
  ...song,
  language: collection.language
})));

const languageKeys = new Set(collections.map((collection) => collection.language));
const songKeys = new Set();
const listOrderKeys = new Set();

for (const song of songs) {
  if (!languageKeys.has(song.language)) {
    throw new Error(`Unknown language "${song.language}" for song "${song.slug}".`);
  }
  const songKey = `${song.language}:${song.slug}`;
  if (songKeys.has(songKey)) {
    throw new Error(`Duplicate song: ${songKey}`);
  }
  if (!song.title || !Array.isArray(song.lines) || song.lines.length === 0) {
    throw new Error(`Song ${songKey} must have a title and a non-empty lines array.`);
  }
  if (song.lines.some((line) => typeof line !== 'string')) {
    throw new Error(`Every lyric line in ${songKey} must be a string.`);
  }
  if (song.youtubeId !== undefined && !/^[\w-]{11}$/.test(song.youtubeId)) {
    throw new Error(`Invalid YouTube video ID for ${songKey}`);
  }
  if (song.order !== undefined) {
    if (!Number.isInteger(song.order) || song.order < 1 || !song.listLabel) {
      throw new Error(`Listed song ${songKey} must have a positive integer order and listLabel.`);
    }
    const orderKey = `${song.language}:${song.order}`;
    if (listOrderKeys.has(orderKey)) {
      throw new Error(`Duplicate song-list order: ${orderKey}`);
    }
    listOrderKeys.add(orderKey);
  }
  songKeys.add(songKey);
}

const missingTemplate = await readProjectFile('templates/not-found.html');
const generatedFiles = [];
const page = (content, values) => render(baseTemplate, {
  ...values,
  content,
  socialImage,
  socialTitle: values.socialTitle ?? values.pageTitle,
  socialPageUrl: values.isHome ? `  <meta property="og:url" content="${siteUrl}">\n` : '',
  favicon: `data:image/svg+xml,${encodeURIComponent(logoSource.trim())}`,
  footer: footerTemplate.trimEnd(),
  pageScripts: values.pageScripts ?? ''
});

const isExtra = (song) => song.slug === 'gabriyelinte' || song.order >= 24;
const browserSongData = Object.fromEntries(collections.map((collection) => [
  collection.language,
  {
    ...collection,
    songs: collection.songs.map(song => isExtra(song) ? { ...song, extra: true } : song)
  }
]));
generatedFiles.push({
  outputPath: 'scripts/song-data.js',
  content: `window.CAROL_SONG_DATA = ${JSON.stringify(browserSongData, null, 2)};`
});

const projectPath = new URL(siteUrl).pathname;
generatedFiles.push({
  outputPath: '404.html',
  content: page(render(missingTemplate, {
    root: projectPath,
    heading: 'Page not found',
    explanation: 'This page is missing. Choose a language to open the songbook.'
  }), {
    root: projectPath, htmlLang: 'en', bodyClass: 'missing-page',
    pageTitle: '404 · Page not found · Christmas Carol Rounds',
    description: 'Return to the Christmas Carol Rounds songbook.'
  })
});
const missingSong = render(missingTemplate, {
  root: '', heading: 'Song not found',
  explanation: 'This song link may be out of date. Find your carol in the songbook.'
});
generatedFiles.push({
  outputPath: 'lyrics.html',
  content: page(songTemplate + '\n' + missingSong, {
    htmlLang: 'en',
    description: 'Song lyrics for Thuruthicadu Mar Thoma Church Christmas carol rounds house visits.',
    pageTitle: 'House Visit Lyrics · Christmas Carol Rounds',
    root: '',
    bodyClass: 'lyrics-page',
    pageScripts: '  <script src="scripts/song-data.js" defer></script>\n  <script src="scripts/lyrics.js?v=14" defer></script>'
  })
});

const songItemsFor = (language, extras = false) => {
  const alternateLanguage = language === 'ml' ? 'en' : 'ml';
  const alternateSongs = new Map(songs
    .filter((song) => song.language === alternateLanguage)
    .map((song) => [song.slug, song]));
  const listedSongs = songs
    .filter((song) => song.language === language && song.order !== undefined)
    .filter((song) => isExtra(song) === extras)
    .sort((first, second) => first.order - second.order);
  return listedSongs.map((song) => {
    const href = `lyrics.html?lang=${encodeURIComponent(language)}&song=${encodeURIComponent(song.slug)}`;
    const alternate = alternateSongs.get(song.slug);
    const searchTitles = [song.title, alternate?.title, alternate?.listLabel].filter(Boolean);
    return `          <li value="${song.order}" data-search-titles="${escapeHtml([...new Set(searchTitles)].join(' '))}"><a href="${escapeHtml(href)}" data-number="${song.order}">${escapeHtml(song.listLabel)}</a></li>`;
  }).join('\n');
};

const collectionsByLanguage = Object.fromEntries(collections.map((collection) => [
  collection.language,
  collection
]));
const malayalamCollection = collectionsByLanguage.ml;
const englishCollection = collectionsByLanguage.en;
const indexContent = render(indexTemplate, {
  headerLogo: logoSource.trim().replace('<svg ', '<svg class="brand-mark" width="42" height="42" aria-hidden="true" '),
  malayalamChurchName: escapeHtml(malayalamCollection.churchName),
  malayalamSongItems: songItemsFor('ml'),
  malayalamExtras: songItemsFor('ml', true),
  englishExtras: songItemsFor('en', true),
  englishChurchName: escapeHtml(englishCollection.churchName),
  englishSongItems: songItemsFor('en')
});
generatedFiles.push({
  outputPath: 'index.html',
  content: page(indexContent, {
    htmlLang: 'en',
    description: 'Malayalam and Manglish lyrics for Thuruthicadu Mar Thoma Church Christmas carol rounds house visits.',
    pageTitle: 'Christmas Carol Rounds · Thuruthicadu Mar Thoma Church',
    isHome: true,
    root: '',
    bodyClass: 'song-index-page',
    pageScripts: '  <script src="scripts/index.js?v=3" defer></script>'
  })
});

const verses = JSON.parse(await readProjectFile('verses.json'));
if (!Array.isArray(verses) || !verses.length) {
  throw new Error('verses.json must contain a non-empty array of verses.');
}
const verseCards = verses.map((verse, index) => {
  for (const field of ['reference', 'text']) {
    if (typeof verse?.[field] !== 'string' || !verse[field].trim()) {
      throw new Error(`verses.json entry ${index + 1} needs a non-empty "${field}" string.`);
    }
  }
  return `        <button class="verse-card" aria-haspopup="dialog">
          <small>${String(index + 1).padStart(2, '0')}</small>
          <strong>${escapeHtml(verse.reference)}</strong>
          <span>${escapeHtml(verse.text)}</span>
        </button>`;
}).join('\n');
const versesTemplate = await readProjectFile('templates/verses.html');
generatedFiles.push({
  outputPath: 'vachanangal.html',
  content: page(render(versesTemplate, { verseCards }), {
    htmlLang: 'ml',
    description: `ക്രിസ്മസ് സന്ദേശം പങ്കുവെക്കുന്ന ${verses.length} ബൈബിൾ വചനങ്ങൾ.`,
    pageTitle: 'വചനങ്ങൾ · Christmas Carol Rounds',
    root: '',
    bodyClass: 'verses-page',
    pageScripts: '  <script src="scripts/verses.js" defer></script>'
  })
});

let staleCount = 0;
for (const generated of generatedFiles) {
  const outputFile = path.join(projectRoot, generated.outputPath);
  const expected = `${generated.content.trim()}\n`;
  if (checkOnly) {
    const current = await readFile(outputFile, 'utf8').catch(() => '');
    if (current !== expected) {
      staleCount += 1;
      console.error(`Out of date: ${generated.outputPath}`);
    }
  } else {
    await writeFile(outputFile, expected, 'utf8');
  }
}

if (checkOnly && staleCount > 0) {
  console.error(`Run npm run build to update ${staleCount} generated file(s).`);
  process.exitCode = 1;
} else {
  console.log(`${checkOnly ? 'Checked' : 'Generated'} ${generatedFiles.length} pages from shared templates.`);
}
