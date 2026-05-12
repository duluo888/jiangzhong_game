const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.querySelector("#score");
const comboEl = document.querySelector("#combo");
const speedEl = document.querySelector("#speed");
const startButton = document.querySelector("#startButton");
const resultPanel = document.querySelector("#resultPanel");
const resultTitle = document.querySelector("#resultTitle");
const resultText = document.querySelector("#resultText");
const restartButton = document.querySelector("#restartButton");

const LANES = 12;
const GUIDE_COLOR = "rgba(174, 232, 255, 0.18)";
const HIT_LINE_RATIO = 0.82;
const TAIL_HIT_HEIGHT = 54;
const BASE_SPEED = 230;

const state = {
  width: 0,
  height: 0,
  dpr: 1,
  status: "ready",
  block: null,
  lastBlockTop: 0,
  lastTime: 0,
  score: 0,
  combo: 0,
  speedScale: 1,
  pointerDown: false,
  pointerX: 0,
  pointerY: 0,
  missFlash: 0,
};

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  state.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  state.width = rect.width;
  state.height = rect.height;
  canvas.width = Math.floor(rect.width * state.dpr);
  canvas.height = Math.floor(rect.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function makeBlock() {
  const lane = Math.floor(Math.random() * LANES);
  const maxLength = Math.max(120, state.height * 0.62);
  const minLength = Math.min(120, state.height * 0.22);
  const length = Math.floor(randomBetween(minLength, maxLength));
  const laneWidth = state.width / LANES;

  const previousTop = state.lastBlockTop;
  const bottom = Math.max(28, previousTop);

  return {
    lane,
    x: lane * laneWidth + laneWidth * 0.13,
    width: laneWidth * 0.74,
    bottom,
    length,
    totalLength: length,
    erase: 0,
    hitStreak: 0,
    missed: false,
  };
}

function startGame() {
  state.status = "playing";
  state.block = null;
  state.lastBlockTop = 0;
  state.lastTime = performance.now();
  state.score = 0;
  state.combo = 0;
  state.speedScale = 1;
  state.missFlash = 0;
  resultPanel.hidden = true;
  startButton.hidden = true;
  updateHud();
  requestAnimationFrame(tick);
}

function gameOver() {
  state.status = "ended";
  resultTitle.textContent = "Game Over";
  resultText.textContent = `Score ${state.score} / Combo ${state.combo}`;
  resultPanel.hidden = false;
}

function updateHud() {
  scoreEl.textContent = String(state.score);
  comboEl.textContent = String(state.combo);
  speedEl.textContent = `${state.speedScale.toFixed(1)}x`;
}

function getBlockRect(block) {
  const visibleLength = Math.max(0, block.length - block.erase);
  return {
    x: block.x,
    y: block.bottom - visibleLength,
    width: block.width,
    height: visibleLength,
    bottom: block.bottom,
  };
}

function isPointerOnTail(block) {
  const rect = getBlockRect(block);
  const lanePadding = Math.max(4, rect.width * 0.18);
  const tailTop = rect.bottom - Math.min(TAIL_HIT_HEIGHT, rect.height);

  return (
    state.pointerX >= rect.x - lanePadding &&
    state.pointerX <= rect.x + rect.width + lanePadding &&
    state.pointerY >= tailTop &&
    state.pointerY <= rect.bottom + 16
  );
}

function finishBlock() {
  const rect = getBlockRect(state.block);
  state.lastBlockTop = Math.max(0, rect.y);
  state.score += 80 + Math.floor(state.block.totalLength * 0.35);
  state.combo += 1;
  state.speedScale = Math.min(2.4, 1 + state.combo * 0.035);
  state.block = makeBlock();
  updateHud();
}

function updateBlock(dt) {
  if (!state.block) {
    state.block = makeBlock();
  }

  const block = state.block;
  block.bottom += BASE_SPEED * state.speedScale * dt;

  if (state.pointerDown && isPointerOnTail(block)) {
    const eraseRate = 470 + state.combo * 6;
    block.erase += eraseRate * dt;
    block.hitStreak += dt;
    state.score += Math.ceil(26 * dt);

    if (block.hitStreak > 0.08) {
      state.combo += 1;
      block.hitStreak = 0;
      state.speedScale = Math.min(2.4, 1 + state.combo * 0.035);
      updateHud();
    }
  } else if (state.pointerDown) {
    state.missFlash = 0.14;
    state.combo = Math.max(0, state.combo - 1);
    updateHud();
  }

  if (block.erase >= block.length - 2) {
    finishBlock();
    return;
  }

  const rect = getBlockRect(block);
  if (rect.y > state.height + 8) {
    gameOver();
  }
}

function drawLanes() {
  const laneWidth = state.width / LANES;

  ctx.fillStyle = "#071216";
  ctx.fillRect(0, 0, state.width, state.height);

  for (let i = 0; i <= LANES; i += 1) {
    const x = i * laneWidth;
    ctx.beginPath();
    ctx.setLineDash([7, 11]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = GUIDE_COLOR;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, state.height);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const hitY = state.height * HIT_LINE_RATIO;
  const gradient = ctx.createLinearGradient(0, hitY - 42, 0, hitY + 42);
  gradient.addColorStop(0, "rgba(157, 239, 255, 0)");
  gradient.addColorStop(0.5, "rgba(157, 239, 255, 0.12)");
  gradient.addColorStop(1, "rgba(157, 239, 255, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, hitY - 42, state.width, 84);

  ctx.fillStyle = "rgba(157, 239, 255, 0.34)";
  ctx.fillRect(0, hitY, state.width, 2);

  if (state.missFlash > 0) {
    ctx.fillStyle = `rgba(255, 82, 95, ${state.missFlash * 1.8})`;
    ctx.fillRect(0, 0, state.width, state.height);
  }
}

function drawBlock() {
  if (!state.block) return;

  const rect = getBlockRect(state.block);
  const radius = Math.min(8, rect.width * 0.16, rect.height * 0.3);
  const tailHeight = Math.min(TAIL_HIT_HEIGHT, rect.height);
  const tailY = rect.bottom - tailHeight;

  ctx.save();
  ctx.shadowColor = "rgba(54, 226, 255, 0.34)";
  ctx.shadowBlur = 16;
  roundRect(rect.x, rect.y, rect.width, rect.height, radius);
  const blockGradient = ctx.createLinearGradient(0, rect.y, 0, rect.bottom);
  blockGradient.addColorStop(0, "#aaf9ff");
  blockGradient.addColorStop(0.5, "#38d6f0");
  blockGradient.addColorStop(1, "#fff089");
  ctx.fillStyle = blockGradient;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(rect.x + 3, tailY, rect.width - 6, tailHeight - 3, 5);
  ctx.fillStyle = "rgba(255, 250, 184, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.76)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const progress = Math.min(1, state.block.erase / state.block.length);
  ctx.fillStyle = "rgba(7, 18, 22, 0.58)";
  ctx.fillRect(rect.x + rect.width + 5, rect.y, 3, rect.height * progress);
}

function drawReady() {
  ctx.fillStyle = "rgba(239, 251, 255, 0.9)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 26px Inter, sans-serif";
  ctx.fillText("Tail Tap", state.width / 2, state.height * 0.42);
  ctx.font = "500 14px Inter, sans-serif";
  ctx.fillStyle = "rgba(239, 251, 255, 0.65)";
  ctx.fillText("点击并按住长方块尾部，把它削完", state.width / 2, state.height * 0.48);
}

function roundRect(x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function draw() {
  drawLanes();
  drawBlock();

  if (state.status === "ready") {
    drawReady();
  }
}

function tick(time) {
  const dt = Math.min(0.035, (time - state.lastTime) / 1000 || 0);
  state.lastTime = time;

  if (state.status === "playing") {
    updateBlock(dt);
    state.missFlash = Math.max(0, state.missFlash - dt);
  }

  draw();

  if (state.status === "playing") {
    requestAnimationFrame(tick);
  }
}

function updatePointer(event) {
  const rect = canvas.getBoundingClientRect();
  state.pointerX = event.clientX - rect.left;
  state.pointerY = event.clientY - rect.top;
}

canvas.addEventListener("pointerdown", (event) => {
  updatePointer(event);
  state.pointerDown = true;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", updatePointer);

canvas.addEventListener("pointerup", (event) => {
  updatePointer(event);
  state.pointerDown = false;
});

canvas.addEventListener("pointercancel", () => {
  state.pointerDown = false;
});

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);
window.addEventListener("resize", () => {
  resizeCanvas();
  draw();
});

resizeCanvas();
draw();
