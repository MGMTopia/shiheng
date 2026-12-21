# 当前状态与验收证据

**2026-12-21 · 仅供开发者验证。** 1.1.5 在独立分支 `review/shiheng-1.1.5` 评审，基线为 837440e（1.1.4）。本次不更新 main 上的资料包清单，不分发 APK。任务见 [开发计划](ROADMAP.md)。

## 已核查的 Android 产物

- 本地 `mobile/release/shiheng-1.1.5-closed-trial.apk`，包名 au.shiheng.app，versionName 1.1.5，versionCode 10，native-code arm64-v8a。验签通过，证书 SHA-256 为 `ac260d4c097ec77aff91a3351da825db44a35af418538eae92aa7956318cda88`，与 1.1.4 一致。覆盖升级仍待真机验证。
- 权限整改后的当前包 SHA-256 为 `42C70CF9E621F3E624D7A828FF8B2BA15E70AE314612F02C8FBC232B2736842C`。整改前的包另存为 `shiheng-1.1.5-build10-pre-permission.apk`，哈希 `CBB5462C85607CA42168E8DB913287A1B164F6AC9A835E29236F3AF45BC99365`。旧哈希不得用于新包。
- 当前包 `aapt dump permissions` 为：`ACCESS_COARSE_LOCATION`、`CAMERA`、`INTERNET`、`ACCESS_NETWORK_STATE`、`ACCESS_WIFI_STATE`，以及应用自定义接收器权限。`RECORD_AUDIO`、`SYSTEM_ALERT_WINDOW`、`VIBRATE`、`USE_BIOMETRIC`、`USE_FINGERPRINT` 已从成品中移除。实体手机权限页尚未核对。
- 带 emulator 后缀的 x86_64 APK 只用于本机模拟器，不作为发包凭据。闭测包仅含 arm64，不能直接装到该 x86_64 模拟器。

## 已有能力和未完成验收

| 对应计划 | 现有证据 | 缺少的证据 |
| --- | --- | --- |
| A 英文 | Web 与 Android 模拟器跑过英文引导、中英切换、米饭记餐、扫码未命中、无 Key 拍照提示。Web 360px 宽首页可用。导出确认和全部清除确认可在网页显示 | 实体机双语全流程、损坏备份文件选择、放大字体 |
| B 食品 | 主库 official-1.1.5 有 13,680 条。前轮记录的 Weet-Bix 官网值为 355 kcal/100 g，本次查询 `off-weet-bix` 实际入库 353 kcal，蛋白质 12.4 g 和钠 270 mg 与前轮来源记录一致。Big Mac 库内 254.678 kcal / 458.61 mg 钠接近前轮官网记录 | 核对 Weet-Bix 标签版本与能量差异，验证资料包升级失败时的恢复 |
| C 存储 | Web 模拟日记写入失败后，切换语言不会清掉失败提示；清除故障并重试后刷新仍见白米饭。五个分区失败/重试由领域测试覆盖。模拟器重启后午餐白米饭仍在 | 实体机五区失败、强退恢复、1.1.4 覆盖升级和新装还原 |
| D 隐私 | Web 与模拟器重启后扫码联网仍关闭。模拟器拒绝相机、拒绝定位后仍可手输条码和选菜系。成品权限已去掉录音、悬浮窗、振动和生物识别声明。SecureStore 失败路径有领域测试 | 实体机密钥迁移及失败模拟、清除并重启、手机权限页 |
| 下轮语音 | 支持输入法听写、文字本地解析和可选 AI。照片及营养标签走可选识别流程 | 独立语音入口尚未交付 |

已有常用与全库搜索、图鉴、家庭分食、外食估算、到访记忆、菜单购物、分盒、奶茶、对比、钠来源和周报。按实际问题改进，避免从旧计划重新立项。

## 测试记录

分支同步前已复核闭测 APK 哈希、验签、权限和内置主库，资料包 1.0.2 的数据库和压缩文件均匹配本地清单。**暂不合并资料包更新。** 老版本读取 main 清单，且 `mobile/src/services/food-pack-install.ts` 先删除原库再向同一路径下载，网络失败或哈希不符时可能失去旧包。需同时评估旧客户端，不能只验证新版本。

2026-12-21 本轮重跑 `pnpm typecheck`、`pnpm lint`、`pnpm test:domain`、`pnpm i18n:check`、`pnpm catalog:check` 通过。Android 模拟器为 `tiktok_feed`，x86_64，Android 15。实体 Android、iOS、OTA、资料包 GitHub Release 和 14 天自用仍未做。历史记录见 [原交接](archive/食衡-临时开发计划与Agent交接.md)。

后续每次交付更新本页对应行，记录日期、提交或产物哈希、设备和语言、操作、观察结果、未测项与脱敏证据位置。旧包哈希不得用于新包。
