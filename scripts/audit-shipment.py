"""Verify a packaged First Watch build and print an evidence ledger (UTF-8 CSV)."""
import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZipFile


root = Path(__file__).resolve().parents[1]
prefix = 'ember-campus/tiled-r277/'


def require(test, label):
    if not test:
        raise ValueError(label)


def classify(name):
    if name == 'THIRD_PARTY_NOTICES.md' or name in {'ember-campus/LICENSE-THREE.txt', 'licenses/three.txt'}:
        return '署名文件', '见随包声明及源仓库的发行核对单'
    if name.startswith(prefix + 'art/sprites/'):
        return '树冠与场景物件', 'R277 · sprites.json 分页哈希'
    if name.startswith(prefix + 'art/look/'):
        return '近景材质', 'R277 · 对应派生脚本与注册表'
    if name.startswith(prefix):
        return '原生校园', 'R277 · r277-world、buildings、sprites 三表'
    if name.endswith(('.glb', '.glb.gz')) or name.startswith('assets/campus-'):
        return '旧视图与参考资源', 'docs/assets-audit.md · 核对原始模型及参考图用途'
    if name.startswith('ember-campus/terrain-r277/'):
        return '旧视图地表', 'R277 · ground-patch.json'
    if name.startswith('assets/three-') and name.endswith('.js'):
        return '渲染库', 'Three.js · 随包 licenses/three.txt'
    if name.endswith(('.js', '.css', '.html', '.json', '.svg')):
        return '界面与程序', 'Git 版本与 package-lock.json · 场景模块见发行核对单'
    return '附加资源', '需查来源'


def audit(z):
    names = z.namelist()
    require(z.testzip() is None and len(set(names)) == len(names), 'ZIP CRC / 重名条目')
    inventory = {}
    for row in z.read('game-files.sha256').decode().splitlines():
        m = re.fullmatch(r'([0-9a-f]{64})  \./(.+)', row)
        require(m and m[2] not in inventory, '包清单条目')
        inventory[m[2]] = m[1]
    expected = {'Play-Campus.cmd', 'play.cjs', 'play.py', 'game-files.sha256', '游戏说明.txt'}
    require(set(names) == expected | {'game/' + k for k in inventory}, '包清单与实物不符')
    icons = json.loads((root / 'src/ember/icons.json').read_bytes())
    entries = re.findall(rb'<script[^>]*\bsrc="/(assets/[^"]+\.js)"', z.read('game/index.html'))
    require(len(entries) == 1, '主程序入口')
    main = entries[0].decode()
    require(main in inventory and not any(n.startswith('ember-campus/icons/') for n in inventory), '图标归档范围')
    evidence = []
    for n, digest in sorted(inventory.items()):
        data = z.read('game/' + n)
        require(sha256(data).hexdigest() == digest, n)
        category, source = classify(n)
        if n == main:
            require(len(set(icons.values())) == len(icons) == data.count(b'data:image/png;base64,')
                    and all(data.count(uri.encode()) == 1 for uri in icons.values()), '主程序内嵌图标')
            source += f' · {len(icons)} 枚图标见 art/watch-kit/stamps.mjs 与 src/ember/icons.json'
        evidence.append([category, n, len(data), z.getinfo('game/' + n).compress_size, digest, source])
    # Keep these checks independent from the package digest itself.
    for key in ('licenses/three.txt', 'ember-campus/LICENSE-THREE.txt'):
        require(z.read('game/' + key) == (root / 'node_modules/three/LICENSE').read_bytes(), key)
    world, buildings, sprites, bindings = [
        json.loads(z.read('game/' + prefix + n + '.json'))
        for n in ('r277-world', 'buildings', 'sprites', 'game-bindings')
    ]
    require(world['sourceZipSha256'] == buildings['sourceZipSha256'] == sprites['sourceArchiveSha256'],
            '地图归属')
    require(world['northReferenceRgbSha256'] == '22012a5424e253027696272bf352080d0344f068cbac405d33f6f9dd6db6d331', '正北基准')
    require(world['navigation']['cells'] and [world['navigation']['cells'].count(i) for i in range(3)]
            == [5797, 687, 4076] and len(world['navigation']['cells']) == 10560, '通行分区')
    require([v['id'] for v in world['tacticalPoints']] == list(range(351, 357)), '战术点')
    require(set(q['id'] for q in bindings['entries']) >= {'dining-01', 'dorm-08'}, '室内入口')
    for image, digest in world['renderContract']['runtimeArt'].items():
        require(inventory[prefix + 'art/' + image] == digest, image)
    for page in sprites['pages']:
        require(page['sha256'] == inventory[prefix + page['file']], page['file'])
    require(inventory[prefix + 'art/building-materials.png'] == buildings['materialAtlas']['sha256'],
            '建筑材质图集')
    return evidence


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip_file', type=Path)
    parser.add_argument('csv_file', type=Path)
    args = parser.parse_args()
    with ZipFile(args.zip_file) as z:
        rows = audit(z)
    with args.csv_file.open('x', encoding='utf-8-sig', newline='') as output:
        writer = csv.writer(output)
        writer.writerow(['分类', '包内路径', '原始字节', '压缩字节', 'SHA-256', '出处与核查路径'])
        writer.writerows(rows)
    print(f'{len(rows)} game files · {sum(row[2] for row in rows)} B · 10560 cells / 6 landmarks')
