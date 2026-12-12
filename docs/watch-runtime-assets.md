# 第一章 · 随包与实载资产对照

与 [发行核对单](first-watch-release.md) 一起使用。基线为 `f2a77d2` 的完整游玩包（67 个游戏文件）。ZIP 清单计文件；下面另外核对程序内引用的图像，按内容哈希去重。原作者、商业分发范围及所需署名应按实际出货版本分别归档。

## 本版 · 南区值守印版

20 枚图标本轮按游戏功能独立绘制，逐格原稿和色板见 [stamps.mjs](../art/watch-kit/stamps.mjs)。图形来源仅为该文件内的色块与轮廓定义；不读取旧图、素材包、字体或外部图片。每枚原稿使用 14×14 像素以内的画区，四邻域加一格墨线，16×16 印版作四倍整数放大，得到透明底、硬边的 64×64 索引色 PNG。原料纸黄、锌青和红漆用于不同材质。快捷键、计数、装备状态继续由游戏单独绘制。

| 位置 | 印版标识（同 `src/ember/icons.json` 键） |
|---|---|
| 左侧工具，从背包至电台、计划 | `bag` 帆布双扣包、`person` 红围巾、`wrench` 扳手、`services` 调频收音机、`schedule` 双环日历 |
| 出征、地图、索引、日志、设置 | `expedition` 山脊旗、`map` 折页路线、`building` 校门、`book` 值守簿、`settings` 黄铜芯齿轮 |
| 快捷栏 1 至 5 | `knife` 闭合折叠工具、`water` 水瓶、`food` 罐头、`bandage` 纱布卷、`medkit` 急救包 |
| 背包列表另见 | `battery` 电池、`coat` 工装、`scrap` 废金属 |
| 保留索引 | `compass` 指南针、`shield` 盾徽；首班开局与背包不调用 |

`node scripts/print-watch-stamps.mjs` 生成运行表，`--check` 在同一工具链下比对输出；`node --test tests/watch-stamps.test.js` 按解码后的图像逐像素核验。新表 20 枚 PNG 共 6,615 B，替换 `3ab864e` 的 96,513 B。该版原有 15 个散装副本（70,048 B）逐字节移至 `art/watch-kit/archive-3ab864e/icons/`，不进入 Vite 成品。此记录仅覆盖上述图标。旧模型、地图和第三方模块另见发行核对单。

## 历史基线 · 第一班开局读了什么

| 入口与操作 | 实际资源与边界 |
|---|---|
| `/` 新建档案 → 西侧巡检条 → 打开背包 | 取 R277 原生地图、建筑、景片及材质；没有请求旧 GLB、卫星图或图标目录。主程序包含 20 个 64×64 PNG。开局界面有 15 种，含背包完整滚动列表共 18 种，新增电池、外套和废料。 |
| `/?campus=legacy` 载入旧校园 | 请求 `ember-campus-rebuilt.glb`（39,471,100 B）、`campus-meta.json` 与旧地表补丁；和首章共用主程序。 |
| `/dungeon.html` 独立旧入口 | 小地图用 `campus-model-topdown.webp`。原包在加载 metadata 后以空构造器实例化 GLTFLoader，未进入模型阶段。该入口源码另引用远近两档 GLB 及压缩件、`three-buildings.glb`，均与 R277 区分。两组 gzip 解压后分别与对应 GLB 内容一致。 |

`ember-campus-source.zip` 中同名的 15 枚图标是 48×48。提交 `bc2f770` 更新了 PNG 和 `src/ember/icons.json`。当时 15 个独立文件共 70,048 B，逐字节等于其中 15 个内嵌图标，均在打开背包后的界面与滚动列表内。另外 5 个仅内嵌：`expedition`、`schedule`、`services` 在此流程可见；`compass`、`shield` 未在这两屏出现。追溯或替换时，以这 20 个实际图标为准。单删散装 PNG 仍会随程序分发全部 20 个图标。

旧校园模型和编辑模型与原始工程压缩包逐字节一致。`ember-south-editable.glb` 只在来源表记名。另有卫星参考图、碰撞审计图、近景预览图。上述四项加 15 个 PNG 副本共 19 个文件，原始体积 13,473,926 B。可独立测算体积，不要将此数当作 ZIP 减重值。

## 复核

在仓库根目录，用完整 Vite 输出或已解压的 `game/` 代入 `../watch-build`。只检查包体时，直接运行末条指令并去掉 `--trace`。实载核对用隔离 Chromium 上下文，设置 `PLAYWRIGHT_MODULE`、`CHROMIUM_PATH` 指向已安装的 Playwright 和 Chromium；使用软件渲染时设 `EMBER_SWIFTSHADER=1`。

```sh
# 终端一
python3 -m http.server 17864 --bind 127.0.0.1 --directory ../watch-build
# 终端二
node scripts/smoke-watch-assets.mjs http://127.0.0.1:17864/ ../watch-trace.json
python3 scripts/audit-watch-art.py ../watch-build ../watch-art.json --trace ../watch-trace.json
```

报告分开列出每枚内嵌图的尺寸、哈希、同内容副本、旧档图像、各入口请求和画面可见图标。入口脚本哈希不匹配时拒绝合并两份记录。将 `--dungeon` 加到浏览器命令末尾可额外要求独立旧入口进入近景。默认不改变运行包、来源工程、个人浏览器或打包流程。
