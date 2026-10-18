# LinkUp 512×512 精灵图

- 工程图片：C:\Users\30326\Desktop\LinkUp\assets\resources\linkup_atlas.png
- 配套描述：C:\Users\30326\Desktop\LinkUp\assets\resources\linkup_atlas.plist
- 尺寸：512×512，RGBA PNG，4列×4行，每格128×128。
- 单格内图片按比例缩放至112×112以内，四周至少8px透明边距。
- 占用9格，空白7格；坐标原点为左上角。
- PNG：144688字节（约141.3 KiB）。
- plist：3316字节；9帧，采用常见TexturePacker plist format 2。
- 成品复用此前image_gen生成的9张原始素材，通过确定性缩放和排版保证精确格子与留白。
- 原始图片及其已有.meta保留于C:\Users\30326\Desktop\LinkUp\art-source\linkup-v1，按原fruits/ui/fx子目录组织；已核对SHA-256一致。
- 迁移前未发现原图UUID被assets下的非meta非PNG文件引用。
- 打包脚本：C:\Users\30326\Desktop\LinkUp\work\build-sprite-sheet.ps1
- 坐标表：C:\Users\30326\Desktop\LinkUp\docs\linkup-atlas.json

| 帧名 | 列 | 行 | x | y | 宽 | 高 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| fruit_apple | 0 | 0 | 0 | 0 | 128 | 128 |
| fruit_banana | 1 | 0 | 128 | 0 | 128 | 128 |
| fruit_grape | 2 | 0 | 256 | 0 | 128 | 128 |
| fruit_strawberry | 3 | 0 | 384 | 0 | 128 | 128 |
| fruit_watermelon | 0 | 1 | 0 | 128 | 128 | 128 |
| fruit_orange | 1 | 1 | 128 | 128 | 128 | 128 |
| tile_base | 2 | 1 | 256 | 128 | 128 | 128 |
| tutorial_hand | 3 | 1 | 384 | 128 | 128 | 128 |
| particle_star | 0 | 2 | 0 | 256 | 128 | 128 |

验证：PNG可解码、严格512×512，逐像素检查9个占用格和7个空格、至少8px透明边距；plist可解析为XML并包含9个帧；已查看成品。
尚未在Cocos编辑器确认plist导入、接入场景或进行真机显示验证。
旧的art-validation-2026-10-18.json是原始交付时的历史记录，其中旧资源路径现已迁移到art-source；当前路径以本说明为准。

