#!/usr/bin/env python3
"""Check roof registration against the eight original Tiled object tiles, including alpha."""
import argparse
import hashlib
import json
from pathlib import Path
from xml.etree import ElementTree as ET

from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / "public/ember-campus/tiled-r277"
# Object tile origin in Tiled is bottom left. Bounds are outer exclusive,
# in authored 2816×3840 pixels, not horizontal world/roof coordinates.
LANDMARKS = (
    (511,1234,(1231,3320,1558,3415),"4af8b2a2bf4c5b36555a51255e678b6f721f80af1d4ab0dad8e0216ec40b03a4"),
    (177,898,(1256,3328,1308,3356),"e2bcaa0fd05e3b0d43c98306d0d81da0376b88a99e9cf981e2a2fd78cfb868ad"),
    (317,1040,(1387,3376,1396,3381),"2d9333a6017036b02ffa544d7436a144ee0ea1298eccffba81bcccad9e466e6e"),
    (318,1041,(1387,3368,1409,3379),"a7b6ff9f0150a4b1629fe59b2ecd99325768f52c4cfc7683dcbc451c4e162282"),
    (512,1235,(1231,3564,1558,3660),"374f3eff3de8c79d0d8410f0ad57996a2d63d3fdf9087cd35d52c8387201444b"),
    (178,899,(1256,3572,1308,3600),"b99c95662cff9d2faf07406c70177d209f3e7e70d64936eae2b93aa3318dd6ff"),
    (275,998,(1388,3614,1451,3638),"f37e12363cf431c1430c8a89580ad762ab976c8eb0b6d0a0b2a1528665e2d0a6"),
    (276,999,(1394,3598,1451,3628),"d35ce1b2f383b3f1216a395f8f2c39aae8cd218e2934824e4015314a19fd0076"),
)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def check(tmx):
    manifest = json.loads((ASSETS / "r277-world.json").read_text())
    with Image.open(ASSETS / manifest["art"]["northReference"]) as im:
        assert digest(im.convert("RGB").tobytes()) == manifest["northReferenceRgbSha256"]
    assert digest(tmx.read_bytes()) == manifest["sourceTmxSha256"]
    root = ET.parse(tmx).getroot()
    sets = sorted((int(s.get("firstgid")), tmx.parent / s.get("source")) for s in root.findall("tileset"))
    for layer, obj, expected_bounds, expected_digest in LANDMARKS:
        o = root.find(f".//objectgroup[@id='{layer}']/object[@id='{obj}']")
        gid = int(o.get("gid"))
        first, name = next(s for s in reversed(sets) if s[0] <= gid)
        ts = ET.parse(name).getroot()
        w, h, cols = (int(ts.get(k)) for k in ("tilewidth","tileheight","columns"))
        margin, spacing = int(ts.get("margin",0)), int(ts.get("spacing",0))
        tx = margin + (gid-first) % cols * (w+spacing)
        ty = margin + (gid-first) // cols * (h+spacing)
        assert (int(o.get("width")),int(o.get("height"))) == (w,h)
        with Image.open(name.parent / ts.find("image").get("source")) as im:
            tile = im.convert("RGBA").crop((tx,ty,tx+w,ty+h))
        assert digest(tile.tobytes()) == expected_digest, (layer,obj,"tile colour or alpha")
        a,b,c,d = tile.getchannel("A").getbbox()
        x,y = int(o.get("x")), int(o.get("y"))-h
        assert (x+a,y+b,x+c,y+d) == expected_bounds, (layer,obj,"registered bounds")
        print(f"{layer}/{obj}: {expected_bounds}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tmx", type=Path, help="Original unpacked R277 Campus.tmx")
    check(parser.parse_args().tmx)
