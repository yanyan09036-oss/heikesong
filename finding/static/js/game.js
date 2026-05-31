const gameShell = document.querySelector(".game-shell");
const homePage = document.querySelector("#homePage");
const levelView = document.querySelector("#levelView");
const levelCardsContainer = document.querySelector("#levelCards");
const toast = document.querySelector("#toast");
const musicButton = document.querySelector("#musicButton");
const levelMusicButton = document.querySelector("#levelMusicButton");
const settingsButton = document.querySelector("#settingsButton");
const settingsOverlay = document.querySelector("#settingsOverlay");
const closeSettingsButton = document.querySelector("#closeSettingsButton");
const settingsMusicButton = document.querySelector("#settingsMusicButton");
const settingsSfxButton = document.querySelector("#settingsSfxButton");
const resetProgressButton = document.querySelector("#resetProgressButton");
const resetConfirmBox = document.querySelector("#resetConfirmBox");
const confirmResetButton = document.querySelector("#confirmResetButton");
const cancelResetButton = document.querySelector("#cancelResetButton");
const musicSettingState = document.querySelector("#musicSettingState");
const sfxSettingState = document.querySelector("#sfxSettingState");
const searchStage = document.querySelector("#searchStage");
const transitionStage = document.querySelector("#transitionStage");
const puzzleStage = document.querySelector("#puzzleStage");
const introLayer = document.querySelector("#introLayer");
const startButton = document.querySelector("#startButton");
const sceneHotspots = document.querySelectorAll(".scene-hotspot");
const targets = document.querySelectorAll(".target");
const collectedItems = document.querySelector("#collectedItems");
const collectionBox = document.querySelector("#collectionBox");
const puzzleBoard = document.querySelector("#puzzleBoard");
const puzzleBg = document.querySelector(".puzzle-bg");
const collageArea = document.querySelector("#collageArea");
const assembledShip = document.querySelector("#assembledShip");
const puzzlePieces = document.querySelectorAll(".puzzle-piece");
const pieceControls = document.querySelector("#pieceControls");
const storyText = document.querySelector("#storyText");
const stageHint = document.querySelector("#stageHint");
const backButton = document.querySelector("#backButton");
const resetButton = document.querySelector("#resetButton");
const finishButton = document.querySelector("#finishButton");
const finalCards = document.querySelector("#finalCards");
const workshopCardPreview = document.querySelector("#workshopCardPreview");
const spaceCardPreview = document.querySelector("#spaceCardPreview");
const resultCards = document.querySelectorAll(".result-card");
const fullscreenResult = document.querySelector("#fullscreenResult");
const fullscreenBackButton = document.querySelector("#fullscreenBackButton");
const fullscreenTitle = document.querySelector("#fullscreenTitle");
const fullscreenScene = document.querySelector("#fullscreenScene");
const replayButton = document.querySelector("#replayButton");

const homeAssets = window.HOME_ASSETS || {};
const LEVELS = [
  {
    id: 1,
    title: "第一关",
    status: "open",
    preview: homeAssets.level1Preview || "",
    enabled: true,
  },
  {
    id: 2,
    title: "第二关",
    status: "open",
    preview: homeAssets.level2Preview || "",
    enabled: true,
  },
  {
    id: 3,
    title: "第三关：旧物星航器",
    status: "locked",
    preview: homeAssets.level3Preview || "",
    enabled: false,
  },
];

const COPY = {
  intro: "旧玩具工作室里，散落着一批被遗忘的旧物。把它们找回来，重新组装成一台准备飞向月球的旧物星航器吧。",
  findingHint: "找回星航器的旧物零件。",
  found: "找到一块旧物零件！",
  allFound: "零件集齐，送到工作台！",
  assembleHint: "拖动物品，自由组合你的旧物星航器。",
  assembled: "旧物星航器组装完成！",
  final: "旧物星航器准备出发！",
};

let currentStage = "finding";
let currentPage = "home";
let currentLevel = null;
window.currentStage = currentStage;
window.currentPage = currentPage;
window.currentLevel = currentLevel;
let activeDrag = null;
let isCompleting = false;
let completionTimers = [];

const targetById = new Map(
  Array.from(targets).map((target) => [target.dataset.id, target])
);
const foundIds = new Set();
const usedIds = new Set();
const placedById = new Map();
const pieceStates = new Map();
const totalItems = sceneHotspots.length;
let selectedPieceId = null;
let topZIndex = 1;

const DEFAULT_PROGRESS = {
  unlocked: { 1: true, 2: false, 3: false },
  completed: { 1: false, 2: false, 3: false },
  highestUnlockedLevel: 1,
};

function cloneDefaultProgress() {
  return {
    unlocked: { ...DEFAULT_PROGRESS.unlocked },
    completed: { ...DEFAULT_PROGRESS.completed },
    highestUnlockedLevel: DEFAULT_PROGRESS.highestUnlockedLevel,
  };
}

function normalizeProgress(saved) {
  const progress = cloneDefaultProgress();
  const source = saved && typeof saved === "object" ? saved : {};
  const completed = source.completed && typeof source.completed === "object" ? source.completed : {};
  const explicitHighest = Number(source.highestUnlockedLevel);

  [1, 2, 3].forEach((level) => {
    const key = String(level);
    const legacyKey = `level${level}Completed`;
    progress.completed[key] = Boolean(completed[key] || source[legacyKey]);
  });

  if (Number.isFinite(explicitHighest)) {
    progress.highestUnlockedLevel = Math.max(
      DEFAULT_PROGRESS.highestUnlockedLevel,
      clamp(Math.floor(explicitHighest), 1, 3)
    );
  }

  if (progress.completed["1"]) {
    progress.highestUnlockedLevel = Math.max(progress.highestUnlockedLevel, 2);
  }

  if (progress.completed["2"] || progress.completed["3"]) {
    progress.highestUnlockedLevel = Math.max(progress.highestUnlockedLevel, 3);
  }

  [1, 2, 3].forEach((level) => {
    const key = String(level);
    progress.unlocked[key] = level <= progress.highestUnlockedLevel || progress.completed[key];
  });

  return progress;
}

function getProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem("old-star-voyage-progress") || "null");
    return normalizeProgress(saved);
  } catch (error) {
    return cloneDefaultProgress();
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem("old-star-voyage-progress", JSON.stringify(normalizeProgress(progress)));
  } catch (error) {
    void error;
  }
}

function isLevelUnlocked(progress, level) {
  const key = String(level);
  return Boolean(progress.unlocked[key] || progress.completed[key]);
}

function completeLevel(level) {
  const levelNumber = Number(level);
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > 3) {
    return getProgress();
  }

  const progress = getProgress();
  progress.completed[String(levelNumber)] = true;
  progress.highestUnlockedLevel = Math.max(progress.highestUnlockedLevel, Math.min(levelNumber + 1, 3));
  saveProgress(progress);
  renderHomeProgress();
  return getProgress();
}

function resetProgress() {
  const progress = cloneDefaultProgress();
  saveProgress(progress);
  renderHomeProgress();
  return getProgress();
}

function showToast(message) {
  if (!toast) {
    return;
  }

  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 1500);
}

function renderHomeProgress() {
  const progress = getProgress();
  LEVELS.forEach((level) => {
    const key = String(level.id);
    const unlocked = isLevelUnlocked(progress, level.id);
    level.status = progress.completed[key] ? "completed" : unlocked ? "open" : "locked";
    level.enabled = unlocked;
  });

  renderHomeLevels();
}

function getLevelStatusText(status) {
  if (status === "completed") {
    return "已完成";
  }
  if (status === "open") {
    return "已开放";
  }
  if (status === "locked") {
    return "未解锁";
  }
  return "待开启";
}

function renderHomeLevels() {
  if (!levelCardsContainer) {
    return;
  }

  levelCardsContainer.innerHTML = LEVELS.map((level) => {
    const statusText = getLevelStatusText(level.status);
    const actionText = level.status === "completed" ? "再玩一次" : level.enabled ? "开始关卡" : "未解锁";
    const lockedMarkup = level.enabled ? "" : '<span class="level-lock" aria-hidden="true">锁</span>';
    const previewMarkup = level.preview
      ? `<img src="${level.preview}" alt="${level.title}预览">`
      : '<span class="level-thumb-placeholder">预览图待替换</span>';

    return `
      <button
        class="level-card ${level.enabled ? "is-open" : "is-locked"} ${level.status === "completed" ? "is-completed" : ""}"
        type="button"
        data-level="${level.id}"
        aria-label="${level.enabled ? `进入${level.title}` : `${level.title}，请先完成上一关`}"
      >
        <span class="level-thumb">${previewMarkup}</span>
        <span class="level-card-content">
          <span class="level-card-title">${level.title}</span>
          <span class="level-card-subtitle">复古旧物挑战</span>
          <span class="level-card-state" data-level-state="${level.id}">${statusText}</span>
          <span class="level-card-action">${actionText}</span>
        </span>
        ${lockedMarkup}
      </button>
    `;
  }).join("");

  levelCardsContainer.querySelectorAll(".level-card").forEach((card) => {
    card.addEventListener("click", () => {
      AudioManager.unlock();
      enterLevel(Number(card.dataset.level));
    });
  });
}

function updateAudioUi() {
  if (musicButton) {
    musicButton.textContent = AudioManager.globalMuted ? "音乐关" : "音乐";
    musicButton.classList.toggle("is-muted", AudioManager.globalMuted);
    musicButton.setAttribute("aria-pressed", String(!AudioManager.globalMuted));
  }

  if (levelMusicButton) {
    const muted = AudioManager.globalMuted || AudioManager.level3BgmMuted;
    levelMusicButton.textContent = muted ? "音乐关" : "音乐开";
    levelMusicButton.classList.toggle("is-muted", muted);
    levelMusicButton.setAttribute("aria-pressed", String(!muted));
  }

  if (musicSettingState) {
    musicSettingState.textContent = AudioManager.globalMuted ? "关" : "开";
  }

  if (sfxSettingState) {
    sfxSettingState.textContent = AudioManager.sfxMuted ? "关" : "开";
  }
}

const AudioManager = {
  bgm: {},
  currentBgm: null,
  desiredBgm: null,
  unlocked: false,
  globalMuted: false,
  level3BgmMuted: false,
  sfxMuted: false,
  bgmVolume: 0.2,
  sfxVolume: 0.35,
  lastPlayedAt: {},
  fadeTimer: null,

  init(config) {
    this.config = config || { bgm: {}, sfx: {} };
    this.globalMuted = false;
    this.level3BgmMuted = false;
    this.sfxMuted = false;
    localStorage.setItem("globalMuted", "false");
    localStorage.setItem("level3BgmMuted", "false");
    localStorage.setItem("sfxMuted", "false");

    Object.entries(this.config.bgm || {}).forEach(([name, src]) => {
      if (!src) {
        return;
      }

      const audio = new Audio(src);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0;
      this.bgm[name] = audio;
    });
  },

  unlock() {
    this.unlocked = true;
    if (this.desiredBgm) {
      this.fadeToBgm(this.desiredBgm);
    }
  },

  playSound(type) {
    if (this.globalMuted || this.sfxMuted || !this.config || !this.config.sfx) {
      return;
    }

    const src = this.config.sfx[type];
    if (!src) {
      return;
    }

    const now = performance.now();
    if (now - (this.lastPlayedAt[type] || 0) < 150) {
      return;
    }

    this.lastPlayedAt[type] = now;
    const audio = new Audio(src);
    audio.volume = type === "complete" ? Math.min(this.sfxVolume + 0.08, 0.5) : this.sfxVolume;
    audio.play().catch(() => {});
  },

  fadeToBgm(name) {
    this.desiredBgm = name;
    if (this.shouldBlockBgm() || !this.unlocked) {
      this.stopBgm();
      return;
    }

    const next = this.bgm[name];
    if (!next) {
      return;
    }

    if (this.fadeTimer) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    const previous = this.currentBgm && this.currentBgm !== name ? this.bgm[this.currentBgm] : null;
    this.currentBgm = name;
    next.volume = Math.max(next.volume, 0.01);
    next.play().catch(() => {
      this.unlocked = false;
    });

    const target = this.bgmVolume;
    this.fadeTimer = window.setInterval(() => {
      next.volume = Math.min(target, next.volume + 0.02);

      if (previous) {
        previous.volume = Math.max(0, previous.volume - 0.025);
        if (previous.volume <= 0.01) {
          previous.pause();
          previous.currentTime = 0;
        }
      }

      if (next.volume >= target && (!previous || previous.volume <= 0.01)) {
        window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, 80);
  },

  stopBgm() {
    Object.values(this.bgm).forEach((audio) => {
      audio.pause();
      audio.volume = 0;
    });
  },

  shouldBlockBgm() {
    return this.globalMuted || (currentPage === "level" && this.level3BgmMuted);
  },

  setGlobalMuted(muted) {
    this.globalMuted = muted;
    localStorage.setItem("globalMuted", String(muted));

    if (muted) {
      this.stopBgm();
      return;
    }

    this.unlock();
    if (this.desiredBgm) {
      this.fadeToBgm(this.desiredBgm);
    }
  },

  setSfxMuted(muted) {
    this.sfxMuted = muted;
    localStorage.setItem("sfxMuted", String(muted));
  },

  setMuted(muted) {
    this.setGlobalMuted(muted);
  },

  setLevel3BgmMuted(muted) {
    this.level3BgmMuted = muted;
    localStorage.setItem("level3BgmMuted", String(muted));

    if (currentPage !== "level") {
      return;
    }

    if (muted || this.globalMuted) {
      this.stopBgm();
      return;
    }

    this.fadeToBgm(getBgmForStage(currentStage));
  },

  setBgmVolume(value) {
    this.bgmVolume = value;
    if (this.currentBgm && this.bgm[this.currentBgm]) {
      this.bgm[this.currentBgm].volume = value;
    }
  },

  setSfxVolume(value) {
    this.sfxVolume = value;
  },
};

puzzlePieces.forEach((piece) => {
  pieceStates.set(piece.dataset.id, {
    id: piece.dataset.id,
    used: false,
    x: 50,
    y: 50,
    scale: 1,
    rotation: 0,
    zIndex: 1,
  });
});

function playSound(name) {
  AudioManager.playSound(name);
}

function getBgmForStage(stageName) {
  if (
    stageName === "assembling" ||
    stageName === "completed" ||
    stageName === "ignition" ||
    stageName === "launching" ||
    stageName === "spaceResult" ||
    stageName === "showFinalCards" ||
    stageName === "fullscreenResult"
  ) {
    return "assembling";
  }

  if (stageName === "finding" || stageName === "transition") {
    return "finding";
  }

  return "intro";
}

function setStage(stageName) {
  currentStage = stageName;
  window.currentStage = currentStage;
  AudioManager.fadeToBgm(getBgmForStage(stageName));

  [searchStage, transitionStage, puzzleStage].forEach((stage) => {
    stage.classList.toggle("is-active", stage.dataset.stage === stageName);
  });
}

function setMessage(message, hint = "") {
  storyText.textContent = message;
  stageHint.textContent = hint;
}

function setPage(pageName, level = null) {
  currentPage = pageName;
  currentLevel = level;
  window.currentPage = currentPage;
  window.currentLevel = currentLevel;

  homePage.hidden = pageName !== "home";
  levelView.hidden = pageName !== "level";
  updateAudioUi();
}

function enterLevel(level) {
  const progress = getProgress();
  const card = document.querySelector(`.level-card[data-level="${level}"]`);

  if (!isLevelUnlocked(progress, level)) {
    if (card) {
      card.classList.add("is-shaking");
      window.setTimeout(() => card.classList.remove("is-shaking"), 220);
    }
    playSound("locked");
    showToast("请先完成上一关。");
    return;
  }

  if (level === 2) {
    playSound("click");
    window.location.href = "/level2";
    return;
  }

  if (level === 1) {
    playSound("click");
    window.location.href = "/level1";
    return;
  }

  if (level !== 3) {
    playSound("click");
    showToast("这一关还在制作中。");
    return;
  }

  playSound("click");
  homePage.classList.add("is-leaving");
  window.setTimeout(() => {
    setPage("level", 3);
    homePage.classList.remove("is-leaving");
    levelView.classList.add("is-entering");
    AudioManager.fadeToBgm("intro");
    window.setTimeout(() => levelView.classList.remove("is-entering"), 280);
  }, 240);
}

function returnHome() {
  playSound("click");
  clearCompletionTimers();
  levelView.classList.remove("is-viewing-fullscreen-result");
  levelView.classList.add("is-leaving");
  window.setTimeout(() => {
    setPage("home", null);
    levelView.classList.remove("is-leaving");
    homePage.classList.add("is-entering");
    renderHomeProgress();
    AudioManager.fadeToBgm("intro");
    window.setTimeout(() => homePage.classList.remove("is-entering"), 280);
  }, 240);
}

function flyToCollection(sourceButton, image, name) {
  const sourceRect = sourceButton.getBoundingClientRect();
  const boxRect = collectionBox.getBoundingClientRect();
  const flyer = document.createElement("img");

  flyer.className = "fly-item";
  flyer.src = image;
  flyer.alt = name;
  flyer.style.left = `${sourceRect.left + sourceRect.width / 2}px`;
  flyer.style.top = `${sourceRect.top + sourceRect.height / 2}px`;
  flyer.style.setProperty("--fly-x", `${boxRect.left + boxRect.width / 2 - sourceRect.left - sourceRect.width / 2}px`);
  flyer.style.setProperty("--fly-y", `${boxRect.top + boxRect.height / 2 - sourceRect.top - sourceRect.height / 2}px`);
  document.body.appendChild(flyer);

  flyer.addEventListener("animationend", () => flyer.remove(), { once: true });
}

function addCollectedItem(id, name, image) {
  const collected = document.createElement("div");
  collected.className = "collected-item";
  collected.dataset.id = id;
  collected.title = name;
  collected.innerHTML = `<img src="${image}" alt="${name}">`;
  collectedItems.appendChild(collected);
}

function startTransition() {
  currentStage = "transition";
  window.currentStage = currentStage;
  setMessage(COPY.allFound, "");
  collectionBox.classList.add("is-opening");
  searchStage.classList.add("is-fading-out");
  playSound("transition");

  window.setTimeout(() => {
    setStage("transition");
  }, 1000);

  window.setTimeout(() => {
    setMessage(COPY.assembleHint, "");
    setStage("assembling");
    puzzleStage.classList.add("is-tray-entering");
  }, 2100);
}

function markFound(itemButton) {
  if (currentStage !== "finding") {
    return;
  }

  const id = itemButton.dataset.id;
  const name = itemButton.dataset.name;
  const image = itemButton.dataset.image;

  if (foundIds.has(id)) {
    return;
  }

  foundIds.add(id);
  itemButton.classList.add("is-finding");
  flyToCollection(itemButton, image, name);
  playSound("found");

  window.setTimeout(() => {
    itemButton.classList.add("is-found");
    itemButton.setAttribute("aria-hidden", "true");
    addCollectedItem(id, name, image);
    playSound("collect");
  }, 360);

  const target = targetById.get(id);
  if (target) {
    target.classList.add("is-found");
    const state = target.querySelector(".target-state");
    if (state) {
      state.textContent = "已找回";
    }
  }

  setMessage(COPY.found, COPY.findingHint);

  if (foundIds.size === totalItems) {
    window.setTimeout(() => {
      setMessage(COPY.allFound, "");
      collectionBox.classList.add("is-opening");
    }, 520);
    window.setTimeout(startTransition, 1500);
  }
}

function isInsideBoard(event) {
  const rect = puzzleBoard.getBoundingClientRect();
  return (
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom
  );
}

function boardPointFromEvent(event) {
  const rect = puzzleBoard.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 100,
    y: ((event.clientY - rect.top) / rect.height) * 100,
  };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function updateFinishButton() {
  if (!finishButton) {
    return;
  }

  const ready = Array.from(pieceStates.values()).every((state) => state.used) && currentStage === "assembling" && !isCompleting;
  finishButton.hidden = !ready;

  if (ready) {
    setMessage(COPY.assembled, COPY.assembleHint);
  } else if (currentStage === "assembling" && !isCompleting) {
    setMessage(COPY.assembleHint, "");
  }
}

function markTrayUsed(id) {
  const trayPiece = document.querySelector(`.puzzle-piece[data-id="${id}"]`);
  if (!trayPiece) {
    return;
  }

  trayPiece.classList.add("is-used");
  trayPiece.setAttribute("aria-label", `${trayPiece.dataset.name}已放入拼贴区`);
}

function markTrayUnused(id) {
  const trayPiece = document.querySelector(`.puzzle-piece[data-id="${id}"]`);
  if (!trayPiece) {
    return;
  }

  trayPiece.classList.remove("is-used");
  trayPiece.setAttribute("aria-label", `摆放${trayPiece.dataset.name}`);
}

function updateControls() {
  if (!pieceControls) {
    return;
  }

  pieceControls.classList.toggle("is-hidden", !selectedPieceId || currentStage !== "assembling");
}

function applyPieceTransform(element) {
  const state = pieceStates.get(element.dataset.id);
  if (!state) {
    return;
  }

  element.dataset.x = String(state.x);
  element.dataset.y = String(state.y);
  element.dataset.scale = String(state.scale);
  element.dataset.rotation = String(state.rotation);
  element.style.left = `${state.x}%`;
  element.style.top = `${state.y}%`;
  element.style.zIndex = String(state.zIndex);
  element.style.setProperty("--piece-rotation", `${state.rotation}deg`);
  element.style.setProperty("--piece-scale", state.scale);
}

function selectPlacedPiece(id) {
  const placed = placedById.get(id);
  if (!placed) {
    selectedPieceId = null;
    updateControls();
    return;
  }

  selectedPieceId = id;
  topZIndex += 1;
  const state = pieceStates.get(id);
  state.zIndex = topZIndex;
  placedById.forEach((piece) => piece.classList.toggle("is-selected", piece.dataset.id === id));
  applyPieceTransform(placed);
  updateControls();
}

function setPlacedPosition(element, x, y) {
  const state = pieceStates.get(element.dataset.id);
  if (!state) {
    return;
  }

  const width = Number(element.dataset.pieceWidth) * state.scale;
  state.x = clamp(x, width / 2, 100 - width / 2);
  state.y = clamp(y, 6, 94);
  applyPieceTransform(element);
}

function createPlacedPiece(trayPiece, point) {
  const id = trayPiece.dataset.id;
  const placed = document.createElement("button");

  placed.className = "placed-piece is-pop";
  placed.type = "button";
  placed.dataset.id = id;
  placed.dataset.name = trayPiece.dataset.name;
  placed.dataset.image = trayPiece.dataset.image;
  placed.dataset.pieceWidth = trayPiece.dataset.pieceWidth;
  placed.style.width = `${trayPiece.dataset.pieceWidth}%`;
  placed.innerHTML = `<img src="${trayPiece.dataset.image}" alt="">`;
  placed.setAttribute("aria-label", `调整${trayPiece.dataset.name}`);
  assembledShip.appendChild(placed);

  placed.addEventListener("pointerdown", (event) => startPlacedDrag(placed, event));
  placed.addEventListener("click", (event) => {
    event.preventDefault();
    selectPlacedPiece(id);
  });
  placed.addEventListener("animationend", () => placed.classList.remove("is-pop"), { once: true });

  const state = pieceStates.get(id);
  state.used = true;
  state.x = point.x;
  state.y = point.y;
  state.scale = 1;
  state.rotation = 0;
  state.zIndex = topZIndex + 1;
  topZIndex = state.zIndex;
  placedById.set(id, placed);
  usedIds.add(id);
  setPlacedPosition(placed, point.x, point.y);
  selectPlacedPiece(id);
  markTrayUsed(id);
  playSound("place");
  updateFinishButton();
}

function moveDragGhost(event) {
  if (!activeDrag || !activeDrag.ghost) {
    return;
  }

  activeDrag.ghost.style.left = `${event.clientX}px`;
  activeDrag.ghost.style.top = `${event.clientY}px`;
}

function startTrayDrag(piece, event) {
  if (currentStage !== "assembling" || isCompleting || usedIds.has(piece.dataset.id)) {
    return;
  }

  event.preventDefault();
  piece.setPointerCapture(event.pointerId);

  const ghost = document.createElement("img");
  ghost.className = "drag-ghost";
  ghost.src = piece.dataset.image;
  ghost.alt = "";
  document.body.appendChild(ghost);

  activeDrag = { type: "tray", piece, ghost };
  piece.classList.add("is-dragging");
  moveDragGhost(event);
}

function finishTrayDrag(piece, event) {
  if (!activeDrag || activeDrag.piece !== piece) {
    return;
  }

  if (piece.hasPointerCapture(event.pointerId)) {
    piece.releasePointerCapture(event.pointerId);
  }

  activeDrag.ghost.remove();
  activeDrag = null;
  piece.classList.remove("is-dragging");

  if (!isInsideBoard(event)) {
    piece.classList.add("is-returning");
    window.setTimeout(() => piece.classList.remove("is-returning"), 260);
    return;
  }

  createPlacedPiece(piece, boardPointFromEvent(event));
}

function startPlacedDrag(placed, event) {
  if (currentStage !== "assembling" || isCompleting) {
    return;
  }

  event.preventDefault();
  placed.setPointerCapture(event.pointerId);
  placed.classList.add("is-dragging");
  selectPlacedPiece(placed.dataset.id);
  activeDrag = { type: "placed", piece: placed };
}

function finishPlacedDrag(placed, event) {
  if (!activeDrag || activeDrag.piece !== placed) {
    return;
  }

  if (placed.hasPointerCapture(event.pointerId)) {
    placed.releasePointerCapture(event.pointerId);
  }

  activeDrag = null;
  placed.classList.remove("is-dragging");
  setPlacedPosition(placed, boardPointFromEvent(event).x, boardPointFromEvent(event).y);
}

function adjustSelectedPiece(action) {
  if (!selectedPieceId || currentStage !== "assembling" || isCompleting) {
    return;
  }

  const state = pieceStates.get(selectedPieceId);
  const placed = placedById.get(selectedPieceId);
  if (!state || !placed) {
    return;
  }

  if (action === "scale-up") {
    state.scale = Math.min(Number((state.scale + 0.1).toFixed(2)), 2.2);
    placed.classList.add("is-adjusting");
  }

  if (action === "scale-down") {
    state.scale = Math.max(Number((state.scale - 0.1).toFixed(2)), 0.4);
    placed.classList.add("is-adjusting");
  }

  if (action === "rotate-left") {
    state.rotation -= 15;
    placed.classList.add("is-adjusting");
  }

  if (action === "rotate-right") {
    state.rotation += 15;
    placed.classList.add("is-adjusting");
  }

  if (action === "delete") {
    placed.remove();
    placedById.delete(selectedPieceId);
    usedIds.delete(selectedPieceId);
    state.used = false;
    state.scale = 1;
    state.rotation = 0;
    state.zIndex = 1;
    markTrayUnused(selectedPieceId);
    selectedPieceId = null;
    updateControls();
    updateFinishButton();
    return;
  }

  selectPlacedPiece(selectedPieceId);
  setPlacedPosition(placed, state.x, state.y);
  playSound("adjust");
  window.setTimeout(() => placed.classList.remove("is-adjusting"), 180);
}

function clearCompletionTimers() {
  completionTimers.forEach((timer) => window.clearTimeout(timer));
  completionTimers = [];
}

function scheduleCompletionStep(delay, callback) {
  const timer = window.setTimeout(callback, delay);
  completionTimers.push(timer);
}

function setCompletionStage(stageName, message, boardClass) {
  currentStage = stageName;
  window.currentStage = currentStage;
  setMessage(message, "");
  puzzleBoard.classList.remove(
    "is-completing",
    "is-completed",
    "is-completed-pause",
    "is-igniting",
    "is-launching",
    "is-space-result"
  );
  if (boardClass) {
    puzzleBoard.classList.add(boardClass);
  }
}

function cloneShipLayer() {
  const ship = assembledShip.cloneNode(true);
  ship.removeAttribute("id");
  ship.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
  ship.querySelectorAll("button").forEach((button) => {
    button.type = "button";
    button.tabIndex = -1;
    button.setAttribute("aria-hidden", "true");
  });
  return ship;
}

function buildResultScene(type) {
  const scene = document.createElement("span");
  scene.className = `result-scene-preview is-${type}`;

  if (type === "workshop") {
    const bg = puzzleBg.cloneNode(false);
    bg.removeAttribute("id");
    bg.className = "result-scene-bg";
    bg.alt = "";
    scene.appendChild(bg);
  }

  const ship = cloneShipLayer();
  ship.classList.add("result-ship-layer");
  scene.appendChild(ship);
  return scene;
}

function renderResultPreview(container, type) {
  if (!container) {
    return;
  }

  container.replaceChildren(buildResultScene(type));
}

function renderFinalCards() {
  renderResultPreview(workshopCardPreview, "workshop");
  renderResultPreview(spaceCardPreview, "space");
}

function showFinalCardsPage() {
  clearCompletionTimers();
  setCompletionStage("showFinalCards", "点击卡片查看全屏成果画面。", "is-space-result");
  isCompleting = false;
  puzzleBoard.hidden = true;
  pieceControls.classList.add("is-hidden");
  renderFinalCards();
  finalCards.hidden = false;
  fullscreenResult.hidden = true;
  puzzleStage.classList.add("is-showing-results");
  puzzleStage.classList.remove("is-fullscreen-result");
  levelView.classList.remove("is-viewing-fullscreen-result");
  completeLevel(3);
  showToast("第三关已完成。");
}

function openFullscreenResult(type) {
  if (!fullscreenResult || !fullscreenScene) {
    return;
  }

  playSound("click");
  currentStage = "fullscreenResult";
  window.currentStage = currentStage;
  fullscreenTitle.textContent = type === "space" ? "飞向太空" : "工作间完成";
  fullscreenScene.className = `fullscreen-scene is-${type}`;
  fullscreenScene.replaceChildren(buildResultScene(type));
  finalCards.hidden = true;
  fullscreenResult.hidden = false;
  puzzleStage.classList.add("is-fullscreen-result");
  levelView.classList.add("is-viewing-fullscreen-result");
}

function closeFullscreenResult() {
  playSound("click");
  currentStage = "showFinalCards";
  window.currentStage = currentStage;
  fullscreenResult.hidden = true;
  finalCards.hidden = false;
  puzzleStage.classList.remove("is-fullscreen-result");
  levelView.classList.remove("is-viewing-fullscreen-result");
}

function finishPuzzle() {
  if (currentStage !== "assembling" || isCompleting || !Array.from(pieceStates.values()).every((state) => state.used)) {
    return;
  }

  isCompleting = true;
  clearCompletionTimers();
  finishButton.hidden = true;
  selectedPieceId = null;
  updateControls();
  setCompletionStage("completed", "旧物星航器准备出发！", "is-completed-pause");
  playSound("complete");

  scheduleCompletionStep(1000, () => {
    setCompletionStage("ignition", "旧物星航器点火启动！", "is-igniting");
    playSound("complete");
  });

  scheduleCompletionStep(2800, () => {
    setCompletionStage("launching", "旧物星航器慢慢升空。", "is-launching");
  });

  scheduleCompletionStep(5800, () => {
    setCompletionStage("spaceResult", "旧物星航器，出发去星空了！", "is-space-result");
  });

  scheduleCompletionStep(7000, showFinalCardsPage);
}


sceneHotspots.forEach((itemButton) => {
  itemButton.addEventListener("click", () => markFound(itemButton));
});

if (musicButton) {
  musicButton.addEventListener("click", () => {
    AudioManager.unlock();
    const shouldMute = !AudioManager.globalMuted;
    if (shouldMute) {
      playSound("toggle");
    }
    AudioManager.setGlobalMuted(shouldMute);
    updateAudioUi();
    showToast(shouldMute ? "声音已关闭" : "声音已开启");
  });
}

if (levelMusicButton) {
  levelMusicButton.addEventListener("click", () => {
    AudioManager.unlock();
    const muted = AudioManager.globalMuted || AudioManager.level3BgmMuted;
    if (muted) {
      if (AudioManager.globalMuted) {
        AudioManager.setGlobalMuted(false);
      }
      AudioManager.setLevel3BgmMuted(false);
    } else {
      playSound("toggle");
      AudioManager.setLevel3BgmMuted(true);
    }
    updateAudioUi();
    showToast(muted ? "音乐已开启。" : "音乐已关闭。");
  });
}

function openSettings() {
  if (!settingsOverlay || !settingsOverlay.hidden) {
    return;
  }

  playSound("click");
  updateAudioUi();
  settingsOverlay.hidden = false;
  window.requestAnimationFrame(() => settingsOverlay.classList.add("is-open"));
}

function closeSettings() {
  if (!settingsOverlay || settingsOverlay.hidden) {
    return;
  }

  playSound("click");
  settingsOverlay.classList.remove("is-open");
  window.setTimeout(() => {
    settingsOverlay.hidden = true;
    if (resetConfirmBox) {
      resetConfirmBox.hidden = true;
    }
  }, 220);
}

if (settingsButton) {
  settingsButton.addEventListener("click", openSettings);
}

if (closeSettingsButton) {
  closeSettingsButton.addEventListener("click", closeSettings);
}

if (settingsOverlay) {
  settingsOverlay.addEventListener("click", (event) => {
    if (event.target === settingsOverlay) {
      closeSettings();
    }
  });
}

if (settingsMusicButton) {
  settingsMusicButton.addEventListener("click", () => {
    playSound("click");
    AudioManager.setGlobalMuted(!AudioManager.globalMuted);
    updateAudioUi();
    showToast(AudioManager.globalMuted ? "声音已关闭" : "声音已开启");
  });
}

if (settingsSfxButton) {
  settingsSfxButton.addEventListener("click", () => {
    playSound("click");
    AudioManager.setSfxMuted(!AudioManager.sfxMuted);
    updateAudioUi();
  });
}

if (resetProgressButton) {
  resetProgressButton.addEventListener("click", () => {
    playSound("click");
    resetConfirmBox.hidden = false;
  });
}

if (cancelResetButton) {
  cancelResetButton.addEventListener("click", () => {
    playSound("click");
    resetConfirmBox.hidden = true;
  });
}

if (confirmResetButton) {
  confirmResetButton.addEventListener("click", () => {
    playSound("click");
    resetProgress();
    resetConfirmBox.hidden = true;
    showToast("进度已重置。");
  });
}

function startFinding() {
  AudioManager.unlock();
  currentStage = "finding";
  window.currentStage = currentStage;
  searchStage.classList.remove("is-intro");
  gameShell.classList.remove("is-intro-running");

  if (introLayer) {
    introLayer.setAttribute("aria-hidden", "true");
  }

  setMessage(COPY.intro, COPY.findingHint);
  playSound("start");
  AudioManager.fadeToBgm("finding");
}

if (startButton) {
  startButton.addEventListener("click", startFinding);
}

puzzlePieces.forEach((piece) => {
  piece.addEventListener("click", (event) => {
    event.preventDefault();
  });

  piece.addEventListener("pointerdown", (event) => startTrayDrag(piece, event));
  piece.addEventListener("pointermove", (event) => {
    if (!activeDrag || activeDrag.piece !== piece) {
      return;
    }

    event.preventDefault();
    moveDragGhost(event);
  });
  piece.addEventListener("pointerup", (event) => finishTrayDrag(piece, event));
  piece.addEventListener("pointercancel", (event) => {
    if (activeDrag && activeDrag.piece === piece) {
      activeDrag.ghost.remove();
      activeDrag = null;
      piece.classList.remove("is-dragging");
    }
  });
});

collageArea.addEventListener("pointermove", (event) => {
  if (!activeDrag || activeDrag.type !== "placed") {
    return;
  }

  event.preventDefault();
  setPlacedPosition(activeDrag.piece, boardPointFromEvent(event).x, boardPointFromEvent(event).y);
});

collageArea.addEventListener("pointerup", (event) => {
  if (!activeDrag || activeDrag.type !== "placed") {
    return;
  }

  finishPlacedDrag(activeDrag.piece, event);
});

collageArea.addEventListener("pointercancel", (event) => {
  if (!activeDrag || activeDrag.type !== "placed") {
    return;
  }

  finishPlacedDrag(activeDrag.piece, event);
});

if (finishButton) {
  finishButton.addEventListener("click", finishPuzzle);
}

if (pieceControls) {
  pieceControls.addEventListener("click", (event) => {
    const button = event.target.closest(".piece-control-button");
    if (!button) {
      return;
    }

    adjustSelectedPiece(button.dataset.action);
  });
}

resultCards.forEach((card) => {
  card.addEventListener("click", () => openFullscreenResult(card.dataset.resultType));
});

if (fullscreenBackButton) {
  fullscreenBackButton.addEventListener("click", closeFullscreenResult);
}

if (replayButton) {
  replayButton.addEventListener("click", () => {
    playSound("click");
    window.setTimeout(() => window.location.reload(), 120);
  });
}

resetButton.addEventListener("click", () => {
  playSound("click");
  window.setTimeout(() => window.location.reload(), 120);
});

if (backButton) {
  backButton.addEventListener("click", returnHome);
}

searchStage.dataset.stage = "finding";
transitionStage.dataset.stage = "transition";
puzzleStage.dataset.stage = "assembling";
searchStage.classList.add("is-intro");
gameShell.classList.add("is-intro-running");
setMessage(COPY.intro, COPY.findingHint);
setPage("home", null);
AudioManager.init(window.GAME_AUDIO);
window.AudioManager = AudioManager;
window.completeLevel = completeLevel;
window.resetProgress = resetProgress;
AudioManager.fadeToBgm("intro");
updateAudioUi();
renderHomeProgress();

["pointerdown", "click", "touchstart", "keydown"].forEach((eventName) => {
  document.addEventListener(eventName, () => AudioManager.unlock(), { passive: true });
});

window.setTimeout(() => playSound("robot"), 800);
window.setTimeout(() => playSound("sparkle"), 1200);
