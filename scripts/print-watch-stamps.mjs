// Run once when changing a plate. No browser, font, raster input or network.
import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { ink, signalInk, stamps } from '../art/watch-kit/stamps.mjs';

const colours = ['.', ...Object.keys(ink), ...Object.keys(signalInk)];
const palette = Buffer.from('000000' + Object.values(ink).join(''), 'hex');

// Keep existing palette indices and PNG bytes intact for the supply desk.
const signalPalette = Buffer.concat([palette, Buffer.from(Object.values(signalInk).join(''), 'hex')]);

export function plate(name) {
  const rows = stamps[name].trim().split('\n');
  if (rows.length > 14 || rows.some(row => row.length > 14)) throw Error(name + ': stamp outside plate');
  const paint = (x, y) => rows[y - 1]?.[x - 1] ?? '.';
  return Array.from({length: 16}, (_, y) => Array.from({length: 16}, (_, x) => {
    const mark = paint(x, y);
    if (!colours.includes(mark)) throw Error(name + ': missing ink ' + mark);
    if (mark !== '.') return mark;
    const edges = [paint(x - 1, y), paint(x + 1, y), paint(x, y - 1), paint(x, y + 1)];
    return edges.some(c => c !== '.') ? '#' : '.';
  }));
}

function u32(n) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(n);
  return bytes;
}

function chunk(tag, data = Buffer.alloc(0)) {
  const content = Buffer.concat([Buffer.from(tag), data]);
  return Buffer.concat([u32(data.length), content, u32(crc32(content))]);
}

// Lossless indexed PNG. Row 0 is transparent, no fractional coverage.
export function print(pixels, scale) {
  const signal = pixels.some(row => row.some(mark => Object.hasOwn(signalInk, mark)));
  const w = pixels[0].length * scale, h = pixels.length * scale;
  const head = Buffer.concat([u32(w), u32(h), Buffer.from([8, 3, 0, 0, 0])]);
  const scan = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = pixels[Math.floor(y / scale)];
    for (let x = 0; x < w; x++) {
      scan[y * (w + 1) + 1 + x] = colours.indexOf(row[Math.floor(x / scale)]);
    }
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head),
    chunk('PLTE', signal ? signalPalette : palette), chunk('tRNS', Buffer.from([0])),
    chunk('IDAT', deflateSync(scan, {level: 9})), chunk('IEND')
  ]);
}

export function impressions() {
  return Object.fromEntries(Object.keys(stamps).map(key =>
    [key, 'data:image/png;base64,' + print(plate(key), 4).toString('base64')]
  ));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = new URL('../src/ember/icons.json', import.meta.url);
  const output = JSON.stringify(impressions(), null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== output) throw Error('Refresh src/ember/icons.json with this script');
  } else {
    writeFileSync(file, output);
  }
}
