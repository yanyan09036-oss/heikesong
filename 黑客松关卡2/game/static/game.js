/* ===== 水彩公路 · 第一视角伪3D开车 ===== */
(() => {
  "use strict";

  const canvas = document.getElementById("road");
  const ctx = canvas.getContext("2d");
  const wrap = document.getElementById("game-wrap");

  // HUD
  const elDistance = document.getElementById("distance");
  const elSpeed = document.getElementById("speed");
  const elScore = document.getElementById("score");
  const elCoins = document.getElementById("coins");
  const elLives = document.getElementById("lives");

  // 界面
  const startScreen = document.getElementById("start-screen");
  const overScreen = document.getElementById("over-screen");
  const startBtn = document.getElementById("start-btn");
  const restartBtn = document.getElementById("restart-btn");
  const saveBtn = document.getElementById("save-btn");
  const nameInput = document.getElementById("name-input");
  const elOverTitle = document.getElementById("over-title");
  const elOverReason = document.getElementById("over-reason");
  const elFinalDist = document.getElementById("final-distance");
  const elFinalScore = document.getElementById("final-score");
  const elFinalCoins = document.getElementById("final-coins");
  const leaderboard = document.getElementById("leaderboard");
  const boardPreview = document.getElementById("board-preview");

  function markMainLevelComplete() {
    const key = "old-star-voyage-progress";
    try {
      const current = JSON.parse(localStorage.getItem(key) || "{}");
      const completed = { ...(current.completed || {}) };
      const unlocked = { ...(current.unlocked || {}) };
      completed["2"] = true;
      unlocked["1"] = true;
      unlocked["2"] = true;
      unlocked["3"] = true;
      const highestUnlockedLevel = Math.max(Number(current.highestUnlockedLevel) || 1, 3);
      localStorage.setItem(key, JSON.stringify({ completed, unlocked, highestUnlockedLevel }));
    } catch (error) {
      void error;
    }
  }

  // ===== 画布尺寸 =====
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  // ===== 道路参数 =====
  const ROAD_W = 2200;        // 路面半宽（世界单位）
  const SEG_LEN = 200;        // 每段长度
  const DRAW_DIST = 160;      // 渲染段数
  const CAM_H = 1100;         // 摄像机高度
  const CAM_DEPTH = 0.84;     // 视距（fov）
  const CENTER = 0.5;         // 地平线水平位置
  const MAX_SPEED = SEG_LEN * 60; // 最高速度（单位/秒）
  const ACCEL = MAX_SPEED / 4.2;
  const BRAKE = -MAX_SPEED / 2.0;
  const DECEL = -MAX_SPEED / 5.5;
  const OFFROAD_DECEL = -MAX_SPEED / 1.6;
  const CENTRIFUGAL = 0.32;   // 离心力

  let segments = [];
  let trackLength = 0;
  let finishZ = 0;            // 终点在赛道上的纵向位置
  const FINISH_SEG = 1000;    // 终点所在段（到这里即闯关成功）

  // ===== 水彩调色板（两种交替色带做出手绘笔触感） =====
  const COLORS = {
    light: {
      road: "#7a6c60", grass: "#8a9656", rumble: "#e9dcc0",
      lane: "#efe5cc", grassEdge: "#7d894c",
    },
    dark: {
      road: "#716357", grass: "#7e8a4d", rumble: "#cdbfa6",
      lane: "rgba(0,0,0,0)", grassEdge: "#6f7b43",
    },
  };

  function rndItem(arr) { return arr[(Math.random() * arr.length) | 0]; }

  // 路边装饰：树丛、花、路标
  const PROPS = ["tree", "tree", "bush", "rock", "flower"];

  function buildTrack() {
    segments = [];
    const total = 1600;
    // 先全部建直线段
    for (let i = 0; i < total; i++) {
      segments.push({
        index: i,
        curve: 0,
        hill: 0,
        props: [],
        cars: [],
        coin: null,
      });
    }
    // 叠加随机弯道和坡度
    let i = 0;
    while (i < total - 30) {
      const flat = 18 + ((Math.random() * 26) | 0);
      i += flat;
      if (i >= total - 30) break;
      const len = 22 + ((Math.random() * 40) | 0);
      const dir = Math.random() < 0.5 ? -1 : 1;
      const strength = (1.6 + Math.random() * 3.2) * dir;
      const hillAmp = (Math.random() < 0.4 ? 1 : 0) * (Math.random() * 70 - 18);
      for (let k = 0; k < len && i + k < total; k++) {
        const t = k / len;
        const ease = Math.sin(t * Math.PI); // 平滑进出弯
        segments[i + k].curve = strength * ease;
        segments[i + k].hill = hillAmp * ease;
      }
      i += len;
    }

    // 放置路边装饰
    for (let s = 6; s < total; s += 1) {
      if (Math.random() < 0.5) {
        const side = Math.random() < 0.5 ? -1 : 1;
        segments[s].props.push({
          type: rndItem(PROPS),
          side,
          offset: 1.25 + Math.random() * 2.4, // 距路中心（以ROAD_W为单位）
          scale: 0.8 + Math.random() * 0.9,
        });
      }
    }

    // 计算每段的世界Y（用于上下坡）
    let y = 0;
    for (let s = 0; s < total; s++) {
      segments[s].p1 = { world: { y: y } };
      y += segments[s].hill;
      segments[s].p2 = { world: { y: y } };
    }

    trackLength = total * SEG_LEN;
    // 终点：在 FINISH_SEG 段处。给终点前后几段拉平，方便冲线
    finishZ = FINISH_SEG * SEG_LEN;
    for (let s = FINISH_SEG - 4; s <= FINISH_SEG + 4 && s < total; s++) {
      if (s >= 0) { segments[s].curve = 0; }
    }
  }

  // ===== 游戏状态 =====
  const state = {
    running: false,
    position: 0,     // 沿赛道的纵向位置
    playerX: 0,      // 横向位置：-1(左草地) .. +1(右草地)，|x|<=1 在路上
    speed: 0,
    distance: 0,
    score: 0,
    coinCount: 0,    // 已吃到的金币数
    lives: 3,
    invuln: 0,       // 受击后无敌时间
    lean: 0,         // 小车转向时的视觉倾斜 -1..1
    bob: 0,          // 颠簸相位
    lastTime: 0,
    spawnCooldown: 0,
  };

  // 障碍车与金币：用沿赛道的位置管理
  let traffic = [];  // { z, x, w, speed, hue }
  let coins = [];    // { z, x, taken }

  function resetGame() {
    buildTrack();
    state.running = true;
    state.position = 0;
    state.playerX = 0;
    state.speed = 0;
    state.distance = 0;
    state.score = 0;
    state.coinCount = 0;
    state.lives = 3;
    state.invuln = 0;
    state.lean = 0;
    state.bob = 0;
    state.spawnCooldown = 1.2;
    traffic = [];
    coins = [];
    renderLives();
    updateHUD();
  }

  // ===== 输入 =====
  const keys = { left: false, right: false, up: false, down: false };
  window.addEventListener("keydown", (e) => {
    switch (e.key) {
      case "ArrowLeft": case "a": case "A": keys.left = true; break;
      case "ArrowRight": case "d": case "D": keys.right = true; break;
      case "ArrowUp": case "w": case "W": keys.up = true; break;
      case "ArrowDown": case "s": case "S": keys.down = true; break;
      default: return;
    }
    e.preventDefault();
  }, { passive: false });
  window.addEventListener("keyup", (e) => {
    switch (e.key) {
      case "ArrowLeft": case "a": case "A": keys.left = false; break;
      case "ArrowRight": case "d": case "D": keys.right = false; break;
      case "ArrowUp": case "w": case "W": keys.up = false; break;
      case "ArrowDown": case "s": case "S": keys.down = false; break;
    }
  });

  // 触控：左侧点按=左转，右侧点按=右转并自动给油
  const touchLeft = document.getElementById("touch-left");
  const touchRight = document.getElementById("touch-right");
  function bindTouch(el, onDown, onUp) {
    el.addEventListener("touchstart", (e) => { e.preventDefault(); onDown(); }, { passive: false });
    el.addEventListener("touchend", (e) => { e.preventDefault(); onUp(); }, { passive: false });
    el.addEventListener("touchcancel", () => { onUp(); });
  }
  bindTouch(touchLeft,
    () => { keys.left = true; keys.up = true; },
    () => { keys.left = false; keys.up = false; });
  bindTouch(touchRight,
    () => { keys.right = true; keys.up = true; },
    () => { keys.right = false; keys.up = false; });

  // ===== 生成障碍与金币 =====
  const CAR_HUES = ["#a8412f", "#3f6f73", "#c08a2e", "#6f7b3e", "#7c4a8d"];
  function spawnAhead() {
    const aheadZ = state.position + (DRAW_DIST - 8) * SEG_LEN;
    if (Math.random() < 0.7) {
      // 障碍车：只停在左/右车道，不挡中线（lane 取 -1 或 +1）
      const lane = Math.random() < 0.5 ? -1 : 1;
      traffic.push({
        z: aheadZ + Math.random() * SEG_LEN * 6,
        x: lane * 0.55,
        w: 0.5,
        speed: state.speed * (0.15 + Math.random() * 0.25),
        hue: rndItem(CAR_HUES),
      });
    } else {
      // 单个金币（不再成串），可出现在任意车道
      const lane = (Math.random() * 3 | 0) - 1;
      coins.push({
        z: aheadZ + Math.random() * SEG_LEN * 4,
        x: lane * 0.55,
        taken: false,
      });
    }
  }

  // ===== 工具 =====
  function segAt(z) {
    const idx = Math.floor(z / SEG_LEN) % segments.length;
    return segments[(idx + segments.length) % segments.length];
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // 投影：把世界坐标(x横向, y高度, z纵向相对摄像机)投到屏幕
  function project(p, camX, camY, camZ) {
    const dz = Math.max(p.z - camZ, 1);
    const scale = CAM_DEPTH / dz;
    p.scale = scale;
    p.screenX = Math.round(W / 2 + scale * (p.x - camX) * W / 2);
    p.screenY = Math.round(H / 2 - scale * (p.y - camY) * H / 2);
    p.screenW = Math.round(scale * ROAD_W * W / 2);
    return p;
  }

  // ===== 物理更新 =====
  function update(dt) {
    const seg = segAt(state.position);
    const speedPct = state.speed / MAX_SPEED;
    const prevPosition = state.position;

    // 转向
    const steer = dt * 2.4 * speedPct;
    let steerInput = 0;
    if (keys.left) { state.playerX -= steer; steerInput -= 1; }
    if (keys.right) { state.playerX += steer; steerInput += 1; }

    // 弯道离心力
    state.playerX -= dt * speedPct * seg.curve * CENTRIFUGAL;

    // 小车视觉倾斜（朝转向方向缓动）+ 行驶颠簸
    const targetLean = steerInput - speedPct * seg.curve * 0.15;
    state.lean += (clamp(targetLean, -1, 1) - state.lean) * Math.min(dt * 8, 1);
    state.bob += dt * (4 + speedPct * 16);

    // 油门 / 刹车 / 滑行
    if (keys.up) state.speed += ACCEL * dt;
    else if (keys.down) state.speed += BRAKE * dt;
    else state.speed += DECEL * dt;

    // 冲出路面：直接结束游戏
    if (Math.abs(state.playerX) > 1.05) {
      crash("冲出了路面");
      return;
    }
    state.speed = clamp(state.speed, 0, MAX_SPEED);
    state.playerX = clamp(state.playerX, -2.2, 2.2);

    // 前进
    state.position += state.speed * dt;
    state.distance += state.speed * dt / 100;
    state.score += state.speed * dt / 200;

    // 到达终点：闯关成功（不再死循环）
    if (state.position >= finishZ) {
      state.position = finishZ;
      win();
      return;
    }

    // 受击无敌倒计时
    if (state.invuln > 0) state.invuln -= dt;

    // 生成（只在终点前一段距离内生成，临近终点不再刷车）
    state.spawnCooldown -= dt;
    if (
      state.spawnCooldown <= 0 &&
      state.speed > MAX_SPEED * 0.15 &&
      state.position < finishZ - 14 * SEG_LEN
    ) {
      spawnAhead();
      state.spawnCooldown = 0.7 + Math.random() * 0.8;
    }

    updateEntities(dt, prevPosition);
    updateHUD();
  }

  // 障碍车前移、碰撞检测、金币拾取、清理远处对象
  function updateEntities(dt, prevPosition) {
    const pZ = state.position;
    const pX = state.playerX;

    for (const c of traffic) {
      c.z += c.speed * dt;
      const rel = c.z - pZ;
      // 进入碰撞窗口：撞到任意小车立即结束
      if (rel > -SEG_LEN * 0.6 && rel < SEG_LEN * 0.9) {
        if (Math.abs(c.x - pX) < 0.5) {
          crash("撞上了前方的车");
          return;
        }
      }
    }

    for (const coin of coins) {
      if (coin.taken) continue;
      // 玩家本帧从 prevPosition 前进到 pZ。只要金币的 z 落在这段路程内（含两端余量），
      // 且横向距离够近，就算吃到——即使高速单帧跨过、或在弯道上也不会漏吃。
      const lo = Math.min(prevPosition, pZ) - SEG_LEN * 0.8;
      const hi = Math.max(prevPosition, pZ) + SEG_LEN * 0.8;
      const inForwardSpan = coin.z >= lo && coin.z <= hi;
      if (inForwardSpan && Math.abs(coin.x - pX) < 0.8) {
        coin.taken = true;            // 标记已吃，下面会立刻从数组中过滤掉（不再渲染）
        state.coinCount += 1;
        state.score += 50;
        if (window.audioManager) audioManager.playSound("点击物品");
      }
    }

    // 清理：吃掉的金币立即移除；落在摄像机后面较远的也移除
    traffic = traffic.filter((c) => c.z - pZ > -SEG_LEN * 20 && c.z - pZ < DRAW_DIST * SEG_LEN * 1.4);
    coins = coins.filter((c) => !c.taken && c.z - pZ > -SEG_LEN * 12 && c.z - pZ < DRAW_DIST * SEG_LEN * 1.4);
  }

  // 撞车：直接结束游戏（reason 说明失败原因）
  function crash(reason) {
    if (!state.running) return;
    state.lives = 0;
    renderLives();
    wrap.classList.add("hit");
    setTimeout(() => wrap.classList.remove("hit"), 320);
    if (navigator.vibrate) navigator.vibrate(200);
    endGame(false, reason || "游戏失败");
  }

  // 到达终点：闯关成功
  function win() {
    if (!state.running) return;
    endGame(true);
  }

  // ===== 渲染 =====
  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, "#cfe3df");
    g.addColorStop(0.6, "#e3ead2");
    g.addColorStop(1, "#f0e6cf");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 水彩太阳光晕
    const sun = ctx.createRadialGradient(W * 0.7, H * 0.22, 8, W * 0.7, H * 0.22, H * 0.4);
    sun.addColorStop(0, "rgba(247,224,178,0.85)");
    sun.addColorStop(1, "rgba(247,224,178,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);

    // 远山（两层）
    drawHills(H * 0.52, "#b8c2a0", 0.0008);
    drawHills(H * 0.56, "#a4b08c", 0.0013);
  }

  function drawHills(baseY, color, freq) {
    const off = state.position * freq;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= W; x += 24) {
      const y = baseY - 26 * Math.sin(x * 0.012 + off) - 14 * Math.sin(x * 0.03 + off * 1.7);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
  }

  // 主道路扫描线渲染
  function renderRoad() {
    const baseSeg = segAt(state.position);
    const basePercent = (state.position % SEG_LEN) / SEG_LEN;
    const camZ = state.position;
    const camY = CAM_H + baseSeg.p1.world.y;

    let maxY = H;            // 裁剪：避免覆盖已绘制更近的山
    let x = 0;               // 累积横向偏移（弯道）
    let dx = -(baseSeg.curve * basePercent);

    const startIdx = Math.floor(state.position / SEG_LEN);

    // 收集本帧每段的屏幕信息，供精灵绘制使用
    const projected = [];

    for (let n = 0; n < DRAW_DIST; n++) {
      const idx = (startIdx + n) % segments.length;
      const seg = segments[idx];

      const p1y = seg.p1.world.y;
      const p2y = seg.p2.world.y;
      const z1 = (startIdx + n) * SEG_LEN;
      const z2 = (startIdx + n + 1) * SEG_LEN;

      const pa = project({ x: x, y: p1y, z: z1 }, state.playerX * ROAD_W, camY, camZ);
      x += dx;
      dx += seg.curve;
      const pb = project({ x: x, y: p2y, z: z2 }, state.playerX * ROAD_W, camY, camZ);

      projected[n] = { seg, pa, pb, idx };

      if (pb.screenY >= maxY || pb.scale <= 0) continue;

      const palette = ((startIdx + n) >> 1) % 2 ? COLORS.dark : COLORS.light;
      drawSegment(pa, pb, palette);

      // 终点线：在 FINISH_SEG 段画黑白格旗带
      if (startIdx + n === FINISH_SEG) {
        drawFinishLine(pa, pb);
      }
      maxY = pb.screenY;
    }

    return { projected, startIdx, camY, camZ };
  }

  function fillQuad(x1, y1, w1, x2, y2, w2, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1);
    ctx.lineTo(x1 + w1, y1);
    ctx.lineTo(x2 + w2, y2);
    ctx.lineTo(x2 - w2, y2);
    ctx.closePath();
    ctx.fill();
  }

  function drawSegment(pa, pb, c) {
    const y1 = pa.screenY, y2 = pb.screenY;
    const x1 = pa.screenX, x2 = pb.screenX;
    const w1 = pa.screenW, w2 = pb.screenW;

    // 草地（铺满该段高度）
    ctx.fillStyle = c.grass;
    ctx.fillRect(0, y2, W, y1 - y2 + 1);

    // 路肩 rumble
    const rw1 = w1 * 1.12, rw2 = w2 * 1.12;
    fillQuad(x1, y1, rw1, x2, y2, rw2, c.rumble);
    // 路面
    fillQuad(x1, y1, w1, x2, y2, w2, c.road);
    // 中线虚线
    if (c.lane !== "rgba(0,0,0,0)") {
      const lw1 = Math.max(w1 * 0.018, 0.6), lw2 = Math.max(w2 * 0.018, 0.6);
      fillQuad(x1, y1, lw1, x2, y2, lw2, c.lane);
    }
  }

  // 终点线：在该段路面上画黑白棋盘格旗带
  function drawFinishLine(pa, pb) {
    const x1 = pa.screenX, y1 = pa.screenY, w1 = pa.screenW;
    const x2 = pb.screenX, y2 = pb.screenY, w2 = pb.screenW;
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      const t1 = i / cols, t2 = (i + 1) / cols;
      const ax1 = (x1 - w1) + 2 * w1 * t1, ax2 = (x1 - w1) + 2 * w1 * t2;
      const bx1 = (x2 - w2) + 2 * w2 * t1, bx2 = (x2 - w2) + 2 * w2 * t2;
      ctx.fillStyle = i % 2 === 0 ? "#2b2b2b" : "#f4f0e6";
      ctx.beginPath();
      ctx.moveTo(ax1, y1);
      ctx.lineTo(ax2, y1);
      ctx.lineTo(bx2, y2);
      ctx.lineTo(bx1, y2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ===== 精灵（路边装饰、障碍车、金币）：从远到近绘制 =====
  function renderSprites(info) {
    const { projected, startIdx, camY, camZ } = info;

    // 为快速查 z->屏幕，建立按段索引的投影表
    function projForZ(z) {
      const n = Math.floor((z - startIdx * SEG_LEN) / SEG_LEN);
      if (n < 1 || n >= DRAW_DIST) return null;
      const pr = projected[n];
      if (!pr || pr.pb.scale <= 0) return null;
      return pr;
    }

    // 远→近，保证近处遮挡远处
    for (let n = DRAW_DIST - 1; n >= 1; n--) {
      const pr = projected[n];
      if (!pr || pr.pb.scale <= 0) continue;
      const seg = pr.seg;
      const baseX = pr.pb.screenX;
      const baseY = pr.pb.screenY;
      const roadW = pr.pb.screenW;
      const scale = pr.pb.scale;

      // 路边装饰
      for (const prop of seg.props) {
        const sx = baseX + prop.side * roadW * prop.offset;
        drawProp(prop.type, sx, baseY, scale * prop.scale);
      }
    }

    // 障碍车
    const ordered = traffic.slice().sort((a, b) => b.z - a.z);
    for (const car of ordered) {
      const pr = projForZ(car.z);
      if (!pr) continue;
      const sx = pr.pb.screenX + car.x * pr.pb.screenW;
      const sy = pr.pb.screenY;
      drawCar(sx, sy, pr.pb.scale, car.hue);
    }

    // 金币
    const coinsOrdered = coins.slice().sort((a, b) => b.z - a.z);
    for (const coin of coinsOrdered) {
      if (coin.taken) continue;
      const pr = projForZ(coin.z);
      if (!pr) continue;
      const sx = pr.pb.screenX + coin.x * pr.pb.screenW;
      const sy = pr.pb.screenY;
      drawCoin(sx, sy, pr.pb.scale);
    }
  }

  function drawProp(type, x, groundY, scale) {
    const s = scale * H * 1.1;
    if (s < 2) return;
    ctx.save();
    if (type === "tree") {
      const h = s * 2.2, w = s * 1.4;
      ctx.fillStyle = "#6b4a30";
      ctx.fillRect(x - w * 0.08, groundY - h * 0.35, w * 0.16, h * 0.35);
      ctx.fillStyle = "#6f7b3e";
      blob(x, groundY - h * 0.55, w * 0.7, h * 0.55);
      ctx.fillStyle = "#7d894c";
      blob(x - w * 0.18, groundY - h * 0.7, w * 0.42, h * 0.36);
    } else if (type === "bush") {
      ctx.fillStyle = "#7d894c";
      blob(x, groundY - s * 0.4, s * 0.7, s * 0.4);
    } else if (type === "rock") {
      ctx.fillStyle = "#9a8e7c";
      blob(x, groundY - s * 0.22, s * 0.5, s * 0.26);
    } else if (type === "flower") {
      ctx.fillStyle = "#6f7b3e";
      ctx.fillRect(x - s * 0.02, groundY - s * 0.3, s * 0.04, s * 0.3);
      ctx.fillStyle = "#c8533c";
      blob(x, groundY - s * 0.34, s * 0.12, s * 0.1);
    }
    ctx.restore();
  }

  function blob(cx, cy, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 障碍车：从背后看到的简化水彩小车
  function drawCar(cx, groundY, scale, hue) {
    const w = scale * ROAD_W * (W / 2) * 0.5;
    if (w < 6) return;
    drawCarBody(cx, groundY, w, hue, 0);
  }

  // 通用的"车尾视角"水彩小车：圆胖车身 + 后窗 + 双尾灯 + 两侧轮子
  // tilt: 视觉左右倾斜（仅玩家车用），单位弧度
  function drawCarBody(cx, groundY, w, hue, tilt) {
    const h = w * 0.78;
    ctx.save();
    ctx.translate(cx, groundY);
    if (tilt) ctx.rotate(tilt);

    // 地面阴影
    ctx.fillStyle = "rgba(58,42,28,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.62, h * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    const left = -w / 2, top = -h;
    const dark = shade(hue, -22);
    const light = shade(hue, 16);

    // 轮子（露在车身两侧下方）
    ctx.fillStyle = "#3a2a1c";
    const tireW = w * 0.2, tireH = h * 0.26, tireY = -tireH * 0.75;
    roundRect(left - w * 0.02, tireY, tireW, tireH, tireW * 0.4); ctx.fill();
    roundRect(left + w - tireW + w * 0.02, tireY, tireW, tireH, tireW * 0.4); ctx.fill();
    // 轮毂
    ctx.fillStyle = "#e9dcc0";
    ctx.beginPath(); ctx.ellipse(left + tireW * 0.5 - w * 0.02, tireY + tireH * 0.5, tireW * 0.22, tireH * 0.22, 0, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(left + w - tireW * 0.5 + w * 0.02, tireY + tireH * 0.5, tireW * 0.22, tireH * 0.22, 0, 0, 6.3); ctx.fill();

    // 下半车身（保险杠 + 车尾）
    ctx.fillStyle = hue;
    roundRect(left, top + h * 0.46, w, h * 0.5, w * 0.16); ctx.fill();
    // 车顶/上舱
    ctx.fillStyle = dark;
    roundRect(left + w * 0.13, top, w * 0.74, h * 0.56, w * 0.14); ctx.fill();
    // 后挡风玻璃
    ctx.fillStyle = "#cfe0dc";
    roundRect(left + w * 0.2, top + h * 0.08, w * 0.6, h * 0.3, w * 0.07); ctx.fill();
    // 玻璃高光
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    roundRect(left + w * 0.24, top + h * 0.11, w * 0.22, h * 0.2, w * 0.05); ctx.fill();
    // 车身高光（水彩留白）
    ctx.fillStyle = light;
    roundRect(left + w * 0.08, top + h * 0.5, w * 0.84, h * 0.12, w * 0.06); ctx.fill();
    // 尾灯
    ctx.fillStyle = "#d83a28";
    roundRect(left + w * 0.05, top + h * 0.6, w * 0.16, h * 0.16, w * 0.04); ctx.fill();
    roundRect(left + w * 0.79, top + h * 0.6, w * 0.16, h * 0.16, w * 0.04); ctx.fill();
    // 牌照
    ctx.fillStyle = "#e9dcc0";
    roundRect(left + w * 0.38, top + h * 0.74, w * 0.24, h * 0.12, w * 0.02); ctx.fill();

    // 手绘描边
    ctx.strokeStyle = "rgba(58,42,28,0.7)";
    ctx.lineWidth = Math.max(w * 0.025, 1.4);
    roundRect(left, top + h * 0.46, w, h * 0.5, w * 0.16); ctx.stroke();
    roundRect(left + w * 0.13, top, w * 0.74, h * 0.56, w * 0.14); ctx.stroke();

    ctx.restore();
  }

  // 玩家小车：固定在画面下方中央，随转向轻微左右移动与倾斜
  function drawPlayerCar() {
    const baseW = Math.min(W * 0.26, 340);
    const bob = Math.sin(state.bob) * baseW * 0.006 * (state.speed / MAX_SPEED);
    const cx = W / 2 + state.lean * baseW * 0.18;
    const groundY = H * 0.9 + bob;
    const tilt = state.lean * 0.06;
    // 受击/结束时闪一下不画，制造碰撞感由 wrap.hit 负责
    drawCarBody(cx, groundY, baseW, "#b5402f", tilt);
  }

  function drawCoin(cx, groundY, scale) {
    const r = scale * ROAD_W * (W / 2) * 0.12;
    if (r < 3) return;
    const cy = groundY - r * 2.4;
    ctx.save();
    ctx.fillStyle = "#e8b94b";
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.7, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4d27a";
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.4, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(124,80,20,0.7)";
    ctx.lineWidth = Math.max(scale * 500, 1);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.7, r, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // ===== HUD =====
  function updateHUD() {
    elDistance.textContent = Math.floor(state.distance);
    elSpeed.textContent = Math.floor((state.speed / MAX_SPEED) * 180);
    elScore.textContent = Math.floor(state.score);
    if (elCoins) elCoins.textContent = state.coinCount;
  }

  function renderLives() {
    // 撞车即结束，不再显示生命；保留容器以备扩展
    elLives.innerHTML = "";
  }

  // ===== 主循环 =====
  function frame(now) {
    if (!state.running) return;
    if (!state.lastTime) state.lastTime = now;
    let dt = (now - state.lastTime) / 1000;
    state.lastTime = now;
    if (dt > 0.05) dt = 0.05; // 防止卡顿后大跳

    update(dt);

    drawSky();
    const info = renderRoad();
    renderSprites(info);
    drawPlayerCar();

    requestAnimationFrame(frame);
  }

  function startLoop() {
    state.lastTime = 0;
    requestAnimationFrame(frame);
  }

  // ===== 游戏开始/结束 =====
  function startGame() {
    resetGame();
    startScreen.classList.add("hidden");
    overScreen.classList.add("hidden");
    // 进入驾驶阶段：循环播放行驶音
    if (window.audioManager) {
      audioManager.unlock();
      audioManager.loopSound("小车驾驶");
    }
    startLoop();
  }

  function endGame(isWin, reason) {
    state.running = false;
    if (isWin) {
      markMainLevelComplete();
    }
    // 结束：停止行驶音，播放结束音
    if (window.audioManager) {
      audioManager.stopSound("小车驾驶");
      audioManager.playSound("小车游戏结束");
    }
    // 标题：到达终点显示“开车达人”，撞车显示“游戏结束”
    if (elOverTitle) {
      elOverTitle.textContent = isWin ? "🏆 开车达人" : "游戏结束";
    }
    // 失败原因：仅失败时显示（如“撞上了前方的车”“冲出了路面”）
    if (elOverReason) {
      if (isWin) {
        elOverReason.textContent = "成功抵达终点！";
      } else {
        elOverReason.textContent = "失败原因：" + (reason || "游戏失败");
      }
    }
    elFinalDist.textContent = Math.floor(state.distance);
    elFinalScore.textContent = Math.floor(state.score);
    if (elFinalCoins) elFinalCoins.textContent = state.coinCount;
    overScreen.classList.remove("hidden");
    saveBtn.disabled = false;
    saveBtn.textContent = "上榜";
    loadLeaderboard(leaderboard, null);
  }

  // ===== 排行榜（Flask 后端） =====
  async function loadLeaderboard(container, myScore) {
    container.innerHTML = '<div class="lb-empty">加载中…</div>';
    try {
      const res = await fetch("/level2/api/scores");
      const data = await res.json();
      renderBoard(container, data, myScore);
    } catch (e) {
      container.innerHTML = '<div class="lb-empty">排行榜暂不可用</div>';
    }
  }

  function renderBoard(container, data, myScore) {
    if (!data || !data.length) {
      container.innerHTML = '<div class="board-title">排行榜</div><div class="lb-empty">还没有记录，快来抢第一</div>';
      return;
    }
    let html = '<div class="board-title">排行榜 · 前十</div>';
    data.forEach((row, i) => {
      const me = (myScore !== null && row.score === myScore) ? " me" : "";
      html += `<div class="lb-row${me}"><span class="lb-rank">${i + 1}</span>` +
              `<span class="lb-name">${escapeHTML(row.name)}</span>` +
              `<span class="lb-score">${row.score}</span></div>`;
    });
    container.innerHTML = html;
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (m) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]
    ));
  }

  async function submitScore() {
    const name = (nameInput.value || "玩家").trim() || "玩家";
    const score = Math.floor(state.score);
    saveBtn.disabled = true;
    saveBtn.textContent = "已上榜";
    try {
      const res = await fetch("/level2/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, score }),
      });
      const data = await res.json();
      renderBoard(leaderboard, data.scores, score);
    } catch (e) {
      saveBtn.disabled = false;
      saveBtn.textContent = "重试";
    }
  }

  // ===== 事件绑定 =====
  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);
  saveBtn.addEventListener("click", submitScore);
  nameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitScore();
  });

  // 首屏预览排行榜
  loadLeaderboard(boardPreview, null);

  // 衔接标语：仅在“通过找到小车进入”时显示一次；点返回等其他情况不显示
  (function handleConnectorBanner() {
    const banner = document.getElementById("connector-banner");
    if (!banner) return;
    let show = false;
    try {
      show = sessionStorage.getItem("carGame.showIntro") === "1";
      if (show) sessionStorage.removeItem("carGame.showIntro");
    } catch (e) { /* 忽略 */ }
    if (!show) {
      banner.remove(); // 不是刚进入游戏，直接移除标语
    }
  })();

  // 离开页面（返回找物 / 关闭 / 切后台）时停止行驶音
  window.addEventListener("pagehide", () => {
    if (window.audioManager) audioManager.stopSound("小车驾驶");
  });
  document.addEventListener("visibilitychange", () => {
    if (!window.audioManager) return;
    if (document.hidden) {
      audioManager.pauseSound("小车驾驶");
    } else if (state.running) {
      // 切回前台且仍在驾驶中：恢复行驶音
      audioManager.loopSound("小车驾驶");
    }
  });

  // 画个静态预览背景
  drawSky();
})();
