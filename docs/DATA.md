# 食品数据规范

[主库生成记录](../mobile/assets/catalog/README.md) 和 [资料包清单](../mobile/packs/pack-au-supermarket/manifest.json) 记录各自产物版本。两库可能含相同条码，总数不能直接相加。搜索默认“常用”只展示精选。

## 来源与分层

- 澳洲官方值、海外对照、连锁菜单、包装标签、家庭配方、个人修正和 AI 估算要能区分。保留来源、地区、时间、单位及置信说明。USDA 不代替澳洲数据，Open Food Facts（OFF）不代表零售商。保留 [FSANZ 许可文件](../mobile/src/data/generated/LICENCE-FSANZ.txt)、署名、局限性说明和各数据集许可记录。新数据源先核查用途，不抓取零售商内部库。
- 原生主库使用 SQLite，Web 使用内存目录。保留随包澳洲官方库、现有海外对照和精选包装层。新增大批包装商品优先走可选资料包，考察常吃清单命中率、包体和搜索速度后再决定扩库。禁止以覆盖率为由无差别打包。
- 普通搜索和已安装条码库离线可用。条码精确查询优先自定义、已启用包、主库；本机修正保留原值可切换。联网仅按 [隐私规范](PRIVACY.md) 的例外执行。

## 标识和记录

1. 同类可收起，详情能选具体来源。不同 GTIN、品牌规格不得混成一个可记条目。按 [中文名称规范](../mobile/assets/catalog/zh-names-guide.md) 保留双语检索。
2. 历史主库与资料包有不同 ID 前缀。按规范化 GTIN 识别同一商品，检查 UPC-A/EAN-13 前导零。保留已写入日志的 foodId，避免直接批量改名。切换来源、升级、卸载资料包后验证既有记录、个人覆盖和历史营养快照。
3. 每份与每 100 g/ml 分开，固体用 g、液体用 ml，转换须有依据。钠用 mg，宏量与纤维用 g。kJ/kcal 切换不应改变原始量。家常合菜按个人份额计算，连锁菜单已含用油时不重复调整。

## 质量与复核

- 对包装、联网、AI 和手工录入检查负值、未知值、盐与钠换算、糖和碳水、饱和脂肪与总脂肪、能量及计量基准。未知不能填成零。包装数据每 100 g 钠 >40,000 mg 标未知，宏量合计 >105 g 或单项 >100 g 隔离。阈值用于筛查，不能据此猜测缩放倍数。官方异常保留出处，逐条查证。
- 每次导入留证据，包含 ID、来源版本或标签、原值、单位、转换、处理原因和复核结果。回归样本包括 0813636020676、9066085111001。先前库内样本见 [交接记录第 11 节](archive/食衡-临时开发计划与Agent交接.md)，仍须核对原始材料。
- 在 mobile/ 下按需执行 `pnpm import:catalog`、`pnpm import:off`。更新主库版本和统计，执行 `pnpm catalog:build`、`pnpm catalog:check` 和 `pnpm test:domain`。检查源数据、目录元信息、生成的 foods.db 与说明一起交付。校验通过只表明检查项通过。

## 可选资料包

构建脚本未传版本时会使用 1.0.0。先对照清单和已发布版本，明确指定新版本。以下 PowerShell 示例从 mobile/ 执行，会写入资料包目录，先保留旧产物。

```powershell
$env:FOOD_PACK_VERSION = Read-Host '输入本轮资料包版本'
if ([string]::IsNullOrWhiteSpace($env:FOOD_PACK_VERSION)) { throw '必须指定版本' }
pnpm pack:build
pnpm catalog:check
```

[包内说明](../mobile/packs/pack-au-supermarket/README.md) 列出文件与哈希。版本独立于 APK。发布验证见 [发包流程](RELEASE.md)。
