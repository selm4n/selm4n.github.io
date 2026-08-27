/**
 * snake.js — the `snake` command's game engine.
 *
 * A self-contained module exposing one global, `SnakeGame`, with two methods:
 *   SnakeGame.start(ctx)   — launch the game (called from commands.js)
 *   SnakeGame.isActive()   — whether a game is currently running
 *
 * While the game is running it takes over keyboard input completely: the
 * hidden command <input> is disabled (so terminal.js's own keydown handling
 * goes silent — disabled inputs can't receive focus or key events) and this
 * module attaches its own document-level keydown listener instead. On quit
 * it tears that listener down and hands control back cleanly.
 *
 * Relies on globals defined in terminal.js (el, appendOutput, printBlock,
 * inputEl, chipBarEl) — available at call time since every script on the
 * page shares one global scope (plain <script> tags, no modules).
 */

const SNAKE_WIDTH = 20;
const SNAKE_HEIGHT = 15;
const SNAKE_START_TICK_MS = 120;
const SNAKE_MIN_TICK_MS = 70;

let snakeActive = false;
let snakeGameOver = false;
let snakeBody = [];
let snakeDirection = { dx: 1, dy: 0 };
let snakePendingDirection = { dx: 1, dy: 0 };
let snakeFood = { x: 0, y: 0 };
let snakeScore = 0;
let snakeTickMs = SNAKE_START_TICK_MS;
let snakeLoopTimer = null;
let snakeCtx = null;

let snakeScreenEl = null;
let snakeFieldEl = null;
let snakeMessageEl = null;
let snakeHintEl = null;
let snakeDpadEl = null;

// ─────────────────────────────────────────────────────────────────
// Mobile D-pad wiring (queried once the DOM exists; buttons stay
// wired for the whole page lifetime, gated by snakeActive checks)
// ─────────────────────────────────────────────────────────────────

function initSnakeDpad() {
  snakeDpadEl = document.getElementById("snake-dpad");
  if (!snakeDpadEl) return;

  snakeDpadEl.querySelectorAll("button[data-dir]").forEach((button) => {
    button.addEventListener("click", () => setSnakeDirection(button.getAttribute("data-dir")));
  });

  snakeDpadEl.querySelectorAll("button[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.getAttribute("data-action");
      if (action === "quit") {
        quitSnakeGame();
      } else if (action === "restart" && snakeActive && snakeGameOver) {
        resetSnakeState();
        renderSnake();
        scheduleSnakeTick();
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", initSnakeDpad);

function showSnakeDpad() {
  if (snakeDpadEl) snakeDpadEl.classList.add("active");
}

function hideSnakeDpad() {
  if (snakeDpadEl) snakeDpadEl.classList.remove("active");
}

// ─────────────────────────────────────────────────────────────────
// Game state
// ─────────────────────────────────────────────────────────────────

function randomSnakeFoodCell() {
  let cell;
  do {
    cell = { x: Math.floor(Math.random() * SNAKE_WIDTH), y: Math.floor(Math.random() * SNAKE_HEIGHT) };
  } while (snakeBody.some((seg) => seg.x === cell.x && seg.y === cell.y));
  return cell;
}

function resetSnakeState() {
  snakeBody = [
    { x: 10, y: 7 },
    { x: 9, y: 7 },
    { x: 8, y: 7 },
  ];
  snakeDirection = { dx: 1, dy: 0 };
  snakePendingDirection = { dx: 1, dy: 0 };
  snakeScore = 0;
  snakeTickMs = SNAKE_START_TICK_MS;
  snakeGameOver = false;
  snakeFood = randomSnakeFoodCell();
}

function setSnakeDirection(name) {
  if (!snakeActive || snakeGameOver) return;
  const map = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 },
  };
  const next = map[name];
  if (!next) return;
  // Ignore a direct 180° reversal — can't turn back into your own neck.
  if (next.dx === -snakeDirection.dx && next.dy === -snakeDirection.dy) return;
  snakePendingDirection = next;
}

function stepSnake() {
  snakeDirection = snakePendingDirection;
  const head = snakeBody[0];
  const newHead = { x: head.x + snakeDirection.dx, y: head.y + snakeDirection.dy };

  if (newHead.x < 0 || newHead.x >= SNAKE_WIDTH || newHead.y < 0 || newHead.y >= SNAKE_HEIGHT) {
    snakeGameOver = true;
    return;
  }

  const willGrow = newHead.x === snakeFood.x && newHead.y === snakeFood.y;
  // If not growing, the tail cell is about to vacate, so moving into it is legal.
  const bodyToCheck = willGrow ? snakeBody : snakeBody.slice(0, -1);
  if (bodyToCheck.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
    snakeGameOver = true;
    return;
  }

  snakeBody.unshift(newHead);
  if (willGrow) {
    snakeScore += 1;
    snakeTickMs = Math.max(SNAKE_MIN_TICK_MS, SNAKE_START_TICK_MS - Math.floor(snakeScore / 5) * 8);
    snakeFood = randomSnakeFoodCell();
  } else {
    snakeBody.pop();
  }
}

function scheduleSnakeTick() {
  clearTimeout(snakeLoopTimer);
  snakeLoopTimer = setTimeout(snakeLoopStep, snakeTickMs);
}

function snakeLoopStep() {
  if (!snakeActive || snakeGameOver) return;
  stepSnake();
  renderSnake();
  if (snakeActive && !snakeGameOver) scheduleSnakeTick();
}

// ─────────────────────────────────────────────────────────────────
// Rendering — a persistent <pre>, rebuilt in place every tick, with
// per-cell <span>s so the snake/food/border can each carry their own
// theme color (plain text alone can't do that).
// ─────────────────────────────────────────────────────────────────

function buildSnakeScreen() {
  snakeScreenEl = el("div", { class: "snake-screen" });

  const status = el("div", { class: "snake-status" });
  snakeMessageEl = el("div", { class: "snake-message" }, "Score: 0");
  snakeHintEl = el("div", { class: "snake-hint" }, "Arrow keys to move · ESC or Q to quit.");
  const recordEl = el(
    "div",
    { class: "snake-record" },
    "Selman's record: 33 — beat it and I'll buy you a coffee if you're ever in Toronto. Run `contact` to reach me :)"
  );
  status.appendChild(snakeMessageEl);
  status.appendChild(snakeHintEl);
  status.appendChild(recordEl);

  snakeFieldEl = el("pre", { class: "snake-field" });

  snakeScreenEl.appendChild(status);
  snakeScreenEl.appendChild(snakeFieldEl);
  appendOutput(snakeScreenEl);
}

function renderSnakeField() {
  while (snakeFieldEl.firstChild) snakeFieldEl.removeChild(snakeFieldEl.firstChild);

  const head = snakeBody[0];
  const bodySet = new Set(snakeBody.slice(1).map((seg) => `${seg.x},${seg.y}`));

  snakeFieldEl.appendChild(el("span", { class: "sk-border" }, "┌" + "─".repeat(SNAKE_WIDTH) + "┐"));
  snakeFieldEl.appendChild(document.createTextNode("\n"));

  for (let y = 0; y < SNAKE_HEIGHT; y++) {
    snakeFieldEl.appendChild(el("span", { class: "sk-border" }, "│"));
    for (let x = 0; x < SNAKE_WIDTH; x++) {
      if (head.x === x && head.y === y) {
        snakeFieldEl.appendChild(el("span", { class: "sk-head" }, "█"));
      } else if (bodySet.has(`${x},${y}`)) {
        snakeFieldEl.appendChild(el("span", { class: "sk-body" }, "█"));
      } else if (snakeFood.x === x && snakeFood.y === y) {
        snakeFieldEl.appendChild(el("span", { class: "sk-food" }, "●"));
      } else {
        snakeFieldEl.appendChild(document.createTextNode(" "));
      }
    }
    snakeFieldEl.appendChild(el("span", { class: "sk-border" }, "│"));
    snakeFieldEl.appendChild(document.createTextNode("\n"));
  }

  snakeFieldEl.appendChild(el("span", { class: "sk-border" }, "└" + "─".repeat(SNAKE_WIDTH) + "┘"));
}

function renderSnake() {
  renderSnakeField();
  if (snakeGameOver) {
    snakeMessageEl.textContent = `GAME OVER — score: ${snakeScore}`;
    snakeMessageEl.classList.add("snake-gameover");
    snakeHintEl.textContent = "Press ENTER to play again, ESC to quit.";
  } else {
    snakeMessageEl.textContent = `Score: ${snakeScore}`;
    snakeMessageEl.classList.remove("snake-gameover");
    snakeHintEl.textContent = "Arrow keys to move · ESC or Q to quit.";
  }
}

// ─────────────────────────────────────────────────────────────────
// Keyboard — a document-level listener (capture phase) so it works
// regardless of focus, since the command <input> is disabled while
// the game is active. Blocks arrow-key/space page scrolling too.
// ─────────────────────────────────────────────────────────────────

function onSnakeKeyDown(e) {
  const key = e.key;
  if (key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight" || key === " " || key === "Spacebar") {
    e.preventDefault();
  }

  if (snakeGameOver) {
    if (key === "Enter") {
      resetSnakeState();
      renderSnake();
      scheduleSnakeTick();
    } else if (key === "Escape" || key.toLowerCase() === "q") {
      quitSnakeGame();
    }
    return;
  }

  switch (key) {
    case "ArrowUp":
      setSnakeDirection("up");
      break;
    case "ArrowDown":
      setSnakeDirection("down");
      break;
    case "ArrowLeft":
      setSnakeDirection("left");
      break;
    case "ArrowRight":
      setSnakeDirection("right");
      break;
    case "Escape":
      quitSnakeGame();
      break;
    default:
      if (key.toLowerCase() === "q") quitSnakeGame();
      break;
  }
}

// ─────────────────────────────────────────────────────────────────
// Lifecycle
// ─────────────────────────────────────────────────────────────────

function startSnakeGame(ctx) {
  if (snakeActive) return;
  snakeActive = true;
  snakeCtx = ctx;

  inputEl.disabled = true;
  if (chipBarEl) chipBarEl.classList.add("snake-hidden");

  ctx.clearOutput();
  resetSnakeState();
  buildSnakeScreen();
  renderSnake();

  document.addEventListener("keydown", onSnakeKeyDown, true);
  showSnakeDpad();
  scheduleSnakeTick();
}

function quitSnakeGame() {
  if (!snakeActive) return;
  const finalScore = snakeScore;

  snakeActive = false;
  snakeGameOver = false;
  clearTimeout(snakeLoopTimer);
  document.removeEventListener("keydown", onSnakeKeyDown, true);
  hideSnakeDpad();
  if (chipBarEl) chipBarEl.classList.remove("snake-hidden");

  inputEl.disabled = false;
  snakeCtx.clearOutput();
  printBlock(`snake — final score: ${finalScore}`);
  inputEl.focus();
}

const SnakeGame = {
  start: startSnakeGame,
  isActive: () => snakeActive,
};
