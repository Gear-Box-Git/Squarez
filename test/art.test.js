const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '../styles');
const page = vm.createContext({ SquarezStyles: {} });
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), page, { filename: f });
}

for (const [id, art] of Object.entries(page.SquarezStyles)) {
  test(`${id}: each player has their own colour and their own drawing`, () => {
    assert.ok(art.name);
    assert.ok(art[1].includes('--p1') && !art[1].includes('--p2'));
    assert.ok(art[2].includes('--p2') && !art[2].includes('--p1'));
    assert.notEqual(art[1].replaceAll('--p1', ''), art[2].replaceAll('--p2', ''));
  });
}
