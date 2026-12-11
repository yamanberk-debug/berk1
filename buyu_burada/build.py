"""BÜYÜ BURADA — 2027 açılış animasyonu (Blender 5.x, Cycles)

Bu betik sahnenin tamamını sıfırdan kurar ve buyu_burada.blend dosyasını kaydeder.

  Blender ile:      blender -b -P build.py
  bpy modülü ile:   python build.py

Gerçek çalışan görüntüleri footage/ klasörüne şu adlarla konursa otomatik kullanılır
(.mp4 / .mov / .png / .jpg):
  01_laboratuvar  02_uretim  03_kalite_kontrol  04_saha  05_dijital_donusum  06_merkez_ofis
  yuz_01 ... yuz_15
Yoksa assets/gen/ altındaki yer tutucu görseller kullanılır.

Zamanlama: 25 fps, 145 sn = 3625 kare. Tüm süreler aşağıdaki T sözlüğünde saniye cinsindendir.
"""
import math
import os
import random
import sys

import bpy  # noqa: E402  (bpy önce yüklenmeli)
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GEN = os.path.join(HERE, "assets", "gen")
FONTS = os.path.join(HERE, "assets", "fonts")
FOOT = os.path.join(HERE, "footage")
OUT_BLEND = os.path.join(HERE, "buyu_burada.blend")

FPS = 25
DURATION = 145.0
RES = (1920, 1080)

rnd = random.Random(2027)


def F(sec):
    """saniye -> kare numarası (1'den başlar)"""
    return int(round(sec * FPS)) + 1


# --------------------------------------------------------------------------- zaman çizelgesi
T = dict(
    # Sahne 1
    s1=0.0, type1=1.5, bar_in=4.0, bar_start=4.6, freeze=12.6, s1_end=15.0,
    # Sahne 2
    fail=15.0, eksik=18.6, scan=21.4, check0=23.0, check_dt=1.25, wait=28.4, dive=32.2, s2_end=35.0,
    # Sahne 3
    s3=35.0, panel0=36.6, panel_dt=6.5, mosaic=76.0, msg1=84.4, msg2=88.6, s3_end=95.0,
    # Sahne 4
    s4=95.0, bar2_in=96.6, vo=98.0, ready_q=108.6, invite=113.4, s4_end=125.0,
    # Sahne 5
    s5=125.0, hundred=127.2, hazir=127.8, burst=131.2, flash=133.0, buyu=133.6, end=145.0,
)

# ilerleme çubuğu (saniye, yüzde)
PROGRESS_1 = [(T["bar_start"], 0), (6.0, 10), (7.6, 25), (9.0, 48), (10.2, 76),
              (11.2, 92), (11.9, 97), (12.4, 99)]

# --------------------------------------------------------------------------- renkler
COPPER = (0.95, 0.42, 0.16, 1)
COPPER_SOFT = (1.0, 0.62, 0.38, 1)
TEAL = (0.10, 0.62, 0.66, 1)
TEAL_LIGHT = (0.45, 0.92, 0.95, 1)
WHITE = (1, 1, 1, 1)
ALERT = (1.0, 0.33, 0.12, 1)

prefs = bpy.context.preferences


# --------------------------------------------------------------------------- anim yardımcıları
def kf(target, path, sec, value=None, interp="BEZIER", index=-1):
    if value is not None:
        if index >= 0:
            if isinstance(value, (tuple, list)):
                value = value[index]
            getattr(target, path)[index] = value
        else:
            setattr(target, path, value)
    prefs.edit.keyframe_new_interpolation_type = interp
    target.keyframe_insert(path, frame=F(sec), index=index)


def gn_set(mod, ident, value):
    """Blender 5.x: GN modifier girişleri mod.properties.inputs.<Socket_N>.value"""
    getattr(mod.properties.inputs, ident).value = value


def gn_get(mod, ident):
    return getattr(mod.properties.inputs, ident).value


def kf_mod(obj, mod, ident, sec, value, interp="BEZIER"):
    gn_set(mod, ident, value)
    prefs.edit.keyframe_new_interpolation_type = interp
    obj.keyframe_insert(f'modifiers["{mod.name}"].properties.inputs.{ident}.value', frame=F(sec))


def alpha(obj, sec, a, interp="BEZIER"):
    kf(obj, "color", sec, a, interp, index=3)


def fade(obj, t_in, t_out=None, dur_in=0.5, dur_out=0.5, a=1.0):
    """obje rengini (alpha) kullanarak yumuşak giriş/çıkış + render görünürlüğü"""
    alpha(obj, t_in - 0.001, 0.0)
    alpha(obj, t_in + dur_in, a)
    if t_out is not None:
        alpha(obj, t_out - dur_out, a)
        alpha(obj, t_out, 0.0)
    window(obj, t_in - 0.04, t_out + 0.04 if t_out is not None else None)


def window(obj, t0, t1=None):
    """t0..t1 dışında render'dan gizle (hız için)"""
    for path in ("hide_render", "hide_viewport"):
        kf(obj, path, 0, True, "CONSTANT")
        kf(obj, path, max(0, t0), False, "CONSTANT")
        if t1 is not None:
            kf(obj, path, t1, True, "CONSTANT")


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


# --------------------------------------------------------------------------- malzemeler
def _nodes(mat):
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    return nt, out


def mat_emit(name, color, strength=1.0, use_obj_color=True):
    """Işık yayan, objenin alpha'sıyla solabilen malzeme (yazılar, çizgiler, HUD)."""
    m = bpy.data.materials.new(name)
    nt, out = _nodes(m)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = color
    em.inputs["Strength"].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    if use_obj_color:
        oi = nt.nodes.new("ShaderNodeObjectInfo")
        mul = nt.nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0
        mul.inputs["A"].default_value = color
        nt.links.new(oi.outputs["Color"], mul.inputs["B"])
        nt.links.new(mul.outputs["Result"], em.inputs["Color"])
        nt.links.new(oi.outputs["Alpha"], mix.inputs["Fac"])
    else:
        mix.inputs["Fac"].default_value = 1.0
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def mat_glass(name, tint=(1, 1, 1, 1), film=380.0, rim=(0.5, 0.9, 1.0, 1), rim_strength=0.6, ior=1.12):
    """İnce film yansımalı cam baloncuk (stil referansı: şeffaf, gökkuşağı kenarlı)."""
    m = bpy.data.materials.new(name)
    nt, out = _nodes(m)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = tint
    b.inputs["Roughness"].default_value = 0.03
    b.inputs["Transmission Weight"].default_value = 1.0
    b.inputs["IOR"].default_value = ior
    b.inputs["Thin Film Thickness"].default_value = film
    b.inputs["Thin Film IOR"].default_value = 1.35
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.25
    pw = nt.nodes.new("ShaderNodeMath")
    pw.operation = "POWER"
    pw.inputs[1].default_value = 2.5
    nt.links.new(lw.outputs["Facing"], pw.inputs[0])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = rim
    rs = nt.nodes.new("ShaderNodeMath")
    rs.operation = "MULTIPLY"
    rs.inputs[1].default_value = rim_strength
    rs.label = "RIM"
    nt.links.new(pw.outputs[0], rs.inputs[0])
    nt.links.new(rs.outputs[0], em.inputs["Strength"])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(b.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(oi.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(add.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    m["rim_socket"] = "RIM"
    return m


def mat_metal(name, color, rough=0.22, emit=0.0):
    m = bpy.data.materials.new(name)
    nt, out = _nodes(m)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = color
    b.inputs["Metallic"].default_value = 1.0
    b.inputs["Roughness"].default_value = rough
    b.inputs["Emission Color"].default_value = color
    b.inputs["Emission Strength"].default_value = emit
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(oi.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(b.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def find_media(stem):
    for ext in (".mp4", ".mov", ".m4v", ".mkv", ".png", ".jpg", ".jpeg"):
        p = os.path.join(FOOT, stem + ext)
        if os.path.exists(p):
            return p, True
    return os.path.join(GEN, stem + ".png"), False


def load_image(path, start_sec=0.0):
    img = bpy.data.images.load(path, check_existing=True)
    is_movie = os.path.splitext(path)[1].lower() in (".mp4", ".mov", ".m4v", ".mkv")
    if is_movie:
        img.source = "MOVIE"
    return img, is_movie


def mat_media(name, path, start_sec=0.0, strength=1.0, rounded=True):
    """Görüntü/video dokulu, objenin alpha'sıyla solabilen ekran malzemesi."""
    img, is_movie = load_image(path)
    m = bpy.data.materials.new(name)
    nt, out = _nodes(m)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    if is_movie:
        iu = tex.image_user
        iu.frame_duration = max(1, img.frame_duration)
        iu.frame_start = F(start_sec)
        iu.use_auto_refresh = True
        iu.use_cyclic = True
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = strength
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    nt.links.new(tex.outputs["Color"], mul.inputs["A"])
    nt.links.new(oi.outputs["Color"], mul.inputs["B"])
    nt.links.new(mul.outputs["Result"], em.inputs["Color"])
    a = nt.nodes.new("ShaderNodeMath")
    a.operation = "MULTIPLY"
    nt.links.new(oi.outputs["Alpha"], a.inputs[0])
    nt.links.new(tex.outputs["Alpha"], a.inputs[1])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(a.outputs[0], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


# --------------------------------------------------------------------------- geometri yardımcıları
def mesh_obj(name, bm, mat=None, coll=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    if mat:
        o.data.materials.append(mat)
    return link(o, coll)


def sphere_obj(name, r, mat, coll=None, seg=48, rings=24):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    return mesh_obj(name, bm, mat, coll)


def rounded_rect_obj(name, w, h, r, mat, coll=None, plane="XZ", seg=10):
    """Yuvarlatılmış köşeli dikdörtgen, UV 0..1. plane='XZ' -> -Y yönüne bakar, 'XY' -> +Z"""
    pts = []
    corners = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
               (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]
    for cx, cy, a0 in corners:
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    bm = bmesh.new()
    if plane == "XZ":
        verts = [bm.verts.new((x, 0, y)) for x, y in reversed(pts)]
    else:
        verts = [bm.verts.new((x, y, 0)) for x, y in pts]
    face = bm.faces.new(verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop in face.loops:
        co = loop.vert.co
        u = co.x / w + 0.5
        v = (co.z if plane == "XZ" else co.y) / h + 0.5
        loop[uv].uv = (u, v)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat)
    return link(o, coll)


def disc_obj(name, r, mat, coll=None, seg=64):
    bm = bmesh.new()
    verts = [bm.verts.new((r * math.cos(2 * math.pi * i / seg), 0, r * math.sin(2 * math.pi * i / seg)))
             for i in reversed(range(seg))]
    face = bm.faces.new(verts)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop in face.loops:
        loop[uv].uv = (loop.vert.co.x / (2 * r) + 0.5, loop.vert.co.z / (2 * r) + 0.5)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat)
    return link(o, coll)


def ring_obj(name, r, thick, mat, coll=None):
    bm = bmesh.new()
    seg = 96
    for i in range(seg):
        pass
    # torus: döndürülmüş daire
    ring = []
    minor = 10
    for i in range(seg):
        a = 2 * math.pi * i / seg
        row = []
        for j in range(minor):
            b = 2 * math.pi * j / minor
            rr = r + thick * math.cos(b)
            row.append(bm.verts.new((rr * math.cos(a), thick * math.sin(b), rr * math.sin(a))))
        ring.append(row)
    for i in range(seg):
        for j in range(minor):
            a, b = ring[i][j], ring[(i + 1) % seg][j]
            c, d = ring[(i + 1) % seg][(j + 1) % minor], ring[i][(j + 1) % minor]
            bm.faces.new((a, b, c, d))
    return mesh_obj(name, bm, mat, coll)


def capsule_bm(length, r, seg=48, rings=24):
    """X ekseni boyunca kapsül (ilerleme çubuğu tüpü)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, "Y"))
    for v in bm.verts:
        if v.co.x > 1e-5:
            v.co.x += length / 2
        elif v.co.x < -1e-5:
            v.co.x -= length / 2
    return bm


def molecule_mesh(name, n, radius, seed, mats):
    """Baloncuk içi 'mikro dünya' kümesi: farklı boyda küçük küreler (2 malzeme yuvası)."""
    r = random.Random(seed)
    bm = bmesh.new()
    centers = []
    for i in range(n):
        # yüzeye yakın kümelenen + iç parçacıklar
        d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
        dist = radius * (r.random() ** 0.6)
        c = d * dist
        s = radius * r.uniform(0.04, 0.16) * (1.3 if i % 9 == 0 else 1.0)
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=s, matrix=Matrix.Translation(c))
        idx = 0 if r.random() < 0.55 else 1
        faces = {f for v in res["verts"] for f in v.link_faces}
        for f in faces:
            f.material_index = idx
        centers.append(c)
    # ince bağ çizgileri (molekül bağları)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    for m in mats:
        me.materials.append(m)
    return me


# --------------------------------------------------------------------------- yazı
_fonts = {}


def font(fname):
    if fname not in _fonts:
        f = bpy.data.fonts.load(os.path.join(FONTS, fname), check_existing=True)
        _fonts[fname] = f
    return _fonts[fname]


def text_obj(name, body, size, mat, coll=None, fnt="InterDisplay-Bold.otf", align="CENTER",
             extrude=0.0, bevel=0.0, spacing=1.0, parent=None, loc=(0, 0, 0), valign="CENTER"):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.font = font(fnt)
    cu.size = size
    cu.align_x = align
    cu.align_y = valign
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.space_character = spacing
    cu.materials.append(mat)
    o = bpy.data.objects.new(name, cu)
    link(o, coll)
    if parent:
        o.parent = parent
    o.location = loc
    o.color = (1, 1, 1, 0)
    return o


def build_text_gn():
    """İki GN grubu: daktilo (karakter karakter yazı) ve yüzde sayacı."""

    def base(name):
        ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
        it = ng.interface
        it.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        return ng

    def finish(ng, string_socket, full_socket, size_sock, mat_sock, center_sock, fnt, n_in, n_out):
        N = ng.nodes
        L = ng.links
        s2c = N.new("GeometryNodeStringToCurves")
        s2c.inputs["Font"].default_value = fnt
        L.new(string_socket, s2c.inputs["String"])
        L.new(size_sock, s2c.inputs["Size"])
        real = N.new("GeometryNodeRealizeInstances")
        L.new(s2c.outputs["Curve Instances"], real.inputs["Geometry"])
        fill = N.new("GeometryNodeFillCurve")
        L.new(real.outputs[0], fill.inputs["Curve"])
        # tam metnin genişliği -> sabit ortalama
        s2c_f = N.new("GeometryNodeStringToCurves")
        s2c_f.inputs["Font"].default_value = fnt
        L.new(full_socket, s2c_f.inputs["String"])
        L.new(size_sock, s2c_f.inputs["Size"])
        real_f = N.new("GeometryNodeRealizeInstances")
        L.new(s2c_f.outputs["Curve Instances"], real_f.inputs["Geometry"])
        fill_f = N.new("GeometryNodeFillCurve")
        L.new(real_f.outputs[0], fill_f.inputs["Curve"])
        bb = N.new("GeometryNodeBoundBox")
        L.new(fill_f.outputs[0], bb.inputs["Geometry"])
        sep = N.new("ShaderNodeSeparateXYZ")
        L.new(bb.outputs["Max"], sep.inputs[0])
        sep0 = N.new("ShaderNodeSeparateXYZ")
        L.new(bb.outputs["Min"], sep0.inputs[0])
        addx = N.new("ShaderNodeMath")
        addx.operation = "ADD"
        L.new(sep.outputs["X"], addx.inputs[0])
        L.new(sep0.outputs["X"], addx.inputs[1])
        m1 = N.new("ShaderNodeMath")
        m1.operation = "MULTIPLY"
        m1.inputs[1].default_value = -0.5
        L.new(addx.outputs[0], m1.inputs[0])
        m2 = N.new("ShaderNodeMath")
        m2.operation = "MULTIPLY"
        L.new(m1.outputs[0], m2.inputs[0])
        L.new(center_sock, m2.inputs[1])
        # dikey ortalama: yaklaşık büyük harf yüksekliğinin yarısı
        m3 = N.new("ShaderNodeMath")
        m3.operation = "MULTIPLY"
        m3.inputs[1].default_value = -0.36
        L.new(size_sock, m3.inputs[0])
        comb = N.new("ShaderNodeCombineXYZ")
        L.new(m2.outputs[0], comb.inputs["X"])
        L.new(m3.outputs[0], comb.inputs["Y"])
        tr = N.new("GeometryNodeTransform")
        L.new(fill.outputs[0], tr.inputs["Geometry"])
        L.new(comb.outputs[0], tr.inputs["Translation"])
        sm = N.new("GeometryNodeSetMaterial")
        L.new(tr.outputs[0], sm.inputs["Geometry"])
        L.new(mat_sock, sm.inputs["Material"])
        L.new(sm.outputs[0], n_out.inputs["Geometry"])

    # --- daktilo
    ng = base("TXT_Daktilo")
    it = ng.interface
    it.new_socket("Metin", in_out="INPUT", socket_type="NodeSocketString")
    it.new_socket("Karakter", in_out="INPUT", socket_type="NodeSocketFloat")
    it.new_socket("İmleç", in_out="INPUT", socket_type="NodeSocketFloat")
    it.new_socket("Boyut", in_out="INPUT", socket_type="NodeSocketFloat")
    it.new_socket("Ortala", in_out="INPUT", socket_type="NodeSocketFloat")
    it.new_socket("Malzeme", in_out="INPUT", socket_type="NodeSocketMaterial")
    N, L = ng.nodes, ng.links
    gi = N.new("NodeGroupInput")
    go = N.new("NodeGroupOutput")
    f2i = N.new("FunctionNodeFloatToInt")
    f2i.rounding_mode = "FLOOR"
    L.new(gi.outputs["Karakter"], f2i.inputs[0])
    sl = N.new("FunctionNodeSliceString")
    L.new(gi.outputs["Metin"], sl.inputs["String"])
    sl.inputs["Position"].default_value = 0
    L.new(f2i.outputs[0], sl.inputs["Length"])
    cmp = N.new("FunctionNodeCompare")
    cmp.data_type = "FLOAT"
    cmp.operation = "GREATER_THAN"
    L.new(gi.outputs["İmleç"], cmp.inputs[0])
    cmp.inputs[1].default_value = 0.5
    cur = N.new("FunctionNodeInputString")
    cur.string = "_"
    emp = N.new("FunctionNodeInputString")
    emp.string = ""
    sw = N.new("GeometryNodeSwitch")
    sw.input_type = "STRING"
    L.new(cmp.outputs[0], sw.inputs["Switch"])
    L.new(emp.outputs[0], sw.inputs["False"])
    L.new(cur.outputs[0], sw.inputs["True"])
    j = N.new("GeometryNodeStringJoin")
    L.new(sw.outputs[0], j.inputs["Strings"])  # çoklu girişte son bağlanan başa gelir
    L.new(sl.outputs[0], j.inputs["Strings"])
    finish(ng, j.outputs[0], gi.outputs["Metin"], gi.outputs["Boyut"], gi.outputs["Malzeme"],
           gi.outputs["Ortala"], font("Inter-SemiBold.otf"), gi, go)

    # --- sayaç
    ng2 = base("TXT_Sayac")
    it = ng2.interface
    it.new_socket("Yüzde", in_out="INPUT", socket_type="NodeSocketFloat")
    it.new_socket("Boyut", in_out="INPUT", socket_type="NodeSocketFloat")
    it.new_socket("Malzeme", in_out="INPUT", socket_type="NodeSocketMaterial")
    N, L = ng2.nodes, ng2.links
    gi = N.new("NodeGroupInput")
    go = N.new("NodeGroupOutput")
    f2i = N.new("FunctionNodeFloatToInt")
    f2i.rounding_mode = "FLOOR"
    L.new(gi.outputs["Yüzde"], f2i.inputs[0])
    v2s = N.new("FunctionNodeValueToString")
    v2s.inputs["Decimals"].default_value = 0
    L.new(f2i.outputs[0], v2s.inputs["Value"])
    pc = N.new("FunctionNodeInputString")
    pc.string = "%"
    j = N.new("GeometryNodeStringJoin")
    L.new(v2s.outputs[0], j.inputs["Strings"])
    L.new(pc.outputs[0], j.inputs["Strings"])  # "%99" (Türkçe yazım)
    one = N.new("ShaderNodeValue")
    one.outputs[0].default_value = 0.0  # sola hizalı (sayı büyüdükçe kaymasın)
    finish(ng2, j.outputs[0], j.outputs[0], gi.outputs["Boyut"], gi.outputs["Malzeme"],
           one.outputs[0], font("InterDisplay-Light.otf"), gi, go)
    return ng, ng2


def gn_inputs(ng):
    return {s.name: s.identifier for s in ng.interface.items_tree
            if getattr(s, "in_out", None) == "INPUT"}


def type_obj(name, body, size, mat, parent, loc, center=1.0, coll=None):
    me = bpy.data.meshes.new(name)
    o = bpy.data.objects.new(name, me)
    link(o, coll)
    o.parent = parent
    o.location = loc
    mod = o.modifiers.new("GN", "NODES")
    mod.node_group = NG_TYPE
    ids = gn_inputs(NG_TYPE)
    gn_set(mod, ids["Metin"], body)
    gn_set(mod, ids["Boyut"], size)
    gn_set(mod, ids["Ortala"], center)
    gn_set(mod, ids["Malzeme"], mat)
    gn_set(mod, ids["Karakter"], 0.0)
    o.color = (1, 1, 1, 1)
    return o, mod, ids


def type_on(o, mod, ids, t0, cps=14.0, n=None):
    """daktilo: t0'dan itibaren saniyede cps karakter"""
    body = gn_get(mod, ids["Metin"])
    n = n or len(body)
    kf_mod(o, mod, ids["Karakter"], t0, 0.0, "LINEAR")
    kf_mod(o, mod, ids["Karakter"], t0 + n / cps, float(n) + 0.01, "LINEAR")
    return t0 + n / cps


def blink(o, mod, ids, t0, t1, period=0.5, on=True):
    t = t0
    state = on
    while t < t1:
        kf_mod(o, mod, ids["İmleç"], t, 1.0 if state else 0.0, "CONSTANT")
        state = not state
        t += period / 2
    kf_mod(o, mod, ids["İmleç"], t1, 0.0, "CONSTANT")


# =========================================================================== SAHNE KURULUMU
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.name = "BUYU_BURADA"
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 64
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 12
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 4
    sc.cycles.transmission_bounces = 10
    sc.cycles.transparent_max_bounces = 24
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.blur_glossy = 1.0
    sc.render.resolution_x, sc.render.resolution_y = RES
    sc.render.fps = FPS
    sc.frame_start = 1
    sc.frame_end = F(DURATION) - 1
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.film_transparent = False
    try:
        sc.render.compositor_device = "CPU"  # GPU'suz makinelerde de çalışsın
    except Exception:
        pass
    return sc


def build():
    global NG_TYPE, NG_COUNT
    sc = reset()
    NG_TYPE, NG_COUNT = build_text_gn()

    C_HUD = collection("HUD_Yazilar")
    C_S2 = collection("S2_Baloncuklar")
    C_S3 = collection("S3_Is_Akisi")
    C_MOS = collection("S3_Yuzler")
    C_FIELD = collection("Baloncuk_Alani")
    C_S5 = collection("S5_Final")
    C_LIGHT = collection("Isiklar")

    # ---------------- malzemeler
    M_WHITE = mat_emit("Yazi_Beyaz", WHITE, 2.2)
    M_WHITE_DIM = mat_emit("Yazi_Gri", (0.75, 0.82, 0.85, 1), 1.0)
    M_COPPER = mat_emit("Yazi_Bakir", COPPER_SOFT, 3.0)
    M_TEAL = mat_emit("Yazi_Turkuaz", TEAL_LIGHT, 3.0)
    M_ALERT = mat_emit("Yazi_Uyari", ALERT, 3.5)
    M_RED = mat_emit("Glitch_Kirmizi", (1, 0.1, 0.05, 1), 3)
    M_CYAN = mat_emit("Glitch_Camgobegi", (0.1, 0.9, 1, 1), 3)
    M_LINE = mat_emit("Cizgi_Bakir", COPPER, 4.0)
    M_FADER = mat_emit("Fader", (0, 0, 0, 1), 1.0)
    M_FLASH = mat_emit("Flas", (1.0, 0.78, 0.6, 1), 12.0)
    M_GLASS = mat_glass("Cam_Baloncuk")
    M_GLASS_WARM = mat_glass("Cam_Sicak", tint=(1, 0.93, 0.88, 1), film=520, rim=(1, 0.6, 0.35, 1))
    M_MOL_A = mat_emit("Molekul_Bakir", (1.0, 0.36, 0.08, 1), 1.3)
    M_MOL_B = mat_emit("Molekul_Turkuaz", (0.05, 0.62, 0.85, 1), 1.0)
    M_COPPER_METAL = mat_metal("Bakir_Metal", (0.95, 0.40, 0.16, 1), 0.2, emit=0.75)

    # ---------------- kamera + HUD
    cam_d = bpy.data.cameras.new("CAM")
    cam_d.lens = 35
    cam_d.sensor_width = 36
    cam_d.clip_start = 0.05
    cam_d.clip_end = 1000
    cam = link(bpy.data.objects.new("CAM", cam_d))
    sc.camera = cam
    HUD = 2.5  # HUD düzleminin kameraya uzaklığı
    hud_w = 36 / 35 * HUD  # görünür genişlik
    hud_h = hud_w * 9 / 16

    def hud_text(name, body, size, mat, x=0.0, y=0.0, fnt="InterDisplay-Bold.otf", align="CENTER", spacing=1.0):
        return text_obj(name, body, size, mat, C_HUD, fnt=fnt, align=align, parent=cam,
                        loc=(x, y, -HUD), spacing=spacing)

    # fader (siyah) ve flaş düzlemleri
    def hud_plane(name, mat, dist, z=0.0):
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0)
        o = mesh_obj(name, bm, mat, C_HUD)
        o.parent = cam
        o.location = (0, 0, -dist)
        o.scale = (36 / 35 * dist * 0.6, 36 / 35 * dist * 0.6 * 9 / 16 + 0.01, 1)
        o.color = (1, 1, 1, 0)
        return o

    fader = hud_plane("Fader_Siyah", M_FADER, 0.3)
    flash = hud_plane("Flas_Bakir", M_FLASH, 0.31)

    # arka plan gradyanı (stil: koyu petrol -> turkuaz, sol altta turuncu parıltı)
    M_BG = bpy.data.materials.new("Arkaplan_Gradyan")
    nt, out = _nodes(M_BG)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs[0])
    base = nt.nodes.new("ShaderNodeValToRGB")
    base.color_ramp.elements[0].color = (0.004, 0.03, 0.04, 1)
    base.color_ramp.elements[1].color = (0.03, 0.30, 0.34, 1)
    base.color_ramp.elements[0].position = 0.15
    nt.links.new(sep.outputs["X"], base.inputs[0])
    # turuncu leke
    vm = nt.nodes.new("ShaderNodeVectorMath")
    vm.operation = "DISTANCE"
    vm.inputs[1].default_value = (0.24, 0.30, 0)
    sc_uv = nt.nodes.new("ShaderNodeMapping")
    sc_uv.inputs["Scale"].default_value = (1.0, 0.5625, 1)
    nt.links.new(tc.outputs["UV"], sc_uv.inputs[0])
    vm.inputs[1].default_value = (0.24, 0.30 * 0.5625, 0)
    nt.links.new(sc_uv.outputs[0], vm.inputs[0])
    blob = nt.nodes.new("ShaderNodeMapRange")
    blob.inputs["From Min"].default_value = 0.42
    blob.inputs["From Max"].default_value = 0.0
    nt.links.new(vm.outputs["Value"], blob.inputs["Value"])
    smooth = nt.nodes.new("ShaderNodeMath")
    smooth.operation = "POWER"
    smooth.inputs[1].default_value = 1.6
    nt.links.new(blob.outputs[0], smooth.inputs[0])
    orange = nt.nodes.new("ShaderNodeValToRGB")
    orange.color_ramp.elements[0].color = (0.55, 0.10, 0.02, 1)
    orange.color_ramp.elements[1].color = (1.0, 0.50, 0.12, 1)
    nt.links.new(smooth.outputs[0], orange.inputs[0])
    mixc = nt.nodes.new("ShaderNodeMix")
    mixc.data_type = "RGBA"
    nt.links.new(smooth.outputs[0], mixc.inputs["Factor"])
    nt.links.new(base.outputs["Color"], mixc.inputs["A"])
    nt.links.new(orange.outputs["Color"], mixc.inputs["B"])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(mixc.outputs["Result"], em.inputs["Color"])
    em.inputs["Strength"].default_value = 0.0
    BG_STRENGTH = em.inputs["Strength"]
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bg = mesh_obj("Arkaplan", bm, M_BG)
    bg.data.uv_layers.new(name="UVMap")
    for poly in bg.data.polygons:
        for li in poly.loop_indices:
            co = bg.data.vertices[bg.data.loops[li].vertex_index].co
            bg.data.uv_layers[0].data[li].uv = (co.x + 0.5, co.y + 0.5)
    bg.parent = cam
    bg.location = (0, 0, -150)
    bg.scale = (36 / 35 * 150 * 1.15, 36 / 35 * 150 * 9 / 16 * 1.15, 1)
    bg.visible_shadow = False

    def bg(sec, v, interp="BEZIER"):
        kf(BG_STRENGTH, "default_value", sec, v, interp)

    # dünya: cam yansımaları için hafif ortam
    world = bpy.data.worlds.new("Dunya")
    sc.world = world
    wn = world.node_tree
    wb = wn.nodes.get("Background") or wn.nodes.new("ShaderNodeBackground")
    wb.inputs["Color"].default_value = (0.02, 0.07, 0.08, 1)
    wb.inputs["Strength"].default_value = 0.0
    W_STRENGTH = wb.inputs["Strength"]
    wo = wn.nodes.get("World Output") or wn.nodes.new("ShaderNodeOutputWorld")
    wn.links.new(wb.outputs[0], wo.inputs["Surface"])
    # kamera ışınlarında dünya görünmesin (arka plan düzlemi var)
    try:
        world.cycles_visibility.camera = False
    except AttributeError:
        pass

    def world_light(sec, v):
        kf(W_STRENGTH, "default_value", sec, v)

    # ışıklar (kameraya bağlı -> camda tutarlı parlamalar)
    def area(name, loc, rot, size, color, power):
        ld = bpy.data.lights.new(name, "AREA")
        ld.shape = "DISK"
        ld.size = size
        ld.color = color[:3]
        ld.energy = power
        o = link(bpy.data.objects.new(name, ld), C_LIGHT)
        o.parent = cam
        o.location = loc
        o.rotation_euler = Euler([math.radians(a) for a in rot])
        ld.use_shadow = False
        return o, ld

    key_l, key_d = area("Isik_Anahtar_Sicak", (-6, 5, 2), (-40, -50, 0), 6, (1, 0.75, 0.55), 0)
    rim_l, rim_d = area("Isik_Kenar_Turkuaz", (7, -2, -3), (20, 60, 0), 5, (0.4, 0.9, 1.0), 0)

    def lights(sec, k, r):
        kf(key_d, "energy", sec, k)
        kf(rim_d, "energy", sec, r)

    # =================================================================== SAHNE 1
    cam.location = (0, -12, 0)
    cam.rotation_euler = (math.radians(90), 0, 0)
    kf(cam, "location", 0)
    kf(cam, "rotation_euler", 0)
    # yavaş itme
    kf(cam, "location", T["s1_end"] + 3, (0, -11.2, 0))

    window(fader, DURATION + 10)  # yedek siyah perde (varsayılan kapalı)
    bg(0, 0.0)
    world_light(0, 0.0)
    lights(0, 0, 0)
    kf(flash, "color", 0, (1, 1, 1, 0), index=3)
    window(flash, 0)

    # "2027 BAŞLATILIYOR..."
    t1, m1, id1 = type_obj("S1_Baslatiliyor", "2027 BAŞLATILIYOR...", 0.105, M_WHITE, cam, (0, 0.17, -HUD),
                           coll=C_HUD)
    window(t1, T["type1"] - 0.1, T["fail"])
    blink(t1, m1, id1, 0.0, T["type1"], 0.6)
    t_end = type_on(t1, m1, id1, T["type1"], cps=9.0)
    kf_mod(t1, m1, id1["İmleç"], t_end, 1.0, "CONSTANT")
    blink(t1, m1, id1, T["freeze"] + 0.4, T["fail"] - 0.1, 0.7)
    alpha(t1, T["fail"] - 0.25, 1.0)
    alpha(t1, T["fail"] - 0.05, 0.0)

    # küçük sistem satırı
    sys_l = hud_text("S1_Sistem", "ECZACIBAŞI SAĞLIK  ·  SİSTEM v2027", 0.028, M_WHITE_DIM, 0, -0.5,
                     fnt="Inter-Medium.otf", spacing=1.25)
    fade(sys_l, T["bar_in"] + 0.3, T["fail"], 0.8, 0.2, a=0.6)

    # ---------------- ilerleme çubuğu (cam tüp + bakır sıvı)
    BAR_L = 1.25
    BAR_R = 0.032
    bar = bpy.data.objects.new("Bar", None)
    link(bar, C_HUD)
    bar.parent = cam
    bar.location = (0, -0.06, -HUD)
    M_TUBE = mat_glass("Bar_Cam", film=300, rim=(0.7, 0.9, 1.0, 1), rim_strength=1.4, ior=1.25)
    tube = mesh_obj("Bar_Tup", capsule_bm(BAR_L, BAR_R), M_TUBE, C_HUD)
    tube.parent = bar
    tube.color = (1, 1, 1, 1)
    # sıvı: nesne-uzayı X < dolum -> ışık
    M_LIQ = bpy.data.materials.new("Bar_Sivi")
    nt, out = _nodes(M_LIQ)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sp = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sp.inputs[0])
    fillv = nt.nodes.new("ShaderNodeValue")
    fillv.label = "DOLUM"
    fillv.outputs[0].default_value = 0.0
    tomap = nt.nodes.new("ShaderNodeMapRange")  # yüzde -> nesne X
    tomap.inputs["From Min"].default_value = 0
    tomap.inputs["From Max"].default_value = 100
    tomap.inputs["To Min"].default_value = -BAR_L / 2 - BAR_R
    tomap.inputs["To Max"].default_value = BAR_L / 2 + BAR_R
    nt.links.new(fillv.outputs[0], tomap.inputs["Value"])
    diff = nt.nodes.new("ShaderNodeMath")
    diff.operation = "SUBTRACT"
    nt.links.new(tomap.outputs[0], diff.inputs[0])
    nt.links.new(sp.outputs["X"], diff.inputs[1])
    mask = nt.nodes.new("ShaderNodeMapRange")
    mask.inputs["From Min"].default_value = 0.0
    mask.inputs["From Max"].default_value = 0.004
    nt.links.new(diff.outputs[0], mask.inputs["Value"])
    edge = nt.nodes.new("ShaderNodeMapRange")  # menisküs parlaması
    edge.inputs["From Min"].default_value = 0.06
    edge.inputs["From Max"].default_value = 0.0
    edge.inputs["To Min"].default_value = 1.0
    edge.inputs["To Max"].default_value = 5.0
    nt.links.new(diff.outputs[0], edge.inputs["Value"])
    grad = nt.nodes.new("ShaderNodeValToRGB")
    grad.color_ramp.elements[0].color = (0.85, 0.22, 0.05, 1)
    grad.color_ramp.elements[1].color = (1.0, 0.62, 0.25, 1)
    nt.links.new(tomap.outputs[0], grad.inputs[0])
    xn = nt.nodes.new("ShaderNodeMapRange")
    xn.inputs["From Min"].default_value = -BAR_L / 2
    xn.inputs["From Max"].default_value = BAR_L / 2
    nt.links.new(sp.outputs["X"], xn.inputs["Value"])
    nt.links.new(xn.outputs[0], grad.inputs[0])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(grad.outputs["Color"], em.inputs["Color"])
    boost = nt.nodes.new("ShaderNodeValue")
    boost.label = "PARLAKLIK"
    boost.outputs[0].default_value = 3.0
    mm = nt.nodes.new("ShaderNodeMath")
    mm.operation = "MULTIPLY"
    nt.links.new(edge.outputs[0], mm.inputs[0])
    nt.links.new(boost.outputs[0], mm.inputs[1])
    nt.links.new(mm.outputs[0], em.inputs["Strength"])
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    am = nt.nodes.new("ShaderNodeMath")
    am.operation = "MULTIPLY"
    nt.links.new(mask.outputs[0], am.inputs[0])
    nt.links.new(oi.outputs["Alpha"], am.inputs[1])
    trn = nt.nodes.new("ShaderNodeBsdfTransparent")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(am.outputs[0], mx.inputs["Fac"])
    nt.links.new(trn.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs["Surface"])
    liq = mesh_obj("Bar_Sivi", capsule_bm(BAR_L, BAR_R * 0.62), M_LIQ, C_HUD)
    liq.parent = bar
    liq.color = (1, 1, 1, 1)
    FILL = fillv.outputs[0]
    BOOST = boost.outputs[0]

    # yüzde sayacı
    cnt = bpy.data.objects.new("Bar_Sayac", bpy.data.meshes.new("Bar_Sayac"))
    link(cnt, C_HUD)
    cnt.parent = bar
    cnt.location = (BAR_L / 2 - 0.02, 0.085, 0)
    cmod = cnt.modifiers.new("GN", "NODES")
    cmod.node_group = NG_COUNT
    cid = gn_inputs(NG_COUNT)
    gn_set(cmod, cid["Boyut"], 0.07)
    gn_set(cmod, cid["Malzeme"], M_WHITE)
    cnt.color = (1, 1, 1, 1)
    # sayaç sağa hizalı görünsün diye solundan başlat: ~%99 genişliği
    cnt.location = (BAR_L / 2 - 0.17, 0.075, 0)

    def progress(sec, pct, interp="BEZIER"):
        kf(FILL, "default_value", sec, pct, interp)
        kf_mod(cnt, cmod, cid["Yüzde"], sec, pct + 0.0001, interp)

    # Bar görünürlüğü: S1 (bar_in..fail) + S4/S5 (bar2_in..hazir+0.6)
    def bar_show(t0, t1):
        for o in (tube, liq, cnt):
            for path in ("hide_render", "hide_viewport"):
                pass
        kf(bar, "scale", t0, (0.001, 1, 1))
        kf(bar, "scale", t0 + 0.6, (1, 1, 1))
        kf(bar, "scale", t1 - 0.4, (1, 1, 1))
        kf(bar, "scale", t1, (0.001, 1, 1))

    for o in (tube, liq, cnt):
        kf(o, "hide_render", 0, True, "CONSTANT")
        kf(o, "hide_render", T["bar_in"] - 0.05, False, "CONSTANT")
        kf(o, "hide_render", T["fail"] + 0.05, True, "CONSTANT")
        kf(o, "hide_render", T["bar2_in"] - 0.05, False, "CONSTANT")
        kf(o, "hide_render", T["hazir"] + 0.7, True, "CONSTANT")
    kf(bar, "scale", 0, (0.001, 1, 1))
    bar_show(T["bar_in"], T["fail"])
    bar_show(T["bar2_in"], T["hazir"] + 0.6)

    progress(0, 0)
    for s, p in PROGRESS_1:
        progress(s, p, "BEZIER" if p < 99 else "CONSTANT")
    kf(BOOST, "default_value", T["bar_start"], 3.0)
    kf(BOOST, "default_value", T["freeze"], 4.0)
    kf(BOOST, "default_value", T["freeze"] + 0.15, 1.4, "CONSTANT")  # müzik kesilince donuk
    # S1 donma: küçük titreme
    for i in range(6):
        s = T["freeze"] + i * 0.06
        kf(bar, "location", s, (rnd.uniform(-0.006, 0.006), -0.06 + rnd.uniform(-0.004, 0.004), -HUD), "CONSTANT")
    kf(bar, "location", T["freeze"] + 0.4, (0, -0.06, -HUD), "CONSTANT")

    # =================================================================== SAHNE 2
    fail_txt = hud_text("S2_Basarisiz", "BAŞLATMA TAMAMLANAMADI.", 0.11, M_ALERT, 0, 0.05)
    fail_r = hud_text("S2_Basarisiz_R", "BAŞLATMA TAMAMLANAMADI.", 0.11, M_RED, 0, 0.05)
    fail_c = hud_text("S2_Basarisiz_C", "BAŞLATMA TAMAMLANAMADI.", 0.11, M_CYAN, 0, 0.05)
    fade(fail_txt, T["fail"], T["eksik"] - 0.1, 0.05, 0.35)
    # glitch (RGB ayrışması) patlamaları
    for o, sgn in ((fail_r, 1), (fail_c, -1)):
        window(o, T["fail"], T["eksik"])
        o.color = (1, 1, 1, 0)
        for burst in (T["fail"], T["fail"] + 1.3, T["fail"] + 2.6):
            for k in range(7):
                s = burst + k * 0.05
                kf(o, "location", s, (sgn * rnd.uniform(0.004, 0.03), 0.05 + rnd.uniform(-0.01, 0.01), -HUD - 0.001),
                   "CONSTANT")
                alpha(o, s, rnd.choice([0, 0.5, 0.8]), "CONSTANT")
            alpha(o, burst + 0.36, 0.0, "CONSTANT")
    for k in range(10):  # ana yazı titremesi
        s = T["fail"] + k * 0.045
        kf(fail_txt, "location", s, (rnd.uniform(-0.02, 0.02), 0.05, -HUD), "CONSTANT")
    kf(fail_txt, "location", T["fail"] + 0.5, (0, 0.05, -HUD), "CONSTANT")
    kf(fail_txt, "location", T["fail"] + 1.3, (0.015, 0.05, -HUD), "CONSTANT")
    kf(fail_txt, "location", T["fail"] + 1.4, (0, 0.05, -HUD), "CONSTANT")

    sub_err = hud_text("S2_Hata", "HATA 2027-01  ·  KRİTİK BİLEŞEN BULUNAMADI", 0.026, M_ALERT, 0, -0.08,
                       fnt="Inter-Medium.otf", spacing=1.25)
    fade(sub_err, T["fail"] + 0.7, T["eksik"] - 0.1, 0.3, 0.35, a=0.75)

    eksik = hud_text("S2_Eksik", "EKSİK BİR ŞEY VAR.", 0.13, M_WHITE, 0, 0.02)
    fade(eksik, T["eksik"], T["scan"] + 0.4, 0.6, 0.5)
    kf(eksik, "scale", T["eksik"], (0.94, 0.94, 0.94))
    kf(eksik, "scale", T["scan"] + 0.4, (1.04, 1.04, 1.04))

    # tarama çizgisi + "TARANIYOR..."
    M_SCAN = mat_emit("Tarama", TEAL_LIGHT, 6)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    scan = mesh_obj("S2_Tarama", bm, M_SCAN, C_HUD)
    scan.parent = cam
    scan.scale = (hud_w, 0.004, 1)
    window(scan, T["scan"], T["check0"] + 0.2)
    scan.color = (1, 1, 1, 0.9)
    for i, (a, b) in enumerate(((T["scan"], T["scan"] + 0.8), (T["scan"] + 0.85, T["scan"] + 1.6))):
        kf(scan, "location", a, (0, hud_h / 2, -HUD + 0.01), "LINEAR")
        kf(scan, "location", b, (0, -hud_h / 2, -HUD + 0.01), "LINEAR")
    tr_o, tr_m, tr_i = type_obj("S2_Taraniyor", "SİSTEM EKSİK PARÇAYI ARIYOR...", 0.032, M_TEAL, cam,
                                (0, -0.3, -HUD), coll=C_HUD)
    window(tr_o, T["scan"], T["check0"])
    type_on(tr_o, tr_m, tr_i, T["scan"] + 0.1, cps=22)
    alpha(tr_o, T["check0"] - 0.3, 1)
    alpha(tr_o, T["check0"] - 0.05, 0)

    # kontrol listesi (sol sütun) + 3B baloncuklar (sağ)
    items = ["TEKNOLOJİ", "ALTYAPI", "BİLGİ BİRİKİMİ", "HEDEFLER"]
    x0 = -hud_w / 2 + 0.22
    y_top = 0.30
    dy = 0.115
    # S2 baloncukları dünya uzayında, kameranın sağında
    bub_pos = [(1.3, -2.0, 1.3), (3.6, -0.5, 1.05), (1.0, 1.0, -1.35), (3.9, 0.5, -1.6)]
    bub_r = [0.85, 0.7, 0.75, 0.65]
    mol_meshes = [molecule_mesh(f"Molekul_{i}", 70, 1.0, 100 + i, [M_MOL_A, M_MOL_B]) for i in range(6)]
    s2_bubbles = []
    for i, name in enumerate(items):
        t = T["check0"] + i * T["check_dt"]
        y = y_top - i * dy
        chk = hud_text(f"S2_Tik_{i}", "✓", 0.07, M_TEAL, x0, y, fnt="DejaVuSans-Bold.ttf", align="LEFT")
        lbl = hud_text(f"S2_Madde_{i}", name, 0.062, M_WHITE, x0 + 0.1, y, align="LEFT", spacing=1.08)
        fade(lbl, t, T["dive"] + 0.6, 0.35, 0.6)
        fade(chk, t + 0.25, T["dive"] + 0.6, 0.1, 0.6)
        kf(lbl, "location", t, (x0 + 0.06, y, -HUD))
        kf(lbl, "location", t + 0.4, (x0 + 0.1, y, -HUD))
        kf(chk, "scale", t + 0.25, (2.0, 2.0, 2.0))
        kf(chk, "scale", t + 0.45, (1, 1, 1))
        # baloncuk + içi parlayan mikro dünya
        px, py, pz = bub_pos[i]
        b = sphere_obj(f"S2_Baloncuk_{i}", bub_r[i], M_GLASS, C_S2)
        b.location = (px, py, pz)
        b.color = (1, 1, 1, 1)
        mol = bpy.data.objects.new(f"S2_Ic_{i}", mol_meshes[i])
        link(mol, C_S2)
        mol.parent = b
        mol.scale = (bub_r[i] * 0.78,) * 3
        mol.color = (1, 1, 1, 1)
        kf(mol, "color", T["check0"] - 1, (0.15, 0.15, 0.15, 0.25))
        kf(mol, "color", t + 0.2, (0.15, 0.15, 0.15, 0.25))
        kf(mol, "color", t + 0.6, (1.0, 1.0, 1.0, 1.0))
        kf(b, "scale", t + 0.2, (1, 1, 1))
        kf(b, "scale", t + 0.4, (1.08, 1.08, 1.08))
        kf(b, "scale", t + 0.8, (1, 1, 1))
        kf(b, "rotation_euler", T["fail"], (0, 0, 0))
        kf(b, "rotation_euler", T["s2_end"], (0.3, 0.2, 1.4))
        for o in (b, mol):
            fade(o, T["scan"] + 0.5 + i * 0.15, T["s2_end"] + 0.1, 1.2, 0.2)
        s2_bubbles.append(b)
    # süzülme
    for i, b in enumerate(s2_bubbles):
        p = Vector(bub_pos[i])
        for k in range(5):
            s = T["scan"] + k * 3.2
            kf(b, "location", s, p + Vector((0, 0, 0.12 * math.sin(k * 1.7 + i))))

    # 5. baloncuk: İNSAN — boş, bakır nabız
    HB = Vector((2.4, 2.4, 0.15))
    M_HUMAN = mat_glass("Cam_Insan", tint=(1, 0.95, 0.9, 1), film=560, rim=(1.0, 0.55, 0.25, 1), rim_strength=1.0)
    hb = sphere_obj("S2_Baloncuk_INSAN", 1.45, M_HUMAN, C_S2, seg=64, rings=32)
    hb.location = HB
    hb.color = (1, 1, 1, 1)
    fade(hb, T["wait"] - 0.8, T["s2_end"] + 0.2, 1.0, 0.2)
    rim_sock = [n for n in M_HUMAN.node_tree.nodes if n.label == "RIM"][0].inputs[1]
    kf(rim_sock, "default_value", T["wait"] - 0.8, 0.2)
    for k in range(6):  # nabız
        s = T["wait"] + k * 0.75
        kf(rim_sock, "default_value", s, 2.6)
        kf(rim_sock, "default_value", s + 0.38, 0.6)
    kf(rim_sock, "default_value", T["dive"] + 1.5, 6.0)
    # içte bekleyen tek ışık (insan kıvılcımı)
    M_SPARK = mat_emit("Kivilcim", (1.0, 0.6, 0.3, 1), 25)
    spark = sphere_obj("S2_Kivilcim", 0.06, M_SPARK, C_S2, 16, 8)
    spark.location = HB
    fade(spark, T["wait"] + 0.5, T["s2_end"] + 0.2, 0.8, 0.2)
    for k in range(8):
        s = T["wait"] + 0.5 + k * 0.75
        kf(spark, "scale", s, (1, 1, 1))
        kf(spark, "scale", s + 0.35, (1.9, 1.9, 1.9))

    bekl, bm_, bi_ = type_obj("S2_Bekleniyor", "İNSAN KATILIMI BEKLENİYOR...", 0.058, M_COPPER, cam,
                              (x0, y_top - 4 * dy - 0.06, -HUD), center=0.0, coll=C_HUD)
    window(bekl, T["wait"], T["dive"] + 0.8)
    e = type_on(bekl, bm_, bi_, T["wait"], cps=16)
    blink(bekl, bm_, bi_, e, T["dive"] + 0.6, 0.6)
    alpha(bekl, T["dive"] + 0.2, 1)
    alpha(bekl, T["dive"] + 0.7, 0)
    for k in range(5):  # nefes alan parlaklık
        s = e + k * 0.75
        kf(bekl, "color", s, (1, 1, 1, 1))
        kf(bekl, "color", s + 0.38, (0.55, 0.55, 0.55, 1))

    # kamera insana dalış
    cam_dive_start = Vector((0, -11.2, 0))
    kf(cam, "location", T["dive"], cam_dive_start)
    kf(cam, "rotation_euler", T["dive"], (math.radians(90), 0, 0))
    look = (HB - cam_dive_start)
    kf(cam, "rotation_euler", T["s2_end"] - 0.2, (math.radians(90), 0, math.atan2(-look.x, look.y)))
    kf(cam, "location", T["s2_end"] - 0.1, HB + Vector((0, -0.4, 0)))
    kf(flash, "color", T["s2_end"] - 1.0, (1, 1, 1, 0), index=3)
    kf(flash, "color", T["s2_end"] - 0.05, (1, 1, 1, 1), index=3)
    kf(flash, "color", T["s3"] + 0.9, (1, 1, 1, 0), index=3)
    lights(T["fail"], 0, 0)
    lights(T["scan"] + 0.5, 30, 20)
    world_light(T["scan"], 0.0)
    world_light(T["check0"], 0.6)

    # =================================================================== SAHNE 3
    Y3 = 300.0
    step_names = [("01_laboratuvar", "01", "AR-GE · LABORATUVAR"),
                  ("02_uretim", "02", "ÜRETİM"),
                  ("03_kalite_kontrol", "03", "KALİTE KONTROL"),
                  ("04_saha", "04", "SAHA"),
                  ("05_dijital_donusum", "05", "DİJİTAL DÖNÜŞÜM"),
                  ("06_merkez_ofis", "06", "MERKEZ OFİS")]
    PW, PH = 3.3, 3.3 * 9 / 16
    panels = []
    used_real = []
    M_FRAME = mat_emit("Panel_Cerceve", COPPER, 4.0)
    for i, (stem, num, cap) in enumerate(step_names):
        t_on = T["panel0"] + i * T["panel_dt"]
        path, real = find_media(stem)
        used_real.append((stem, real))
        mm_ = mat_media(f"Panel_{num}", path, t_on - 1.0, strength=1.0)
        side = 1  # panel her zaman kadrajın sağında, mesajlar solda (stil referansındaki gibi)
        zig = 1.6 if i % 2 == 0 else -1.6  # dünya içinde zikzak yol
        pos = Vector((zig + rnd.uniform(-0.3, 0.3), Y3 + i * 16, rnd.uniform(-0.6, 0.6)))
        p = rounded_rect_obj(f"S3_Panel_{num}", PW, PH, 0.12, mm_, C_S3)
        p.location = pos
        p.rotation_euler = (0, 0, math.radians(-side * 6))
        p.color = (1, 1, 1, 1)
        fr = rounded_rect_obj(f"S3_Cerceve_{num}", PW + 0.05, PH + 0.05, 0.14, M_FRAME, C_S3)
        fr.parent = p
        fr.location = (0, 0.01, 0)
        fr.color = (1, 1, 1, 0.9)
        capt = text_obj(f"S3_Etiket_{num}", f"{num}  ·  {cap}", 0.12, M_COPPER, C_S3, fnt="Inter-SemiBold.otf",
                        align="LEFT", parent=p, loc=(-PW / 2, -0.02, PH / 2 + 0.14), spacing=1.2)
        capt.rotation_euler = (math.radians(90), 0, 0)
        t_off = t_on + T["panel_dt"] + 0.5 if i < len(step_names) - 1 else T["mosaic"] - 0.4
        for o in (p, fr, capt):
            fade(o, t_on - 1.6, t_off, 1.0, 1.0, a=(0.9 if o is fr else 1.0))
        panels.append((p, pos, side, t_on))

    # akış çizgisi (panelleri birbirine bağlar, ilerledikçe çizilir)
    cu = bpy.data.curves.new("Akis", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.016
    cu.bevel_resolution = 4
    cu.resolution_u = 24
    spl = cu.splines.new("BEZIER")
    pts = [panels[0][1] + Vector((-PW * 0.9, -6, -1.4))]
    for i, (p, pos, side, t_on) in enumerate(panels):
        pts.append(pos + Vector((-PW * 0.5, 0.4, -PH * 0.35)))
        pts.append(pos + Vector((PW * 0.5, 0.4, PH * 0.3)))
        if i < len(panels) - 1:  # paneller arası: kameranın altından ve arkasından dolaş
            nxt = panels[i + 1][1]
            pts.append(pos + Vector((PW * 0.9, 3.0, -1.2)))
            pts.append(Vector(((pos.x + nxt.x) / 2 + 2.0, (pos.y + nxt.y) / 2, -3.6)))
            pts.append(nxt + Vector((-PW * 0.95, -2.5, -2.0)))
    spl.bezier_points.add(len(pts) - 1)
    for bp, co in zip(spl.bezier_points, pts):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cu.materials.append(M_LINE)
    flow = link(bpy.data.objects.new("S3_Akis_Cizgisi", cu), C_S3)
    flow.color = (1, 1, 1, 1)
    window(flow, T["s3"], T["mosaic"] + 2.5)
    kf(cu, "bevel_factor_end", T["s3"], 0.0)
    nseg = len(pts) - 1
    for i, (p, pos, side, t_on) in enumerate(panels):
        kf(cu, "bevel_factor_end", t_on + 0.6, min(1.0, (5 * i + 2) / nseg))
    alpha(flow, T["mosaic"] + 0.5, 1)
    alpha(flow, T["mosaic"] + 2.0, 0)

    # kamera yolu: her panelde yavaş itme, arada baloncuklar arasından hızlı geçiş
    cam_rot = (math.radians(90), 0, 0)
    first = panels[0]
    kf(cam, "location", T["s3"], first[1] + Vector((-first[2] * 1.05, -12, 0.6)), "BEZIER")
    kf(cam, "rotation_euler", T["s3"], cam_rot)
    for i, (p, pos, side, t_on) in enumerate(panels):
        hold0 = t_on + 0.3
        hold1 = t_on + T["panel_dt"] - 1.3
        c0 = pos + Vector((-side * 1.05, -6.0, 0.05))
        c1 = pos + Vector((-side * 0.95, -5.2, 0.0))
        kf(cam, "location", hold0, c0)
        kf(cam, "location", hold1, c1)
        kf(cam, "rotation_euler", hold0, (math.radians(90 - 1), 0, math.radians(side * 2.5)))
        kf(cam, "rotation_euler", hold1, (math.radians(90), 0, math.radians(side * 1.0)))

    # sol sütun mesajları
    words = [("BİLGİMİZLE.", 37.4, 43.6), ("EMEĞİMİZLE.", 44.2, 56.4), ("CESARETİMİZLE.", 57.0, 69.4),
             ("BİRLİKTE.", 70.0, 76.2)]
    for i, (w, a, b) in enumerate(words):
        # paneller dönüşümlü sağ/sol -> yazı ters tarafta
        panel_idx = min(5, int((a + 0.5 - T["panel0"]) / T["panel_dt"]))
        side = panels[panel_idx][2]
        xx = -side * (hud_w / 2 - 0.2)
        al = "LEFT" if side > 0 else "RIGHT"
        o = hud_text(f"S3_Mesaj_{i}", w, 0.12, M_WHITE, xx, 0.05, align=al, spacing=1.02)
        line = hud_text(f"S3_Mesaj_Cizgi_{i}", "—", 0.12, M_COPPER, xx, 0.2, align=al)
        fade(o, a, b, 0.6, 0.5)
        fade(line, a + 0.2, b, 0.6, 0.5)
        kf(o, "location", a, (xx - side * 0.05, 0.05, -HUD))
        kf(o, "location", b, (xx + side * 0.03, 0.05, -HUD))
        # panel tekrar değiştiğinde (EMEĞİMİZLE 2 panel sürer) taraf değişimi için yazıyı ortala
    # S3 ışık ve arka plan
    bg(T["s3"], 0.0)
    bg(T["s3"] + 1.2, 1.0)
    world_light(T["s3"] + 1, 1.2)
    lights(T["s3"] + 1, 120, 80)

    # baloncuk alanı (S3 boyunca, yol çevresinde)
    field = []
    path_pts = [cam_pt for cam_pt in [panels[0][1] + Vector((0, -12, 0))] + [pp[1] for pp in panels]]
    y_min, y_max = Y3 - 14, Y3 + 5 * 16 + 6
    tries = 0
    while len(field) < 90 and tries < 5000:
        tries += 1
        y = rnd.uniform(y_min, y_max)
        x = rnd.uniform(-9, 9)
        z = rnd.uniform(-5, 5)
        r = rnd.uniform(0.18, 1.1) * (1.4 if rnd.random() < 0.15 else 1)
        # kamera yolundan ve panellerden uzak dur
        ok = True
        for p, pos, side, t_on in panels:
            if abs(y - pos.y) < 1.2 + r and abs(x - pos.x) < PW / 2 + r + 0.2 and abs(z - pos.z) < PH / 2 + r + 0.2:
                ok = False
            # kamera koridoru (panel önü)
            if pos.y - 7 < y < pos.y - 0.5 and abs(x - (pos.x - side * 1.0)) < 1.0 + r and abs(z) < 1.0 + r:
                ok = False
        if not ok:
            continue
        b = sphere_obj(f"Alan_Baloncuk_{len(field):02d}", r, M_GLASS if rnd.random() < 0.6 else M_GLASS_WARM,
                       C_FIELD, 32, 16)
        b.location = (x, y, z)
        b.color = (1, 1, 1, 1)
        if rnd.random() < 0.55:
            mol = bpy.data.objects.new(f"Alan_Ic_{len(field):02d}", rnd.choice(mol_meshes))
            link(mol, C_FIELD)
            mol.parent = b
            mol.scale = (r * 0.8,) * 3
            mol.rotation_euler = (rnd.random() * 6, rnd.random() * 6, rnd.random() * 6)
            mol.color = (1, 1, 1, 1)
            window(mol, T["s3"] - 0.1, T["s4_end"])
        window(b, T["s3"] - 0.1, T["s4_end"])
        # yavaş süzülme
        kf(b, "location", T["s3"], (x, y, z))
        kf(b, "location", T["s4_end"], (x + rnd.uniform(-0.6, 0.6), y, z + rnd.uniform(0.2, 1.2)))
        field.append(b)

    # ---------------- yüzler mozaiği
    Ymos = Y3 + 5 * 16 + 22
    cols, rows = 5, 3
    gap = 2.05
    order = list(range(cols * rows))
    rnd.shuffle(order)
    M_RING = mat_emit("Yuz_Halka", COPPER_SOFT, 5)
    mos = []
    t = T["mosaic"] + 0.3
    dt = 0.55
    face_tiles = []
    face_rings = []
    for n, idx in enumerate(order):
        c, r_ = idx % cols, idx // cols
        pos = Vector(((c - (cols - 1) / 2) * gap, Ymos, ((rows - 1) / 2 - r_) * gap * 0.92))
        pos += Vector((rnd.uniform(-0.15, 0.15), rnd.uniform(-0.6, 0.6), rnd.uniform(-0.1, 0.1)))
        path, real = find_media(f"yuz_{idx + 1:02d}")
        used_real.append((f"yuz_{idx + 1:02d}", real))
        mm_ = mat_media(f"Yuz_{idx + 1:02d}", path, t)
        d = disc_obj(f"S3_Yuz_{idx + 1:02d}", 0.86, mm_, C_MOS)
        d.location = pos
        d.color = (1, 1, 1, 1)
        ring = ring_obj(f"S3_Yuz_Halka_{idx + 1:02d}", 0.88, 0.018, M_RING, C_MOS)
        ring.parent = d
        ring.color = (1, 1, 1, 1)
        gl = sphere_obj(f"S3_Yuz_Cam_{idx + 1:02d}", 0.93, M_GLASS, C_MOS, 32, 16)
        gl.parent = d
        gl.scale = (1, 0.35, 1)
        gl.location = (0, -0.05, 0)
        gl.color = (1, 1, 1, 1)
        for o in (d, ring, gl):
            fade(o, t, T["s4_end"] - 1, 0.25, 2.0)
        kf(d, "scale", t, (0.2, 0.2, 0.2))
        kf(d, "scale", t + 0.3, (1.06, 1.06, 1.06))
        kf(d, "scale", t + 0.45, (1, 1, 1))
        face_tiles.append(d)
        face_rings.append(ring)
        t += dt
        dt = max(0.07, dt * 0.78)  # giderek hızlanır
    mos_cam_far = Vector((0, Ymos - 13.5, 0))
    last = panels[-1]
    # son panelin üstünden süzülerek yüzlere geç
    kf(cam, "location", T["mosaic"] - 0.6, last[1] + Vector((-0.6, -4.0, 1.6)))
    kf(cam, "rotation_euler", T["mosaic"] - 0.6, (math.radians(86), 0, 0))
    kf(cam, "location", T["mosaic"] + 0.8, mos_cam_far + Vector((0, -6, 0.8)))
    kf(cam, "rotation_euler", T["mosaic"] + 0.8, (math.radians(88), 0, 0))
    kf(cam, "location", T["msg1"], mos_cam_far)
    kf(cam, "rotation_euler", T["msg1"], (math.radians(90), 0, 0))
    kf(cam, "location", T["s3_end"], mos_cam_far + Vector((0, 1.2, 0)))

    # yüzleri karart (mesajlar okunurken)
    for d in face_tiles + face_rings:
        kf(d, "color", T["msg1"] - 0.6, (1, 1, 1, 1))
        kf(d, "color", T["msg1"] + 0.8, (0.16, 0.16, 0.16, 1))
    bg(T["msg1"] - 0.6, 1.0)
    bg(T["msg1"] + 0.6, 0.55)

    m1 = hud_text("S3_Final_1", "GELECEĞİ TEKNOLOJİYLE MÜMKÜN KILIYORUZ.", 0.08, M_WHITE, 0, 0.1,
                  spacing=1.02)
    m2 = hud_text("S3_Final_2", "İNSANLA GERÇEĞE DÖNÜŞTÜRÜYORUZ.", 0.1, M_COPPER, 0, -0.08, spacing=1.02)
    fade(m1, T["msg1"], T["s3_end"] - 0.2, 0.8, 0.8)
    fade(m2, T["msg2"], T["s3_end"] - 0.2, 0.8, 0.8)
    kf(m2, "scale", T["msg2"], (0.96, 0.96, 0.96))
    kf(m2, "scale", T["s3_end"], (1.03, 1.03, 1.03))

    # =================================================================== SAHNE 4
    bg(T["s4"], 0.55)
    bg(T["s4"] + 2.5, 0.12)
    lights(T["s4"], 120, 80)
    lights(T["s4"] + 2.5, 40, 30)
    world_light(T["s4"] + 2.5, 0.4)
    for d in face_tiles + face_rings:
        kf(d, "color", T["s4"], (0.16, 0.16, 0.16, 1))
        kf(d, "color", T["s4"] + 2.5, (0.05, 0.05, 0.05, 1))
    kf(cam, "location", T["s4"] + 3, mos_cam_far + Vector((0, 0.5, 0.0)))
    kf(cam, "location", T["s4_end"], mos_cam_far + Vector((0, -1.5, 0.0)))
    kf(cam, "rotation_euler", T["s4_end"], (math.radians(90), 0, 0))
    progress(T["s4"], 99, "CONSTANT")
    kf(BOOST, "default_value", T["bar2_in"], 2.0)
    for k in range(int((T["s5"] - T["bar2_in"]) / 1.6)):
        s = T["bar2_in"] + 0.6 + k * 1.6
        kf(BOOST, "default_value", s, 2.0)
        kf(BOOST, "default_value", s + 0.8, 3.4)
    kf(BOOST, "default_value", T["s5"], 2.4)

    q = hud_text("S4_Hazir_Misiniz", "SİZ HAZIR MISINIZ?", 0.15, M_WHITE, 0, 0.12)
    fade(q, T["ready_q"], T["invite"] - 0.2, 0.9, 0.6)
    kf(q, "scale", T["ready_q"], (0.92, 0.92, 0.92))
    kf(q, "scale", T["invite"], (1.0, 1.0, 1.0))
    inv1 = hud_text("S4_Davet_1", "ÖYLEYSE,", 0.075, M_WHITE_DIM, 0, 0.24, fnt="InterDisplay-Light.otf",
                    spacing=1.15)
    inv2 = hud_text("S4_Davet_2", "2027'YE BİRLİKTE AYAĞA KALKALIM.", 0.105, M_COPPER, 0, 0.11, spacing=1.02)
    fade(inv1, T["invite"], T["hundred"] + 0.2, 0.7, 0.4)
    fade(inv2, T["invite"] + 0.5, T["hundred"] + 0.2, 0.9, 0.4)
    for k in range(7):  # davet: nefes alan parıltı
        s = T["invite"] + 1.5 + k * 1.6
        kf(inv2, "color", s, (1, 1, 1, 1))
        kf(inv2, "color", s + 0.8, (1.35, 1.35, 1.35, 1))

    # =================================================================== SAHNE 5
    progress(T["s5"] + 0.3, 99, "BEZIER")
    progress(T["hundred"], 100, "BEZIER")
    kf(BOOST, "default_value", T["hundred"] - 0.2, 3.0)
    kf(BOOST, "default_value", T["hundred"] + 0.15, 14.0)
    kf(BOOST, "default_value", T["hazir"] + 0.6, 5.0)
    kf(bar, "location", T["hundred"], (0, -0.06, -HUD))
    kf(bar, "location", T["hazir"] + 0.2, (0, -0.16, -HUD))

    hz = hud_text("S5_2027_Hazir", "2027 HAZIR.", 0.21, M_WHITE, 0, 0.05)
    fade(hz, T["hazir"], T["burst"] + 0.9, 0.35, 0.6)
    kf(hz, "scale", T["hazir"], (0.8, 0.8, 0.8))
    kf(hz, "scale", T["hazir"] + 0.5, (1.0, 1.0, 1.0))
    kf(hz, "scale", T["burst"] + 0.9, (1.6, 1.6, 1.6))
    bg(T["hundred"], 0.12)
    bg(T["hazir"] + 0.3, 0.6)

    # patlama: kameraya hücum eden baloncuk bulutu
    Y5 = 900.0
    burst = []
    cam_b0 = Vector((0, Y5 - 40, 0))
    for i in range(70):
        y = rnd.uniform(Y5 - 34, Y5 - 11)
        ang = rnd.uniform(0, 2 * math.pi)
        rad = rnd.uniform(0.6, 4.2)
        r = rnd.uniform(0.25, 1.0)
        b = sphere_obj(f"S5_Patlama_{i:02d}", r, M_GLASS_WARM if i % 3 else M_GLASS, C_S5, 32, 16)
        b.location = (rad * math.cos(ang), y, rad * math.sin(ang) * 0.6)
        b.color = (1, 1, 1, 1)
        if i % 2 == 0:
            mol = bpy.data.objects.new(f"S5_Patlama_Ic_{i:02d}", rnd.choice(mol_meshes))
            link(mol, C_S5)
            mol.parent = b
            mol.scale = (r * 0.8,) * 3
            mol.color = (1, 1, 1, 1)
            window(mol, T["burst"] - 0.2, T["end"] + 1)
        window(b, T["burst"] - 0.2, T["end"] + 1)
        burst.append(b)
    # kamera: davetten sonra flaşla patlama alanına geçiş
    kf(cam, "location", T["burst"] - 0.04, mos_cam_far + Vector((0, -1.4, 0)), "CONSTANT")
    kf(cam, "rotation_euler", T["burst"] - 0.04, (math.radians(90), 0, 0), "CONSTANT")
    kf(cam, "location", T["burst"], cam_b0, "BEZIER")
    kf(cam, "rotation_euler", T["burst"], (math.radians(90), 0, 0), "BEZIER")
    kf(cam, "location", T["flash"] + 0.3, Vector((0, Y5 - 9.5, 0)), "BEZIER")
    kf(cam, "rotation_euler", T["flash"] + 0.3, (math.radians(90), 0, math.radians(1.5)), "BEZIER")
    kf(cam, "location", T["end"], Vector((0, Y5 - 8.2, 0.05)))
    kf(cam, "rotation_euler", T["end"], (math.radians(90), 0, 0))
    kf(flash, "color", T["burst"] - 0.25, (1, 1, 1, 0), index=3)
    kf(flash, "color", T["burst"] - 0.04, (1, 1, 1, 0.9), index=3)
    kf(flash, "color", T["burst"] + 0.35, (1, 1, 1, 0), index=3)
    kf(flash, "color", T["flash"] - 0.2, (1, 1, 1, 0), index=3)
    kf(flash, "color", T["flash"] + 0.1, (1, 1, 1, 1), index=3)
    kf(flash, "color", T["buyu"] + 0.7, (1, 1, 1, 0), index=3)
    bg(T["burst"], 1.2)
    bg(T["buyu"], 1.1)
    bg(T["buyu"] + 2.0, 0.8)
    lights(T["burst"], 160, 110)
    world_light(T["burst"], 1.4)

    # BÜYÜ BURADA. — 3B bakır yazı + logo
    title = text_obj("S5_BUYU_BURADA", "BÜYÜ BURADA.", 1.0, M_COPPER_METAL, C_S5, fnt="InterDisplay-Black.otf",
                     extrude=0.09, bevel=0.012, spacing=1.02)
    title.data.bevel_resolution = 3
    title.location = (0, Y5, 0.45)
    title.rotation_euler = (math.radians(90), 0, 0)
    fade(title, T["buyu"] - 0.5, None, 0.2)
    kf(title, "scale", T["buyu"] - 0.5, (0.88, 0.88, 0.88))
    kf(title, "scale", T["end"], (1.0, 1.0, 1.0))
    # parlak kenar: yazının arkasında bakır hale
    halo = text_obj("S5_Hale", "BÜYÜ BURADA.", 1.0, mat_emit("Hale", (1, 0.42, 0.12, 1), 0.9), C_S5,
                    fnt="InterDisplay-Black.otf", spacing=1.02)
    halo.location = (0, Y5 + 0.25, 0.45)
    halo.rotation_euler = (math.radians(90), 0, 0)
    fade(halo, T["buyu"], None, 1.5, a=0.45)
    # ışık süpürmesi
    sw_d = bpy.data.lights.new("Isik_Supurme", "AREA")
    sw_d.size = 1.2
    sw_d.color = (1, 0.85, 0.7)
    sw = link(bpy.data.objects.new("Isik_Supurme", sw_d), C_LIGHT)
    sw.rotation_euler = (math.radians(90), 0, 0)
    kf(sw_d, "energy", 0, 0, "CONSTANT")
    kf(sw_d, "energy", T["buyu"], 220, "CONSTANT")
    kf(sw, "location", T["buyu"], (-8, Y5 - 2.5, 1.2), "LINEAR")
    kf(sw, "location", T["buyu"] + 3.5, (8, Y5 - 2.5, 1.2), "LINEAR")
    kf(sw, "location", T["end"] - 2, (8, Y5 - 2.5, 1.2), "LINEAR")
    kf(sw, "location", T["end"], (-2, Y5 - 2.5, 1.2), "LINEAR")

    logo_img = os.path.join(GEN, "logo_beyaz.png")
    lim = bpy.data.images.load(logo_img, check_existing=True)
    aspect = lim.size[0] / lim.size[1]
    M_LOGO = mat_media("Logo", logo_img, 0, strength=1.6)
    lw_ = 2.6
    logo = rounded_rect_obj("S5_Logo", lw_, lw_ / aspect, 0.0001, M_LOGO, C_S5)
    logo.location = (0, Y5 - 0.2, -1.05)
    fade(logo, T["buyu"] + 1.6, None, 1.2)
    kf(logo, "location", T["buyu"] + 1.6, (0, Y5 - 0.2, -1.2))
    kf(logo, "location", T["buyu"] + 3.0, (0, Y5 - 0.2, -1.05))
    tag = text_obj("S5_Etiket", "ECZACIBAŞI SAĞLIK  ·  2027", 0.16, M_WHITE_DIM, C_S5, fnt="Inter-Medium.otf",
                   spacing=1.3)
    tag.location = (0, Y5 - 0.2, -1.85)
    tag.rotation_euler = (math.radians(90), 0, 0)
    fade(tag, T["buyu"] + 2.6, None, 1.2, a=0.75)

    for i in range(16):
        side = -1 if i % 2 else 1
        x = side * rnd.uniform(5.0, 8.5)
        z = rnd.uniform(-3.2, 3.2)
        r = rnd.uniform(0.25, 0.9)
        b = sphere_obj(f"S5_Final_Baloncuk_{i:02d}", r, M_GLASS_WARM if i % 3 else M_GLASS, C_S5, 32, 16)
        b.location = (x, Y5 + rnd.uniform(-1, 4), z)
        b.color = (1, 1, 1, 1)
        if i % 2 == 0:
            mol = bpy.data.objects.new(f"S5_Final_Ic_{i:02d}", rnd.choice(mol_meshes))
            link(mol, C_S5)
            mol.parent = b
            mol.scale = (r * 0.8,) * 3
            mol.color = (1, 1, 1, 1)
            window(mol, T["flash"], T["end"] + 1)
        window(b, T["flash"], T["end"] + 1)
        burst.append(b)
    # final: yavaş süzülen baloncuklar (patlamadan kalanlar) — sahne sonuna kadar kayar
    for b in burst:
        p = Vector(b.location)
        kf(b, "location", T["flash"] + 0.3, p)
        kf(b, "location", T["end"], p + Vector((0, 0, rnd.uniform(0.2, 0.9))))


    # ---------------- kompozit: parıltı (bloom) + hafif vinyet
    try:
        build_compositor(sc)
    except Exception as e:  # sürüm farkı olursa sahneyi yine de kaydet
        print("Kompozit atlandı:", e)

    # ---------------- işaretleyiciler (operatör için)
    for name, s in [("S1 Başlatılıyor", T["s1"]), ("S1 Donma %99", T["freeze"]),
                    ("S2 Tamamlanamadı", T["fail"]), ("S2 İnsan bekleniyor", T["wait"]),
                    ("S3 İnsan+Teknoloji", T["s3"]), ("S3 Yüzler", T["mosaic"]),
                    ("S3 Final mesaj", T["msg1"]), ("S4 Davet / Dış ses", T["s4"]),
                    ("S4 Siz hazır mısınız", T["ready_q"]), ("S4 Ayağa kalkalım (10 sn)", T["invite"]),
                    ("S5 %100 (operatör tetik)", T["s5"]), ("S5 2027 HAZIR", T["hazir"]),
                    ("S5 BÜYÜ BURADA", T["buyu"])]:
        sc.timeline_markers.new(name, frame=F(s))

    # fontları .blend içine göm
    for f in bpy.data.fonts:
        try:
            f.pack()
        except Exception:
            pass

    print("\nGörüntü kaynakları:")
    for stem, real in used_real:
        print(f"  {stem:22s} {'GERÇEK' if real else 'yer tutucu'}")
    return sc


def build_compositor(sc):
    if hasattr(sc, "compositing_node_group"):
        ng = bpy.data.node_groups.new("Kompozit", "CompositorNodeTree")
        ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        sc.compositing_node_group = ng
        out = ng.nodes.new("NodeGroupOutput")
    else:
        sc.use_nodes = True
        ng = sc.node_tree
        ng.nodes.clear()
        out = ng.nodes.new("CompositorNodeComposite")
    rl = ng.nodes.new("CompositorNodeRLayers")
    gl = ng.nodes.new("CompositorNodeGlare")
    for k, v in (("Type", "Bloom"), ("Quality", "Medium")):
        try:
            gl.inputs[k].default_value = v
        except Exception:
            pass
    for k, v in (("Threshold", 0.8), ("Strength", 0.55), ("Size", 0.6), ("Saturation", 1.0)):
        if k in gl.inputs:
            try:
                gl.inputs[k].default_value = v
            except Exception:
                pass
    ng.links.new(rl.outputs["Image"], gl.inputs["Image"])
    # vinyet
    em = ng.nodes.new("CompositorNodeEllipseMask")
    for k, v in (("Size", (0.95, 0.95)),):
        try:
            em.inputs[k].default_value = v
        except Exception:
            pass
    bl = ng.nodes.new("CompositorNodeBlur")
    try:
        bl.inputs["Size"].default_value = (300, 300)
    except Exception:
        pass
    ng.links.new(em.outputs[0], bl.inputs[0])
    mr = ng.nodes.new("ShaderNodeMapRange") if False else None
    mix = ng.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.45
    ng.links.new(gl.outputs["Image"], mix.inputs["A"])
    ng.links.new(bl.outputs[0], mix.inputs["B"])
    ng.links.new(mix.outputs["Result"], out.inputs[0])


if __name__ == "__main__":
    build()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, relative_remap=True)
    print("Kaydedildi:", OUT_BLEND)
