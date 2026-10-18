# LinkUp

使用 **Cocos Creator 3.8.7 + TypeScript** 开发的 2D 竖屏水果连连看 Demo。

## 当前功能

- 6 × 6 棋盘、六种水果，默认单局 45 秒。
- 点击选择与取消、最多两次转弯的连线路径，包括棋盘外围绕行。
- 连线与消除反馈、提示、洗牌及无可行配对时自动重排。
- 生成时构造一条完整消除顺序，洗牌保留空位与水果数量。
- 倒计时、胜负判定与重开；动画期间输入限制与旧回调清理。
- 编辑器制作的结算界面绑定，不由脚本创建或重排结算视觉节点。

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

控制器测试使用简化的 Cocos 环境，不替代真实编辑器、浏览器与手机试玩。当前不包含音效、广告平台 SDK、埋点或正式投放验证；宠物救援与自动化 Agent 流程属于后续计划。

## 美术与制作记录

素材清单与生成记录位于 `docs/`，运行资源位于 `assets/resources/`。这些记录用于说明 AI 辅助素材制作过程。

- [概念 UI 素材说明](docs/concept-ui-assets.md)
- [图集说明](docs/linkup-atlas-512.md)

`art-source/` 中的历史原稿以及 `work/` 中的临时处理文件和备份保留在本地。
