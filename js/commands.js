/**
 * commands.js — the command registry.
 *
 * CommandRegistry is a single lookup object: one key per command name.
 * Each entry looks like:
 *
 *   name: {
 *     usage:       "optional 'name <arg>' string shown in `help` instead of the bare name",
 *     description: "one-line description shown in `help`",
 *     run(args, ctx) { ... return a string OR a DOM Node OR null ... }
 *   }
 *
 * To add a new command: add one entry here, then (optionally) add it to the
 * `order`/`groupOf` maps inside help's run() so it shows up in `help`, and to
 * the chip bar in index.html if it deserves a quick-tap button. Nothing else
 * needs to change — terminal.js dispatches purely by looking up this object.
 *
 * `run` may return:
 *   - a string  -> rendered as escaped plain text (newlines preserved)
 *   - a DOM Node -> appended as-is (used when we need real <a> links)
 *   - null/undefined -> nothing is printed (used by `clear`)
 *
 * `el()`, `computeUptime()`, and `computeDaysAlive()` are small helpers defined
 * in terminal.js; `SnakeGame` is defined in snake.js; `renderMarkdown()` is
 * defined in markdown.js. All are available here at call time since every
 * script shares one global scope (loaded as plain <script> tags, no modules).
 *
 * Notes live as Markdown files in notes/, indexed by notes/index.json — see
 * loadNotesIndex() / openNote() below, plus the `notes` and `cat` entries in
 * the registry. Because this uses fetch(), the site must be
 * served over http(s) (python3 -m http.server locally, GitHub Pages in
 * production) — opening index.html directly via a file:// URL will make
 * `notes` and `cat <note-slug>` fail with a clean error line, by design.
 */

// ─────────────────────────────────────────────────────────────────
// Local helpers (command-output builders). Kept private to this file
// via plain function declarations — nothing here is exported globally
// except the CommandRegistry object itself.
// ─────────────────────────────────────────────────────────────────

/** `about`'s text is a static template with a `{{DAYS_ALIVE}}` placeholder,
 * filled in live on every call (not just once at page load) so the count
 * stays accurate across a long-lived tab. The birth date itself is never
 * substituted in or printed anywhere — only the computed day count is. */
function getAboutText() {
  return content.about.replace("{{DAYS_ALIVE}}", computeDaysAlive(content.profile.birthDate));
}

function sortedByDateDesc(items) {
  return [...items].sort((a, b) => new Date(b.date) - new Date(a.date));
}

function buildLsRootNode() {
  const wrapper = el("div", { class: "ls-root" });
  const entries = [
    { name: "about.txt", type: "file" },
    { name: "contact", type: "file" },
    { name: "notes/", type: "dir" },
    { name: "projects/", type: "dir" },
  ];
  entries.forEach((entry, i) => {
    wrapper.appendChild(
      el("span", { class: entry.type === "dir" ? "ls-dir" : "ls-file" }, entry.name)
    );
    if (i < entries.length - 1) wrapper.appendChild(document.createTextNode("  "));
  });
  return wrapper;
}

// `cat <project>` prints a full detail block: title, one-liner, description,
// a "Built with:" stack list, and then either a live-site link (clicked by
// the visitor — never auto-opened) or a "Status:" line for projects that
// aren't live yet. No project ever shows a repo link — none of them are
// public.
function buildProjectDetailNode(project) {
  const wrapper = el("div", { class: "cat-block" });
  wrapper.appendChild(el("div", { class: "cat-title" }, project.title));
  wrapper.appendChild(el("div", { class: "cat-rule" }, "─".repeat(Math.max(20, project.title.length + 12))));
  wrapper.appendChild(el("div", { class: "cat-oneliner" }, project.oneLiner));
  wrapper.appendChild(el("div", { class: "cat-spacer" }));
  wrapper.appendChild(el("div", { class: "cat-description" }, project.description));
  wrapper.appendChild(el("div", { class: "cat-spacer" }));
  wrapper.appendChild(
    el("div", { class: "cat-row" }, [
      el("span", { class: "cat-label" }, "Built with:"),
      document.createTextNode(project.stack.join(", ")),
    ])
  );
  wrapper.appendChild(el("div", { class: "cat-spacer" }));
  if (project.live) {
    wrapper.appendChild(
      el("div", { class: "cat-row" }, [
        el("a", { href: project.live, target: "_blank", rel: "noopener noreferrer", class: "cat-link" }, "→ visit live site"),
      ])
    );
  } else {
    wrapper.appendChild(
      el("div", { class: "cat-row" }, [
        el("span", { class: "cat-label" }, "Status:"),
        document.createTextNode(project.status || "In development"),
      ])
    );
  }
  return wrapper;
}

// ─────────────────────────────────────────────────────────────────
// Notes — fetched from notes/index.json + individual notes/*.md files
// (not stored in content.js). The index is loaded once and cached; both
// `notes` and `cat <slug>` await the same cached promise.
// ─────────────────────────────────────────────────────────────────

let notesIndexPromise = null;
let notesIndexCache = null;

function loadNotesIndex() {
  if (!notesIndexPromise) {
    notesIndexPromise = fetch("notes/index.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        notesIndexCache = data;
        return data;
      })
      .catch((err) => {
        notesIndexPromise = null; // allow a retry on the next call
        throw err;
      });
  }
  return notesIndexPromise;
}

// Warm the cache in the background as soon as this script loads, so tab
// completion (which must be synchronous) usually has slugs ready by the
// time anyone presses Tab. The extra .catch here is just to avoid an
// unhandled-rejection warning — `notes`/`cat` still get the real error
// through their own awaited call to loadNotesIndex().
loadNotesIndex().catch(() => {});

/** Note slugs for `cat <tab>` completion. Empty until the background
 * prefetch above resolves — completion is best-effort, not authoritative. */
function getNoteSlugsForCompletion() {
  return notesIndexCache ? notesIndexCache.map((n) => n.slug) : [];
}

function splitMarkdownTitle(markdown, fallbackTitle) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  if (lines[0] && lines[0].startsWith("# ")) {
    let bodyStart = 1;
    while (bodyStart < lines.length && lines[bodyStart].trim() === "") bodyStart++;
    return { title: lines[0].slice(2).trim(), body: lines.slice(bodyStart).join("\n") };
  }
  return { title: fallbackTitle, body: markdown };
}

function buildNoteNode(entry, title, bodyNode) {
  const wrapper = el("div", { class: "cat-block" });
  wrapper.appendChild(el("div", { class: "cat-title" }, title));
  wrapper.appendChild(el("div", { class: "cat-rule" }, "─".repeat(Math.max(20, title.length + 12))));
  wrapper.appendChild(el("div", { class: "cat-meta" }, entry.date));
  wrapper.appendChild(el("div", { class: "cat-spacer" }));
  wrapper.appendChild(bodyNode);
  return wrapper;
}

async function openNote(entry) {
  const res = await fetch(`notes/${entry.file}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const markdown = await res.text();
  const { title, body } = splitMarkdownTitle(markdown, entry.title);
  return buildNoteNode(entry, title, renderMarkdown(body));
}

function buildContactNode() {
  const wrapper = el("div", { class: "cat-block" });
  wrapper.appendChild(el("div", { class: "cat-title" }, "contact"));
  wrapper.appendChild(el("div", { class: "cat-rule" }, "─".repeat(24)));
  wrapper.appendChild(
    el("div", { class: "cat-row" }, [
      el("span", { class: "cat-label" }, "GitHub:"),
      el("a", { href: content.profile.github, target: "_blank", rel: "noopener noreferrer", class: "cat-link" }, content.profile.github),
    ])
  );
  wrapper.appendChild(
    el("div", { class: "cat-row" }, [
      el("span", { class: "cat-label" }, "Email:"),
      el("a", { href: `mailto:${content.profile.email}`, class: "cat-link" }, content.profile.email),
    ])
  );
  if (content.profile.twitter) {
    wrapper.appendChild(
      el("div", { class: "cat-row" }, [
        el("span", { class: "cat-label" }, "X:"),
        el("a", { href: content.profile.twitter, target: "_blank", rel: "noopener noreferrer", class: "cat-link" }, content.profile.twitter),
      ])
    );
  }
  if (content.profile.instagram) {
    wrapper.appendChild(
      el("div", { class: "cat-row" }, [
        el("span", { class: "cat-label" }, "Instagram:"),
        el("a", { href: content.profile.instagram, target: "_blank", rel: "noopener noreferrer", class: "cat-link" }, content.profile.instagram),
      ])
    );
  }
  return wrapper;
}

const NEOFETCH_ART = [
  "      ┌────────────────────┐",
  "      │                    │",
  "      │   >_               │",
  "      │                    │",
  "      │      selm4n        │",
  "      │                    │",
  "      └────────────────────┘",
];

function buildNeofetchNode() {
  const wrapper = el("div", { class: "neofetch" });
  const art = el("pre", { class: "nf-art" }, NEOFETCH_ART.join("\n"));

  const info = el("div", { class: "nf-info" });
  info.appendChild(el("div", { class: "nf-header" }, `${content.profile.handle}@selm4n.dev`));
  info.appendChild(el("div", { class: "nf-rule" }, "─".repeat(26)));

  const rows = [
    ["OS", "Human (probably)"],
    ["Host", "selm4n.dev"],
    ["Kernel", "caffeine 6.9.0-generic"],
    ["Uptime", computeUptime(content.profile.birthDate)],
    ["Days alive", computeDaysAlive(content.profile.birthDate)],
    ["Shell", "zsh"],
    ["Editor", "neovim (btw)"],
    ["Languages", "JavaScript, TypeScript & friends"],
    ["CPU", "Overclocked curiosity"],
    ["Memory", "mostly allocated to side projects"],
    ["Terminal", "selm4n-term (this one)"],
  ];
  rows.forEach(([label, value]) => {
    const row = el("div", { class: "nf-row" });
    row.appendChild(el("span", { class: "nf-label" }, `${label}:`.padEnd(11)));
    row.appendChild(el("span", { class: "nf-value" }, value));
    info.appendChild(row);
  });

  const swatches = el("div", { class: "nf-swatches" });
  for (let i = 1; i <= 6; i++) {
    swatches.appendChild(el("span", { class: `nf-swatch sw-${i}` }));
  }
  info.appendChild(swatches);

  wrapper.appendChild(art);
  wrapper.appendChild(info);
  return wrapper;
}

// ─────────────────────────────────────────────────────────────────
// The registry
// ─────────────────────────────────────────────────────────────────

const CommandRegistry = {
  help: {
    description: "show this list of commands",
    run: () => {
      const order = ["help", "whoami", "about", "neofetch", "contact", "ls", "projects", "notes", "cat", "banner", "snake", "clear"];
      const groupOf = {
        help: "GENERAL", whoami: "GENERAL", about: "GENERAL", neofetch: "GENERAL", contact: "GENERAL",
        ls: "FILESYSTEM", projects: "FILESYSTEM", notes: "FILESYSTEM", cat: "FILESYSTEM", banner: "FILESYSTEM",
        snake: "FUN",
        clear: "SESSION",
      };
      const displayNames = order.map((name) => CommandRegistry[name].usage || name);
      const width = Math.max(...displayNames.map((s) => s.length)) + 3;

      const lines = ["Available commands:", ""];
      let currentGroup = null;
      order.forEach((name) => {
        const group = groupOf[name];
        if (group !== currentGroup) {
          if (currentGroup !== null) lines.push("");
          lines.push(`  ${group}`);
          currentGroup = group;
        }
        const entry = CommandRegistry[name];
        const display = entry.usage || name;
        lines.push(`    ${display.padEnd(width)}${entry.description}`);
      });
      lines.push("");
      lines.push("Use ↑ / ↓ to browse command history, Tab to autocomplete.");
      return lines.join("\n");
    },
  },

  whoami: {
    description: "who am I?",
    run: () => `${content.profile.handle} — ${content.profile.tagline}`,
  },

  about: {
    description: "read about.txt",
    run: () => getAboutText(),
  },

  neofetch: {
    description: "system info, but make it personal",
    run: () => buildNeofetchNode(),
  },

  contact: {
    description: "how to reach me",
    run: () => buildContactNode(),
  },

  ls: {
    usage: "ls [path]",
    description: "list directory contents",
    run: (args) => {
      const target = (args[0] || "").toLowerCase();
      if (target === "") return buildLsRootNode();
      if (target === "~/projects" || target === "projects" || target === "projects/") {
        return CommandRegistry.projects.run([]);
      }
      if (target === "~/notes" || target === "notes" || target === "notes/") {
        return CommandRegistry.notes.run([]);
      }
      return `ls: cannot access '${args[0]}': No such file or directory`;
    },
  },

  projects: {
    description: "list projects (alias: ls ~/projects)",
    run: () => {
      const sorted = sortedByDateDesc(content.projects);
      const lines = sorted.map((p) => `drwxr-xr-x  selm4n  ${p.date}  ${p.slug}/`);
      lines.push("");
      lines.push("Run `cat <name>` to open a project.");
      return lines.join("\n");
    },
  },

  notes: {
    description: "list notes (alias: ls ~/notes)",
    run: async () => {
      let notesIndex;
      try {
        notesIndex = await loadNotesIndex();
      } catch (err) {
        return `notes: could not load notes/index.json — ${err.message}`;
      }
      const sorted = sortedByDateDesc(notesIndex);
      const lines = sorted.map((n) => `-rw-r--r--  selm4n  ${n.date}  ${n.file}`);
      lines.push("");
      lines.push("Run `cat <name>` to read a note.");
      return lines.join("\n");
    },
  },

  cat: {
    usage: "cat <name>",
    description: "view a project, read a note, or about.txt",
    run: async (args) => {
      if (args.length === 0) {
        return "usage: cat <name>\nTry `projects`, `notes`, or `cat about` to get started.";
      }
      const slug = args[0].toLowerCase().replace(/\/$/, "").replace(/\.md$/, "");
      if (slug === "about" || slug === "about.txt") return getAboutText();

      const project = content.projects.find((p) => p.slug.toLowerCase() === slug);
      if (project) return buildProjectDetailNode(project);

      let notesIndex;
      try {
        notesIndex = await loadNotesIndex();
      } catch (err) {
        return `cat: could not load notes/index.json — ${err.message}`;
      }
      const entry = notesIndex.find((n) => n.slug.toLowerCase() === slug);
      if (!entry) return `cat: ${args[0]}: No such file or directory`;

      try {
        return await openNote(entry);
      } catch (err) {
        return `cat: failed to load note "${entry.slug}" — ${err.message}`;
      }
    },
  },

  banner: {
    description: "reprint the boot banner",
    run: () => buildBannerNode(),
  },

  snake: {
    description: "play a game",
    run: (args, ctx) => {
      SnakeGame.start(ctx);
      return null;
    },
  },

  clear: {
    description: "clear the screen (or Ctrl+L)",
    run: (args, ctx) => {
      ctx.clearOutput();
      return null;
    },
  },
};
