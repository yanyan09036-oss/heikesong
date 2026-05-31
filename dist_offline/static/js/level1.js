(function () {
  const sceneImage = document.getElementById("scene-image");
  const sceneNextImage = document.getElementById("scene-next-image");
  const sceneFrame = document.querySelector(".scene-frame");
  const hiddenConsole = document.getElementById("hidden-console");
  const hiddenGamepad = document.getElementById("hidden-gamepad");
  const movingConsole = document.getElementById("moving-console");
  const movingGamepad = document.getElementById("moving-gamepad");
  const statusText = document.getElementById("status-text");
  const missionTitle = document.getElementById("mission-title");
  const foundPop = document.getElementById("found-pop");
  const introTip = document.getElementById("intro-tip");
  const musicToggle = document.getElementById("level1MusicToggle");

  let stage = 1;
  const found = {
    console: false,
    gamepad: false
  };
  const caught = {
    console: false,
    gamepad: false
  };
  const movers = {
    console: { element: movingConsole, bubble: null, x: 28, y: 34, vx: 0.92, vy: 0.72, rotation: -4, hits: 0, boostUntil: 0 },
    gamepad: { element: movingGamepad, bubble: null, x: 230, y: 180, vx: -1.12, vy: 0.96, rotation: 5, hits: 0, boostUntil: 0 }
  };
  const hitLines = ["还不够呢", "只有这种程度吗", "你行不行啊喂？", "欸。跑不动啦"];
  let rafId = null;
  let winning = false;
  let stageTwoQueued = false;
  let activeBgm = null;
  let desiredBgmName = null;
  const bgms = {
    killer: createBgm(window.GAME_ASSETS.killerBgm),
    pokemon: createBgm(window.GAME_ASSETS.pokemonBgm)
  };

  const preloadedStageTwo = new Image();
  preloadedStageTwo.src = window.GAME_ASSETS.stageTwoBackground;
  updateMusicToggle();
  playBgm("killer");
  window.addEventListener("storage", syncGlobalAudioState);
  window.setInterval(syncGlobalAudioState, 500);

  window.setTimeout(() => {
    introTip.classList.add("is-hidden");
  }, 2400);

  function createBgm(src) {
    if (!src) {
      return null;
    }

    const audio = new Audio(src);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0.42;
    audio.load();
    return audio;
  }

  function playBgm(name) {
    desiredBgmName = name;
    if (isGlobalMuted()) {
      stopActiveBgm();
      return;
    }

    const nextBgm = bgms[name];
    if (!nextBgm) {
      return;
    }

    if (activeBgm === nextBgm) {
      if (activeBgm.paused) {
        activeBgm.play().catch(() => {});
      }
      return;
    }

    stopActiveBgm();
    activeBgm = nextBgm;
    activeBgm.currentTime = 0;
    activeBgm.play().catch(() => {});
  }

  function isGlobalMuted() {
    try {
      return localStorage.getItem("globalMuted") === "true";
    } catch (error) {
      return false;
    }
  }

  function setGlobalMuted(muted) {
    try {
      localStorage.setItem("globalMuted", String(muted));
    } catch (error) {
      void error;
    }
    updateMusicToggle();
    syncGlobalAudioState();
  }

  function updateMusicToggle() {
    if (!musicToggle) {
      return;
    }

    const muted = isGlobalMuted();
    musicToggle.textContent = muted ? "音乐关" : "音乐开";
    musicToggle.classList.toggle("is-muted", muted);
    musicToggle.setAttribute("aria-pressed", String(!muted));
  }

  function syncGlobalAudioState() {
    updateMusicToggle();
    if (isGlobalMuted()) {
      stopActiveBgm();
      return;
    }

    if (desiredBgmName && (!activeBgm || activeBgm.paused)) {
      playBgm(desiredBgmName);
    }
  }

  function stopActiveBgm() {
    if (!activeBgm) {
      return;
    }

    activeBgm.pause();
    activeBgm.currentTime = 0;
    activeBgm = null;
  }

  function stopAllBgm() {
    Object.values(bgms).forEach((audio) => {
      if (!audio) {
        return;
      }
      audio.pause();
      audio.currentTime = 0;
    });
    activeBgm = null;
  }

  function flashFound(text, options = {}) {
    foundPop.textContent = text;
    foundPop.classList.add("is-visible");
    window.setTimeout(() => {
      foundPop.classList.remove("is-visible");
    }, options.duration || 850);
  }

  function showSpeech(kind, text) {
    const mover = movers[kind];
    const bubble = document.createElement("div");
    const itemRect = mover.element.getBoundingClientRect();
    const frameRect = sceneFrame.getBoundingClientRect();
    const padding = 8;

    bubble.className = "speech-bubble speech-bubble-static";
    bubble.textContent = text;
    bubble.setAttribute("aria-hidden", "true");
    sceneFrame.appendChild(bubble);

    const bubbleRect = bubble.getBoundingClientRect();
    const rawLeft = itemRect.left - frameRect.left + itemRect.width / 2 - bubbleRect.width / 2;
    const rawTop = itemRect.top - frameRect.top - bubbleRect.height - 12;
    const left = Math.max(padding, Math.min(frameRect.width - bubbleRect.width - padding, rawLeft));
    const top = Math.max(padding, rawTop);

    bubble.style.transform = `translate(${left}px, ${top}px)`;
    requestAnimationFrame(() => bubble.classList.add("is-visible"));

    window.setTimeout(() => {
      bubble.classList.add("is-leaving");
    }, 700);
    window.setTimeout(() => {
      bubble.remove();
    }, 1700);
  }

  function updateFirstStageStatus(latest) {
    const count = Number(found.console) + Number(found.gamepad);

    if (count === 2) {
      if (stageTwoQueued) {
        return;
      }
      stageTwoQueued = true;
      playBgm("pokemon");
      flashFound("蛙趣，还有第二关", { duration: 1100 });
      window.setTimeout(startStageTwo, 1100);
      return;
    }

    if (latest === "console") {
      flashFound("我手柄呢？");
      statusText.textContent = "游戏机找到了，还差手柄。";
    }

    if (latest === "gamepad") {
      flashFound("我游戏机呢？");
      statusText.textContent = "手柄找到了，还差游戏机。";
    }
  }

  function startStageTwo() {
    if (stage !== 1) {
      return;
    }

    stage = 2;
    hiddenConsole.style.display = "none";
    hiddenGamepad.style.display = "none";
    missionTitle.textContent = "抓住移动的游戏机和手柄";
    statusText.textContent = "点中两个会移动的伙伴，它们会一起汇合。";

    sceneNextImage.src = window.GAME_ASSETS.stageTwoBackground;
    sceneFrame.classList.add("is-changing");

    window.setTimeout(() => {
      sceneImage.src = window.GAME_ASSETS.stageTwoBackground;
      sceneFrame.classList.remove("is-changing");
      movingConsole.classList.add("is-active");
      movingGamepad.classList.add("is-active");
      placeMoversInView();
      moveItems();
    }, 720);
  }

  function placeMoversInView() {
    const frameRect = sceneFrame.getBoundingClientRect();
    const visibleTop = Math.max(0, -frameRect.top);
    const visibleBottom = Math.min(frameRect.height, window.innerHeight - frameRect.top);
    const visibleHeight = Math.max(220, visibleBottom - visibleTop);
    const consoleHeight = movingConsole.getBoundingClientRect().height;
    const gamepadHeight = movingGamepad.getBoundingClientRect().height;

    movers.console.x = frameRect.width * 0.12;
    movers.console.y = Math.min(visibleTop + visibleHeight * 0.16, visibleBottom - consoleHeight - 28);
    movers.gamepad.x = frameRect.width * 0.62;
    movers.gamepad.y = Math.min(visibleTop + visibleHeight * 0.34, visibleBottom - gamepadHeight - 28);
  }

  function moveItems() {
    if (winning) {
      return;
    }

    const sceneRect = sceneImage.getBoundingClientRect();
    Object.values(movers).forEach((mover) => {
      if (mover.caught) {
        return;
      }

      const itemRect = mover.element.getBoundingClientRect();
      const maxX = Math.max(0, sceneRect.width - itemRect.width);
      const maxY = Math.max(0, sceneRect.height - itemRect.height);

      const boost = Date.now() < mover.boostUntil ? 2.45 : 1;
      mover.x += mover.vx * 3.6 * boost;
      mover.y += mover.vy * 3.6 * boost;

      if (mover.x <= 0 || mover.x >= maxX) {
        mover.vx *= -1;
        mover.x = Math.max(0, Math.min(maxX, mover.x));
      }

      if (mover.y <= 0 || mover.y >= maxY) {
        mover.vy *= -1;
        mover.y = Math.max(0, Math.min(maxY, mover.y));
      }

      const wobble = Math.sin(Date.now() / 170 + mover.rotation) * 6;
      mover.element.style.transform = `translate(${mover.x}px, ${mover.y}px) rotate(${wobble}deg)`;
    });

    rafId = window.requestAnimationFrame(moveItems);
  }

  function catchMoving(kind) {
    if (stage !== 2 || caught[kind] || winning) {
      return;
    }

    const mover = movers[kind];
    mover.hits += 1;
    mover.boostUntil = Date.now() + 1500;
    showSpeech(kind, hitLines[mover.hits - 1]);

    if (mover.hits < hitLines.length) {
      mover.vx *= 1.28;
      mover.vy *= 1.28;
      mover.element.classList.add("is-hit");
      window.setTimeout(() => mover.element.classList.remove("is-hit"), 180);
      return;
    }

    caught[kind] = true;
    mover.caught = true;
    mover.element.classList.add("is-caught");

    if (caught.console && caught.gamepad) {
      winStage();
      return;
    }

    window.setTimeout(() => {
      flashFound(kind === "console" ? "手柄也要抓住！" : "游戏机也要抓住！");
    }, 900);
  }

  function winStage() {
    winning = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
    }

    document.querySelectorAll(".speech-bubble").forEach((bubble) => bubble.remove());
    missionTitle.textContent = "它们回到一起了";
    statusText.textContent = "闪光正在聚拢，准备进入新界面。";
    sceneFrame.classList.add("is-winning");

    const frameRect = sceneFrame.getBoundingClientRect();
    const consoleRect = movingConsole.getBoundingClientRect();
    const gamepadRect = movingGamepad.getBoundingClientRect();
    const visibleTop = Math.max(0, -frameRect.top);
    const visibleBottom = Math.min(frameRect.height, window.innerHeight - frameRect.top);
    const centerX = frameRect.width / 2;
    const centerY = (visibleTop + visibleBottom) / 2;

    movers.console.x = consoleRect.left - frameRect.left;
    movers.console.y = consoleRect.top - frameRect.top;
    movers.gamepad.x = gamepadRect.left - frameRect.left;
    movers.gamepad.y = gamepadRect.top - frameRect.top;

    movingConsole.style.setProperty("--prize-console-x", `${centerX - consoleRect.width - 10}px`);
    movingConsole.style.setProperty("--prize-y", `${centerY - consoleRect.height / 2}px`);
    movingGamepad.style.setProperty("--prize-gamepad-x", `${centerX + 16}px`);
    movingGamepad.style.setProperty("--prize-y", `${centerY - gamepadRect.height / 2}px`);

    movingConsole.classList.add("is-prize");
    movingGamepad.classList.add("is-prize");
    flashFound("获得奖励！");

    window.setTimeout(() => {
      stopAllBgm();
      window.location.href = window.GAME_ASSETS.completeUrl;
    }, 3300);
  }

  hiddenConsole.addEventListener("click", () => {
    found.console = true;
    hiddenConsole.classList.add("is-found");
    updateFirstStageStatus("console");
  });

  hiddenGamepad.addEventListener("click", () => {
    found.gamepad = true;
    hiddenGamepad.classList.add("is-found");
    updateFirstStageStatus("gamepad");
  });

  movingConsole.addEventListener("click", () => catchMoving("console"));
  movingGamepad.addEventListener("click", () => catchMoving("gamepad"));

  hiddenConsole.addEventListener("mouseenter", () => hiddenConsole.classList.add("hint"));
  hiddenConsole.addEventListener("mouseleave", () => hiddenConsole.classList.remove("hint"));
  hiddenGamepad.addEventListener("mouseenter", () => hiddenGamepad.classList.add("hint"));
  hiddenGamepad.addEventListener("mouseleave", () => hiddenGamepad.classList.remove("hint"));

  document.addEventListener("pointerdown", () => {
    if (activeBgm && activeBgm.paused) {
      if (isGlobalMuted()) {
        return;
      }
      activeBgm.play().catch(() => {});
      return;
    }

    if (!activeBgm) {
      playBgm(stageTwoQueued ? "pokemon" : "killer");
    }
  }, { once: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAllBgm();
    }
  });

  window.addEventListener("pagehide", stopAllBgm);
  window.addEventListener("beforeunload", stopAllBgm);

  if (musicToggle) {
    musicToggle.addEventListener("click", () => {
      setGlobalMuted(!isGlobalMuted());
    });
  }
})();
