# 校园资产审计与网页衍生资产

源文件全部保留。转换脚本为 `scripts/prepare_assets.py`，使用 Python、numpy、Pillow；任何工作目录都可运行脚本。它仅写入 `public/assets/`。

## 源文件

| 文件 | 实际内容 | 用途 |
| --- | --- | --- |
| mcmap.obj | Mineways 13 导出的校园 Minecraft 复原图；911,071 个源顶点、929,610 三角形 | 完整校园地形、广场、教学区、足球场；存在尚未完成建模的白线围框和边缘材质样板 |
| mcmap.mtl / caizhi.zip | 194 个声明材质及相应像素纹理 | 计算平均色；网页衍生模型没有外部纹理依赖 |
| p0_three_buildings.glb | 补充的 north_admin、activity_center、stadium 三建筑；23,348 三角形、14 纯色材质、22 primitives | 补充原 OBJ 不完整区域；节点使用同一世界坐标，不能逐节点再居中 |
| 校园俯瞰与运动场全景.png | 1089 × 1444 校园俯瞰图 | 校园平面参考；由用户提供的图片定位信息不等于建筑名称验证 |

GLB 自称生成器为 `SJZU P0 supplemental mechanical converter v1`；这一源 metadata 不足以证明它对应的学校或建筑名称。三个节点的语义应由校园研究与卫星对照确认，metadata 保留 `labelVerified: false`。

## 输出与加载

- `campus.glb`：整幅原校园的低多边形衍生模型；440,439 三角形、644,853 顶点，22.70 MB。所有材质平均色合入 vertex colors，只有一个 draw call。XZ 使用 2 米顶点聚类，Y 不聚类；细小装饰会随简化消失，整体区域没有裁切。
- `campus.glb.gz`：同一模型 gzip 压缩，约 3.19 MB，可使用浏览器 `DecompressionStream('gzip')` 解压后交给 GLTFLoader.parse。GLTFLoader 不直接识别 `.glb.gz`。
- `three-buildings.glb`：原补充 GLB 的无修改副本，约 1.98 MB，需和 campus.glb 共用 transform 才能对齐。
- `campus-meta.json`：源坐标、推荐 transform、建筑 bounds、材质、碰撞 rectangles、出生点。
- `campus-satellite.webp`：实拍参考图的缩小 WebP。
- `campus-model-topdown.webp`：直接从原 OBJ 顶面投影生成的俯瞰预览，正向 X 向右、正向 Z 向下；可识别已有复原与留空区域。
- `campus-collision-mask.png`：主要高层结构的俯瞰碰撞栅格审计图，白色为碰撞。

`campus.glb` 和 `three-buildings.glb` 均保留源坐标，根 group 应统一变换：

```js
root.scale.setScalar(meta.recommendedTransform.scale);
root.position.fromArray(meta.recommendedTransform.position);
```

源 bounds 是 `[-378.137, 0, -535.096]` 至 `[379.140, 70, 536.117]`。长边统一为 180 游戏单位，scale 为 `0.1680338064108243`，原地面 Y=3 映射至世界 Y=0。变换后 X 宽约 127.25，Z 范围为 `[-90,90]`。源最低 Y=0 来自导出基底。

## 补充建筑坐标

| 节点 | source min XYZ | source max XYZ | 三角形 |
| --- | --- | --- | ---: |
| north_admin | 164.073, 3, -374.986 | 256.917, 36.401, -291.822 | 4,012 |
| activity_center | 163.917, 3, -167.430 | 286.024, 35.422, 99.950 | 3,372 |
| stadium | -168.778, 3, 95.245 | 12.458, 28.997, 307.632 | 15,964 |

推荐中央广场出生点 source `[0,3,-230]`，已将对应 world 坐标写入 metadata。应由游戏运行时验证角色走动与摆放。

## 碰撞

66 个碰撞矩形由原 OBJ 和补充 GLB 的主要高于源 Y=12 结构顶面投影生成；使用 4 米源坐标栅格，再贪心合并。滤除树木植物和体育场跑道/球场/座椅等材质，没有用整栋 U 形楼的外包框填满中庭。

`collisionRectangles[].sourceXZ` 格式为 `[minX,minZ,maxX,maxZ]`；`worldXZ` 是已套用推荐 transform 的游戏坐标，不能再乘 scale。碰撞主要用于不可进入的楼体；不包含可破坏的游戏道具，也不替代可破坏系统。屋檐投影可能略保守，矩形需结合运行时视图审核。

## 检查和来源

已检查原卫星图、源 OBJ 顶面投影、碰撞栅格；已检查输出 GLB header、buffer 长度与 index count 一致。此文档记录资产级检查，实际浏览器材质效果和碰撞体验由游戏集成后验证。

用户提供的文件中没有附加重分发许可证。此轮未下载外部资产，未重分发 zip 里的原像素纹理；衍生模型仅使用计算得到的平均色及现有几何。未来发布时保留实际使用资源的来源记录。

## 近景精细模型（2026-10-02）

新增 `campus-detail.glb` 和 `campus-detail.glb.gz`，不覆盖远景模型或任一源文件。精细版本采用原 OBJ 全精度坐标，XZ/Y 均不聚类，保留源文件的全部 **929,610 三角形**，因此栏杆、窗格、小台阶和植物几何不会被 2 米聚类压扁。配色继续使用相同的材质平均色和植物着色规则；没有给源模型不存在的建筑或纹理细节添加虚构几何。

| 指标 | 远景 overview | 近景 detail |
| --- | ---: | ---: |
| 三角形 | 440,439 | 929,610 |
| 顶点 | 644,853 | 1,571,129 |
| GLB 字节 | 22,697,660 | 55,148,412 |
| gzip 字节 | 3,185,514 | 8,034,337 |
| draw calls | 1 | 1 |
| XZ 聚类网格 | 2 m | 0，原始全精度 |

detail 使用 RGBA8 normalized 顶点色，每个颜色元素按 4 字节对齐；一个 mesh、一个 primitive、一个材质，无外部纹理加载。`meta.lods.detail` 记录实际体积、顶点数、三角形、SHA-256、源 bounds、推荐 zoom 阈值和校验结果；源 bounds 与远景 metadata 完全一致，两模型共用原 `recommendedTransform`。补充的 `three-buildings.glb` 仍是另外一个共享资产，不应随着 overview/detail 切换重复叠加。

建议近景 zoom < 60 使用 detail，远景继续使用 overview；两者同时加载后只能显示其中一个，避免重复绘制。实际帧率与 LOD 切换结果由集成后的浏览器测试确认。

```powershell
python scripts/prepare_assets.py --mode detail
node scripts/validate-detail.mjs
```

生成器默认 `--detail-grid 0`，如需额外中等精度变体，可传 `--detail-grid 0.35` 或 `0.5`；这些参数会重新生成 detail 文件，当前交付为全精度版本。

验证通过：Three.js 0.180.0 的实际 `GLTFLoader.parseAsync` 成功，加载出一个 mesh、1,571,129 顶点、929,610 三角形；RGBA 顶点颜色正确绑定，材质没有纹理请求；源 bounds 完全匹配；全部 accessor 数值有限、索引不越界、GLB 容器和 buffer 长度正确、gzip 解压字节一致。转换前后源 OBJ、MTL、zip、补充 GLB 和远景 GLB/gzip 的 SHA-256 均保持不变。

`campus-detail-preview.webp` 是直接使用导出后的精细 mesh 数组绘制的教学楼近景斜视图，已人工检查窗带、屋顶边缘、楼前树木与围栏。该图用于资产几何审核；运行时视觉由 Three.js 的灯光、相机与材质设置决定。
