#!/usr/bin/env python3
"""Script + scene in, narrated MP4 out.

  make.py PROJECT voice                 synthesize narration, write build/timeline.json
  make.py PROJECT frames [t ...]        save stills (default: one near the end of every line)
  make.py PROJECT render [scene ...]    render scenes (default: all), join, add sound
"""
import base64, hashlib, http.server, json, os, re, subprocess, sys, threading, time
from functools import partial
from pathlib import Path

ENGINE = Path(__file__).resolve().parent
HOME = Path(os.environ.get('EXPLAINER_HOME', Path.home() / '.explainer-video'))
SR = 24000
VENV = HOME / 'venv'
CHROMES = ('/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium')

def chrome(): return next((x for x in (os.environ.get('CHROME'), *CHROMES) if x and Path(x).exists()), None)

def load(project):
    s = json.loads((project / 'script.json').read_text())
    s.setdefault('fps', 30); s.setdefault('size', [1920, 1080])
    s.setdefault('voice', 'af_heart'); s.setdefault('speed', 1.0)
    s.setdefault('gap', 0.35); s.setdefault('scene_gap', 0.8); s.setdefault('tail', 1.6)
    return s

def voice(project):
    import numpy as np, soundfile as sf
    s, build = load(project), project / 'build'
    (build / 'lines').mkdir(parents=True, exist_ok=True)
    tts, t, audio, scenes, cues = None, 0.5, [np.zeros(int(.5 * SR), np.float32)], [], {}
    fps = s['fps']
    for si, sc in enumerate(s['scenes']):
        start = 0 if si == 0 else round(t * fps) / fps
        for li, line in enumerate(sc['lines']):
            say = line.get('say', line['text'])
            key = hashlib.sha1(f"{say}|{s['voice']}|{s['speed']}".encode()).hexdigest()[:16]
            wav = build / 'lines' / f'{key}.wav'
            if not wav.exists():
                if tts is None:
                    from kokoro_onnx import Kokoro
                    tts = Kokoro(str(HOME / 'kokoro-q8.onnx'), str(HOME / 'voices.npz'))
                a, sr = tts.create(say, voice=s['voice'], speed=s['speed'], lang=s.get('lang', 'en-us'))
                assert sr == SR
                sf.write(wav, a, SR)
            a, _ = sf.read(wav, dtype='float32')
            last = li == len(sc['lines']) - 1
            pause = (s['scene_gap'] if last else s['gap']) + line.get('hold', 0)
            if last and si == len(s['scenes']) - 1: pause = s['tail']
            cues[line['id']] = dict(start=round(t, 3), end=round(t + len(a) / SR, 3), text=line['text'], say=say)
            pad = np.zeros(int(pause * SR), np.float32)
            audio += [a, pad]; t += (len(a) + len(pad)) / SR
        scenes.append(dict(id=sc['id'], chapter=sc.get('chapter', ''), start=start, end=None))
    total = round(t * fps) / fps
    for i, sc in enumerate(scenes): sc['end'] = scenes[i + 1]['start'] if i + 1 < len(scenes) else total
    sf.write(build / 'narration.wav', np.concatenate(audio), SR)
    tl = dict(title=s.get('title', ''), fps=fps, size=s['size'], duration=total, scenes=scenes, cues=cues)
    (build / 'timeline.json').write_text(json.dumps(tl, indent=1))
    print(f'narration {total:.1f}s, {len(cues)} lines')
    for k, c in cues.items(): print(f"  {c['start']:7.2f} {c['end']:7.2f}  {k:10} {c['text'][:70]}")
    return tl

class Handler(http.server.SimpleHTTPRequestHandler):
    roots = {}
    def log_message(self, *a): pass
    def translate_path(self, path):
        path = path.split('?')[0].lstrip('/')
        head, _, rest = path.partition('/')
        root = self.roots.get(head)
        if root is None: return '/nonexistent'
        p = (root / rest).resolve()
        return str(p) if p.is_relative_to(root.resolve()) else '/nonexistent'

class Browser:
    def __init__(self, project):
        Handler.roots = {'engine': ENGINE, 'project': project, 'three': HOME / 'node_modules' / 'three', 'inter': HOME / 'node_modules' / '@fontsource' / 'inter'}
        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.project = project
    def __enter__(self):
        from playwright.sync_api import sync_playwright
        w, h = load(self.project)['size']
        self.pw = sync_playwright().start()
        opts = dict(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-networking'])
        if chrome(): opts['executable_path'] = chrome()
        self.b = self.pw.chromium.launch(**opts)
        self.page = self.b.new_page(viewport=dict(width=w, height=h))
        errs = []
        self.page.on('pageerror', lambda e: errs.append(str(e)))
        self.page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
        self.page.goto(f'http://127.0.0.1:{self.srv.server_port}/engine/player.html')
        try: self.page.wait_for_function('window.ready===true', timeout=60000)
        except Exception: sys.exit('scene failed to load:\n' + '\n'.join(errs or ['no error reported']))
        return self
    def jpeg(self, t): return base64.b64decode(self.page.evaluate('t=>window.renderFrame(t)', t))
    def __exit__(self, *a): self.b.close(); self.pw.stop(); self.srv.shutdown()

def timeline(project):
    f = project / 'build' / 'timeline.json'
    return json.loads(f.read_text()) if f.exists() else voice(project)

def frames(project, times):
    tl = timeline(project); out = project / 'build' / 'stills'; out.mkdir(parents=True, exist_ok=True)
    if not times: times = [max(c['start'], c['end'] - .3) for c in tl['cues'].values()]
    for f in out.glob('*.jpg'): f.unlink()
    with Browser(project) as b:
        for t in times: (out / f'{t:07.2f}.jpg').write_bytes(b.jpeg(t))
    names = sorted(out.glob('*.jpg')); cols = 2 if len(names) > 1 else 1
    for n in range(0, len(names), 6):
        part = names[n:n + 6]; lst = out / 'l.txt'
        lst.write_text(''.join(f"file '{p.name}'\n" for p in part))
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-vf',
            f'scale=960:-2,tile={cols}x{(len(part) + cols - 1) // cols}:padding=8', '-frames:v', '1', str(out / f'sheet{n // 6}.png')], check=True)
        lst.unlink()
    print('stills:', out)

def render(project, only):
    s, tl = load(project), timeline(project); out = project / 'build' / 'scenes'; out.mkdir(parents=True, exist_ok=True)
    fps = tl['fps']; t0 = time.time(); done = 0
    todo = [x for x in tl['scenes'] if not only or x['id'] in only]
    total = sum(round((x['end'] - x['start']) * fps) for x in todo)
    with Browser(project) as b:
        for sc in todo:
            a, z = round(sc['start'] * fps), round(sc['end'] * fps); tmp = out / f"{sc['id']}.part.mp4"
            ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(fps), '-i', '-',
                '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-video_track_timescale', '15360', str(tmp)], stdin=subprocess.PIPE)
            for f in range(a, z):
                ff.stdin.write(b.jpeg(f / fps)); done += 1
            ff.stdin.close()
            if ff.wait(): sys.exit('ffmpeg failed on ' + sc['id'])
            tmp.rename(out / f"{sc['id']}.mp4")
            print(f"{sc['id']}: {done}/{total} frames, {time.time() - t0:.0f}s", flush=True)
    missing = [x['id'] for x in tl['scenes'] if not (out / f"{x['id']}.mp4").exists()]
    if missing: return print('not joined, missing scenes:', missing)
    lst = project / 'build' / 'list.txt'; lst.write_text(''.join(f"file 'scenes/{x['id']}.mp4'\n" for x in tl['scenes']))
    name = re.sub(r'[^\w .-]+', '', s.get('title') or project.name).strip().replace(' ', '-') + '.mp4'
    final, tmp = project / name, project / ('part-' + name)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-i', str(project / 'build' / 'narration.wav'),
        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-c:a', 'aac', '-b:a', '160k',
        '-t', str(tl['duration']), '-movflags', '+faststart', str(tmp)], check=True)
    tmp.rename(final); print('done:', final)

def check():
    # a real run of every part: speak one line, draw one frame, encode it
    import shutil, tempfile
    with tempfile.TemporaryDirectory() as d:
        p = Path(d).resolve()
        for f in ('script.json', 'scene.js'): shutil.copy(ENGINE.parent / 'examples' / 'starter' / f, p / f)
        voice(p); frames(p, [3.0])
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(p / 'build' / 'stills' / '0003.00.jpg'), '-i', str(p / 'build' / 'narration.wav'),
            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', str(p / 'check.mp4')], check=True)
    print('voice, 3D rendering and ffmpeg work')

if __name__ == '__main__':
    # setup.sh installs into its own Python environment: switch to it, so plain python3 works
    if (VENV / 'bin' / 'python').exists() and Path(sys.prefix).resolve() != VENV.resolve():
        os.execv(str(VENV / 'bin' / 'python'), [str(VENV / 'bin' / 'python'), *sys.argv])
    os.environ['PATH'] += os.pathsep + str(HOME / 'bin')
    if sys.argv[1:] == ['--has-browser']: sys.exit(0 if chrome() else 1)
    if sys.argv[1:] == ['--check']: sys.exit(check())
    if len(sys.argv) < 3: sys.exit(__doc__)
    p, cmd, rest = Path(sys.argv[1]).resolve(), sys.argv[2], sys.argv[3:]
    if cmd == 'voice': voice(p)
    elif cmd == 'frames': frames(p, [float(x) for x in rest])
    elif cmd == 'render': render(p, rest)
    else: sys.exit(__doc__)
