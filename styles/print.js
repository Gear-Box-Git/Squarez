{
  const grid = (n, fn) => Array.from({ length: n * n }, (_, i) => fn(i % n, Math.floor(i / n))).join('');

  SquarezStyles.print = {
  name: 'Print',
  1: `<path d="M3 4 97 2l1 95-94 1z" fill="var(--p1)"/>${grid(5, (x, y) =>
    `<circle cx="${14 + x * 18}" cy="${14 + y * 18}" r="${(1.6 + (x + y) * 0.72).toFixed(1)}" fill="#fff"/>`)}`,
  2: `<path d="M2 3 98 4l-1 94-94-2z" fill="var(--p2)"/>
    <path d="M4 34 34 4M4 64 64 4M4 94 94 4M36 95 96 35M66 95l30-30" stroke="#fff" stroke-width="7"/>`,
  };
}
