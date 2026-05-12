---
name: rhythm-game
description: |
  创建基于 Canvas 的节奏方块小游戏。适用场景：用户要求制作音游、
  下落式方块游戏、12通道消除游戏。特性：持续下落方块、鼠标悬停
  尾部消除、连击计分、config 参数化配置、30 方块通关制。
  包含本项目的所有经验教训（避免静止方块、避免 cursor:none、
  避免 window.load 时序问题）。
---

# 节奏方块游戏 — 开发 Skill

## 核心需求模板

当用户提出以下需求时使用此技能：
- 音游 / 节奏游戏 / 下落式方块
- X 轴分 N 个通道 + 虚线分隔
- 方块从随机通道掉落
- 鼠标交互消除方块
- 需要配置文件参数化

## 架构决策（经验教训）

### 1. 方块必须持续下落
❌ **错误做法**：方块落地后静止，等玩家去追尾部
✅ **正确做法**：方块以 `fallSpeed` (110-250 px/s) 持续向下移动，玩家追着消除

```javascript
// 在 update(dt) 中每帧执行
block.y += fallSpeed * dt;  // 持续下落
```

### 2. 不要隐藏鼠标光标
❌ **错误做法**：`cursor: none` + 自定义 Canvas 光标
✅ **正确做法**：保留系统默认光标

### 3. 不要依赖 window.load 事件
❌ **错误做法**：`window.addEventListener('load', () => { init(); })`
✅ **正确做法**：`<script>` 放在 `</body>` 前，直接调用初始化代码

```html
<script>
  resize();
  restartGame();
  requestAnimationFrame(gameLoop);
</script>
```

### 4. 外链 JS 必须有兜底
❌ **错误做法**：`<script src="config.js"></script>` 然后直接使用 CONFIG
✅ **正确做法**：检测是否加载成功，提供默认值

```javascript
var CFG = (typeof CONFIG !== 'undefined') ? CONFIG : { /* 默认值 */ };
```

### 5. 颜色处理函数必须幂等
❌ **错误做法**：`lightenColor(lightenColor(hex, 0.3), 0.2)` — 第二次调用输入是 rgb 格式
✅ **正确做法**：`lightenColor` 同时支持 hex 和 rgb 输入，或始终从原始 hex 计算

```javascript
function lightenColor(color, amount) {
  if (color.charAt(0) !== '#') { /* 解析 rgb */ }
  else { /* 解析 hex */ }
  // 统一返回 rgb(r,g,b)
}
```

### 6. 交互方式：悬停而非点击
- 用 `mousemove` 跟踪坐标，在 `update()` 中检测是否在尾部区域内
- 悬停时持续缩小方块 (`shrinkSpeed * dt`)
- 离开尾部时用宽限计时器 (`hoverGraceTimer`) 避免立即断连击

## 标准项目结构

```
project/
├── rhythm-game.html    # 主游戏文件（CSS + JS 内联）
├── config.js           # 可调参数配置
└── .claude/skills/     # 此 skill 文件
```

## 核心参数 (config.js)

```javascript
const CONFIG = {
  lanes: 12,              // 通道数
  totalBlocks: 30,        // 总方块数（通关条件）
  minBlockHeight: 80,     // 方块最小高度 px
  maxBlockHeightRatio: 0.35, // 最大高度比例
  blockWidthRatio: 0.72,  // 宽度比例
  tailRatio: 0.28,        // 尾部占比
  shrinkSpeed: 220,       // 悬停缩小速度 px/s
  fallSpeed: 110,         // 下落速度 px/s（随进度递增）
  fallSpeedMax: 250,      // 最大下落速度
  fallSpeedStep: 4,       // 每消除一个的速度增量
  depthStep: 20,          // 方块递进步长
  comboTimeout: 900,      // 连击超时 ms
  baseScorePerSecond: 120,// 基础每秒得分
  clearBonus: 300,        // 消除奖励分
  laneDividerColor: 'rgba(160, 190, 220, 0.35)',
  backgroundColor: '#f5f0e8',
  laneColors: [ /* 12 色 */ ]
};
```

## 游戏状态机

```
游戏启动 → 方块生成 → [方块持续下落]
                           ↓
              鼠标悬停尾部 → 方块缩小 + 计分 + 连击
                           ↓
              方块高度 ≤ min → 消除 → 下一方块
                           ↓
              方块触底 → 游戏结束
                           ↓
              消除 30 个 → 通关
```

## 关键渲染点

- 米白色背景 `#f5f0e8` + 微弱水平参考线
- 12 条浅蓝色虚线分隔通道 `setLineDash([4, 16])`
- 方块主体渐变 + 尾部高亮（悬停时更亮）
- 粒子爆炸 + 浮动文字特效
- 圆角矩形 `roundRect` 自定义路径

## 已知陷阱

| 问题 | 症状 | 修复 |
|------|------|------|
| `cursor: none` | 鼠标消失 | 删除此行 |
| `window.load` 未触发 | 完全没有方块 | 直接在 script 末尾调用 init |
| `lightenColor(rgb)` | Canvas 渲染空白 | 函数支持两种格式 |
| 方块静止不动 | 用户说"鼠标不断往上移" | 改为持续下落 `b.y += fallSpeed * dt` |
| 外链 JS 加载失败 | CONFIG undefined | 添加 `typeof CONFIG !== 'undefined'` 检查 |
