# mg-assets

独立 MG 动画美术与动画素材库。基础协议 0.1.0，人物姿态扩展 0.2.0-draft.1。

本库负责资产、状态、图层、锚点及预览。mg-director 与 mg-renderer 的适配尚待双方确认。

## 本地使用

需要 Python 3.10+，无需第三方运行依赖。

```sh
python3 scripts/catalog.py
python3 scripts/validate.py
python3 -m http.server 3000 --bind 0.0.0.0
```

打开服务根目录的图鉴。图鉴包含资产浏览、部件检查、姿态和光影调节、组合试验。预览中的变换只证明浏览器演示能力。

## 文档

- [美术规范](docs/art-direction.md)
- [资产协议](docs/protocol.md)
- [来源与授权](docs/licenses.md)
- [男女主关节重绘与美术验收](docs/joint-redesign.md)
- [渲染器对接提案](docs/renderer-handoff/joints-0.2.md)
- [女主资产说明](docs/female-character.md)
- [扩充计划](docs/roadmap.md)

## 固定版本引用

消费者应以完整 Git commit SHA 固定本库版本，先加载 `registry/index.json`，再按需加载资产 manifest。文件路径均相对仓库根目录。发布 tag 前必须通过校验和人工美术评审。当前无正式 release，不能把 main 当作稳定接口。

## 更新

新增资产源文件和 manifest，运行 catalog 与 validate，检查图鉴后提交 PR。破坏性协议变更提升主版本并保留迁移说明。所有文件变更都会更新 SHA-256。禁止覆盖已发布版本中的文件后继续沿用相同版本。

人物实际装配审阅入口为 `rig-review.html`，包括男女主各六种姿态。旧版身体组装已标记 withdrawn，读取资产时必须检查 status 与 productionUse。V2 是待美术审阅的离散姿态素材，不可宣称已经完成任意角度网格变形。
