# selm4n.dev

A personal developer portfolio that's actually a working terminal emulator.
Plain HTML/CSS/JS — no framework, no build step, no dependencies besides a
Google Fonts monospace font.

## Running locally

Either works:

```bash
# Option 1 — just open it
open index.html

# Option 2 — a local server (recommended, closer to production)
python3 -m http.server 8000
# then visit http://localhost:8000
```

No build step, no `npm install`. It's plain `<script>` tags loaded in order.

## Adding a project

Open [`js/content.js`](js/content.js) and append an object to the `projects`
array:

```js
{
  slug: "my-cool-thing",     // used in `cat my-cool-thing`
  title: "my-cool-thing",
  date: "2026-08-01",        // YYYY-MM-DD — listings sort newest-first automatically
  oneLiner: "One punchy sentence about it.",
  description: "A couple sentences: what it is, what you built, why it exists.",
  stack: ["TypeScript", "Postgres"],
  live: "https://example.com",   // leave "" to omit the Live: line
  repo: "https://github.com/you/my-cool-thing",
}
```

That's it — no HTML or other JS files need to change. It'll show up in
`projects` / `ls ~/projects` and become readable via `cat my-cool-thing`.

## Adding a note

Notes are individual Markdown files, not entries in content.js:

1. Drop a `.md` file in `notes/`, e.g. `notes/my-note.md`. The first line must
   be a `# Heading` — that's the note's title. Everything after it is the
   body, rendered as Markdown (headings, paragraphs, lists, links, inline
   code, fenced code blocks, and **bold**/*italic* are all supported — see
   `js/markdown.js`).
2. Add one entry to `notes/index.json`:
   ```json
   { "slug": "my-note", "title": "A title for the note", "date": "2026-08-01", "file": "my-note.md" }
   ```

That's it. `notes` / `ls ~/notes` lists it (newest `date` first); `cat my-note`
fetches and renders it.

Because this uses `fetch()`, the site must be served over http(s) — it
already is, both locally (`python3 -m http.server`, see above) and on
GitHub Pages. Opening `index.html` directly as a `file://` URL will make
`notes` and `cat <note-slug>` fail with a clean error line instead of
silently breaking.

## How the command registry works

`js/commands.js` exports a single object, `CommandRegistry`. Each key is a
command name; each value is `{ usage?, description, run(args, ctx) }`.

- `run` receives the parsed argument tokens and a small `ctx` (currently just
  `ctx.clearOutput()`, used by `clear`).
- `run` can return a **string** (rendered as escaped plain text) or a **DOM
  Node** (used when the output needs real `<a>` links, e.g. `cat`/`contact`).
  Returning `null`/`undefined` prints nothing.

To add a brand-new command, add one entry to `CommandRegistry` and — if you
want it listed in `help` — add its name to the `order`/`groupOf` maps inside
`help`'s own `run()`. Nothing in `js/terminal.js` needs to change; it dispatches
purely by looking up whatever's in the registry.

## Deploying to GitHub Pages with the selm4n.dev domain

1. Push this repo to GitHub (e.g. `selm4n/selm4n.dev`).
2. In the repo settings → **Pages**, set the source to the branch you pushed
   (root directory). The `CNAME` file at the repo root already contains
   `selm4n.dev`, so GitHub Pages will pick up the custom domain automatically.
   The `.nojekyll` file tells Pages to serve files as-is (no Jekyll processing).
3. At your DNS provider, point the apex domain `selm4n.dev` at GitHub Pages
   with four `A` records:
   ```
   185.199.108.153
   185.199.109.153
   185.199.110.153
   185.199.111.153
   ```
   (Optionally add a `CNAME` record for `www` → `<username>.github.io` if you
   want `www.selm4n.dev` to work too.)
4. Back in the repo's Pages settings, once the domain is verified, check
   **Enforce HTTPS**.
5. Wait for DNS to propagate (usually minutes, sometimes longer), then visit
   `https://selm4n.dev`.

## The `snake` command

`js/snake.js` is a self-contained game engine exposing one global, `SnakeGame`
(`start(ctx)` / `isActive()`), wired up by the `snake` entry in
`CommandRegistry`. While a game is running it disables the hidden command
`<input>` and takes over keyboard input itself via a document-level listener,
so normal command input is fully suspended until the player quits (ESC or
`q`) — at which point it re-enables the input, refocuses it, and prints a
final-score line. See the comment at the top of `js/snake.js` for details.

## Changing the favicon

The favicon is `favicon.svg` at the repo root, referenced from `index.html`'s
`<head>` via `<link rel="icon" type="image/svg+xml" href="favicon.svg">`. To
replace it, just overwrite `favicon.svg` with your own square SVG artwork —
nothing else needs to change. (If you'd rather use a raster image instead of
SVG, save it as e.g. `favicon.png` and update the `href` and `type` on that
same `<link>` tag.)

## SEO

`index.html`'s `<head>` carries a descriptive `<title>`, a meta description,
Open Graph + Twitter card tags (pointing at `og-image.png`, a generated
1200×630 social preview at the repo root), and a JSON-LD `Person` block. The
`sameAs` URLs in that JSON-LD block are static and should be kept in sync by
hand if `js/content.js`'s `profile.github` / `profile.twitter` /
`profile.instagram` ever change. `robots.txt` and `sitemap.xml` (both at the
repo root) point crawlers at `https://selm4n.dev/`. Since the terminal itself
is rendered by JS, `<body>` also has a `<noscript>` block with a short
plain-text version of who this is and how to reach them, for crawlers and
no-JS visitors.

## File structure

```
index.html          structure + boot markup + snake D-pad markup + SEO/meta tags + noscript fallback
css/style.css         theme (CSS custom properties), layout, CRT effects, mobile chips
js/content.js          profile, about, and project copy (notes are NOT here — see notes/)
js/markdown.js          small dependency-free Markdown -> DOM renderer, used to render notes
js/commands.js          command registry — behavior for every command
js/terminal.js           engine — input handling, history, tab-complete, boot sequence
js/snake.js               the `snake` command's game engine
notes/index.json           slug/title/date/file listing for every note
notes/*.md                  one Markdown file per note (first `# Heading` line is the title)
favicon.svg                the site's favicon — overwrite this file to change it
og-image.png                1200×630 social preview image (Open Graph / Twitter card)
robots.txt                   allows all crawlers, points at sitemap.xml
sitemap.xml                   lists https://selm4n.dev/
CNAME                          selm4n.dev
.nojekyll                       disables Jekyll processing on GitHub Pages
```
