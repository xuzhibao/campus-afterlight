"""Audit First Watch's native, legacy and embedded assets in a complete game build."""
from argparse import ArgumentParser
from base64 import b64decode
from gzip import decompress
from hashlib import sha256
from pathlib import Path
from struct import unpack
from zipfile import ZipFile
import json
import re

ROOT = Path(__file__).resolve().parents[1]
# Explicit source references only. Do not strip GLB fallbacks for the other entries.
EDITOR = "ember-campus/ember-south-editable.glb"
REBUILT = "ember-campus/ember-campus-rebuilt.glb"
REFERENCE = {EDITOR, "assets/campus-collision-mask.png", "assets/campus-detail-preview.webp",
             "assets/campus-satellite.webp"}
MODELS = {REBUILT, "assets/campus-meta.json", "assets/campus-model-topdown.webp",
          "assets/campus.glb", "assets/campus.glb.gz", "assets/campus-detail.glb",
          "assets/campus-detail.glb.gz", "assets/three-buildings.glb"}
ICONS = "ember-campus/icons/"
DATA = "data:image/png;base64,"


def check(ok, key):
    if not ok:
        raise ValueError(key)


def digest(data):
    return sha256(data).hexdigest()


def png(data):
    check(data[:8] == b'\x89PNG\r\n\x1a\n' and data[12:16] == b'IHDR', 'PNG header')
    return {"sha256": digest(data), "size": list(unpack('>II', data[16:24])), "bytes": len(data)}


def audit(build, trace=None):
    paths = {}
    for p in build.rglob('*'):
        check(not p.is_symlink(), str(p))
        if p.is_file():
            paths[p.relative_to(build).as_posix()] = p
    check((MODELS | REFERENCE | {'index.html', 'dungeon.html'}).issubset(paths), 'full Vite build required')
    for model in ('assets/campus.glb', 'assets/campus-detail.glb'):
        check(decompress(paths[model + '.gz'].read_bytes()) == paths[model].read_bytes(), model + ' gzip')
    src = ROOT / 'src/ember'
    manifest = json.loads((src / 'source-manifest.json').read_bytes())
    archive = ROOT / 'ember-campus-source.zip'
    check(digest(archive.read_bytes()) == manifest['sha256'], 'source archive identity')
    chunks = {name: p.read_bytes() for name, p in paths.items() if p.suffix in {'.html', '.js', '.css', '.json'}}

    def entry(html):
        entries = re.findall(rb'<script[^>]*\bsrc="/(assets/[^"]+\.js)"', chunks[html])
        check(len(entries) == 1, html)
        return entries[0].decode()

    main, dungeon = entry('index.html'), entry('dungeon.html')
    loose = {n for n in paths if n.startswith(ICONS) and n.endswith('.png')}
    by_id = json.loads((src / 'icons.json').read_bytes())
    check(chunks[main].count(DATA.encode()) == len(by_id), 'unregistered inline PNG')
    icons = {}
    with ZipFile(archive) as z:
        for model in [REBUILT, EDITOR]:
            check(digest(paths[model].read_bytes()) == digest(z.read(model)), model)
        for key, uri in sorted(by_id.items()):
            check(uri.startswith(DATA) and chunks[main].count(uri.encode()) == 1, 'embedded ' + key)
            raw = b64decode(uri[len(DATA):], validate=True)
            name = ICONS + key + '.png'
            if name in loose:
                check(paths[name].read_bytes() == raw, 'loose ' + key)
            orig = 'ember-campus/source/icons/' + key + '.png'
            src_png = png(z.read(orig)) if orig in z.namelist() else None
            icons[key] = {**png(raw), 'copy': name if name in loose else None, 'archive': src_png}
    check(loose == {v['copy'] for v in icons.values() if v['copy']}, 'unregistered public icon')
    extras = REFERENCE | loose
    # Check the duplicate/reference classification. A manifest field
    # points to the source file, not a fetch path; leave its content untouched.
    for path, data in chunks.items():
        if path == main:
            data = data.replace(b'"public/ember-campus/ember-south-editable.glb"', b'""', 1)
        check(b'ember-campus/icons/' not in data, path + ': runtime icon directory')
        for name in extras:
            basename = Path(name).name.encode()
            if basename in data:
                check(not re.search(rb'(?<![a-zA-Z0-9._-])' + re.escape(basename), data),
                      path + ': reference ' + name)
    sections = {}
    if trace:
        sections = trace['pages']
        required = {
            '/': {'ember-campus/tiled-r277/r277-world.json'},
            '/?campus=legacy': {REBUILT, 'assets/campus-meta.json'},
            '/dungeon.html': {'assets/campus.glb.gz', 'assets/campus-detail.glb.gz', 'assets/three-buildings.glb'}
        }
        check({'/', '/?campus=legacy'} <= set(sections) <= set(required), 'launchers')
        check(not set(sections['/']['requests']) & MODELS, 'old model in R277')
        for route, block in sections.items():
            js = dungeon if route == '/dungeon.html' else main
            check(block['entry'] == js and block['sha256'] == digest(chunks[js]), 'entry ' + route)
            check((required[route] | {js}).issubset(block['requests']), 'missing requests: ' + route)
            check(not (set(block['requests']) & extras), 'active resource: ' + route)
            check(set(block['requests']).issubset(paths), 'different build: ' + route)
            for label, names in block['screens'].items():
                check(set(names).issubset(icons), 'unexpected PNG: ' + label)
    files = {n: {'bytes': paths[n].stat().st_size, 'sha256': digest(paths[n].read_bytes()),
                 'referenceOnly': n in extras,
                 'observedOn': [route for route, s in sections.items() if n in s['requests']]}
             for n in sorted(MODELS | REFERENCE)}
    return {
        'source': manifest['sha256'], 'main': main, 'mainSha256': digest(chunks[main]), 'dungeon': dungeon,
        'icons': icons, 'files': files, 'browserEvidence': trace, 'duplicateAndReferenceFiles': sorted(extras),
        'duplicateAndReferenceBytes': sum(paths[n].stat().st_size for n in extras)
    }


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('build', type=Path, help='unmodified Vite output or extracted game/ directory')
    parser.add_argument('out', type=Path, help='new JSON report outside the build')
    parser.add_argument('--trace', type=Path, help='matching smoke-watch-assets.mjs evidence')
    args = parser.parse_args()
    build = args.build.resolve(strict=True)
    report = args.out.resolve()
    check(not report.is_relative_to(build), 'report outside build')
    trace = json.loads(args.trace.read_bytes()) if args.trace else None
    summary = audit(build, trace)
    with report.open('x', encoding='utf-8') as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print(f"{len(summary['icons'])} inline · {len(summary['duplicateAndReferenceFiles'])} duplicate/reference files"
          f" · {summary['duplicateAndReferenceBytes']} B")


if __name__ == '__main__':
    main()
