# 小猫救援序列帧 V2：每组 16 帧

沿用现有小猫形象，将待救援和获救庆祝分别制作成 16 帧版本；原来每组 8 帧的 V1 保留。使用内置 image_gen 分别生成 4 × 4 图，再按统一网格拆成 256 × 256 透明 PNG。除最后一帧复用首帧以形成循环外，各组包含 15 个不同的帧图。后续已将当前 PNG 替换为纯小猫分层版，草叶与木门为独立静态资源，最新使用方式见 `pet-rescue-layered-v1.md`。

| 状态 | 帧数 | 一轮时长 | 目录 |
| --- | --- | --- | --- |
| 眨眼与轻微呼吸 | 16 | 2.30 秒 | `assets/resources/Picture/pet_rescue/animations/waiting_v2/` |
| 举爪庆祝 | 16 | 1.60 秒 | `assets/resources/Picture/pet_rescue/animations/rescued_v2/` |

waiting 的第一帧停留 600ms，中间十四帧各 100ms，末帧停留 300ms；rescued 各帧均为 100ms。关键帧起点、持续时间、文件路径及 SHA-256 详见 `pet-rescue-animation-v2-manifest.json`。

## 交付内容

- 两组共 32 张独立透明 PNG，尺寸均为 256 × 256，当前内容仅包含小猫。
- `pet-rescue-waiting-v2-preview.gif`、`pet-rescue-rescued-v2-preview.gif`：循环预览，使用浅奶油色底。
- `pet-rescue-waiting-v2-sheet.png`、`pet-rescue-rescued-v2-sheet.png`：规范化的 4 × 4 帧图，尺寸均为 1024 × 1024，仅放在 docs 供检查。
- `pet-rescue-animation-v2-generation.json`：完整提示词与生成记录。
- `pet-rescue-animation-v2-manifest.json`：尺寸、播放时序、哈希与字节数。

本页列出的 V2 GIF、规范帧图和 generation 文件保留为初始合成版的制作记录；当前纯小猫及分层合成预览使用 `pet-rescue-layered-` 前缀，当前图片的校验值已更新到 V2 manifest。

## 检查与边界

已检查每组 16 帧、PNG 解码、固定尺寸、透明通道、外围留白、首尾内容相同；GIF 的帧数、循环和逐帧时长也已验证，并查看了拆帧后的总览。

本版增加闭眼、睁眼、头部起伏与举爪的中间姿态，但增加帧数不等于所有细节已达到生产动画的连续性。原合成版的门与叶片存在帧间差异，后续已改为静态分层资源；当前纯小猫的细小轮廓仍可能有绘制差异，属于动画草稿，需要在实际显示尺寸下继续确认。

本次仅新增图片及说明，不替换 V1，不改静态宠物图、场景、预制体或玩法脚本。尚未接入 Creator 或进行手机预览。

接入时固定同一个 Sprite 节点的位置、显示尺寸与锚点，按清单关键帧时间切换图片。运行使用独立透明 PNG，不使用带背景的 GIF 预览。

## 已生成的 Cocos AnimationClip

两段 `.anim` 与各自的 PNG 序列放在同一文件夹：

- `animations/waiting_v2/pet_waiting_v2.anim`：16 个 SpriteFrame 关键帧，2.30 秒，循环播放。
- `animations/rescued_v2/pet_rescued_v2.anim`：16 个 SpriteFrame 关键帧，1.60 秒，循环播放。

以上路径相对于 `assets/resources/Picture/pet_rescue/`。剪辑采用本机 Creator 3.8.7 的对象轨道格式，沿用现有图片 `.meta` 中的 SpriteFrame UUID；编辑采样率为 10，每个关键帧的实际时间与清单一致，waiting 首帧和末帧的停留时间保留。

使用时在宠物图片节点上同时添加 Sprite 和 Animation，将相应剪辑放入 Animation 的 Clips 列表。轨道直接作用于该节点的 `Sprite.spriteFrame`，不依赖子节点名称；若要开局自动播放，可将 waiting 剪辑设为 Default Clip 并启用 Play On Load。获救时切换到 rescued 剪辑。

本次只生成剪辑资源，没有自动挂载场景节点，也没有修改胜利判定或状态切换逻辑。

高分辨率源图及处理记录保存在 `work/pet-rescue-animation-v2-2026-10-19/`，沿用现有忽略规则。
