import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { ink, stamps } from '../art/watch-kit/stamps.mjs';
import { plate } from '../scripts/print-watch-stamps.mjs';

const icons = JSON.parse(readFileSync(new URL('../src/ember/icons.json', import.meta.url), 'utf8'));
const roster = [
  'bag', 'person', 'wrench', 'services', 'schedule', 'expedition', 'map', 'building', 'book', 'settings',
  'knife', 'water', 'food', 'bandage', 'medkit', 'battery', 'coat', 'scrap', 'compass', 'shield'
];

test('watch kit: all twenty distinct impressions live in the original runtime table', () => {
  assert.deepEqual(Object.keys(icons).sort(), [...roster].sort());
  assert.deepEqual(Object.keys(stamps).sort(), [...roster].sort());
  assert.equal(new Set(Object.values(icons)).size, roster.length);
  assert.equal(existsSync(new URL('../public/ember-campus/icons', import.meta.url)), false);
});

test('watch kit: 64px masks match every painted pixel at 4x with a single solid ink edge', () => {
  const symbols = ['.', ...Object.keys(ink)];
  for (const name of roster) {
    assert.match(icons[name], /^data:image\/png;base64,/);
    const image = Buffer.from(icons[name].split(',')[1], 'base64');
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const blocks = {};
    for (let i = 8; i < image.length;) {
      const length = image.readUInt32BE(i);
      blocks[image.toString('ascii', i + 4, i + 8)] = image.subarray(i + 8, i + 8 + length);
      i += 12 + length;
    }
    assert.equal(blocks.IHDR.readUInt32BE(0), 64);
    assert.equal(blocks.IHDR.readUInt32BE(4), 64);
    assert.deepEqual([...blocks.IHDR.subarray(8)], [8, 3, 0, 0, 0]);
    assert.equal(blocks.PLTE.toString('hex'), '000000' + Object.values(ink).join(''));
    assert.deepEqual([...blocks.tRNS], [0]);
    // Compare decoded colour indices; compression can vary across Node releases.
    const rows = plate(name);
    const decoded = inflateSync(blocks.IDAT);
    assert.equal(decoded.length, 65 * 64);
    for (let y = 0; y < 64; y++) {
      assert.equal(decoded[65 * y], 0);
      for (let x = 0; x < 64; x++) {
        const source = rows[y >> 2][x >> 2];
        assert.equal(symbols[decoded[65 * y + x + 1]], source, name);
        if (x < 4 || x >= 60 || y < 4 || y >= 60) assert.ok(source === '#' || source === '.', name);
      }
    }
  }
});
