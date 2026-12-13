# 余烬校园 · R277 游玩构建

`npm run build` 保留开发与档案入口。分发第一章及北楼值守时，从干净工作区运行：

```sh
npm run build:campus-play
node scripts/audit-campus-play.mjs
node --test tests/campus-play.test.js
npm run preview:campus-play
```

默认目录 `output/campus-play`。已有其他版本时，构建会保留旧文件并提示换目录。用 `npm run build:campus-play -- --outDir output/play-r2` 与 `node scripts/audit-campus-play.mjs output/play-r2` 核对新版本。封装 Windows 包沿用现有脚本：

```sh
python3 scripts/package-local-play.py --build output/play-r2 --out output/EmberCampus-play-r2.zip
```

- 仅从 `index.html` 启动，地图为 R277。保留独立西线和北楼档、08 宿舍、南区食堂、场内竞技场、远征撤回西侧指挥所。旧版参数和已保存的调试偏好不开放场景跳转或旧图。
- 编译时隔离旧版场景表、工坊切面、入口及勘测资源。普通改装工坊与战役远征按原游戏规则运行。保留设置页署名、原始第三方说明及两份 Three.js 许可。
- 新增 R277 公开资源时，同步更新 `scripts/campus-play-assets.mjs` 的逐文件清单。构建内 `campus-play.sha256` 覆盖自身以外的游戏文件，启动包外层 `game-files.sha256` 再覆盖该清单。
- 审计逐文件复算 SHA-256、比对原件，检查入口、关键剧情及旧场景标识。该检查面向构建内容；授权凭据单独归档。
