// Pixel art. Every tile is a 16x16 grid of chunky pixels: a bevelled block in
// the player's colour with a character on it. In the drawings below each letter
// is one pixel, looked up in that player's `inks`, and a dot shows the block.
{
  const SIZE = 16;

  // Joins every pixel in `letters` into one path, a row at a time, so no gaps
  // can show between neighbouring pixels.
  const path = (rows, letters, fill) => {
    let d = '';
    rows.forEach((row, y) => {
      for (const run of row.matchAll(new RegExp(`[${letters}]+`, 'g'))) {
        d += `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`;
      }
    });
    return `<path d="${d}" fill="${fill}"/>`;
  };

  // The first ink fills the whole silhouette and the rest are painted on top, so
  // the block never shows through where two inks meet.
  const sprite = (rows, inks) => Object.entries(inks).map(([letter, fill], i) =>
    path(rows, i ? letter : Object.keys(inks).join(''), fill)).join('');

  // A block with one pixel missing from each corner, lit from the top left.
  const block = (player, light, shade) =>
    `<path d="M1 0h14v1h1v14h-1v1H1v-1H0V1h1z" fill="var(--p${player})"/>
     <path d="M1 0h14v1H1v14H0V1h1z" fill="${light}"/>
     <path d="M15 1h1v14h-1v1H1v-1h14z" fill="${shade}"/>`;

  const tile = (...layers) =>
    `<g transform="scale(${100 / SIZE})" shape-rendering="crispEdges">${layers.join('')}</g>`;

  // Tall and square, with an aerial, a dark visor and two eyes.
  const robot = [
    '................',
    '................',
    '.......WW.......',
    '.......SS.......',
    '...WWWWWWWWWW...',
    '...WNNNNNNNNW...',
    '.WWWNEENNEENWWW.',
    '.WSWNEENNEENWSW.',
    '...WNNNNNNNNW...',
    '...SSSSSSSSSS...',
    '.....WWWWWW.....',
    '...WWWNNWWWWW...',
    '...S.WWWWWW.S...',
    '.....WW..WW.....',
    '....SSS..SSS....',
    '................',
  ];

  // Low and wide, with two feelers, one big eye and a grin.
  const slime = [
    '................',
    '................',
    '................',
    '..DD........DD..',
    '..DD........DD..',
    '...DD......DD...',
    '....DDDDDDDD....',
    '...DLLWWWWRRD...',
    '..DLLWWWWWWRRD..',
    '..DLRWWDDWWRRD..',
    '..DRRWWDDWWRRD..',
    '.DRRRRWWWWRRRRD.',
    '.DRRDRRRRRRDRRD.',
    '.DRRRDDDDDDRRRD.',
    '..DDDDDDDDDDDD..',
    '................',
  ];

  SquarezStyles.arcade = {
    name: 'Arcade',
    1: tile(block(1, '#8fc4ff', '#154a9e'), sprite(robot, { W: '#ffffff', S: '#b5d3fa', N: '#0b1f4d', E: '#7df0ff' })),
    2: tile(block(2, '#ffe08a', '#b35c00'), sprite(slime, { D: '#3a1500', R: '#a83a06', L: '#dd6a1a', W: '#ffffff' })),
  };
}
