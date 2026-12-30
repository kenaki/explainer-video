---
name: explainer-video
description: Use when Ken asks for an explainer, lesson or concept video, a 3D or narrated animation, or "make a video about X" to learn from. Renders a narrated 3D MP4 offline.
---

# Explainer video

Turns a concept into a narrated 1080p 3D video: neural voice, captions, and motion timed to the words. Everything runs in the workspace with no API keys. `scripts/` holds the engine, `examples/llm/` a full two-minute video, `examples/starter/` the smallest scene that works.

## Before building
- If the topic or depth is unclear, ask one question: what Ken already understands, or which part is fuzzy. If he has already said, skip it and build.
- Look up anything that isn't settled textbook knowledge in primary sources. If he gave slides, notes or a paper, stay inside that material and name it in the reply.
- Aim for 60 to 120 seconds and one idea. Offer a series for bigger topics.

## Steps
Paths below are relative to this skill's folder. Work in a copy, never in the skill folder.

1. `bash scripts/setup.sh` once per machine or workspace. It installs everything (Kokoro voice, Three.js, font, Playwright, ffmpeg, and Chromium if there is no Chrome) into `~/.explainer-video` and ends with a self-test. It needs Python 3.10+ and is safe to run again.
2. Make a project folder with `script.json` and `scene.js`. Read `examples/starter/` first, then `examples/llm/` for richer patterns.
3. `python3 scripts/make.py PROJECT voice` writes the narration and prints when each line starts and ends.
4. `python3 scripts/make.py PROJECT frames` saves a still near the end of every line plus contact sheets in `build/stills/`. Look at every sheet. Then check the moments in between, `frames 12.5 31 ...`, above all camera moves and the busiest frames. Fix before rendering.
5. `python3 scripts/make.py PROJECT render` in the background, about 0.15 s per frame on two cores. Check that it finished, then send the MP4.
6. To change one scene, edit it and run `render SCENE_ID`: only that scene is drawn again, and the file is rejoined. If the wording changes, run `voice` first and render everything, since later timings move.

## Writing the script
- Spoken English: short sentences, one new idea per line, 8 to 25 words. Define a term the moment it appears.
- Follow one concrete example from start to finish. Open with the core claim, close with a recap of 3 to 4 short beats.
- Each scene has an `id`, an optional `chapter` title and `lines`. Each line has an `id` and `text`. Use `say` when the spoken form must differ from the caption (`"text": "O(n²)", "say": "O of n squared"`) and `hold` for extra seconds of silence after it.
- Voices: `af_heart` (default), `am_michael`, `bf_emma`, `bm_george` and others. Write out symbols and formulas in `say`.

## Building scenes
`scene.js` exports `build(S)`. It creates objects once and returns `draw(t)`, which sets every position from `t` alone. Never keep state between frames: scenes are rendered separately.

- Time: `on(id, offset, dur)` runs 0 to 1 from a line's start, `off(id)` runs 1 to 0 after its end, `word(id, 'text')` estimates when a word is spoken, `from(time, dur, ease)` starts anywhere. Tie motion to `word()`, so things move as they are named.
- Objects: `S.tile(text)`, `S.box(...)`, `S.blocks(n)` for hundreds of cubes (call `flush()` after setting them), `S.arch(a, b, lift, r, color)` and `S.tube(points, r, color)` with `grow(p)`. Anything else in Three.js works through `S.THREE`.
- Text: `label(text, [x,y,z] or {x,y}, {alpha, color, size, bg})`. Captions and chapter titles are automatic.
- Camera: one `S.cameraPath([...])` call per frame. Keep still while something needs reading.

## What makes it teach
- Show the mechanism, not a slide with words on it. If a frame would still make sense as a bullet list, redraw it.
- Give each colour one meaning for the whole video.
- Keep the bottom 15% of the frame clear for captions, and labels off other objects.
- Put "illustrative" on made-up numbers. Leave out simplifications that would need unlearning.

## Reply
Send the MP4 with one line on what it covers. Say which numbers are illustrative and which sources were used. End with one question that tests the main idea, without giving the answer.
