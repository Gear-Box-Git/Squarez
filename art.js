// Turns the tiles in styles/*.js into SVG symbols that the board, scores and
// style picker all share. Each style draws a 100x100 tile for players 1 and 2,
// coloured with --p1 and --p2 from its CSS file. The two tiles in a style always
// differ in drawing as well as colour.
{
  const sheet = Object.entries(SquarezStyles).map(([id, s]) => [1, 2].map(p =>
    `<symbol id="${id}-${p}" viewBox="0 0 100 100">${s[p]}</symbol>`).join('')).join('');
  document.body.insertAdjacentHTML('afterbegin',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${sheet}</svg>`);
}
