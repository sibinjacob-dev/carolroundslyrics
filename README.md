# Carol Rounds Lyrics

This is a data-driven static lyrics website. Every song opens through the same
`lyrics.html` page, so there is no HTML file to maintain for each song.

## Add a YouTube reference

Set `youtubeId` on the song in `SongsEnglish/songs.json` to the 11-character
video ID after `watch?v=` or `youtu.be/`.
Both languages use the same video for matching slugs. The button appears
below the lyrics only when a video ID is set.

## Update a song

1. Open `SongsEnglish/songs.json` or `SongsMalayalam/songs.json`.
2. Change its `title` or the strings in its `lines` array.
3. Commit and push the JSON change to `v4`. GitHub Actions builds and tests
   the site before publishing to GitHub Pages. No generated files need to be committed.

The repository's Pages source must be set to **GitHub Actions**.

Each string in `lines` is one lyric line. Use an empty string (`""`) between
verses. No HTML is needed in the song data.

To add a song, copy an existing song object and set:

- `language` to `ml` or `en`;
- a unique URL-friendly `slug`;
- `title` and the plain-text `lines`;
- `listLabel` and `order` to show it on that language's home page.

Leave out `listLabel` and `order` when a song should remain unlisted.
The included `song-language.schema.json` gives compatible editors field hints
and highlights malformed song entries while you type.

## Update Vachanangal

Edit [verses.json](verses.json). Each item has two required plain-text fields,
`reference` and `text`. Copy an item to add a verse or move items to reorder them.
The build numbers the cards in file order and updates the verse count automatically.

Run `npm run build` and `npm run check` locally. For future content updates,
push just the JSON change to `v4`. GitHub Actions builds the verses into
`vachanangal.html`, so offline reading needs no separate JSON request.

## Change the design

- `templates/base.html` contains the shared document shell and asset links.
- `templates/song.html` contains the one shared lyric-page layout.
- `templates/index.html` contains the song-list layout.
- `templates/verses.html` contains the verse grid and reading dialog.
- `templates/footer.html` contains the shared footer.
- `styles/mainpage.css` contains the shared visual styling.

For local previews, run `npm run build` after any template or data change. It generates one compact
browser data script, but never generates per-song HTML files. This lets the site
work when opened directly from the filesystem as well as from a web server.
Run `npm run check` to validate the data and confirm that all shared
output files are current.

The build uses Node.js only and has no package dependencies. The old
`SongsMalalam` misspelling is no longer used.

Use `npm start` to preview the site at `http://127.0.0.1:4173`.

## Offline and slow connections

After the first successful visit, the browser stores the pages, styles, code,
and lyric data for offline use. Songs then open without a network request. The
lyric data refreshes quietly in the background when a connection is available,
so a changed song appears on the next page load. The Pages workflow replaces
`carol-lyrics-shell-local` in the staged `sw.js` with a unique cache name for
each run and attempt. No manual cache version bump is needed for Pages.
