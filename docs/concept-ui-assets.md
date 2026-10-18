# LinkUp 概念图拆分素材

资源位置：C:\Users\30326\Desktop\LinkUp\assets\resources\concept_ui
交付日期：2026-10-18
数量：22张独立PNG，总计637442字节（约622.5 KiB）。
以docs/concepts/linkup-gameplay-concept.png为视觉参考，通过内置image_gen重新生成独立UI部件；水果、方块底板、手指和星光复用现有精灵图。
这些是按参考风格重建的组件，不是对概念图逐像素的无损图层还原。

## 素材清单

| 分组 | 文件名 | 尺寸 |
| --- | --- | --- |
| backgrounds | background.png | 360×640 |
| branding | logo_link_up.png | 384×112 |
| branding | text_nice_match.png | 384×80 |
| panels | hud_panel.png | 512×72 |
| panels | progress_track.png | 256×32 |
| panels | progress_fill.png | 256×32 |
| buttons | button_hint_base.png | 256×96 |
| buttons | button_shuffle_base.png | 256×96 |
| icons | icon_clock.png | 64×64 |
| icons | icon_hint.png | 64×64 |
| icons | icon_shuffle.png | 64×64 |
| icons | icon_pairs.png | 64×64 |
| icons | tutorial_hand.png | 128×128 |
| board | tile_base.png | 128×128 |
| board | tile_selected_frame.png | 128×128 |
| fruits | fruit_apple.png | 128×128 |
| fruits | fruit_banana.png | 128×128 |
| fruits | fruit_grape.png | 128×128 |
| fruits | fruit_strawberry.png | 128×128 |
| fruits | fruit_watermelon.png | 128×128 |
| fruits | fruit_orange.png | 128×128 |
| fx | particle_star.png | 128×128 |

## 如何搭建
- 背景单独铺底，保持宽高比，使用布局控制适配；它是唯一不透明图片。
- 所有其余图均有透明通道。水果放在tile_base上，tile_selected_frame放在最上层。
- button_hint_base与button_shuffle_base只含按钮外观，图标和文字独立叠加。
- 倒计时00:32、剩余配对数16、Match the fruits!、Hint、Shuffle与底部说明建议使用Label，并跟随运行时状态更新。
- LINK UP与NICE MATCH!保留概念图中的装饰字设计，已生成独立透明图。如果需要本地化，可后续换成Label。
- hud_panel可复用于顶部状态条和右侧计数底板；若使用九宫格，应在编辑器结合实际导入后的边界设置切分，当前未自动配置九宫格。
- progress_fill与progress_track由代码绘制圆角渐变基础形状，以便精确控制尺寸；进度显示需由运行时组件裁切或控制填充。
- 两个连接点之间的连线、粒子移动和缩放动画由运行时绘制与驱动，不烘焙进水果。
- 原先linkup_atlas.png与plist保持不变；场景实现时从图集或这套独立图片中选择一种水果资源引用方式，避免重复打包。
- 高分辨率新增原稿保存在art-source/concept-ui-v1，不在运行时资源目录内。

## 检查结果
每张PNG可解码，实际尺寸与清单一致；已检查所有像素的可见/透明存在性，背景没有透明孔洞，选中框中心透明。
已查看实际导出的素材总览，ZIP中包含22张PNG。
尚未进行Cocos场景接线、九宫格配置、图集合批或手机显示验证。
asset-manifest.json记录尺寸、字节数、生成方式与SHA-256；generation-prompts.json记录所有image_gen提示词与参考来源。

## 交付
- assets/：独立图片
- linkup-concept-assets.zip：assets文件夹的压缩包
- asset-overview.png：总览
- asset-manifest.json：资源清单与验证哈希
- generation-prompts.json：生成和选中框修正提示词

