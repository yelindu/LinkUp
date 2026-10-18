import { _decorator, Component, Node, Sprite, SpriteFrame, tween, Tween, Vec3 } from 'cc';

const { ccclass } = _decorator;

/**
 * 单个格子的视图组件，挂在每个 Tile 根节点上。
 *
 * 节点约定：Background 是底板，Fruit 挂 Sprite 显示水果，Selected 是选中框。
 * 控制器通过 bind 建立坐标和点击回调，再通过 setFruit 更新显示。
 * 本组件只记录显示所需的信息，不负责判断配对、修改棋盘或扣减剩余对数。
 * 点击流程：TOUCH_END → handleTouch → 水果缩放 → clickHandler → GameController.selectTile。
 */
@ccclass('TileView')
export class TileView extends Component {
    /** 棋盘行号，从 0 开始；这是规则坐标，不是节点在场景中的 y 坐标。 */
    row = 0;
    /** 棋盘列号，从 0 开始；由控制器按 Board 子节点顺序分配。 */
    col = 0;
    /** 0 表示已消除，正整数表示水果类型；须由 setFruit 与棋盘数据同步。 */
    fruitType = 0;

    /** 缓存 Fruit 子节点的 Sprite，避免每次换图都重新查找组件。 */
    private fruit: Sprite | null = null;
    /** 底板随水果一起隐藏，但格子根节点始终保留。 */
    private background: Node | null = null;
    /** 玩家选中和提示高亮共用的 Selected 子节点。 */
    private selection: Node | null = null;
    // 使用编辑器中的原始缩放作为动画基准，避免反复播放后尺寸偏移。
    private originalFruitScale = new Vec3(1, 1, 1);
    /** 向控制器报告被点击的格子；detach 后置空，解除对控制器的引用。 */
    private clickHandler: ((tile: TileView) => void) | null = null;

    /** Cocos 初始化组件时注册触摸结束事件，第三个参数将回调中的 this 绑定到当前组件。 */
    onLoad(): void {
        this.node.on(Node.EventType.TOUCH_END, this.handleTouch, this);
    }

    /**
     * 将场景中的格子绑定到规则棋盘。由 GameController.prepareTiles 调用。
     * 首次绑定会检查三个必要子节点，配置缺失时抛出错误，交给控制器显示初始化失败。
     * 成功缓存后再次绑定只更新坐标和回调，不重复查找节点或覆盖动画基准。
     *
     * @param row 从 0 开始的行号。
     * @param col 从 0 开始的列号。
     * @param handler 点击非空格子时调用，参数为当前 TileView 实例。
     */
    bind(row: number, col: number, handler: (tile: TileView) => void): void {
        this.row = row;
        this.col = col;
        this.clickHandler = handler;
        if (!this.fruit) {
            this.fruit = this.node.getChildByName('Fruit')?.getComponent(Sprite) ?? null;
            this.background = this.node.getChildByName('Background');
            this.selection = this.node.getChildByName('Selected');
            if (!this.fruit || !this.background || !this.selection) {
                throw new Error(`${this.node.name}: Tile needs Background, Fruit (Sprite), and Selected children.`);
            }
            // clone 保存独立副本，防止后续修改节点缩放时连带改变动画的原始值。
            this.originalFruitScale = this.fruit.node.scale.clone();
        }
    }

    /**
     * 根据棋盘数据刷新格子；新局、洗牌和消除成功都会经过此方法。
     * 调用前须成功执行 bind，因此下方使用 ! 表示相关引用已由初始化保证存在。
     * ! 只影响 TypeScript 类型检查，本身不会在运行时检查或创建节点。
     *
     * @param type 水果编号；0 隐藏水果和底板，正数显示对应内容。
     * @param frame 与编号对应的图片；空格传 null，清除原来的图片引用。
     */
    setFruit(type: number, frame: SpriteFrame | null): void {
        // 换图前先停止上次缩放，避免新水果继承旧水果尚未结束的动画。
        this.cancelAnimation();
        this.fruitType = type;
        this.background!.active = type > 0;
        this.fruit!.node.active = type > 0;
        // 切换图片时沿用编辑器设置的尺寸，避免图片原始大小改变格子外观。
        this.fruit!.sizeMode = Sprite.SizeMode.CUSTOM;
        this.fruit!.spriteFrame = frame;
        this.setSelected(false);
        // 根节点保持激活，避免 Layout 将其他格子挪到已消除的位置。
    }

    /**
     * 开关选中框；控制器同时用它表示玩家选择和提示配对。
     * 即使传入 true，空格也不会高亮；尚未绑定 selection 时直接跳过。
     * @param selected 是否请求显示高亮。
     */
    setSelected(selected: boolean): void {
        if (this.selection) this.selection.active = selected && this.fruitType > 0;
    }

    /**
     * 播放点击或匹配反馈：0.08 秒内放大到原始缩放的 1.1 倍，再用 0.10 秒恢复。
     * 每次计算目标值都使用 clone，multiplyScalar 不会污染 originalFruitScale。
     * 动画总长 0.18 秒；控制器在 0.20 秒后真正清空棋盘数据和格子显示。
     * 本方法本身不会消除水果，也不会移动格子根节点。
     */
    playMatch(): void {
        this.cancelAnimation();
        tween(this.fruit!.node)
            .to(0.08, { scale: this.originalFruitScale.clone().multiplyScalar(1.1) })
            .to(0.10, { scale: this.originalFruitScale.clone() })
            .start();
    }

    /**
     * 中断水果节点上的全部 Tween，并立即恢复编辑器中的缩放。
     * 仅停止 Tween 不会自动恢复中间帧的尺寸，因此还需要 setScale。
     * 未完成绑定时可安全调用：没有 fruit 引用就直接返回。
     */
    cancelAnimation(): void {
        if (!this.fruit) return;
        Tween.stopAllByTarget(this.fruit.node);
        this.fruit.node.setScale(this.originalFruitScale);
    }

    /**
     * 控制器退出或本组件销毁时解除业务回调，并停止动画。
     * 此处保留根节点上的触摸监听；回调为空时点击不会进入旧控制器。
     * 触摸监听最终由本组件自己的 onDestroy 成对移除，可重复调用 detach。
     */
    detach(): void {
        this.clickHandler = null;
        this.cancelAnimation();
    }

    /** 非空格子点击时只缩放水果，然后把选择操作上报给控制器。 */
    private handleTouch(): void {
        if (this.fruitType === 0 || !this.clickHandler) return;
        this.playMatch();
        this.clickHandler(this);
    }

    /** Cocos 销毁组件时清理引用和监听；off 的事件、函数、目标须与 on 一致。 */
    onDestroy(): void {
        this.detach();
        this.node.off(Node.EventType.TOUCH_END, this.handleTouch, this);
    }
}
