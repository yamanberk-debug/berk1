"""ElevenLabs sound-generation → audio/sfx/<name>.mp3 (key injected by proxy into xi-api-key)."""
import json, os, sys, urllib.request
SFX = {
  'pop':     ('a soft glass bubble gently inflating and settling with a delicate crystalline pop, close, clean, very subtle', 1.0),
  'chime':   ('a single soft crystal glass chime, warm and gentle, elegant, short decay', 2.5),
  'dive':    ('soft underwater whoosh, a deep calm immersion swell with fine bubbles rising, cinematic', 2.5),
  'tick':    ('a tiny soft glass tick, delicate click of two glass beads touching', 0.5),
  'amb':     ('very quiet calm underwater ambience, soft distant bubbles, gentle low room tone, seamless', 22),
  'shimmer': ('soft airy glass shimmer swelling into warm light, gentle and uplifting', 4.0),
}
os.makedirs('audio/sfx', exist_ok=True)
for name, (text, dur) in SFX.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
    f = f'audio/sfx/{name}.mp3'
    if os.path.exists(f) and len(sys.argv) == 1: continue
    body = json.dumps({'text': text, 'duration_seconds': dur, 'prompt_influence': 0.5}).encode()
    req = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', data=body,
        headers={'xi-api-key': 'proxy-injected', 'Content-Type': 'application/json'})
    open(f, 'wb').write(urllib.request.urlopen(req, timeout=120).read()); print('ok', name)
