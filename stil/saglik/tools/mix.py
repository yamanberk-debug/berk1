"""Mix VO (timeline) + SFX at word cues → audio/mix.wav, then mux with out/video.mp4 → out/final.mp4"""
import json, subprocess, re, sys
TL = json.load(open('audio/timeline.json')); SEC = {s['id']: s for s in TL['sections']}
def norm(w): return re.sub(r"[.,;:!?'’…\"]", '', w.replace('I', 'ı').replace('İ', 'i').lower())
def cue(sec, word, n=1):
    q = norm(word); k = 0
    for w, a, b in SEC[sec]['words']:
        v = norm(w)
        if v == q or (len(q) >= 4 and v.startswith(q)):
            k += 1
            if k == n: return a
    raise SystemExit(f'cue {sec}/{word}')
st = lambda s: SEC[s]['start']
d0 = st('gensenta') - .2; f0 = st('evital') - .2; g0 = st('dynavit') - .4
EV = []  # (time, sound, gain_dB)
pop = lambda t, g=-21: EV.append((t, 'pop', g))
for t in (.5, 1.1, 1.5): pop(t, -23)
for w in ('Gece', 'Sabah', 'hekimin'): pop(cue('anlar', w) - .1)
for w in ('Korumak', 'erken', 'tedavi', 'sağlıklı'): pop(cue('grup', w))
for w in ('modern', 'kaliteye', 'uzman', 'mamul', 'hammaddesinde'): pop(cue('gensenta', w))
for w in ('hekimle', 'eczacıyla', 'hastayla'): pop(cue('eip', w))
for w in ('koruyucu', 'esenliği', 'kişiselleştirilmiş'): pop(cue('evital', w))
for i in range(4): pop(g0 + .4 + i * .25, -24)
for w in ('Gensenta', 'Eczacıbaşı', 'evital', 'Dynavit'): pop(cue('ekosistem', w), -23)
ch = lambda t, g=-17: EV.append((t, 'chime', g))
ch(st('grup') - .3 + .3); ch(cue('gensenta', 'Gensenta') - .1); ch(cue('eip', 'Eczacıbaşı')); ch(cue('evital', 'evital') - .2); ch(cue('dynavit', 'Dynavit') - .3)
ch(cue('ekosistem', 'Hepsi') - .2, -18); ch(cue('kapanis', 'Eczacıbaşı') - .1, -15)
for t in (d0 - 1.5, f0 - 1.5): EV.append((t, 'dive', -15))
for s, w in (('eip', 'otuz'), ('eip', 'yüz'), ('eip', 'on'), ('eip', 'altı'), ('evital', 'İki'), ('ekosistem', 'İki'), ('ekosistem', 'Binin'), ('ekosistem', 'Seksen'), ('ekosistem', 'On')):
    EV.append((cue(s, w), 'tick', -22))
EV.append((cue('acilis', 'binlerce') - .2, 'shimmer', -19)); EV.append((cue('kapanis', 'Eczacıbaşı') - .8, 'shimmer', -15))
T = TL['total'] + .3
inp, flt, lab = [], [], []
for s in TL['sections']:
    inp += ['-i', f"audio/vo_{s['id']}_t.wav"]; i = len(inp) // 2 - 1
    flt.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={int(s['start']*1000)}:all=1[v{i}]"); lab.append(f'[v{i}]')
for t, snd, g in EV:
    inp += ['-i', f'audio/sfx/{snd}.mp3']; i = len(inp) // 2 - 1
    flt.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={g}dB,adelay={int(max(0,t)*1000)}:all=1[v{i}]"); lab.append(f'[v{i}]')
inp += ['-stream_loop', '-1', '-i', 'audio/sfx/amb.mp3']; i = len(inp) // 2 - 1
# NB: -stream_loop adds 2 args before -i: index = count of '-i'
i = inp.count('-i') - 1
flt.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:{T},volume=-27dB,afade=t=in:d=2,afade=t=out:st={T-3}:d=3[v{i}]"); lab.append(f'[v{i}]')
flt.append(f"{''.join(lab)}amix=inputs={len(lab)}:normalize=0:dropout_transition=0,atrim=0:{T},loudnorm=I=-16:TP=-1.5:LRA=11[out]")
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *inp, '-filter_complex', ';'.join(flt), '-map', '[out]', '-ar', '48000', 'audio/mix.wav'], check=True)
print('mix ok', len(EV), 'sfx events')
