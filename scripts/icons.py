"""Split the brand sprite and generate project + extension icons.

The source sprite (``docs/assets/Logo_No-AI-Chats.png``) contains two logos
side by side on a transparent background: the symbol without text (left) and
the wordmark with text (right).

Outputs:
- ``docs/assets/logo-no-ai-chats.png``  — wordmark with text (project/README)
- ``docs/assets/icon-no-ai-chats.png``  — square symbol, 1024px (store icon)
- ``src/icons/icon-<size>.png``         — extension icons (16..512px)

Requires Pillow (see ``requirements-dev.txt``). Generated PNGs are committed,
so this script only needs to run when the brand mark changes.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPRITE_PATH = ROOT / "docs" / "assets" / "Logo_No-AI-Chats.png"
PROJECT_LOGO_PATH = ROOT / "docs" / "assets" / "logo-no-ai-chats.png"
ICON_MASTER_PATH = ROOT / "docs" / "assets" / "icon-no-ai-chats.png"
EXTENSION_ICON_DIR = ROOT / "src" / "icons"

ICON_CANVAS_SIZE = 1024
# At 128px this leaves roughly 112px of artwork, matching the Chrome Web Store
# guidance for circular icons (85-90% of the canvas, transparent padding).
ICON_PADDING = 64
ICON_SIZES = (16, 32, 48, 128, 512)
ALPHA_THRESHOLD = 8


def _column_runs(alpha: Image.Image, width: int) -> list[tuple[int, int]]:
    """Return inclusive (x0, x1) runs of columns with visible pixels."""
    runs: list[tuple[int, int]] = []
    start: int | None = None

    for x in range(width):
        occupied = alpha.crop((x, 0, x + 1, alpha.height)).getbbox() is not None
        if occupied and start is None:
            start = x
        elif not occupied and start is not None:
            runs.append((start, x - 1))
            start = None

    if start is not None:
        runs.append((start, width - 1))
    return runs


def split_sprite(sprite: Image.Image) -> tuple[Image.Image, Image.Image]:
    """Split the transparent sprite into (symbol_without_text, wordmark)."""
    rgba = sprite.convert("RGBA")
    alpha = rgba.getchannel("A").point(lambda value: 255 if value > ALPHA_THRESHOLD else 0)
    runs = [run for run in _column_runs(alpha, rgba.width) if run[1] - run[0] > 20]
    if len(runs) < 2:
        raise ValueError("Expected two logos in the sprite (symbol and wordmark)")

    left_run, right_run = sorted(runs, key=lambda run: run[1] - run[0], reverse=True)[:2]
    left_run, right_run = sorted((left_run, right_run))

    def crop_run(run: tuple[int, int]) -> Image.Image:
        x0, x1 = run
        bbox = alpha.crop((x0, 0, x1 + 1, rgba.height)).getbbox()
        if bbox is None:
            raise ValueError("Empty logo region in sprite")
        _, y0, _, y1 = bbox
        return rgba.crop((x0, y0, x1 + 1, y1))

    return crop_run(left_run), crop_run(right_run)


def make_square_icon(mark: Image.Image, canvas_size: int = ICON_CANVAS_SIZE) -> Image.Image:
    """Center the symbol on a transparent square canvas with safe padding."""
    content = canvas_size - 2 * ICON_PADDING
    scale = min(content / mark.width, content / mark.height)
    size = (max(1, round(mark.width * scale)), max(1, round(mark.height * scale)))
    resized = mark.resize(size, Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    offset = ((canvas_size - size[0]) // 2, (canvas_size - size[1]) // 2)
    canvas.alpha_composite(resized, offset)
    return canvas


def generate_assets() -> list[Path]:
    """Generate the project wordmark, icon master and extension icon sizes."""
    with Image.open(SPRITE_PATH) as sprite:
        mark, wordmark = split_sprite(sprite)

    PROJECT_LOGO_PATH.parent.mkdir(parents=True, exist_ok=True)
    EXTENSION_ICON_DIR.mkdir(parents=True, exist_ok=True)

    written: list[Path] = []
    wordmark.save(PROJECT_LOGO_PATH, optimize=True)
    written.append(PROJECT_LOGO_PATH)

    square_icon = make_square_icon(mark)
    square_icon.save(ICON_MASTER_PATH, optimize=True)
    written.append(ICON_MASTER_PATH)

    for size in ICON_SIZES:
        destination = EXTENSION_ICON_DIR / f"icon-{size}.png"
        square_icon.resize((size, size), Image.Resampling.LANCZOS).save(destination, optimize=True)
        written.append(destination)

    return written


def main() -> None:
    """Generate every brand asset from the committed sprite."""
    written = generate_assets()
    print(f"wrote {len(written)} brand assets from {SPRITE_PATH.name}")


if __name__ == "__main__":
    main()
