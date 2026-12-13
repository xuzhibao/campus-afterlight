"""Make a standalone loopback play ZIP from a completed Ember Campus Vite build."""
import argparse
import hashlib
from pathlib import Path
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

TOOLS = Path(__file__).resolve().parent / "local-play"


def entry(archive, name, raw):
    # Fixed timestamps, compression and modes make the ZIP reproducible across machines.
    info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
    info.create_system = 3
    info.external_attr = 0o100644 << 16
    archive.writestr(info, raw, compress_type=ZIP_DEFLATED, compresslevel=4)


def package(build, out, revision):
    names = sorted((p for p in build.rglob("*") if p.is_file()),
                   key=lambda p: p.relative_to(build).as_posix().encode())
    if not (build / "index.html").is_file() or not (build / "ember-campus/tiled-r277/r277-world.json").is_file():
        raise SystemExit("需要包含 R277 校园的完整游戏构建。")
    if out.is_relative_to(build):
        raise SystemExit("请将游玩包放在游戏构建目录以外。")

    out.parent.mkdir(parents=True, exist_ok=True)
    manifest = []
    with ZipFile(out, "x") as archive:
        for file in names:
            name = file.relative_to(build).as_posix()
            raw = file.read_bytes()
            manifest.append(f"{hashlib.sha256(raw).hexdigest()}  ./{name}\n")
            entry(archive, "game/" + name, raw)
        for name in ("Play-Campus.cmd", "play.cjs", "play.py"):
            data = (TOOLS / name).read_bytes().replace(b"__REVISION__", revision.encode("ascii"))
            if name == "Play-Campus.cmd":
                data = data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
            entry(archive, name, data)
        entry(archive, "game-files.sha256", "".join(manifest).encode())
        text = f"""《余烬校园》第一章 · 孤岛残响   /   {revision}

Windows：整包解压，在新目录中双击 Play-Campus.cmd。电脑需有 Node.js 18+ 或 Python 3.9+，两者任选其一。游戏地址：http://127.0.0.1:17846/ 。关掉启动窗口即可停服。
macOS / Linux：在本目录运行 python3 play.py 或 node play.cjs，然后打开同一地址。

更新续档：先在旧版保存并关闭游戏的所有浏览器标签，再关闭旧版启动窗口，从新目录启动游戏。用原来的浏览器和个人资料打开上述地址，点「继续求生档案」。原存档留在该浏览器。

第一班值守
从西侧指挥所出发，沿巡检条去田径场西看台取补给，再返回旧中继。到达后按 E，照铁盒上的刻度回拨。校音时可点音键或用数字键 1、2、3。收到回执后可以继续巡察。
WASD 或左键点地行走；M 看战术图，B 查校舍巡察簿。按「斜角巡察」查看座排和雨棚，转向键每次转 90°；「跟随」回到身边。

独立值守 · 北楼归灯
在西侧标题画面按 N，选择「开始北楼值守」或「继续北楼值守」。西侧和北楼分开存档。
按 M 打开战术图。选「本班路段」看供电和队伍位置，选「全校」看六处地标。点地图只定位镜头。
到广场铜盖上按 E 接管枢纽，再按 M 打开工单。确认「派工程班接线 · 3 份」后才扣除工料。

game/ 内有 {len(names)} 个游戏文件；逐文件 SHA-256 见 game-files.sha256。
"""
        entry(archive, "游戏说明.txt", text.encode())
    print(f"{out.name}  •  {revision}  •  {len(names)} 个游戏文件")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", default="dist", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    rev = subprocess.check_output(["git", "rev-parse", "--short=7", "HEAD"], cwd=TOOLS, text=True).strip()
    package(args.build.resolve(), args.out.resolve(), rev)
