(function () {
  const device = document.getElementById("console-device");
  const stage = document.getElementById("rhythm-stage");
  const guide = document.getElementById("play-guide");
  const hud = document.querySelector(".rhythm-hud");
  const scoreLabel = document.getElementById("rhythm-score");
  const comboLabel = document.getElementById("rhythm-combo");
  const restartButton = document.getElementById("rhythm-restart");
  const pauseButton = document.getElementById("rhythm-pause");
  const startButton = document.getElementById("rhythm-start");
  const guideTitle = document.getElementById("guide-title");
  const guideDetail = document.getElementById("guide-detail");
  const deathPanel = document.getElementById("death-panel");
  const deathRestart = document.getElementById("death-restart");
  const clearPanel = document.getElementById("clear-panel");
  const clearScore = document.getElementById("clear-score");
  const clearCombo = document.getElementById("clear-combo");
  const clearContinue = document.getElementById("clear-continue");
  const clearRestart = document.getElementById("clear-restart");
  const clearHome = document.getElementById("clear-home");
  const judgement = document.getElementById("judgement");

  const targetScore = 8000;
  const maxMisses = 5;
  const hitLineRatio = 0.8;
  const baseSpeed = 245;
  const speedAccel = Math.max(0, Number(window.RHYTHM_SPEED_ACCEL ?? 1));
  const tapHeight = 58;
  const perfectWindowMs = 70;
  const goodWindowMs = 165;
  const noteThemes = ["blue"];
  const reducedHitEffects = window.matchMedia("(pointer: coarse), (max-width: 700px)").matches;
  const cymbalBuffers = {};
  let notes = [];
  let beatmapObjects = [];
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let misses = 0;
  let running = false;
  let starting = false;
  let paused = false;
  let dead = false;
  let startTime = 0;
  let lastFrame = 0;
  let nextObjectIndex = 0;
  let rafId = null;
  let audioContext = null;
  let masterGain = null;
  let bgmAudio = null;
  let tutorialStep = 0;
  let beatAnimation = null;
  let chartStartDelayMs = 0;
  let audioStartOffsetMs = 0;
  let pendingBgmStartAt = 0;
  let levelCompleted = false;
  let usingFallbackClock = false;
  startButton.disabled = true;
  const beatmapLoad = loadBeatmap().finally(() => {
    startButton.disabled = false;
  });

  ensureBgm();

  window.setTimeout(() => {
    device.classList.add("is-ready");
  }, 1700);

  window.setTimeout(() => {
    device.classList.add("is-fullscreen");
  }, 2450);

  window.setTimeout(() => {
    device.classList.add("is-ui-ready");
    hud.classList.add("is-visible");
    hud.style.display = "grid";
    hud.style.opacity = "1";
    hud.style.pointerEvents = "auto";
    hud.style.transform = "translateY(0)";
    guide.classList.remove("is-hidden");
  }, 3300);

  async function startGame() {
    if (running || starting || dead) {
      return;
    }

    starting = true;
    await beatmapLoad;
    resetBgm();

    starting = false;
    running = true;
    paused = false;
    pendingBgmStartAt = chartStartDelayMs > 0 ? performance.now() + chartStartDelayMs : 0;
    if (!pendingBgmStartAt) {
      startBgm();
    }
    startTime = performance.now() - gameTimeMs();
    lastFrame = startTime;
    guide.classList.add("is-hidden");
    pauseButton.textContent = "暂停";
    showJudgement("READY", "neutral");
    window.setTimeout(() => showJudgement("GO", "perfect"), 360);
    rafId = window.requestAnimationFrame(tick);
  }

  function tick(now) {
    if (!running || paused || dead) {
      return;
    }

    lastFrame = now;
    const elapsed = gameTimeMs();
    spawnDueNotes(elapsed);
    updateNotes(elapsed);
    rafId = window.requestAnimationFrame(tick);
  }

  function restartRhythmGame() {
    running = false;
    starting = false;
    paused = false;
    dead = false;
    stopBgm();
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(judgement.timer);
    window.clearTimeout(comboLabel.timer);

    document.querySelectorAll(".rhythm-note, .note-shard").forEach((element) => element.remove());
    notes = [];
    score = 0;
    combo = 0;
    maxCombo = 0;
    misses = 0;
    startTime = 0;
    lastFrame = 0;
    nextObjectIndex = 0;
    pendingBgmStartAt = 0;
    stage.classList.remove("is-success", "is-paused", "is-dead", "is-clear");
    deathPanel.classList.remove("is-visible");
    clearPanel.classList.remove("is-visible");
    guide.classList.add("is-hidden");
    startButton.classList.add("is-hidden");
    judgement.className = "judgement";
    comboLabel.classList.remove("is-visible");
    pauseButton.textContent = "暂停";
    updateHud();
    startGame();
  }

  function advanceTutorial() {
    if (running || dead || guide.classList.contains("is-hidden")) {
      return;
    }

    tutorialStep += 1;

    if (tutorialStep === 1) {
      guide.classList.remove("tutorial-hit", "tutorial-ready");
      guide.classList.add("tutorial-miss");
      guideTitle.textContent = "MISS 5 次后会失败";
      guideDetail.textContent = "方块越过横线还没点到会 MISS，点击页面继续";
      return;
    }

    guide.classList.remove("tutorial-hit", "tutorial-miss");
    guide.classList.add("tutorial-ready");
    guideTitle.textContent = "准备好了吗？";
    guideDetail.textContent = "点击开始进入音游";
    startButton.classList.remove("is-hidden");
  }

  function togglePause() {
    if (dead || !running) {
      return;
    }

    paused = !paused;
    pauseButton.textContent = paused ? "继续" : "暂停";
    stage.classList.toggle("is-paused", paused);
    showJudgement(paused ? "PAUSE" : "GO", paused ? "neutral" : "perfect");

    if (!paused) {
      lastFrame = performance.now();
      if (!pendingBgmStartAt) {
        startBgm();
      }
      rafId = window.requestAnimationFrame(tick);
    } else {
      stopBgm();
      window.cancelAnimationFrame(rafId);
    }
  }

  function spawnDueNotes(elapsed) {
    const leadTime = noteLeadTimeMs();

    while (nextObjectIndex < beatmapObjects.length && beatmapObjects[nextObjectIndex].time - elapsed <= leadTime) {
      spawnNote(beatmapObjects[nextObjectIndex], nextObjectIndex);
      nextObjectIndex += 1;
    }
  }

  function spawnNote(object, index) {
    const note = document.createElement("div");
    const lane = object.lane;
    const toneIndex = index;
    const theme = noteThemes[index % noteThemes.length];
    note.className = `rhythm-note tap-note note-${theme}`;
    note.style.left = `${lane * 25}%`;
    note.style.height = `${tapHeight}px`;
    stage.appendChild(note);

    notes.push({
      element: note,
      lane,
      hitTime: object.time,
      y: -tapHeight - 12,
      height: tapHeight,
      toneIndex,
      scored: false
    });
  }

  function updateNotes(elapsed) {
    const hitY = stage.clientHeight * hitLineRatio;

    notes.forEach((note) => {
      note.y = hitY - note.height / 2 + ((elapsed - note.hitTime) / 1000) * currentFallSpeed(elapsed);
      note.element.style.transform = `translateY(${note.y}px)`;

      if (!note.scored && elapsed - note.hitTime > goodWindowMs + 45) {
        registerMiss(note);
      }
    });

    notes = notes.filter((note) => {
      if (!note.scored) {
        return true;
      }
      note.element.remove();
      return false;
    });

    if (running && nextObjectIndex >= beatmapObjects.length && notes.length === 0) {
      finishChart();
    }
  }

  function pressScreen() {
    if (!running || paused || dead) {
      return;
    }

    ensureAudio();
    startBgm();
    stage.classList.add("is-tapped");
    window.setTimeout(() => stage.classList.remove("is-tapped"), 140);

    const note = nearestNote();

    if (!note) {
      showJudgement("MISS", "miss");
      combo = 0;
      updateHud();
      return;
    }

    const quality = Math.abs(gameTimeMs() - note.hitTime) <= perfectWindowMs ? "perfect" : "good";
    scoreNote(note, quality);
  }

  function nearestNote() {
    const elapsed = gameTimeMs();
    let best = null;
    let bestDistance = Infinity;
    let bestY = -Infinity;

    notes.forEach((note) => {
      if (note.scored || !note.element.isConnected) {
        return;
      }

      const distance = Math.abs(elapsed - note.hitTime);

      if (distance > goodWindowMs) {
        return;
      }

      const noteY = Number.isFinite(note.y) ? note.y : -Infinity;
      if (noteY > bestY + 0.5 || (Math.abs(noteY - bestY) <= 0.5 && distance < bestDistance)) {
        best = note;
        bestDistance = distance;
        bestY = noteY;
      }
    });

    return best;
  }

  function scoreNote(note, quality) {
    if (note.scored) {
      return;
    }

    note.scored = true;
    playHitSound(quality);
    pulseBeat(quality);
    createHitEffect(note, quality);
    note.element.classList.add("is-scored");
    note.element.remove();
    notes = notes.filter((item) => item !== note);
    combo += 1;
    maxCombo = Math.max(maxCombo, combo);
    score += quality === "perfect" ? 125 : 85;
    if (score >= targetScore) {
      score = Math.max(score, targetScore);
      stage.classList.add("is-success");
    }
    updateHud();
    showCombo();
    showJudgement(quality === "perfect" ? "PERFECT" : "GOOD", quality);
  }

  function registerMiss(note) {
    if (note && note.scored) {
      return;
    }

    if (note) {
      note.scored = true;
      note.element.classList.add("is-missed");
    }

    combo = 0;
    misses += 1;
    showJudgement(`MISS ${misses}/${maxMisses}`, "miss");
    updateHud();

    if (misses >= maxMisses) {
      if (score >= targetScore) {
        clearGame();
      } else {
        dieGame();
      }
    }
  }

  function createHitEffect(note, quality) {
    const stageWidth = stage.clientWidth;
    const hitY = stage.clientHeight * hitLineRatio;
    const laneWidth = stageWidth / 4;
    const xBase = note.lane * laneWidth;
    const centerX = xBase + laneWidth / 2;
    const yBase = hitY;
    const burst = document.createElement("span");
    const beam = document.createElement("span");
    const laneFlash = document.createElement("span");

    burst.className = `phigros-burst ${quality}`;
    beam.className = `phigros-beam ${quality}`;
    laneFlash.className = `lane-flash ${quality}`;
    burst.style.left = `${centerX}px`;
    burst.style.top = `${yBase}px`;
    beam.style.left = `${centerX}px`;
    beam.style.top = `${yBase}px`;
    laneFlash.style.left = `${xBase}px`;
    stage.appendChild(laneFlash);
    stage.appendChild(beam);
    stage.appendChild(burst);
    window.setTimeout(() => {
      burst.remove();
      beam.remove();
      laneFlash.remove();
    }, 380);

    const shardCount = reducedHitEffects ? (quality === "perfect" ? 5 : 4) : (quality === "perfect" ? 9 : 6);
    for (let i = 0; i < shardCount; i += 1) {
      const shard = document.createElement("span");
      shard.className = `note-shard phigros-shard ${quality}`;
      const angle = Math.random() * Math.PI * 2;
      const distance = 22 + Math.random() * (quality === "perfect" ? 56 : 36);
      const x = centerX + (Math.random() - 0.5) * 18;
      const y = yBase + (Math.random() - 0.5) * 12;
      shard.style.left = `${x}px`;
      shard.style.top = `${y}px`;
      shard.style.setProperty("--sx", `${Math.cos(angle) * distance}px`);
      shard.style.setProperty("--sy", `${Math.sin(angle) * distance}px`);
      shard.style.setProperty("--rot", `${(Math.random() - 0.5) * 120}deg`);
      stage.appendChild(shard);
      window.setTimeout(() => shard.remove(), 380);
    }
  }

  function updateHud() {
    scoreLabel.textContent = `分数 ${score}/8000`;
    comboLabel.textContent = `COMBO ${combo}`;
  }

  function showJudgement(text, quality) {
    judgement.textContent = text;
    judgement.className = `judgement is-visible ${quality}`;
    window.clearTimeout(judgement.timer);
    judgement.timer = window.setTimeout(() => {
      judgement.classList.remove("is-visible");
    }, 520);
  }

  function showCombo() {
    comboLabel.classList.add("is-visible");
    window.clearTimeout(comboLabel.timer);
    comboLabel.timer = window.setTimeout(() => {
      comboLabel.classList.remove("is-visible");
    }, 520);
  }

  function dieGame() {
    dead = true;
    running = false;
    paused = false;
    stopBgm();
    window.cancelAnimationFrame(rafId);
    stage.classList.add("is-dead");
    deathPanel.classList.add("is-visible");
    pauseButton.textContent = "暂停";
    showJudgement("DEAD", "miss");
  }

  function finishChart() {
    if (score >= targetScore) {
      clearGame();
      return;
    }

    dieGame();
  }

  function clearGame() {
    running = false;
    dead = false;
    levelCompleted = true;
    stopBgm();
    window.cancelAnimationFrame(rafId);
    markMainLevelComplete();
    updateHud();
    showJudgement("SUCCESS", "perfect");
    clearScore.textContent = `得分 ${score}`;
    clearCombo.textContent = `最高 COMBO ${maxCombo}`;
    stage.classList.add("is-success", "is-clear");
    clearPanel.classList.add("is-visible");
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

  function currentFallSpeed(elapsed = gameTimeMs()) {
    const accel = elapsed / 85000 + score / 8500;
    return baseSpeed * Math.min(3.1, 1 + accel * speedAccel);
  }

  function noteLeadTimeMs() {
    const hitY = stage.clientHeight * hitLineRatio;
    return ((hitY + tapHeight + 18) / currentFallSpeed()) * 1000;
  }

  function ensureAudio() {
    if (!window.AudioContext && !window.webkitAudioContext) {
      return false;
    }

    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioContextClass();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.2;
      masterGain.connect(audioContext.destination);
    }

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    return audioContext.state !== "suspended";
  }

  function playHitSound(quality) {
    ensureAudio();
    if (!audioContext || !masterGain) {
      return;
    }

    const now = audioContext.currentTime;
    const duration = quality === "perfect" ? 0.32 : 0.24;
    const noiseBuffer = getCymbalBuffer(quality, duration);
    const noise = audioContext.createBufferSource();
    const highpass = audioContext.createBiquadFilter();
    const bandpass = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();

    noise.buffer = noiseBuffer;
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(quality === "perfect" ? 5200 : 4500, now);
    highpass.Q.setValueAtTime(0.8, now);
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(quality === "perfect" ? 9800 : 8200, now);
    bandpass.Q.setValueAtTime(1.4, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(quality === "perfect" ? 0.408 : 0.288, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(highpass);
    highpass.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(masterGain);
    noise.start(now);
    noise.stop(now + duration);

    [6200, 7850, 11200].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const ringGain = audioContext.createGain();

      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(frequency, now);
      ringGain.gain.setValueAtTime(0.0001, now);
      ringGain.gain.exponentialRampToValueAtTime((quality === "perfect" ? 0.054 : 0.0336) / (index + 1), now + 0.004);
      ringGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1 + index * 0.035);
      oscillator.connect(ringGain);
      ringGain.connect(masterGain);
      oscillator.start(now);
      oscillator.stop(now + 0.14 + index * 0.035);
    });
  }

  function getCymbalBuffer(quality, duration) {
    const key = quality === "perfect" ? "perfect" : "good";
    if (cymbalBuffers[key]) {
      return cymbalBuffers[key];
    }

    const noiseLength = Math.max(1, Math.floor(audioContext.sampleRate * duration));
    const noiseBuffer = audioContext.createBuffer(1, noiseLength, audioContext.sampleRate);
    const data = noiseBuffer.getChannelData(0);

    for (let i = 0; i < noiseLength; i += 1) {
      const envelope = 1 - i / noiseLength;
      data[i] = (Math.random() * 2 - 1) * envelope;
    }

    cymbalBuffers[key] = noiseBuffer;
    return noiseBuffer;
  }

  async function startBgm() {
    ensureAudio();
    ensureBgm();
    if (!bgmAudio || paused || dead) {
      return false;
    }

    if (usingFallbackClock && running && startTime > 0) {
      const elapsed = Math.max(0, performance.now() - startTime);
      bgmAudio.currentTime = (elapsed + audioStartOffsetMs) / 1000;
      usingFallbackClock = false;
    }

    try {
      await bgmAudio.play();
      return true;
    } catch (error) {
      return false;
    }
  }

  function stopBgm() {
    if (bgmAudio) {
      bgmAudio.pause();
    }
  }

  function stopBgmForExit() {
    stopBgm();
    if (bgmAudio) {
      bgmAudio.currentTime = audioStartOffsetMs / 1000;
    }
  }

  function ensureBgm() {
    if (bgmAudio || !window.RHYTHM_BGM_URL) {
      return;
    }

    bgmAudio = new Audio(window.RHYTHM_BGM_URL);
    bgmAudio.loop = true;
    bgmAudio.volume = 0.42;
    bgmAudio.preload = "auto";
    bgmAudio.load();
  }

  function resetBgm() {
    ensureBgm();
    if (bgmAudio) {
      bgmAudio.pause();
      bgmAudio.currentTime = audioStartOffsetMs / 1000;
    }
  }

  function gameTimeMs() {
    if (pendingBgmStartAt) {
      const remaining = pendingBgmStartAt - performance.now();
      if (remaining > 0) {
        return -remaining;
      }

      pendingBgmStartAt = 0;
      if (running && !paused && !dead) {
        startBgm();
      }
    }

    if (bgmAudio && !bgmAudio.paused) {
      return Math.max(0, bgmAudio.currentTime * 1000 - audioStartOffsetMs);
    }

    usingFallbackClock = Boolean(running && bgmAudio);
    return Math.max(0, performance.now() - startTime);
  }

  async function loadBeatmap() {
    if (window.RHYTHM_BEATMAP) {
      const data = window.RHYTHM_BEATMAP;
      beatmapObjects = Array.isArray(data.objects) ? data.objects : [];
      chartStartDelayMs = Math.max(0, Number(data.startDelayMs || 0));
      audioStartOffsetMs = Math.max(0, Number(data.audioStartOffsetMs || 0));
      if (beatmapObjects.length === 0) {
        beatmapObjects = createFallbackBeatmap();
        chartStartDelayMs = 0;
        audioStartOffsetMs = 0;
      }
      return;
    }

    if (!window.RHYTHM_BEATMAP_URL) {
      beatmapObjects = createFallbackBeatmap();
      chartStartDelayMs = 0;
      audioStartOffsetMs = 0;
      return;
    }

    try {
      const response = await fetch(window.RHYTHM_BEATMAP_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`beatmap ${response.status}`);
      }
      const data = await response.json();
      beatmapObjects = Array.isArray(data.objects) ? data.objects : [];
      chartStartDelayMs = Math.max(0, Number(data.startDelayMs || 0));
      audioStartOffsetMs = Math.max(0, Number(data.audioStartOffsetMs || 0));
      if (beatmapObjects.length === 0) {
        beatmapObjects = createFallbackBeatmap();
        chartStartDelayMs = 0;
        audioStartOffsetMs = 0;
      }
    } catch (error) {
      beatmapObjects = createFallbackBeatmap();
      chartStartDelayMs = 0;
      audioStartOffsetMs = 0;
    }
  }

  function createFallbackBeatmap() {
    const lanes = [0, 2, 1, 3, 0, 2, 3, 1, 0, 2, 1, 3, 2, 0, 3, 1];
    const objects = [];

    for (let i = 0; i < 260; i += 1) {
      objects.push({
        time: 725 + i * 500,
        lane: lanes[i % lanes.length]
      });
    }

    return objects;
  }

  function pulseBeat(quality) {
    if (!stage.animate) {
      stage.classList.remove("is-beat", "is-perfect-beat");
      stage.classList.add(quality === "perfect" ? "is-perfect-beat" : "is-beat");
      window.setTimeout(() => {
        stage.classList.remove("is-beat", "is-perfect-beat");
      }, 160);
      return;
    }

    if (beatAnimation) {
      beatAnimation.cancel();
    }

    const glow = quality === "perfect" ? "rgba(255, 207, 90," : "rgba(113, 208, 161,";
    beatAnimation = stage.animate([
      { boxShadow: `inset 0 0 16px ${glow} 0.2)`, transform: "scale(1)" },
      { boxShadow: `inset 0 0 34px ${glow} 0.48)`, transform: quality === "perfect" ? "scale(1.006)" : "translateX(-2px)" },
      { boxShadow: `inset 0 0 16px ${glow} 0.2)`, transform: "scale(1)" }
    ], {
      duration: 160,
      easing: "ease-out"
    });
  }

  restartButton.addEventListener("click", (event) => {
    event.preventDefault();
    ensureAudio();
    restartRhythmGame();
  });

  pauseButton.addEventListener("click", (event) => {
    event.preventDefault();
    ensureAudio();
    togglePause();
  });

  deathRestart.addEventListener("click", (event) => {
    event.preventDefault();
    ensureAudio();
    restartRhythmGame();
  });

  clearContinue.addEventListener("click", (event) => {
    event.preventDefault();
    if (levelCompleted) {
      markMainLevelComplete();
    }
    stopBgmForExit();
    window.location.href = window.RHYTHM_NEXT_URL || "/level1/next";
  });

  clearRestart.addEventListener("click", (event) => {
    event.preventDefault();
    ensureAudio();
    restartRhythmGame();
  });

  if (clearHome) {
    clearHome.addEventListener("click", (event) => {
      event.preventDefault();
      if (levelCompleted) {
        markMainLevelComplete();
      }
      stopBgmForExit();
      window.location.href = "/";
    });
  }

  startButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    ensureAudio();
    startGame();
  });

  stage.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) {
      return;
    }

    event.preventDefault();

    if (running && !paused && !dead) {
      pressScreen();
      return;
    }

    advanceTutorial();
  });

  document.addEventListener("pointerdown", () => {
    ensureAudio();
    window.setTimeout(() => {
      if (running && !paused && !dead) {
        startBgm();
      }
    }, 0);
  }, { once: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopBgmForExit();
    }
  });

  window.addEventListener("pagehide", stopBgmForExit);
  window.addEventListener("beforeunload", stopBgmForExit);
})();
