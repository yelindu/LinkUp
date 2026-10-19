# 小猫动画与静态环境分层

按当前两组 16 帧动画拆分。小猫保留为透明序列帧；草叶、花朵、木门与锁从序列中移除，独立为静态资源。原来两组 8 帧历史版本不作替换。

使用内置 image_gen 按现有素材重建分层资源。原图中被木门遮挡的小猫下半身需要补绘，因此不是原始文件的无损分层导出。

## 资源位置

所有图层统一使用 256 × 256 透明画布，按同一显示尺寸与中心锚点叠放。

| 图层 | 文件 | 作用 |
| --- | --- | --- |
| 后层环境 | `assets/resources/Picture/pet_rescue/environment/garden_back.png` | 固定的草叶和花朵，两种状态共用 |
| 小猫待救援 | `assets/resources/Picture/pet_rescue/animations/waiting_v2/waiting_00.png` 至 `_15.png` | 仅含小猫的眨眼、呼吸序列 |
| 小猫获救 | `assets/resources/Picture/pet_rescue/animations/rescued_v2/rescued_00.png` 至 `_15.png` | 仅含小猫的举爪庆祝序列 |
| 关闭的前门 | `assets/resources/Picture/pet_rescue/environment/gate_closed_front.png` | 关闭的木门和锁，固定在小猫前方 |
| 打开的前门 | `assets/resources/Picture/pet_rescue/environment/gate_open_front.png` | 打开的木门和锁，获救时切换 |

新版小猫 PNG 沿用已有路径、文件名和 SpriteFrame UUID。对应的 `pet_waiting_v2.anim`、`pet_rescued_v2.anim` 仍指向同一组资源，保留 16 个关键帧及 2.30 秒、1.60 秒循环时序。

## 建议节点层级

```text
PetRoot
  Grass       Sprite：garden_back
  Cat         Sprite + Animation：只播放小猫序列
  Gate        Sprite：closed/open 静态图片
```

上述顺序为从后到前的绘制顺序；三个子节点保持相同的位置、显示尺寸、中心锚点。Animation 组件挂在 Cat 节点，因为现有剪辑直接控制同节点的 `Sprite.spriteFrame`。

Cat 的 Sprite 使用 `Size Mode = RAW`，取消勾选 `Trim`，UITransform 保持 256 × 256。每帧原始画布相同，但非透明裁切框的尺寸和偏移不同；使用 TRIMMED 或开启 Trim 会丢失原画布的统一对齐基准。需要缩小宠物时统一调整 PetRoot 的缩放。关闭 Trim 能消除裁切设置引入的额外跳动，帧图本身的细微绘制差异仍需单独判断。

待救援猫帧在制作时统一缩放至画布中的 218 × 218 区域并水平居中，避免门遮挡脸和爪子；这一位置已写在图片留白里，节点不需要逐帧调整。其下半身由前层关闭的门遮住。

待救援时使用关闭的门和 waiting 动画；救援成功时切换为打开的门和 rescued 动画。草叶图层始终保持同一张图片，不参加动画。重开时恢复关闭的门及 waiting 动画。

这里只交付分层图片与接入说明，没有改动场景层级或玩法状态切换代码。

## 备份与记录

被替换的原始合成帧、对应 `.meta`、`.anim` 及原时序清单保存在 `work/pet-rescue-layered-2026-10-19/originals/`。

- `pet-rescue-layered-v1-generation.json`：完整生成提示词与来源。
- `pet-rescue-layered-v1-manifest.json`：当前分层资源校验记录。
- `pet-rescue-layered-waiting-cat.gif`、`pet-rescue-layered-rescued-cat.gif`：纯小猫循环预览。
- `pet-rescue-layered-waiting-preview.gif`、`pet-rescue-layered-rescued-preview.gif`：固定环境与小猫合成的循环预览。

GIF 铺有浅色背景用于查看；实际游戏使用透明 PNG。图片重导入时 Creator 可更新裁切信息，但应保留已有 SpriteFrame UUID。尚未在实际场景中验证布局与遮挡。
