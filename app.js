{
  const G = globalThis.Squarez;
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const COLOURS = { 1: 'Blue', 2: 'Orange' };
  const KEY = 'squarez';

  let names = { 1: '', 2: '' };
  let game = G.newGame();
  let cells = [];
  let seat = 0; // which player is at this screen in a network game; 0 means both
  let round = ''; // which network game is on the board
  let notice = ''; // replaces the status, such as when a connection drops
  let frozen = false; // a network game that has ended
  let finaleTimer = 0; // set between the last move and the celebration

  const nameOf = p => names[p] || COLOURS[p];
  const plural = n => `${n} ${n === 1 ? 'square' : 'squares'}`;

  // ---- Saving, so a refresh doesn't lose the game ----
  function save() {
    if (seat) return; // keep the game these two were playing on one screen
    const { cols, rows, first, moves } = game;
    try { localStorage.setItem(KEY, JSON.stringify({ names, cols, rows, first, moves })); } catch {}
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s) return;
      game = G.replay(s);
      for (const p of [1, 2]) names[p] = String(s.names?.[p] ?? '').slice(0, 14);
    } catch {}
  }

  // ---- Drawing ----
  function tile(player, className = '') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#tile-${player}`);
    svg.append(use);
    svg.setAttribute('class', className);
    svg.setAttribute('aria-hidden', 'true');
    return svg;
  }

  function buildBoard() {
    root.style.setProperty('--cols', game.cols);
    root.style.setProperty('--rows', game.rows);
    cells = game.cells.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cell';
      b.tabIndex = i ? -1 : 0;
      b.dataset.i = i;
      b.style.setProperty('--wave', (i % game.cols) + Math.floor(i / game.cols));
      return b;
    });
    $('board').replaceChildren(...cells);
    $('fx').replaceChildren();
  }

  // Brings the page in line with the game state. With `before`, tiles that
  // changed since that state animate. Squares that already show the right tile are
  // left alone, so a quick next move doesn't cut off an animation.
  function render(before) {
    const { last } = game;
    const result = G.winner(game);
    const block = last ? new Set(last.blocks.flat()) : new Set();
    const sweep = last ? [last.index, ...last.stolen] : [];

    cells.forEach((cell, i) => {
      const owner = game.cells[i];
      const was = before ? before.cells[i] : owner;
      const changed = owner && owner !== was;
      if (cell.dataset.owner !== String(owner)) {
        cell.dataset.owner = owner;
        const face = tile(owner || game.turn, owner ? (changed ? 'arrive' : '') : 'ghost');
        cell.replaceChildren(...(changed && was && !calm.matches ? [tile(was, 'leave')] : []), face);
        cell.style.setProperty('--delay', `${Math.max(0, sweep.indexOf(i)) * 0.09}s`);
      } else if (!owner) {
        cell.querySelector('use').setAttribute('href', `#tile-${game.turn}`);
      }
      cell.classList.toggle('taken', !!owner);
      cell.classList.toggle('last', last?.index === i);
      cell.classList.toggle('took', block.has(i) && last.index !== i);
      cell.classList.remove('cheer');
      cell.classList.toggle('beaten', !!result && !finaleTimer && owner !== result);
      cell.setAttribute('aria-disabled', String(!!owner));
      cell.setAttribute('aria-label', `Row ${Math.floor(i / game.cols) + 1}, column ${i % game.cols + 1}, ${owner ? nameOf(owner) : 'empty'}${last?.index === i ? ', last move' : ''}`);
    });

    const t = G.totals(game);
    for (const p of [1, 2]) {
      const box = $(`score-${p}`);
      box.classList.toggle('on', result === null ? game.turn === p : result === p);
      box.querySelector('h2').textContent = nameOf(p);
      box.querySelector('h2').classList.toggle('long', nameOf(p).length > 8);
      box.querySelector('p').textContent = result !== null ? 'Winner' : seat && seat !== p ? 'Their turn' : 'Your turn';
      const out = box.querySelector('output');
      if (before && Number(out.value) !== t[p] && !calm.matches) {
        out.animate([{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.12)' }, { transform: 'none' }], 350);
      }
      out.value = t[p];
    }
    const bars = document.querySelectorAll('.tug i');
    bars[0].style.flexBasis = `${100 * t[1] / game.cells.length}%`;
    bars[1].style.flexBasis = `${100 * t[2] / game.cells.length}%`;

    root.style.setProperty('--turn', result === 0 ? 'var(--ink)' : `var(--p${result ?? game.turn})`);
    $('board').classList.toggle('waiting', !!seat && (frozen || game.turn !== seat));
    const news = notice ? [notice] : describe(result, t);
    if ($('status').dataset.news !== news.join()) {
      $('status').dataset.news = news.join();
      const next = document.createElement('span');
      next.className = 'unseen';
      next.textContent = news[1] ?? '';
      $('status').replaceChildren(news[0], ' ', next);
    }
    $('status').classList.toggle('won', result !== null && !notice);
    $('again').hidden = result === null || frozen;
    $('undo').disabled = !game.moves.length;
  }

  // What just happened, then whose turn it is. The second part is only for screen
  // readers, because the score cards already show it.
  function describe(result, t) {
    if (result === 0) return [`It's a draw, ${t[1]} each`];
    if (result) return [`${nameOf(result)} wins, ${t[result]} to ${t[3 - result]}`];
    const next = nameOf(game.turn);
    if (!game.last) return [`${next} starts. Pick any square.`];
    const { player, blocks, stolen } = game.last;
    if (!blocks.length) return [`${nameOf(player)} coloured a square.`, `${next} to play.`];
    const made = blocks.length === 1 ? 'completed a 2×2 block' : `completed ${blocks.length} blocks at once`;
    return [`${nameOf(player)} ${made}${stolen.length ? ` and took ${plural(stolen.length)}` : ''}.`, `${next} to play.`];
  }

  // ---- Effects over the board ----
  const at = (x, y) => ({ left: `${100 * x / game.cols}%`, top: `${100 * y / game.rows}%` });

  function effect(className, css, frames, options) {
    const el = document.createElement('div');
    el.className = className;
    Object.assign(el.style, css);
    $('fx').append(el);
    el.animate(frames, { fill: 'both', ...options }).finished.then(() => el.remove(), () => {});
    return el;
  }

  function burst(x, y, player, count, delay = 0) {
    for (let i = 0; i < count; i++) {
      const angle = 2 * Math.PI * (i + Math.random()) / count;
      const reach = 50 + Math.random() * 70;
      const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      const shape = player === 1 ? { borderRadius: '50%' } : {};
      effect('bit', { ...at(x, y), ...shape, background: `var(--p${player})` }, [
        { transform: 'scale(0)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(180deg)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${dx * 1.2}px, ${dy + 50}px) rotate(300deg) scale(.3)`, opacity: 0 },
      ], { duration: 900, delay, easing: 'cubic-bezier(.2,.7,.4,1)' });
    }
  }

  function celebrateMove() {
    if (calm.matches) return;
    const { player, index, blocks, stolen } = game.last;
    blocks.forEach(([corner], n) => {
      const x = corner % game.cols;
      const y = Math.floor(corner / game.cols);
      effect('ring', { ...at(x, y), width: `${200 / game.cols}%`, height: `${200 / game.rows}%` }, [
        { transform: 'scale(1.35)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.35 },
        { transform: 'scale(1)', opacity: 1, offset: 0.7 }, { transform: 'scale(1.08)', opacity: 0 },
      ], { duration: 900, delay: n * 110, easing: 'ease-out' });
      burst(x + 1, y + 1, player, 10, 180 + n * 110);
    });
    if (stolen.length) {
      const x = Math.min(Math.max(index % game.cols + 0.5, 0.8), game.cols - 0.8);
      effect('gain', at(x, Math.floor(index / game.cols) + 0.5), [
        { transform: 'translate(-50%, -50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%, -90%) scale(1.15)', opacity: 1, offset: 0.25 },
        { transform: 'translate(-50%, -110%)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%, -170%)', opacity: 0 },
      ], { duration: 1300, delay: 150 }).textContent = `+${stolen.length + 1}`;
    }
  }

  // Once the last tiles have landed, the winner's cheer and the loser's fade.
  function scheduleFinale() {
    if (calm.matches) return;
    const tileTime = parseFloat(getComputedStyle(root).getPropertyValue('--time'));
    const wait = game.last.stolen.length * 0.09 + tileTime * 1.5 + 0.4;
    finaleTimer = setTimeout(() => {
      finaleTimer = 0;
      const result = G.winner(game);
      render();
      cells.forEach((cell, i) => {
        cell.querySelector('.leave')?.remove();
        cell.querySelector('svg').setAttribute('class', '');
        cell.classList.toggle('cheer', !result || game.cells[i] === result);
      });
      for (let i = 0; i < 7; i++) {
        burst(Math.random() * game.cols, Math.random() * game.rows, result || 1 + i % 2, 12, i * 220);
      }
    }, wait * 1000);
  }

  function cancelFinale() {
    clearTimeout(finaleTimer);
    finaleTimer = 0;
  }

  // ---- Play ----
  function changeTo(next, animate) {
    cancelFinale();
    const before = game;
    game = next;
    if (animate && G.isOver(game)) scheduleFinale();
    render(animate ? before : undefined);
    save();
  }

  function choose(index) {
    if (seat) {
      if (!frozen && game.turn === seat && game.cells[index] === 0) table.onPlay(index, game.moves.length);
      return;
    }
    const next = G.play(game, index);
    if (next === game) return;
    changeTo(next, true);
    celebrateMove();
  }

  function start(options) {
    cancelFinale();
    game = G.newGame(options);
    buildBoard();
    render();
    save();
  }

  function focusCell(i) {
    cells.forEach((c, n) => { c.tabIndex = n === i ? 0 : -1; });
    cells[i].focus();
  }

  $('board').addEventListener('click', e => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const i = Number(cell.dataset.i);
    cells.forEach((c, n) => { c.tabIndex = n === i ? 0 : -1; });
    choose(i);
  });
  $('board').addEventListener('keydown', e => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const cell = e.target.closest('.cell');
    if (!step || !cell) return;
    e.preventDefault();
    const i = Number(cell.dataset.i);
    const x = i % game.cols + step[0];
    const y = Math.floor(i / game.cols) + step[1];
    if (x >= 0 && y >= 0 && x < game.cols && y < game.rows) focusCell(y * game.cols + x);
  });
  $('undo').addEventListener('click', () => {
    const { index } = game.last;
    $('fx').replaceChildren();
    changeTo(G.undo(game));
    // The button has just been disabled, which would drop keyboard focus.
    if (!game.moves.length) focusCell(index);
  });
  // A rematch keeps the grid and gives the other player the first turn.
  $('again').addEventListener('click', () => {
    if (seat) {
      table.onAgain();
      return;
    }
    start({ cols: game.cols, rows: game.rows, first: 3 - game.first });
    focusCell(0);
  });

  // ---- New game dialog ----
  const sizes = Array.from({ length: G.MAX - G.MIN + 1 }, (_, i) => G.MIN + i);
  for (const id of ['cols', 'rows']) $(id).append(...sizes.map(n => new Option(n, n)));
  const presets = [4, 6, 8, 10, 12].map(n => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${n}×${n}`;
    b.addEventListener('click', () => { $('cols').value = $('rows').value = n; markPreset(); });
    b.dataset.n = n;
    return b;
  });
  $('presets').append(...presets);
  function markPreset() {
    for (const b of presets) b.setAttribute('aria-pressed', String($('cols').value === b.dataset.n && $('rows').value === b.dataset.n));
  }
  $('cols').addEventListener('change', markPreset);
  $('rows').addEventListener('change', markPreset);

  $('setup-open').addEventListener('click', () => {
    $('cols').value = game.cols;
    $('rows').value = game.rows;
    $('first').value = game.first;
    $('setup-names').hidden = !!seat;
    for (const p of [1, 2]) $(`name-${p}`).value = names[p];
    markPreset();
    $('setup').showModal();
  });
  $('setup-close').addEventListener('click', () => $('setup').close());
  // Not a real form submission, which some embedding pages block.
  $('setup-form').addEventListener('submit', e => e.preventDefault());
  $('setup-form').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches('input')) return;
    e.preventDefault();
    startFromSetup();
  });
  $('start').addEventListener('click', startFromSetup);
  function startFromSetup() {
    const options = { cols: Number($('cols').value), rows: Number($('rows').value), first: Number($('first').value) };
    $('setup').close();
    if (seat) {
      table.onRestart(options);
      return;
    }
    for (const p of [1, 2]) names[p] = $(`name-${p}`).value.trim();
    start(options);
  }

  // ---- Network games ----
  // lan.js puts the host's game on the board through these, and fills in onPlay,
  // onAgain and onRestart to send this player's choices back.
  const table = globalThis.SquarezTable = {
    size: () => ({ cols: game.cols, rows: game.rows }),

    online(state) {
      const next = G.replay(state);
      const id = `${state.room} ${state.round}`;
      const oneMore = id === round && state.moves.length === game.moves.length + 1;
      const same = id === round && state.moves.length === game.moves.length;
      seat = state.seat;
      round = id;
      frozen = false;
      names = { 1: state.names[0], 2: state.names[1] };
      $('undo').hidden = true;
      if (oneMore) {
        changeTo(next, true);
        celebrateMove();
      } else if (same) {
        render();
      } else {
        cancelFinale();
        game = next;
        buildBoard();
        render();
      }
    },

    notice(text) {
      notice = text;
      render();
    },

    freeze() {
      frozen = true;
      render();
    },

    // Back to the game that was on this screen before.
    offline() {
      cancelFinale();
      seat = 0;
      round = notice = '';
      frozen = false;
      names = { 1: '', 2: '' };
      game = G.newGame();
      load();
      $('undo').hidden = false;
      buildBoard();
      render();
    },
  };

  load();
  buildBoard();
  render();
}
