// Two inks on white paper. The pink plate sits a little low and to the right of
// the colour plates, so a pink sliver shows beside every gap in the ink.
{
  const PAPER = '#fff';
  const PINK = '#ff6f98';
  const SLIP = 'translate(2.6 2.6)';

  // Gaps in the ink: paper on top, the same shapes in pink peeking out behind.
  const knockout = shapes => `<g fill="${PINK}" transform="${SLIP}">${shapes}</g><g fill="${PAPER}">${shapes}</g>`;

  // The edges are slightly out of true, like a hand-cut stamp.
  const stamp = (edge, ink) => `<path d="${edge}" fill="${ink}"/>`;

  // Blue: a halftone screen that swells from nothing into the bottom right corner.
  const dots = [];
  for (let row = 0; row < 7; row++) {
    for (let x = row % 2 ? 23 : 10; x < 90; x += 26) {
      const y = 10 + row * 13;
      const radius = 8.2 * ((x + y) / 176 - 0.3) / 0.7;
      if (radius > 1.6) dots.push(`<circle cx="${x}" cy="${y}" r="${radius.toFixed(1)}"/>`);
    }
  }

  // Orange: three heavy diagonal bars that stop short of the edge.
  const bars = '<path d="M9 40 40 9h11L9 51z"/><path d="M9 82 82 9h9v2L11 91H9z"/><path d="M49 91 91 49v11L60 91z"/>';

  SquarezStyles.print = {
    name: 'Print',
    1: stamp('M1 3 50 1 98 2 99 51 98 98 47 99 2 98 1 49z', 'var(--p1)') + knockout(dots.join('')),
    2: stamp('M2 1 52 2 99 1 98 48 99 99 51 98 1 99 2 52z', 'var(--p2)') + knockout(bars),
  };
}
