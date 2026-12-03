# 人物关节与姿态替换对接提案 · 0.2

## 核查范围

已只读核查 `ridtaikong-create/mg-renderer` 的 main 提交 `35485502eeb3ed4774943bd4afc42a47f9f8cb5a`。核查文件包括 `docs/protocol.md`、`schemas/asset-manifest.schema.json`、`p0/Composition.tsx`、`p0/model.ts` 与 `public/test-art/manifest.json`。本次没有修改渲染器仓库。

P0 manifest 格式为 `0.1.0-p0.1`，坐标为 design-pixel，x 向右、y 向下、顺时针旋转。它声明 bone bind、layer transform、zIndex 和 anchors。P0 实际 Composition 仍将身体整体 SVG 与两条手臂线分开绘制，尚未读取本库图集、遮挡区域或网格权重。协议文档描述的后续能力不等于已实现能力。

## 本库的交付

身体美术为单独绘制的图集部件。图集划分只提取已经独立绘制的对象，不从完整人物插画切出身体。头部沿用原画，保留角色脸与发型。连续袖、连续裤装用于深屈曲替换，同时保留带延伸的上臂、前臂、大腿、小腿供后续骨骼与网格实验。

局部 sourceRect 包含透明余量。绘制使用局部 pivot 或显式目标矩形，geometry 与 poseAssemblies 记录两者的换算。预览版是姿态离散替换，不声明支持任意角度骨骼插值。

## 遮挡与排序

稳定排序键为 z，数值相同时保持声明顺序。远侧肢体先于裤装、躯干，近侧前臂在躯干之后。肩根圆头至少延伸进肩胛遮挡区域。躯干衣服外轮廓覆盖臂根，不能将肩端横线画到可见层。衣袖与腕部保留长重叠段，腕部藏在袖口之下。

髋与膝深屈曲优先选择连续裤装替换，保留原有骨骼语义作为定位参考。不要将完整站姿刚片任意旋转成坐姿。膝弯褶皱和内侧挤压阴影属于专用姿态画面。

mask 提案为局部 alpha mask，作用于当前 layer 后再参与 z 排序。mask 不改变骨架或锚点。当前 P0 无此能力，消费端应返回 `CAPABILITY_UNSUPPORTED`，不能静默丢弃。

## 手机与手型

使用 relaxed、open、phone-grip 三种独立手型。持握时先画后侧掌与手指，再画唯一 phone instance，最后画前侧拇指遮挡层。手机画面不烘焙文字。释放时转移同一 instanceId 的 owner，并替换手型。不能把道具简单挂在手背中心。

## 建议的下一版扩展

`character.pose-modules@0.2.0-draft.1` 定义 sourceRect、poseAssemblies、专用连续部件与每姿态绘制顺序。它是本库局部预览格式，尚未成为渲染器正式能力。

未来 `character.mesh2d` 须共同确认以下内容。

- 每个 mesh 的 positions、uv、triangles、bindPose，与资产像素空间的映射。
- boneIndices 与归一化 weights，单顶点最大影响数及不允许镜像的视图。
- 肘膝保护区、轮廓锁定顶点、纹理拉伸上限、深屈曲切换到专用姿态的阈值。
- mask 空间、父变换继承、混合前后顺序、边缘预乘 alpha 与采样边界。
- 版本锁、未知字段失败策略，以及 renderer 输出与本库画面逐项对照的验收证据。

这些字段当前只作为提案，不生成虚假的网格数据或宣称渲染器已支持。

## 美术验收

男女主分别提供站姿、抬手、屈肘、屈膝、坐姿、握持手机。验收必须看完整装配、透明背景、关节近景和姿态切换。Schema、骨长及图片连通检查仅提供技术证据，最终美术批准必须单独记录。当前默认为待美术审阅。

[核查的 mg-renderer 源码版本](https://github.com/ridtaikong-create/mg-renderer/tree/35485502eeb3ed4774943bd4afc42a47f9f8cb5a)
