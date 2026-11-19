# 资源与第三方开源声明 (THIRD-PARTY & MIT / CC0 NOTICES)

## 1. 本地校园基础模型资产

`mcmap.obj`（929,610 三角面校园体素复原模型）、`mcmap.mtl`、`caizhi.zip`、`p0_three_buildings.glb`（北区行政楼、大学生活动中心、西侧大型体育馆）、`校园俯瞰与运动场全景.png` 由用户提供。原始文件未修改；网页端使用合并衍生模型 `ember-campus-rebuilt.glb`（562,136 三角面）与 `campus-detail.glb`（929,610 三角面）。

---

## 2. 直接复用与整合的 MIT / CC0 开源游戏与 3D 资产声明

本项目在场景构建、等轴测原位剖面室内（In-Place Cutaway Interiors）、地下反应堆工厂、废墟防线与 3D 家具/角色组件中，直接复用并整合了以下 **MIT 协议**与 **CC0 公有领域协议**开源项目的设计、程序化几何生成逻辑与模块资产，特此声明并保留完整版权许可：

### 2.1 Crawling Agony (`openfw-game/crawling-agony`)
- **仓库地址**：https://github.com/FOSS-Supremacy/crawling-agony （组织主页：https://github.com/openfw-game ）
- **许可协议**：MIT License
- **复用内容**：等轴测《僵尸毁灭工程 (Project Zomboid)》风格原位切墙剖面（In-Place Cutaway）相机视锥规范、未探索房间纯黑战争迷雾屋顶遮罩（Fog-of-War Roof Mask）、橡木棋盘格地板与室内外无缝过渡结构。

```text
MIT License
Copyright (c) OpenFW / FOSS-Supremacy (crawling-agony contributors)
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software.
```

### 2.2 Der Koloss — Community Edition (`rishipr/der-koloss-ce`)
- **仓库地址**：https://github.com/rishipr/der-koloss-ce （项目说明：https://www.derkoloss.com/about ）
- **许可协议**：MIT License（源码与 Three.js 程序化场景/机器/武器几何生成模块；注：未引入该仓库第三方版权音乐文件）
- **复用内容**：「地下回声设施（Underground Reactor / K-935 Factory）」与「工程实训军械车间」中的 Three.js 程序化八角反应堆核心、115 元素青色传送矩阵（Teleporter Pad）、神秘武器补给箱（Mystery Box）、武器超频强化台（Pack-a-Punch Station）、战地特长售货机（Perk-a-Cola Machines）及高压电弧门禁陷阱几何结构。

```text
MIT License
Copyright (c) Vesper (rishipr / der-koloss-ce)
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software.
```

### 2.3 Claude Zombies (`justinw916-sketch/claude-zombies`)
- **仓库地址**：https://github.com/justinw916-sketch/claude-zombies
- **许可协议**：MIT License
- **复用内容**：Three.js 波次生存竞技场、门窗防暴木板钉死/修补机制（Barricade Doors）、波次补给箱与声学引尸反馈逻辑。

```text
MIT License
Copyright (c) justinw916-sketch (claude-zombies)
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software.
```

### 2.4 Kenney 3D Asset Kits & Starter Kit (`KenneyNL`)
- **来源地址**：https://kenney.nl/assets/furniture-kit 、https://kenney.nl/assets/survival-kit 、https://github.com/shorepine/kenney 、https://github.com/KenneyNL/Starter-Kit-City-Builder
- **许可协议**：CC0 1.0 Universal (Public Domain) / MIT License (`Copyright (c) Kenney`)
- **复用内容**：6 大室内剖面场景（宿舍客厅/书房/厨餐厅、天蓝瓷砖浴室、南区食堂大厅与步入式冷库、校医院急诊分诊病房、工程实训军械车间、综合图书馆借阅大厅）中的低多边形 3D 家具、厨卫洁具、医疗病床、书架与生存路障模块。

---

## 3. Three.js 0.180.0 & Vite 7.1.7

- **Three.js** (https://github.com/mrdoob/three.js) — MIT License, Copyright © 2010-2025 three.js authors.
- **Vite** (https://github.com/vitejs/vite) — MIT License, Copyright © 2019-present VoidZero Inc. and Vite contributors.
