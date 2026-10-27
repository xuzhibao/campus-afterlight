# 项目约束（用户指令，2026-10-27）

- 当前 P0：以根目录 ember-campus-source.zip 为 UI 和校园模型标准。原包保留在 reference/ember-campus-source/ember-campus；运行入口为 src/ember/app.js。
- 不再使用此前的 UI。不得向新入口引入 rpg-desktop.css、rpg-classic.css、rpg-compact.css 或旧 UI 组件树；需要的 RPG 业务逻辑通过适配器接入压缩包的窗口、列表、菜单和 PNG 图标。
- 用户已要求删除 ui-ux-pro-max；本机技能目录已移除。后续对话不要使用或重新安装该技能，除非用户明确撤销此要求。
- 用户暂时要求停止验证测试。当前不要运行测试、审计、浏览器验收或新增验收工作区；先完成 P0 重构，等待用户恢复验证。
- 保留现有角色存档、业务模块、用户模型脚本和原始资产。校准迭代草稿已隔离在 output/p0-archive-baseline/pre-refactor，不属于当前 P0。
