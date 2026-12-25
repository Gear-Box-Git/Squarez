{
  const bg = p => `<rect width="100" height="100" fill="var(--p${p})"/>`;
  const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#1b1b2b"/><circle cx="${x + 2}" cy="${y - 2}" r="1.9" fill="#fff"/>`;

  SquarezStyles.critters = {
  name: 'Critters',
  1: `${bg(1)}<path d="M0 78q12-9 25 0t25 0 25 0 25 0v22H0z" fill="#0d3f94"/>
    <path d="M44 27q-1-11-10-12M46 27q1-11 10-12" fill="none" stroke="#d8f0ff" stroke-width="5" stroke-linecap="round"/>
    <path d="M14 58c0-18 14-28 32-28 17 0 25 10 28 22 6-1 8-6 7-13-6 0-10-3-11-9 7-1 12 1 14 5 3-5 7-7 12-6 0 8-3 12-8 13 1 24-10 42-40 42-22 0-34-9-34-26z" fill="#a9d8ff"/>
    <path d="M15 63c10 7 38 9 60 2-5 12-15 19-31 19-18 0-28-8-29-21z" fill="#fff"/>
    ${eye(31, 53)}${eye(53, 53)}<path d="M38 60q4 5 8 0" fill="none" stroke="#1b1b2b" stroke-width="3" stroke-linecap="round"/>`,
  2: `${bg(2)}<path d="M0 84q30-14 58-4t42-4v24H0z" fill="#ffd27a"/>
    <path d="M17 14q17 3 26 17h14q9-14 26-17 5 22-1 36 0 22-32 38-32-16-32-38-6-14-1-36z" fill="#b63f0c"/>
    <path d="M23 22q9 4 13 11-7 4-11 11-4-10-2-22zM77 22q-9 4-13 11 7 4 11 11 4-10 2-22z" fill="#4a1a0a"/>
    <path d="M18 50q17-3 27 12l5 8 5-8q10-15 27-12 0 22-32 38-32-16-32-38z" fill="#fff4e0"/>
    ${eye(35, 51)}${eye(65, 51)}<path d="M43 72h14l-7 9z" fill="#1b1b2b"/>`,
  };
}
