// Every style's two player colours must stay far apart for the three kinds of
// dichromatic colour blindness, and differ in lightness for greyscale vision.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '../styles');
const css = fs.readdirSync(dir).filter(f => f.endsWith('.css')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const styles = [...css.matchAll(/\[data-style=(\w+)\]\s*\{[^}]*?--p1:\s*(#\w{6});\s*--p2:\s*(#\w{6})/g)];

// Machado, Oliveira and Fernandes (2009), severity 1.0, applied to linear RGB.
const SIM = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const linear = hex => [1, 3, 5].map(i => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
function lab(rgb, m) {
  const [r, g, b] = m.map(row => Math.min(1, Math.max(0, row.reduce((s, k, i) => s + k * rgb[i], 0))));
  const f = t => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389 / 27 + 16) / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

test('all six styles are checked', () => assert.equal(styles.length, 6));

for (const [, name, p1, p2] of styles) {
  test(`${name}: ${p1} and ${p2} are easy to tell apart`, () => {
    for (const [kind, m] of Object.entries(SIM)) {
      const a = lab(linear(p1), m);
      const b = lab(linear(p2), m);
      const distance = Math.hypot(...a.map((v, i) => v - b[i]));
      assert.ok(distance >= 45, `${kind}: distance ${distance.toFixed(1)}`);
    }
    const [l1, l2] = [p1, p2].map(c => lab(linear(c), SIM.normal)[0]);
    assert.ok(Math.abs(l1 - l2) >= 20, `lightness ${l1.toFixed(1)} and ${l2.toFixed(1)}`);
  });
}
