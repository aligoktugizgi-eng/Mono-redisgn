"""
Takes the noise out of a baked sheet, halves it, and saves it for the web: python sheet.py folder out.webp [size] [quality]

Stored is the cube root of the light over MOST, so that the dark tones keep their steps. Alpha says where there is anything.
"""
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

MOST = 3.0


def clean(light):
    """Intel's Open Image Denoise, which Blender brings along."""
    high, wide = light.shape[:2]; scene = bpy.context.scene
    image = bpy.data.images.new("noisy", wide, high, alpha=False, float_buffer=True); image.colorspace_settings.name = "Linear Rec.709"
    image.pixels.foreach_set(np.dstack([light, np.ones((high, wide))]).astype(np.float32).ravel()); image.update()
    tree = bpy.data.node_groups.new("clean", "CompositorNodeTree"); scene.compositing_node_group = tree
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    source = tree.nodes.new("CompositorNodeImage"); source.image = image
    denoise = tree.nodes.new("CompositorNodeDenoise"); out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(source.outputs[0], denoise.inputs["Image"]); tree.links.new(denoise.outputs[0], out.inputs[0])
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = wide, high, 100
    scene.render.image_settings.file_format = "OPEN_EXR"; scene.render.image_settings.color_depth = "16"; scene.render.use_compositing = True
    path = str(folder / "clean.exr"); scene.render.filepath = path; bpy.ops.render.render(write_still=True)
    back = bpy.data.images.load(path); back.colorspace_settings.name = "Linear Rec.709"; data = np.empty(high * wide * 4, np.float32); back.pixels.foreach_get(data)
    return data.reshape(high, wide, 4)[:, :, :3]


def shrink(picture, size):
    """Each channel on its own. Resized as one picture, colours beside an edge would turn dark."""
    return np.dstack([np.asarray(Image.fromarray(picture[:, :, k].astype(np.float32)).resize((size, size), Image.LANCZOS)) for k in range(4)]).clip(0, 1)


if __name__ == "__main__":
    folder = Path(sys.argv[1]).resolve(); target = Path(sys.argv[2]).resolve(); size = int(sys.argv[3]) if len(sys.argv) > 3 else 0; quality = int(sys.argv[4]) if len(sys.argv) > 4 else 90
    hit = np.load(folder / "hit.npy"); done = folder / "clean.npy"
    if done.exists() and done.stat().st_mtime > (folder / "raw.npy").stat().st_mtime: light = np.load(done).astype(np.float32)
    else:
        # Nothing next to a piece may leak into it, so the colour of every edge runs on beyond it.
        near = distance_transform_edt(~hit, return_distances=False, return_indices=True)
        raw = np.clip(np.load(folder / "raw.npy").astype(np.float32), 0, 60)[near[0], near[1]]
        # A few single points shine far too bright. They would leave spots.
        light = clean(raw); light = light * 0.85 + np.minimum(raw, light * 1.6 + 0.01) * 0.15
        np.save(done, light.astype(np.float16))
    high, wide = light.shape[:2]; share = hit.reshape(high // 2, 2, wide // 2, 2).mean((1, 3)); half = light.reshape(high // 2, 2, wide // 2, 2, 3)
    weight = hit.reshape(high // 2, 2, wide // 2, 2, 1) + 1e-3; half = (half * weight).sum((1, 3)) / weight.sum((1, 3))
    picture = np.dstack([np.cbrt(np.clip(half / MOST, 0, 1)), share])  # first row at the bottom, as the graphics card counts
    if size and size != picture.shape[1]: picture = shrink(picture, size)
    made = Image.fromarray((picture * 255 + 0.5).astype(np.uint8), "RGBA")
    made.save(target, quality=quality, method=6, exact=True, alpha_quality=90)
    print(made.size, target.stat().st_size // 1024, "KB", "light", np.percentile(half[share > 0.5], [1, 10, 50, 90, 99]).round(4))
