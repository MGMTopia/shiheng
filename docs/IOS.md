# iOS 上手清单

食衡用 Expo 57（React Native），界面、记账、食物库、备份等共用代码理论上可直接跑在 iPhone 上。目前**从未在 iOS 上构建或运行过**，下面是 2026-12-24 读代码得出的差距，不是测试结果。产品仍以 Android 为先（[产品目标](PRODUCT.md)），iOS 何时开工按 [开发计划](ROADMAP.md) 定。

## 1. 先决条件与费用

| 事项 | 现状与做法 |
| --- | --- |
| 编译机 | iOS 只能用 macOS 上的 Xcode 编译签名。当前开发机是 Windows。不要在非苹果硬件上装 macOS 虚拟机：违反苹果许可，也不稳定 |
| 云端构建 | [EAS Build](https://docs.expo.dev/build/setup/) 用 Expo 的云端 Mac 构建，命令 `eas build --platform ios`。[Expo 定价页](https://expo.dev/pricing) 写免费档含 15 次 iOS 构建，未写明是否按月重置，开工时再核 |
| 苹果开发者账号 | 每年 99 美元。上架、TestFlight 和[内部分发](https://docs.expo.dev/build/internal-distribution/)（ad hoc，按设备 UDID 白名单，每年最多 100 台 iPhone）都需要。只构建模拟器包不需要 |
| 免费 Apple ID | 只能在 Mac 上用 Xcode 装到自己手机，签名 7 天过期。EAS 文档未说明能否用免费 Apple ID，按不能处理 |
| 其他可选 | 租云端 Mac（按时计费）或借、买二手 Mac mini，适合要用 Xcode 调试原生问题时 |

费用需负责人决定：项目倾向免费加打赏，99 美元年费是做 iOS 版的固定成本。

## 2. 配置缺口（`mobile/app.json`）

- [ ] **包名。** 未设 `ios.bundleIdentifier`。Android 是 `au.shiheng.app`，建议沿用同名。一经上架不可更改。
- [ ] **构建号。** `eas.json` 用 `appVersionSource: local`，需加 `ios.buildNumber`，每次出包递增，对应 Android 的 `versionCode`。
- [ ] **构建配置。** `eas.json` 只有 Android 的 `buildType: apk`，需加 iOS 的 `preview`（`distribution: internal`）和 `production` 配置。
- [ ] **隐私清单。** App Store 要求 `PrivacyInfo.xcprivacy`，在 `ios.privacyManifests.NSPrivacyAccessedAPITypes` 里声明。AsyncStorage 用到 UserDefaults（[Expo 示例](https://docs.expo.dev/guides/apple-privacy/)给的理由码是 `CA92.1`），文件读写可能涉及文件时间戳。具体理由码要查各依赖在 `node_modules` 里自带的清单，或按苹果审核邮件补。
- [x] **权限说明。** 相机、相册、定位的中英文说明已在 `mobile/locales/{zh,en}.json` 的 `ios` 段，加密声明 `usesNonExemptEncryption: false` 已设。
- [ ] **语音权限说明。** 若做第 3 节的系统语音，需补 `NSSpeechRecognitionUsageDescription` 和 `NSMicrophoneUsageDescription`，中英文各一份。
- [ ] **图标。** iOS 用 `./assets/images/icon.png`，需确认无透明通道、1024 px，并在真机看圆角效果。

## 3. 只接了 Android 的功能

| 功能 | Android 做法 | iOS 现状 | iOS 方案 |
| --- | --- | --- | --- |
| 语音记餐 | `src/services/speech.ts` 调系统识别窗口（`RecognizerIntent`） | 返回「不可用」，只能用键盘听写 | 接 iOS 语音识别（SFSpeechRecognizer，可用现成 Expo 模块或自写原生模块），zh-CN / en-AU 各测一遍 |
| 机内拆句模型 | `modules/shiheng-meal-model` 只有 `android/`，调 AICore | `systemMealModel` 为 null，自动走离线拆句 | 可选：iOS 26 的端侧 Foundation Models，仅部分机型可用。先不做也不影响使用 |
| 程序更新提示 | `android-update-card.tsx`、`android-updates.ts` | 不显示 | iOS 由 App Store / TestFlight 更新，不需要 |
| 备份排除 | `plugins/with-android-data-cleanup.js` 把数据排除出系统云备份 | **未处理**：iOS 默认把应用 Documents 等目录备份到 iCloud | 先按 [隐私规范](PRIVACY.md) 决定日记是否允许进 iCloud 备份，再给数据库和存储目录设不备份标记，或写明随 iCloud 备份 |
| 文件共享 | — | `expo-file-system` 开了 `enableFileSharing`，「文件」App 可看到应用的 Documents | 核对那里会出现哪些文件（导出、资料包、数据库），不该暴露的移出或关掉 |

## 4. 共用但须在 iPhone 上验证

- **食物库。** `catalog-sqlite-provider.tsx` 用 `require('../../assets/catalog/foods.db')` 打包 22 MB SQLite，首次启动复制。核对复制耗时、版本升级时换库、可用空间不足。
- **资料包。** `food-pack-install.ts` 下载、校验 SHA-256、切换。核对后台切走、断网和重启。
- **存储与恢复。** AsyncStorage 五个分区、损坏恢复、全部清除，以及 SecureStore 中的 AI Key（`faceIDPermission` 已写明不用面容识别）。
- **扫码与拍照。** `expo-camera` 条码扫描、`expo-image-picker` 选图。
- **下馆子。** `nearby-places.ts` 走 Overpass，iOS 同样可用。另可考虑 MapKit 附近搜索（免费，无需 Key），只在 iOS 有。
- **字体。** 英文衬线标题在 iOS 用 Georgia（`src/constants/theme.ts`），系统自带。
- **界面。** 刘海和灵动岛安全区、返回手势、键盘遮挡、系统大字体、深色模式（如支持）。
- **分享与导出。** `expo-sharing` 导出 JSON 备份和 CSV，从「文件」App 导入恢复。

## 5. 建议顺序

1. 负责人决定是否开通开发者账号，以及 iCloud 备份口径。
2. 补第 2 节配置，先用 EAS 构建**模拟器包**（不需要付费账号），在模拟器上跑通首次启动、食物库、记餐、备份恢复。运行模拟器本身仍要一台 Mac（借或租均可）；没有 Mac 就跳过这步，直接走第 3 步。
3. 有付费账号后，用内部分发装到真机，按第 4 节逐项验证。
4. 再做语音（第 3 节），最后考虑端侧模型和 MapKit。
5. 结果按 [发包流程](RELEASE.md) 的方式记入 [状态](STATUS.md)，iOS 单列，不用 Android 或 Web 结果代替。
