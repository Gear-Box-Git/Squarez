{
  const bg = p => `<rect width="100" height="100" fill="var(--p${p})"/>`;

  SquarezStyles.tiles = {
  name: 'Tiles',
  1: `${bg(1)}<g fill="none" stroke="#fff" stroke-width="6"><circle r="34"/><circle cx="100" r="34"/><circle cy="100" r="34"/><circle cx="100" cy="100" r="34"/></g>
    <g fill="#bcd6ff"><circle r="19"/><circle cx="100" r="19"/><circle cy="100" r="19"/><circle cx="100" cy="100" r="19"/></g>
    <path d="M50 24q5 21 26 26-21 5-26 26-5-21-26-26 21-5 26-26z" fill="#fff"/><circle cx="50" cy="50" r="6" fill="var(--p1)"/>
    <path d="M0 0h100L0 100z" fill="#fff" opacity=".12"/>`,
  2: `${bg(2)}<path d="M0 0h30L0 30zM100 0v30L70 0zM100 100H70l30-30zM0 100V70l30 30z" fill="#8a3b06"/>
    <path d="M50 6 94 50 50 94 6 50z" fill="none" stroke="#fff6dc" stroke-width="6"/>
    <path d="M50 24 76 50 50 76 24 50z" fill="#8a3b06"/><path d="M42 42h16v16H42z" fill="#fff6dc"/>
    <path d="M0 0h100L0 100z" fill="#fff" opacity=".16"/>`,
  };
}
