# 余烬校园 · 南校区

本分支按 [AGENTS.md](AGENTS.md)、[v3.0 玩法总纲](docs/gameplay_master_spec.md)、[UI 工程规范](docs/ui_design.md) 的顺序执行。当前范围为 Stage 1：地图数据、20 Hz 模拟、统一指令、电网、迷雾和最小只读战场投影。旧资料仅作历史记录。

使用 Node.js 22.12+ 和锁文件安装依赖。唯一入口为 `index.html` → `src/ember/app.js`。

```sh
npm ci
npm test
npm run build -- --emptyOutDir false
npm run preview
```

开发时用 `npm run dev`。构建只写入 `output/stage1/`，不清空历史产物。浏览器验收使用独立上下文，不打开个人存档。工程班组在西侧指挥所集结，右键移动，Shift + 右键追加路线。方向键或 WASD 平移，滚轮缩放，控制台可转向、切换正北、定位班组和暂停。只操作本次会话，无持久化。

## R277 与历史隔离

- [地图登记](public/ember-campus/data/maps/r277_south.json) 按总控规范 §3.1 使用单一数据目录，保留原始 88 × 120 导航和建筑、景片、底图。场景索引记录各源 SHA-256、视角、拾取掩码和材质，二进制储存几何属性，运行时不执行旧的逐建筑脚本。
- 旧模块、旧入口、专属测试和工具以 [归档清单](docs/stage1-archive.json) 内的提交、路径及 Git 对象标识复原。模型生成源原字节移到 `art/reference/models.js`。原模型、卫星图、原生 Tiled 数据与像素印版保留在源树。只向构建复制当前地图引用的资源与授权声明。
- 复核旧版本时请在另一个目录检出，不要覆盖工作树。需要重新核验静态美术时，用以下离线流程将文件导出到全新目录。正常启动、构建和测试均无需回读旧代码。

```sh
git worktree add --detach ../r277-source 4ca484c60a0a956a9aac07e7c5c2f8a82f3de976
npm ci --prefix ../r277-source
mkdir ../r277-export
node scripts/bake-map.mjs ../r277-source ../r277-export
git diff --no-index public/ember-campus/data/maps/r277_south.mesh.json ../r277-export/r277_south.mesh.json
git diff --no-index public/ember-campus/data/maps/r277_south.mesh.bin ../r277-export/r277_south.mesh.bin
```
