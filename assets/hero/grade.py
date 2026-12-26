"""
Takes the blue out of the rendered stills, exactly as `grade` does in
src/components/three/hero/materials.ts: in linear light, towards their own luminance.

  python grade.py wide.png ../../public/images/aisle-wide.webp
"""
import sys

import numpy as np
from PIL import Image

KEEP = 0.35  # share of the colour that stays. The same number as in materials.ts.

source, target = sys.argv[1:3]
srgb = np.asarray(Image.open(source).convert("RGB")).astype(float) / 255
linear = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
luma = (linear @ [0.2126, 0.7152, 0.0722])[..., None]
linear = np.maximum(luma + (linear - luma) * KEEP, 0)
srgb = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055) * 255
# Less than one step of noise keeps the long dark gradients free of bands.
srgb += np.random.default_rng(1).uniform(-0.5, 0.5, luma.shape)
Image.fromarray(np.clip(srgb, 0, 255).round().astype("uint8")).save(target, quality=88, method=6)
