# 音乐与音效来源记录

## Cozy Puzzle In-Game 1

- 作者：MintoDog。
- 来源页面：https://opengameart.org/content/cozy-puzzle-in-game-1
- 原始下载：https://opengameart.org/sites/default/files/cozy_puzzle_in-game_1_bpm118.mp3
- 项目文件：`assets/resources/audio/music/cozy_puzzle_bgm.mp3`。
- 下载日期：2026-10-19。
- 授权：来源页面标注 CC0 1.0 Universal。
- 授权说明：https://creativecommons.org/publicdomain/zero/1.0/
- 完整授权文本：`assets/resources/audio/music/CC0-1.0.txt`。
- 自愿署名建议：`Music: Cozy Puzzle In-Game 1 by MintoDog (CC0), via OpenGameArt.org`。

选择依据：作者将原曲标注为休闲解谜、放松、Bossa Nova、可循环，配器标签包含长笛、萨克斯与槌击乐器；适合作为水果连连看和小猫救援界面的背景音乐。下载的是作者原曲，没有使用其他用户的混音版。

## 文件检查

- 原始 MP3 文件，未剪辑、转码或改变音量。
- 大小：5,209,989 字节，约 4.97 MiB。
- Windows MediaPlayer 识别到音轨，报告时长 130.2465 秒，约 2 分 10 秒。
- SHA-256：`534ce0956812e31814605b33216fabfa82ea5ef39375197573806659ab6fec21`。
- 原作者说明可循环；本次未在游戏内试听或检验循环接缝。

## Cocos Creator 接入方式

GameController 先刷新棋盘并开始游戏，再自动创建音乐和短音效两个 AudioSource，在后台从 resources/audio 加载九段音频；开局不等待音乐下载与解码，无需在检查器手动绑定。背景音乐开启循环，音量为 0.2；音效不循环，音量为 0.5。首次触摸或鼠标点击后才开始音乐；若点击时音频仍未就绪，加载完成后会自动补启动，已经结算或销毁时不会启动。

音频文件已统一移至 assets/resources/audio，保留来源与授权文件。胜利或失败时停止音乐并播放结算音效；重开停止旧音效并从头播放背景音乐。场景销毁时停止两个音源并解除全局输入监听。

## 配套音效：Kenney

下载日期：2026-10-19。以下音效从原作者发布的两个素材包中挑选，文件保持原始 Ogg Vorbis 音频数据，仅按游戏用途重命名；没有把全部素材包导入运行资源。

- Interface Sounds：https://kenney.nl/assets/interface-sounds
- 原包下载：https://kenney.nl/media/pages/assets/interface-sounds/fa43c1dd4d-1677589452/kenney_interface-sounds.zip
- Music Jingles：https://kenney.nl/assets/music-jingles
- 原包下载：https://kenney.nl/media/pages/assets/music-jingles/f37e530b9e-1677590399/kenney_music-jingles.zip
- 两个原作者页面均标注 Creative Commons CC0，原包也包含相同授权说明。
- 项目中的原包授权：`assets/resources/audio/sfx/Kenney-Interface-Sounds-License.txt` 与 `assets/resources/audio/sfx/Kenney-Music-Jingles-License.txt`。
- 自愿署名建议：`Sound effects by Kenney (kenney.nl), CC0`。

| 建议用途 | 项目文件（位于 assets/resources/audio/sfx） | 原包 | 原文件 | 时长 |
| --- | --- | --- | --- | --- |
| 选择水果 | `tile_select.ogg` | Interface Sounds | `Audio/pluck_001.ogg` | 0.1024 秒 |
| 成功消除 | `match_success.ogg` | Interface Sounds | `Audio/confirmation_002.ogg` | 0.5390 秒 |
| 完成一项目标 | `target_complete.ogg` | Interface Sounds | `Audio/glass_003.ogg` | 0.1237 秒 |
| 配对失败或进度归零 | `match_error.ogg` | Interface Sounds | `Audio/error_003.ogg` | 0.5335 秒 |
| 提示 | `hint.ogg` | Interface Sounds | `Audio/question_002.ogg` | 0.3325 秒 |
| 洗牌 | `shuffle.ogg` | Interface Sounds | `Audio/switch_004.ogg` | 0.5000 秒 |
| 救援胜利 | `rescue_win.ogg` | Music Jingles | `Audio/Pizzicato jingles/jingles_PIZZI07.ogg` | 1.3240 秒 |
| 超时失败 | `time_up.ogg` | Interface Sounds | `Audio/error_008.ogg` | 0.1393 秒 |

八个音效合计 83,529 字节，约 81.6 KiB，均为 44,100 Hz。已检查来源 ZIP 的完整性，以及各 Ogg 文件的 Vorbis 标识、页边界、结束标记和时长；未进行解码试听或游戏内混音验证。

音效采用单通道 AudioSource.clip/play，新的事件替换上一个短音效，避免连续操作时堆叠，也能在重开时立即停止。完成当前目标优先播放 target_complete；消除非目标水果且导致已有进度归零时播放 match_error；普通消除播放 match_success；胜利或失败优先播放相应结算音效。动画未完成就超时或重开时，不会再播放旧回调的成功音效。单个音频加载失败时输出警告并继续游戏。
