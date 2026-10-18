/**
 * 规则棋盘，使用 board[row][col] 访问，行列下标均从 0 开始。
 * 0 表示空格，正整数表示水果类型，例如 [[1, 0, 1]] 中两端水果可以直连。
 * 本模块不依赖 Cocos，可直接在 Node 测试中验证；显示节点由控制器另行维护。
 * 规则函数按各行等长的矩形棋盘处理，shuffleBoard 会对这一条件做显式校验。
 */
export type Board = number[][];
/**
 * 格子坐标。水果本身只能位于棋盘内，连线路径还可经过外围一圈。
 * 对 rows × cols 棋盘，路径坐标范围为 row ∈ [-1, rows]、col ∈ [-1, cols]。
 * 例如 row = -1 表示最上方一行水果之外的空白通道。
 */
export type Cell = { row: number; col: number };
/**
 * 一次可执行的消除：a、b 是同类水果的位置，path 按 a 到 b 排列。
 * path 只保留端点和拐角；直连有 2 个点，一次转弯有 3 个点，两次转弯有 4 个点。
 */
export type Match = { a: Cell; b: Cell; path: Cell[] };
/**
 * 生成结果：board 为新棋盘，solution 为一条可逐步清空该棋盘的配对顺序。
 * solution 中后面的路径以先前配对已消除为前提，不保证在初始棋盘上就能使用。
 * 玩家可自行选择顺序；偏离该顺序后，控制器会在无可行配对时重新洗牌。
 */
export type BoardPlan = { board: Board; solution: Match[] };

// 按上、右、下、左扩展，只允许水平或竖直连线。
const DIRECTIONS = [[-1, 0], [0, 1], [1, 0], [0, -1]];

/**
 * 使用带方向和转弯次数的队列搜索，寻找一条合法的连连看路径。
 * 约束：只能水平或竖直移动，最多转弯两次，中途不能穿过其他水果。
 * 搜索范围额外包含棋盘外一圈空位，所以边缘水果可以绕棋盘外侧相连。
 *
 * @param board 当前矩形棋盘；本函数只读，不会将水果消除。
 * @param a 起点，必须是棋盘内非空格子，且与 b 不同。
 * @param b 终点，必须与 a 的水果类型相同。
 * @returns 从 a 到 b 的端点/拐角数组；条件不符或搜索无路时返回 null。
 * 返回找到的合法路径，不额外追求转弯次数最少。
 */
export function findPath(board: Board, a: Cell, b: Cell): Cell[] | null {
    const rows = board.length;
    const cols = rows ? board[0].length : 0;
    const inside = (p: Cell) => Number.isInteger(p.row) && Number.isInteger(p.col)
        && p.row >= 0 && p.row < rows && p.col >= 0 && p.col < cols;
    // 起终点必须是棋盘内两个不同的、类型相同的非空格子。
    if (!inside(a) || !inside(b) || (a.row === b.row && a.col === b.col)
        || board[a.row][a.col] <= 0 || board[a.row][a.col] !== board[b.row][b.col]) return null;

    // 搜索状态不能只记录位置：即使到达同一格，进入方向不同也会改变下一步的转弯代价。
    // direction 是 DIRECTIONS 的下标；-1 仅用于起点，表示尚未确定移动方向。
    // turns 是累计转弯次数；parent 是前一个状态在 queue 中的下标，-1 表示没有前驱。
    type State = { row: number; col: number; direction: number; turns: number; parent: number };
    const queue: State[] = [{ ...a, direction: -1, turns: 0, parent: -1 }];
    // 对每个“位置 + 来向”只保留更少转弯的走法，剪去重复或更差的搜索分支。
    const best = new Map<string, number>();
    // 用递增下标读取队列，避免反复 shift 移动数组；循环期间 push 的状态也会被遍历。
    for (let head = 0; head < queue.length; head++) {
        const current = queue[head];
        for (let direction = 0; direction < DIRECTIONS.length; direction++) {
            const row = current.row + DIRECTIONS[direction][0];
            const col = current.col + DIRECTIONS[direction][1];
            // 已有来向且本次方向改变才增加一次转弯，同方向前进不增加。
            const turns = current.turns + (current.direction !== -1 && current.direction !== direction ? 1 : 0);
            // -1 与 rows/cols 是外围空位的边界；起点的第一次移动不计转弯。
            if (turns > 2 || row < -1 || row > rows || col < -1 || col > cols) continue;
            const reached = row === b.row && col === b.col;
            // 终点可以有水果，其余经过的棋盘内格子必须为空。
            if (!reached && row >= 0 && row < rows && col >= 0 && col < cols && board[row][col] !== 0) continue;
            // 相同位置与来向下，转弯较少的状态至少拥有同样的后续可行走法。
            // 未访问过时以 3 为默认值，大于所有允许的转弯次数 0、1、2。
            const key = `${row},${col},${direction}`;
            if ((best.get(key) ?? 3) <= turns) continue;
            best.set(key, turns);
            // 必须先入队再判断是否到终点，回溯时才能从刚加入的终点状态开始。
            queue.push({ row, col, direction, turns, parent: head });
            if (!reached) continue;

            // 沿前驱从终点回到起点，再反转成绘制顺序。
            const steps: Cell[] = [];
            for (let index = queue.length - 1; index !== -1; index = queue[index].parent) {
                steps.push({ row: queue[index].row, col: queue[index].col });
            }
            steps.reverse();
            // 比较“前一格到当前格”和“当前格到后一格”的行列增量；有变化就是拐角。
            // 端点先由 || 保留，短路求值可避免访问 steps[-1] 或末尾之外的元素。
            return steps.filter((p, i) => i === 0 || i === steps.length - 1
                || (p.row - steps[i - 1].row) !== (steps[i + 1].row - p.row)
                || (p.col - steps[i - 1].col) !== (steps[i + 1].col - p.col));
        }
    }
    // 所有候选状态均已处理，仍未到达终点，说明当前这对水果无法合法连接。
    return null;
}

/**
 * 为提示按钮或死局检测寻找当前能够消除的一对水果，不修改棋盘。
 * 先按水果类型分组，再在每组内尝试不同的两格；找到第一条合法路径就返回。
 * 不会计算全局最优消除顺序，也不保证选这对之后一定能继续清空棋盘。
 * @param board 当前矩形棋盘，值为 0 的格子不参与配对。
 * @returns 包含两格与连线的 Match；空盘或没有合法配对时返回 null。
 */
export function findHint(board: Board): Match | null {
    // 先按类型分组，只在同类水果中两两尝试，避免无效的跨类型搜索。
    const groups = new Map<number, Cell[]>();
    board.forEach((row, r) => row.forEach((value, c) => {
        if (value > 0) {
            if (!groups.has(value)) groups.set(value, []);
            groups.get(value)!.push({ row: r, col: c });
        }
    }));
    for (const cells of groups.values()) {
        for (let i = 0; i < cells.length; i++) {
            // j 从 i + 1 开始，跳过自身，并避免重复检查 A-B 与 B-A。
            for (let j = i + 1; j < cells.length; j++) {
                const path = findPath(board, cells[i], cells[j]);
                if (path) return { a: cells[i], b: cells[j], path };
            }
        }
    }
    return null;
}

/**
 * Fisher–Yates 洗牌：从数组末尾向前，为当前位置随机选择一个尚未固定的位置交换。
 * 创建浅拷贝，因此不会改变输入数组的顺序；其中的对象仍然是原来的对象引用。
 * @param items 待打乱的元素，可以是格子坐标，也可以是水果类型编号。
 * @param random 返回 [0, 1) 的随机数；测试可传入带种子的函数，复现同一布局。
 * @returns 打乱顺序的新数组；随机源实际给出越界值时抛出错误。
 */
function shuffled<T>(items: T[], random: () => number): T[] {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
        const sample = random();
        if (!(sample >= 0 && sample < 1)) throw new Error('Random source must return a number in [0, 1).');
        // 将 [0, 1) 映射为整数 0..i，允许选中自身；i 之后的位置已固定，不再改动。
        const j = Math.floor(sample * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

/**
 * 重排剩余水果，并为生成的布局构造一条完整解法。
 *
 * 过程分两阶段：
 * 1. 忽略水果类型，把所有占用格都记为 1，在副本上寻找并逐对消除，记录位置和路径。
 * 2. 将原有水果按“对”打乱，依次赋给记录的两格；两格类型相同且有已验证的路径。
 * 因此按 solution 顺序回放时，每一步的障碍分布都与第一阶段一致。
 *
 * @param board 非空矩形数组；元素须为非负整数，各类非零水果数量须为偶数。
 * @param random 可选随机源，默认 Math.random，实际采样值须在 [0, 1) 内。
 * @returns 新棋盘及其完整解法；原棋盘、空位分布和各水果总数保持不变。
 * @throws 输入无效、随机采样值无效，或几何配对过程找不到下一对时抛出错误。
 * 全部为空的矩形棋盘合法，会返回全空新棋盘及空 solution。
 */
export function shuffleBoard(board: Board, random = Math.random): BoardPlan {
    if (!board.length || !board[0].length || board.some(row => row.length !== board[0].length)) {
        throw new Error('Board must be a nonempty rectangular grid.');
    }
    // counts 统计“类型 → 个数”，positions 只保存原来有水果的坐标。
    const counts = new Map<number, number>();
    const positions: Cell[] = [];
    // 几何棋盘统一用 1 标记占用位置，先只考虑障碍分布，再分配真实水果类型。
    const geometry = board.map((row, r) => row.map((value, c) => {
        if (!Number.isInteger(value) || value < 0) throw new Error('Fruit types must be nonnegative integers.');
        if (value === 0) return 0;
        counts.set(value, (counts.get(value) ?? 0) + 1);
        positions.push({ row: r, col: c });
        return 1;
    }));
    // 每种水果必须能两两配对；列表中的一个类型代表一对水果。
    const pairTypes: number[] = [];
    counts.forEach((count, type) => {
        if (count % 2 !== 0) throw new Error('Each fruit type must have an even count.');
        for (let i = 0; i < count / 2; i++) pairTypes.push(type);
    });

    // 先打乱坐标以改变配对尝试顺序；否则每次都按固定扫描顺序生成相似的解法。
    let remaining = shuffled(positions, random);
    const solution: Match[] = [];
    // 先在几何棋盘上逐对模拟消除，再给每对赋同一种水果，确保至少存在一条完整解法。
    // 仅将偶数个同类水果随机摆放，不能保证棋盘可解。
    while (remaining.length) {
        let match: Match | null = null;
        for (let i = 0; i < remaining.length && !match; i++) {
            for (let j = i + 1; j < remaining.length && !match; j++) {
                const path = findPath(geometry, remaining[i], remaining[j]);
                if (path) match = { a: remaining[i], b: remaining[j], path };
            }
        }
        // 找不到配对时显式失败，避免把未完成的消除顺序当作有效解法返回。
        if (!match) throw new Error('Cannot pair this board geometry.');
        const { a, b } = match;
        geometry[a.row][a.col] = geometry[b.row][b.col] = 0;
        // a、b 就是 remaining 中的对象，因此可用引用比较移除，无须重新比较行列。
        remaining = remaining.filter(p => p !== a && p !== b);
        solution.push(match);
    }
    // 按已验证的配对位置填入随机水果类型；未占用的位置继续保持为空。
    const result = board.map(row => row.map(() => 0));
    shuffled(pairTypes, random).forEach((type, index) => {
        const { a, b } = solution[index];
        result[a.row][a.col] = result[b.row][b.col] = type;
    });
    return { board: result, solution };
}

/**
 * 创建没有空位的新棋盘，先保证水果数量成对，再生成可解的随机布局。
 * @param rows 行数，正整数，默认 6。
 * @param cols 列数，正整数，默认 6；rows * cols 必须是偶数。
 * @param fruitTypes 可使用的水果类型数，正整数，编号范围为 1..fruitTypes。
 * @param random 可选随机源，传给 shuffleBoard，便于固定种子测试。
 * @returns 包含棋盘及完整消除顺序的 BoardPlan。
 * 类型按对循环分配；配对总数不能整除类型数时，各类型的对数可以不同。
 */
export function createBoard(rows = 6, cols = 6, fruitTypes = 6, random = Math.random): BoardPlan {
    if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1 || (rows * cols) % 2 !== 0
        || !Number.isInteger(fruitTypes) || fruitTypes < 1) {
        throw new Error('Use positive integer dimensions, an even cell count, and at least one fruit type.');
    }
    const board: Board = [];
    for (let r = 0; r < rows; r++) {
        const row: number[] = [];
        // r * cols + c 是行优先下标；除以 2 取整让连续两格同类，再用取模循环类型。
        // 例如 fruitTypes = 3 时，赋值序列为 1、1、2、2、3、3、1、1……
        for (let c = 0; c < cols; c++) row.push(Math.floor((r * cols + c) / 2) % fruitTypes + 1);
        board.push(row);
    }
    return shuffleBoard(board, random);
}
