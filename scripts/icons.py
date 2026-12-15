"""Generate the extension icons from a single vector-like composition.

Requires Pillow (see ``requirements-dev.txt``). The generated PNGs are committed,
so this script is only needed when the brand mark changes.
"""

from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 1024
CORNER_MARGIN = 24
CORNER_RADIUS = 224
ICON_SIZES = (16, 32, 48, 128, 512)
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "src" / "icons"

BG_TOP = (11, 20, 26)
BG_BOTTOM = (17, 27, 33)
BORDER_GREEN = (37, 211, 102, 110)
BUBBLE_WHITE = (233, 237, 239, 255)
DOTTED_DARK = (17, 27, 33, 255)
SLASH_DARK = (11, 20, 26, 255)
SLASH_RED = (244, 63, 94, 255)

BUBBLE_BOX = (240, 286, 784, 700)
BUBBLE_RADIUS = 132
BUBBLE_TAIL = ((322, 672), (322, 838), (478, 700))
DOT_X_POSITIONS = (404, 512, 620)
SLASH_START = (258, 760)
SLASH_END = (766, 258)


def _background() -> Image.Image:
    """Return the vertical dark-teal gradient used behind the mark."""
    background = Image.new("RGB", (SIZE, SIZE))
    gradient = ImageDraw.Draw(background)

    for y in range(SIZE):
        t = y / (SIZE - 1)
        gradient.line(
            [(0, y), (SIZE, y)],
            fill=(
                round(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t),
                round(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t),
                round(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t),
            ),
        )

    return background


def render_icon() -> Image.Image:
    """Render the 1024px icon: chat bubble with a red prohibition slash."""
    icon = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    mask = Image.new("L", (SIZE, SIZE), 0)
    corner = [CORNER_MARGIN, CORNER_MARGIN, SIZE - CORNER_MARGIN, SIZE - CORNER_MARGIN]

    ImageDraw.Draw(mask).rounded_rectangle(corner, radius=CORNER_RADIUS, fill=255)
    icon.paste(_background(), (0, 0), mask)

    draw = ImageDraw.Draw(icon)
    draw.rounded_rectangle(corner, radius=CORNER_RADIUS, outline=BORDER_GREEN, width=10)

    draw.rounded_rectangle(BUBBLE_BOX, radius=BUBBLE_RADIUS, fill=BUBBLE_WHITE)
    draw.polygon(BUBBLE_TAIL, fill=BUBBLE_WHITE)

    for x in DOT_X_POSITIONS:
        draw.ellipse([x - 23, 470, x + 23, 516], fill=DOTTED_DARK)

    draw.line([SLASH_START, SLASH_END], fill=SLASH_DARK, width=156)
    draw.line([SLASH_START, SLASH_END], fill=SLASH_RED, width=104)

    for x, y in (SLASH_START, SLASH_END):
        draw.ellipse([x - 78, y - 78, x + 78, y + 78], fill=SLASH_DARK)
        draw.ellipse([x - 52, y - 52, x + 52, y + 52], fill=SLASH_RED)

    return icon


def generate_icons(output_dir: Path = OUTPUT_DIR) -> list[Path]:
    """Write every extension icon size into ``output_dir``."""
    output_dir.mkdir(parents=True, exist_ok=True)
    icon = render_icon()
    written: list[Path] = []

    for size in ICON_SIZES:
        destination = output_dir / f"icon-{size}.png"
        icon.resize((size, size), Image.Resampling.LANCZOS).save(destination, optimize=True)
        written.append(destination)

    return written


def main() -> None:
    """Generate the committed icon set."""
    written = generate_icons()
    print(f"wrote {len(written)} icons to {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
