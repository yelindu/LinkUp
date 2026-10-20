import {
    _decorator, Animation, AudioClip, AudioSource, BlockInputEvents, Button, Color, Component, Graphics, input, Input, instantiate, Label,
    Layers, Layout, Node, Prefab, ProgressBar, resources, Sprite, SpriteFrame, UITransform, Vec3,
} from 'cc';
import { createBoard, findHint, findPath, shuffleBoard } from './LinkRules';
import type { Board, Cell } from './LinkRules';
import { TileView } from './TileView';

const { ccclass, property } = _decorator;
/**
 * 回合状态：loading 加载资源；playing 接受操作；resolving 播放消除动画；
 * won / lost 为结算状态；error 表示初始化失败。
 * 正常流程：loading → playing ↔ resolving → won/lost，重开后回到 playing。
 * resolving 仍继续计时，因此动画期间也可能从 resolving 转到 lost。
 */
type GameState = 'loading' | 'playing' | 'resolving' | 'won' | 'lost' | 'error';
const ROWS = 6;
const COLS = 6;
// 水果编号从 1 开始，对应此数组与 fruitFrames 的下标加 1，手动赋图时须保持顺序。
const FRUITS = ['apple', 'banana', 'grape', 'strawberry', 'watermelon', 'orange'];
const SOUND_NAMES = ['tile_select', 'match_success', 'target_complete', 'match_error', 'hint', 'shuffle', 'rescue_win', 'time_up'] as const;
type SoundName = typeof SOUND_NAMES[number];

/**
 * 连连看游戏控制器，通常挂在包含 Board、HUD、按钮和特效层的 GameRoot 节点上。
 *
 * 分工：LinkRules 处理数值棋盘和连线计算，TileView 处理单格显示与触摸，
 * 本组件负责将两者连接起来，管理加载、选择、动画、计时、提示、洗牌和结算。
 * 棋盘数据是游戏事实来源；修改数据后须同步 TileView，不能只改图片判断消除。
 * 使用 @property 的字段可在 Cocos 检查器配置，private 字段只保存运行时状态。
 */
@ccclass('GameController')
export class GameController extends Component {
    /** 单局时长，单位为秒，默认 45；初始化时要求为有限正数，重开时重新读取。 */
    @property({ tooltip: 'Length of one round, in seconds.' })
    roundSeconds = 45;

    /** 棋盘容器；未指定时从当前节点下查找 Board，其子节点必须全是按行排列的格子。 */
    @property(Node)
    boardNode: Node | null = null;

    /** 仅当棋盘没有子节点时使用；留空则加载 resources/prefab/Tile。 */
    @property(Prefab)
    tilePrefab: Prefab | null = null;

    /** 可手动按 FRUITS 顺序设置全部六张图；数组为空时自动加载，只设置部分图片会报错。 */
    @property({ type: [SpriteFrame], tooltip: 'Optional: apple, banana, grape, strawberry, watermelon, orange.' })
    fruitFrames: SpriteFrame[] = [];

    /** 图片目录，相对于 assets/resources，不带开头斜杠。 */
    @property({ tooltip: 'Relative to assets/resources, without a leading slash.' })
    artDirectory = 'Picture/concept_ui';

    /**
     * 编辑器制作的结算面板；优先使用手动绑定，其次查找 GameRoot 或其父节点下的默认名称。
     * 面板可为空，游戏仍能完成结算；若存在 InstructionLabel，则在其中显示结果。
     * 控制器只切换面板显隐和更新文字，不负责创建结算卡片或调整其布局。
     */
    @property({ type: Node, tooltip: 'Your editor-built result panel. Optional until the UI is ready.' })
    resultPanel: Node | null = null;

    /** 结算标题，例如通关或时间耗尽；未手动绑定时尝试查找面板内的 Title。 */
    @property(Label)
    resultTitle: Label | null = null;

    /** 结算说明，显示通关方式或失败鼓励文案；默认查找 Message。 */
    @property(Label)
    resultMessage: Label | null = null;

    /** 重开按钮；自动注册 Button 点击事件，无 Button 时兼容 TOUCH_END。 */
    @property({ type: Node, tooltip: 'Your result panel restart button; the controller binds its touch event.' })
    restartButton: Node | null = null;

    @property({ type: SpriteFrame, tooltip: 'Blue button image used on the timeout result.' })
    resultLoseButtonFrame: SpriteFrame | null = null;

    private resultWinInfo: Node | null = null;
    private resultLoseInfo: Node | null = null;
    private resultWinTime: Label | null = null;
    private resultLoseLabels: Label[] = [];
    private resultRestartLabel: Label | null = null;
    private resultButtonSprite: Sprite | null = null;
    private resultButtonFrame: SpriteFrame | null = null;
    private resultPetAnimation: Animation | null = null;
    private resultClosedGate: Node | null = null;
    private resultOpenGate: Node | null = null;

    /** 所有交互入口先检查状态，避免加载未完成或动画中途修改棋盘。 */
    private state: GameState = 'loading';
    // board 是规则数据；tiles 按行排列，只负责把数据映射到场景中的格子。
    private board: Board = [];
    private tiles: TileView[] = [];
    /** PetHUD/Board 的五个目标水果，仅更新图片，保留编辑器中的节点布局。 */
    private targetSprites: Sprite[] = [];
    private targetTypes: number[] = [];
    private targetChecks: Node[] = [];
    private targetsCompleted = 0;
    private targetProgressLabel: Label | null = null;
    private petAnimation: Animation | null = null;
    private closedGate: Node | null = null;
    private openGate: Node | null = null;
    private closedGateFrame: SpriteFrame | null = null;
    private openGateFrame: SpriteFrame | null = null;
    // 玩家选择与提示高亮分别记录，避免提示结束时残留选中效果。
    /** 玩家第一次点击的格子；第二次点击时拿它与当前格子配对。 */
    private selected: TileView | null = null;
    /** 提示高亮的两格，与玩家的 selected 分开保存，但共用 TileView 的选中框。 */
    private hinted: TileView[] = [];
    /** 实际剩余时间，可含小数；HUD 显示时才向上取整。 */
    private secondsLeft = 0;
    /** 剩余水果对数，每成功完成一次消除减 1；新局按总格数重新计算。 */
    private pairsLeft = 18;
    // 以下引用在 start 中按层级缓存；可选 UI 缺失时跳过对应更新。
    private timerLabel: Label | null = null;
    private pairsLabel: Label | null = null;
    private instruction: Label | null = null;
    private progressFill: Sprite | null = null;
    private timeProgressBar: ProgressBar | null = null;
    private progressFillFrame: SpriteFrame | null = null;
    private timeWarningFrame: SpriteFrame | null = null;
    private hintButton: Node | null = null;
    private shuffleButton: Node | null = null;
    private shuffleCountLabel: Label | null = null;
    private shufflesLeft = 1;
    private shuffleEvent: string = Node.EventType.TOUCH_END;
    private restartEvent: string = Node.EventType.TOUCH_END;
    /** 独立特效层中的连线画笔，避免把连线节点放进棋盘网格布局。 */
    private line: Graphics | null = null;
    private audioClips: Record<string, AudioClip> = {};
    private musicSource: AudioSource | null = null;
    private soundSource: AudioSource | null = null;
    private audioUnlocked = false;
    private musicStarted = false;

    /**
     * Cocos 首次启用组件后执行的异步初始化入口。
     * 顺序为：检查参数和节点 → 缓存 HUD → 加载图片 → 准备格子 → 绑定按钮 → 开局。
     * 在图片和格子准备完成前保持 loading，避免玩家点击到未初始化的视图。
     * 初始化中的异常统一捕获为 error 状态，显示错误并输出到控制台。
     */
    async start(): Promise<void> {
        try {
            if (!(this.roundSeconds > 0) || !Number.isFinite(this.roundSeconds)) throw new Error('Round Seconds must be positive.');
            this.boardNode = this.boardNode ?? this.node.getChildByName('Board');
            if (!this.boardNode) throw new Error('Attach GameController to GameRoot, or assign Board Node.');
            // ?. 在父节点缺失时停止继续访问，?? null 将缺失引用统一保存为空。
            const hud = this.node.getChildByName('HUD');
            this.timerLabel = hud?.getChildByName('TimerLabel')?.getComponent(Label) ?? null;
            this.pairsLabel = hud?.getChildByName('PairsLabel')?.getComponent(Label) ?? null;
            this.instruction = this.node.getChildByName('InstructionLabel')?.getComponent(Label) ?? null;
            this.progressFill = hud?.getChildByName('ProgressTrack')?.getChildByName('ProgressFill')?.getComponent(Sprite) ?? null;
            const timeTrack = hud?.getChildByName('progress_track') ?? hud?.getChildByName('ProgressTrack');
            this.timeProgressBar = timeTrack?.getComponent(ProgressBar) ?? null;
            this.progressFill = this.timeProgressBar?.barSprite ?? this.progressFill;
            this.progressFillFrame = this.progressFill?.spriteFrame ?? null;
            // 换图时沿用进度条宽度，避免 Sprite 按图片原尺寸重新撑满。
            if (this.progressFill) this.progressFill.sizeMode = Sprite.SizeMode.CUSTOM;
            // 红条节点只提供场景预加载的图片；实际仍由原来的填充条控制长度。
            const redFill = hud?.getChildByName('progress_fill_red') ?? timeTrack?.getChildByName('progress_fill_red');
            this.timeWarningFrame = redFill?.getComponent(Sprite)?.spriteFrame ?? null;
            if (redFill) redFill.active = false;
            const niceMatch = this.node.getChildByName('NiceMatch');
            if (niceMatch) niceMatch.active = false;
            this.setInstruction('Loading fruits...');
            // 兼容场景中已有的拼写 ResulePanel，编辑器显式绑定的引用优先。
            this.resultPanel = this.resultPanel ?? this.node.getChildByName('ResultPanel') ?? this.node.getChildByName('ResulePanel')
                ?? this.node.parent?.getChildByName('ResultPanel') ?? this.node.parent?.getChildByName('ResulePanel') ?? null;
            if (this.resultPanel) this.resultPanel.active = false;

            await this.loadFruits();
            // 异步等待期间场景可能已切换，组件销毁后不再继续访问节点。
            if (!this.isValid) return;
            await this.prepareTiles();
            if (!this.isValid) return;
            await this.prepareTargets();
            if (!this.isValid) return;
            await this.preparePet();
            if (!this.isValid) return;
            this.createConnectionLayer();
            this.bindResultPanel();
            this.hintButton = this.node.getChildByName('HintButton');
            // 兼容已有场景的 ShuffeButton 拼写，不要求为了接入脚本重新命名节点。
            this.shuffleButton = this.node.getChildByName('ShuffleButton') ?? this.node.getChildByName('ShuffeButton');
            this.shuffleCountLabel = this.shuffleButton?.getChildByName('x1')?.getComponent(Label) ?? null;
            this.shuffleEvent = this.shuffleButton?.getComponent(Button) ? Button.EventType.CLICK : Node.EventType.TOUCH_END;
            this.hintButton?.on(Node.EventType.TOUCH_END, this.requestHint, this);
            this.shuffleButton?.on(this.shuffleEvent, this.requestShuffle, this);
            // 使用 Sprite 的水平填充比例显示时间；这里只配置填充模式，实际比例由 HUD 更新。
            if (!this.timeProgressBar && this.progressFill) {
                this.progressFill.type = Sprite.Type.FILLED;
                this.progressFill.fillType = Sprite.FillType.HORIZONTAL;
                this.progressFill.fillStart = 0;
            }
            // restart 会拒绝 loading 状态，因此资源准备好后先允许开局，再执行完整重置。
            this.state = 'playing';
            this.restart();
            // 先刷新棋盘再后台加载音频，避免开局等待较大的背景音乐下载与解码。
            void this.prepareAudio().catch(error => {
                if (this.isValid) console.warn('[LinkUp] Audio setup failed; gameplay remains available.', error);
            });
        } catch (error) {
            if (!this.isValid) return;
            this.state = 'error';
            this.setInstruction(`Setup error: ${error instanceof Error ? error.message : String(error)}`);
            console.error('[LinkUp]', error);
        }
    }

    /**
     * 准备六种水果图片：检查器已配置完整数组则直接复用，数组为空则从 resources 加载。
     * resources.load 使用不带扩展名的资源路径，末尾 /spriteFrame 指向图片的精灵帧子资源。
     * 将回调接口包装为 Promise，Promise.all 等待全部完成并保持 FRUITS 的原始顺序。
     * 任一加载失败会 reject，由 start 的 catch 处理；不会在缺图状态下开始游戏。
     */
    private async loadFruits(): Promise<void> {
        if (this.fruitFrames.length === FRUITS.length && this.fruitFrames.every(Boolean)) return;
        if (this.fruitFrames.length) throw new Error('Assign all six Fruit Frames, or leave the array empty.');
        this.fruitFrames = await Promise.all(FRUITS.map(name => new Promise<SpriteFrame>((resolve, reject) => {
            const path = `${this.artDirectory}/fruits/fruit_${name}/spriteFrame`;
            resources.load(path, SpriteFrame, (error, frame) => error ? reject(error) : resolve(frame));
        })));
    }

    /** 音乐与短音效独立控制音量；单个音频加载失败时保留无声玩法。 */
    private async prepareAudio(): Promise<void> {
        this.musicSource = this.node.addComponent(AudioSource);
        this.musicSource.playOnAwake = false;
        this.musicSource.loop = true;
        this.musicSource.volume = 0.2;
        this.soundSource = this.node.addComponent(AudioSource);
        this.soundSource.playOnAwake = false;
        this.soundSource.loop = false;
        this.soundSource.volume = 0.5;
        input.on(Input.EventType.TOUCH_END, this.unlockAudio, this);
        input.on(Input.EventType.MOUSE_UP, this.unlockAudio, this);
        const paths = ['music/cozy_puzzle_bgm', ...SOUND_NAMES.map(name => `sfx/${name}`)];
        await Promise.all(paths.map(path => new Promise<void>(resolve => {
            resources.load(`audio/${path}`, AudioClip, (error, clip) => {
                if (this.isValid) {
                    if (error) console.warn(`[LinkUp] Audio unavailable: ${path}`, error);
                    else this.audioClips[path.split('/').pop()!] = clip;
                }
                resolve();
            });
        })));
        if (this.isValid) {
            this.musicSource.clip = this.audioClips.cozy_puzzle_bgm ?? null;
            this.startMusic();
        }
    }

    /** 首次交互后才请求播放，避免浏览器把结算前的自动播放请求排到之后。 */
    private unlockAudio(): void {
        this.audioUnlocked = true;
        this.startMusic();
    }

    private startMusic(): void {
        if (!this.audioUnlocked || this.musicStarted || !this.musicSource?.clip
            || (this.state !== 'playing' && this.state !== 'resolving')) return;
        this.musicStarted = true;
        this.musicSource.play();
    }

    /** 单一短音效通道：新的反馈替换旧声音，重开和销毁时可以立即停止。 */
    private playSound(name: SoundName): void {
        const clip = this.audioClips[name];
        if (!this.audioUnlocked || !this.soundSource || !clip) return;
        this.soundSource.stop();
        this.soundSource.clip = clip;
        this.soundSource.play();
    }

    /**
     * 建立规则坐标与格子节点之间的映射，只接受两种棋盘初始状态：
     * 已有 36 个子节点时直接复用；没有子节点时使用指定或默认预制体创建 36 格。
     * 每个格子复用已有 TileView，缺失时自动添加，再绑定点击回调。
     * 其他子节点数量直接报错，避免显示位置、数组下标和规则坐标互相错位。
     * 此方法只准备节点，不分配水果，具体内容由 restart → renderBoard 设置。
     */
    private async prepareTiles(): Promise<void> {
        const boardNode = this.boardNode!;
        if (boardNode.children.length === 0) {
            const prefab = this.tilePrefab ?? await new Promise<Prefab>((resolve, reject) => {
                resources.load('prefab/Tile', Prefab, (error, value) => error ? reject(error) : resolve(value));
            });
            if (!this.isValid) return;
            for (let i = 0; i < ROWS * COLS; i++) boardNode.addChild(instantiate(prefab));
        }
        if (boardNode.children.length !== ROWS * COLS) throw new Error('Board must contain exactly 36 Tile nodes, or be empty.');
        // 先更新布局再读取位置绘制连线；子节点顺序须与从左到右、从上到下的行列一致。
        boardNode.getComponent(Layout)?.updateLayout();
        this.tiles = boardNode.children.map((node, index) => {
            const tile = node.getComponent(TileView) ?? node.addComponent(TileView);
            // 每 6 格换一行：例如 index = 8 对应 row = 1、col = 2。
            // 箭头函数捕获当前控制器的 this，让 TileView 只需上报自身即可。
            tile.bind(Math.floor(index / COLS), index % COLS, view => this.selectTile(view));
            return tile;
        });
    }

    /** 复用目标格与对号模板；对号放在格子内，不参与 Board 的横向布局。 */
    private async prepareTargets(): Promise<void> {
        const hud = this.node.getChildByName('PetHUD');
        const targetBoard = hud?.getChildByName('Board');
        if (!targetBoard) return;
        // Board 下还可以有 icon_complete 模板，不能把它当成第六个目标。
        const tiles = targetBoard.children.filter(node => node.getChildByName('Fruit')?.getComponent(Sprite));
        if (tiles.length !== 5) throw new Error('PetHUD/Board must contain exactly five target tiles with Fruit Sprites.');
        this.targetSprites = tiles.map(node => node.getChildByName('Fruit')!.getComponent(Sprite)!);
        this.targetProgressLabel = hud?.getChildByName('progress_track')?.getChildByName('label')?.getComponent(Label) ?? null;
        const template = targetBoard.getChildByName('icon_complete');
        if (template) template.active = false;
        let checkFrame: SpriteFrame | null = null;
        if (!template && tiles.some(node => !node.getChildByName('icon_complete'))) {
            checkFrame = await new Promise<SpriteFrame>((resolve, reject) => {
                resources.load('Picture/pet_rescue/icons/icon_complete/spriteFrame', SpriteFrame,
                    (error, frame) => error ? reject(error) : resolve(frame));
            });
            if (!this.isValid) return;
        }
        targetBoard.getComponent(Layout)?.updateLayout();
        const templatePosition = template ? tiles[0].getComponent(UITransform)!.convertToNodeSpaceAR(
            targetBoard.getComponent(UITransform)!.convertToWorldSpaceAR(template.position)) : null;
        this.targetChecks = tiles.map(node => {
            let check = node.getChildByName('icon_complete');
            if (!check) {
                if (template) {
                    check = instantiate(template);
                    node.addChild(check);
                    check.setPosition(templatePosition!);
                } else {
                    check = this.makeNode('icon_complete', node, 36, 36);
                    const size = node.getComponent(UITransform)!.contentSize;
                    check.setPosition(size.width * 0.32, -size.height * 0.32);
                    const sprite = check.addComponent(Sprite);
                    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
                    sprite.spriteFrame = checkFrame;
                }
            }
            check.active = false;
            return check;
        });
    }

    /** 优先切换编辑器里的两扇门；旧场景只有关闭的门时，在原 Sprite 上换图。 */
    private async preparePet(): Promise<void> {
        const pet = this.node.getChildByName('PetHUD')?.getChildByName('Pet');
        this.petAnimation = pet?.getChildByName('rescued_00')?.getComponent(Animation) ?? null;
        this.closedGate = pet?.getChildByName('gate_closed_front') ?? null;
        this.openGate = pet?.getChildByName('gate_open_front') ?? null;
        this.closedGateFrame = this.closedGate?.getComponent(Sprite)?.spriteFrame ?? null;
        if (this.closedGateFrame && !this.openGate) {
            this.openGateFrame = await new Promise<SpriteFrame>((resolve, reject) => {
                resources.load('Picture/pet_rescue/environment/gate_open_front/spriteFrame', SpriteFrame,
                    (error, frame) => error ? reject(error) : resolve(frame));
            });
        }
    }

    private setPetRescued(rescued: boolean): void {
        if (this.openGate) {
            this.openGate.active = rescued;
            if (this.closedGate) this.closedGate.active = !rescued;
        } else {
            const gate = this.closedGate?.getComponent(Sprite);
            if (gate) gate.spriteFrame = rescued ? this.openGateFrame : this.closedGateFrame;
        }
        this.petAnimation?.play(rescued ? 'pet_rescued_v2' : 'pet_waiting_v2');
    }

    private updateTargetProgress(): void {
        this.targetChecks.forEach((check, index) => { check.active = index < this.targetsCompleted; });
        if (this.targetProgressLabel) this.targetProgressLabel.string = `${this.targetsCompleted}/${this.targetTypes.length}`;
    }

    /**
     * 开始或重新开始一局，可由初始化流程或结算重开按钮调用。
     * 加载中、初始化失败或尚无格子时直接返回；其他状态均可执行完整重置。
     * 先取消旧局任务，再清空高亮和特效，最后换棋盘、重置数值并恢复 playing。
     * 只替换棋盘内容，复用已有格子节点和按钮监听。
     */
    restart(): void {
        if (!this.tiles.length || this.state === 'loading' || this.state === 'error') return;
        this.musicSource?.stop();
        this.soundSource?.stop();
        this.musicStarted = false;
        // 防止上一局的消除或提示回调在新棋盘上执行。
        this.unscheduleAllCallbacks();
        this.clearSelection();
        this.line?.clear();
        if (this.resultPanel) this.resultPanel.active = false;
        this.resultPetAnimation?.stop();
        const plan = createBoard(ROWS, COLS, FRUITS.length);
        this.board = plan.board;
        // solution 第一对在初始棋盘即可消除；后面的配对可能依赖先前消除，不能任取。
        const first = plan.solution[0].a;
        const firstTarget = this.board[first.row][first.col];
        // 每种水果只放入两个候选，抽取后移除，首项目标也计入两次上限。
        const targetPool = FRUITS.map((_, index) => index + 1);
        targetPool.push(...targetPool);
        this.targetTypes = this.targetSprites.map((sprite, index) => {
            const targetIndex = index === 0 ? targetPool.indexOf(firstTarget) : Math.floor(Math.random() * targetPool.length);
            const [type] = targetPool.splice(targetIndex, 1);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.spriteFrame = this.fruitFrames[type - 1];
            return type;
        });
        this.targetsCompleted = 0;
        this.updateTargetProgress();
        this.setPetRescued(false);
        this.secondsLeft = this.roundSeconds;
        this.pairsLeft = ROWS * COLS / 2;
        this.shufflesLeft = 1;
        this.updateShuffleButton();
        this.renderBoard();
        this.state = 'playing';
        this.startMusic();
        this.setInstruction('Match the fruits!');
        this.updateHUD();
    }

    /**
     * Cocos 每帧调用；playing 和 resolving 都扣减时间，其余状态直接跳过。
     * @param dt 距上一帧经过的秒数，用实际帧间隔计时，避免帧率变化影响倒计时速度。
     * Math.max 保证不出现负数；归零后立刻进入失败结算并取消未完成的消除回调。
     */
    update(dt: number): void {
        if (this.state !== 'playing' && this.state !== 'resolving') return;
        this.secondsLeft = Math.max(0, this.secondsLeft - dt);
        this.updateHUD();
        if (this.secondsLeft === 0) this.finish(false);
    }

    /**
     * 处理 TileView 上报的点击，只有 playing 状态的非空格子能进入选择流程。
     *
     * 分支顺序：清提示 → 同格取消 → 首次选择 → 第二格配对判断。
     * 配对失败时改选当前格，玩家可以继续用它尝试下一格，不必重新点击一次。
     * 配对成功时先锁操作并展示连线/动画，0.20 秒后才实际清空数据、扣除剩余对数。
     * @param tile 本次被点击的格子，包含行列坐标及当前水果类型。
     */
    private selectTile(tile: TileView): void {
        if (this.state !== 'playing' || tile.fruitType === 0) return;
        this.unlockAudio();
        this.clearHint();
        if (this.selected === tile) { this.playSound('tile_select'); this.clearSelection(); return; }
        if (!this.selected) { this.playSound('tile_select'); this.selected = tile; tile.setSelected(true); return; }
        // 保存本次配对的第一格，后续延迟回调使用这个局部引用，不依赖可变的 selected。
        const previous = this.selected;
        // TileView 自身具有 row、col，符合 Cell 的结构，可直接交给规则函数。
        const path = findPath(this.board, previous, tile);
        if (!path) {
            this.playSound('match_error');
            previous.setSelected(false);
            this.selected = tile;
            tile.setSelected(true);
            this.setInstruction(previous.fruitType === tile.fruitType ? 'The path is blocked. Try another pair.' : 'Choose two matching fruits.');
            return;
        }
        // 在动画开始前锁住操作，避免连续点击让同一水果重复进入消除流程。
        this.state = 'resolving';
        tile.setSelected(true);
        this.drawPath(path);
        previous.playMatch();
        tile.playMatch();
        this.scheduleOnce(() => {
            // 动画期间可能已超时结算，此时不得继续扣减配对数或恢复 playing。
            if (this.state !== 'resolving') return;
            const matchedType = previous.fruitType;
            // 同时更新规则数据与两格视图，根节点继续保留，不影响 Layout 的位置排列。
            this.board[previous.row][previous.col] = this.board[tile.row][tile.col] = 0;
            previous.setFruit(0, null);
            tile.setFruit(0, null);
            this.selected = null;
            this.line!.clear();
            this.pairsLeft--;
            let sound: SoundName = 'match_success';
            if (this.targetTypes.length) {
                if (matchedType === this.targetTypes[this.targetsCompleted]) sound = 'target_complete';
                else if (this.targetsCompleted > 0) sound = 'match_error';
                this.targetsCompleted = matchedType === this.targetTypes[this.targetsCompleted] ? this.targetsCompleted + 1 : 0;
                this.updateTargetProgress();
            }
            this.updateHUD();
            // 五项目标连续完成或主棋盘清空，均立即救援成功。
            if (this.pairsLeft === 0 || (this.targetTypes.length > 0 && this.targetsCompleted === this.targetTypes.length)) {
                this.finish(true); return;
            }
            this.playSound(sound);
            this.state = 'playing';
            this.setInstruction('Match the fruits!');
            // 初始棋盘虽有完整解法，玩家改变消除顺序仍可能无路可走，需检测并自动洗牌。
            if (!findHint(this.board)) this.shuffleRemaining('No moves left. Board shuffled!');
        }, 0.20);
    }

    /**
     * 提示按钮入口：先取消玩家选择，再寻找一对当前可连通的水果。
     * 没有可行配对时洗牌后重查；有结果则高亮两格，1.2 秒后自动清除。
     * 提示只改变选中框和说明文字，不消除水果、不扣对数，也不暂停计时。
     * 下一次点击、再次提示、洗牌或结算都会提前清除旧提示。
     */
    requestHint(): void {
        if (this.state !== 'playing') return;
        this.unlockAudio();
        this.clearSelection();
        let hint = findHint(this.board);
        if (!hint) { this.shuffleRemaining('Board shuffled.'); hint = findHint(this.board); }
        if (!hint) return;
        this.playSound('hint');
        this.hinted = [this.tileAt(hint.a), this.tileAt(hint.b)];
        this.hinted.forEach(tile => tile.setSelected(true));
        this.setInstruction('Try the highlighted pair.');
        this.scheduleOnce(this.clearHint, 1.2);
    }

    /** 每局只允许一次手动洗牌；自动解死局不消耗该次数。 */
    requestShuffle(): void {
        if (this.state !== 'playing' || this.shufflesLeft === 0) return;
        this.unlockAudio();
        this.shuffleRemaining('Board shuffled!');
        this.shufflesLeft--;
        this.updateShuffleButton();
    }

    private updateShuffleButton(): void {
        if (this.shuffleCountLabel) this.shuffleCountLabel.string = `x${this.shufflesLeft}`;
        const button = this.shuffleButton?.getComponent(Button);
        if (button) button.interactable = this.shufflesLeft > 0;
        const icon = this.shuffleButton?.getChildByName('Icon')?.getComponent(Sprite);
        if (icon) icon.grayscale = this.shufflesLeft === 0;
    }

    /**
     * 手动洗牌与死局自动洗牌共用的内部方法，调用方负责选择合适的回合时机。
     * 保留已消除的空位和剩余水果数量，只替换水果在非空位置上的分布。
     * 剩余对数与剩余时间不重置；规则函数返回新棋盘后统一重绘。
     * @param message 洗牌完成后显示的说明文字，用于区分手动操作和无路可走。
     */
    private shuffleRemaining(message: string): void {
        this.clearSelection();
        this.board = shuffleBoard(this.board).board;
        this.renderBoard();
        this.playSound('shuffle');
        this.setInstruction(message);
    }

    /**
     * 将数值棋盘完整同步到已有格子，供新局和洗牌后复用。
     * 水果编号 1..6 映射到图片下标 0..5；0 传入 null，由 TileView 隐藏水果与底板。
     * setFruit 同时停止旧动画并清除选中框，防止新内容沿用旧视觉状态。
     */
    private renderBoard(): void {
        this.tiles.forEach(tile => {
            const type = this.board[tile.row][tile.col];
            tile.setFruit(type, type ? this.fruitFrames[type - 1] : null);
        });
    }

    /** 按行优先将坐标转下标：row * COLS + col；调用方须保证坐标位于棋盘内。 */
    private tileAt(cell: Cell): TileView { return this.tiles[cell.row * COLS + cell.col]; }

    /** 清除提示高亮和它的延迟任务；作为 scheduleOnce 回调时也由 Cocos 绑定 this。 */
    private clearHint(): void {
        // 提前清除时同时取消定时任务，避免旧提示回调干扰后续的选中状态。
        this.unschedule(this.clearHint);
        this.hinted.forEach(tile => tile.setSelected(false));
        this.hinted = [];
    }

    /** 同时清理提示和玩家首选格子，用于重开、提示、洗牌及结算前统一复位。 */
    private clearSelection(): void {
        this.clearHint();
        this.selected?.setSelected(false);
        this.selected = null;
    }

    /**
     * 刷新倒计时、剩余对数和时间进度；各项 UI 缺失时单独跳过。
     * 秒数向上取整，例如还剩 0.2 秒时显示 00:01，真正归零后才显示 00:00。
     * 分钟与秒分别补零取末两位，适合当前默认的短回合计时。
     * 进度条使用未取整的 secondsLeft / roundSeconds，使填充连续变化。
     */
    private updateHUD(): void {
        const seconds = Math.ceil(this.secondsLeft);
        if (this.timerLabel) this.timerLabel.string = `${('0' + Math.floor(seconds / 60)).slice(-2)}:${('0' + seconds % 60).slice(-2)}`;
        if (this.pairsLabel) this.pairsLabel.string = String(this.pairsLeft);
        const timeRatio = Math.max(0, Math.min(1, this.secondsLeft / this.roundSeconds));
        if (this.timeProgressBar) this.timeProgressBar.progress = timeRatio;
        else if (this.progressFill) this.progressFill.fillRange = timeRatio;
        if (this.progressFill) {
            // 用剩余时间计算闪烁相位，低帧率和消除动画不会积累定时任务。
            const halfPeriod = this.secondsLeft < 5 ? 0.15 : 0.4;
            const elapsed = (this.secondsLeft < 5 ? 5 : 10) - this.secondsLeft;
            const warning = (this.state === 'playing' || this.state === 'resolving')
                && this.secondsLeft > 0 && this.secondsLeft < 10
                && Math.floor(elapsed / halfPeriod) % 2 === 0;
            this.progressFill.spriteFrame = warning && this.timeWarningFrame ? this.timeWarningFrame : this.progressFillFrame;
        }
    }

    /** 统一更新场景中的说明文本；没有 InstructionLabel 时忽略，不影响规则执行。 */
    private setInstruction(message: string): void { if (this.instruction) this.instruction.string = message; }

    /**
     * 创建专门绘制连线的 Graphics 节点，优先复用已有 Effects 容器。
     * Effects 与 Board 分开，新增连线不会被棋盘 Layout 当成第 37 个格子。
     * 这里只配置线宽与颜色，每次配对的实际顶点由 drawPath 提供。
     */
    private createConnectionLayer(): void {
        const effects = this.node.getChildByName('Effects') ?? this.makeNode('Effects', this.node, 720, 1280);
        const lineNode = this.makeNode('ConnectionLine', effects, 720, 1280);
        this.line = lineNode.addComponent(Graphics);
        this.line.lineWidth = 6;
        this.line.strokeColor = new Color(45, 224, 143, 255);
    }

    /**
     * 将规则路径绘制到特效层，输入点包含起点、拐角和终点。
     * 以首格中心为原点，用相邻两列和相邻两行的位置差推算每个规则坐标的位置。
     * 因而依赖规则网格布局，且格子位置应位于同一 UI 平面；当前固定 6 × 6 满足取样要求。
     * 外围坐标如 row = -1 也沿同样间距外推，无须创建真正的外围格子节点。
     * @param path findPath 返回的非空合法路径，顺序为起点到终点。
     */
    private drawPath(path: Cell[]): void {
        this.line!.clear();
        const first = this.tiles[0].node.position;
        const stepX = this.tiles[1].node.position.x - first.x;
        // 棋盘从上往下排时 stepY 通常为负，直接保留符号即可正确换算行号。
        const stepY = this.tiles[COLS].node.position.y - first.y;
        const boardTransform = this.boardNode!.getComponent(UITransform)!;
        const lineTransform = this.line!.node.getComponent(UITransform)!;
        // Board 与特效层可能不在同一坐标系，须经世界坐标转换到连线节点的局部坐标。
        path.forEach((cell, index) => {
            const world = boardTransform.convertToWorldSpaceAR(new Vec3(first.x + cell.col * stepX, first.y + cell.row * stepY));
            const point = lineTransform.convertToNodeSpaceAR(world);
            // 首点只移动画笔，后续点依次连线；stroke 最后一次性提交整条折线。
            if (index === 0) this.line!.moveTo(point.x, point.y);
            else this.line!.lineTo(point.x, point.y);
        });
        this.line!.stroke();
    }

    /**
     * 统一的胜负结算入口：先切换终态，阻止 update 和按钮继续推进本局。
     * 取消延迟任务并停止缩放，防止动画结束后再次修改棋盘或隐藏结算后的 UI。
     * 然后更新标题、说明和面板显隐；未绑定的结算控件逐项跳过。
     * @param won true 表示目标序列完成或棋盘清空，false 表示倒计时耗尽。
     */
    private finish(won: boolean): void {
        this.state = won ? 'won' : 'lost';
        this.updateHUD();
        this.musicSource?.stop();
        this.musicStarted = false;
        this.playSound(won ? 'rescue_win' : 'time_up');
        this.unscheduleAllCallbacks();
        this.clearSelection();
        this.tiles.forEach(tile => tile.cancelAnimation());
        this.line?.clear();
        this.setPetRescued(won);
        const title = won ? '救援成功！' : '时间到啦';
        this.setInstruction(title);
        if (this.resultTitle) this.resultTitle.string = title;
        if (this.resultMessage) this.resultMessage.string = won
            ? (this.pairsLeft === 0 ? '全部水果已清空' : '连续完成5次正确配对')
            : '小猫还在等你，再试一次吧！';
        if (this.resultWinInfo) this.resultWinInfo.active = won;
        if (this.resultLoseInfo) this.resultLoseInfo.active = !won;
        const seconds = Math.ceil(this.secondsLeft);
        if (this.resultWinTime) this.resultWinTime.string = `剩余时间 ${seconds < 10 ? '0' : ''}${seconds} 秒`;
        // LoseInfo 中两个 hud_panel 沿用编辑器顺序：剩余对数、连续目标。
        if (this.resultLoseLabels[0]) this.resultLoseLabels[0].string = `棋盘剩余 ${this.pairsLeft} 对`;
        if (this.resultLoseLabels[1]) this.resultLoseLabels[1].string = `连续目标 ${this.targetsCompleted}/${this.targetTypes.length}`;
        if (this.resultRestartLabel) this.resultRestartLabel.string = won ? '再救一次' : '重新挑战';
        if (this.resultButtonSprite) this.resultButtonSprite.spriteFrame = !won && this.resultLoseButtonFrame
            ? this.resultLoseButtonFrame : this.resultButtonFrame;
        if (this.resultClosedGate) this.resultClosedGate.active = !won;
        if (this.resultOpenGate) this.resultOpenGate.active = won;
        if (this.resultPanel) this.resultPanel.active = true;
        this.resultPetAnimation?.play(won ? 'pet_rescued_v2' : 'pet_waiting_v2');
    }

    /**
     * 连接现有结算面板的标题、说明和重开按钮，不创建或重排这些节点。
     * 查找顺序：检查器引用优先；缺失引用则从 Card（若存在）或面板自身下按默认名找。
     * ?? 只在左侧为空时使用默认值，因此自定义名称的节点也可通过手动绑定接入。
     * 没有 resultPanel 时直接返回，包括重开按钮在内的自动绑定流程也会跳过。
     */
    private bindResultPanel(): void {
        const panel = this.resultPanel;
        if (!panel) return;
        // 支持 Card 子容器；没有 Card 时直接在面板下查找默认名称。
        const card = panel.getChildByName('Card') ?? this.resultTitle?.node.parent ?? panel;
        this.resultTitle = this.resultTitle ?? card.getChildByName('Title')?.getComponent(Label) ?? null;
        this.resultMessage = this.resultMessage ?? card.getChildByName('Message')?.getComponent(Label) ?? null;
        this.restartButton = this.restartButton ?? card.getChildByName('RestartButton');
        this.resultRestartLabel = this.restartButton?.getChildByName('Label')?.getComponent(Label) ?? null;
        this.resultButtonSprite = this.restartButton?.getChildByName('button_hint_base')?.getComponent(Sprite) ?? null;
        this.resultButtonFrame = this.resultButtonSprite?.spriteFrame ?? null;
        if (this.resultButtonSprite) this.resultButtonSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const info = card.getChildByName('InfoRow');
        this.resultWinInfo = info?.getChildByName('WinInfo') ?? null;
        this.resultLoseInfo = info?.getChildByName('LoseInfo') ?? null;
        this.resultWinTime = this.resultWinInfo?.getChildByName('Label')?.getComponent(Label) ?? null;
        this.resultLoseLabels = (this.resultLoseInfo?.children ?? [])
            .map(node => node.getChildByName('Label')?.getComponent(Label) ?? null)
            .filter((label): label is Label => label !== null);
        const display = card.getChildByName('PetDisplay');
        const pet = display?.getChildByName('PetHUD')?.getChildByName('Pet') ?? display;
        this.resultPetAnimation = pet?.getChildByName('rescued_00')?.getComponent(Animation) ?? null;
        this.resultClosedGate = pet?.getChildByName('gate_closed_front') ?? null;
        this.resultOpenGate = pet?.getChildByName('gate_open_front') ?? null;
        const mask = panel.getChildByName('Mask');
        if (mask && !mask.getComponent(BlockInputEvents)) mask.addComponent(BlockInputEvents);
        this.restartEvent = this.restartButton?.getComponent(Button) ? Button.EventType.CLICK : Node.EventType.TOUCH_END;
        this.restartButton?.on(this.restartEvent, this.restart, this);
        panel.active = false;
    }

    /**
     * 创建特效层使用的普通 UI 节点，设置 UI_2D 层并添加 UITransform。
     * UITransform 提供尺寸信息和坐标转换接口，尺寸本身不会绘制可见背景。
     * @param name 新节点名称。
     * @param parent 挂载的父节点。
     * @param width UITransform 内容宽度。
     * @param height UITransform 内容高度。
     * @returns 已加入父节点的 Node，由调用方继续添加 Graphics 等组件。
     */
    private makeNode(name: string, parent: Node, width: number, height: number): Node {
        const node = new Node(name);
        node.layer = Layers.Enum.UI_2D;
        node.setParent(parent);
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }

    /** Cocos 销毁控制器时的收尾；事件解绑所用函数和目标须与初始化注册时一致。 */
    onDestroy(): void {
        input.off(Input.EventType.TOUCH_END, this.unlockAudio, this);
        input.off(Input.EventType.MOUSE_UP, this.unlockAudio, this);
        this.musicSource?.stop();
        this.soundSource?.stop();
        this.resultPetAnimation?.stop();
        // 清理调度任务、格子回调和按钮监听，避免场景退出后仍触发旧控制器。
        this.unscheduleAllCallbacks();
        this.tiles.forEach(tile => tile.detach());
        this.hintButton?.off(Node.EventType.TOUCH_END, this.requestHint, this);
        this.shuffleButton?.off(this.shuffleEvent, this.requestShuffle, this);
        this.restartButton?.off(this.restartEvent, this.restart, this);
    }
}
