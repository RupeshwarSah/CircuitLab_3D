"""Small mesh-building tools. Model in the lab's Y-up millimeters; convert
coordinates only when adding data to Blender. One batch per surface or pivot.
"""
from math import cos, pi, sin, tau

import bpy
from mathutils import Vector


def blender_xyz(point):
    x, y, z = point
    return x * .001, -z * .001, y * .001


def link(name, position, mesh=None):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = blender_xyz(position)
    return obj


class Batch:
    """Static surfaces can use vertex paint to avoid per-color draw calls."""

    def __init__(self, surface, name=None, pivot=(0, 0, 0)):
        self.surface = surface
        self.name = name or surface.name
        self.pivot = Vector(pivot)
        self.vertices = []
        self.faces = []
        self.smooth = []
        self.colors = []

    def face(self, indices, smooth=False):
        self.faces.append(indices)
        self.smooth.append(smooth)

    def rings(self, rings, paint=None, caps=True, smooth=True):
        """Bridge equally sampled perimeters, CCW looking toward the start."""
        n = len(rings[0])
        first = len(self.vertices)
        for i, ring in enumerate(rings):
            assert len(ring) == n
            offset = len(self.vertices)
            for point in ring:
                self.vertices.append(blender_xyz(Vector(point) - self.pivot))
                self.colors.append(paint)
            if i:
                for j in range(n):
                    a, b = offset + j, offset + (j + 1) % n
                    self.face((a - n, b - n, b, a), smooth)
        if caps:
            self.face(tuple(reversed(range(first, first + n))))
            self.face(tuple(range(offset, offset + n)))

    def turn(self, origin, profile, axis=(0, 1, 0), segments=20, **kwargs):
        """Revolve a list of (axial offset, radius) samples."""
        direction = Vector(axis).normalized()
        u = direction.orthogonal().normalized()
        v = direction.cross(u)
        radial = [cos(tau*i/segments)*u + sin(tau*i/segments)*v for i in range(segments)]
        self.rings([[Vector(origin) + direction*h + r*p for p in radial]
                    for h, r in profile], **kwargs)

    def block(self, center, size, radius=.2, bevel=0, corners=3, axis="Y",
              angle=0, **kwargs):
        """Rounded molded box, with chamfered top and bottom edges."""
        w, h, d = (v / 2 for v in size)
        if axis == "X":
            w, h, d = d, w, h
        assert bevel < h and bevel < radius <= min(w, d)
        transform = (lambda x, y, z: (y, z, x)) if axis == "X" else (lambda x, y, z: (x, y, z))
        u, v = cos(angle), sin(angle)
        layers = [(-h, 0), (h, 0)]
        if bevel:
            layers = [(-h, bevel), (-h+bevel, 0), (h-bevel, 0), (h, bevel)]
        rings = []
        for y, inset in layers:
            ring = []
            for i, (sx, sz) in enumerate(((1, -1), (-1, -1), (-1, 1), (1, 1))):
                for j in range(corners+1):
                    a = pi/2*(i + j/corners)
                    x = sx*(w-radius) + (radius-inset)*cos(a)
                    z = sz*(d-radius) - (radius-inset)*sin(a)
                    ring.append(Vector(center) + Vector(transform(x*u-z*v, y, z*u+x*v)))
            rings.append(ring)
        self.rings(rings, **kwargs)

    def ink(self, points, paint):
        """Single-sided label polygon on a horizontal face, normal toward +Y."""
        start = len(self.vertices)
        self.vertices.extend(blender_xyz(Vector(p)-self.pivot) for p in points)
        self.colors.extend([paint]*len(points))
        area = sum(a[0]*b[2] - b[0]*a[2] for a, b in zip(points, points[1:]+points[:1]))
        indices = tuple(range(start, start+len(points)))
        self.face(indices[::-1] if area > 0 else indices)

    def stroke(self, start, end, y, width, color):
        a, b = Vector(start), Vector(end)
        u = (b-a).normalized()*width/2
        v = Vector((-u.y, u.x))
        points = (a-u-v, b+u-v, b+u+v, a-u+v)
        self.ink([(p.x, y, p.y) for p in points], color)

    def finish(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        if mesh.validate():
            raise ValueError(f"Invalid geometry in {self.name}")
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        if any(self.colors):
            attr = mesh.color_attributes.new(name="paint", type="BYTE_COLOR", domain="POINT")
            for datum, color in zip(attr.data, self.colors):
                rgb = bytes.fromhex((color or "#ffffff").removeprefix("#"))
                datum.color_srgb = tuple(c / 255 for c in rgb) + (1.,)
        mesh.materials.append(self.surface)
        mesh.update()
        return link(self.name, self.pivot, mesh)


def export_model(path):
    bpy.context.view_layer.update()
    meshes = [obj.data for obj in bpy.context.scene.objects if obj.type == "MESH"]
    count = sum(len(mesh.loop_triangles) for mesh in meshes)
    if any(face.area <= 0 for mesh in meshes for face in mesh.polygons):
        raise ValueError(f"{path.name} has degeneracies")
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_yup=True, export_apply=True,
        export_cameras=False, export_lights=False, export_animations=False,
        export_texcoords=False, export_normals=True, export_vertex_color="ACTIVE",
    )
    print(f"{path.name}: {len(meshes)} batches, {count} triangles, {path.stat().st_size} bytes")
