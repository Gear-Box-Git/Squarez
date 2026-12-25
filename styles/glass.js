// Backlit stained glass: player 1 is a faceted diamond, player 2 a sun-like
// roundel. Fills named --glass-... can be changed for each pane by glass.css, so
// that no two neighbours are cut from quite the same sheet. The gradients use
// fixed colours because the style picker shows these tiles inside other styles.
{
  const LEAD = '#120e18';

  // Leading is a dark strip with a thin sheen along its middle.
  const lead = (d, width = 5) => `<g fill="none" stroke-linejoin="round">
    <path d="${d}" stroke="${LEAD}" stroke-width="${width}"/>
    <path d="${d}" stroke="#a59bb5" stroke-width=".9" opacity=".6"/></g>`;

  // One of the eight petals around the roundel, from the hub to the rim.
  const petal = (n, fill) => {
    const point = k => {
      const angle = (k * 45 + 22.5) * Math.PI / 180;
      return `${(50 + 44 * Math.cos(angle)).toFixed(1)} ${(50 + 44 * Math.sin(angle)).toFixed(1)}`;
    };
    return `<path d="M50 50 ${point(n)}A44 44 0 0 1 ${point(n + 1)}z" fill="${fill}"/>`;
  };
  const petals = ['var(--glass-2a, #ffc23f)', 'var(--glass-2b, #ffa51f)', 'var(--glass-2a, #ffb930)', 'var(--glass-2c, #f79312)'];
  const spokes = Array.from({ length: 8 }, (_, n) => {
    const angle = (n * 45 + 22.5) * Math.PI / 180;
    const at = r => `${(50 + r * Math.cos(angle)).toFixed(1)} ${(50 + r * Math.sin(angle)).toFixed(1)}`;
    return `M${at(15)}L${at(44)}`;
  }).join('');

  SquarezStyles.glass = {
    name: 'Glass',
    1: `<defs>
        <radialGradient id="glass-lamp-1">
          <stop offset="0" stop-color="#e4f6ff" stop-opacity=".75"/>
          <stop offset=".45" stop-color="#8fd0ff" stop-opacity=".25"/>
          <stop offset=".75" stop-color="#0a2a80" stop-opacity="0"/>
          <stop offset="1" stop-color="#0a2a80" stop-opacity=".25"/>
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="var(--p1)"/>
      <path d="M0 0h50L0 50z" fill="var(--glass-1c, #2360dc)"/>
      <path d="M100 100H50l50-50z" fill="#1f58d0"/>
      <path d="M50 0 0 50h50z" fill="var(--glass-1a, #67acff)"/>
      <path d="M50 0l50 50H50z" fill="var(--glass-1b, #4a92ff)"/>
      <path d="M0 50l50 50V50z" fill="#559cff"/>
      <path d="M100 50 50 100V50z" fill="var(--glass-1c, #2f75ee)"/>
      <path d="M50 25 25 50h50z" fill="#b8e0ff"/>
      <path d="M50 75 25 50h50z" fill="#8cc6ff"/>
      <path d="M50 25v50L25 50z" fill="#fff" opacity=".28"/>
      <path d="M8 34 34 8M66 92l26-26M58 14 86 42" stroke="#fff" stroke-width="2.5" opacity=".18"/>
      <rect width="100" height="100" fill="url(#glass-lamp-1)"/>
      ${lead('M50 0 100 50 50 100 0 50zM50 25 75 50 50 75 25 50zM50 0v25M50 75v25M0 50h25M75 50h25')}`,
    2: `<defs>
        <radialGradient id="glass-lamp-2">
          <stop offset="0" stop-color="#fffbe0" stop-opacity=".9"/>
          <stop offset=".45" stop-color="#ffe98a" stop-opacity=".35"/>
          <stop offset=".8" stop-color="#ff9a10" stop-opacity="0"/>
          <stop offset="1" stop-color="#a84400" stop-opacity=".2"/>
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="#ea7f12"/>
      <path d="M0 0h50v50H0zM50 50h50v50H50z" fill="var(--glass-2c, #f28f1c)"/>
      <circle cx="50" cy="50" r="44" fill="var(--p2)"/>
      ${Array.from({ length: 8 }, (_, n) => petal(n, petals[n * 3 % 4])).join('')}
      <path d="M18 40a34 34 0 0 1 22-22M82 60a34 34 0 0 1-22 22" fill="none" stroke="#fff" stroke-width="2.5" opacity=".35"/>
      <rect width="100" height="100" fill="url(#glass-lamp-2)"/>
      ${lead(spokes, 4)}
      <circle cx="50" cy="50" r="15" fill="#fff3bd"/>
      ${lead('M6 50a44 44 0 1 0 88 0a44 44 0 1 0-88 0M35 50a15 15 0 1 0 30 0a15 15 0 1 0-30 0M50 0v6M50 94v6M0 50h6M94 50h6')}`,
  };
}
