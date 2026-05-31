# 第二关联调接入说明

本文档用于给后续接入或替换第二关的同学快速理解当前项目边界。当前目标不是重写玩法，而是明确首页、进度、音频、第二关、第三关之间的职责。

## 当前状态

- 当前仓库根目录下的独立第二关目录 `黑客松关卡2/` 已删除。
- 主项目中仍保留了上一轮接入第二关时留下的入口和路由。
- 因为第二关目录已删除，当前直接访问 `/level2` 会依赖缺失目录，需要新第二关代码补齐或同步调整路由。
- 当前为了方便测试，首页默认解锁到第二关；第三关仍需要第二关完成后解锁。
- 本文档只描述当前联调边界，不代表第二关当前可玩。

## 当前路径和路由定位

`finding/app.py` 顶部仍保留这些第二关路径常量：

```python
LEVEL2_DIR = BASE_DIR.parent / "黑客松关卡2"
LEVEL2_STATIC_DIR = LEVEL2_DIR / "static"
LEVEL2_GAME_STATIC_DIR = LEVEL2_DIR / "game" / "static"
LEVEL2_VOICE_DIR = LEVEL2_DIR / "voice"
LEVEL2_SCORE_FILE = LEVEL2_DIR / "scores.json"
```

当前第二关相关路由：

```text
GET  /level2
GET  /level2/car-game
GET  /level2-static/<path:filename>
GET  /level2-car-static/<path:filename>
GET  /level2-voice/<path:filename>
GET  /level2/api/scores
POST /level2/api/scores
```

注意：这些路由目前会访问已经删除的 `黑客松关卡2/`，所以接手方需要重新提供目录，或把这些常量和路由调整到新的第二关实现。

## 主要文件

### 主项目

- `finding/app.py`
  - Flask 主入口。
  - 当前首页路由是 `/`。
  - 当前仍保留 `/level2`、`/level2/car-game`、`/level2-static`、`/level2-car-static`、`/level2-voice`、`/level2/api/scores` 等第二关相关路由。
  - 这些路由目前指向项目根目录下的 `黑客松关卡2/`。

- `finding/templates/index.html`
  - 首页、第三关、第三关成果页都在这个模板里。
  - 首页通过 `window.HOME_ASSETS.level2Preview` 设置第二关卡片预览。
  - 当前第二关预览图引用根目录文件 `21601c9428f10e4057f40be5a03f8a4b.png`，通过 `/root-asset/...` 访问。

- `finding/static/js/game.js`
  - 当前是主项目大 JS 文件。
  - 包含首页关卡卡片渲染、进度系统、音频系统、第三关玩法、第三关完成动画、第三关成果页逻辑。
  - 第二关首页入口在 `enterLevel(level)` 中：当 `level === 2` 时跳转到 `/level2`。

- `finding/static/css/style.css`
  - 当前是主项目大 CSS 文件。
  - 包含首页、第三关、第三关成果页样式。

### 外部资源

- `music/`
  - 主项目音乐和音效目录。
  - 不建议第二关直接改这里的逻辑。

- `puting/`
  - 第三关组装素材目录。
  - 第二关联调不应修改。

## 当前进度系统

进度保存在浏览器 `localStorage`：

```js
old-star-voyage-progress
```

当前结构：

```js
{
  unlocked: { 1: true, 2: true, 3: false },
  completed: { 1: false, 2: false, 3: false },
  highestUnlockedLevel: 2
}
```

主项目已有统一函数：

```js
completeLevel(level)
resetProgress()
getProgress()
saveProgress(progress)
isLevelUnlocked(progress, level)
```

目前这些函数在 `finding/static/js/game.js` 内。后续整理时可以迁移到独立 `progress.js`，但不要在接入第二关时复制多套进度逻辑。

第二关通关时应调用或等价调用：

```js
completeLevel(2)
```

效果必须是：

- `completed["2"] = true`
- `highestUnlockedLevel >= 3`
- `unlocked["3"] = true`
- 刷新页面后状态仍保留

如果第二关是独立页面，不能直接访问首页页面里的 `completeLevel` 函数，就需要写入同一个 `localStorage` key，并保持同样的数据结构。推荐优先复用或抽出统一进度模块，避免第二关维护另一套不兼容结构。

## 首页职责

首页只负责：

- 显示第一关、第二关、第三关入口
- 显示锁定状态
- 显示已通关状态
- 已解锁时进入对应关卡
- 未解锁时提示先完成上一关
- 根据 `progress` 刷新 UI

首页不应该写第二关玩法细节。

当前第二关入口：

```js
// finding/static/js/game.js
if (level === 2) {
  playSound("click");
  window.location.href = "/level2";
  return;
}
```

如果新第二关入口不是 `/level2`，优先只改这一处和 `finding/app.py` 的对应路由。

## 第二关接入边界

推荐后续新第二关放在独立目录，例如：

```text
level2/
  templates/
  static/
    js/
    css/
    images/
```

或继续使用类似旧结构：

```text
黑客松关卡2/
  templates/
  static/
  game/static/
  voice/
```

如果继续使用当前残留路由，需要满足：

- `finding/app.py` 中 `LEVEL2_DIR` 指向的目录存在。
- `/level2` 能返回第二关入口页面。
- 第二关静态资源通过 `/level2-static/...` 或新的明确前缀访问。
- 第二关内部不要引用 `/static/...` 这种容易和主项目冲突的路径。

第二关对外接口建议：

```js
initLevel2()
startLevel2()
resetLevel2()
destroyLevel2()
```

如果第二关是独立页面，不一定必须挂这些函数到主页面，但必须保证有清晰的“完成”和“返回首页”行为。

第二关完成时：

```js
completeLevel(2)
```

跨页面时的等价写入逻辑应满足：

```js
const key = "old-star-voyage-progress";
const progress = JSON.parse(localStorage.getItem(key) || "{}");
progress.completed = { ...(progress.completed || {}), 2: true };
progress.unlocked = { ...(progress.unlocked || {}), 1: true, 2: true, 3: true };
progress.highestUnlockedLevel = Math.max(Number(progress.highestUnlockedLevel) || 2, 3);
localStorage.setItem(key, JSON.stringify(progress));
```

更推荐的后续整理方式是把 `completeLevel`、`getProgress`、`saveProgress` 从 `game.js` 拆到单独模块，再由首页和第二关共同引用。

第二关返回首页时：

```js
window.location.href = "/";
```

或后续整理出统一页面切换方法后调用：

```js
showHome()
```

## 第三关边界

第三关目前仍在主项目中：

- HTML：`finding/templates/index.html`
- JS：`finding/static/js/game.js`
- CSS：`finding/static/css/style.css`
- 素材：`puting/` 和 `finding/static/images/items/`

第三关完成后在 `showFinalCardsPage()` 中调用：

```js
completeLevel(3)
```

第三关不依赖第二关目录、第二关 DOM、第二关 CSS class 或第二关内部函数。替换第二关时不应该修改第三关逻辑。

## 音频边界

主项目音频系统在 `finding/static/js/game.js` 的 `AudioManager` 中。

当前音频逻辑正常，接入第二关时不要改主音频开关、全局静音、第三关背景音乐逻辑。

如果第二关自带音频系统，建议隔离在第二关目录内，避免覆盖主项目全局变量。更理想的后续整理方向是提供统一音频接口，例如：

```js
playClickSound()
playSuccessSound()
```

但本阶段不要为了接入第二关重写音频系统。

## 当前风险

1. `finding/app.py` 仍引用已删除的 `黑客松关卡2/`，因此 `/level2` 现在会失效。
2. 主 `game.js` 文件过大，首页、进度、音频、第三关混在同一文件中。
3. 第二关入口写死为 `/level2`。
4. 第二关通关如何通知主项目，需要新第二关接入时明确实现。
5. 如果新第二关使用 `/static/...` 资源路径，可能和主项目静态目录冲突。

## 新第二关注入时最少需要改哪里

通常只需要改：

- `finding/app.py`
  - 第二关目录路径
  - 第二关页面路由
  - 第二关静态资源路由

- `finding/static/js/game.js`
  - `enterLevel(2)` 的跳转路径，只有当新入口不叫 `/level2` 时才需要改

- 新第二关自己的文件
  - HTML
  - CSS
  - JS
  - 第二关素材

不应该改：

- 第三关组装逻辑
- 第三关完成动画
- 第三关成果页
- 主音频开关逻辑
- `puting/` 素材
- `music/` 素材
- 首页整体视觉风格

## 给第二关同学的最小交付约定

接手方交付第二关时，至少需要确认：

1. 提供一个明确入口页，可由首页跳转进入。
2. 第二关自己的 HTML、CSS、JS、图片、音频资源路径互相可访问。
3. 通关时写入 `old-star-voyage-progress`，让第二关显示已通关、第三关显示已解锁。
4. 提供返回首页行为，建议回到 `/`。
5. 如果需要排行榜，确认是否继续使用 `/level2/api/scores`；否则删除或替换相关调用前先同步主项目维护方。
6. 第二关代码不要依赖第三关 DOM、第三关 CSS class 或第三关内部变量。

## 联调检查清单

接入新第二关后请检查：

1. 首页第二关卡片可进入。
2. 第二关资源没有 404。
3. 第二关完成后调用 `completeLevel(2)` 或写入同等进度结构。
4. 第二关完成后可以返回 `/` 首页。
5. 返回首页后第二关显示已通关。
6. 返回首页后第三关显示已解锁。
7. 刷新页面后第二关已通关和第三关解锁状态仍保留。
8. 第三关仍能进入。
9. 第三关完成后仍调用 `completeLevel(3)`。
10. 音乐、音效、静音开关不被第二关覆盖。
