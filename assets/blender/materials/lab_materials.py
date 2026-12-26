"""Shared glTF-ready surfaces for CircuitLab's Blender generators.

Colors are sRGB hex values. Blender's Principled inputs store scene-linear RGB.
Each material name is a stable GLB slot. Use distinct names for color variants.
"""

import bpy


# sRGB, metallic, roughness, opacity
SURFACES = {
    "ivory":     ("#EFEDE3", 0.0, 0.44, 1.0),
    "metal":     ("#D0D6DE", 0.9, 0.29, 1.0),
    "brass":     ("#E2AD54", 0.9, 0.31, 1.0),
    "copper":    ("#D78359", 0.9, 0.27, 1.0),
    "red":       ("#DF3028", 0.0, 0.42, 1.0),
    "black":     ("#202329", 0.0, 0.40, 1.0),
    "graphite":  ("#393F48", 0.2, 0.40, 1.0),
    "rubber":    ("#23272A", 0.0, 0.75, 1.0),
    "resistor":  ("#DEBC88", 0.0, 0.40, 1.0),
    "led_lens":  ("#D41417", 0.0, 0.16, 0.74),
    "led_glow":  ("#A51814", 0.0, 0.35, 1.0),
    "wire":      ("#2367B0", 0.0, 0.41, 1.0),
}


def _linear_rgb(hex_color):
    channels = bytes.fromhex(hex_color.removeprefix("#"))
    if len(channels) != 3:
        raise ValueError(f"Expected a six-digit sRGB color, got {hex_color!r}")
    return tuple(
        c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        for c in (byte / 255 for byte in channels)
    )


def material(name, color=None, metallic=None, roughness=None, alpha=None,
             emission=None, emission_strength=1.0):
    """Create or reuse a named Principled material in the current Blender file."""
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing
    if name not in SURFACES and color is None:
        raise ValueError(f"Specify a base color for custom material {name!r}")
    base, metal, rough, opacity = SURFACES.get(name, SURFACES["ivory"])
    rgba = (*_linear_rgb(color if color is not None else base),
            opacity if alpha is None else alpha)
    surface = bpy.data.materials.new(name=name)
    surface.use_nodes = True
    surface.diffuse_color = rgba
    surface.metallic = metal if metallic is None else metallic
    surface.roughness = rough if roughness is None else roughness
    surface.use_backface_culling = True
    shader = next(node for node in surface.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Metallic"].default_value = surface.metallic
    shader.inputs["Roughness"].default_value = surface.roughness
    shader.inputs["Alpha"].default_value = rgba[3]
    if rgba[3] < 1:
        surface.surface_render_method = "BLENDED"
    if emission is not None:
        shader.inputs["Emission Color"].default_value = (*_linear_rgb(emission), 1.0)
        shader.inputs["Emission Strength"].default_value = emission_strength
    return surface
