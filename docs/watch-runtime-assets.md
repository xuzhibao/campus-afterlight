# 第一章 · 随包与实载资产对照

与 [发行核对单](first-watch-release.md) 一起使用。基线为 `f2a77d2` 的完整游玩包（67 个游戏文件）。ZIP 清单计文件；下面另外核对程序内引用的图像，按内容哈希去重。原作者、商业分发范围及所需署名应按实际出货版本分别归档。

## 第一班开局读了什么

| 入口与操作 | 实际资源与边界 |
|---|---|
| `/` 新建档案 → 西侧巡检条 → 打开背包 | 取 R277 原生地图、建筑、景片及材质；没有请求旧 GLB、卫星图或图标目录。主程序包含 20 个 64×64 PNG。开局界面有 15 种，打开背包后有 18 种，新增电池、外套和废料。 |
| `/?campus=legacy` 载入旧校园 | 请求 `ember-campus-rebuilt.glb`（39,471,100 B）、`campus-meta.json` 与旧地表补丁；和首章共用主程序。 |
| `/dungeon.html` 独立旧入口 | 小地图用 `campus-model-topdown.webp`。原包在加载 metadata 后以空构造器实例化 GLTFLoader，未进入模型阶段。该入口源码另引用远近两档 GLB 及压缩件、`three-buildings.glb`，均与 R277 区分。两组 gzip 解压后分别与对应 GLB 内容一致。 |

`ember-campus-source.zip` 中同名的 15 枚图标是 48×48。提交 `bc2f770` 更新了 PNG 和 `src/ember/icons.json`。当前 15 个独立文件共 70,048 B，逐字节等于其中 15 个内嵌图标，均在背包打开后可见。另外 5 个仅内嵌：`expedition`、`schedule`、`services` 在此流程可见；`compass`、`shield` 未在这两屏出现。追溯或替换时，以这 20 个实际图标为准。单删散装 PNG 仍会随程序分发全部 20 个图标。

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
