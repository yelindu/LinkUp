# LinkUp 第一版代码与接入

工程：C:\Users\30326\Desktop\LinkUp
版本：Cocos Creator 3.8.7
代码已写入 assets/scripts。没有修改 scene.scene、Tile.prefab 或工程设置。

## 三个文件
1. LinkRules.ts：纯TypeScript规则。0代表空格；正整数代表水果类型。带一圈外围空格的搜索允许最多两次转弯，返回端点和拐角。负责找提示、保持空位的洗牌，以及带完整消除顺序的棋盘生成。
2. TileView.ts：一个格子的显示和点击，复用Background、Fruit、Selected三个子节点。运行时自动挂载，不需要手动挂到预制体。
3. GameController.ts：加载图片，绑定36个格子，管理选择、动画锁、计时、提示、洗牌、胜负、重开。唯一需要手动挂载的组件。结算界面由用户在编辑器制作，代码只负责绑定和更新，不创建视觉节点或修改布局。

## 在编辑器接入
1. 保存当前场景，等待三个脚本导入完成。
2. 选中 Canvas/GameRoot，将资源管理器里的 assets/scripts/GameController.ts 拖到属性检查器。
3. 确认只有一个GameController组件；不要挂到每个Tile上。
4. 参数建议：
   - Round Seconds：45。
   - Board Node：可以留空，自动查找GameRoot/Board；也可以把Board拖进来。
   - Tile Prefab：现有Board有36个Tile时可以留空，直接复用当前节点。Board为空时自动加载resources/prefab/Tile。
   - Fruit Frames：数组保持Size=0，自动按路径加载。若手动赋值，必须6张齐全，顺序为苹果、香蕉、葡萄、草莓、西瓜、橙子。
   - Art Directory：Picture/concept_ui。这是相对于assets/resources的目录。
   - Result Panel、Result Title、Result Message、Restart Button：结算UI完成后拖入对应节点或Label；未制作时可以留空。
5. Board的子节点顺序必须按从左到右、从上到下排列，共36个Tile，每个Tile都有Background、Fruit(Sprite)、Selected。
6. 保持Layout的GRID、水平起始、固定6列、从左到右和从上到下。将特效放在GameRoot/Effects，不放在Board下，避免影响布局。
7. 点击编辑器预览按钮。在浏览器确认水果不再全是苹果、计时从00:45开始、剩余配对数为18。

## 当前节点兼容
- HUD/TimerLabel与HUD/PairsLabel用于数字。
- InstructionLabel用于说明和错误提示。
- NiceMatch只在消除后短暂显示。
- HintButton用于提示。
- ShuffleButton或当前场景中的ShuffeButton用于洗牌。
- ResultPanel或当前场景中的ResulePanel用于结算。优先使用检查器绑定；留空则尝试在GameRoot下按名称查找。不自动绘制遮罩、卡片、文字或按钮，不改变已有节点位置、尺寸和样式。
- HUD/progress_track上的ProgressBar优先用于倒计时，直接设置progress为剩余时间/总时长；也兼容ProgressTrack名称。没有ProgressBar时仍支持旧HUD/ProgressTrack/ProgressFill的Sprite填充。
- 若存在GameRoot/PetHUD/Board，则复用其从左到右排列的五个目标格，每格须有Fruit子节点及Sprite。开局与重开时随机换图，允许重复；首项目标取自新棋盘完整解法的第一对，因此当下即可合法消除，无需先清除其他水果。
- PetHUD/Board/icon_complete可作为对号模板，与目标格同级时会被隐藏并复制到各个目标格内部，不计为第六个目标。也可直接在每格内放icon_complete；没有模板时自动加载现有对号资源，在各格右下方创建36×36的标记。
- PetHUD/progress_track/label显示0/5～5/5。按序消除当前目标的水果后增加一项并显示对应对号；实际消除非当前目标水果时进度归零、清空对号；仅选错两格且未消除不会归零。
- PetHUD/Pet内优先切换gate_closed_front与gate_open_front两个节点；若旧场景仅有关闭的门，则在原Sprite上切换现有开门图片。rescued_00上的Animation须包含pet_waiting_v2和pet_rescued_v2剪辑，分别用于开局和胜利。
- 五个目标连续完成或主棋盘清空，都会胜利并打开门、播放庆祝动画。超时不触发救援；重开清零进度与对号、恢复关闭的门和待救援动画。
- GameController在棋盘就绪后后台加载resources/audio中的背景音乐和八个音效，不等待音频才开局，也不需要新增场景绑定。音乐与音效使用独立AudioSource，音量分别为0.2和0.5；首次触摸或鼠标点击后启动音乐，若点击时尚未加载完则在加载完成后补启动，胜负时停止，重开从头播放。短音效采用单通道替换，避免叠加；单个音频加载失败不阻断玩法。
- 提示和洗牌节点需要有合适的UITransform点击区域，建议256×96；脚本保留现有布局和尺寸。

## 用户制作ResultPanel
建议层级（父级和名称可自行调整，显式拖拽引用即可）：
ResultPanel
  Mask
  Card
    Title（Label）
    Message（Label）
    RestartButton
      Label

制作完成后，在GameRoot的GameController中绑定：
- Result Panel：整块ResultPanel节点。
- Result Title：Title上的Label组件。
- Result Message：Message上的Label组件。
- Restart Button：RestartButton节点。

推荐ResultPanel放在Canvas下、GameRoot后面，保证遮挡游戏界面；使用这种层级时请显式拖入Result Panel。
ResultPanel设置默认隐藏；运行时开局会隐藏，胜负时显示。
Mask做成铺满屏幕的半透明遮罩，并添加BlockInputEvents阻止点击穿透；卡片图片、按钮外观、排版和动画由用户决定。
重开事件由代码自动绑定，不需要再在Button的Click Events中重复添加restart。
如果采用GameRoot/ResultPanel/Card/Title、Message、RestartButton的默认命名，也可以自动找到子节点。
结算UI暂未完成时不会阻止玩法测试；结束会停止游戏并在InstructionLabel显示结果。可在测试时暂把Round Seconds设为5来快速检查失败界面。

## 应当看到的行为
- 点击水果时只对Fruit节点播放1→1.1→1的缩放，底板和棋盘保持不动；连续点击先重置旧动画。点击第一个水果显示Selected，再次点击取消。
- 第二个水果不同或路径不通时改选第二个，并显示说明。
- 匹配成功后短暂显示连线和水果缩放，0.2秒后只隐藏格子内容，不删除格子根节点。
- 动画期间暂时忽略其他格子点击，计时继续。
- 提示高亮一对可消除水果。
- 洗牌保留已消除的空位以及剩余水果数量。
- 无可消除配对时自动洗牌。
- 倒计时为0后停止操作并显示失败；全部消除则显示胜利。
- PLAY AGAIN重开会取消上一局回调，重置选择、棋盘、时间和配对数。

## 面试讲解建议
先讲Board二维数组与Tile节点分离，再讲带方向与转弯次数的搜索，最后讲状态锁与重开取消回调。
棋盘生成先求出占用格子的可移除配对顺序，再给每一对赋水果类型；这比随机打散成对水果更有可验证性。
任意玩家消除顺序仍可能遇到无解局面，因此每次消除后检查剩余可行配对，必要时重新生成剩余布局。

## 验证
- 已用Cocos安装内的TypeScript编译器及工程现有声明进行noEmit类型检查。
- 37项Node测试通过：9项规则测试、28项以轻量Cocos替身运行真实控制器/TileView代码的状态与反馈测试。
- 规则测试对100个随机种子逐步回放完整解法。
- 控制器测试覆盖启动、空棋盘实例化、连点锁、提示洗牌、动画期间超时、重开取消旧回调、最后一对胜利、加载失败、保留自制结算布局，以及结算UI未完成时的容错。
- 宠物目标测试覆盖100局首项可解、五项连续完成提前胜利、非目标消除归零、对号与数字同步、超时/重开清理、门和动画切换、真实HUD命名的ProgressBar及旧场景兼容。
- 音频测试覆盖首次交互解锁、八个实际事件触发、胜负停止音乐、重开不叠加音源、取消旧匹配回调、加载失败容错、慢音频不阻塞棋盘、提前点击后补启动音乐，以及超时/场景销毁后的异步加载。
- 控制器替身测试不等于真实Cocos运行；尚未在编辑器里挂组件、启动真实浏览器预览或做手机测试。

运行逻辑测试：
node --test tests/game-controller.test.cjs tests/link-rules.test.mjs

类型检查：
node "C:/ProgramData/cocos/editors/Creator/3.8.7/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js" --project tsconfig.json --noEmit --skipLibCheck

## 参考
Cocos 3.8资源动态加载：https://docs.cocos.com/creator/3.8/manual/zh/asset/dynamic-load-resources.html
Cocos 3.8组件属性装饰器：https://docs.cocos.com/creator/3.8/manual/zh/scripting/decorator.html

当前版本不包含音效、广告SDK出口、埋点或正式投放验证。

