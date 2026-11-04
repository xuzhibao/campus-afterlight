# 当前进度展示报告

生成时间：2026-11-03 14:48（本地 Asia/Shanghai）。本文件只做进度展示，不替代验收，不构成 P0 结论，也不申请 Goal 完成。

报告会话：专职进度展示（本轮）`task_89354f6dc5b8` / `ctx_946ad94ecb0b`（窄补 `sourceWave` 严格类型），终端 `term_380b0bab-71ad-4358-93dd-6de988ff863b`（Orca 标题 `Pi Pass/max F12 progress`，`hostPlatform win32`）。同一终端的历史派单 `task_887d7a6c2e27` / `ctx_9401c13a7f8c`（交付 `msg_f89a58208544`）、`task_6083af112b42` / `ctx_fe31be019a8b`（交付 `msg_ff4f00a428eb`）、`task_3d2a04d86ce1` / `ctx_2eaedcdde62b`（交付 `msg_8faa53bacaf0`）、`ctx_c9787f75250a` 与更早的 r11 进度会话 `task_efd0710c5ebe` / `ctx_3af097e93a63` 全部保留，不追认。

本会话按 allowlist 只改文件：**本轮 3 个**——`scripts/progress-data.mjs`、`.pi/orca/r12/dashboard-source-change.md`、本文件；**上一派单另含** `scripts/progress-dashboard.mjs` 与 `.pi/orca/r10/dashboard-config.json`（本轮**未再改**）。只读输入限于项目内 `.pi/orca/r12/`、`.pi/orca/r10/` 证据、Goal 文件、既有报告与既有 `tests/progress-dashboard.test.js`，另加只读 `GIT_OPTIONAL_LOCKS=0` git 与必要的 `orca orchestration check` 收信。**未读取任何全局 session 目录、凭据或其他会话，未查询其他 Orca 进程**；**未运行任何 Node、tests、构建、审计、浏览器、探针或样本，未启动/停止服务器**。

## 0. 一句话状态

- 主 Goal 实测 **`status:paused`**（`autoContinue:false`，revision 984，`updatedAt 2026-11-03T06:13:15.310Z`）、`currentTaskId:p0-services`、任务树 **10/29**（complete 10 / pending 19）；用户最新明确指令仍授权本轮验收任务单独执行，但**不等于 Goal 已恢复**。“10/29”只是任务项计数，**不是 P0 完成度**。
- **F12 源码已采用**：`.pi/orca/r12/f12-integration.json` 记录 `adopted:true`、`sourceOnly:true`、**`functionalAcceptance:false`**；采用提交 `2b8a016155a3d4995712a4c46372bb0a56507ca5`（ref `pi/orca-integration-r1`），`adoptedAt 2026-11-03T02:41:06.003Z`。
- **F12 Node 测试 wave1 已真实执行并通过，并经总控核对原始日志与 SHA256**（聚焦 44/44、全套 389/389，两个 child 均 exit 0，`f12-test-execution.json` `status:"passed"`，核对证据 `f12-test-evidence.json`）；**F12 非清理构建与 11 项审计也已真实通过**（`f12-build-audit.json`，build `exit 0`、11 项 audit 逐项 `exit 0`）。**生产 dist 的 B1 首轮 17 项 = 16 passed / 1 failed（runner exit 1，`browser.status:"failed"`），失败记录保留**；随后 1 项定点复测（harness 期望修正）已记录为 passed，但**不覆盖首轮失败、也不代表 B1 整体通过**；`functionalAcceptance:false`。r11 的 358 项/非清理构建/11 审计/10 冒烟是**旧字节历史通道结果**，不自动覆盖 F12、也不是完整 P0 验收。

## 1. F12 采用事实（本轮核心更新）

### 1.1 采用记账（`.pi/orca/r12/f12-integration.json`）

| 字段 | 值 |
| --- | --- |
| base | `1149ff9b856edde5f89fb5d0df1319147c307006` |
| candidate / tree | `f873620bc8d851a99dbb96f7b3c99bdce1fc94b1` / `ef971e3a338b7cb9dad9ff962ada88187eaf89e6` |
| sourceCommit = commit | `2b8a016155a3d4995712a4c46372bb0a56507ca5` |
| ref | `pi/orca-integration-r1` |
| adopted / sourceOnly / functionalAcceptance | `true` / `true` / **`false`** |
| adoptedAt | `2026-11-03T02:41:06.003Z` |
| files | `src/ember/rpg-bridge.js`、`src/ember/services-ui.js` |
| hashes | bridge `b89a6d30986b1838c7f175f8b10cf77f1cf02b62cc69c93676e0c68e15ad937b`；services-ui `d0708c1e40a47eb37bdfe19d6408ea822043dfa1d36dd190ee9890dbe97fe824` |
| sourceChanges | `47 0 src/ember/rpg-bridge.js`、`16 8 src/ember/services-ui.js` |
| mainHead / indexHash | `e7814d7598f1d2a307d9f55ae30f11f6d8d0b37f` / `eef207d6ecc316b828002accee0ea25de08cb991cdf123ed63dd2445f1db7c94` |
| protectedFileCount / protectedChanged | `33` / `[]` |
| protectedGatePassedBeforeAndAfter / workerHeadAndIndexPreserved | `true` / `true` |
| automaticTests / build / audit / browser | 逐项 `not-run for F12`（**采用当时快照**；后续已有 Node/构建/审计与 B1 真实记录，见第 3 节） |

- **本轮只读实测（与上述一致）**：主工作区 `src/ember/rpg-bridge.js` = `b89a6d30…`、`src/ember/services-ui.js` = `d0708c1e…`（即已采用候选内容）；主库 HEAD 仍为 `e7814d75…`；`pi/orca-integration-r1` 解析为 `2b8a016…`；`.git/index` sha256 仍为 `eef207d6…`；`2b8a016…` 在本机可解析为 commit，提交说明 `Adopt F12 reviewed source only: campus objective action tickets; runtime acceptance pending`，stat 恰为两文件 `+63/−8`。
- **记账澄清（更正旧报告的表述）**：`f12-review-candidate.json` 与 `f12-review-candidate-r2.json` 中的 `sourceReviewed:false / adopted:false / runtimeVerified:false` 是**候选创建当时**的历史字段，**不是当前记账矛盾**；当前采用状态以 `f12-integration.json` 的 `adopted:true` 为准。
- `remainingBoundaries`（原文要点）：NPC 实际抵达/服务/提交浏览器链尚未验收；F12 运行回归与预算/过期票据用例尚未执行；野外/副本/旧 panel 步骤仍为指引、lab 明确不支持；完整 P0 与全部长期目标仍开放。其中“运行回归尚未执行”已被 03:02 的 Node wave1 与 06:03 的构建/审计超越，但**B1 浏览器仍未完成**。
- `currentPolicy`：`sha256 a6150e23…`、`workingPolicyAuthoritative:true`、`notIncludedInThisTwoFileSourceCommit:true`。见第 2 节的 hash 口径更正。

### 1.2 候选与两轴源码审查（非运行证据）

- 候选：r1 `29de4c7f…`（tree `549f32f5…`，bridge `31037ebb…`/services-ui `d0708c1e…`，+61/−8）→ r2 `f873620b…`（tree `ef971e3a…`，bridge `b89a6d30…`/services-ui `d0708c1e…`，+63/−8）；两者 base 均 `1149ff9b…`、父即 base、只两文件。r2 窄修四项：`unavailable` 带 `room` 与**始终拒绝**的 `prepare`；**显式排除 lab**（`step.roomId==='lab'` 即禁入，不依赖 `SERVICE_POINTS`）；`usesRoom` 收窄 roomId 一致性检查；成功报价补 `reason:''`。
- **r2 Standards**：`0 新增硬违规 / 0 阻断`（报告 `f12-standards-r2.md`，sha256 `146b75b5…`；交付 `msg_676f15f09cd5`，Task `task_0f00fe62ba0a`/`ctx_0c579754d324`）。
- **r2 Spec**：`0 新增硬违规 / 0 阻断`，r1 三项 finding 均已修（报告 `f12-spec-r2.md`，sha256 `c0d3bc9e…`；交付 `msg_6f13d4944cb1`，Task `task_4eb8527cb00c`/`ctx_5a97b74003e3`）。
- 汇总件 `f12-source-review.md`：两轴分别满足**有限源码采用**门槛，仍须复制前后保护门禁；并强调**不能把“报价只读”误写成整片执行逻辑不写状态**（执行回调会在共同服务链中调用原生业务）。r1 的 `0 硬违规/11 项 possible` 是**判断项、不是 11 个已确认缺陷**；r1「原因只在 title」的事实误述已撤回（`services-ui.js:85` 把 `quote.reason` 作为可见 row note 传入）。
- **边界**：以上全部是**源码审查，不是运行**。源码审查 ≠ 测试通过 ≠ 功能验收。

### 1.3 接口与拟走路径（据已采用源码只读核对）

- `Bridge.quoteObjectiveAction(id,key)` 为只读报价，复用已采用的 `objectivePlan(id)`，按精确 `key` 定位原生 step；成功返回 `{ok:true,supported:true,reason:'',room,prepare(),run(game)}`；`supported:true` 的拒绝带 `room`（未知为 `null`）与**始终失败**的 `prepare`、无 `run`；`supported:false`（未接入 kind、非 scavenge/recover 的 activity）无 `room`/`prepare`/`run`。
- kind 映射：`activity→startActivity`、`train→train`、`facility→upgradeFacility`、`craft→craft`、`claim→claimObjective`；`activity` 仅 `scavenge`/`recover`；房间：`activity`/`train` 沿原 `roomId`，`claim` 用 `shelter`，`facility`/`craft` 用 `workshop`；费用只允许同阶段下降或不变；`lab` 显式禁入。
- UI：保留 F11「目标推进建议（只读）」区，另设独立「校园目标行动」区；按钮点击先 `prepare()`，**失败只反馈、不调用 `request`**，因此不清队列或开始移动。
- 拟走路径（设计，来自已采用源码 + 既有 `src/ember/app.js` 接线）：`requestService(room,run,name)` 先过共同门禁，距离 > 4.5 m 入队 `move`，再入队 `service{duration:.7}`，抵达后 `perform(room,run)` 提交——即**真实移动 → 0.7 秒服务 → perform**，不瞬移。该链路**尚未运行验证**。

## 2. 旧报告三处更正（本轮按总控说明修订）

1. **`usesRoom` 方向**：旧报告写作“把 roomId 一致性检查**限定在** `activity`/`train`”，**方向写反**。正确表述是：`usesRoom` 把该一致性检查**限定到非 `activity`/`train`**（即只对 `facility`/`craft`/`claim` 这类非原 roomId 驱动类型做检查），从而修掉 activity/train 上恒真的无效校验。
2. **`policyHash` 口径**：`f12-main-gate.json` 的 `policyHash a6150e23f038efd75a291c85b8c12b799903a961471b9de914232e22b07731da` **就是 `AGENTS.md` 的 sha256**（本轮只读实测 `sha256(AGENTS.md)` 与之逐字节相同）；`.pi/progress-policy.json` 是**另一个文件**，其 sha256 为 `f70d64ab9939d8e5af4a51742c81ab34ada581c690aee7df637202995a0c12c4`。**两者 hash 不同不是漂移**，旧报告“口径不同未说明、不作判定”的说法撤回。
3. **`worker.status` 性质**：`f12-main-gate.json` 里的 `worker.status`（`A src/ember/campus-restore-state.js`、`M src/ember/rpg-bridge.js`、`M src/mud-engine.js`）是 B 工作区**种入候选之前**的快照，**不是候选文件清单**；候选范围应按**候选 commit 与 blob** 核对（r1 blob `72b06f3d`/`7b702ff0`；r2 blob `ee569ccd`/`7b702ff0`），不能据此认定清单缺失或多出。旧报告的“快照与候选清单不一致待核对”按此更正。

## 3. 测试 / 构建 / 审计：F12 wave1 真实结果（B1 浏览器进行中）

- **设计交付（未运行）**：`tests/ember-objective-actions.test.js`、`tests/ember-objective-guidance.test.js`（仅补 `supported:false` 的 `quoteObjectiveAction` fixture，保留全部原断言）与 `.pi/orca/r12/f12-test-design.md`（设计、覆盖矩阵、夹具理由、明确“未运行”）。Task `task_84e0d6ce4054`/`ctx_c9a677727810`，交付 `msg_9d353351c24f`。
- **执行授权与 runner**：`.pi/orca/r12/f12-test-execution-contract.md` 授权 wave1，任务 `task_78048f8c0397` / `ctx_4a276eac35cc`（终端 `term_4a8b59c2-da44-4c4e-b30e-ee92a0daf8c2`）。唯一入口 `…/f12-tests-once.mjs`（sha256 `bdc58efcd223432c950c253030e0037b1259be1906309e989bd687b4fd3ed403`），只运行两次、各一次；输出目录 `…/f12-tests-r12-wave1`（已存在即拒绝，未换目录隐式重跑）。允许的静态 harness 补正仅两处（`makeBridge({at:'workshop'})` 需改走共同 `perform`），属先记录、**不是失败重跑**。

### 3.1 F12 Node wave1 真实结果（`.pi/orca/r12/f12-test-execution.json` + `f12-test-report.md`）

- 实况：`startedAt 2026-11-03T03:02:18.430Z`、`finishedAt 03:02:23.806Z`、`node v24.18.0`、`sourceCommit 2b8a016155a3d4995712a4c46372bb0a56507ca5`、`status:"passed"`、`sourceChanged:[]`、`testsChangedDuringRun:[]`。

| 命令 | 结果 | exit | tests | pass | fail | skipped | todo | log sha256 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `node --test tests/ember-objective-actions.test.js tests/ember-objective-guidance.test.js` | **passed** | **0** | 44 | **44** | 0 | 0 | 0 | `cf0827a564fd074b8003ce0779bec9d8f42bea4eff534f28f7003cf1fb625004` |
| `node --test tests/*.test.js` | **passed** | **0** | 389 | **389** | 0 | 0 | 0 | `718587b9981fd1bb6c0dd732e0b0c50c88fdf67830d0c0abb3cfd12ada985858` |

- 聚焦 44 = `ember-objective-actions.test.js`（31）+ `ember-objective-guidance.test.js`（13）；全套 389 = 既有 358 + 新增 31。**无失败**，故无“保留失败原样”条目。
- 静态 harness 补正记录：`tests/ember-objective-actions.test.js` 前 hash `f0ea32ca22d6e53808d64828d32b5838c021c0ac75a448bee72059b54a19d5ab` → 后 hash `23307b6d99c01a222c7198094116e9b23167e69c252fd033be2457978f652da2`（仅两行 `prepared.run(game)` 改为 `bridge.perform(prepared.room, prepared.run)`，断言与其余代码未动，已先记录、非失败重跑）。
- 运行记录源码哈希：bridge `b89a6d30…`、services-ui `d0708c1e…`、app.js `fb6497a7…`、mud-engine `e5267981…`、rpg-objective-plans `a3c7669b…`、service-points `2f6e2efb…`；测试文件哈希见 `f12-test-execution.json` 的 `testHashes`。
- `build`/`audit`/`browser` 在该实况中仍为 `not-started`；**未运行**构建、审计、浏览器、语法检查或额外探针。
- **说明**：F12 Node wave1 的「F12 Node 本轮结果」已由总控回复（`msg_d9e3b8aa19f8`，回复我先前提问 `msg_b15f62fabee0`）并**核对原始 log 与 SHA256**：聚焦 44/44、全套 389/389，两个 child 均 exit 0；`sourceChanged:[]`、`testsChangedDuringRun:[]`，各执行一次，无 skip/fail；389 = 358 旧 + 31 新增。核对证据 `f12-test-evidence.json`（`checkedAt 2026-11-03T06:00:39.991Z`）与**保留日志** `.pi/orca/r12/test-logs/focused.log`（`cf0827a5…`）、`.pi/orca/r12/test-logs/full.log`（`718587b9…`），与 `f12-test-execution.json`、`f12-test-report.md` 一致。
- **边界**：本片通过**只代表 Node 覆盖**（且含上述一处已记录的 harness 补正），**不等于** NPC 实际 A* 抵达、0.7 秒服务计时与 perform 提交的真实浏览器动作链通过，**不等于**完整 P0 通过；r11 的 358 项是**旧字节**，不自动覆盖 F12。

### 3.2 F12 非清理构建与 11 项审计（`.pi/orca/r12/f12-build-audit.json`）

- 实况：`wave:"F12-build-audit"`、`startedAt 2026-11-03T06:03:17.242Z`、`finishedAt 06:05:30.757Z`、`node v24.18.0`、`sourceChanged:[]`；scope 自述“Node 回归已单独完成，不重复运行，不等于 P0 完成”。
- **构建通过**：Vite **非清理**构建（`emptyOutDir:false`）`exit 0`，06:03:17.258Z→06:03:19.667Z，`logSha256 0dda0e21588e9de29c015efecfcd8eca44439cf387b523855f064f2903e35f8d`；`distBefore` 已记录、`distMissing:[]`（旧产物未被清空）。
- **11 项审计全部通过**：`audit.status:"passed"`，`economy/campaign/research/community/plans/readiness/combat/market/carry/schedule/tasks` 逐项 `exit 0`，06:03:19.669Z→06:05:30.738Z。
- **口径**：`tests.status:"passed-in-separate-task"` 只是“另 Task 跑过”的声明，**不是直接成功**；仪表盘已改为从 `f12-test-execution.json` 的真实 `full` 子命令合入 status/exit/command/时间（见第 4 节）。
- **边界**：审计输入仍是**合成/种子化样本**，`exit 0` 不代表规则覆盖完整、UI 可玩或经济/战斗长期平衡；构建通过只说明产物生成成功，**不等于**玩法或 P0 通过。

### 3.3 生产 dist 的 B1 浏览器：首轮 17 项 = 16 passed / 1 failed（**整体未通过**）

- 来源：`f12-build-audit.json` 的 `browser` 段与 `.pi/orca/r12/f12-campus-browser.json`（runner `f12-campus-browser-runner.json`：17 cases、game `http://127.0.0.1:5190/`、dashboard `http://127.0.0.1:5188/`；报告 `f12-campus-browser-report.md`）。
- **首轮 wave1 真实结果（保留，未抹掉）**：`browser.status:"failed"`、`startedAt 2026-11-03T06:25:15.238Z`、`finishedAt 06:33:29.153Z`；**17 项 = 16 passed / 1 failed**，runner exit **1**。
- **唯一失败原文**：`目标领取真实抵达、重复票据不重复奖励` — `原生目标奖励不一致`（该用例 `startedAt 06:32:03.904Z`、`finishedAt 06:32:40.046Z`）。
- **静态诊断（来自该轮交付）**：断言 `after.reputation===4 && after.xp===25`；隔离角色基线 `xp=12`（`src/ember/app.js` `initialState` `player.xp=12`），领取 +25 后为 37，属 **harness 绝对期望与隔离基线不符**，**不是已证实的生产缺陷**；该用例的**防重（重放）子检查因断言先抛出而未执行**。
- **定点复测（另 Task，结果已落盘）**：`task_4b2c1f12b6e9` / `ctx_505ce0511c4b`（终端 `term_4a8b59c2…`），runner `f12-claim-browser-once.mjs`（sha256 `08929fb7…`），只跑 1 项“目标领取奖励增量与同一票据防重复定点复测”，**不重跑其余 16 项、不改生产代码**（runner 决定：修正 harness 绝对 XP 期望，改用原生奖励增量）。其自身记录 `f12-claim-browser.json` 为 `status:"passed"`（06:45:47.631Z→06:46:19.821Z）；总控把它追加为 `f12-build-audit.json` 的 `browserRetests[0]`（`status:"passed"`），**`browser.status` 仍为 `failed`、首轮失败未被覆盖**。
- **口径**：wave2 的 passed **只针对那 1 项定点复测**，且是 harness 期望修正、无生产改动、未重跑其余 16 项；它**不改变首轮 1 项失败记录**，也**不代表 B1 整体通过或 F12/P0 通过**。
- `browser.gaps`：本轮只覆盖所列校园服务与目标行动、不代表全部服务业务；野外/剧情/副本完整战斗与结算另轮验收；八小时离线/并发页面/完整导入往返另轮验收；隔离预置场景不证明自然主线解锁节奏。
- **已知展示缺口**：仪表盘只展示 `verification.browser`（=`failed`），**不展示 `browserRetests`**；定点复测通过不会在仪表盘体现（未改行为，待后续 Task/专职测试决定）。
- **边界**：“已执行”与“通过”是两回事；派单前曾有一次包装失败（`browser-dispatch-wrapper-failure.json`：`dispatchesCreated:false`、`browserStarted:false`），按历史偏差保留、不追认。

## 4. 仪表盘（源码/配置已切 F12+5188；运行中的进程仍是改动前实例）

- **本轮源码变更**：`createCollector` 新增闭集 `sourceWave`（默认 `F11`；先要求 `typeof sourceWave === 'string'`，再用 `Object.hasOwn` 查预定义 `F11`/`F12`；**非字符串（数组、boxed `String`、带 `toString` 的对象、原型键、`null`/数字等）与未知字符串均抛 `TypeError` 且零读取**，不引任意路径、无存档读取入口）；F12 只映射四个固定项目 JSON——`f12-integration.json`、`f12-test-summary.json`、`f12-build-audit.json`、`f12-test-execution.json`。`.pi/orca/r10/dashboard-config.json` 设 `sourceWave:"F12"`、`port:5188`；Server CLI 把 `config.sourceWave` 传给 collector，端口为“`--port` 优先，否则 `config.port`，再否则 8787”；**import 该模块仍不监听**。
- **展示口径修正**：`verification.tests` 改为从 `f12-test-execution.json` 的真实 `full` 子命令合入 `status/exit/command/时间`，不再把 `passed-in-separate-task` 当直接成功；`project.baseline.feature` 取真实 `integration.feature`（历史缺字段默认 `F11`）；`testView` **优先记录自带 `gaps`**；字节/引用不匹配告警的 reference 指向真实当前 integration 记录，**无任何配置开关可关闭该门禁**；里程碑表新增 F12；暂停告警文案改为中性表述（“Goal 自动续跑已暂停，本次明确授权的工作单独执行；不据此推断 Goal 已恢复”），不再沿用“只处理仪表盘、不恢复游戏业务”的旧语义。详见 `.pi/orca/r12/dashboard-source-change.md`。
- **未验证 / 未生效（重要）**：以上改动**未运行任何验证**；**运行中的 5188 进程是改动前启动的实例**，仍按改动前代码/配置提供快照，需下次启动才切到 F12 数据源，本次**未重启、未验证**。此前 `dashboard-restored.json` 的 `health/progress 200` 只是接口可读，**不是浏览器验收**；8787 的 `EACCES` 历史保留。
- **未改**：样式（CSS/前端 JS/HTML）、轮询间隔与缓存（4 秒 / 4000ms）、安全策略（同源、Host/Origin 校验、静态白名单、CSP、仅 GET/HEAD）；F11 默认路径与既有行为保持不变，未硬编码任何 44/389 或通过率。

## 5. 权限模式与偏差（保留，不追认）

- `permission-mode-observation.json`（`observedAt 2026-11-03T02:19:56Z`，终端 `term_380b0bab…`）：`observedMode:"YOLO"`、`changedBy:"unknown"`、`correctiveCommand:"/perm default"`、`correctedModeObserved:"Default"`、`correctedObservedAt:null`（窗口为“发送 `/perm default` 之后、`2026-11-03T02:25:04Z` 之前”，未捕获精确时刻、**不补造时间戳**）、`globalPermissionConfigYoloMode:false`、`globalConfigModified:false`；note 明确**未把纠正追认为先前模式符合**，也未据此运行测试或采用源码。
- 旧报告曾附一段**本会话 session 记录**旁证（perm-mode 条目顺序）；**本轮未再读取全局 session 目录**，该旁证按上一轮已落盘内容保留、本轮未复核。总控已再次发送 Default，并确认全局 `yoloMode=false`；本 Task **禁止 YOLO、禁止 session 免批、禁止改动全局或项目配置**，本会话未扩大权限。
- `f12-process-note.json`（`kind:"stale-checkpoint-work-deviation"`）：收到 GOAL STALE 后本应停止调用工具并简短结束，但总控继续了预检、Orca 专职任务启动与 B 工作区 Bridge 候选编辑；此后按同一 Goal 的有效 GOAL CHECKPOINT 继续，**后来的继续授权不追认前段偏差**。偏差期间 `actualRuntimeVerificationDuringDeviation:false`、`gameSourceAdoptedDuringDeviation:false`、`realSaveAccessDuringDeviation:false`、`preserveOriginalEvidence:true`。

## 6. r11 历史实录（旧字节，仍有效但不覆盖 F12）

证据保留在 `.pi/orca/r11/`，本轮**未重跑**，仅作历史复述。

### 6.1 Node 阶段（`.pi/orca/r11/p0-verification.json`，sha256 `9ba2410bc654e9ae…`；Node 冻结副本 `result.json` `3394c9fbb967862f…`）

| 顺序 | 子命令 | exit | 关键统计 |
| --- | --- | --- | --- |
| 1 | `node --test tests/*.test.js` | **0** | tests 358 / pass **358** / fail 0 / skipped 0 / todo 0 |
| 2 | Vite **非清理**构建（`emptyOutDir:false`） | **0** | 65 modules，1.50 s；唯一警告 `three` chunk **570.74 kB** |
| 3–13 | 11 项 `audit:*` 各一次 | **0** | economy/campaign/research/community/plans/readiness/combat/market/carry/schedule/tasks 逐项 exit 0 |

- `sourceChanged:[]`、`tests/build/audit.status=passed`；唯一入口 `scripts/p0-verify.mjs`（`05812e3079d93e15…`）只执行一次。**启动前失败保留**：首次调用因 WSL→cmd 引号转义在参数校验即失败、exit=1、未跑任何子命令（`p0-verify-r11-wrapper.log` `e2d48f95…`），经批准用不带引号等价参数重跑一次成功（`wrapper2.log` `4db66e06…`）。旧 `dist/` 产物全部保留。
- **审计局限**：11 项跑的是真实规则模块但输入为**合成/种子化样本**；`exit 0` 不代表规则覆盖完整、UI 可玩或经济/战斗长期平衡。

### 6.2 首轮隔离浏览器冒烟（`.pi/orca/r11/p0-browser.json` `e5e4b9a7859d4ba2…`；报告 `p0-browser-report.md` `47cf201213c9e069…`；证据 `browser-evidence.json` `d7f7d4cfbc8738aa…`）

- Chrome **156.0.8078.79**，`--headless=new`、全新 `isolated-chrome-profile`、新 BrowserContext、`isolated:true`、`userProfilesAccessed:false`；初始 storage `window.__acceptInitialStorageKeys=[]`；只访问 `127.0.0.1:5187`（游戏）与当时仪表盘 `127.0.0.1:8787`；程序 exit **0** 真捕获（`BROWSER_EXIT=0`）；`exceptions:[]`。
- 用例 **10/10 passed**：中文仪表盘加载与只读数据、4 秒轮询/搜索/历史切换、390 窄屏无横向溢出、新校园完整模型与真实 RPG 初始化（triangles 562136、`ember-campus-rebuilt.glb` 39,471,100 B）、双容器真实转移守恒（water bag 2→10 / source 8→0 / total 14→14）、人物四页与健康数据一致、目标建议与六个校园事务标签、排程/远征/设置窗口可打开、刷新往返与原存档隔离（`afterlight-rpg-v1` 前后 `null`）、无未捕获异常。截图 4 张与 `chrome.log` 保留在 scratch。
- **未覆盖（JSON 自述 gaps）**：NPC 服务抵达与最终提交复验；野外、剧情及副本完整战斗与结算；八小时离线、并发页面及完整导入往返；真实用户 profile/真实角色存档、其它浏览器、网络异常、无障碍、真实音频、长时间稳定性与性能基准。

## 7. 授权 / Goal / 会话（保留）

- **授权**：`.pi/progress-policy.json`（sha256 `f70d64ab…`）`allowed{automaticTests:true, build:true, audit:true, browser:true, newWorkspace:false}`、`isolatedDataOnly:true`、`gameSaveAccess:false`、`yoloMode:false`、`authorizedAt 2026-11-02T15:57:46.901Z`。用户最新指令「继续，把能验收的都验收了」已记录于 `.pi/orca/r12/authorization-expanded.json`（`recordedAt 2026-11-03T06:00:40.003Z`，`automaticTests/build/audit/browser:true`、`newWorkspace:false`、`reuseCompletedEvidence:true`、`noImplicitReruns:true`）。`f12-integration.json` 说明该 policy 文件**不在本次两文件源码提交内**。
- **授权口径**：用户最新明确指令（“继续，把能验收的都验收了”，`.pi/orca/r12/authorization-expanded.json`）与范围 2 **均授权本轮验收任务**；**只有“新增验收工作区”仍暂停**；长目标是**待实现**，不是待授权。旧报告“P0 合同验收与长目标推进仍需用户授权”的写法**作废**；旧报告“主 Goal 已 active”的写法同样**作废**（实测为 paused）。
- **Goal（已更正）**：`.pi/goals/active_goal_2026102716050593_mvqehbm4-abgvlg.md` 实测 **`status:paused`**、`autoContinue:false`、`currentTaskId:p0-services`、任务树递归 **29 项 = complete 10 / pending 19**（`p0` 五项与 `long-term` 十二项全部 pending）、`blockCompletion:true`、`revision:984`。Goal 自动续跑暂停，用户最新明确指令只授权本轮直接任务单独执行，**不据此推断 Goal 恢复**；`.pi/orca/r10/dashboard-roles.json` 的 `goalPaused:true` 与之一致。本会话**未**调用 Goal 工具改状态、未反复查询，也未因暂停停掉已授权的浏览器。
- **会话归属**：进度（本会话）`task_6083af112b42`/`ctx_fe31be019a8b`/`term_380b0bab…`；测试执行 `task_78048f8c0397`/`ctx_4a276eac35cc`/`term_4a8b59c2…`；Standards r1/r2 `task_f6d9e4999347`/`ctx_efe437f14592`、`task_0f00fe62ba0a`/`ctx_0c579754d324`；Spec r1/r2 `task_a31d70d5fcee`/`ctx_d65bc5af02f9`、`task_4eb8527cb00c`/`ctx_5a97b74003e3`。会话卡继续把**任务交付**与**进程在线**分成两个徽章，`retained`/`live`/心跳都不算工作完成。
- **历史偏差全部保留、不追认**：r9 许可前 scratch probe、F11 未授权 `awk` 计数、r10 wave3 越权重跑、r11 启动前引号失败、F12 stale-checkpoint 偏差，以及第 5 节的权限模式观察。

## 8. 未完成 / 风险

1. **F12 功能验收未完成**：`functionalAcceptance:false`；Node（44/44、389/389）、非清理构建、11 项审计均已真实通过；**B1 首轮 17 项 = 16 passed / 1 failed（`browser.status:"failed"`，失败记录保留），整体未通过**；定点复测 1 项 passed 只属 harness 期望修正，不改变首轮失败。
2. **Node 结果已由总控核对**：`f12-test-execution.json` 记录聚焦 44/44、全套 389/389 全通过、`sourceChanged:[]`，并经 `f12-test-evidence.json` 与保留日志复核；仍只代表 **Node 覆盖**，不宣布功能验收或 P0 通过。
3. **B1 失败与复测并存**：首轮失败原文 `目标领取真实抵达、重复票据不重复奖励` — `原生目标奖励不一致`（诊断：隔离基线 xp=12 与 harness 绝对期望 25 不符；防重子检查首轮未执行）；复测 `f12-claim-browser.json` passed 且 `browserRetests` 已记录，但 `browser.status` 仍 failed。
4. **仪表盘源码已切 F12 但未验证**：运行中的 5188 仍是改动前实例，需重启才生效；`sourceWave`/`mergeExecutionTests` 新分支**无既有测试覆盖**，回归点见变更说明第 5 节。
5. **r11 属旧字节**：358 项/11 审计/10 冒烟不自动覆盖 F12；审计仅对合成样本成立。
6. **P0 与长目标未实现**：P0 五项与 long-term 十二项全部 `pending`；野外 zone/terminal/boss、副本与旧 panel 仍为只读指引，lab 明确不支持。

## 9. 下一步与等待

- **本轮交付（窄补）**：`createCollector` 入口增加 `typeof sourceWave === 'string'` 校验，与 `Object.hasOwn` 枚举查表并用；**非字符串（`['F12']`、boxed `String`、带 `toString` 的对象、原型键、`null`/数字等）与未知字符串一律抛 `TypeError` 且零读取**；默认 `F11`、合法 `F12`、固定路径表与其他行为不变。变更说明与回归点见 `.pi/orca/r12/dashboard-source-change.md`（第 2 节第 1 项、第 5 节第 3 项）。
- **B1 状态**：首轮 17 项 = 16 passed / 1 failed（整体未通过，失败记录保留）；定点复测 1 项已 passed（harness 期望修正，未覆盖首轮失败）。其最终结论与后续报告由**另 Task** 按真实记录更新，不因 Node/构建/审计/复测通过而宣告 F12 或 P0 完成。
- **授权口径**：Goal 实测 `paused`（自动续跑暂停）；用户最新明确指令与范围 2 授权本轮验收任务单独执行，**不据此推断 Goal 恢复**；**仅新增验收工作区仍暂停**；长目标属待实现。
- 本报告由总控以新 Task 复用本会话更新，**只改本文件**；不申请 Goal 完成，不代表 P0 或项目完成。
