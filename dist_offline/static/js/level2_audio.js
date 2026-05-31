/* ===== 简单音效管理器 audioManager =====
 * 用法：
 *   audioManager.playSound("点击物品");   // 播放短音效（可快速重复）
 *   audioManager.loopSound("小车驾驶");   // 循环播放背景音
 *   audioManager.stopSound("小车驾驶");   // 停止某个循环音
 *   audioManager.playOnce("完成通关");    // 整个生命周期只播放一次
 *   audioManager.unlock();                 // 首次用户手势后解锁自动播放
 *
 * 所有音效文件位于主项目后端 ../static/assets/level2/voice/<名称>.wav
 */
window.audioManager = (function () {
  "use strict";

  const BASE = "../static/assets/level2/voice/";
  const VOLUME = 0.7;
  const POOL_SIZE = 4; // 每种短音效的并发实例数，避免快速点击爆音/截断

  const pools = new Map();   // name -> { items: HTMLAudioElement[], idx }
  const loops = new Map();   // name -> HTMLAudioElement
  const loopWanted = new Set(); // 当前“应处于循环播放”状态的背景音名字
  const playedOnce = new Set();
  let unlocked = false;
  let muted = false;

  // 从 localStorage 恢复静音偏好
  try {
    muted = localStorage.getItem("audio.muted") === "1";
  } catch (e) { /* 忽略 */ }

  function srcFor(name) {
    return BASE + encodeURIComponent(name) + ".wav";
  }

  function makeAudio(name, loop) {
    const audio = new Audio(srcFor(name));
    audio.preload = "auto";
    audio.loop = !!loop;
    audio.volume = VOLUME;
    return audio;
  }

  // 短音效：用一个小对象池轮流播放，避免同一元素被打断
  function playSound(name) {
    if (muted) return;
    let pool = pools.get(name);
    if (!pool) {
      const items = [];
      for (let i = 0; i < POOL_SIZE; i++) {
        items.push(makeAudio(name, false));
      }
      pool = { items, idx: 0 };
      pools.set(name, pool);
    }
    const audio = pool.items[pool.idx];
    pool.idx = (pool.idx + 1) % pool.items.length;
    try {
      audio.currentTime = 0;
    } catch (e) { /* 忽略 */ }
    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => { /* 自动播放被拦截时静默失败 */ });
    }
  }

  // 整个页面生命周期内只播放一次
  function playOnce(name) {
    if (playedOnce.has(name)) {
      return;
    }
    playedOnce.add(name);
    playSound(name);
  }

  // 循环背景音：开始（如已在播则不重复）
  function loopSound(name) {
    let audio = loops.get(name);
    if (!audio) {
      audio = makeAudio(name, true);
      loops.set(name, audio);
    }
    loopWanted.add(name); // 标记为“应播放”
    if (muted) return;    // 静音时不实际出声，解除静音后会恢复
    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => { /* 自动播放被拦截时静默失败 */ });
    }
  }

  // 停止循环背景音并回到开头
  function stopSound(name) {
    loopWanted.delete(name);
    const audio = loops.get(name);
    if (!audio) {
      return;
    }
    audio.pause();
    try {
      audio.currentTime = 0;
    } catch (e) { /* 忽略 */ }
  }

  // 暂停循环音（保留进度与“应播放”标记，可 resume）
  function pauseSound(name) {
    const audio = loops.get(name);
    if (audio) {
      audio.pause();
    }
  }

  // 首次用户手势后解锁浏览器自动播放限制
  function unlock() {
    if (unlocked) {
      return;
    }
    unlocked = true;
    // 用一个静音播放再暂停来“解锁”音频上下文
    try {
      const a = makeAudio("点击物品", false);
      a.volume = 0;
      const p = a.play();
      if (p && typeof p.then === "function") {
        p.then(() => { a.pause(); a.currentTime = 0; }).catch(() => {});
      }
    } catch (e) { /* 忽略 */ }
  }

  // ===== 静音控制 =====
  function setMuted(value) {
    muted = !!value;
    try {
      localStorage.setItem("audio.muted", muted ? "1" : "0");
    } catch (e) { /* 忽略 */ }
    if (muted) {
      // 立即静音所有正在循环的背景音
      loops.forEach((audio) => audio.pause());
    } else {
      // 解除静音：仅恢复仍应播放的循环音
      loopWanted.forEach((name) => {
        const audio = loops.get(name);
        if (!audio) return;
        const p = audio.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      });
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  return {
    playSound,
    playOnce,
    loopSound,
    stopSound,
    pauseSound,
    unlock,
    setMuted,
    toggleMute,
    isMuted,
  };
})();

/* ===== 静音按钮 + 全局按钮点击音效 ===== */
(function () {
  "use strict";
  const am = window.audioManager;
  if (!am) return;

  function init() {
    // 1) 注入静音按钮（右下角浮动）
    let btn = document.getElementById("muteButton");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "muteButton";
      btn.type = "button";
      btn.className = "mute-button";
      document.body.appendChild(btn);
    }
    const syncLabel = () => {
      const m = am.isMuted();
      btn.textContent = m ? "🔇" : "🔊";
      btn.setAttribute("aria-label", m ? "开启声音" : "关闭声音");
      btn.classList.toggle("is-muted", m);
    };
    syncLabel();
    btn.addEventListener("click", () => {
      am.unlock();
      const nowMuted = am.toggleMute();
      syncLabel();
      // 解除静音时给个反馈音；静音时不出声
      if (!nowMuted) am.playSound("切换界面");
    });

    // 2) 全局：任何 UI 按钮/链接点击都播放“切换界面”音效
    //    排除：静音按钮自身、找物场景里的物品热点（.item，它们播放“点击物品”）
    document.addEventListener(
      "click",
      (event) => {
        const target = event.target.closest(
          "button, a, .paper-btn, [role='button']"
        );
        if (!target) return;
        if (target.id === "muteButton") return;
        if (target.classList.contains("item")) return;
        am.unlock();
        am.playSound("切换界面");
      },
      true // 捕获阶段，确保即使其他处理器 stopPropagation 也能先响一声
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
