document.addEventListener("DOMContentLoaded", () => {
  const overlayLayer = document.getElementById("overlayLayer");
  const gameShell = document.querySelector(".game-shell");
  const sceneBase = document.querySelector(".scene-base");
  const targetList = document.getElementById("targetList");
  const foundCount = document.getElementById("foundCount");
  const statusMessage = document.getElementById("statusMessage");
  const resetButton = document.getElementById("resetButton");
  const backButton = document.getElementById("backButton");
  const completionOverlay = document.getElementById("completionOverlay");
  const completionButton = document.getElementById("completionButton");
  const completionHomeButton = document.getElementById("completionHomeButton");
  const storyOverlay = document.getElementById("storyOverlay");
  const storyText = document.getElementById("storyText");
  const storyButton = document.getElementById("storyButton");
  const carTransition = document.getElementById("carTransition");

  // 进度持久化：从开车小游戏返回后仍保留已找到的物品
  const STORAGE_KEY = "findObject.foundItems";
  const MAIN_PROGRESS_KEY = "old-star-voyage-progress";

  const completeMainLevel = () => {
    try {
      const current = JSON.parse(localStorage.getItem(MAIN_PROGRESS_KEY) || "{}");
      const completed = { ...(current.completed || {}) };
      const unlocked = { ...(current.unlocked || {}) };
      completed["2"] = true;
      unlocked["1"] = true;
      unlocked["2"] = true;
      unlocked["3"] = true;
      const highestUnlockedLevel = Math.max(Number(current.highestUnlockedLevel) || 1, 3);
      localStorage.setItem(MAIN_PROGRESS_KEY, JSON.stringify({ completed, unlocked, highestUnlockedLevel }));
    } catch (error) {
      /* 主进度写入失败时不阻塞第二关自身流程 */
    }
  };

  const saveProgress = () => {
    try {
      const found = items.filter((item) => item.found).map((item) => item.id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(found));
    } catch (error) {
      /* localStorage 不可用时忽略，不影响游戏 */
    }
  };

  const restoreProgress = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const found = JSON.parse(raw);
      if (!Array.isArray(found)) {
        return;
      }
      items.forEach((item) => {
        item.found = found.includes(item.id);
      });
    } catch (error) {
      /* 数据损坏时忽略，按全新开始处理 */
    }
  };

  const clearProgress = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* 忽略 */
    }
  };

  // 可在这里调整物品位置：sceneX = left%，sceneY = top%，sceneWidth = width%，sceneHeight = height%
  const items = [
    {
      id: "car",
      name: "小红车",
      image: "../static/assets/level2/car.png",
      sceneX: 6.5,
      sceneY: 62.5,
      sceneWidth: 20.5,
      sceneHeight: 10,
      found: false
    },
    {
      id: "button",
      name: "纽扣",
      image: "../static/assets/level2/button.png",
      sceneX: 11,
      sceneY: 46.5,
      sceneWidth: 10.5,
      sceneHeight: 9.5,
      found: false
    },
    {
      id: "cd",
      name: "光盘",
      image: "../static/assets/level2/cd.png",
      sceneX: 26,
      sceneY: 74,
      sceneWidth: 22,
      sceneHeight: 15,
      found: false
    },
    {
      id: "flower_pot",
      name: "花盆",
      image: "../static/assets/level2/flower_pot.png",
      sceneX: 66.5,
      sceneY: 58,
      sceneWidth: 15,
      sceneHeight: 17.5,
      found: false
    },
    {
      id: "hammer",
      name: "锤子",
      image: "../static/assets/level2/hammer.png",
      sceneX: 73,
      sceneY: 76.5,
      sceneWidth: 18.5,
      sceneHeight: 17,
      found: false
    },
    {
      id: "wood_house",
      name: "木屋",
      image: "../static/assets/level2/wood_house.png",
      sceneX: 79,
      sceneY: 50,
      sceneWidth: 17,
      sceneHeight: 18,
      found: false
    }
  ];

  const alphaMaps = new Map();

  const updateSceneMetrics = () => {
    if (!sceneBase.complete || !sceneBase.naturalWidth || !sceneBase.naturalHeight) {
      return;
    }

    gameShell.style.setProperty("--scene-natural-width", `${sceneBase.naturalWidth}px`);
    gameShell.style.setProperty("--scene-aspect", sceneBase.naturalWidth / sceneBase.naturalHeight);
  };

  const getFoundCount = () => items.filter((item) => item.found).length;

  const loadAlphaMap = (item) => {
    const image = new Image();
    image.src = item.image;

    image.addEventListener("load", () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0);

      alphaMaps.set(item.id, {
        context,
        width: image.naturalWidth,
        height: image.naturalHeight
      });
    });
  };

  const isOpaqueClick = (event, item) => {
    const alphaMap = alphaMaps.get(item.id);
    if (!alphaMap) {
      return false;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const imageAspect = alphaMap.width / alphaMap.height;
    const rectAspect = rect.width / rect.height;

    let renderedWidth = rect.width;
    let renderedHeight = rect.height;
    let offsetX = 0;
    let offsetY = 0;

    if (rectAspect > imageAspect) {
      renderedWidth = rect.height * imageAspect;
      offsetX = (rect.width - renderedWidth) / 2;
    } else {
      renderedHeight = rect.width / imageAspect;
      offsetY = (rect.height - renderedHeight) / 2;
    }

    const localX = event.clientX - rect.left - offsetX;
    const localY = event.clientY - rect.top - offsetY;

    if (localX < 0 || localY < 0 || localX > renderedWidth || localY > renderedHeight) {
      return false;
    }

    const sampleX = Math.min(alphaMap.width - 1, Math.max(0, Math.floor((localX / renderedWidth) * alphaMap.width)));
    const sampleY = Math.min(alphaMap.height - 1, Math.max(0, Math.floor((localY / renderedHeight) * alphaMap.height)));
    const alpha = alphaMap.context.getImageData(sampleX, sampleY, 1, 1).data[3];

    return alpha > 24;
  };

  const updateHud = () => {
    const found = getFoundCount();
    if (foundCount) {
      foundCount.textContent = `已找到 ${found} / ${items.length}`;
    }
    if (statusMessage) {
      statusMessage.textContent = found === items.length ? "全部找齐！" : "";
    }
  };

  const showCompletion = () => {
    if (completionOverlay) {
      completionOverlay.classList.add("is-visible");
      completionOverlay.setAttribute("aria-hidden", "false");
    }
  };

  const hideCompletion = () => {
    if (completionOverlay) {
      completionOverlay.classList.remove("is-visible");
      completionOverlay.setAttribute("aria-hidden", "true");
    }
  };

  const updateTargetList = () => {
    items.forEach((item) => {
      const listItem = targetList.querySelector(`[data-list-item-id="${item.id}"]`);
      if (!listItem) {
        return;
      }

      const state = listItem.querySelector(".target-state");
      listItem.classList.toggle("is-found", item.found);
      state.textContent = item.found ? "已找到" : "未找到";
    });
  };

  const updateSceneItems = () => {
    items.forEach((item) => {
      const button = overlayLayer.querySelector(`[data-item-id="${item.id}"]`);
      if (!button) {
        return;
      }

      button.classList.toggle("found", item.found);
      button.setAttribute("aria-disabled", String(item.found));
      button.tabIndex = item.found ? -1 : 0;
    });
  };

  const updateGameState = () => {
    updateHud();
    updateSceneItems();
    updateTargetList();
  };

  const playCarTransitionThenRedirect = () => {
    // 标记：本次是“通过找到小车进入”，开车页显示一次衔接标语
    try {
      sessionStorage.setItem("carGame.showIntro", "1");
    } catch (e) { /* 忽略 */ }
    if (!carTransition) {
      window.location.href = "level2_car.html";
      return;
    }
    carTransition.setAttribute("aria-hidden", "false");
    // 触发淡入与动画
    requestAnimationFrame(() => carTransition.classList.add("is-active"));
    // 动画约 1.3s 后跳转到已有小车小游戏
    window.setTimeout(() => {
      window.location.href = "level2_car.html";
    }, 1300);
  };

  const setItemFound = (itemId) => {
    const item = items.find((entry) => entry.id === itemId);
    if (!item || item.found) {
      return;
    }

    item.found = true;
    audioManager.playSound("点击物品"); // 收集到正确物品
    saveProgress();
    updateGameState();

    // 仅针对“小红车”：播放过渡动画后跳转到开车小游戏
    if (item.id === "car") {
      playCarTransitionThenRedirect();
      return;
    }

    // 全部找齐：显示通关结束提示
    if (getFoundCount() === items.length) {
      completeMainLevel();
      audioManager.playOnce("完成通关"); // 通关只播一次（仅在最后一件找到时）
      showCompletion();
    }
  };

  const resetGame = () => {
    items.forEach((item) => {
      item.found = false;
    });
    clearProgress();
    hideCompletion();
    updateGameState();
  };

  const createSceneItem = (item) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "item item-scene";
    button.dataset.itemId = item.id;
    button.style.left = `${item.sceneX}%`;
    button.style.top = `${item.sceneY}%`;
    button.style.width = `${item.sceneWidth}%`;
    button.style.height = `${item.sceneHeight}%`;
    button.setAttribute("aria-label", `找到${item.name}`);

    const image = document.createElement("img");
    image.src = item.image;
    image.alt = item.name;

    button.appendChild(image);
    button.addEventListener("click", (event) => {
      if (item.found || !isOpaqueClick(event, item)) {
        return;
      }

      setItemFound(item.id);
    });

    return button;
  };

  const createTargetListItem = (item) => {
    const listItem = document.createElement("li");
    listItem.className = "target-item";
    listItem.dataset.listItemId = item.id;

    const image = document.createElement("img");
    image.src = item.image;
    image.alt = "";
    image.setAttribute("aria-hidden", "true");

    const name = document.createElement("span");
    name.className = "target-name";
    name.textContent = item.name;

    const state = document.createElement("span");
    state.className = "target-state";
    state.textContent = "未找到";

    listItem.append(image, name, state);
    return listItem;
  };

  restoreProgress();

  items.forEach((item) => {
    loadAlphaMap(item);
    overlayLayer.appendChild(createSceneItem(item));
    targetList.appendChild(createTargetListItem(item));
  });

  // ===== 开场故事对话 =====
  const storyLines = [
    "你好，欢迎来到小家的花园。",
    "在这里找到 Peter 喜欢的物品。",
    "还有他最爱的玩具小车哟。"
  ];
  let storyStep = 0;

  const renderStory = () => {
    storyText.textContent = storyLines[storyStep];
    storyButton.textContent = storyStep === storyLines.length - 1 ? "开始寻找" : "继续";
  };

  const advanceStory = () => {
    if (storyStep < storyLines.length - 1) {
      storyStep += 1;
      renderStory();
    } else {
      storyOverlay.classList.remove("is-visible");
    }
  };

  if (storyOverlay && storyText && storyButton) {
    renderStory();
    storyButton.addEventListener("click", advanceStory);
    // 已有进度（如从开车小游戏返回）则不再强制重看开场故事
    if (getFoundCount() > 0) {
      storyOverlay.classList.remove("is-visible");
    }
  }

  sceneBase.addEventListener("load", updateSceneMetrics);
  updateSceneMetrics();
  if (resetButton) {
    resetButton.addEventListener("click", resetGame);
  }
  if (backButton) {
    // 顶部左侧“重新开始”：重置本关并从头播放开场故事
    backButton.addEventListener("click", () => {
      resetGame();
      storyStep = 0;
      renderStory();
      storyOverlay.classList.add("is-visible");
    });
  }
  if (completionButton) {
    completionButton.addEventListener("click", resetGame);
  }
  if (completionHomeButton) {
    // 返回首页：清空进度后回到首页（避免一进来又立刻显示通关）
    completionHomeButton.addEventListener("click", () => {
      clearProgress();
    });
  }

  // 首次用户手势后解锁音频自动播放限制
  const unlockAudio = () => audioManager.unlock();
  document.addEventListener("pointerdown", unlockAudio, { once: true });
  document.addEventListener("keydown", unlockAudio, { once: true });

  updateGameState();

  // 返回页面时若已全部找齐，直接展示通关提示
  if (getFoundCount() === items.length) {
    completeMainLevel();
    showCompletion();
  }
});
