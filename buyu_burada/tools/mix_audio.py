"""Ses kurgusu: müzik + efektler + dış ses -> audio/buyu_burada_mix.wav (145 sn, 48 kHz stereo)

Çalıştırma:  python3 tools/mix_audio.py
Gerekli:     ffmpeg

Her satır: (dosya, başlangıç sn, ses seviyesi, kırp_baş, süre, fade_in, fade_out)
Zamanlar build.py içindeki T sözlüğüyle eşleşir.
"""
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "audio", "src")
OUT = os.path.join(ROOT, "audio", "buyu_burada_mix.wav")
DUR = 145.0

CUES = [
    # --- SAHNE 1: sistem açılıyor
    ("sfx_hum.mp3", 0.0, 0.55, 0, 12.6, 1.5, 0.03),
    ("sfx_typing.mp3", 1.5, 0.45, 0, 2.4, 0.05, 0.2),
    ("muz_1_acilis.mp3", 0.4, 0.9, 0, 12.2, 2.5, 0.03),   # %99'da sert kesilir (12.6 sn)
    ("sfx_powerdown.mp3", 12.55, 0.85, 0, 2.0, 0.0, 0.3),
    # --- SAHNE 2: eksik olan ne?
    ("sfx_error.mp3", 15.0, 0.7, 0, 3.0, 0.0, 0.4),
    ("sfx_hum.mp3", 18.3, 0.22, 0, 12.0, 2.0, 2.0),
    ("sfx_scan.mp3", 21.4, 0.6, 0, 2.6, 0.05, 0.3),
    ("sfx_confirm.mp3", 23.25, 0.55, 0, 1.0, 0, 0.1),
    ("sfx_confirm.mp3", 24.5, 0.55, 0, 1.0, 0, 0.1),
    ("sfx_confirm.mp3", 25.75, 0.55, 0, 1.0, 0, 0.1),
    ("sfx_confirm.mp3", 27.0, 0.6, 0, 1.0, 0, 0.1),
    ("sfx_heartbeat.mp3", 28.4, 0.85, 0, 6.4, 0.3, 0.8),
    ("sfx_whoosh.mp3", 33.9, 0.85, 0, 1.6, 0.1, 0.4),
    # --- SAHNE 3: insan ve teknoloji
    ("sfx_bubbles.mp3", 35.0, 0.45, 0, 3.0, 0.1, 1.0),
    ("muz_2_insan.mp3", 35.0, 0.95, 0, 60.0, 0.4, 2.2),
    # --- SAHNE 4: davet
    ("muz_3_davet.mp3", 91.6, 1.25, 0, 23.0, 2.5, 2.5),        # A: dış ses altında kısılır
    ("muz_3_davet.mp3", 112.2, 1.25, 8.0, 16.0, 2.5, 1.0),     # B: ayağa kalkma anı, sürekli yatak
    ("vo_2027.mp3", 98.0, 1.0, 0, 7.5, 0, 0.1),
    # --- SAHNE 5: büyü burada
    ("sfx_riser.mp3", 122.6, 0.7, 0, 5.4, 1.5, 0.6),      # tepe noktası %100 anında (127.2)
    ("sfx_riser.mp3", 128.5, 0.8, 0, 5.0, 1.0, 0.2),      # tepe noktası flaşta (133.0)
    ("sfx_confirm.mp3", 127.2, 0.8, 0, 1.0, 0, 0.1),
    ("sfx_bubbles.mp3", 131.0, 0.7, 0, 3.0, 0.1, 0.8),
    ("sfx_impact.mp3", 133.0, 1.0, 0, 5.0, 0, 1.5),
    ("muz_4_final.mp3", 132.6, 0.95, 0, 12.4, 0.0, 1.2),
]

# müzik altlığının dış ses / sessizlik anlarında kısılması (muz_3 için): (başlangıç, bitiş, seviye)
DUCK_MUZ3 = [(97.6, 106.2, 0.35), (106.2, 108.8, 0.12)]


def build():
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    parts = []
    for i, (f, start, vol, ss, dur, fi, fo) in enumerate(CUES):
        cmd += ["-i", os.path.join(SRC, f)]
        chain = [f"atrim={ss}:{ss + dur}", "asetpts=PTS-STARTPTS",
                 "aresample=48000", "aformat=channel_layouts=stereo"]
        if fi:
            chain.append(f"afade=t=in:st=0:d={fi}")
        if fo:
            chain.append(f"afade=t=out:st={max(0, dur - fo)}:d={fo}")
        vexpr = str(vol)
        if f == "muz_3_davet.mp3" and start < 100:
            # mutlak zamana göre kısma (t = parça içi zaman)
            terms = []
            for a, b, lvl in DUCK_MUZ3:
                a2, b2 = a - start, b - start
                terms.append(f"between(t,{a2},{b2})*{lvl}")
            inside = "+".join(terms)
            cond = "+".join(f"between(t,{a - start},{b - start})" for a, b, _ in DUCK_MUZ3)
            vexpr = f"{vol}*(({inside})+(1-({cond})))"
            chain.append(f"volume='{vexpr}':eval=frame")
        else:
            chain.append(f"volume={vexpr}")
        if f.startswith("vo_"):
            chain.append("aecho=0.8:0.6:60|120:0.25|0.15")  # salon hissi
        ms = int(start * 1000)
        chain.append(f"adelay={ms}|{ms}")
        parts.append(f"[{i}:a]" + ",".join(chain) + f"[a{i}]")
    mix_in = "".join(f"[a{i}]" for i in range(len(CUES)))
    parts.append(f"{mix_in}amix=inputs={len(CUES)}:normalize=0:dropout_transition=0,"
                 f"atrim=0:{DUR},alimiter=limit=0.89:level=false[out]")
    cmd += ["-filter_complex", ";".join(parts), "-map", "[out]", "-ar", "48000", "-c:a", "pcm_s16le", OUT]
    subprocess.run(cmd, check=True)
    # ölçüm
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", OUT, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    tail = [ln for ln in r.stderr.splitlines() if "I:" in ln or "Peak:" in ln or "LRA:" in ln]
    print("\n".join(tail[-3:]))
    print("->", OUT)


if __name__ == "__main__":
    build()
