"""buyu_burada.blend dosyasını render eder.

Örnekler
  # Tam kalite (1920x1080, PNG sekans):
  blender -b buyu_burada.blend -P render.py -- --out render/kare_
  # Hızlı önizleme (960x540, düşük örnek):
  python render.py --preview --out render/onizleme_
  # Belirli saniyelerden tek kareler:
  python render.py --preview --stills 3,10,16,25,40,80,110,128,140 --out render/kontrol_
  # Aralık (kare numarası):
  python render.py --start 1 --end 375 --out render/s1_

Seçenekler
  --scale 50        çözünürlük yüzdesi
  --samples 64      Cycles örnek sayısı
  --device GPU      (varsa) OPTIX/CUDA/HIP/METAL ile render
"""
import argparse
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 25

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
ap = argparse.ArgumentParser()
ap.add_argument("--blend", default=os.path.join(HERE, "buyu_burada.blend"))
ap.add_argument("--out", default=os.path.join(HERE, "render", "kare_"))
ap.add_argument("--preview", action="store_true")
ap.add_argument("--scale", type=int, default=None)
ap.add_argument("--samples", type=int, default=None)
ap.add_argument("--start", type=int, default=None)
ap.add_argument("--end", type=int, default=None)
ap.add_argument("--step", type=int, default=1)
ap.add_argument("--stills", default=None, help="virgülle ayrılmış saniyeler")
ap.add_argument("--device", default="CPU")
ap.add_argument("--skip-existing", action="store_true")
a = ap.parse_args(argv)

if not bpy.data.filepath or os.path.abspath(bpy.data.filepath) != os.path.abspath(a.blend):
    bpy.ops.wm.open_mainfile(filepath=a.blend)

sc = bpy.context.scene
r = sc.render
if a.preview:
    r.resolution_percentage = 50
    sc.cycles.samples = 24
    sc.cycles.transmission_bounces = 8
if a.scale:
    r.resolution_percentage = a.scale
if a.samples:
    sc.cycles.samples = a.samples
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
r.use_persistent_data = True  # kareler arasında BVH/doku önbelleği
if a.device == "CPU":
    r.compositor_device = "CPU"

if a.device != "CPU":
    cp = bpy.context.preferences.addons["cycles"].preferences
    for backend in (a.device, "OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            cp.compute_device_type = backend
            cp.get_devices()
            if any(d.type == backend for d in cp.devices):
                for d in cp.devices:
                    d.use = True
                sc.cycles.device = "GPU"
                print("GPU:", backend)
                break
        except TypeError:
            continue

r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)

if a.stills:
    frames = [int(round(float(s) * FPS)) + 1 for s in a.stills.split(",")]
else:
    s0 = a.start or sc.frame_start
    s1 = a.end or sc.frame_end
    frames = list(range(s0, s1 + 1, a.step))

for f in frames:
    path = f"{a.out}{f:05d}.png"
    if a.skip_existing and os.path.exists(path):
        continue
    sc.frame_set(f)
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"kare {f} ({(f - 1) / FPS:.2f} sn) -> {path}", flush=True)
