"""Rasterize the Shiheng SVG mark into Expo PNG icons."""
from __future__ import annotations

import re
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "assets" / "brand"
IMAGES = ROOT / "assets" / "images"

SVG = {"svg": "http://www.w3.org/2000/svg"}
MASTER = ElementTree.parse(BRAND / "shiheng-launcher.svg")
FIELD = MASTER.find("svg:rect", SVG).attrib["fill"]
MARK = MASTER.find("svg:g", SVG)
DESKTOP_SCALE = float(re.search(r"scale\(([^)]+)\)", MARK.attrib["transform"])[1])


def path_points(d: str, steps: int = 72) -> list[tuple[float, float]]:
    tokens = re.findall(r"[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?", d)
    i = 0
    cmd = None
    x = y = 0.0
    start = (0.0, 0.0)
    pts: list[tuple[float, float]] = []

    def take(n: int) -> list[float]:
        nonlocal i
        vals = [float(tokens[i + k]) for k in range(n)]
        i += n
        return vals

    while i < len(tokens):
        token = tokens[i]
        if token.isalpha():
            cmd = token.upper()
            i += 1
            if cmd == "Z":
                pts.append(start)
            continue
        if cmd == "M":
            x, y = take(2)
            start = (x, y)
            pts.append((x, y))
            cmd = "L"
        elif cmd == "L":
            x, y = take(2)
            pts.append((x, y))
        elif cmd == "H":
            x, = take(1)
            pts.append((x, y))
        elif cmd == "V":
            y, = take(1)
            pts.append((x, y))
        elif cmd == "C":
            x1, y1, x2, y2, x3, y3 = take(6)
            for step in range(1, steps + 1):
                t = step / steps
                u = 1 - t
                pts.append((
                    u**3 * x + 3 * u**2 * t * x1 + 3 * u * t**2 * x2 + t**3 * x3,
                    u**3 * y + 3 * u**2 * t * y1 + 3 * u * t**2 * y2 + t**3 * y3,
                ))
            x, y = x3, y3
        elif cmd == "Q":
            x1, y1, x2, y2 = take(4)
            for step in range(1, steps + 1):
                t = step / steps
                u = 1 - t
                pts.append((
                    u**2 * x + 2 * u * t * x1 + t**2 * x2,
                    u**2 * y + 2 * u * t * y1 + t**2 * y2,
                ))
            x, y = x2, y2
        else:
            raise ValueError(f"unsupported SVG command {cmd}")
    return pts


def draw_mark(size: int, scale: float, background: str | None, monochrome: bool = False) -> Image.Image:
    canvas = size * 2
    image = Image.new("RGBA", (canvas, canvas), background or (0, 0, 0, 0))
    draw = ImageDraw.Draw(image, "RGBA")
    _, _, view_width, view_height = map(float, MASTER.getroot().attrib["viewBox"].split())
    density = canvas * scale / view_width
    origin = (canvas * (1 - scale) / 2, canvas / 2 - view_height * density / 2)
    for shape in MARK:
        fill = "#FFFFFF" if monochrome else shape.attrib.get("fill", MARK.attrib["fill"])
        if shape.tag.endswith("}path"):
            points = [(origin[0] + x * density, origin[1] + y * density) for x, y in path_points(shape.attrib["d"])]
            draw.polygon(points, fill=fill)
        elif shape.tag.endswith("}circle"):
            x, y, r = (float(shape.attrib[key]) for key in ("cx", "cy", "r"))
            draw.ellipse(
                (origin[0] + (x - r) * density, origin[1] + (y - r) * density,
                 origin[0] + (x + r) * density, origin[1] + (y + r) * density),
                fill=fill,
            )
    return image.resize((size, size), Image.Resampling.LANCZOS)


def save(image: Image.Image, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    image.save(dest, "PNG")
    print(dest.relative_to(ROOT).as_posix())


def main() -> None:
    adaptive_scale = 0.60
    save(draw_mark(1024, DESKTOP_SCALE, FIELD), IMAGES / "icon.png")
    save(draw_mark(1024, adaptive_scale, None), IMAGES / "android-icon-foreground.png")
    save(Image.new("RGBA", (1024, 1024), FIELD), IMAGES / "android-icon-background.png")
    save(draw_mark(1024, adaptive_scale, None, monochrome=True), IMAGES / "android-icon-monochrome.png")
    save(draw_mark(1024, DESKTOP_SCALE, None), IMAGES / "splash-icon.png")
    save(draw_mark(64, DESKTOP_SCALE, FIELD), IMAGES / "favicon.png")


if __name__ == "__main__":
    main()
