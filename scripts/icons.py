"""Generate the extension icons from a single vector-like composition.

Requires Pillow (PIL). The generated PNGs are committed, so this script is only
needed when the brand mark changes.
"""

from pathlib import Path

from PIL import Image, ImageDraw

S = 1024
OUT = Path(__file__).resolve().parent.parent / "src" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

bg = Image.new("RGB", (S, S))
gradient = ImageDraw.Draw(bg)
for y in range(S):
    t = y / (S - 1)
    gradient.line(
        [(0, y), (S, y)],
        fill=(
            round(11 + (17 - 11) * t),
            round(20 + (27 - 20) * t),
            round(26 + (33 - 26) * t),
        ),
    )

icon = Image.new("RGBA", (S, S), (0, 0, 0, 0))
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([24, 24, S - 24, S - 24], radius=224, fill=255)
icon.paste(bg, (0, 0), mask)

draw = ImageDraw.Draw(icon)
draw.rounded_rectangle(
    [24, 24, S - 24, S - 24], radius=224, outline=(37, 211, 102, 110), width=10
)

# Chat bubble
draw.rounded_rectangle([240, 286, 784, 700], radius=132, fill=(233, 237, 239, 255))
draw.polygon([(322, 672), (322, 838), (478, 700)], fill=(233, 237, 239, 255))

# Three dots
for x in (404, 512, 620):
    draw.ellipse([x - 23, 470, x + 23, 516], fill=(17, 27, 33, 255))

# Prohibition slash (dark outline + red bar)
start, end = (258, 760), (766, 258)
draw.line([start, end], fill=(11, 20, 26, 255), width=156)
draw.line([start, end], fill=(244, 63, 94, 255), width=104)
for x, y in (start, end):
    draw.ellipse([x - 78, y - 78, x + 78, y + 78], fill=(11, 20, 26, 255))
    draw.ellipse([x - 52, y - 52, x + 52, y + 52], fill=(244, 63, 94, 255))

for size in (16, 32, 48, 128, 512):
    icon.resize((size, size), Image.Resampling.LANCZOS).save(
        OUT / f"icon-{size}.png", optimize=True
    )

print(f"wrote icons to {OUT}")
