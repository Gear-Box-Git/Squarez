// Azulejos: hand-painted glazed tiles. Every motif at a corner or an edge is a
// fraction of a whole, so neighbours of the same colour complete it: blue tiles
// make round rosettes, amber tiles make a diamond lattice. The two differ in drawing
// as well as colour, and take their colours from --p1 and --p2 in tiles.css. They
// become SVG symbols, #tile-1 and #tile-2, that the board and the scores share.
{
  // Repeats a drawing around the centre of the tile, once per corner or edge.
  const quarters = art => [0, 90, 180, 270].map(a => `<g transform="rotate(${a} 50 50)">${art}</g>`).join('');

  // Raised edges and a pooled sheen, shared by both tiles.
  const glaze = `
    <linearGradient id="tiles-sheen" x2="1" y2="1">
      <stop stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/>
      <stop offset="1" stop-color="#000" stop-opacity=".16"/>
    </linearGradient>`;
  const shine = `
    <rect width="100" height="100" fill="url(#tiles-sheen)"/>
    <path d="M0 0h100l-2 2H2v96l-2 2z" fill="#fff" opacity=".3"/>
    <path d="M100 100H0l2-2h96V2l2-2z" fill="#000" opacity=".25"/>`;

  // One petal of the corner rosette. Those along the edges are cut in half here
  // and completed by the next tile.
  const petal = angle => `<path d="M8 0q12-13 23 0-11 13-23 0z" transform="rotate(${angle})"/>`;

  const tiles = {
    1: `<defs>${glaze}</defs>
      <rect width="100" height="100" fill="var(--p1)"/>
      ${quarters(`
        <circle r="36" fill="#123a8a" stroke="#fff" stroke-width="5"/>
        <g fill="#9dbdf5">${petal(0)}${petal(45)}${petal(90)}</g>
        <circle r="6" fill="#fff"/>
        <path d="M50 47C38 36 41 25 50 13c9 12 12 23 0 34z" fill="#fff"/>
        <path d="M50 40c-4-6-3-11 0-17 3 6 4 11 0 17z" fill="var(--p1)"/>
        <circle cx="50" r="5" fill="#cfe0ff"/>`)}
      <circle cx="50" cy="50" r="6" fill="#fff"/>
      ${shine}`,
    2: `<rect width="100" height="100" fill="var(--p2)"/>
      ${quarters(`
        <path d="M0 0h32L0 32z" fill="#8a3b06"/>
        <path d="M0 0h16L0 16z" fill="var(--p2)"/>
        <path d="M50 0 0 50" stroke="#fff3d0" stroke-width="6"/>`)}
      <path d="M33 33h34v34H33zM50 26l24 24-24 24-24-24z" fill="#8a3b06"/>
      <path d="M50 37l13 13-13 13-13-13z" fill="#fff3d0"/>
      ${shine}`,
  };

  const symbols = [1, 2].map(p => `<symbol id="tile-${p}" viewBox="0 0 100 100">${tiles[p]}</symbol>`).join('');
  document.body.insertAdjacentHTML('afterbegin',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${symbols}</svg>`);
}
