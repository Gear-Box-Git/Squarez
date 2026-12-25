// Blue is nine cross-stitches on pale cloth. Orange is a marigold on a ground of
// long satin threads. Each layer is one path, so a full 12x12 board stays light.
{
  const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const line = (d, colour, width) =>
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;

  // The same stroke repeated at the middle of each of the nine stitches.
  const nine = (dx, dy, move) => range(9, i =>
    `M${17.5 + (i % 3) * 32.5 + dx} ${17.5 + Math.floor(i / 3) * 32.5 + dy}${move}`);
  const under = nine(-9.5, 9.5, 'l19-19');
  const over = nine(-9.5, -9.5, 'l19 19');

  // Eight petals round the centre, each running from radius `a` to radius `b`.
  // `spread` turns the start and end points to draw threads beside the middle one.
  const petals = (a, b, spread = 0) => range(8, i => {
    const point = (r, off) => {
      const angle = Math.PI * (i + 0.5) / 4;
      const x = 50 + r * Math.cos(angle) - off * Math.sin(angle);
      const y = 50 + r * Math.sin(angle) + off * Math.cos(angle);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    };
    return `M${point(a, spread * 0.5)}L${point(b, spread)}`;
  });

  SquarezStyles.stitch = {
    name: 'Stitch',
    1: `<rect x="1" y="1" width="98" height="98" rx="7" fill="#cbd8eb"/>
      ${line(under, '#25509c', 9.4)}
      ${line(nine(-10, 7.5, 'l17.5-17.5'), '#6d95d8', 1.8)}
      ${line(nine(-5, -5, 'l10 10'), '#173a78', 11.8)}
      ${line(over, 'var(--p1)', 9.4)}
      ${line(nine(-7.5, -10, 'l17.5 17.5'), '#8fb3ee', 2)}`,
    2: `<rect x="1" y="1" width="98" height="98" rx="7" fill="#c97a16"/>
      <path d="M50 3.5V97" stroke="var(--p2)" stroke-width="95" stroke-dasharray="6.6 1.2"/>
      ${line(petals(15, 31), '#a9590b', 20)}
      ${line(petals(15, 31), '#ffcb62', 15)}
      ${line(petals(20, 34, 3.4) + petals(20, 34, -3.4), '#e2952a', 1.8)}
      <circle cx="50" cy="50" r="11.5" fill="#8a3f0a"/>
      <circle cx="50" cy="50" r="6.5" fill="none" stroke="#ffb347" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0 6.8"/>`,
  };
}
