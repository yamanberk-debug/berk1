#!/usr/bin/env bash
# PNG kareleri + ses miksini MP4'e çevirir; ayrıca operatör için iki bölüm üretir.
#
#   tools/make_video.sh <kare_klasörü/önek_> <çıktı_klasörü> [crf]
#   örnek: tools/make_video.sh render/kare_ cikti 18
#
# Çıktılar:
#   BUYU_BURADA_tam.mp4         0:00–2:25 kesintisiz
#   BUYU_BURADA_A_0-125.mp4     Sahne 1–4 (son kare "AYAĞA KALKALIM" — beklemede dondurulabilir)
#   BUYU_BURADA_B_125-145.mp4   Sahne 5 (%99 -> %100 -> BÜYÜ BURADA) — salon ayağa kalkınca tetiklenir
set -euo pipefail
PREFIX="${1:?kare öneki gerekli, örn. render/kare_}"
OUT="${2:-cikti}"
CRF="${3:-18}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
AUDIO="$HERE/audio/buyu_burada_mix.wav"
mkdir -p "$OUT"

ffmpeg -y -hide_banner -loglevel error -framerate 25 -start_number 1 -i "${PREFIX}%05d.png" -i "$AUDIO" \
  -c:v libx264 -preset slow -crf "$CRF" -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 256k -shortest "$OUT/BUYU_BURADA_tam.mp4"

ffmpeg -y -hide_banner -loglevel error -i "$OUT/BUYU_BURADA_tam.mp4" -t 125 \
  -c:v libx264 -preset slow -crf "$CRF" -pix_fmt yuv420p -c:a aac -b:a 256k "$OUT/BUYU_BURADA_A_0-125.mp4"
ffmpeg -y -hide_banner -loglevel error -ss 125 -i "$OUT/BUYU_BURADA_tam.mp4" \
  -c:v libx264 -preset slow -crf "$CRF" -pix_fmt yuv420p -c:a aac -b:a 256k "$OUT/BUYU_BURADA_B_125-145.mp4"
ls -lh "$OUT"
