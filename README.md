# explainer-video

A Claude Code plugin that turns a concept into a narrated 1080p 3D video, with a neural voice, captions, and motion timed to the words. It needs no API keys.

## Install

In Claude Code:

```
/plugin marketplace add kenaki/explainer-video
/plugin install explainer-video@explainer-video
```

Then ask for a video, for example "make an explainer video about hash maps".

## Setup

Claude runs the setup the first time you ask for a video. To run it yourself from a clone of this repo:

```bash
bash skills/explainer-video/scripts/setup.sh
```

It needs Python 3.10 to 3.14 and curl, and installs the rest without sudo:

- the Kokoro-82M voice model and its Python engine
- Three.js and the Inter font
- Playwright, plus Chromium if you don't have Chrome
- ffmpeg, if you don't have it

This takes about 500 MB in `~/.explainer-video`, and ends with a self-test of the voice, the 3D rendering and ffmpeg. After setup, rendering works offline.

Tested on macOS (Apple silicon). Linux is supported by the script but not yet tested. On Windows, use WSL.

## What's inside

- `skills/explainer-video/SKILL.md`: the instructions Claude follows
- `skills/explainer-video/scripts/`: the setup script and rendering engine
- `skills/explainer-video/examples/`: a minimal starter scene and a full two-minute video on how LLMs work
