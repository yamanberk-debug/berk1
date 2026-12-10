"""Generate the voiceover per section with ElevenLabs (with character timestamps).

The API key is injected by the network proxy into the xi-api-key header; the
script sends a placeholder. Output: audio/vo_<id>.mp3 and audio/vo_<id>.json
(alignment), then audio/timeline.json with section start times on the master
clock (sections joined with the configured gaps).
"""
import base64, json, os, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(ROOT, 'senaryo.json'), encoding='utf-8'))
os.makedirs(os.path.join(ROOT, 'audio'), exist_ok=True)
only = set(sys.argv[1:])
secs = cfg['sections']

def tts(i, s):
    body = {
        'text': s['text'],
        'model_id': 'eleven_multilingual_v2',
        'language_code': 'tr',
        'voice_settings': {'stability': 0.55, 'similarity_boost': 0.8, 'style': 0.15, 'use_speaker_boost': True, 'speed': 0.95},
        'previous_text': secs[i - 1]['text'] if i > 0 else None,
        'next_text': secs[i + 1]['text'] if i + 1 < len(secs) else None,
    }
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{cfg['voice_id']}/with-timestamps?output_format=mp3_44100_128",
        data=json.dumps(body).encode(), method='POST',
        headers={'xi-api-key': 'proxy-injected', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        d = json.load(r)
    open(os.path.join(ROOT, 'audio', f"vo_{s['id']}.mp3"), 'wb').write(base64.b64decode(d['audio_base64']))
    json.dump(d.get('alignment'), open(os.path.join(ROOT, 'audio', f"vo_{s['id']}.json"), 'w', encoding='utf-8'), ensure_ascii=False)

def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())

for i, s in enumerate(secs):
    mp3 = os.path.join(ROOT, 'audio', f"vo_{s['id']}.mp3")
    if (only and s['id'] in only) or (not only and not os.path.exists(mp3)):
        print('tts', s['id'], flush=True)
        tts(i, s)

TEMPO = 1.04  # gentle speed-up with ffmpeg atempo to land inside 2:30–3:00
for s in secs:
    src = os.path.join(ROOT, 'audio', f"vo_{s['id']}.mp3"); dst = os.path.join(ROOT, 'audio', f"vo_{s['id']}_t.wav")
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', f'atempo={TEMPO}', '-ar', '48000', dst], check=True)
LEAD = 2.0  # seconds of picture before the first word
t = LEAD; tl = []
for s in secs:
    d = dur(os.path.join(ROOT, 'audio', f"vo_{s['id']}_t.wav"))
    al = json.load(open(os.path.join(ROOT, 'audio', f"vo_{s['id']}.json"), encoding='utf-8'))
    # word timings (absolute) from character alignment
    words, cur, ws = [], '', None
    for ch, st, en in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        st, en = st / TEMPO, en / TEMPO
        if ch.isspace():
            if cur: words.append([cur, round(t + ws, 3), round(t + pe, 3)]); cur = ''
            continue
        if not cur: ws = st
        cur += ch; pe = en
    if cur: words.append([cur, round(t + ws, 3), round(t + pe, 3)])
    tl.append({'id': s['id'], 'start': round(t, 3), 'dur': round(d, 3), 'end': round(t + d, 3), 'words': words})
    t += d + s['gap_after']
total = round(t, 3)
json.dump({'lead': LEAD, 'total': total, 'sections': tl}, open(os.path.join(ROOT, 'audio', 'timeline.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for s in tl: print(f"{s['id']:10s} {s['start']:7.2f} → {s['end']:7.2f}  ({s['dur']:.2f}s)")
print('TOTAL', total)
