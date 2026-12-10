# STYLE PROMPT — "CAM KÜRE" (Glass Biosphere)

## Task

Make a premium animated explainer in the **Cam Küre** visual language. The world is a deep, still petrol-teal space with a huge, soft, out-of-focus sun of warm amber light rising from one side. Hand-blown glass spheres float in it at different depths. Each one is a clear lens that holds a living thing: a person's moment, a colony of glowing cells, a capsule, a number. Glass refracts the world behind it, rims catch the light, highlights slide across curved surfaces, and the depth of field is shallow, as in macro photography. Thin serif headlines and tiny sans labels sit on the dark space, tied to the spheres by fine dotted leader lines, like the annotations of a scientific plate. It must feel like a cinematic, human, scientific film made by one art director: calm, luminous and precise. It is not a slideshow and not stock motion graphics.

---

```
# 1. PROJECT CONFIGURATION — EDIT SETTINGS ONLY HERE

**Topic:** {{KONU}}

- Storyboard: {{STORYBOARD}}
- Voiceover: {{SES}}
- Subtitles: Disabled
- Duration without voiceover: 30 seconds
- Format: {{BICIM}}
- Frame rate: 30 fps
- Sound effects: {{EFEKT}}
- Background music: {{MUZIK}}
- Final video format: MP4 (out/final.mp4)

This is the only editable section and the single source of truth. The topic is free text, a sentence or a paragraph; every object, fact, label, number and scene must come from it or from the narration, never from examples elsewhere in this prompt. The same prompt must work for unrelated subjects. All on-screen text is in the language of the topic. If the topic names real products or companies, use their authentic logos and colours, never invented branding.

# 2. HOW TO WORK — CLAUDE CODE

You are running in Claude Code inside a project folder.

- **Build:** create the animation here as `index.html` (plus JS/CSS files if useful). Expose `window.seek(t)` (t in seconds) that draws the exact frame for time t deterministically: no dependence on requestAnimationFrame timing, `Date.now()` or unseeded `Math.random()`. Timing is proportional to the resolved duration, never hard-coded.
- **Render:** drive headless Chrome (Chrome DevTools Protocol, Puppeteer or Playwright; install what is missing), call `seek(i / fps)` for every frame, capture at the configured native resolution and encode with ffmpeg to `out/final.mp4` (H.264, yuv420p).
- **Voiceover enabled:** the recording is in this folder and its duration is the master clock. Get word-level timestamps with Whisper (mlx-whisper or openai-whisper; install if missing) and align each visual idea to the moment it is spoken. Mux the recording into the final MP4. Never invent narration or timestamps.
- **Voiceover disabled:** use the fixed duration and let the pictures, concise on-screen text and moving diagrams carry the explanation.
- **Sound effects enabled:** fetch CC0 sounds from Openverse, `https://api.openverse.org/v1/audio/?q=<search>&license=cc0` (no key needed). Keep them sparse and tied to meaningful moments, place them with ffmpeg at exact timestamps, list sources in `CREDITS.md`.
- **Background music enabled:** use only the music file the user placed in this folder, mixed well below the narration with ducking. Do not synthesize music.
- **Storyboard enabled:** first write a scene table (time, idea, composition, motion, on-screen text) and render PNG preview frames of the key scenes, then stop and ask for approval. Disabled: plan internally and deliver the finished video.

# 3. QUALITY STANDARD

- **An explanation, not a demo reel.** Decide what the viewer must understand, then make the graphics themselves explain it: objects that transform, diagrams that build, numbers that move. Decoration that teaches nothing is cut.
- **Connected storytelling.** Scenes grow out of each other; an element from one idea becomes the start of the next. It must never feel like a slideshow of separate cards.
- **Clear hierarchy.** One main idea per moment, one focal point, generous margins, text readable on a phone and held still long enough to read.
- **Smooth.** Easing on everything, no jitter, no popping, no frame where nothing is decided.

# 4. VERIFICATION

Render many frames as PNG across the whole timeline and look at them. Fix overflowing, overlapping, unreadable, empty or broken frames, and anything that looks generic rather than in this style, until you are proud of the result. Then render the final MP4 and report briefly what it shows.
```

---

# 5. THE STYLE

## 5.1 Visual language and palette

Two temperatures meet in one atmosphere: cold, deep teal space and one warm amber light source. Everything else is glass that borrows from both.

| Role | Hex | Use |
|---|---|---|
| Abyss | `#041D24` | Darkest background corner, behind headlines. |
| Deep petrol | `#0B2E36` → `#123E47` | The main body of the background. |
| Teal | `#127481` | The cool light area opposite the warm sun. |
| Mist teal | `#639298` → `#8FB5B8` | The haze near the "floor" and distant spheres. |
| Ember | `#8C3C07` → `#9C470E` | The deep outer edge of the warm sun. |
| Amber | `#D9782A` → `#F2A33A` | The body of the warm sun and warm caustics. |
| Glow core | `#FFD9A0` | Only the brightest point of the sun and of warm sparkles. |
| Coral cells | `#F07A4A`, `#E5533A`, `#FFB36B` | Living content inside spheres (cell clusters, dots). |
| Cell blue | `#3F7FD8`, `#8EC5FF`, `#2B4C9A` | Cool counterpoint dots inside spheres. |
| Glass rim | `#E8FBFF` at 35–80% | Fresnel rims and specular highlights only. |
| Type white | `#F4F7F6` (headlines), `#CFE0E0` at 75% (labels) | All text. Never pure `#FFF` at full strength for small text. |

Proportions in a typical frame: 55–65% teal space, 15–25% warm light, 15–25% glass, under 5% text. Warm and cool must both be present in almost every frame. The warm sun is the emotional anchor and never leaves the film; it can shift side and size between chapters. Brand colours (logos, a brand's signature tint) may tint one sphere's contents or its rim, never the whole space.

Secondary palettes for chapters set in the human, everyday world (the pastel capsule mood): a soft pearl-lilac backdrop `#BEBEC8` → `#B67698` → `#DEAA9C`, with glass capsules in candy pink `#E8508C`, cobalt `#3D5BD8`, aqua `#5FC6D8` and amber `#E0A040`. For lab chapters, cool lab blues `#BFD9F2` → `#2E7BD1` with clinical red accents `#C8202A` from tubes. A chapter may move into these palettes, but the glass, the type and the motion rules stay identical.

## 5.2 Material and surface

The material is **glass in liquid light**:

- **Spheres** are thin-walled, perfectly clear hand-blown glass. A clear sphere behaves like a ball lens. The world behind it appears **inverted and minified** inside it, slightly tinted and darker toward the rim. The rim is bright because of Fresnel reflection: a thin bright ring (1–2.5 px at 1080p), a softer inner ring at 94–97% of the radius (the wall thickness), and a faint reflection of the environment's colours in the outer 15% of the radius. There is one large soft specular "window" highlight (an ellipse at about −40°, in the upper area, 35–45% of the radius wide), one tiny hard highlight near it, and a warm caustic crescent on the side facing away from the light, where light focused through the glass lands.
- **Contents** float *inside* the glass, slightly magnified toward the edge (barrel distortion), and are lit by the warm light. People inside spheres are cut-outs graded into the scene (lifted blacks, warm highlights, cool shadows) with a faint inner glow, so they read as held in light, not pasted.
- **Living matter** (cell colonies, corals, molecules) is made of hundreds of small round particles, each with its own tiny highlight, packed on a noise-displaced blob surface, with a few loose particles drifting. Use coral-orange families with occasional cell-blue dots.
- **Atmosphere:** volumetric haze and soft bokeh. Distant spheres are blurred discs with a brighter rim (lens bokeh). A soft elliptical "floor shadow" sits under the lowest cluster. Fine film grain covers everything (±1.5%, monochrome), boiling at 24 fps.
- **Glass capsules** (when the topic includes medicine): two halves of tinted translucent glass, each with an internal liquid gradient, a bright long specular stripe along the length, refraction of whatever is behind them, and tiny trapped air bubbles.

Every texture and every particle position is generated from a seeded PRNG (mulberry32) and seeded value noise. All are pre-computed at startup into offscreen canvases or arrays, and reused.

## 5.3 Typography

- **Display:** a light, contemporary serif with soft contrast. Use **Fraunces** at weight 300 (`@fontsource/fraunces`, latin + latin-ext). Headlines are in sentence case, 4.5–7% of the frame height, tracking −1%, leading 1.05, colour `#F4F7F6`. Numbers are in the same serif at a large size (12–22% of the frame height), weight 300, with tabular feeling.
- **Labels and body:** **Inter** 300/400 (`@fontsource/inter`), 1.6–2.2% of the frame height, colour `#CFE0E0` at 80%, tracking +1%, sentence case. Tiny caption labels (1.2–1.4% of the frame height) are allowed only for decorative annotations, never for facts the viewer must read.
- **Annotation grammar:** a label sits beside a **thin hairline rule** (1 px, 40–70 px long) or ends a **dotted leader line** (2 px dots every 7 px) that runs to the rim of the sphere it describes, ending in a 4 px dot on the rim. Text never sits on top of a sphere's bright area.
- **Entrances:** headlines rise 12 px while their opacity and blur resolve together (blur 8 px → 0, opacity 0 → 1, 0.7–0.9 s, `easeOutCubic`), word by word with 60–90 ms stagger, as if focused by a lens. Labels type on from a growing hairline. Dotted leaders draw from the label to the rim. Exits are a soft defocus (blur up to 10 px with fading, 0.5 s) or the camera moving away. Text never slides in from outside the frame.

## 5.4 Composition habits

- **Diagonal cluster.** Spheres group along a loose diagonal or S-curve, overlapping in depth: one hero sphere (30–45% of the frame height), two or three medium ones (12–25%), and several small ones (2–8%), plus out-of-focus bokeh. Never a row of equal circles.
- **Text on the dark side.** Headlines live in the darkest third of the frame, on clean space, aligned to a left or right column with a margin of 6–8% of the width. Labels sit near the spheres they describe, connected by leaders.
- **The sun is the counterweight.** The warm sun is placed opposite the text, partially off-frame (the centre outside the frame or within 10% of the edge), with a radius of 50–90% of the frame height.
- **Depth layers:** background space, then the sun, then far bokeh (heavy blur), then mid spheres (light blur), then hero spheres (sharp), then the nearest particles and bokeh in front (heavy blur, large). Camera moves give these layers different parallax.
- **Breathing room.** At least 35% of each frame is calm space without spheres or text.

## 5.5 Signature devices

1. **The lens sphere:** a clear glass sphere that refracts an inverted world and holds a living moment inside. Every important idea gets its own sphere.
2. **The warm sun in cold space:** one huge amber disc of light against petrol teal.
3. **Scientific annotation:** a thin serif headline plus small sans labels, joined to spheres by dotted leaders and hairlines.
4. **Shallow depth of field and bokeh:** rack focus moves attention between spheres.
5. **Ball-and-stick glass:** small glass beads joined by thin glass rods, which show connections between ideas (molecules, networks, ecosystems).

## 5.6 Technical implementation

**Renderer:** Canvas 2D at the native resolution, plus offscreen canvases. It needs no WebGL. Use `ctx.filter = 'blur(Npx)'` only for depth of field and defocus, never as a stand-in for refraction or glass.

**Frame pipeline (each `seek(t)`):**
1. **Background buffer `bg`** (full frame, offscreen). Fill a linear gradient from Abyss (top-left) to Deep petrol to Teal (right). Add the warm sun as 3 stacked radial gradients (outer Ember at 0 → transparent, body Amber, core Glow at low alpha), with its centre drifting slowly. Add mist at the bottom (a vertical gradient of Mist teal at 0 → 35% alpha) and far bokeh circles (blurred discs drawn into a pre-blurred sprite). Then draw `bg` to the screen.
2. **Refraction source.** The spheres refract `bg` (and optionally already-drawn far layers): keep a reference to it.
3. **Spheres, back to front, sorted by depth z.** For each sphere at centre (x, y), radius r and blur b:
   - Render the sphere into its own offscreen canvas of size `2r+pad` (reuse a pool of buffers keyed by size bucket). Then draw that buffer to the screen with `ctx.filter = blur(b)` when b > 0.
   - **Inside the circle clip:** (a) **refraction:** draw `bg` transformed by `translate(x,y) scale(−k,−k) translate(−x,−y)` with k = 0.45–0.6 (inverted, minified ball-lens image), then fill with Deep petrol at 15% to darken it. (b) **Contents:** draw the content layer (a person cut-out, a particle colony, a capsule, a number), scaled 1.0 in the centre. Emulate edge magnification by drawing a second copy at 1.12× clipped to an annulus from 0.78r to 0.98r at 60% alpha. (c) **Absorption:** a radial gradient from transparent at 0.55r to `rgba(4,29,36,0.35)` at r. (d) **Environment reflection:** an arc band in the outer 12% tinted with the sun colour on the side facing the sun (a radial gradient offset toward the sun, clipped to an annulus). (e) **Caustic:** a warm crescent on the side away from the sun, built from a radial gradient `#FFB36B` at 0–35% alpha, clipped to an annulus from 0.75r to 0.95r.
   - **Outside the clip:** (f) **Fresnel rim:** a stroke at r of 1.5–2.5 px in `rgba(232,251,255,0.75)`, plus a 6–10 px stroke at 0.97r at 12% alpha. (g) **Specular window:** a rotated ellipse with a radial gradient from white at 55% to transparent, at (−0.38r, −0.45r) with radii (0.32r, 0.16r), rotated −35°. (h) A **tiny hard highlight** of 0.03r at (−0.22r, −0.6r). (i) **Contact or floor shadow** only for the lowest spheres: a blurred dark ellipse below.
4. **Capsules:** draw each capsule into a cached sprite per colour pair and rotate the sprite. The sprite is a capsule path; each half is filled with a linear gradient from edge-dark to centre-light in its tint. It has a long white specular stripe (a gradient line at 30% of the width), a dark seam band at the middle, a refraction slice (a 1.1× copy of `bg` behind it inside the path at 30% alpha) and 2–5 micro bubbles.
5. **Particle colonies:** pre-generate N points (300–900) on a sphere surface displaced by 3D value noise, with a seeded colour per point. Each frame, rotate them by a slow yaw and pitch, project them orthographically, sort by depth and draw each as a small circle (radius by depth) with a highlight dot. Far points get lower alpha. Cache the colours as `rgba` strings.
6. **Text layer:** headlines and labels drawn last on screen, never inside sphere buffers.
7. **Grain:** 6 pre-rendered grain canvases blended with `overlay` at 18–25% alpha, switching index at 24 fps.

**People in spheres:** load transparent PNG cut-outs. At load time, grade them into an offscreen canvas with `getImageData`: multiply the shadows toward Deep petrol by 10%, push the highlights toward Amber by 8% and lower the saturation by 10%. Inside the sphere, place the person so that the head sits in the upper-middle third. Add a soft back-glow (a radial gradient of Amber at 25% alpha behind the person). Photos without transparency are shown as a rounded crop, a **circle inside the sphere**, never as a rectangle.

**Camera:** one global camera with position (cx, cy) and zoom; every layer has a parallax factor (bg 0.15, far 0.4, mid 0.8, hero 1.0, foreground 1.3). Camera keys are interpolated with `easeInOutSine` for slow drifts and `easeInOutCubic` for moves. Holds always keep a slow drift (≥ 0.4% of the frame per second).

**Determinism:** all motion is a function of t. Floating spheres use `x = x0 + A·sin(2π t / P + φ)` with seeded A, P and φ. Never use `Math.random`.

**Performance:** sphere buffers are cached when the sphere's contents and size are static between frames (only refraction depends on position; when refraction is visible, redraw it). Keep at most 8 sharp spheres and 20 bokeh discs per frame.

## 5.7 Signature motion

- **Float:** spheres drift as if suspended in slow liquid. Amplitude is 0.5–1.5% of the frame, periods of 6–11 s, and each sphere bobs slightly out of phase. Contents rotate slowly (colonies turn 4–8° per second).
- **Birth (blow):** a sphere appears by inflating from 0 to 1.03 and settling at 1.0 over 0.9 s (`easeOutBack` with a small overshoot of 1.2). Its rim light sweeps once around (a 90° bright arc travelling 360° in 0.8 s), and its contents focus in from blur 12 → 0 px.
- **Rack focus:** attention moves by changing blur: the new focal sphere goes from 10 → 0 px while the old one goes from 0 → 6 px, over 0.6–0.8 s.
- **Connections:** glass rods grow from bead to bead (the length eases out over 0.5 s), and a light pulse travels along each rod once.
- **Numbers:** they count up in the serif with `easeOutCubic` over 1.2–1.8 s while a sphere sized by the value inflates beside them.
- **Hierarchy:** first the camera and the focus, then the sphere's birth, then the headline (+0.2 s), then the labels and leaders (+0.5 s), then small particles. The voiceover word that names the idea is the sync point for the sphere's birth.

## 5.8 Transitions

- **Default:** a slow camera drift into the next cluster, or a soft cut in which the warm sun stays in place across the cut, so continuity holds.
- **Signature 1, "Lens dive" (for major chapters):** the camera pushes into a sphere in 1.0–1.4 s (`easeInCubic`). The sphere's rim grows past the frame edges, its refracted inverted world straightens out, and its interior becomes the next scene. Implement it by drawing the next scene into the sphere's content buffer, scaling the sphere until r exceeds the frame diagonal, then cross-switching to the full-frame next scene while the rim highlight slides off the edge.
- **Signature 2, "Glass pass" (for lighter beats):** a large foreground sphere glides across the frame (0.8–1.0 s) and, while it passes, its refraction shows the next scene; behind it, the old scene is replaced. Use it at most twice per film.

## 5.9 Information design

- **Bubble quantities:** a value is a sphere whose area is proportional to the number, with the number in serif beside it and a dotted leader to its rim. Compare values with spheres side by side in depth.
- **Ecosystems and networks:** use ball-and-stick glass. Members are glass beads (spheres with logos or people inside), joined by glass rods. The structure rotates slowly in 3D (orthographic projection), so depth changes are visible.
- **Lists:** a vertical column of hairline-separated label rows, each tied by a dotted leader to its own small sphere in a cluster.
- **Logos:** they sit inside spheres on a white or pale disc (a "lens window") when their colours need a light ground, or directly on the dark space in their light-on-dark version. Never recolour a logo.
- **Readability:** text the viewer must read is at least 2% of the frame height, held for at least 0.3 s per word plus 1 s, on calm dark space with a contrast ratio above 7:1.

## 5.10 Sound

Only if sound effects are enabled. Keep them airy, glassy, soft and sparse.

- Sphere births: `glass bubble pop soft`, `water drop`, `crystal tap`.
- Rack focus and rim sweep: `soft glass shimmer`, `chime airy`.
- Lens dive: `underwater whoosh soft`, `deep breath reverse`.
- Glass rods and network: `glass clink small`, `crystal resonance`.
- Numbers: `soft tick`, `pulse low`.
- Room tone under everything: `underwater ambience`, `deep space hum`, kept very low.

## 5.11 Cheap shortcuts to avoid

1. **Circles with a white stroke and a gradient fill** labelled "glass". Real glass needs the inverted refraction of the background, Fresnel rims, a specular window, a caustic crescent and absorption at the edge. Build all of them.
2. **Gaussian blur used as "glass".** Glass is sharp and lensed. Blur belongs only to depth of field and defocus transitions.
3. **Flat photos placed on top of spheres.** People must be cut out, graded into the light and held *inside* the glass, behind the highlights, with edge magnification.
4. **A generic two-colour gradient background.** The background is a lit space: a deep corner, a teal light side, a warm sun with ember edges, mist and bokeh at several depths.
5. **Everything moving at once, or bouncy motion.** Motion is slow and liquid, staged in order (focus, birth, headline, labels) and synced to the narration.
6. **Text over bright glass, or many fonts and weights.** Use only light serif headlines and Inter labels, set on dark space and connected by leaders.

## 5.12 Notes

(Lessons from user feedback are added here, in their words.)

- **"Sesi vurguları daha iyi yapacak, noktalamaları hızlı geçmeyecek bir kadın sesi ile değiştir."** For Turkish narration use a native Turkish narrator voice (e.g. an ElevenLabs Turkish female narrator chosen for intonation and word stress), never a generic multilingual voice. Do not speed the voice up with atempo to fit a duration; instead insert real silence at punctuation from the word timestamps (about 0.2 s after a comma, 0.35 s after ; or :, 0.4 s after a full stop) and shorten gaps between sections if the length must come down.
- **"Dinavit değil Daynavit olarak okunması lazım."** Brand names are pronounced as the brand says them. Keep a pronunciation map (Dynavit → Daynavit) that respells the word only in the text sent to the TTS, and map it back in the word timeline so on-screen text and cues keep the real spelling.
- **"Seslendirmede biraz daha coşkulu olunabilir."** For a celebratory year-end film the narrator is warm and uplifted, not flat: ElevenLabs stability about 0.38, style about 0.45.
- **"Vurgu noktalarında nefese benzer bir ses geliyor, o düzeltilmeli."** Every gap between words longer than 0.1 s is replaced with clean digital silence (with 12 ms fades at the cut edges, cutting 30 ms inside the word boundaries), so audible breaths before stressed words disappear.
- **"Mamul, a çok hafif uzatılarak mamül olarak okunur."** Add it to the pronunciation map: mamul → mâmül (TTS only; on screen it stays "Mamul").
- **"Sonundaki sağlık fontunu internet sitesindeki gibi yap."** End-card brand text uses the brand website's own typeface and colour, read from the site's computed CSS (for Eczacıbaşı: Roboto 300, #7D6A55), not the film's display serif.
- **"Eczacıbaşı'nın okunuşunu düzelt, ilk a'yı hızlı okuduğu için yapay hissettiriyor."** Respell for the TTS: Eczacıbaşı → Eczâcıbaşı.
- **"Yine duraklanan yerlerde nefes sesi geliyor."** Take word boundaries from the last/first *letter* (punctuation characters carry the pause and the breath in their timing), silence the whole gap, and widen the silence over neighbouring 10 ms frames quieter than −18 dB relative to the speech level. Verify that every gap is digital silence before mixing.
- **"Video altına arka plan müziği eklemeliyiz."** Music sits under the voice, about 12 dB lower, ducked further by a sidechain compressor keyed by the voiceover. When the music is generated, request it slightly longer than the film and fit its natural ending to the end card with at most a few percent of atempo; never cut it off before the logo.

