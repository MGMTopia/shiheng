# 食衡移动端开发说明

Expo SDK 57、React Native、TypeScript 和 Expo Router。Android 为当前试用平台，另有 iOS 和 Web。开始前阅读 [仓库约定](../AGENTS.md) 与 [Expo 约定](AGENTS.md)。任务和结果分别维护在 [开发计划](../docs/ROADMAP.md)、[状态记录](../docs/STATUS.md)。

## 启动与检查

使用 Node.js ≥22.13、pnpm 11.25.0。以下从仓库根目录执行。

```powershell
Set-Location mobile
pnpm install --frozen-lockfile
pnpm start
```

下列命令在 mobile/ 执行。原生能力使用匹配 SDK 的开发构建验证。

| 命令 | 用途 |
| --- | --- |
| `pnpm web` | Web 开发 |
| `pnpm android` / `pnpm ios` | Android SDK 与设备或模拟器 / macOS 与 Xcode |
| `pnpm typecheck` / `pnpm lint` | 类型与静态检查 |
| `pnpm test:domain` | 领域逻辑、备份、迁移、数据质量与边界条件 |
| `pnpm test:ui` | 渲染真实存储层与恢复横幅：记餐入账、重启后仍在、分区损坏恢复、全部清除（`tests/`） |
| `pnpm self-use:summary <csv>` | 汇总自用计时记录，见 [自用记录表](../docs/templates/self-use-log.md) |
| `pnpm i18n:check` / `node scripts/i18n-check.mjs --self-test` | 翻译与硬编码检查 / 检查器反例 |
| `pnpm catalog:check` | 主库与生成来源一致性及资料包异常检查 |
| `pnpm export:web` | 静态导出到 dist/。托管需支持子路径直接刷新 |
| `pnpm ci` | 顺序运行类型、Lint、领域、国际化、目录检查和 Web 导出 |

[移动端 CI](../.github/workflows/mobile.yml) 对 mobile/ 变更执行检查。签名 APK 另按 [发包流程](../docs/RELEASE.md) 构建和验签，切勿用 Web 构建结果代替设备验证。

快速记餐优先在领域测试里分别覆盖拆句、随包库匹配、歧义候选、模型回退和份量计算。再走用户实际操作的短流程，验证确认、入账和重启留存。发布前区分模拟模型响应、无 AICore 设备的离线回退，以及支持 AICore 的真机推理。测试环境和缺项记录在 [状态页](../docs/STATUS.md)。

## 工程入口

| 关注点 | 代码与说明 |
| --- | --- |
| 界面 | src/app/ 路由及五个标签、src/components/、src/constants/theme.ts、src/i18n/。遵循 [设计规范](DESIGN.md) |
| 食品 | src/data/ 仓库层、src/data/generated/、assets/catalog/、packs/。来源、许可、主库与资料包再生成见 [数据规范](../docs/DATA.md) |
| 快速记餐 | src/app/quick-log.tsx 负责确认。src/services/speech.ts 接收系统或浏览器转写，src/domain/system-meal.ts 决定系统模型或离线回退，src/domain/local-meal.ts 拆句，src/domain/ai-match.ts 匹配食物库。安卓 AICore 桥接在 modules/shiheng-meal-model/ |
| 扫码 | 普通扫码先查本机，用户同意后可按条码查询 Open Food Facts |
| 附近 | src/app/nearby.tsx 支持外部地图入口。src/services/nearby-places.ts 在用户选择附近餐馆后使用前台粗略定位和 Overpass |
| 本机数据 | src/store/nutrition-store.tsx、src/domain/persisted-state.ts 与 backup.ts 负责分区存储、迁移和恢复。JSON 用于恢复，CSV 用于分析 |
| 权限与更新 | [隐私与权限](../docs/PRIVACY.md) 说明原生与 Web 的差异。app.json 与 app.config.js 控制原生配置和可选 EAS Update，食品资料包独立更新 |

数据生成前先确认原始 Excel/JSON 与许可，再视需要从 mobile/ 运行 `python scripts/import-official-catalog.py`。打包前核对 [主库元信息](assets/catalog/README.md) 和 [资料包说明](packs/pack-au-supermarket/README.md)。不要将示例或估算标成正式测量。
