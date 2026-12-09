"""Make the web app manifest icons from public/apple-touch-icon.png.

The 180px icon is the only artwork. Stretching it to 512px blurs the swimmer,
so this script rebuilds it instead:
  - the background is redrawn from the gradient's four corner colors;
  - the white swimmer and waves are lifted out as a mask, enlarged, and
    their edges sharpened back to about 1px.
The art fills the whole square and the swimmer sits well inside the
maskable safe zone (the center circle, 80% of the width), so the maskable
icon is the same image.

Run from the repo root (needs Pillow and NumPy):
    python3 scripts/make_icons.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

PUBLIC = Path(__file__).resolve().parent.parent / "public"
SOURCE = PUBLIC / "apple-touch-icon.png"
OUTPUTS = {
    "icon-192.png": 192,
    "icon-512.png": 512,
    "icon-maskable-512.png": 512,
}


def gradient(corners: dict[str, np.ndarray], n: int) -> np.ndarray:
    """Bilinear blend of the four corner colors over an n x n square."""
    u = np.linspace(0, 1, n)[None, :, None]
    v = np.linspace(0, 1, n)[:, None, None]
    return (
        corners["tl"] * (1 - u) * (1 - v)
        + corners["tr"] * u * (1 - v)
        + corners["bl"] * (1 - u) * v
        + corners["br"] * u * v
    )


def main() -> None:
    src = np.asarray(Image.open(SOURCE).convert("RGB")).astype(float)
    size = src.shape[0]
    k = 3  # average a k x k patch at each corner
    corners = {
        "tl": src[:k, :k].mean(axis=(0, 1)),
        "tr": src[:k, -k:].mean(axis=(0, 1)),
        "bl": src[-k:, :k].mean(axis=(0, 1)),
        "br": src[-k:, -k:].mean(axis=(0, 1)),
    }

    # Red is near 0 in the background and 255 in the white art, so it gives
    # a clean coverage mask.
    background = gradient(corners, size)
    mask = np.clip((src[..., 0] - background[..., 0]) / (255 - background[..., 0]), 0, 1)
    mask_image = Image.fromarray((mask * 255).round().astype(np.uint8))

    for name, n in OUTPUTS.items():
        big = np.asarray(mask_image.resize((n, n), Image.BICUBIC)).astype(float) / 255
        # Smoothstep around 0.5 with a ~1px ramp in output pixels.
        half_width = 0.5 / (n / size) + 0.08
        t = np.clip((big - 0.5) / (2 * half_width) + 0.5, 0, 1)
        coverage = (t * t * (3 - 2 * t))[..., None]
        out = gradient(corners, n) * (1 - coverage) + 255 * coverage
        Image.fromarray(out.round().astype(np.uint8)).save(PUBLIC / name, optimize=True)
        print(f"wrote public/{name} ({n}x{n})")


if __name__ == "__main__":
    main()
