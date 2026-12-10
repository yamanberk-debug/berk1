# STYLE PROMPT — "KIRMIZI OMURGA" (Red Spine Timeline)

## Task

Make a premium animated explainer in the **Red Spine** visual language: an off-white, lightly speckled paper poster cut down the middle by one vertical band of flat print red. That band is the spine of the story: a timeline, a process or an argument. Archival black-and-white photographs are cut out and laid across it, and turn red wherever they cross it. Huge condensed white year numerals sit stacked in two lines against the band's edge. Short slabs of condensed all-caps text hug the band on either side. It must feel like an editorial infographic poster that has come to life, as if a camera travels down a long printed scroll while ink, paper and type assemble around it. It is not a slideshow, not a corporate template and not a poster with things sliding around.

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

The whole look rests on three inks on one paper. Nothing else is allowed unless an authentic brand colour demands it.

| Role | Hex | Where it may appear |
|---|---|---|
| Paper | `#F4EFEA` (base), drifting to `#F7F2EE` and `#EFE9E3` in large soft blotches | Background of everything. Never pure white. |
| Spine red | `#E22228` (range `#DF1F26` to `#E5262B`) | The vertical band, headline words, emblems, red monotone photos, highlighted words over paper. |
| Ink black | `#141112` (warm, never `#000`) | Body text, subheads, small ruler years, photo shadows on paper. |
| Photo red shadow | `#5E1016` to `#3A0A0E` | Only the dark end of the red monotone, when a photo sits over the band. |
| Photo grey | `#2A2627` to `#D9D3CE` | The neutral monotone of photos where they sit on paper. |
| White | `#FFFFFF` | Only for type and marks that sit on the band, and the paper-coloured specks knocked out of the band. |
| Speck grey | `#A9A19A` at 25–60% | Paper specks and fibres. |

Rough area proportions in any frame: about 55–65% paper, 18–28% red (the band plus red photos), 10–20% photograph grey, and under 5% black text. The red should always read as **one** colour. Do not make gradients of it, tints of it or "darker red for hover". The only variation in the red is print wear (specks) and the dark end of the photo monotone.

Colour logic, which must hold in every frame: **anything that crosses the band changes ink.** Over paper, a photograph is grey and a headline is red. Over the band, the photograph turns into red monotone and the same headline turns white. This rule is the identity of the style; see 5.4.

If the topic names a real company or product, its authentic logo appears in its real colours, on paper, at the start or end. Its brand colour may tint secondary accents only if it does not fight the red. Never recolour a logo red and never invent one.

## 5.2 Material and surface

The picture is an **offset-printed poster on uncoated, slightly warm paper**, printed with two spot inks (red and black) and with photographs reproduced as gritty monotones. Treat it physically:

- **Paper.** A flat warm off-white with very low-frequency mottling (±2% lightness, blobs 300–600 px wide), plus sparse specks: about 1 speck per 2,500 px², 0.6–2.2 px radius, grey `#A9A19A` at 25–60% opacity, a few elongated into short fibres (3–9 px, random angle). Specks are *sparse*. Ten per thumbnail-sized area, not a fog of noise.
- **Red band ink.** The red is laid down slightly unevenly: very faint mottling (±3% lightness) and **paper-coloured specks knocked out of it** (dust in the press), density about 1 per 1,800 px², 0.5–2.5 px, opacity 35–90%, plus 2–4 thin hairline scratches per screen height at 10–25% opacity. Its long edges are straight but not laser-perfect. Displace them by a 1D noise of amplitude 0.6–1.2 px.
- **Photographs.** High contrast, slightly crushed blacks, lifted mids, film grain (monochrome, 1–1.5 px, ±7%), and a faint dust/scratch layer. They are **cut out**: either a hard rectangular crop (square corners, no border, no shadow) or a silhouette cut along the figure. Cutouts are clean, not feathered. On paper they are neutral grey monotone. On the band they become red monotone: the photo's highlights fall into the band red and vanish into it, so only the darks print as maroon.
- **Black ink.** Text is crisp, solid and fully opaque. Ink does not glow, blur or cast shadows. Nothing in this style has a drop shadow, ever.
- **Wear.** One deterministic grain layer over the whole frame (luminance noise ±2%) that "boils", changing its seed at 12 fps, never every frame, so the print feels alive without flicker.

All textures come from a seeded PRNG (for example mulberry32) and a seeded value-noise function, generated once into offscreen canvases at startup and reused. **Tiled textures must be seamless:** use *periodic* value noise (lattice coordinates taken modulo the period, with the tile size an exact multiple of the noise scale). Otherwise a faint horizontal seam crosses the frame every tile height as the camera scrolls, and it is very visible on flat paper. Nothing random is computed per frame from an unseeded source.

## 5.3 Typography

- **Display face:** a tall, tight, all-caps condensed grotesk. Use **Bebas Neue** (free, includes Turkish and Latin-Extended glyphs). Fallback: Anton, then Oswald 700.
- **Text face:** the same Bebas Neue for short labels. For body lines longer than about 6 words use **Oswald 500** in caps for legibility at phone size. Install from npm `@fontsource/bebas-neue` and `@fontsource/oswald` and load the `latin` + `latin-ext` woff2 files with `@font-face`. Wait for `document.fonts.ready` before drawing.
- **Year numerals:** the signature. A four-digit year is split **into two stacked lines** ("19" over "52"), set in Bebas Neue at 18–22% of frame width per line, leading 0.82, white on the band, flush against the band's edge so the numerals straddle or kiss it. Where a numeral sticks out over paper, its overhang is printed **red**, not white (the crossing rule).
- **Headlines:** Bebas Neue caps, 5–7% of frame width, red over paper (white over the band). An optional second headline line in black at about 70% of the size gives the "kicker" (the reference habit of a red name followed by a black qualifier).
- **Body:** 2.4–3.0% of frame width (never below 28 px on a 1080-wide frame), caps, tracking +2%, leading 1.18, 3–6 lines maximum, ragged. Body to the **left** of the band is **right-aligned** so its ragged edge faces away and its straight edge faces the band. Body to the right is left-aligned. Key words inside body are **highlighted by ink**: red over paper, white over the band. No bold, no underline, no boxes.
- **Ruler years:** tiny (1.6–2% of width) Bebas Neue in black, stacked along the outside edge of the band with even spacing, like the tick labels of a measuring rule.
- **Title block:** a short red rule (3–4 px tall, 1/4 of the column wide) above a stacked headline in which one word is red and the others black, all caps, leading 0.9.
- **Entrances and exits:** type never fades in as a whole. Each line rises 40–70% of its own height from behind a clip mask the exact size of its line box (a letterpress "slot" reveal), staggered 50–70 ms per line, with expo-out easing over 0.35–0.5 s. Exits are cuts or the camera moving on. Type does not animate out unless it is replaced in place.

## 5.4 Composition habits

- **The spine.** One vertical band occupies 22–26% of the frame width. It sits slightly off-centre (its centre at 42–48% of the width), so one side has a wide text column and the other a narrower one. Within a video it keeps one constant x position and width (except during the signature transition). Composition alternates *across* it: a milestone on the left, the next on the right.
- **The long scroll.** The video is one tall printed sheet, several screens high, and the camera travels down it. Content is laid out in **world coordinates** along the spine. Scenes are positions on the sheet, not separate slides, and what was just explained stays printed above and slides off the top as the camera continues.
- **Hugging the edges.** Text blocks align to the band edges with a constant 3–4% gap. Big year numerals touch or overlap the edge. Photos are placed so that **20–60% of their area crosses the band**, which makes the colour split visible. A photo entirely on paper or entirely on the band is wasted.
- **Scale contrast.** In every held frame there is one giant element (a stacked year, a cut-out figure or a counter), one medium element (a headline) and small text. Ratios of 8:1 or more between the biggest and the smallest type are normal.
- **Empty paper is allowed and required.** At least 30% of each frame is plain paper. Do not fill corners with decoration.
- **Bottom/edge collage for crowds and moments of many.** When a scene is about many people or many items, cut-out figures overlap in a dense frieze along the bottom edge, mixing grey (over paper) and red (over band) figures.
- **Margins.** Outer safe margin 6% left/right and 5% top/bottom. Nothing readable outside it.
- **Density on the scroll.** Place milestones about 0.65 screen heights apart in world space, and hold the camera so that the current milestone starts about 20% down the frame. The tail of the previous milestone and the ruler of the next one should then both be visible. Photos should be large: 60–65% of the frame width and 22–25% of its height. A frame whose lower half is empty paper is too sparse; the reference is dense.

## 5.5 Signature devices

1. **The crossing rule:** photos turn red monotone and type turns white exactly where they overlap the band, with a pixel-sharp split along the band edge (not a gradient).
2. **Stacked split year:** four-digit years broken into two huge lines, white on red, against the band edge.
3. **The ruler:** small sequential years ticking down the outside of the band, so the band reads as a measured timeline. They thin out or space apart when time jumps.
4. **Cut-out archival photography:** hard crops and silhouettes with grain, never rounded corners, frames or shadows.
5. **One emblem at the top of the spine:** a single small flat mark relevant to the topic (a brand mark, a simple pictogram, a star). Black or white, never decorative clutter. Use the topic's own symbol, never one from the reference.

## 5.6 Technical implementation (build it exactly this way)

**Renderer:** one `<canvas>` at the native resolution (for example 1080×1920), with Canvas 2D only. No DOM text, no CSS animation and no WebGL are needed. Set `ctx.imageSmoothingQuality = 'high'`.

**Determinism:** `seek(t)` clears and redraws everything from `t`. All motion is a pure function of `t` and named keyframes. Seeded PRNG: `mulberry32(seed)`. Value noise: a 1D and 2D lattice hash with smoothstep interpolation, seeded. Never call `Math.random()`.

**World and camera:** define the sheet in world units (1 unit = 1 px at camera scale 1). Store every element with world `x, y, w, h` and appearance times. The camera has `y` (top of the view in world coordinates) and an optional `scale` (1.0 default, at most 1.25 push-in). Before drawing world content, set `ctx.setTransform(s,0,0,s, -camX*s, -camY*s)`. The camera path is a list of keys `{t, y, scale}` interpolated with `easeInOutCubic` between keys. Between moves there are **holds** of at least 1.6 s (2.2 s if a body text appears).

**Layer order each frame:**
1. **Paper.** Pre-render a paper tile (for example 1080×1080) into an offscreen canvas: base colour, low-frequency mottling through value noise, specks and fibres. Draw it tiled in world space, so it scrolls with the camera, which proves it is a sheet.
2. **Band.** Pre-render a band strip texture (band width × 2048, tiled vertically): flat `#E22228`, ±3% mottling, paper-coloured knock-out specks and faint scratches. Draw it into a clip path whose two long edges are displaced by 1D noise (±1 px). The band can have a top end (for an intro "ink roll") whose edge is ragged: noise ±4 px horizontally, drawn as a polygon.
3. **Photos with the crossing rule.** At load time, for every photo build two offscreen canvases from the source image:
   - `grey`: luminance `L = 0.3R+0.59G+0.11B`, contrast curve `L' = clamp((L-0.5)*1.35+0.5+0.03)`, then map L' to the ramp `#2A2627 → #D9D3CE`, then add grain.
   - `red`: the same L', mapped to the ramp `#3A0A0E → #E22228`. Where `L' > 0.82`, push toward the exact band red so highlights merge into the band.
   Then add the same grain. Silhouette cut-outs need an alpha mask: either a supplied PNG with alpha, or an author-drawn polygon/path for the figure, applied with `destination-in`. To draw a photo: draw `grey` clipped to *the inverse of the band rect*, then draw `red` clipped to *the band rect*. Use `ctx.save(); ctx.beginPath(); ctx.rect(...); ctx.clip(); ... ctx.restore()`. For the inverse, clip to two rects (left of band and right of band).
4. **Type with the crossing rule.** Draw every string twice: once in its paper ink (red or black) clipped outside the band, once in its band ink (white) clipped inside the band. Write a helper `drawCrossText(str, x, y, opts)` that does this, and use it for *all* text, so the rule cannot be forgotten.
5. **Diagram marks** (lines, ticks, bars, counters) follow the same rule through a helper `drawCross(fn)` that calls the draw function twice with two inks and two clips.
6. **Grain overlay.** Pre-render 6 full-frame grain canvases (seeded, luminance ±2%, 1 px). Draw `grain[floor(t*12) % 6]` with `globalCompositeOperation = 'multiply'` at about 35% alpha, then `'screen'` with a second one at about 20%. This is the print boil.
7. **Screen-space elements** (rare): only the signature transition and the final logo card ignore the camera.

**Line reveal helper:** `revealLine(text, x, y, size, t0, dur)` clips to the line box `[x, y - size*0.85, width, size*1.0]` and draws the text offset by `(1 - easeOutExpo(p)) * size * 0.6` downward. Use it for headlines and body lines with a stagger.

**Never show a block's content before its time.** The next milestone is often already inside the frame before the camera reaches it. Its numerals must be invisible until about 0.4 s before the roll starts, then slot in from blank showing the *previous* year, and then roll to the new one. Counters start from blank, never from a visible "0".

**Odometer helper for years and numbers:** each digit is drawn in a clip box one line high, and the column of digits translates vertically from the previous value's digit to the new one. Use `easeInOutCubic` over 0.6–0.9 s, with digits further left starting up to 80 ms later (mechanical carry feel). Use it whenever a year changes into the next milestone's year, and for counters.

**Leading with diacritics:** stacked display lines need leading of at least 0.92 em, so that accents and dots (Ü, İ, Ş, Ç) never touch the line above.

**Text measurement:** before layout, measure every body line with `ctx.measureText` and **wrap to the column width yourself**. Assert in code that no line exceeds its column. Log a warning and shrink the size by 5% steps if it does.

**Image loading:** all photos are local files in the project folder. Preload with `new Image()` and `await img.decode()`. Build all offscreen canvases inside an async `init()`, then set `window.ready = true`. The renderer waits for `window.ready` and for `document.fonts.ready`.

**Render script:** Playwright with `deviceScaleFactor: 1` and the viewport equal to the canvas size. For each frame: `await page.evaluate(t => seek(t), i/fps)`, then a canvas `toDataURL('image/png')` (or a screenshot of the canvas element), written as `frames/%05d.png`. Encode with `ffmpeg -framerate 30 -i frames/%05d.png -c:v libx264 -pix_fmt yuv420p -crf 17 -preset slow out/final.mp4`. Pipe frames to ffmpeg's stdin if disk is tight.

## 5.7 Signature motion

Everything moves the way printed paper and ink would move on a table under a camera: firm, flat and confident, with no wobble and no bounce, and nothing floating.

- **Camera travel down the spine** is the main motion. Moves last 0.9–1.4 s with `easeInOutCubic`, and holds last 1.6–3 s. During a move the ruler years stream past, which sells the passage of time. A very slow drift (0.5–1% of frame height per second) continues during holds, so no frame is frozen.
- **Stamp (big numerals, emblems, award marks):** appear at 112% scale and land at 100% in 5–7 frames with `easeOutCubic`, with no overshoot. On landing there is a 1-frame 2% darkening of the ink. Nothing fades in.
- **Paper slide (photos):** a photo enters by sliding 6–10% of the frame width toward its final position from the side it lies on, in 0.45–0.6 s with `easeOutExpo`, while its clip opens from the band edge outward (a rectangular mask growing from 0 to full width). It is as if the photo were pulled out from under the band.
- **Ink roll (the band itself, at the start):** the band's lower end travels down the frame in 0.8–1.0 s with `easeOutQuart`, its ragged leading edge visible, like a roller laying ink.
- **Line slot reveal** for all text, as in 5.3.
- **Odometer** for years and counters, as in 5.6.
- **Hierarchy of timing:** for each milestone, first the camera arrives, then the year stamps or rolls (0.0 s), then the photo slides in (+0.15 s), then the headline (+0.35 s), then the body lines (+0.55 s, staggered), then small ruler or diagram details (+0.8 s). The viewer's eye is led from the big thing to the small thing.

## 5.8 Transitions

- **Default: no transition.** The camera simply continues down the sheet to the next milestone, and the previous one scrolls off the top. Hard cuts are allowed between chapters if the camera would otherwise travel too long.
- **Signature transition 1, "Band flood" (for chapter changes such as eras or parts):** the band widens symmetrically from its own width to the full frame in 0.45 s (`easeInCubic`), so the screen becomes solid distressed red. A chapter word in giant white Bebas Neue (40–55% of the frame width, stacked if needed) stamps in the centre and holds for 0.8–1.0 s. Then the band contracts back to its normal width in 0.5 s (`easeOutCubic`), revealing the next section of the sheet, which is already printed underneath. The ragged band edges stay visible during the widening.
- **Signature transition 2, "Ruler whip" (for a large jump in time):** a fast camera move (0.6 s) down the spine during which ruler years stream by. Fake the motion streak by drawing the ruler and band texture 5 times with a vertical offset spread of up to 6% of the frame height at alpha 0.2 each. No Gaussian blur.

Use each signature transition at most 2–3 times per video.

## 5.9 Information design

- **Timelines** are native: milestones sit along the spine, on alternating sides, with the ruler as the scale. When time gaps are uneven, show it: the ruler spacing stays constant, so long gaps produce long stretches of ticking years.
- **Big numbers** (quantities, capacities, counts) are odometer counters in Bebas Neue at year size, with the unit in black caps underneath at body size. They follow the crossing rule.
- **Comparisons and growth** are flat bars made of band red, growing horizontally from the band edge outward, with no rounded ends. Values are labelled in black at the bar end.
- **Networks and partners** are horizontal **leader lines** (2 px black over paper, white over the band) running from the spine to a label, with a small solid square (8–10 px) where the line meets the band. Partner or brand names are set as headline text and the year as a small ruler year. Use authentic logos when they exist and are supplied. Otherwise use the name in type.
- **Lists** (categories, fields, areas) are ruled lists: a thin black hairline between items, a small two-digit index in red ("01", "02"…) on the left, and the item in caps. Items reveal top-to-bottom with the slot reveal, 90–120 ms apart.
- **Repeated achievements** (awards, wins) are tally stamps: small identical red squares or the year in a stamp box, appearing with the stamp motion, one per occurrence, so the count is seen, not read.
- **The future or the unknown:** after the last known date, the band continues as **diagonal hatching** (red 45° stripes, 10 px stripe and 10 px gap, on paper) instead of solid red, and the ruler years are drawn as **outlined** (stroke-only) numerals. The band is literally not printed yet. This is the style's way to say "next".
- **Readability:** on a phone at 9:16, body text must be at least 28 px on a 1080-wide canvas, with at most 6 lines per block and 1 block plus 1 headline per hold. A hold must last at least 0.3 s per body line plus 1.2 s.

## 5.10 Sound

Only if sound effects are enabled. Keep them dry and physical, quiet and sparse (at most one per milestone).

- Stamps: `rubber stamp`, `stamp paper thud`, `letterpress`.
- Photo slides: `paper slide`, `paper swipe`, `photo paper`.
- Ink roll and band flood: `paint roller`, `ink roller`, `printing press`.
- Ruler whip and odometer: `mechanical counter`, `film reel`, `typewriter carriage`.
- Chapter stamps: `heavy stamp`, `book close thud`.

No whooshes, risers or cinematic booms. They belong to another style.

## 5.11 Cheap shortcuts to avoid

1. **Putting an untouched colour photo on a red rectangle.** That kills the style. Always build the grey and red monotone versions and split them sharply at the band edge, for every photo, every frame.
2. **Fading things in and out with opacity.** Use slot reveals, stamps, paper slides and masks. A global `globalAlpha` ramp on a whole element is not allowed, except for grain and transition streaks.
3. **A uniform noise filter used as "texture".** Print texture is sparse specks, knocked-out dust in the red and a faint boiling grain. It is never a fog of per-pixel noise at high strength, and never CSS `filter: blur()` or `drop-shadow`.
4. **Regular-width or default fonts, mixed case, or centred text.** Everything is condensed caps, aligned to the band edges, ragged on the outside. If text looks like a corporate slide, it is wrong.
5. **Rounded corners, borders, card backgrounds, shadows and glows** on photos or text. Cut-outs are hard-edged and sit directly on paper or ink.
6. **Layouts symmetric around the centre and "slides" that replace each other.** Content lives along one long sheet and the camera travels down it. Things stay printed after they are explained.

## 5.12 Notes

(Lessons from user feedback are added here, in their words.)
