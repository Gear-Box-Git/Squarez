{
  const bg = p => `<rect width="100" height="100" fill="var(--p${p})"/>`;
  const pixels = (rows, fill) => rows.map((row, y) => [...row].map((c, x) =>
    c === '#' ? `<rect x="${14 + x * 8}" y="${18 + y * 8}" width="8.2" height="8.2" fill="${fill}"/>` : '').join('')).join('');

  SquarezStyles.arcade = {
  name: 'Arcade',
  1: `${bg(1)}<path d="M0 0h100v8H8v92H0z" fill="#9cc9ff"/><path d="M100 100H0v-8h92V0h8z" fill="#0c3a80"/>${pixels([
    '..#...#..', '...#.#...', '..#####..', '.##.#.##.', '#########', '#.#####.#', '#.#...#.#', '...#.#...'], '#fff')}`,
  2: `${bg(2)}<path d="M0 0h100v8H8v92H0z" fill="#fff0a8"/><path d="M100 100H0v-8h92V0h8z" fill="#a35a00"/>${pixels([
    '..#####..', '.#######.', '#..###..#', '#..###..#', '#########', '#########', '#########', '#.##.##.#'], '#3a1500')}`,
  };
}
