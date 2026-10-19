# 小猫救援序列帧 V1

本批使用内置 image_gen，以现有 `pet_waiting.png` 和 `pet_rescued.png` 为参考生成两张 4 × 2 动画图，再按等分网格拆帧、统一到固定透明画布，并将最后一帧替换为第一帧。不是原生 Spine 工程，也不包含骨骼、蒙皮或 `.skel` 文件。

## 动画资源

| 状态 | 帧数 | 单帧尺寸 | 一轮时长 | 图片目录 |
| --- | --- | --- | --- | --- |
| 待救援：眨眼与轻微呼吸 | 8 | 256 × 256 | 2.30 秒 | `assets/resources/Picture/pet_rescue/animations/waiting/` |
| 获救：举爪庆祝 | 8 | 256 × 256 | 1.32 秒 | `assets/resources/Picture/pet_rescue/animations/rescued/` |

两组均使用透明 PNG，文件名按 `_00` 至 `_07` 排序。首尾帧内容相同，画布大小、留白与居中规则一致；帧间时长并不相等，准确关键帧起点和每帧持续时间见 `pet-rescue-animation-v1-manifest.json`。

GIF 仅供预览，铺有浅奶油色底；游戏应使用透明 PNG 序列。两张规范化帧图放在 `docs/` 中方便检查，不重复放入运行资源目录。

## 质量边界

这是一版可用于接入预览的 AI 序列帧草稿。已逐帧查看动作与角色一致性，但细小轮廓、门和叶片仍存在帧间绘制差异；固定画布及首尾一致不代表所有装饰已做到逐像素静止。正式使用前应在实际显示尺寸下评估跳动，必要时继续修帧，或把角色与门、植物拆层后制作动画。

已验证每组八帧、256 × 256 尺寸、透明通道、12px 外围透明留白、可见内容、首尾哈希相同，以及 GIF 的八帧结构、循环设置和逐帧时长。尚未在 Creator 或手机中运行。

## 后续接入

沿用同一个宠物 Sprite 节点，按状态选择一组序列，依据清单的关键帧时间切换 SpriteFrame。保持节点位置、显示尺寸和锚点一致，不根据每帧可见轮廓重新调整节点。256px 是图片画布尺寸，界面中仍按宠物区的实际尺寸显示。

正常游戏时播放 waiting；通过任意胜利途径救援成功时播放 rescued；重新开局时切回 waiting。序列播放方式可在接入时选择循环或播放一次后停留，本次只提供素材和循环预览，不修改玩法。

当前保存的静态宠物图片、场景与脚本不作替换。

## 文件

- `pet-rescue-waiting-preview.gif`：待救援循环预览。
- `pet-rescue-rescued-preview.gif`：获救循环预览。
- `pet-rescue-waiting-sheet.png`：待救援规范帧图，4 × 2 排列。
- `pet-rescue-rescued-sheet.png`：获救规范帧图，4 × 2 排列。
- `pet-rescue-animation-v1-generation.json`：完整提示词、输入与生成记录。
- `pet-rescue-animation-v1-manifest.json`：尺寸、哈希、关键帧时间与总字节数。

高分辨率原始图及处理记录保存在 `work/pet-rescue-animation-2026-10-19/`，沿用项目现有忽略规则。
