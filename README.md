# 食衡 Shíhéng

食衡帮助澳洲家庭用中英文记录饮食，尤其关注合菜分食、用油、份量和营养来源。当前以个人离线使用和 Android 小范围试用为主，尚未上架。

**接手开发先看 [当前状态](docs/STATUS.md)，再从 [开发计划](docs/ROADMAP.md) 选任务。** 自动检查、真机验收和对外发包分别记录。

| 要解决的问题 | 去哪里看 |
| --- | --- |
| 找源码、设计、报告、安装包与本机构建记录 | [项目目录索引](docs/WORKSPACE.md) |
| 服务谁、保留哪些体验、怎样衡量 | [产品目标](docs/PRODUCT.md) |
| 本机启动、测试、工程目录 | [移动端开发说明](mobile/README.md) · [设计规范](mobile/DESIGN.md) |
| 食品来源、单位、条码与更新 | [食品数据规范](docs/DATA.md) · [中文名称规范](mobile/assets/catalog/zh-names-guide.md) |
| 权限、联网、AI 与清除范围 | [隐私与权限](docs/PRIVACY.md) |
| 测试包、版本号、验签、分发 | [发包流程](docs/RELEASE.md) |
| 做 iOS 版要补什么、费用与顺序 | [iOS 上手清单](docs/IOS.md) |
| 旧方案为何保留或调整、研究报告 | [历史资料与取舍依据](docs/archive/README.md) |
| Agent 应更新哪些文件 | [协作约定](AGENTS.md) · [移动端约定](mobile/AGENTS.md) |

## 本地启动

在仓库根目录执行，环境要求见移动端开发说明。

```powershell
Set-Location mobile
pnpm install --frozen-lockfile
pnpm start
```
