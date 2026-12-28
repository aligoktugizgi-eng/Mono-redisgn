"""
Develops what hall.py has rendered. It cleans the light of every group of lamps by itself and writes two things:

    public/images/closing-wide.webp       the hall with all lamps on, for everyone without the switch
    public/textures/closing-wide-a.avif   the light alone, a channel for each group: the three at the far end,
    public/textures/closing-wide-b.avif   then the two in front and the night light. -sm is half the size.

`src/components/three/closing/lamps.ts` adds the groups up again, with the same curve from light to picture as here.

    python develop.py out/wide wide            # folder with hall.exr, framing
    python develop.py out/wide wide steps/     # writes only a picture of every step into a folder, to look at
"""
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

FOLDER, FRAME = Path(sys.argv[1]).resolve(), sys.argv[2]
LOOK = Path(sys.argv[3]).resolve() if len(sys.argv) > 3 else None
PUBLIC = Path(__file__).resolve().parents[2] / "public"
GROUPS = [f"lamps{k}" for k in range(5)]
# How much of each group is let in, from the far end, then the night light.
SHARE = [1.0, 1.0, 1.0, 0.95, 0.85, 0.9]
# As in lamps.ts: exposure, the light of lamps and night on neutral grey, the darkest value of the page, and where the shadows turn to navy.
EXPOSURE = 1.1
LAMP, NIGHT = np.array([1.0, 0.988, 0.968]), np.array([0.36, 0.55, 1.35])
PAGE = 5 / 255
SHADOW = np.array([0.90, 0.97, 1.16])


def clean():
    """Runs the denoiser on every group by itself, with what the render knows of surfaces to keep their detail."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    source = bpy.data.images.load(str(FOLDER / "hall.exr"))
    tree = bpy.data.node_groups.new("clean", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    scene.compositing_node_group = tree
    picture = tree.nodes.new("CompositorNodeImage")
    picture.image = source
    out = tree.nodes.new("CompositorNodeOutputFile")
    out.directory, out.file_name = str(FOLDER) + "/", "clean-"
    if hasattr(out.format, "media_type"):
        out.format.media_type = "IMAGE"
    out.format.file_format, out.format.color_depth = "OPEN_EXR", "16"
    last = None
    for name in [*GROUPS, "night"]:
        node = tree.nodes.new("CompositorNodeDenoise")
        tree.links.new(picture.outputs[f"Combined_{name}"], node.inputs["Image"])
        tree.links.new(picture.outputs["Denoising Albedo"], node.inputs["Albedo"])
        tree.links.new(picture.outputs["Denoising Normal"], node.inputs["Normal"])
        out.file_output_items.new("RGBA", name)
        tree.links.new(node.outputs[0], out.inputs[name])
        last = node
    end = tree.nodes.new("NodeGroupOutput")
    tree.links.new(last.outputs[0], end.inputs[0])
    render = scene.render
    render.engine = "CYCLES"
    scene.cycles.samples = 1
    render.resolution_x, render.resolution_y = read_size(source)
    render.resolution_percentage = 100
    render.use_compositing, render.use_sequencer = True, False
    camera = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    bpy.ops.render.render()


def read_size(image):
    # The size of a layered file is only known once it has been read.
    import struct

    with open(FOLDER / "hall.exr", "rb") as file:
        head = file.read(200000)
    at = head.index(b"dataWindow\0box2i\0") + len(b"dataWindow\0box2i\0") + 4
    x0, y0, x1, y1 = struct.unpack("<4i", head[at : at + 16])
    return x1 - x0 + 1, y1 - y0 + 1


def load(name):
    file = next(FOLDER.glob(f"clean-{name}*.exr"))
    image = bpy.data.images.load(str(file))
    image.colorspace_settings.name = "Non-Color"
    w, h = image.size
    data = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(data)
    bpy.data.images.remove(image)
    return data.reshape(h, w, 4)[::-1, :, :3].copy()


def glare(light):
    """What a lens adds around bright lamps."""
    unit = light.shape[1] / 3840
    bright = np.minimum(light, 40)
    return light + sum(gaussian_filter(bright, (s * unit, s * unit, 0)) * w for s, w in ((9, 0.035), (42, 0.016), (170, 0.010)))


def film(x):
    """Long toe, soft shoulder, shadows that lean to navy, and no black deeper than the page's."""
    x = np.maximum(x, 0) * EXPOSURE
    y = np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
    t = np.clip(y.max(-1, keepdims=True) / 0.16, 0, 1)
    y = np.clip(y * (SHADOW + (1 - SHADOW) * t * t * (3 - 2 * t)), 0, 1)
    y = np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(np.maximum(y, 1e-9), 1 / 2.4) - 0.055)
    return PAGE + (1 - PAGE) * y


def pack(light):
    """Light from 0 to about 40 into a channel, as finely as the eye sees it."""
    return np.power(light / (light + 1), 1 / 2.4)


def main():
    if not list(FOLDER.glob("clean-night*.exr")):
        clean()
    # Everything in the hall is a shade of grey, so each group needs only its brightness.
    grey = np.array([0.2126, 0.7152, 0.0722], np.float32)
    lights = [glare(load(name)) @ grey * share for name, share in zip([*GROUPS, "night"], SHARE)]
    noise = np.random.default_rng(3).random(lights[0].shape)[..., None] - 0.5
    total = lights[5][..., None] * NIGHT
    steps = [total]
    for light in lights[:5]:
        total = total + light[..., None] * LAMP
        steps.append(total)
    picture = lambda x: Image.fromarray(np.uint8(np.clip(film(x) * 255 + 0.5 + noise, 0, 255)))
    if LOOK:
        LOOK.mkdir(parents=True, exist_ok=True)
        for k, step in enumerate(steps):
            picture(step).save(LOOK / f"{FRAME}-{k}.png")
        return
    still = picture(steps[-1])
    if FRAME == "wide":
        still = still.resize((2880, 1200), Image.LANCZOS)
    still.save(PUBLIC / "images" / f"closing-{FRAME}.webp", quality=90, method=6)
    for part, of in (("a", lights[:3]), ("b", lights[3:])):
        whole = np.stack([pack(x) for x in of], -1)
        for size in ("", "-sm"):
            if size:
                h, w = (v // 2 * 2 for v in whole.shape[:2])
                whole = whole[:h, :w].reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3))
            file = PUBLIC / "textures" / f"closing-{FRAME}-{part}{size}.avif"
            Image.fromarray(np.uint8(whole * 255 + 0.5)).save(file, quality=66, subsampling="4:4:4", speed=4)
            print(file.name, file.stat().st_size)


main()
