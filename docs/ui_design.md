# UI_DESIGN.md — 《余烬校园》UI 工程与视觉约束规范（v3.1 完整执行版）

- **适用分支**：`dot/ember-campus`
- **唯一入口**：`index.html` → `src/ember/app.js`（界面模块位于 `src/ember/ui/`）
- **视觉母题**：**32-bit 废土学院派野战终端（Field Tactical Rig）** — 风化冷灰金属壳体、冲压黄铜铭牌、工业切角、机械角标与像素印版图标 + 高饱和科幻能源发光语义（暖琥珀余烬 `#FF9E2C` / 赛博青 `#2EE6FF` / 生态绿 `#34E89E`），与 R277 精细像素风校园地图在质感上同频融合。
- **配合关系**：与 `AGENTS.md`、`docs/gameplay_master_spec.md`（v3.0）严格对齐。所有旧 PZ 生存 UI（部位伤情图、饥渴盾徽、检伤单）与旧 RPG UI（挂机排程、双容器储物柜、旧 `rpg-*.css`）均已废止。

## 1. 架构与数据流红线

1. **技术栈与入口唯一性**
   - 保持 Three.js + 原生 ES Modules + 原生 CSS，不引入外部前端框架。
   - 严禁向入口引入 `src/rpg-desktop.css`、`src/rpg-classic.css`、`src/rpg-compact.css`、`src/rpg-systems-ui.css` 或任何旧 RPG/PZ 组件树。
2. **单向数据流与零副作用渲染**
   - UI 是 `WorldState` 不可变快照的纯投影，严禁持有资源、血量、护盾、电网负载、蓝图参数或冷却时间的平行真值副本。
   - 一切用户交互（单位调度、英雄技能、蓝图拍下/热改装、校核灯塔算力调整、战役抉择、MCP 副官指令）必须编译为标准 `Command` 推入 `CommandQueue`；严禁在 UI 回调或 `renderHUD()` 中直接改写 `WorldState` 或提前乐观扣费。
   - 蓝图改装预览的功耗、造价、射程与冷却，必须直接调用 `core/blueprint-system.js` 与 `core/combat-math.js` 的唯一导出函数。
3. **DOM 安全与输入隔离**
   - 所有动态文本写入 DOM 必须经 `esc()` 转义或使用 `textContent`，严禁拼接未转义 `innerHTML`。
   - `#hud` 根节点固定 `pointer-events: none`，仅对可交互子容器开启 `pointer-events: auto`。
   - 指针位于 HUD 面板、浮动窗口、右键菜单内，或焦点位于 `<input>` / `<textarea>` / `<select>`（如 AI 副官终端输入框）时，必须拦截点击/滚轮并屏蔽 `WASD`、`Tab`、`Space`、`Q/E/R`、`F1–F3` 等战场快捷键。
4. **World-First 视口预算**
   - 屏幕中央至少 **60%** 视野常态让渡给 `#world` 2.5D 战场画布，默认不弹居中阻断窗口。
   - 常驻 HUD 总屏占比严格控制在 `1920×1080` **≤ 20%**、`1280×720` **≤ 24%**。
5. **视觉禁用清单（Anti-Slop）**
   - 严禁左侧彩条后台卡片标题（统一使用 `.sectionlabel` 冲压铭牌样式）。
   - 严禁大圆角卡片（`border-radius > 3px`，雷达罗盘、圆形节点指示灯与英雄头像环除外）。
   - 严禁在实机战场常驻 HUD 与业务窗口使用 `backdrop-filter: blur(...)`。
   - 严禁彩虹霓虹渐变边框、Unicode Emoji 功能图标、无质感纯平网页表单按钮及占位文本（`TODO`、`[TBD]`、`Lorem Ipsum`）。

## 2. 设计令牌、材质与排版系统

所有样式优先复用 `src/ember/theme.css` `:root` 既有令牌，严禁另建 `--ec-*` 等平行变量体系；新增材质渐变、能源发光语义色与动效时长令牌须先在 `theme.css` `:root` 注册再引用。

### 2.1 色彩与材质令牌（`src/ember/theme.css`）

| 类别 | Token | 色值 / 定义 | 用途约束 |
| :--- | :--- | :--- | :--- |
| 底面（既有） | `--bg` | `#0d110e` | 页面与画布底层底色 |
| 底面（升级） | `--panel` | `linear-gradient(180deg, rgba(28,35,30,0.95), rgba(16,21,17,0.96))` | 浮动 HUD 金属拉丝半透明底 |
| 底面（升级） | `--panel-solid` | `linear-gradient(180deg, #1b221d 0%, #121713 100%)` | 不透明主窗口与蓝图工坊底 |
| 底面（既有） | `--panel-elevated` | `#1e2620` | 悬浮态与抬升模块卡 |
| 底面（既有） | `--panel-recessed` | `#0b100d` | 输入框、仪表槽、滑轨槽、蓝图插槽内凹底 |
| 边框（既有） | `--frame-outer` / `--frame-mid` | `#070a08` / `#465243` | 1px 外暗影描边 / 常规金属边框 |
| 边框（既有） | `--frame-hi` | `rgba(218, 198, 146, 0.42)` | 顶部金属内高光与铆接棱边 |
| 边框（既有） | `--line` / `--line-strong` | `rgba(154,166,142,0.24)` / `rgba(218,176,94,0.68)` | 弱分隔线 / 聚焦窗口强调线 |
| 文字（既有） | `--text` / `--muted` | `#ece8d9` / `#9aa392` | 主正文 / 次级辅助文案（`--muted` 禁用于警报） |
| 金属（既有） | `--brass` | `#d4b475` | 铭牌编号、键位徽标、列标题、焦点框、守灯公社 |
| 余烬发光（v3.0） | `--ember` / `--ember-soft` | `#ff9e2c` / `rgba(255,158,44,0.18)` | 暖琥珀余烬核、工业超载、铸火联合、主推进动作 |
| 赛博发光（v3.0） | `--cyber` / `--cyber-soft` | `#2ee6ff` / `rgba(46,230,255,0.18)` | 电力拓扑线、护盾条、自由频带声波、MCP 终端活跃态 |
| 生态发光（v3.0） | `--bio` / `--bio-soft` | `#34e89e` / `rgba(52,232,158,0.18)` | 维生力场、生息公约、友军血条、通电正常态 |
| 警示（既有） | `--danger` / `--danger-soft` | `#d4483b` / `rgba(212,72,59,0.22)` | 断电瘫痪、电力过载、归序局/敌方警报、拆除 |
| 肌理（既有） | `--noise-bg` / `--hazard-stripe` | 3.5% SVG 噪点 / `-45deg` 低对比度（8%）斜纹 | 仅叠加于金属壳体、窗口标题栏右侧装饰带与档案纸面 |
| 动效（v3.0） | `--t-fast` / `--t-mid` / `--t-bar` | `100ms` / `150ms` / `200ms` | 按钮反馈 / 面板与双态切换 / 刻度条过渡 |

- **对比度底线**：主正文与数值对比度 ≥ 7.0:1，次级说明与禁用原因 ≥ 4.5:1；档案简报类米黄纸面（`#e8d9b3` → `#d3c091`）配深墨字（`#263129`）。
- **高饱和色节制**：`--ember`、`--cyber`、`--bio` 仅用于能源线、状态条、滑轨填充、选中高亮与核心交互节点，严禁大面积铺底。

### 2.2 字体、字号与工业硬件壳体细节（v3.1 质感核心）

- **字体栈**：正文用 `var(--font)`（Noto Sans CJK SC / Microsoft YaHei / PingFang SC）；所有动态数值（电力已用/上限、建材、补给、余烬核、倒计时、HP/护盾、冷却秒数、坐标）必须用 `var(--mono)` + `font-variant-numeric: tabular-nums`。
- **字号阶梯**：封面标题 `clamp(54px, min(7.4vw, 12vh), 148px)`｜资源主读数 `15–18px`｜窗口标题 `13px`｜正文与指令项 `12.5–13px`｜紧凑按钮与标签 `11.5–12px`｜键位徽标与角标 `10–11px`。禁止 `< 9.5px` 可读文字，中文正文 `letter-spacing <= 0.06em`。
- **间距与圆角**：4px 基准栅格；常规控件圆角 `--radius-sm/md: 2px`、`--radius-lg: 3px`。
- **工业切角（`clip-path`）**：`4px`（世界标签、单位铭牌）｜`8px`（浮动窗口 `.win`、`#top-bar`、`#toast`）｜`10–12px`（底部主控甲板 `#command-deck`、封面主卡）。
- **野战硬件壳体规范（消除纯平后台感）**：
  - **三层金属棱边**：所有主 HUD（`#top-bar`、`#command-deck`）与窗口（`.win`）必须具备 `1px` 外黑描边（`--frame-outer`）+ `1px` 金属边框（`--frame-mid`）+ 顶部 `1px` 金属内高光（`inset 0 1px 0 var(--frame-hi)`）与底部 `2px` 压暗阴影（`inset 0 -2px 0 rgba(0,0,0,0.6)`）。
  - **顶部语义识别线与机械角标**：窗口与主控甲板顶部加 `2px–3px` 语义识别色条（灯塔/工坊 `--brass`、MCP 终端 `--cyber`、警报 `--danger`、主控甲板随 `data-faction` 切换）；四角用双层 `linear-gradient` 或伪元素绘制 `8px×2px` 实心 L 型机械角标。
  - **标题栏微装饰**：`.win header` 底面压深一档（`#101511`），右侧铺低透明度工业斜纹（`--hazard-stripe`），标题左侧配 `16×16` Watch-Kit 像素图标，形成野战军工仪器观感。

## 3. DOM 骨架、双态 HUD 布局与响应式矩阵

### 3.1 标准 DOM 节点与状态属性契约
```text
#hud[data-control-mode="macro"|"hero"][data-power-state="ok"|"low"|"overload"][data-faction="ironhearth"|"freeband"|"verdant"|"lamplight"]
├── #hero-vignette                  # 英雄直控态护目镜暗角（pointer-events: none）
├── #top-bar                        # 顶部资源与校核灯塔算力简表（高 44px / 短高 38px）
│   ├── #resource-strip             # 电力 / 建材 / 补给 / 余烬核（分组胶囊槽）
│   └── #beacon-mini                # 维生 / 超载 / 信标实时迷你条 + 展开调节浮层按钮
├── #beacon-popover                 # 灯塔三向算力调节浮层（步进 10 + 30s 冷却）
├── #event-banner                   # 战役分支事件简报卡（如《没有结束的晚自习》）
├── #mcp-terminal                   # 右侧可折叠 AI 副官 MCP 终端与战况日志（宽 320px）
├── #command-deck                   # 底部双态主控甲板（高 <= 164px / 短高 <= 136px）
│   ├── #macro-deck                 # 仅 data-control-mode="macro" 显示
│   │   ├── #tactical-minimap       # 210×160px R277 战术小地图（仪表框 + 方位标 + 电网线）
│   │   ├── #selection-deck         # minmax(320px, 1fr) 选中单位编组卡（内嵌血/盾条）
│   │   └── #action-grid            # 228px 宽 3×3 图标主导指令与蓝图格 + 切入英雄直控键
│   └── #hero-deck                  # 仅 data-control-mode="hero" 显示
│       ├── #hero-status            # 56×56 切角英雄头像框 + HP/护盾/能量 10 段刻度条
│       ├── #hero-skills            # 4 个 64×56px 宽技能槽（Q/E/R/Shift）+ 声谱节拍器
│       └── #squad-quickbar         # F1 集火 / F2 跟随 / F3 撤回（图标+键帽）+ 返回宏观键
├── #windows-layer                  # 浮动窗口池（蓝图工坊、阵营/科技档案、设置）
├── #tooltip / #menu / #toast       # 悬浮提示、右键菜单、电台横幅
└── #start-screen / #pause-menu     # 封面（模式/阵营/AI席位选择）与暂停菜单
```

### 3.2 Z-Index 层叠预算

| 层级 | 数值区间 | 归属组件 |
| :--- | :--- | :--- |
| 战场画布 | `0` | `#world`（Three.js 2.5D 渲染与三态迷雾层） |
| 世界空间标签 | `1–19` | 节点占领条、单位头顶血盾条、建筑 4s 改装进度、伤害/破盾飘字（`pointer-events: none`） |
| 护目镜暗角 | `20` | `#hero-vignette`（`pointer-events: none`） |
| 常驻 HUD | `30–59` | `#top-bar`、`#command-deck`、`#mcp-terminal` 折叠细条 |
| 瞬态展开浮层 | `60–95` | `#beacon-popover`、`#mcp-terminal.open`、`#event-banner` |
| 浮动窗口池 | `100–219` | `.win` 蓝图工坊、阵营档案、设置窗（JS 动态聚焦不得越界） |
| 封面 / 暂停 | `220–260` | `#start-screen`（`220`）、`#pause-menu`（`220`）；封面下仅 `settings` 窗可浮于其上 |
| 悬浮提示 | `2900` | `#tooltip`（宽 `264px`，`pointer-events: none`） |
| 上下文菜单 | `3000` | `#menu`、`.submenu`（自动四边视口钳制） |
| 电台横幅 | `3500` | `#toast` |
| 强阻断模态框 | `4000` | `.dialog-overlay`（终局重构确认、覆盖存档确认） |
| 全局加载遮罩 | `9999` | `#loading` |

### 3.3 响应式断点与容器查询
- **宽度断点**：
  - `>= 1280px`：完整三段式底栏（小地图 `210px` + 编组自适应 + `3×3` 指令格 `228px`）与完整顶部灯塔简表。
  - `1001–1279px`：小地图缩至 `176px`，压缩编组卡内边距，隐藏非关键辅助短句。
  - `<= 1000px`：`#mcp-terminal` 默认全收起，底部三栏紧凑缩放，所有 `.win` 宽 `<= calc(100vw - 16px)`。
- **短高断点**：`max-height: 720px` 下 `#top-bar` 压缩至 `38px`、`#command-deck` 上限 `136px`，英雄技能格缩至 `56×48px`，保证中央战场净高度占比 `>= 65%`。
- **容器查询**：`#mcp-terminal`（`container-name: mcp`）、`#blueprint-workshop`（`container-name: blueprint`）、`#selection-deck`（`container-name: selection`）必须基于自身容器宽窄折叠列数，严禁写死无回退的绝对坐标导致 `1280×720` 或 `854×480` 裁切。

## 4. 键鼠交互矩阵与核心业务界面契约

### 4.1 键鼠快捷键矩阵（双态自动切换）

| 输入 | 宏观指挥态（`macro`） | 英雄直控态（`hero`） |
| :--- | :--- | :--- |
| `Tab` / `Space` | 切入英雄直控态（镜头平滑锁定英雄） | 返回宏观指挥态（保持当前小队选中状态） |
| `WASD` / 方向键 | 镜头四向平移 | 直接控制英雄走位 |
| 鼠标左键 | 点选/框选单位或建筑；蓝图建造态下确认落点 | 普攻或技能朝向确认 |
| 鼠标右键 | 智能指令（地面移动、敌人集火、节点占领、残血建筑维修）；建造态下取消 | 英雄快速交互 / 取消瞄准 |
| `Shift` + 指令 | 追加路径/动作队列 | 释放英雄位移/战术动作 |
| `Q / E / R` | 对应 `3×3` 指令格前排快捷指令 | 释放英雄 3 个主动技能（含标志技） |
| `F1 / F2 / F3` | 编组快速召回 | 小队一键协同：`F1` 集火当前目标 / `F2` 跟随护卫 / `F3` 撤回安全点 |
| `Ctrl + 1..4` / `1..4` | 设定编组 / 选中编组（双击居中镜头） | 同左（不退出英雄直控） |
| `B` / `T` / `L` | 开关蓝图工坊 / 开关 AI 副官终端 / 展开灯塔算力浮层 | 同左 |
| `Esc` | 逐层退栈：取消建造或瞄准 → `.dialog-overlay` → `#menu` → `.win.focus` → `#mcp-terminal.open` → `#pause-menu` | 同左 |

### 4.2 立体机械按钮（5 态完整）、编队卡与 10 段刻度条（v3.1 升级）
- **实体机械按钮**：默认态使用微渐变金属面（`#232c25 → #181f1a`）+ 顶 `1px` 内高光 + 底 `2px` 实体压边阴影；`Hover` 亮起 `--brass` 或 `--cyber` 边框与微弱内发光（禁改宽高抖动）；`Active` 压低 `translateY(1px)` 并收薄底部压边；`Focus-Visible` 显示 `2px solid var(--brass)`；`Disabled` 压暗并必须在副行/角标/Tooltip 显示真实缺口原因。单屏/单弹窗最多 1 个 `.primary` 黄铜/琥珀实底主按钮；开关按钮同步维护 `aria-pressed`。
- **独立键帽徽标（`<kbd>`）**：所有快捷键统一渲染为深底（`#0b100d`）+ `1px` 金属边 + 黄铜等宽字符的小键帽，位于图标格左上角，严禁裸字符与中文标签挤在一起。
- **宏观编队卡（`#selection-deck`）**：每张单位卡为「左侧 `32×32` 像素单位头像框（带阵营色底衬）+ 右侧名称与状态短签 + 卡片底端通栏 `4px` 生命条（`--bio`）与 `2px` 护盾条（`--cyber`）」，选中态切 `--ember`/`--cyber` 发光描边与内底晕。
- **小地图仪表框（`#tactical-minimap`）**：外圈加内凹金属仪表框、四角细准星线与顶部 `N` 方位标，让小地图融入野战终端壳体。
- **英雄直控区（`#hero-deck`）**：
  - 左侧 `#hero-status` 配置 **`56×56px` 切角英雄头像框**（双层阵营色边框 + `48×48` 像素胸像/印版头像），右侧紧跟呼号与 10 段物理刻度条（`9px` 高，每段 `1px` 暗缝 + 顶部微高光，护盾 `--cyber`、生命 `--bio`、能量 `--ember`）。
  - 中央 `#skill-tray` 四个技能格扩宽为 **`64×56px`**（短高下 `56×48px`），左上角独立键帽、居中技能图标/名称（四字不贴边）、底缘 `2px` 就绪能量条，冷却态叠自上而下半透明遮罩与大号等宽读秒。

### 4.3 蓝图工坊与 3 槽位热改装（`.win[data-win="blueprint"]`）
- **三栏布局**：
  - **左栏（装备图册）**：成品/自定义蓝图卡片（`28×28` 像素图标 + 名称 + 绑定键帽 + 已改槽数标记）。
  - **中栏（机械装配台）**：顶部增设**装备实体预览区**（`64×64` 像素大图 + 底座参数铭牌）；下方排布带插槽编号与电路连线的 3 段式插槽链：`[S1 触发器] ──▶ [S2 核心效应] ──▶ [S3 传导形态]`（用 CSS 连接线串联，选中槽位亮起对应语义发光边框）；最下方为带增益/耗能标签的模块卡片选择器。
  - **右栏（实时数值 Diff）**：改装前后并列对比（电力负载、建材/余烬核造价、射程、DPS、冷却、英雄连携说明；增益标 `--bio`，增耗/减益标 `--danger`）。
- **热改装闭环**：保存变体直接提交 `MODIFY_BLUEPRINT_SLOT` 写入 `customBlueprints`，可一键绑定至右下 `3×3` 栏；选中场上已建建筑点击「现场改装」时，派发工程单位到场执行 `4s` 改装，建筑头顶渲染实时进度条。

### 4.4 校核灯塔三向算力面板（`#beacon-popover`）
- 三条联动机械滑轨（维生力场 `--bio` / 工业超载 `--ember` / 广域信标 `--cyber`），步进 `10`，总和锁定 `beacon.totalCompute`。
- **高对比滑轨样式（强制）**：滑轨槽高 `10px`，内凹深底 `#090d0a` + `1px solid var(--frame-mid)` 清晰边框；左侧已分配区间必须用对应语义色实心填充（`linear-gradient` 按当前占比着色），并配黄铜方形机械滑块与等分刻度线。
- 临界阈值直接在刻度槽上标红线（维生 `< 20` 辐射线、超载 `> 60` 归序局清剿线、信标 `> 40` 突袭预警线）；提交后按钮进入 `30s` 冷却禁用态并显示倒计时。

### 4.5 AI 副官 MCP 终端（`#mcp-terminal`）
- 顶部显示连接状态灯：`已连接（--bio）` / `思考中（--cyber 脉冲）` / `超时降级·本地托管（--ember，>2000ms 自动触发）`。
- 消息分 4 类清晰样式：玩家指令、AI 资源盘点回执、缺口警报（`--danger-soft` 底）、已落地指令胶囊（附坐标标签，点击平滑移动镜头至目标点）。

### 4.6 战役分支事件卡与封面配置
- **战役事件卡（`#event-banner`）**：如《没有结束的晚自习》，每个选项必须显式列出可预见的即时影响标签（资源变化、供电状态、阵营倾向），避免盲选。
- **封面（`#start-screen`）**：提供模式选择（MVP 切片 / 战役 / 遭遇战）、阵营与英雄预览卡、席位配置（真人 / 本地 AI / MCP AI 端点状态）与「继续会话档案」入口；封面显示期间隐藏 `#world` 与全部战场 HUD（仅允许打开 `settings` 窗）。

### 4.7 战场世界视觉与可读性规范（World Space UI）
- **阵营脚环与标识**：铸火联合（`--ember` 方角切边）、自由频带（`--cyber` 菱形切角）、生息公约（`--bio` 六边形）、守灯公社（`--brass` 弧角）、归序局（`--danger` 尖刺警示环）；英雄脚环加双层外框区分普通小队。
- **建造与电网投影**：拍下蓝图时地面实时绘制占用框、射程环与电网吸附线（`<= 16m` 且无遮挡连向最近通电节点显示 `--cyber` 实线；超出距离或不可建显示 `--danger` 虚线与阻断原因）。断链建筑头顶显示 `5s` 瘫痪倒计时图标。
- **三态迷雾视觉**：未探索区采用冷黑遮罩叠加极淡校园建筑线框；已探索残影区降低饱和度并压暗静态建筑快照；实时视野区保持全彩与高饱和发光特效。

## 5. 资产管线、动效与叙事化文案

1. **Watch-Kit 像素印版图标管线**
   - 统一在 `art/watch-kit/stamps.mjs` 维护 `16×16` 母版，经 `node scripts/print-watch-stamps.mjs` 编译至 `src/ember/icons.json`（4 倍最近邻 `64×64` PNG，渲染强制 `image-rendering: pixelated`）。
   - v3.1 必含核心图标：`power`、`scrap`、`rations`、`ember_core`、`beacon`、`turret`、`relay`、`cover`、`vanguard`、`engineer`、`logistics`、`sonic_wave`、`mcp_ai`、`power_off`，以及**四阵营英雄头像印版**（`hero_ironhearth`、`hero_freeband`、`hero_verdant`、`hero_lamplight`）。严禁散放未登记 PNG 或将快捷键/数字烘焙进位图。
2. **动效与无障碍**
   - 按钮 `100ms`、双态切换与抽屉 `150ms`、刻度条 `200ms`，严禁 `> 300ms` 阻断交互的入场动画。
   - 响应 `prefers-reduced-motion: reduce` 与设置项 `reduceMotion`，关闭位移与脉冲动画；隐藏元素统一使用 `.hidden` 或 `[hidden]`，严禁仅靠 `opacity: 0` 留存幽灵点击区。
3. **叙事化文案（Diegetic Copywriting）**
   - 统一使用 2042 校园战术指挥与野战电台语域（校核灯塔、电网负载、蓝图热改装、工程班组、战术副官、归序局警报、广域信标）；电台横幅常态前缀 `〘 战术电台 〙`，警报态前缀 `〘 电网警报 〙`。
   - 禁用开发黑话（`Command 校验失败`、`WorldState 异常`、`MCP 504`）、SaaS 词汇（`仪表盘`、`提交表单`）与 AI 防御口吻（`需要注意的是`、`并非……而是……`）。
   - **禁用/报错公式**：`[具体阻断条件或缺口] + [可执行动作]`。示例：`电力负载不足（缺 15 点），请占领配电枢纽或调高工业超载。`、`超出输电半径（16m），请先在走廊中段布设中继桩。`

## 6. CSS 组织与编码红线

- **分层边界**：`src/ember/theme.css` 存放全局 `:root` 令牌、金属壳体原语、机械按钮、独立键帽与通用 `.win` 样式；特性样式（`field.css`、`workshop.css`、`radio.css`、`seats.css`）每条规则必须以模块容器 ID 或 `data-control-mode` 为前缀，严禁污染全局裸标签或跨文件竞态覆盖。
- **`!important` 禁令**：新增样式严禁使用 `!important` 解决选择器权重冲突。

## 7. UI 验收门禁

UI 改动合并前必须按序通过以下验证（使用隔离测试存储与独立浏览器上下文，严禁读写真实存档，严禁清空既有构建目录）：

1. **静态核查**：未引入旧 `rpg-*.css` 与废弃 PZ/RPG 组件；动态文本均经 `esc()` 或 `textContent`；无游离色值与越级 `z-index`；所有禁用态含缺口公式文案；无 `backdrop-filter: blur` 与 `!important`。
2. **测试与构建**：
   ```sh
   npm test
   npm run build -- --emptyOutDir false
   ```
   改动图标母版时补跑：
   ```sh
   node scripts/print-watch-stamps.mjs --check
   node --test tests/watch-stamps.test.js
   ```
3. **多分辨率无 Stub 浏览器冒烟**：在 `1920×1080`、`1280×720`、`854×480` 及 `<=720px` 视口下验证：
   - 中央战场视野 `>= 60%`、常驻 HUD 面积达标（`<= 20%` / `<= 24%`），无横向溢出与组件遮挡。
   - `Tab`/`Space` 宏观态 ↔ 英雄直控态切换无抖动，焦点在 MCP 终端输入框时战场快捷键完全隔离。
   - 蓝图 3 槽位切换实时数值 diff 与 `core/blueprint-system.js` 输出一致，灯塔滑轨填充与阈值线清晰可读，`ESC` 逐层退栈顺序正确，控制台零报错。