// Squarez rules. No DOM in here, so the tests can run it in Node.
{
  const MIN = 3;
  const MAX = 12;

  function newGame({ cols = 8, rows = 8, first = 1 } = {}) {
    for (const n of [cols, rows]) {
      if (!Number.isInteger(n) || n < MIN || n > MAX) {
        throw new RangeError(`Grid sides must be whole numbers from ${MIN} to ${MAX}`);
      }
    }
    if (first !== 1 && first !== 2) throw new RangeError('first must be 1 or 2');
    return { cols, rows, first, turn: first, cells: Array(cols * rows).fill(0), moves: [], last: null };
  }

  // The up-to-four 2x2 blocks that contain a cell, each as four cell indexes
  // clockwise from its top-left corner.
  function blocksAround({ cols, rows }, index) {
    const x = index % cols;
    const y = Math.floor(index / cols);
    const blocks = [];
    for (const top of [y - 1, y]) {
      for (const left of [x - 1, x]) {
        if (left < 0 || top < 0 || left + 1 >= cols || top + 1 >= rows) continue;
        const a = top * cols + left;
        blocks.push([a, a + 1, a + cols + 1, a + cols]);
      }
    }
    return blocks;
  }

  // Colour one empty cell for the current player. Every 2x2 block whose last
  // empty cell this was turns entirely that player's colour. Returns a new
  // state, or the same one when the move isn't allowed.
  function play(state, index) {
    if (!Number.isInteger(index) || state.cells[index] !== 0) return state;
    const player = state.turn;
    const cells = state.cells.slice();
    cells[index] = player;
    const blocks = blocksAround(state, index).filter(b => b.every(i => cells[i] !== 0));
    const stolen = [...new Set(blocks.flat())].filter(i => cells[i] !== player);
    for (const i of stolen) cells[i] = player;
    return {
      ...state,
      cells,
      turn: 3 - player,
      moves: [...state.moves, index],
      last: { player, index, blocks, stolen },
    };
  }

  function replay({ cols, rows, first, moves }) {
    return moves.reduce(play, newGame({ cols, rows, first }));
  }

  const undo = state => replay({ ...state, moves: state.moves.slice(0, -1) });

  function totals({ cells }) {
    const count = [0, 0, 0];
    for (const c of cells) count[c]++;
    return { empty: count[0], 1: count[1], 2: count[2] };
  }

  const isOver = state => !state.cells.includes(0);

  // 1 or 2 for a winner, 0 for a draw, null while the game is still going.
  function winner(state) {
    if (!isOver(state)) return null;
    const t = totals(state);
    return t[1] === t[2] ? 0 : t[1] > t[2] ? 1 : 2;
  }

  const api = { MIN, MAX, newGame, blocksAround, play, replay, undo, totals, isOver, winner };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.Squarez = api;
}
