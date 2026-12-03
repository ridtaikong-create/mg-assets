# 资产交换协议草案 0.1.0

mg-renderer 接口尚未确认。本文描述本库的数据及图鉴解释方式，rendererCapabilities 按资产记录 pending 或 proposed。

## 坐标与加载

路径相对仓库根目录，禁止绝对路径与 .. 段。单位为资产画布像素，原点左上，x 向右，y 向下。角度为顺时针度。anchor 的 position 在所属图层局部坐标中，未指定 layer 时属于资产画布。变换顺序为局部 pivot 平移到原点、缩放、旋转、目标位置平移。z 数值越大越靠前。

每个 manifest 包含 id、name、category、format、tags、view、dimensions、layers、anchors、states、compatibleAssets、source、license、files、preview、version、status。registry/index.json 仅存轻量搜索字段及 manifest 路径。manifest 中 files 为每个文件登记 SHA-256，更新由 catalog 脚本生成。

## 人物与交互

人物文件使用 atlas 与 sourceRect 指定原图区域。每个 layer 定义 pivot、parent、position 和 z，parent 引用同一人物内的层。左右共享美术时必须标明 mirrored。骨架默认长度、动作允许范围和遮挡关系由 manifest 登记，不能根据图片尺寸推断骨长。

binding 包含 hostAsset、hostAnchor、guestAsset、guestAnchor、instanceId。道具在任一帧只能有一个 owner，持有到放下应转移同一 instanceId。坐姿需让 pelvis 与 seat anchor 对齐，再解算脚底与地面接触。当前图鉴仅展示简化组合，尚未实现通用绑定和 IK。

首批人物的手与前臂、小腿与鞋为合并部件，源素材与锚点供拆分返修，尚不满足完整手腕和踝关节动画。头发和五官亦未独立，不能支持表情替换。禁止把这些能力标为已支持。

## 状态与动态内容

状态只列出真实可展示的状态。动态文字槽含 bounds、allowedContent、maxLength，由调用者供应内容。禁止在底图中烘焙伪文字。动画描述使用局部层角度关键帧及 duration，具体插值、骨骼求解、Lottie 支持均待渲染器确认。

## 相容性

compatibleAssets 表示视觉搭配经过本库示例检查，并非渲染器兼容承诺。缩放应先匹配人物身高与家具座高。素材 view 与地平线条件必须相符。不同构图通过可用 cropRegions 约束，超出原图不可生成新视角。

机器可读结构位于 `registry/manifest.schema.json`。标准库 validate 脚本补充校验路径、文件哈希、层级环与引用完整性。schema 可交给消费端的 JSON Schema 验证器使用。

## 待协调问题

- 渲染器是否采用本库的像素空间、旋转方向和父层偏移语义。
- 图集矩形、透明 PNG、SVG 光照混合是否可直接加载。
- 手部绑定的实例所有权、释放事件及 IK 求解约定。
- 表情层替换、关键帧插值、动态字体与文字溢出协议。
- 远近景统一的世界单位、地面透视及家具座高标尺。

## 人物姿态扩展 0.2.0-draft.1

详见 `docs/renderer-handoff/joints-0.2.md`。`poseAssemblies` 每项按 partId 引用 layer，再将 sourceRect 映射到人物画布内的 rect，最后以矩形中心应用 reflection 和 rotation。rect 不改变部件源像素，pose 层的稳定排序为 z。每姿态的 joints 与 boneLengths 是实际装配的二维投影测量。连续上身校准使用同一缩放比，按颈与腰标记对齐。

深屈曲使用独立绘制的连续上身与裤装变体。扩展四肢有绘制的关节延伸，但仍标为 deformation-study-only，不能据此宣称任意骨骼旋转合格。姿态切换目前是离散替换，不提供自动补间。

status 为 withdrawn 或 productionUse 为 blocked 的旧身体资产禁止作为推荐生产素材。它们保留原 ID 及 replacement，以便消费者显式迁移。art-review 表示提供实际画面供审阅。rendererCapabilities 中 proposed 与 pending 都不代表渲染器已实现。
