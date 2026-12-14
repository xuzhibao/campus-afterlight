# AGENTS.md — 《余烬校园》项目总控规范与工程宪法（v3.0）

- **适用仓库 / 分支**：`xuzhibao/campus-afterlight` → `dot/ember-campus`
- **唯一入口**：`index.html` → `src/ember/app.js`
- **规范优先级**：`AGENTS.md` > `docs/gameplay_master_spec.md`（v3.0）> `ui_design.md` > 历史代码与旧文档。任何历史模块或旧文档与本文件冲突时，以本文件裁决为准。

---

## 1. 品类锁定、核心支柱与永久剔除项

### 1.1 唯一品类定义
本项目锁定为：**基于石家庄学院南校区（R277）真实空间拓扑的 2.5D 俯视角近未来末日科幻 RTS + 英雄直控 + 模块化创意建造 + MCP 协议 AI 共存沙盒**。

- **核心公式**：`宏观 RTS 占点建网` + `一键切换英雄直控破局` + `成品蓝图 / 3槽位插拔改装` + `MCP 同权 AI 副官与对手`。
- **世界观锚点**：2042 年「静默坍缩」后，可编程建材衰变为发光半晶态物质**余烬（Ember）**。石家庄学院南校区地下综合实验中心整合为**校核灯塔**，玩家在**维生力场 / 工业超载 / 广域信标**三向算力通道间动态权衡，推进三幕战役（孤岛残响 → 裂痕与合流 → 余烬重构）与四终局（铁幕堡垒 / 自由电台 / 共生温室 / 薪火公社）。

### 1.2 四大设计支柱
1. **宏观与直控无缝咬合**：`Tab` / `Space` 零延迟切换宏观指挥态与英雄直控态；切入直控后，后方小队与防线沿既定指令自主运转，同时保留 `F1/F2/F3` 快捷小队协同。
2. **低摩擦模块化创造**：建筑与装置统一由 `BlueprintSpec = [Chassis] + [Trigger] + [Effect] + [Delivery]` 定义；开局提供即插即用的成品标准蓝图，进阶通过替换 1–3 个功能槽位引发战术质变。
3. **空间真实与战损留痕**：寻路、视线、输电、声波折射与四元素相变均运行于 R277 真实校园坐标与导航网格；战役中建起的防线、电网与战损持久化留存。
4. **人机同源公平博弈**：MCP AI 与真人共享完全一致的三态战争迷雾裁切、资源账本、冷却与 `CommandQueue` 校验规则。

### 1.3 永久剔除清单（Out-of-Scope）
以下历史玩法已正式废止，严禁以任何形式重新引入或做兼容挂载：
- **PZ 丧尸生存**：6 部位流血/骨折/感染、饥渴/疲劳/体温/恐慌 Moodle、手电潜行尸潮、3 次重伤永久删档。
- **MUD-RPG 挂机**：50 级刷怪、6 品质洗词条/强化、原型研究、16 步行动排程、8 小时离线自动清剿、阿禾挂机商店。
- **独立肉鸽副本**：`/dungeon.html` 5 分钟生存副本及独立结算账本。

---

## 2. 现有代码去留裁决表（`dot/ember-campus`）

重构与日常开发严格按本表切割，严禁向废弃模块追加新功能或桥接代码：

| 处置 | 现有文件 / 资产 | 执行要求 |
| :--- | :--- | :--- |
| **保留复用** | `public/ember-campus/tiled-r277/`、`src/ember/tiled-campus.js` | 保留 R277 地图资产、像素-世界坐标换算、导航网格、`tiledLineClear` 与 `tiledSubcellRoute`。 |
| **保留复用** | `art/watch-kit/stamps.mjs`、`src/ember/icons.json`、原始模型与卫星图 | 保留像素印版图标编译管线与原始资产，不删改原始模型与底图。 |
| **借鉴重写** | `src/ember/north-watch.js`、`src/ember/tiled-relay-dispatch.js` | 汲取 `50ms` 定步时钟、命令序列号、视野半径与停电/复联思想，重写为通用 RTS 模拟内核。 |
| **彻底拆解** | `src/ember/app.js`（单体巨石入口） | 拆分为 `core/`（纯逻辑内核 + MCP 适配）、`render/`（Three.js 2.5D 渲染插值）、`ui/`（纯投影界面）三层；`app.js` 仅保留初始化与生命周期协调。 |
| **数据化收敛** | `src/ember/tiled-*.js`（局部建筑与景片硬编码脚本） | 收敛为 `public/ember-campus/maps/<mapId>.json` 声明式配置 + `MapLoader` 通用加载器；**严禁新增单栋建筑或单道具专属 JS**。 |
| **废弃移除** | `src/ember/pz-survival.js`、`campus-recovery.js`、`wound-chart.*`、`logic-tree.js` | 从主循环彻底卸载并归档/移除。 |
| **废弃移除** | `src/mud-engine.js`、`src/rpg-*.js`、`src/ember/rpg-bridge.js`、`schedule-ui.js`、`services-ui.js` | 从主入口剥离；严禁引入 `rpg-desktop.css`、`rpg-classic.css`、`rpg-compact.css`、`rpg-systems-ui.css`。 |
| **废弃移除** | `src/simulation.js`、`src/ember/dungeon-arena.js`、`dungeon.html` | 移出主线范围，不与主线 `WorldState` 耦合。 |

---

## 3. 目标目录分层与核心架构契约

### 3.1 目录分层
```text
public/ember-campus/
├── tiled-r277/                 # R277 原始网格与地形资产
└── data/
    ├── maps/r277_south.json    # 6 大片区、战略节点、可破坏路障、消防栓、结晶、出生点
    ├── factions.json           # 4 大阵营、英雄技能/双天赋、3 基础兵种数值
    ├── blueprints.json         # 底座、触发器、核心效应、传导形态与标准成品蓝图
    └── events.json             # 三幕战役分支事件（含《没有结束的晚自习》）

src/ember/
├── app.js                      # 模块装配、主循环驱动（20Hz 累积步进 + rAF 渲染）
├── core/
│   ├── sim-engine.js           # 确定性定步内核（FIXED_DT = 0.05s，零 DOM/Three.js 依赖）
│   ├── world-state.js          # 唯一根状态树 WorldState（schemaVersion: 3）与不可变快照
│   ├── command-queue.js        # 统一指令队列、权限/资源/距离/冷却校验与错误码返回
│   ├── power-graph.js          # 电网无向图 BFS 连通刷新、超载降频与 5s 断链瘫痪
│   ├── combat-math.js          # 唯一伤害、破盾、掩体减伤与四元素相变纯函数
│   ├── fog-of-war.js           # 三态迷雾（Unexplored / Shroud / Visible）与视线裁剪
│   ├── blueprint-system.js     # 四段式蓝图重算、热改装（4s）与自定义蓝图管理
│   ├── director.js             # 归序局清剿与远行车队动态压力导演
│   ├── mcp-adapter.js          # MCP Resources（迷雾裁切）与 MCP Tools（意图编译为 Command）
│   └── persistence.js          # 会话存读档（运行推进，离线冻结，导入前自动备份）
├── render/                     # 只读 WorldState 快照的 2.5D 像素/Three.js 渲染与插值层
└── ui/                         # 纯投影双态 HUD、蓝图工坊、灯塔面板与 MCP 终端（遵守 ui_design.md）
```

### 3.2 六条不可逾越的工程红线
1. **纯逻辑定步内核**：`core/` 下严禁出现 `window`、`document`、`localStorage` 或 Three.js 对象；逻辑时钟仅由 `SimEngine.step(FIXED_DT)` 推进，确保同种子 + 同指令流完全可复现。
2. **单一真值源（SSOT）**：全部运行态仅存于 `WorldState`；UI、渲染与 MCP 层只消费只读快照，严禁私建平行血量、资源、冷却或独立存档槽。
3. **人机指令同源**：真人键鼠、快捷键、蓝图改装、灯塔分配、AI 副官与敌对 AI 的所有行为均编译为 `Command` 进入 `CommandQueue`，由 `SimEngine` 在同一 tick 内按相同规则校验执行。
4. **公式唯一性**：伤害/破盾、掩体减伤、电网负载、蓝图功耗/造价、视野半径全库仅保留唯一导出函数，UI 预览、内核结算与 MCP 评估强制共用。
5. **MCP 零作弊边界**：`mcp-adapter.js` 必须按 `fogGrid` 物理剥离未可见敌方单位与资源；大模型仅运行于 `0.2Hz–1Hz` 意图层，寻路/避障/开火由 `SimEngine` 本地 20Hz 执行；模型延迟 `> 2000ms` 或断连时无缝回退至本地基础战术状态机。
6. **数据驱动优先**：所有地图战略点、阵营、兵种、蓝图模块、事件均由 JSON 驱动，严禁为单建筑或单炮塔编写硬编码特例逻辑。

---

## 4. 数据契约：`WorldState`、`Command` 与 MCP 协议

### 4.1 唯一根状态树（`WorldState`）
```text
WorldState (schemaVersion: 3)
├── meta         : { matchId, mode: 'mvp'|'campaign'|'skirmish', mapId, seed, tick, paused }
├── beacon       : { ownerFactionId, totalCompute, alloc: { lifeSupport, overdrive, beacon }, cooldownTicks, decayProgress }
├── factions     : Record<FactionId, {
│     type: 'human'|'mcp_ai'|'local_ai', heroEntityId,
│     resources: { powerProduced, powerUsed, scrap, rationsUsed, rationsCap, emberCore },
│     techUnlocked: string[], customBlueprints: Record<BlueprintId, BlueprintSpec>,
│     fogGrid: Uint8Array, diplomacy: Record<FactionId, 'ally'|'neutral'|'hostile'>
│   }>
├── map          : {
│     zones: Record<ZoneId, { ownerFactionId, captureProgress, powered, envState }>,
│     powerGraph: { nodes: PowerNode[], edges: PowerEdge[] },
│     surfaces: SurfacePatch[] // water / verdant_mat / resin_wall / ember_fog / crater
│   }
├── entities     : {
│     units: Record<EntityId, UnitState>,           // hero / vanguard / engineer / logistics / drone
│     structures: Record<EntityId, StructureState>, // turret / relay / cover / substation / beacon
│     projectiles: ProjectileState[],
│     effects: ActiveFieldEffect[]                  // sonic_wave / arc_chain / laser_refract / holo_decoy
│   }
└── campaign     : { act: 1|2|3, activeEvents: EventState[], choicesMade: Record<EventId, ChoiceId>, endingState }
```

### 4.2 统一指令集（`CommandQueue`）
所有指令结构为 `{ seq, tick, factionId, actorId, type, payload }`，校验失败必须返回结构化结果 `{ ok: false, code, message, missing? }`：

| Command Type | Payload 关键字段 | 核心校验约束 |
| :--- | :--- | :--- |
| `UNIT_ORDER` | `{ unitIds, order: 'move'|'attack_move'|'capture'|'repair'|'follow'|'retreat', targetPos?, targetId?, queue? }` | 校验单位归属、可达路网与目标可见性 |
| `HERO_CONTROL` | `{ moveVec?, aimPos?, castSlot?: 'Q'|'E'|'R'|'Shift', audioMod?: { rms, band, beat } }` | 校验英雄存活、冷却、能耗；`audioMod` 钳制在合法 DPS 上限内 |
| `SQUAD_QUICK_ORDER` | `{ order: 'focus_target'|'follow_hero'|'retreat_safe', targetId? }` | 英雄直控态下 `F1/F2/F3` 快捷小队指令 |
| `BUILD_BLUEPRINT` | `{ blueprintId, pos, rotation, engineerId? }` | 校验建材/余烬核余额、地形可建、工程单位建造距离或自动派工 |
| `MODIFY_BLUEPRINT_SLOT` | `{ targetStructureId?, blueprintId, slot: 'trigger'|'effect'|'delivery', moduleId, saveAs? }` | 工坊保存直接入表；场上改装需派工程单位到场耗时 `4s` |
| `DEMOLISH_STRUCTURE` | `{ structureId }` | 校验归属，拆除或取消建造返还 `75%` 建材并刷新 `powerGraph` |
| `ALLOCATE_BEACON` | `{ lifeSupport, overdrive, beacon }` | 三项均为 `10` 的倍数、总和等于 `totalCompute`、且 `cooldownTicks === 0` |
| `RESOLVE_EVENT` | `{ eventId, choiceId }` | 校验事件处于激活态且未重复结算 |
| `SEND_TEAM_CHAT` | `{ text, targetAgentId? }` | 写入战术日志并转发至同阵营 MCP AI 副官 |

### 4.3 MCP 协议接口清单（`core/mcp-adapter.js`）
- **MCP Resources（只读，强制经 `fogGrid` 裁切）**：
  - `ember://tactical-state/{factionId}`：己方资源、灯塔分配、己方全部单位/建筑、视野内敌方单位/建筑、残影静态建筑快照、激活事件。
  - `ember://blueprints/{factionId}`：已解锁模块、成品与自定义蓝图及 `blueprint-system.js` 算出的造价/功耗。
  - `ember://event-log/{factionId}`：最近 40 条己方可见战况与队友消息。
- **MCP Tools（写操作，全部转译为 `Command` 进队列）**：
  - `dispatch_squad`、`build_blueprint`、`modify_blueprint_slot`、`allocate_beacon`、`set_hero_stance`、`send_team_chat`。
- **副官自然语言闭环**：收到玩家指令 → 读取 `tactical-state` 核对建材与电力缺口 → 若满足条件则调用工具提交合法 `Command`，若缺口则通过 `send_team_chat` 明确回报缺口数值与建议动作。

---

## 5. 核心玩法数值与系统锚点

### 5.1 校核灯塔与四大资源
- **灯塔算力**：初始 `100`（后期 `150`），步进 `10`，切换冷却 `30s`（600 ticks）。
  - `lifeSupport < 20`：补给产出 `-40%`，外围出现余烬辐射侵蚀。
  - `overdrive > 60`：提升全网负载、建造速度与塔盾/攻速，同时大幅提高归序局巡检无人机清剿频率。
  - `beacon > 40`：加速北校区援军与稀有蓝图/外交事件，同时吸引归序局与远行车队定向突袭。
- **四大资源**：
  - **电力（Power）**：瞬时容量制；连线半径 `16m`；`powerUsed > powerProduced` 全网攻速与建造 `-40%`；断链子网 `5s` 后瘫痪停机。
  - **建材（Scrap）**：建造落点扣减，取消/拆除返还 `75%`。
  - **补给（Rations）**：维持小队人口上限，`rationsUsed >= rationsCap` 禁止新招。
  - **余烬核（Ember Core）**：稀缺战略资源，用于高阶模块、灯塔重构与归序局 `120s` 伪装休战协议。

### 5.2 四大阵营、英雄与兵种
| 阵营 | 核心机制与结构弱点 | 英雄与标志技 | 双天赋分支 |
| :--- | :--- | :--- | :--- |
| **铸火联合** | 联网建筑效率 `+30%` 且带自动护盾；断链 `5s` 瘫痪 | **周砺** · 【过载重配】（抽干 `18m` 非核心电，给目标区高盾与 `+50%` 攻速 `8s`） | `铁壁构筑` / `前线机甲` |
| **自由频带** | 声光脉冲经友方中继每次弹射伤害 `+20%`、破盾减速；承伤弱，强信号暴露自身视野 `4s` | **林弦** · 【频谱共振】（预设节拍或合法钳制音频驱动的声光弹射脉冲） | `声场阵列师` / `高频独奏者` |
| **生息公约** | 生息毯上低功耗且缓慢自愈，擅长净化与酸蚀；发育慢，受火/高温伤害 `×1.45` | **苏芩** · 【活体相变】（废墟转生息毯，或积水/粉尘转硬化树脂墙） | `生态培育` / `结晶异化` |
| **守灯公社** | 去中心化防线，低成本快建脚手架掩体与极速撤离；缺重型单体攻坚火力 | **陆遥** · 【守望相助】（庇护区减伤 `35%`，召唤满载补给支援车队） | `后勤枢纽` / `铁血动员` |

- **通用三兵种**：`Vanguard`（护卫：正面交火与占点）、`Engineer`（工程：拉电网、建造/维修/4s 现场改装、拆路障）、`Logistics`（运输：回运建材补给、前线补盾、撤离重伤）。
- **英雄重整**：血量归零进入 `25s` 战地撤离重整（可耗补给加速），于最近通电枢纽重部署。
- **第三方势力**：**归序局**响应 `overdrive` 与高耗能热值清剿；**远行车队**常态交易军工模块，南门防线完整度 `< 40%` 或 `beacon >= 50` 时可能突袭灯塔。

### 5.3 蓝图、战斗、视野与四元素相变
- **非自动触发器修正**：蓝图选用非自动触发器（声波共振 / 电网过载 / 英雄技能同步）时，基础功耗 `-20%`、单次威力 `+35%`。
- **伤害与护盾公式（唯一纯函数 `resolveDamage`）**：先扣 `shield`（声波/EMP 对护盾 `1.6×`），溢出按 `max(1, Overflow * 100 / (100 + max(0, Armor - Penetration)))` 扣 `hp`；掩体后步兵享 `30%` 正面远程减伤（环形声波、抛射越障、折射激光无视正面掩体）。
- **三态迷雾视野**：英雄 `22m`、小队 `15m`、已通电中继/防御建筑 `18m`，统一经 `tiledLineClear` 建筑墙体遮挡裁剪。
- **四元素确定性相变**：`水 + 电 → 通电麻痹 1.8s`｜`水 + 热 → 8m 浓雾 12s（断视线）`｜`水/粉尘 + 余烬 → 硬化结晶掩体（HP 300 / 30s）`｜`余烬/生息毯 + 热 → 范围过载爆燃并清毯`。

### 5.4 R277 校园 6 大战略片区（JSON 注册）
南门广场（开阔机动/车队停靠）、教学楼走廊（狭窄扼守/声波与折光）、配电枢纽（中路电力咽喉）、南生活区宿舍群（密集巷战）、操场盆地（露天资源与大型阵列）、校核灯塔核心区（高台终局控制）。

---

## 6. MVP 垂直切片与四阶段重构路线

未通过当前阶段验收门禁前，严禁横向扩充下一阶段内容：

1. **Stage 1（清障与内核立骨）**：归档/移除第 2 节废弃模块（PZ/MUD/RPG/独立副本及硬编码 `tiled-*.js`）；建立无 DOM `SimEngine`（20Hz）、`WorldState`、`CommandQueue`、`powerGraph`、`fogGrid` 与 `MapLoader`。
2. **Stage 2（MVP 最小可玩闭环）**：
   - 地图：R277 核心 3 区切片（南门广场 + 教学楼走廊 + 配电枢纽），全 JSON 注册。
   - 对抗：铸火联合（周砺） vs 自由频带（林弦），各含 1 英雄 + 3 基础兵种。
   - 闭环：宏观 RTS 调度 + `Tab`/`Space` 英雄直控 + 电网通断瘫痪 + 声波中继弹射 + 3 套标准蓝图（炮塔 / 中继桩 / 移动掩体）× 2 槽位热改装（触发器 + 传导）+ 1 个分支事件《没有结束的晚自习》。
   - 界面：按 `ui_design.md` 落地双态 HUD、四态按钮与蓝图改装台。
3. **Stage 3（MCP AI 与会话持久化）**：接入 1 个经 `mcp-adapter.js` 运行的 AI 副官或对手（严格受迷雾与资源规则约束，完成自然语言防务闭环）；落地会话存读档（运行推进、离线冻结、导入前自动备份、断线本地 AI 接管）。
4. **Stage 4（全校区扩张与三幕战役）**：扩展至全南校区 6 片区，接入生息公约（苏芩）、守灯公社（陆遥）、归序局、远行车队、四元素相变与三幕四终局。

---

## 7. Agent 研发工作流、环境禁令与验收门禁

### 7.1 标准研发闭环
1. **查契约**：动手前核对本文件与 `ui_design.md`，确认涉及的 `WorldState` 字段、`Command` 类型与 JSON 配置表。
2. **先内核后表现**：先在 `core/` 完成纯逻辑实现与确定性单元测试（直接驱动 `SimEngine.step()` 与 `CommandQueue`），再接入 `render/` 与 `ui/` 投影。
3. **不越界修改**：单次任务仅修改目标模块及对应测试/配置，不顺手重写无关文件。

### 7.2 仓库操作硬禁令
- **严禁安装或使用 `ui-ux-pro-max` 技能**（已移除）。
- **严禁清空既有构建输出目录**：执行构建必须附加 `--emptyOutDir false`。
- **严禁读写真实用户个人存档**：所有自动化测试与浏览器冒烟必须使用隔离存储键与独立浏览器上下文。
- **严禁伪造测试**：单测与金样仿真必须走真实 `SimEngine.step()` 与 `CommandQueue`；不得用编译通过、源码审查或手写概率假模拟替代运行验收。

### 7.3 合并前必跑门禁
```sh
npm test
npm run build -- --emptyOutDir false
```
- 改动 `art/watch-kit/stamps.mjs` 或图标映射时，额外执行：
  ```sh
  node scripts/print-watch-stamps.mjs --check
  node --test tests/watch-stamps.test.js
  ```
- 改动 `ui/` 或 `render/` 时，必须通过 `ui_design.md` 第 7 节规定的多分辨率无 Stub 浏览器冒烟验收（`1920×1080`、`1280×720`、`854×480` 及 `<=720px`）。
