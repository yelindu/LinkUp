import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBoard, findHint, findPath, shuffleBoard } from '../assets/scripts/LinkRules.ts';

const cell = (row, col) => ({ row, col });
const clone = board => board.map(row => row.slice());
function seeded(seed) {
    return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function assertLegalPath(board, a, b, path) {
    assert.ok(path, 'a path must exist');
    assert.deepEqual(path[0], a);
    assert.deepEqual(path.at(-1), b);
    assert.ok(path.length <= 4, 'at most two corners');
    for (let i = 1; i < path.length; i++) {
        const from = path[i - 1], to = path[i];
        assert.ok(from.row === to.row || from.col === to.col, 'only orthogonal segments');
        const dr = Math.sign(to.row - from.row), dc = Math.sign(to.col - from.col);
        let r = from.row + dr, c = from.col + dc;
        while (r !== to.row || c !== to.col) {
            assert.ok(r >= -1 && r <= board.length && c >= -1 && c <= board[0].length);
            if (r >= 0 && r < board.length && c >= 0 && c < board[0].length) assert.equal(board[r][c], 0);
            r += dr; c += dc;
        }
        if (i < path.length - 1 && to.row >= 0 && to.row < board.length && to.col >= 0 && to.col < board[0].length) {
            assert.equal(board[to.row][to.col], 0, 'a corner must not cross an occupied cell');
        }
    }
}
function replay(plan) {
    const remaining = clone(plan.board);
    for (const { a, b } of plan.solution) {
        assert.ok(remaining[a.row][a.col] > 0);
        assert.equal(remaining[a.row][a.col], remaining[b.row][b.col]);
        assertLegalPath(remaining, a, b, findPath(remaining, a, b));
        remaining[a.row][a.col] = remaining[b.row][b.col] = 0;
    }
    assert.ok(remaining.every(row => row.every(value => value === 0)));
}

test('straight connection does not mutate the board', () => {
    const board = [[1, 0, 1]], before = clone(board);
    const path = findPath(board, cell(0, 0), cell(0, 2));
    assert.equal(path.length, 2);
    assertLegalPath(board, cell(0, 0), cell(0, 2), path);
    assert.deepEqual(board, before);
});
test('one-turn connection', () => {
    const board = [[1, 0], [2, 1]];
    const path = findPath(board, cell(0, 0), cell(1, 1));
    assert.equal(path.length, 3);
    assertLegalPath(board, cell(0, 0), cell(1, 1), path);
});
test('two-turn connection through an internal empty corridor', () => {
    const board = [[2,2,2,2,2], [2,0,0,0,2], [2,1,2,1,2], [2,2,2,2,2]];
    const path = findPath(board, cell(2, 1), cell(2, 3));
    assert.equal(path.length, 4);
    assertLegalPath(board, cell(2, 1), cell(2, 3), path);
});
test('can route outside a blocked top row', () => {
    const board = [[1, 2, 1]];
    const path = findPath(board, cell(0, 0), cell(0, 2));
    assert.ok(path.some(p => p.row === -1 || p.row === 1));
    assertLegalPath(board, cell(0, 0), cell(0, 2), path);
});
test('rejects enclosed endpoints, different fruit, same cell, empty and out-of-range cells', () => {
    assert.equal(findPath([[2,2,2,2],[2,1,2,1],[2,2,2,2]], cell(1,1), cell(1,3)), null);
    assert.equal(findPath([[1,2]], cell(0,0), cell(0,1)), null);
    assert.equal(findPath([[1,1]], cell(0,0), cell(0,0)), null);
    assert.equal(findPath([[0,0]], cell(0,0), cell(0,1)), null);
    assert.equal(findPath([[1,1]], cell(-1,0), cell(0,1)), null);
});
test('rejects a winding corridor that requires more than two turns', () => {
    const board = Array.from({length: 7}, () => Array(7).fill(9));
    for (const [r,c] of [[1,1],[1,2],[1,3],[2,3],[3,3],[3,4],[3,5],[4,5],[5,5]]) board[r][c] = 0;
    board[1][1] = board[5][5] = 1;
    assert.equal(findPath(board, cell(1,1), cell(5,5)), null);
});
test('generated boards have six of each fruit and a complete legal solution across 100 seeds', () => {
    for (let seed = 0; seed < 100; seed++) {
        const plan = createBoard(6,6,6,seeded(seed));
        for (let type = 1; type <= 6; type++) assert.equal(plan.board.flat().filter(value => value === type).length, 6);
        assert.ok(findHint(plan.board));
        replay(plan);
    }
});
test('shuffle preserves holes and fruit counts without mutating the original', () => {
    const board = [[1,0,2,1],[0,2,3,0],[3,4,0,4]], before = clone(board);
    const result = shuffleBoard(board,seeded(5));
    assert.deepEqual(board,before);
    assert.deepEqual(result.board.flat().slice().sort(),board.flat().slice().sort());
    board.forEach((row,r) => row.forEach((value,c) => assert.equal(result.board[r][c] === 0,value === 0)));
    replay(result);
});
test('empty board is finished and invalid board configurations are rejected', () => {
    assert.equal(findHint([[0,0]]),null);
    assert.deepEqual(shuffleBoard([[0,0]]).solution,[]);
    for (const board of [[],[[1],[1,0]],[[1,2]],[[1.5,1.5]],[[-1,-1]]]) assert.throws(() => shuffleBoard(board));
    assert.throws(() => createBoard(3,3));
    assert.throws(() => createBoard(0,6));
});
