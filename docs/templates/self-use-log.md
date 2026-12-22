# 自用 14 天记录表

口径来自 [产品目标](../PRODUCT.md#怎样判断是否好用)：从开始选择记餐入口计到确认写入，记下每一次，包括没做完和失败的，不只挑成功样本。

## 用法

1. 把 `self-use-log.csv` 复制到仓库根目录的 `self-use/`（已被 git 忽略，真实记录不入库），删掉示例行。
2. 每次记餐后填一行。手机秒表即可。
3. 第 7 天和第 14 天在 `mobile/` 下运行 `pnpm self-use:summary ../self-use/self-use-log.csv`，把汇总结果（不含原始记录）写入 [STATUS](../STATUS.md)。

## 列

| 列 | 填法 |
| --- | --- |
| date / time | 本地日期 `YYYY-MM-DD`、时间 `HH:MM` |
| language | `zh` 或 `en`，按当时的应用语言，中英文分开统计 |
| device | 设备型号 |
| scenario | `favourite` 常吃单品；`reuse-meal` 昨日整餐复用；`single` 普通单品；`mixed-dish` 熟悉的家常合菜；`first-multi` 首次录入多道餐食 |
| entry | 入口：`quick` 常吃/快捷、`search` 搜索、`voice` 语音、`text` 整句拆分、`scan` 扫码、`reuse` 复用、`photo` 拍照 |
| seconds | 耗时，整数秒。没完成也填放弃时的耗时 |
| completed | `y` 写入成功；`n` 放弃或失败 |
| corrections | 确认前改了几处：换食物、改份量、改餐次、删误拆项，各算一次 |
| failure | 没完成或出错时简述原因，如「搜不到」「拆错」「扫码失败」「语音没识别」 |
| oil_unsure / portion_unsure | 对用油、份量拿不准填 `y` |
| notes | 其他，例如资料包是否开启、是否离线 |
