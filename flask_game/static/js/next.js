(function () {
  const status = document.getElementById("next-zone-status");
  const nextButton = document.getElementById("next-level-button");
  const consoleDevice = document.querySelector(".next-console");
  const consoleArt = document.querySelector(".next-console-art");
  const consoleScreen = document.querySelector(".next-console-screen");
  const page = document.body;
  const musicToggle = document.getElementById("level1MusicToggle");

  markMainLevelComplete();
  updateMusicToggle();

  window.setTimeout(() => {
    page.classList.add("is-settled");
    consoleDevice.style.opacity = "1";
    consoleDevice.style.transform = "rotate(0deg) scale(1)";
  }, 80);

  window.setTimeout(() => {
    page.classList.add("is-lit");
    consoleScreen.style.opacity = "1";
    consoleScreen.style.filter = "brightness(1)";
  }, 1180);

  window.setTimeout(() => {
    page.classList.add("is-screen-expanded");
    consoleDevice.style.width = "min(94vw, 900px)";
    consoleDevice.style.aspectRatio = "16 / 9";
    consoleDevice.style.overflow = "visible";
    consoleDevice.style.filter = "drop-shadow(0 18px 34px rgba(0, 0, 0, 0.38))";
    consoleDevice.style.transform = "translateX(-3vw) rotate(0deg) scale(1)";
    consoleArt.style.opacity = "0";
    consoleArt.style.transform = "scale(0.96)";
    consoleScreen.style.left = "0";
    consoleScreen.style.top = "0";
    consoleScreen.style.width = "100%";
    consoleScreen.style.height = "100%";
    consoleScreen.style.border = "2px solid rgba(216, 255, 232, 0.42)";
    consoleScreen.style.borderRadius = "8px";
  }, 1780);

  document.querySelectorAll(".screen-zone").forEach((zone) => {
    zone.addEventListener("click", () => {
      if (zone.dataset.url) {
        launchRhythm(zone.dataset.url, zone.dataset.zone);
        return;
      }

      status.textContent = `${zone.dataset.zone}界面待定`;
      zone.classList.add("is-selected");
      window.setTimeout(() => zone.classList.remove("is-selected"), 420);
    });
  });

  nextButton.addEventListener("click", () => {
    status.textContent = "返回首页查看下一关";
    nextButton.classList.add("is-pulsing");
    window.setTimeout(() => {
      nextButton.classList.remove("is-pulsing");
      window.location.href = "/";
    }, 420);
  });

  function launchRhythm(url, title) {
    if (page.classList.contains("is-launching-suki")) {
      return;
    }

    status.textContent = `${title} 音游启动中`;
    page.classList.add("is-launching-suki");
    consoleDevice.style.opacity = "0";
    consoleDevice.style.transform = "translateX(-3vw) rotate(0deg) scale(1)";

    window.setTimeout(() => {
      window.location.href = url;
    }, 420);
  }

  function markMainLevelComplete() {
    const key = "old-star-voyage-progress";
    try {
      const current = JSON.parse(localStorage.getItem(key) || "{}");
      const completed = { ...(current.completed || {}) };
      const unlocked = { ...(current.unlocked || {}) };
      completed["1"] = true;
      unlocked["1"] = true;
      unlocked["2"] = true;
      const highestUnlockedLevel = Math.max(Number(current.highestUnlockedLevel) || 1, 2);
      localStorage.setItem(key, JSON.stringify({ completed, unlocked, highestUnlockedLevel }));
    } catch (error) {
      void error;
    }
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

  if (musicToggle) {
    musicToggle.addEventListener("click", () => {
      setGlobalMuted(!isGlobalMuted());
    });
  }
})();
