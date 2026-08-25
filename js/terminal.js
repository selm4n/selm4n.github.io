/**
 * terminal.js — the engine.
 *
 * Owns: DOM refs, output rendering, input handling (typing, history, tab
 * completion, Ctrl+L / Ctrl+C), the boot sequence, and small shared
 * utilities (el, levenshtein, computeUptime, the ASCII banner font).
 *
 * Command *behavior* lives in commands.js (CommandRegistry). Command
 * *content* lives in content.js. This file never hardcodes copy.
 */

// ─────────────────────────────────────────────────────────────────
// Shared utilities (also used by commands.js at call time)
// ─────────────────────────────────────────────────────────────────

const PROMPT_TEXT = "selm4n@dev:~$ ";

/** Tiny DOM-builder helper. Never uses innerHTML, so output is XSS-safe
 * by construction — text always goes through textContent/createTextNode. */
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    if (child == null) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function computeUptime(startedDateStr) {
  const start = new Date(startedDateStr);
  const now = new Date();
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return `${years} year${years === 1 ? "" : "s"}, ${months} month${months === 1 ? "" : "s"}`;
}

/** Whole days since `dateStr`, formatted with English thousands separators
 * (e.g. "12,431"). Computed live from Date.now(), so it ticks over daily
 * with zero edits. Used by `whoami` and `neofetch`. */
function computeDaysAlive(dateStr) {
  const days = Math.floor((Date.now() - Date.parse(dateStr)) / 86400000);
  return days.toLocaleString("en-US");
}

// 5-row x 5-col block letters, hand-built so the boot banner never depends
// on a copy-pasted figlet font that might misalign.
const ASCII_FONT = {
  S: ["█████", "█    ", "█████", "    █", "█████"],
  E: ["█████", "█    ", "████ ", "█    ", "█████"],
  L: ["█    ", "█    ", "█    ", "█    ", "█████"],
  M: ["█   █", "██ ██", "█ █ █", "█   █", "█   █"],
  4: ["█  █ ", "█  █ ", "█████", "   █ ", "   █ "],
  N: ["█   █", "██  █", "█ █ █", "█  ██", "█   █"],
};

function renderBannerLines(text) {
  const letters = text
    .toUpperCase()
    .split("")
    .map((ch) => ASCII_FONT[ch] || ["     ", "     ", "     ", "     ", "     "]);
  const rows = [];
  for (let row = 0; row < 5; row++) {
    rows.push(letters.map((letter) => letter[row]).join(" "));
  }
  return rows;
}

function buildBannerNode() {
  const wrapper = el("div", { class: "banner-block" });
  wrapper.appendChild(el("pre", { class: "banner-art" }, renderBannerLines("SELM4N").join("\n")));
  wrapper.appendChild(el("div", { class: "banner-tagline" }, content.profile.tagline || "welcome."));
  return wrapper;
}

// ─────────────────────────────────────────────────────────────────
// DOM references
// ─────────────────────────────────────────────────────────────────

const outputEl = document.getElementById("output");
const inputEl = document.getElementById("hidden-input");
const promptLabelEl = document.getElementById("prompt-label");
const mirrorBeforeEl = document.getElementById("mirror-before");
const mirrorCursorEl = document.getElementById("mirror-cursor");
const mirrorAfterEl = document.getElementById("mirror-after");
const chipBarEl = document.getElementById("chip-bar");

// ─────────────────────────────────────────────────────────────────
// State
// ─────────────────────────────────────────────────────────────────

let history = [];
let historyIndex = 0;
let booting = true;
let skipRequested = false;
let skipResolvers = [];

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ─────────────────────────────────────────────────────────────────
// Output rendering
// ─────────────────────────────────────────────────────────────────

function scrollToBottom() {
  requestAnimationFrame(() => {
    outputEl.scrollTop = outputEl.scrollHeight;
  });
}

function appendOutput(node) {
  outputEl.appendChild(node);
  scrollToBottom();
  return node;
}

/** Prints a command's return value. Strings are rendered as escaped plain
 * text (via textContent) with newlines preserved by CSS; Nodes are appended
 * as-is (used for output that needs real <a> links, e.g. `cat`/`contact`). */
function printBlock(content, extraClass) {
  const wrapper = el("div", { class: extraClass ? `block ${extraClass}` : "block" });
  if (typeof content === "string") {
    wrapper.textContent = content;
  } else if (content instanceof Node) {
    wrapper.appendChild(content);
  }
  return appendOutput(wrapper);
}

function echoCommand(text) {
  const line = el("div", { class: "line echo" });
  line.appendChild(el("span", { class: "prompt" }, PROMPT_TEXT));
  line.appendChild(el("span", { class: "echo-text" }, text));
  return appendOutput(line);
}

function clearScreen() {
  while (outputEl.firstChild) outputEl.removeChild(outputEl.firstChild);
}

// ─────────────────────────────────────────────────────────────────
// Command dispatch
// ─────────────────────────────────────────────────────────────────

function dispatch(rawLine) {
  const trimmed = rawLine.trim();
  if (trimmed.length > 0) history.push(trimmed);
  historyIndex = history.length;

  echoCommand(trimmed);
  if (trimmed.length === 0) return;

  const tokens = trimmed.split(/\s+/);
  const cmdName = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const command = CommandRegistry[cmdName];

  if (!command) {
    handleUnknownCommand(cmdName);
    return;
  }

  const ctx = { clearOutput: clearScreen, prefersReducedMotion };
  let result;
  try {
    result = command.run(args, ctx);
  } catch (err) {
    printBlock(`error: ${err.message}`, "error");
    return;
  }
  if (result == null) return;

  // Some commands (notes, cat) are async — they return a Promise rather
  // than a string/Node. Strings and DOM Nodes never have a `.then`, so this
  // check safely distinguishes a thenable from a normal synchronous result.
  if (typeof result.then === "function") {
    result.then(
      (resolved) => {
        if (resolved != null) printBlock(resolved);
      },
      (err) => {
        printBlock(`error: ${err.message}`, "error");
      }
    );
    return;
  }

  printBlock(result);
}

function handleUnknownCommand(cmdName) {
  const names = Object.keys(CommandRegistry);
  let best = null;
  let bestDist = Infinity;
  for (const name of names) {
    const dist = levenshtein(cmdName, name);
    if (dist < bestDist) {
      bestDist = dist;
      best = name;
    }
  }
  const lines = [`command not found: ${cmdName}`];
  if (best && bestDist <= 2) {
    lines.push(`Did you mean \`${best}\`?`);
  } else {
    lines.push("Type `help` to see available commands.");
  }
  printBlock(lines.join("\n"), "error");
}

// ─────────────────────────────────────────────────────────────────
// Live input line: hidden real <input> + a rendered "mirror" so the
// cursor can be a true blinking block instead of the native caret.
// ─────────────────────────────────────────────────────────────────

function updateMirror() {
  const value = inputEl.value;
  const pos = inputEl.selectionStart ?? value.length;
  mirrorBeforeEl.textContent = value.slice(0, pos);
  mirrorCursorEl.textContent = value[pos] ?? " ";
  mirrorAfterEl.textContent = value.slice(pos + 1);
}

function setInputValue(value, caretAtEnd = true) {
  inputEl.value = value;
  if (caretAtEnd) {
    const end = value.length;
    inputEl.setSelectionRange(end, end);
  }
  updateMirror();
}

function onKeyDown(e) {
  if (e.ctrlKey && (e.key === "l" || e.key === "L")) {
    e.preventDefault();
    clearScreen();
    return;
  }

  if (e.ctrlKey && (e.key === "c" || e.key === "C")) {
    e.preventDefault();
    const line = el("div", { class: "line echo" });
    line.appendChild(el("span", { class: "prompt" }, PROMPT_TEXT));
    line.appendChild(el("span", { class: "echo-text" }, inputEl.value));
    line.appendChild(el("span", { class: "ctrl-c" }, "^C"));
    appendOutput(line);
    setInputValue("");
    return;
  }

  switch (e.key) {
    case "Enter": {
      e.preventDefault();
      const line = inputEl.value;
      setInputValue("");
      dispatch(line);
      break;
    }
    case "ArrowUp": {
      e.preventDefault();
      if (history.length === 0) return;
      historyIndex = Math.max(0, historyIndex - 1);
      setInputValue(history[historyIndex] ?? "");
      break;
    }
    case "ArrowDown": {
      e.preventDefault();
      historyIndex = Math.min(history.length, historyIndex + 1);
      setInputValue(history[historyIndex] ?? "");
      break;
    }
    case "Tab": {
      e.preventDefault();
      handleTabCompletion();
      break;
    }
    default:
      break;
  }
}

// ─────────────────────────────────────────────────────────────────
// Tab completion
// ─────────────────────────────────────────────────────────────────

function longestCommonPrefix(strings) {
  if (strings.length === 0) return "";
  let prefix = strings[0];
  for (let i = 1; i < strings.length; i++) {
    while (!strings[i].toLowerCase().startsWith(prefix.toLowerCase())) {
      prefix = prefix.slice(0, -1);
      if (prefix === "") return "";
    }
  }
  return prefix;
}

function handleTabCompletion() {
  const value = inputEl.value;
  const parts = value.split(/\s+/).filter(Boolean);
  const endsWithSpace = /\s$/.test(value);
  if (parts.length === 0) return;

  let mode;
  let prefix;
  let candidates;

  if (parts.length === 1 && !endsWithSpace) {
    mode = "command";
    prefix = parts[0].toLowerCase();
    candidates = Object.keys(CommandRegistry);
  } else {
    const cmd = parts[0].toLowerCase();
    mode = "arg";
    prefix = (endsWithSpace ? "" : parts[parts.length - 1]).toLowerCase();
    if (cmd === "cat") {
      candidates = [...content.projects.map((p) => p.slug), ...getNoteSlugsForCompletion(), "about"];
    } else if (cmd === "ls") {
      candidates = ["~/projects", "~/notes"];
    } else {
      return;
    }
  }

  const matches = candidates.filter((c) => c.toLowerCase().startsWith(prefix));
  if (matches.length === 0) return;

  if (matches.length === 1) {
    applyCompletion(mode, parts, matches[0], true);
    return;
  }

  const commonPrefix = longestCommonPrefix(matches);
  if (commonPrefix.length > prefix.length) {
    applyCompletion(mode, parts, commonPrefix, false);
    return;
  }

  // Multiple equally-valid matches: list them, shell-style, and leave the
  // current input line untouched.
  echoCommand(value);
  printBlock(matches.join("   "));
}

function applyCompletion(mode, parts, completedToken, addTrailingSpace) {
  const value = mode === "command" ? completedToken : `${parts[0]} ${completedToken}`;
  setInputValue(value + (addTrailingSpace ? " " : ""));
}

// ─────────────────────────────────────────────────────────────────
// Boot sequence (skippable, cancellable, reduced-motion aware)
// ─────────────────────────────────────────────────────────────────

function delay(ms) {
  if (prefersReducedMotion || skipRequested) return Promise.resolve();
  return new Promise((resolve) => {
    const id = setTimeout(resolve, ms);
    skipResolvers.push(() => {
      clearTimeout(id);
      resolve();
    });
  });
}

async function typeText(targetEl, text, speedMs) {
  if (prefersReducedMotion) {
    targetEl.textContent = text;
    return;
  }
  targetEl.setAttribute("aria-hidden", "true");
  for (let i = 0; i < text.length; i++) {
    if (skipRequested) break;
    targetEl.textContent += text[i];
    scrollToBottom();
    await delay(speedMs);
  }
  targetEl.textContent = text;
  targetEl.removeAttribute("aria-hidden");
}

function requestSkip() {
  if (skipRequested || !booting) return;
  skipRequested = true;
  skipResolvers.forEach((resolve) => resolve());
  skipResolvers = [];
}

async function playBoot() {
  const bootLines = ["booting selm4n.dev kernel...", "mounting /dev/personality...", "starting shell..."];

  for (const line of bootLines) {
    const lineEl = el("div", { class: "line boot-line" });
    appendOutput(lineEl);
    await typeText(lineEl, line, 14);
    await delay(110);
  }

  await delay(150);

  const bannerNode = buildBannerNode();
  bannerNode.classList.add("fade-in");
  appendOutput(bannerNode);
  await delay(prefersReducedMotion ? 0 : 350);

  await delay(150);

  const simLine = el("div", { class: "line echo" });
  simLine.appendChild(el("span", { class: "prompt" }, PROMPT_TEXT));
  const simTyped = el("span", { class: "echo-text" });
  simLine.appendChild(simTyped);
  appendOutput(simLine);
  await typeText(simTyped, "whoami", 30);
  await delay(150);

  printBlock(CommandRegistry.whoami.run([], { clearOutput: clearScreen, prefersReducedMotion }));
  await delay(150);

  printBlock("Type `help` to get started. New here? Try `neofetch`.", "hint");

  finishBoot();
}

function finishBoot() {
  booting = false;
  document.removeEventListener("keydown", requestSkip, true);
  document.removeEventListener("click", requestSkip, true);
  document.removeEventListener("touchstart", requestSkip, true);
  inputEl.disabled = false;
  inputEl.focus();
  updateMirror();
  scrollToBottom();
}

// ─────────────────────────────────────────────────────────────────
// Focus management, mobile chip bar, wiring
// ─────────────────────────────────────────────────────────────────

function onGlobalClick(e) {
  if (booting) return;
  if (e.target.closest("#chip-bar")) return;
  const selection = window.getSelection();
  if (selection && selection.toString().length > 0) return;
  inputEl.focus();
}

function initChipBar() {
  if (!chipBarEl) return;
  chipBarEl.querySelectorAll("button[data-cmd]").forEach((button) => {
    button.addEventListener("click", () => {
      if (booting) return;
      dispatch(button.getAttribute("data-cmd"));
      setInputValue("");
      inputEl.focus();
    });
  });
}

function init() {
  inputEl.disabled = true;
  promptLabelEl.textContent = PROMPT_TEXT;
  updateMirror();

  inputEl.addEventListener("keydown", onKeyDown);
  inputEl.addEventListener("input", updateMirror);
  inputEl.addEventListener("keyup", updateMirror);
  inputEl.addEventListener("click", updateMirror);

  document.addEventListener("click", onGlobalClick);
  document.addEventListener("keydown", requestSkip, true);
  document.addEventListener("click", requestSkip, true);
  document.addEventListener("touchstart", requestSkip, true);

  initChipBar();
  playBoot();
}

document.addEventListener("DOMContentLoaded", init);
