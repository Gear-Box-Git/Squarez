{
  const bg = p => `<rect width="100" height="100" fill="var(--p${p})"/>`;

  SquarezStyles.glass = {
  name: 'Glass',
  1: `${bg(1)}<path d="M50 0 100 50 50 100 0 50z" fill="#5b9dff"/><path d="M50 0v100L0 50z" fill="#7fb8ff"/><path d="M50 22 78 50 50 78 22 50z" fill="#cfe6ff"/>
    <path d="M50 0 100 50 50 100 0 50zM50 22 78 50 50 78 22 50zM50 0v22M50 78v22M0 50h22M78 50h22" fill="none" stroke="#17131c" stroke-width="4.5"/>`,
  2: `${bg(2)}<path d="M50 50 0 0h100zM50 50l50 50H0z" fill="#ffd166"/><circle cx="50" cy="50" r="31" fill="#e8780c"/><path d="M50 19a31 31 0 0 1 0 62z" fill="#ff9a2e"/><circle cx="50" cy="50" r="13" fill="#fff0b8"/>
    <g fill="none" stroke="#17131c" stroke-width="4.5"><circle cx="50" cy="50" r="31"/><circle cx="50" cy="50" r="13"/><path d="M0 0l28 28M100 0 72 28M0 100l28-28M100 100 72 72M50 19v18M50 63v18M19 50h18M63 50h18"/></g>`,
  };
}
