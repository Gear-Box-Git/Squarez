const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../game.js');

const run = (opts, moves) => moves.reduce(G.play, G.newGame(opts));

test('defaults to an empty 8x8 board with player 1 to move', () => {
  const g = G.newGame();
  assert.equal(g.cells.length, 64);
  assert.deepEqual(G.totals(g), { empty: 64, 1: 0, 2: 0 });
  assert.equal(g.turn, 1);
});

test('a click colours the square and passes the turn', () => {
  const g = run({}, [0]);
  assert.equal(g.cells[0], 1);
  assert.equal(g.turn, 2);
});

test('filling the last square of a 2x2 takes the whole block', () => {
  // 3x3 board: cells 0,1,3,4 make the top-left block. Player 2 finishes it.
  const g = run({ cols: 3, rows: 3 }, [0, 1, 3, 4]);
  assert.deepEqual([0, 1, 3, 4].map(i => g.cells[i]), [2, 2, 2, 2]);
  assert.deepEqual(g.last.stolen.sort(), [0, 3]);
  assert.deepEqual(G.totals(g), { empty: 5, 1: 0, 2: 4 });
});

test('one click can complete four blocks at once', () => {
  const g = run({ cols: 3, rows: 3 }, [0, 1, 2, 3, 5, 6, 7, 8, 4]);
  assert.equal(g.last.blocks.length, 4);
  assert.deepEqual(G.totals(g), { empty: 0, 1: 9, 2: 0 });
  assert.equal(G.winner(g), 1);
});

test('player 2 can win, and equal totals are a draw', () => {
  const full = cells => ({ ...G.newGame({ cols: 4, rows: 3 }), cells });
  assert.equal(G.winner(full([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2])), 2);
  assert.equal(G.winner(full([1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2])), 1);
  assert.equal(G.winner(full([1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2])), 0);
});

test('player 2 can go first, still true after undo', () => {
  const g = run({ first: 2 }, [0, 1]);
  assert.deepEqual(g.cells.slice(0, 2), [2, 1]);
  assert.equal(G.undo(g).cells[0], 2);
  assert.equal(G.undo(g).turn, 1);
});

test('completing a block does not earn an extra turn', () => {
  assert.equal(run({ cols: 3, rows: 3 }, [0, 1, 3, 4]).turn, 1);
});

test('blocks do not wrap round the edge of the board', () => {
  const g = run({ cols: 3, rows: 3 }, [2, 3, 5, 6]);
  assert.equal(g.last.blocks.length, 0);
});

test('taken and off-board squares are ignored', () => {
  const g = run({}, [5]);
  for (const i of [5, -1, 64, 1.5, undefined]) assert.equal(G.play(g, i), g);
});

test('undo gives back stolen squares and the turn', () => {
  const before = run({ cols: 3, rows: 3 }, [0, 1, 3]);
  assert.deepEqual(G.undo(G.play(before, 4)), before);
  assert.deepEqual(G.undo(G.newGame()), G.newGame());
});

test('rejects bad grid sizes', () => {
  for (const cols of [2, 13, 4.5, NaN, '8']) assert.throws(() => G.newGame({ cols }), RangeError);
});

test('random games on every grid size end full, with totals that add up', () => {
  for (let cols = G.MIN; cols <= G.MAX; cols++) {
    for (let rows = G.MIN; rows <= G.MAX; rows++) {
      let g = G.newGame({ cols, rows, first: (cols % 2) + 1 });
      const order = g.cells.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]);
      for (const [, i] of order) {
        assert.equal(G.winner(g), null);
        g = G.play(g, i);
        const t = G.totals(g);
        assert.equal(t.empty + t[1] + t[2], cols * rows);
        for (const b of g.last.blocks) assert.ok(b.every(c => g.cells[c] === g.last.player));
      }
      assert.ok(G.isOver(g) && [0, 1, 2].includes(G.winner(g)));
    }
  }
});
