"""One render, every lamp on its own layer. Relighting then happens in the edit, at full resolution."""
from studio import *


PART, PARTS = (int(x) for x in os.environ.get("BATCH", "0/1").split("/"))      # "1/3": only the second third of the lamps, to save memory


def grouped(items):
    """items: {group name: [objects]}. Each group becomes a layer in the picture file."""
    view, names = bpy.context.view_layer, list(items)
    mine = names[len(names) * PART // PARTS:len(names) * (PART + 1) // PARTS]
    for name, lamps in items.items():
        if name not in mine:
            for lamp in lamps:
                lamp.hide_render = True
            continue
        view.lightgroups.add(name=name)
        for lamp in lamps:
            lamp.lightgroup = name


def shoot_groups(path, width, height, spp, threshold=0.01):
    """Writes noisy layers plus albedo and normal; relight.py cleans and packs them."""
    scene, view = bpy.context.scene, bpy.context.view_layer
    cycles, render = scene.cycles, scene.render
    render.resolution_x, render.resolution_y = width, height
    cycles.samples, cycles.adaptive_threshold, cycles.adaptive_min_samples = spp, threshold, max(16, spp // 3)
    cycles.use_denoising = False
    view.cycles.denoising_store_passes = True
    view.use_pass_z = True
    image = render.image_settings
    if hasattr(image, "media_type"):
        image.media_type = "MULTI_LAYER_IMAGE"
    image.file_format, image.color_depth, image.exr_codec = "OPEN_EXR_MULTILAYER", "16", "ZIP"
    render.filepath = str(path)
    tick = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"@@ {path} {time.time() - tick:.1f}s", flush=True)
