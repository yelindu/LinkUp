# LinkUp

使用 **Cocos Creator 3.8.7 + TypeScript** 开发的 2D 竖屏水果连连看 Demo。

## 当前功能

- 6 × 6 棋盘、六种水果，默认单局 45 秒。
- 点击选择与取消、最多两次转弯的连线路径，包括棋盘外围绕行。
- 连线与消除反馈、提示、洗牌及无可行配对时自动重排。
- 生成时构造一条完整消除顺序，洗牌保留空位与水果数量。
- 开局与重开随机刷新 `PetHUD/Board` 的五个目标水果，允许重复；首项目标保证在初始主棋盘上存在一对可合法连通的水果。
- 按目标顺序成功消除后显示独立对号并更新 `0/5～5/5`；消除非当前目标的水果会清空收集进度。
- 完成五项目标或清空棋盘均可救援成功，切换开门图片与小猫庆祝动画；重开恢复待救援状态。
- HUD 的 `ProgressBar.progress` 随剩余时间同步减少，兼容旧场景的填充 Sprite。
- 倒计时、胜负判定与重开；动画期间输入限制与旧回调清理。
- 编辑器制作的结算界面绑定，不由脚本创建或重排结算视觉节点。
- 棋盘就绪后在后台加载背景音乐与八个音效，不等待音频才开局；首次点击后开始循环音乐，匹配、目标、提示、洗牌与胜负触发对应音效；重开清理旧声音。

## 代码结构

| 文件 | 职责 |
| --- | --- |
| `assets/scripts/LinkRules.ts` | 纯规则模块：路径判断、提示、棋盘生成与洗牌 |
| `assets/scripts/TileView.ts` | 单个图块显示、触摸和选中反馈 |
| `assets/scripts/GameController.ts` | 加载、棋盘绑定、计时、消除、结算和重开 |
| `assets/scene.scene` | 游戏场景 |
| `assets/resources/prefab/Tile.prefab` | 图块预制体 |
| `tests/` | 规则及控制器测试 |
| `docs/` | 接入说明、素材清单与 AI 素材生成记录 |

## 打开与运行

1. 安装 Cocos Creator 3.8.7，通过 Cocos Dashboard 导入本目录。
2. 等待编辑器生成缓存与类型声明，打开 `assets/scene.scene`。
3. 检查 `GameRoot` 上的 `GameController` 及场景引用，然后预览。
4. 若需要重新接线，参阅 [代码与场景接入说明](docs/game-code-guide.md)。

`library/`、`temp/`、`profiles/` 等本地缓存不纳入版本管理。首次导入时由编辑器生成。

## 验证

本机使用 Node.js 24.14.0 验证，执行：

```sh
node --test tests/game-controller.test.cjs tests/link-rules.test.mjs
```

控制器测试使用本机 Creator 安装内的 TypeScript 编译器，目前引用 Windows 默认安装路径。安装位置不同时，需调整 `tests/game-controller.test.cjs` 中的编译器路径。

2026-10-18 的本地验证：21 项测试通过，工程类型检查通过。规则测试对 100 个随机种子逐步回放生成的完整解法。

2026-10-19 的本地验证：37 项测试通过，工程类型检查通过。新增目标随机与首项可解、顺序收集、错误归零、独立对号、宠物状态、倒计时进度、音频事件、慢音频不阻塞开局及重开/超时清理测试。

控制器测试使用简化的 Cocos 环境，不替代真实编辑器、浏览器与手机试玩。当前不包含广告平台 SDK、埋点或正式投放验证；自动化 Agent 流程属于后续计划。

## 美术与制作记录

素材清单与生成记录位于 `docs/`，运行资源位于 `assets/resources/`。这些记录用于说明 AI 辅助素材制作过程。

- [概念 UI 素材说明](docs/concept-ui-assets.md)
- [图集说明](docs/linkup-atlas-512.md)
- [音乐、音效来源与播放方式](docs/audio-sources.md)

`art-source/` 中的历史原稿以及 `work/` 中的临时处理文件和备份保留在本地。
