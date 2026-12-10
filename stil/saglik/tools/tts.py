"""Generate the voiceover per section with ElevenLabs (with character timestamps).

The API key is injected by the network proxy into the xi-api-key header; the
script sends a placeholder. Output: audio/vo_<id>.mp3 + .json (alignment),
audio/vo_<id>_t.wav (with real pauses inserted at punctuation) and
audio/timeline.json (section start times + word times on the master clock).
Pronunciation: words in cfg['pronounce'] are respelled for the TTS only
(e.g. Dynavit → Daynavit) and mapped back in the word timeline.
"""
import base64, json, os, re, subprocess, sys, urllib.request, wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(ROOT, 'senaryo.json'), encoding='utf-8'))
os.makedirs(os.path.join(ROOT, 'audio'), exist_ok=True)
only = set(sys.argv[1:])
secs = cfg['sections']
PRON = cfg.get('pronounce', {})
def spoken(text):
    for a, b in PRON.items(): text = re.sub(a, b, text)
    return text

def tts(i, s):
    body = {
        'text': spoken(s['text']),
        'model_id': 'eleven_multilingual_v2',
        'language_code': 'tr',
        'voice_settings': {'stability': 0.38, 'similarity_boost': 0.8, 'style': 0.45, 'use_speaker_boost': True, 'speed': 1.0},
        'previous_text': spoken(secs[i - 1]['text']) if i > 0 else None,
        'next_text': spoken(secs[i + 1]['text']) if i + 1 < len(secs) else None,
    }
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{cfg['voice_id']}/with-timestamps?output_format=mp3_44100_128",
        data=json.dumps(body).encode(), method='POST',
        headers={'xi-api-key': 'proxy-injected', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        d = json.load(r)
    open(os.path.join(ROOT, 'audio', f"vo_{s['id']}.mp3"), 'wb').write(base64.b64decode(d['audio_base64']))
    json.dump(d.get('alignment'), open(os.path.join(ROOT, 'audio', f"vo_{s['id']}.json"), 'w', encoding='utf-8'), ensure_ascii=False)

for i, s in enumerate(secs):
    mp3 = os.path.join(ROOT, 'audio', f"vo_{s['id']}.mp3")
    if (only and s['id'] in only) or (not only and not os.path.exists(mp3)):
        print('tts', s['id'], flush=True)
        tts(i, s)

# extra silence added after punctuation (on top of the voice's own pause)
PAUSE = {',': .22, ';': .34, ':': .34, '.': .42, '…': .42, '?': .42, '!': .42}
BACK = {b.lower(): a for a, b in PRON.items()}
SR = 48000
def words_of(al):
    """[word, start, end, gap_start] — start/end from letters only (punctuation time excluded)."""
    out, cur, ls, le = [], '', None, None
    for ch, st, en in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        if ch.isspace():
            if cur: out.append([cur, ls, le]); cur, ls, le = '', None, None
            continue
        cur += ch
        if ch.isalnum():
            if ls is None: ls = st
            le = en
    if cur: out.append([cur, ls, le])
    return [w for w in out if w[1] is not None]
def unspoken(w):
    for k, a in BACK.items():
        if w.lower().startswith(k): return a + w[len(k):]
    return w

LEAD = 2.0  # seconds of picture before the first word
t = LEAD; tl = []
for s in secs:
    src = os.path.join(ROOT, 'audio', f"vo_{s['id']}.mp3")
    pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'])
    a = np.frombuffer(pcm, dtype=np.int16)
    words = words_of(json.load(open(os.path.join(ROOT, 'audio', f"vo_{s['id']}.json"), encoding='utf-8')))
    # every gap between words becomes clean silence (removes breaths): the gap is taken between the last
    # letter and the next word's first letter, then widened over neighbouring quiet frames (breath plateau);
    # punctuation also gets extra pause
    ref = np.sqrt(np.mean(a.astype(np.float64) ** 2))
    def quiet(t):  # 10 ms frame below -18 dB relative to the mean speech level
        x = a[int(t * SR):int((t + .01) * SR)].astype(np.float64)
        return len(x) and np.sqrt(np.mean(x ** 2)) < ref * 10 ** (-18 / 20)
    pieces, shift, last, out = [], 0.0, 0, []
    F = int(.008 * SR)
    b = a.astype(np.float32)
    for k, (w, ws, we) in enumerate(words):
        out.append([unspoken(w), ws + shift, we + shift])
        if k + 1 >= len(words): break
        nws = words[k + 1][1]; extra = PAUSE.get(w[-1], 0)
        if nws - we < .08 and not extra: continue
        g0, g1 = we + .015, max(we + .015, nws - .015)
        for _ in range(6):
            if quiet(g0 - .01) and g0 - .01 > ws: g0 -= .01
            else: break
        for _ in range(6):
            if quiet(g1) and g1 + .01 < nws + .06: g1 += .01
            else: break
        c0, c1 = int(g0 * SR), int(g1 * SR)
        seg = b[last:c0].copy(); n = min(F, len(seg)); seg[len(seg) - n:] *= np.linspace(1, 0, n)
        pieces += [seg, np.zeros(c1 - c0 + int(extra * SR), np.float32)]
        n = min(F, len(b) - c1); b[c1:c1 + n] *= np.linspace(0, 1, n)
        last = c1; shift += extra
    pieces.append(b[last:])
    pieces = [p.astype(np.int16) for p in pieces]
    y = np.concatenate(pieces)
    with wave.open(os.path.join(ROOT, 'audio', f"vo_{s['id']}_t.wav"), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(y.tobytes())
    d = len(y) / SR
    tl.append({'id': s['id'], 'start': round(t, 3), 'dur': round(d, 3), 'end': round(t + d, 3),
               'words': [[w, round(t + ws, 3), round(t + we, 3)] for w, ws, we in out]})
    t += d + s['gap_after']
total = round(t, 3)
json.dump({'lead': LEAD, 'total': total, 'sections': tl}, open(os.path.join(ROOT, 'audio', 'timeline.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for s in tl: print(f"{s['id']:10s} {s['start']:7.2f} → {s['end']:7.2f}  ({s['dur']:.2f}s)")
print('TOTAL', total)
