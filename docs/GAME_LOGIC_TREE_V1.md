# 余烬校园 · 游戏逻辑树 v1（设计支柱与工程映射）

> 核心总纲：`L1 的每个动作` → 经过 `A 行动系统` → 产生 `W8 噪音` → 触发 `C 僵尸反应` → 造成 `P4 伤病` → 影响 `L2 返程` → 服务 `B 基地` 与 `L5 世界`。

## 1. 模块映射
- **事件总线与 A1–A6 行动状态机**：`src/ember/logic-tree.js`（`GameEventBus`、`ACTIVITY_DEFS`、`ActivityRunner`、`runGoldenSimulation`）
- **核心生存模拟（W1–W8 / P3–P7 / C1–C6 / M1）**：`src/ember/pz-survival.js`（难度参数 `getDifficultyMods`、三大职业背景 `SURVIVOR_CLASSES`、8 发弹匣换弹、昼夜潜行与手电暴露、流血与围攻致死）
- **交互调度与可中断长行动队列**：`src/ember/app.js`（`search`、`unlock`、`bandage`、`craft`、`barricade` 均走带时长、周期噪音、威胁打断与进度保留的统一行动队列）

## 2. 反模式守则
1. 任何非观察类动作禁止瞬间完成，必须具备时长、噪音半径与威胁中断点。
2. 难度档位必须真实改变伤害、感知、饥渴消耗、夜色暗度与永久死亡规则，禁止空标签。
3. 调试工具（12 场景跳转、引擎 TRI、全局变量）默认对普通玩家隐藏，仅 `?debug=1` 或开发者开关启用。
4. 交付前必须通过全量单元测试 + 固定种子金样模拟 + 无 stub 浏览器烟测。
