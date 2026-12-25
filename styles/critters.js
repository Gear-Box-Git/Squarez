// Critters: a whale at sea (player 1) and a fox in the desert (player 2).
// Both are drawn big with a thick outline so they still read at phone size: the
// whale is one round shape with a spout and a tail, the fox a wedge with two
// tall ears.
{
  const background = player => `<rect width="100" height="100" fill="var(--p${player})"/>`;

  // The board sets --critters-blink on a few squares at a time (see critters.css).
  const eyes = (y, ...xs) => `<g style="transform-box:fill-box;transform-origin:center;animation:var(--critters-blink,none)">${
    xs.map(x => `<ellipse cx="${x}" cy="${y}" rx="5.8" ry="6.8" fill="#16203a"/><circle cx="${x + 1.8}" cy="${y - 2.6}" r="2.3" fill="#fff"/>`).join('')}</g>`;

  const SEA_LINE = '#0a2c6e';
  const FUR_LINE = '#5b1f08';

  const whale = `
    <path d="M39 25C39 14 34 9 25 10M39 25C39 14 45 8 54 11" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
    <path d="M10 59C10 41 24 29 42 29C59 29 68 38 73 51C78 50 80 45 79 38C70 38 65 32 65 22C73 21 80 24 83 30C86 23 91 20 98 20C99 30 95 37 88 39C92 66 80 91 48 91C24 91 10 78 10 59Z"
      fill="#79bdfb" stroke="${SEA_LINE}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M13.5 68C27 76 53 77 70 68C66 82 56 89 45 89C28 89 16 81 13.5 68Z" fill="#fff"/>
    <path d="M22 79Q42 85 61 79" fill="none" stroke="#b9d8f3" stroke-width="3" stroke-linecap="round"/>
    <path d="M15 63H19M57 63H63" stroke="#ff9fb4" stroke-width="5" stroke-linecap="round"/>
    <path d="M31 38Q38 34 47 36" fill="none" stroke="#c4e4ff" stroke-width="5" stroke-linecap="round"/>
    ${eyes(52, 25, 51)}
    <path d="M32.5 58Q38 65 43.5 58" fill="none" stroke="#16203a" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M0 86Q8 79 17 86T34 86T50 86T67 86T84 86T101 86V100H0Z" fill="#0d3f94"/>
    <path d="M0 86Q8 79 17 86T34 86T50 86T67 86T84 86T101 86" fill="none" stroke="#bfe2ff" stroke-width="3"/>`;

  const fox = `
    <path d="M0 83Q26 70 52 80T100 76V100H0Z" fill="#ffc65c"/>
    <path d="M16 9C29 11 38 19 42 29H58C62 19 71 11 84 9C90 25 90 38 86 50C86 70 68 84 50 93C32 84 14 70 14 50C10 38 10 25 16 9Z"
      fill="#ee6412" stroke="${FUR_LINE}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M22 18C29 21 33 26 35 32C29 35 25 39 22 44C19 35 19 26 22 18ZM78 18C71 21 67 26 65 32C71 35 75 39 78 44C81 35 81 26 78 18Z" fill="${FUR_LINE}"/>
    <path d="M16.5 54C31 50 42 57 47 68H53C58 57 69 50 83.5 54C81 70 66 82 50 90C34 82 19 70 16.5 54Z" fill="#fff6e6"/>
    <path d="M50 32V44" stroke="#ffab4d" stroke-width="7" stroke-linecap="round"/>
    ${eyes(54, 33, 67)}
    <path d="M42 71Q50 67 58 71Q56 79 50 81Q44 79 42 71Z" fill="#16203a"/>`;

  SquarezStyles.critters = {
    name: 'Critters',
    1: background(1) + whale,
    2: background(2) + fox,
  };
}
