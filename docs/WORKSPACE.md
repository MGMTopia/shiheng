# 项目目录索引

当前交付看 [状态](STATUS.md)，任务优先级看 [开发计划](ROADMAP.md)，协作规则看 [AGENTS.md](../AGENTS.md)。

| 位置 | 内容 |
| --- | --- |
| [mobile/](../mobile/) | Expo 应用。`src/app/` 是界面，`src/domain/` 是记餐等领域逻辑，`src/data/` 是食物库仓库，`src/services/` 是设备和网络能力，`modules/` 是原生桥接。构建和测试命令见 [移动端开发说明](../mobile/README.md) |
| [mobile/assets/catalog/](../mobile/assets/catalog/) 和 [mobile/packs/](../mobile/packs/) | 随 APK 的主库、名称规则、可选资料包。来源和更新看 [食品数据规范](DATA.md) |
| [docs/visual/](visual/) 和 [mobile/DESIGN.md](../mobile/DESIGN.md) | 当前视觉参考、已确认的素材和界面取舍。App 实际使用的图片仍在 `mobile/assets/` |
| [docs/archive/](archive/) | 早期方案、原始交接、研究报告及校样和旧品牌稿。历史文件内的路径与措辞沿用归档时的语境 |
| [.github/workflows/](../.github/workflows/) | 移动端自动检查。签名、版本号和分发流程见 [发包说明](RELEASE.md) |

## 本机文件

这些目录在开发机器上按需生成，克隆后可能为空。

| 位置 | 用途 |
| --- | --- |
| `mobile/release/` | 签名 APK、历次试用包及单独标明的本机模拟器包。正式和预发布状态以 [状态页](STATUS.md) 与 GitHub 资产为准 |
| `mobile/tmp-apk/` | 当前构建日志、安装检查和模拟场景脚本。`archive/native-snapshots/` 存历次原生工程备份，`archive/apk-assembly/` 存旧封装脚本及配套中间文件，`archive/sdk-inspection/` 存 SDK 检查材料 |
| `mobile/android/`、`mobile/dist/`、`mobile/node_modules/` | 当前原生工程、Web 导出和已安装依赖。重新生成或清理前核对是否有手工改动 |
| `mobile/data-raw/`、`mobile/credentials/` | 本机原始导入材料和 Android 签名资料。查找材料时使用 [数据规范](DATA.md) 和 [发包说明](RELEASE.md) |
| `ops/visual/`、`.codex-attachments/` | 本地视觉交接、参考图和聊天附件。需要共享的设计素材经核对后放入 `docs/visual/` |

根目录的 [旧交接入口](../食衡-临时开发计划与Agent交接.md) 保留给已有链接。研究报告和旧品牌稿从 [历史索引](archive/README.md#早期研究与品牌) 查找。
