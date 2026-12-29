# Quran page SVGs — hafs-kfgqpc

604 pages of the **KFGQPC Madani mushaf, V4 1441H**, as vector outlines with the ink semantically
decomposed: every word is one `<g class="word">` with a stable `data-word-key`, and
every diacritic is its own `<path data-mark="…">`. The pages are pixel-identical
to the print artwork.

The full specification is **[`schema/FORMAT.md`](schema/FORMAT.md)**. This file
covers only what the bundle contains and how to serve it.

## Quick start

```html
<!-- show a page -->
<object data="pages/042.svg" type="image/svg+xml"></object>
```

```js
// the words of page 42, with their boxes — no SVG parsing needed
const page = await (await fetch('index/by-page/042.json')).json();
page.words[0];   // { word_key:"2:245:1", line:1, rasm_uthmani:"…", box:[x0,y0,x1,y1] }
```

```js
// search the whole corpus
const idx = await (await fetch('index/words.json')).json();
const col = Object.fromEntries(idx.fields.map((f, i) => [f, i]));   // never assume order
const fold = s => s.replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
const hits = idx.rows.filter(r => fold(r[col.search]).includes(fold('الرحمن')));
```

## What is in here

| path | what it answers |
|---|---|
| `pages/NNN.svg` | the page itself, 001–604 |
| `pages/NNN.svg.br`, `.svg.gz` | the same bytes, pre-compressed for static serving |
| `index/pages.json` | page → surahs, first/last ayah, word/mark/line counts, divisions starting there |
| `index/surahs.json` | the 114 surah records: names, revelation place, ayah count, page range |
| `index/divisions.json` | every juz, hizb, half-hizb and rubʿ boundary, with its ayah and page |
| `index/words.json` | every word in the corpus with its page and search key — the search index |
| `index/by-page/NNN.json` | one page's words: all five text forms, line, and bounding box. **The page itself carries `data-rasm-uthmani` only** — rasm, rasm_imlai, search and qpc live here |
| `schema/FORMAT.md` | the format specification: structure, attributes, mark taxonomy, known limits |
| `schema/mark-taxonomy.json` | the closed vocabulary of mark names, with category and family |
| `schema/*.schema.json` | JSON Schema (2020-12) for every data file above |
| `VERSION.json` | schema version, build date, source commits, corpus counts |
| `CHECKSUMS.txt` | sha256 of every other file — `sha256sum -c CHECKSUMS.txt` |
| `LICENSE` | CC BY 4.0 for this project's own contribution; the publishers' terms for the ink |
| `NOTICE.md` | source editions, attribution and the publishers' grants |
| *(letters)* | this is the **letter bundle**: every word group holds one `<g class="letter">` per letter, with `data-at`, its offset in the word's `qpc` text. A word's ink is `g.word path`, no longer `g.word > path` — `schema/FORMAT.md` §6.9. The division of joined strokes into letters is the output of DigitalKhatt's medinamushafanalyzer, MIT licence (letter build `dk-analyzer-056191f`) — `NOTICE.md` |

## Naming rules

So that nothing has to be guessed:

- **kebab-case** for multi-word file names (`by-page`, `page-words.schema.json`);
- **no file is named after its own directory** — the per-page sidecars are
  `index/by-page/042.json`, not `index/index.json`;
- **plural names for collections** (`pages.json`, `surahs.json`, `words.json`);
- `.json` for data, `.md` for prose, `.txt` only where a standard tool expects
  it (`CHECKSUMS.txt`, for `sha256sum -c`);
- **every JSON file carries `schema` and `schema_version`** at its top level, so
  a consumer can tell what it is holding without inspecting the shape;
- **columnar files always carry a `fields` array** — read the column order from
  it, never assume it.

## Two granularities, on purpose

`index/by-page/NNN.json` and `index/words.json` deliberately overlap. They serve
different consumers, and the sizes are the reason:

| to do this | fetch | over the wire |
|---|---|---|
| show page 42 and highlight its words | `pages/042.svg` + `index/by-page/042.json` | 197.9 KiB |
| search the whole corpus | `index/words.json` | 581.3 KiB |

(Both figures are the brotli copies, which is what a host with content
negotiation sends — see the next section.)

A reader that had to take the corpus index to draw one page would download
581.3 KiB of index to obtain 147 words. That is what the split avoids.

## Serving the pre-compressed pages

`pages/042.svg.br` and `pages/042.svg.gz` are the same bytes as `pages/042.svg`
after decompression — nothing is dropped and nothing is added. They exist so a
static host can serve 192.3 KiB instead of 1017.1 KiB for a page. Both nginx and
Caddy find them by name, with no build step:

```nginx
# nginx, with ngx_brotli built in
brotli_static on;
gzip_static   on;
location /pages/ { types { image/svg+xml svg; } }
```

```caddyfile
# Caddy 2
file_server { precompressed br gzip }
```

If your host cannot do content negotiation, serve `pages/NNN.svg` and let the
CDN compress; the `.br`/`.gz` copies are then unused and can be deleted.

## Taking the whole corpus at once

`quran-svg-elements-hafs-kfgqpc-letters.tar.gz` sits **beside** this directory, with its own `.sha256`. It
holds the raw bundle — every file you see here except the `.br` and `.gz`
copies, which a bulk downloader does not need. One request instead of
1,223.

```sh
tar xzf quran-svg-elements-hafs-kfgqpc-letters.tar.gz
cd quran-svg-elements-hafs-kfgqpc && sha256sum -c CHECKSUMS.txt
```

The archive lives outside the bundle on purpose: it contains `CHECKSUMS.txt`,
so it cannot also be listed in it.

## Verifying what you downloaded

```sh
sha256sum -c CHECKSUMS.txt        # from the bundle root
```

`CHECKSUMS.txt` covers every file in the bundle except itself.

## Coordinates

Word boxes in `index/by-page/NNN.json` are **viewBox units of that page's SVG**
— the page frame and the line frame are already applied, so a box can be drawn
straight onto the rendered page as an overlay. They are exact outline extents
(Bezier extrema solved for, not control-point hulls), rounded to 2
decimal places. `view_box` in the same file is the page's own `viewBox`
attribute, which differs on pages 1–2 (FORMAT.md §5.1).

In a browser the boxes are redundant — `getBBox()` gives the same answer. They
are here for the cases where there is no browser: server-side cropping and
thumbnailing, hit-testing before the SVG has loaded, and building a text layer
over a raster render.

## Rebuilding this bundle

```sh
python3 tools/build_bundle.py --out dist
```

Deterministic: two builds of the same inputs produce byte-identical files, which
`python3 tools/verify_bundle.py --compare dist/quran-svg-elements-hafs-kfgqpc other/quran-svg-elements-hafs-kfgqpc` checks.
`python3 tools/verify_bundle.py dist/quran-svg-elements-hafs-kfgqpc` validates a bundle on its own —
every advertised file present, every checksum correct, every JSON parsing,
pages 1–604 covered, and every `data-word-key` in the index resolving to a word group
in the page it names.
