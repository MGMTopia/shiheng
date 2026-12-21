# Android 试用发包流程

当前按未上架、小范围签名 APK 试用设计。先看 [当前产物与阻塞项](STATUS.md)。下列为操作规范，发布、邀请或上传需另有授权。

## 版本和归档

- 日常开发无需调号。发包负责人检查已安装测试、已分发及已上传的最高 versionCode，新交付包用更高编号，首次上架也不重置。原样重发同一文件沿用编号。统一修改 mobile/app.json 的 expo.version 和 android.versionCode。
- 保留 1.1.5（10），修订包用更高编号。下一轮可用 1.2.0-beta.1、1.2.0-beta.2、1.2.0-rc.1，正式版去后缀。示例不占号，不锁定首次上架版本。“食衡 2.0”指产品方案。
- 脚本输出 `mobile/release/shiheng-<版本>-closed-trial.apk`，同名会覆盖。先在受控位置留存旧包，再以版本和构建号归档，例如 shiheng-1.2.0-beta.1-build12.apk。记录提交号、文件哈希、证书指纹、分发范围和日期。保管原签名及备份。若原密钥或配置缺失，停止打包，避免脚本自动创建不匹配的密钥。

## 每个候选包的检查顺序

1. **冻结来源。** 核对 git status，包含新增翻译、依赖锁、配置、源码及必要数据，排除真实日记、设备截图、凭据和临时产物。工作区存在未提交改动时标明来源。记录可复现提交后再外发。
2. **构建。** 在 mobile/ 运行 `pnpm ci` 和 `pnpm build:android-apk`。脚本会 clean prebuild，先保护原生目录中的手工改动。改权限、依赖、版本时不要用 --resume。原生变化须重建 APK。
3. **检查最终 APK。** Android SDK Build Tools 在 PATH 时执行下列命令，对比旧包签名、包名 au.shiheng.app、版本和 [权限规则](PRIVACY.md)。核对内置数据库与 OTA 配置。签名不一致、禁用权限残留、验签失败或版本错误时停止外发。

```powershell
$version = (Get-Content app.json -Raw | ConvertFrom-Json).expo.version
$apk = "release/shiheng-$version-closed-trial.apk"
aapt dump badging $apk
aapt dump permissions $apk
apksigner verify --print-certs $apk
Get-FileHash -LiteralPath $apk -Algorithm SHA256
```

4. **真机验证。** 用测试数据导出 JSON，分别测全新安装和从 1.1.4 原地覆盖。已装 code 10 的设备也测升级。检查 [双语、故障与恢复矩阵](ROADMAP.md)。卸载重装不能证明升级成功。iOS、Web 结果单列，不阻塞仅限 Android 的试用。
5. **试用。** 先自用，稳定后建议邀请 2–3 名中英文用户。随包给出安装说明、哈希、已知限制、备份方式和反馈入口。第 7 天排查痛点，14 天比较记录效率，第 30 天评估是否扩大到 10–30 人。扩大前准备双语任务、退出条件、隐私复核和反馈处理规则。出现丢记录、恢复失败、异常联网、严重统计错误或英文主流程阻断时暂停分发，用同签名更高版本修复，不要求卸载或降级。

## 相互独立的更新方式

- **程序**　当前手动覆盖。app.config.js 仅配置项目 ID 时开启 EAS Update。启用前核对 runtimeVersion、preview/production 和实际 Wi-Fi 行为。OTA 不替换原生依赖、个人记录或资料包。当前 eas.json 的 production 也输出 APK，未来转商店再评估 AAB 与 [签名连续性](https://developer.android.com/studio/publish/app-signing)。
- **食品资料包**　先验证 [资料包](DATA.md) 的 foods.db、manifest.json 与压缩资产。发布时使用清单匹配的 pack-au-supermarket-v<版本> 标签，确保资产可取再让 main 清单指向该版本。验证 Release 下载与 main 回退地址、SHA-256、旧包升级、断网、损坏回滚和卸载后日记保留。用户手动检查、确认后 Wi-Fi 下载，禁止启动时静默替换。资源未就绪则明确限定只测随包库或隐藏不可用入口，不宣称资料包已可用。
