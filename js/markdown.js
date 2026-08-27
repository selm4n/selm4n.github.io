/**
 * markdown.js — a small, dependency-free Markdown -> DOM renderer.
 *
 * Covers just enough Markdown for the `notes` content: headings (# .. ####),
 * paragraphs, unordered/ordered lists, fenced code blocks, inline code,
 * links, and bold/italic emphasis. Not a CommonMark implementation — notes
 * are hand-written by one person, not arbitrary user input, so this only
 * needs to cover what's actually used.
 *
 * Never touches innerHTML — every node is built via createElement/
 * textContent, so rendered notes stay XSS-safe by construction even though
 * the source is fetched over the network at runtime.
 *
 * No dependencies on other site files (doesn't use content.js or terminal.js
 * globals), so it can load anywhere in the script order.
 */

function mdEl(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (key === "class") node.className = value;
      else node.setAttribute(key, value);
    }
  }
  for (const child of [].concat(children || [])) {
    if (child == null) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

// Inline parsing: links, inline code, bold, italic — one left-to-right pass
// over a single line/paragraph of text.
function renderMarkdownInline(text, parent) {
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let lastIndex = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    if (match[1] !== undefined) {
      parent.appendChild(
        mdEl("a", { href: match[2], target: "_blank", rel: "noopener noreferrer", class: "cat-link" }, match[1])
      );
    } else if (match[3] !== undefined) {
      parent.appendChild(mdEl("code", { class: "md-code" }, match[3]));
    } else if (match[4] !== undefined) {
      parent.appendChild(mdEl("strong", null, match[4]));
    } else if (match[5] !== undefined) {
      parent.appendChild(mdEl("em", null, match[5]));
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

const MD_HEADING_RE = /^(#{1,4})\s+(.*)$/;
const MD_UL_RE = /^[-*]\s+/;
const MD_OL_RE = /^\d+\.\s+/;

/** Renders a Markdown string into a `.markdown-body` DOM node. */
function renderMarkdown(markdown) {
  const root = mdEl("div", { class: "markdown-body" });
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i++;
      continue;
    }

    // fenced code block
    if (line.startsWith("```")) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence (if present)
      const pre = mdEl("pre", { class: "md-pre" });
      pre.appendChild(mdEl("code", { class: "md-code-block" }, codeLines.join("\n")));
      root.appendChild(pre);
      continue;
    }

    // horizontal rule (---, ***, or ___ alone on a line)
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      root.appendChild(mdEl("hr", { class: "md-hr" }));
      i++;
      continue;
    }

    // heading (## -> h3, so a note's own body headings nest under its h2 title)
    const headingMatch = line.match(MD_HEADING_RE);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length + 1, 6);
      const headingEl = mdEl(`h${level}`, { class: "md-heading" });
      renderMarkdownInline(headingMatch[2], headingEl);
      root.appendChild(headingEl);
      i++;
      continue;
    }

    // list (unordered - / *, or ordered 1. 2. ...)
    const isOrdered = MD_OL_RE.test(line);
    const isUnordered = MD_UL_RE.test(line);
    if (isOrdered || isUnordered) {
      const marker = isOrdered ? MD_OL_RE : MD_UL_RE;
      const listEl = mdEl(isOrdered ? "ol" : "ul", { class: "md-list" });
      while (i < lines.length && marker.test(lines[i])) {
        const li = mdEl("li");
        renderMarkdownInline(lines[i].replace(marker, ""), li);
        listEl.appendChild(li);
        i++;
      }
      root.appendChild(listEl);
      continue;
    }

    // paragraph — consume lines until a blank line or the start of another block
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].startsWith("```") &&
      !MD_HEADING_RE.test(lines[i]) &&
      !MD_UL_RE.test(lines[i]) &&
      !MD_OL_RE.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    const p = mdEl("p", { class: "md-p" });
    renderMarkdownInline(paraLines.join(" "), p);
    root.appendChild(p);
  }

  return root;
}
