# 首章发行核对单

## 交接基线

- 开发分支以 d431ed1 的完整档案为回归起点。玩家在同一个浏览器个人资料和地址内续档。主入口取 R277；旧校园入口和旧存档仍单列，不能拿发布试验覆盖个人档案。
- 说明书、两套启动器及逐文件校验值位于游玩包根目录。使用 Node 18+ 或 Python 3.9+ 打开本地服务；浏览器的图形路径为 WebGL 2。Windows 双击入口调用的是这两种运行时，其中任一种即可。现场检查应在实际 Windows x64 的系统浏览器、独显与集显各跑一次。云端 Chromium/SwiftShader 的画面对比只作渲染回归，不能外推到玩家帧率。
- 档案从西侧出发，现场记录以 E 交互为准。核对顺序为全新浏览器开局、真实输入、离开现场、继续档案，再看已抄录条据和急救包数量。另设安静的近场观察档检查承台、路面和遮挡，和自然遇险的普通开局分开记录。

## 包体核对

用干净工作树从锁文件恢复依赖。输出使用新目录，不能清空前一版本。

```sh
npm ci
npm test
npm run build -- --outDir ../watch-build --emptyOutDir false
python3 scripts/package-local-play.py --build ../watch-build --out ../watch.zip
python3 scripts/audit-shipment.py ../watch.zip ../watch-assets.csv
```

核对单逐一比对压缩包 CRC、全部游戏文件内容和 SHA-256 清单、Three.js 许可文本与本地安装件。再对照地图、景片、建筑材质哈希，确认原通行类别数量、战术点身份和两个室内入口。附表按包内实际文件逐条输出，区分原始与压缩体积。内嵌着色器、程序化几何、合成音效由代码生成，追溯到相应源码与提交，不能按纹理张数计。

## 提交发行审核前要归档的材料

| 资产范围 | 仓库可查记录 | 发行前的具体动作 |
| --- | --- | --- |
| R277 图层、建筑和景片 | `public/ember-campus/tiled-r277/` 的三份数据表、生成脚本及原图包哈希 | 单独保存可编辑 TMX 及图源清单；按对象号对照派生记录。哈希验证内容一致，作者和用途需另列。 |
| 旧校区与参考图 | `docs/assets-audit.md` 列出用户提供的 OBJ、纹理、GLB 及原校园图。游玩包同时包含旧视图和参考图 | 给外发文件逐项关联原作者与商业分发凭据。优先判断参考预览、原始高低模及重复压缩件能否从发行产物排除；保留源工程和旧档入口。 |
| 侧栏、背包与快捷栏 PNG | [值守印版](watch-runtime-assets.md) 逐枚登记；`art/watch-kit/stamps.mjs` 与 `src/ember/icons.json` | 按母版标识核对 20 枚内嵌图和实际入口；旧版散图保存在源仓库归档区。 |
| 场景与模块代码 | 根目录及 public 下的 `THIRD_PARTY_NOTICES.md` 列 Crawling Agony、Der Koloss CE、Claude Zombies、Kenney | 对照实际使用的文件、版本和上游原文，逐项补全对应版权行及完整许可；摘要和单独列名须与包内实际代码匹配。Kenney 的具体套件分别标明。 |
| 图形库 | `public/licenses/three.txt` 与 `public/ember-campus/LICENSE-THREE.txt` | 随依赖版本校验原文。客户端使用的额外库、工具和构建产物分开记录。 |
| 字体与音效 | CSS 字体族与 `src/ember/pz-audio.js` | 在目标 Windows 环境核对中文字体回退和声音开关；若另打包字体或录音，再登记文件来源。 |

当前核对的是私有测试包。正式商店版本以写入本表的资产档案、目标系统实测、构建签名和用户确认的发行渠道为准。
