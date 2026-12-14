import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { inflateSync, crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';
import { ink, signalInk, stamps } from '../art/watch-kit/stamps.mjs';
import { plate } from '../scripts/print-watch-stamps.mjs';

const icons = JSON.parse(readFileSync(new URL('../src/ember/icons.json', import.meta.url), 'utf8'));
const original = [
  'bag', 'person', 'wrench', 'services', 'schedule', 'expedition', 'map', 'building', 'book', 'settings',
  'knife', 'water', 'food', 'bandage', 'medkit', 'battery', 'coat', 'scrap', 'compass', 'shield'
];

const tactical = [
  'power', 'scrap', 'rations', 'ember_core', 'beacon', 'turret', 'relay', 'cover',
  'vanguard', 'engineer', 'logistics', 'sonic_wave', 'mcp_ai', 'power_off',
  'hero_ironhearth', 'hero_freeband', 'hero_verdant', 'hero_lamplight'
];
const roster = [...new Set([...original, ...tactical])];

test('watch kit: the original twenty plates and their colour indices are unchanged', () => {
  const source = [...original].sort().map(name => [name, stamps[name]]);
  const digest = createHash('sha256').update(JSON.stringify([ink, source])).digest('hex');
  assert.equal(digest, '79b4e6a3ee1df1a17d6984dd1c166833225ae2ce4ab59ca064d31ba59c524a81');
});

test('watch kit: all eighteen tactical IDs share one registry with the original scrap plate', () => {
  assert.deepEqual(tactical.filter(name => original.includes(name)), ['scrap']);
  assert.equal(roster.length, 37);
  assert.deepEqual(Object.keys(icons).sort(), [...roster].sort());
  assert.deepEqual(Object.keys(stamps).sort(), [...roster].sort());
  assert.equal(new Set(Object.values(icons)).size, roster.length);
  assert.equal(existsSync(new URL('../public/ember-campus/icons', import.meta.url)), false);
});

test('watch kit: semantic inks match the HUD tokens and tactical silhouettes read without colour', () => {
  const theme = readFileSync(new URL('../src/ember/theme.css', import.meta.url), 'utf8');
  for (const [symbol, token] of Object.entries({E:'ember', C:'cyber', F:'bio', K:'danger'})) {
    assert.equal(signalInk[symbol], theme.match(new RegExp('--' + token + ':\\s*#([0-9a-f]{6})', 'i'))[1].toLowerCase());
    assert.equal(Object.hasOwn(ink, symbol), false);
  }
  const masks = tactical.map(name => plate(name).flat().map(c => c === '.' ? '.' : '#').join(''));
  assert.equal(new Set(masks).size, tactical.length);
});

test('watch kit: 64px masks match every painted pixel at 4x with a single solid ink edge', () => {
  for (const name of roster) {
    const palette = original.includes(name) ? ink : {...ink, ...signalInk};
    const symbols = ['.', ...Object.keys(palette)];
    assert.match(icons[name], /^data:image\/png;base64,/);
    const image = Buffer.from(icons[name].split(',')[1], 'base64');
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const blocks = {};
    for (let i = 8; i < image.length;) {
      const length = image.readUInt32BE(i);
      assert.equal(image.readUInt32BE(i + 8 + length), crc32(image.subarray(i + 4, i + 8 + length)), name);
      blocks[image.toString('ascii', i + 4, i + 8)] = image.subarray(i + 8, i + 8 + length);
      i += 12 + length;
    }
    assert.deepEqual(Object.keys(blocks), ['IHDR','PLTE','tRNS','IDAT','IEND']);
    assert.equal(blocks.IHDR.readUInt32BE(0), 64);
    assert.equal(blocks.IHDR.readUInt32BE(4), 64);
    assert.deepEqual([...blocks.IHDR.subarray(8)], [8, 3, 0, 0, 0]);
    assert.equal(blocks.PLTE.toString('hex'), '000000' + Object.values(palette).join(''));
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
