const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('each player has their own colour and their own drawing', () => {
  let html;
  const document = { body: { insertAdjacentHTML: (_, h) => { html = h; } } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tiles.js'), 'utf8'), { document });
  const [one, two] = [1, 2].map(p => html.match(new RegExp(`<symbol id="tile-${p}".*?</symbol>`, 's'))[0]);
  assert.ok(one.includes('--p1') && !one.includes('--p2'));
  assert.ok(two.includes('--p2') && !two.includes('--p1'));
  assert.notEqual(one.replace(/tile-1|--p1/g, ''), two.replace(/tile-2|--p2/g, ''));
});
