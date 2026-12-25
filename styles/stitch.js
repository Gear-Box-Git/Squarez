{
  const grid = (n, fn) => Array.from({ length: n * n }, (_, i) => fn(i % n, Math.floor(i / n))).join('');

  SquarezStyles.stitch = {
  name: 'Stitch',
  1: `<rect width="100" height="100" fill="var(--p1)" opacity=".5"/>${grid(4, (x, y) => {
    const a = x * 25 + 4, b = y * 25 + 4;
    return `<path d="M${a} ${b + 17}l17-17" stroke="#12305f" stroke-width="8" stroke-linecap="round"/><path d="M${a} ${b}l17 17" stroke="var(--p1)" stroke-width="8" stroke-linecap="round"/><path d="M${a + 1} ${b - 1}l15 15" stroke="#7fa6e6" stroke-width="2" stroke-linecap="round"/>`;
  })}`,
  2: `<rect width="100" height="100" fill="var(--p2)" opacity=".6"/>${Array.from({ length: 8 }, (_, y) => [0, 1, 2].map(i => {
    const x = i * 40 - (y % 2) * 20, b = y * 12.5 + 6.2;
    return `<path d="M${x + 5} ${b}h30" stroke="#a85c08" stroke-width="10.5" stroke-linecap="round"/><path d="M${x + 5} ${b - 1}h30" stroke="var(--p2)" stroke-width="8" stroke-linecap="round"/><path d="M${x + 6} ${b - 3}h27" stroke="#ffe3a0" stroke-width="1.8" stroke-linecap="round"/>`;
  }).join('')).join('')}`,
  };
}
