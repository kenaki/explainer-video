import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PALETTE = { paper: '#ECE7DC', ink: '#1E2430', mute: '#6A6E78', blue: '#0F4FB8', pale: '#C4DCF7', orange: '#DE6B1F', green: '#2F8A66', plum: '#8A2F62', tile: '#FBF9F4' };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const ease = { inout: p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, out: p => 1 - (1 - p) ** 3, lin: p => p,
  back: p => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2 };
export const rnd = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export function createStage(tl) {
  const [W, H] = tl.size, U = H / 1080;
  const gl = document.createElement('canvas'), out = document.createElement('canvas');
  gl.width = out.width = W; gl.height = out.height = H;
  const ctx = out.getContext('2d', { alpha: false });
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(PALETTE.paper); scene.fog = new THREE.Fog(PALETTE.paper, 30, 70);
  const camera = new THREE.PerspectiveCamera(35, W / H, .1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#d8d2c6', 1.75));
  const sun = new THREE.DirectionalLight('#fffaf2', 2.2); sun.position.set(-7, 16, 11); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -12, near: 1, far: 50 }); scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .24 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  let now = 0, hud = [];
  const S = { THREE, scene, camera, renderer, tl, W, H, floor, sun, colors: PALETTE, clamp, lerp, ease, rnd };
  Object.defineProperty(S, 't', { get: () => now });

  // ---- time
  S.cue = id => { const c = tl.cues[id]; if (!c) throw new Error('no line with id ' + id); return c; };
  S.sceneAt = id => { const s = tl.scenes.find(x => x.id === id); if (!s) throw new Error('no scene ' + id); return s; };
  S.current = () => tl.scenes.find(s => now < s.end) || tl.scenes.at(-1);
  // time a word is spoken, estimated from its position in the line
  S.word = (id, w, nth = 0) => { const c = S.cue(id); let i = -1; for (let k = 0; k <= nth; k++) i = c.say.toLowerCase().indexOf(w.toLowerCase(), i + 1);
    if (i < 0) throw new Error(`"${w}" is not in line ${id}`); return c.start + (c.end - c.start) * i / c.say.length; };
  // 0..1 progress that begins at an absolute time
  S.from = (start, dur = .7, e = ease.inout) => e(clamp((now - start) / dur));
  S.on = (id, off = 0, dur = .7, e = ease.inout) => S.from(S.cue(id).start + off, dur, e);
  S.off = (id, off = 0, dur = .5) => 1 - S.from(S.cue(id).end + off, dur);

  // ---- camera: keys = [{t, pos:[x,y,z], look:[x,y,z], dur}] ; each move takes dur seconds from t
  S.cameraPath = keys => { let p = keys[0].pos.slice(), l = keys[0].look.slice();
    for (const k of keys.slice(1)) { const q = ease.inout(clamp((now - k.t) / (k.dur ?? 1.6))); if (!q) continue;
      p = p.map((v, i) => lerp(v, k.pos[i], q)); l = l.map((v, i) => lerp(v, k.look[i], q)); }
    const d = Math.sin(now * .35); camera.position.set(p[0] + d * .25, p[1] + Math.cos(now * .28) * .08, p[2]); camera.lookAt(...l); camera.updateMatrixWorld(); };

  // ---- objects
  S.material = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .62, metalness: 0, ...o });
  S.box = (w, h, d, color, o = {}) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(.07, h * .3, w * .3, d * .3)), S.material(color, o)); m.castShadow = !o.transparent; m.receiveShadow = !o.transparent; return m; };
  // a block with a word on its front face
  S.tile = (text, { w = 1.3, h = .56, d = .5, fill = PALETTE.tile, ink = PALETTE.ink, size = .5, weight = 600 } = {}) => {
    const g = new THREE.Group(), body = S.box(w, h, d, fill), c = document.createElement('canvas'), k = 360;
    c.width = w * k; c.height = h * k; const x = c.getContext('2d'); let px = h * k * size; x.font = `${weight} ${px}px Inter`;
    const fit = c.width * .88 / x.measureText(text).width; if (fit < 1) { px *= fit; x.font = `${weight} ${px}px Inter`; }
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * .53);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); face.position.z = d / 2 + .004;
    g.add(body, face); g.body = body; g.face = face;
    g.setOpacity = a => { for (const m of [body.material, face.material]) { m.transparent = true; m.opacity = a; } body.castShadow = a > .9; };
    return g; };
  // many cubes that move and recolor every frame: set(i, x,y,z, sx,sy,sz, color)
  S.blocks = (n, size = 1) => { const m = new THREE.InstancedMesh(new RoundedBoxGeometry(size, size, size, 2, size * .1), S.material('#ffffff'), n);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const o = new THREE.Object3D(), col = new THREE.Color();
    m.set = (i, x, y, z, sx, sy, sz, color) => { o.position.set(x, y, z); o.scale.set(Math.max(sx, 1e-4), Math.max(sy, 1e-4), Math.max(sz, 1e-4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(color)); };
    m.flush = () => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }; return m; };
  // a tube along a curve; .grow(p) reveals it, .at(p) gives a point on it
  S.tube = (points, r, color) => { const curve = points instanceof THREE.Curve ? points : new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg = 64, rad = 10;
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, rad), S.material(color)); m.castShadow = true;
    m.grow = p => { m.visible = p > .001; m.geometry.setDrawRange(0, Math.round(clamp(p) * seg) * rad * 6); }; m.at = p => curve.getPointAt(clamp(p)); return m; };
  S.arch = (a, b, lift, r, color) => S.tube(new THREE.CubicBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(a[0], a[1] + lift, a[2]), new THREE.Vector3(b[0], b[1] + lift, b[2]), new THREE.Vector3(...b)), r, color);
  const ca = new THREE.Color(), cb = new THREE.Color();
  S.mix = (a, b, p) => '#' + ca.set(a).lerp(cb.set(b), clamp(p)).getHexString();

  // ---- text: always sharp, drawn over the 3D picture. at = [x,y,z] in the world, or {x,y} as a 0..1 screen position
  S.label = (text, at, o = {}) => { if ((o.alpha ?? 1) > .01) hud.push({ text, at, ...o }); };
  const v = new THREE.Vector3();
  function drawHud() { for (const l of hud) { let x, y;
      if (Array.isArray(l.at)) { v.set(...l.at).project(camera); if (v.z > 1) continue; x = (v.x + 1) / 2 * W; y = (1 - v.y) / 2 * H; } else { x = l.at.x * W; y = l.at.y * H; }
      const px = (l.size ?? 34) * U; ctx.globalAlpha = clamp(l.alpha ?? 1); ctx.font = `${l.weight ?? 600} ${px}px Inter`; ctx.textAlign = l.align ?? 'center'; ctx.textBaseline = 'middle';
      const lines = l.text.split('\n'), lh = px * 1.28;
      if (l.bg) { const w = Math.max(...lines.map(s => ctx.measureText(s).width)), pad = px * .55, h = lh * lines.length + pad * .9, x0 = ctx.textAlign === 'center' ? x - w / 2 : ctx.textAlign === 'right' ? x - w : x;
        ctx.fillStyle = l.bg; ctx.beginPath(); ctx.roundRect(x0 - pad, y - h / 2, w + pad * 2, h, px * .35); ctx.fill(); }
      ctx.fillStyle = l.color ?? PALETTE.ink; lines.forEach((s, i) => ctx.fillText(s, x, y + (i - (lines.length - 1) / 2) * lh)); }
    ctx.globalAlpha = 1; }

  // ---- captions: each line split into short pieces at punctuation, timed by length
  const MAX = 56, pretty = x => x.replace(/(^|[\s(])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/'/g, '\u2019');
  const halve = x => { if (x.length <= MAX) return [x]; const w = x.split(' '), n = Math.ceil(x.length / MAX), goal = x.length / n, out = []; let cur = '';
    for (const k of w) { if (cur && cur.length + k.length / 2 > goal && out.length < n - 1) { out.push(cur); cur = k; } else cur = cur ? cur + ' ' + k : k; } return [...out, cur]; };
  const caps = Object.values(tl.cues).flatMap(c => { const parts = [];
    for (const s of c.text.match(/[^.?!:]+[.?!:]*["']?\s*/g) || [c.text]) { let cur = '';
      for (const ph of s.trim().match(/[^,]+,?["']?\s*/g) || [s]) { const q = ph.trim(); if (cur && cur.length + q.length + 1 <= MAX) cur += ' ' + q; else { if (cur) parts.push(...halve(cur)); cur = q; } } if (cur) parts.push(...halve(cur)); }
    const tot = parts.reduce((a, p) => a + p.length, 0); let t = c.start; return parts.map(p => { const d = (c.end - c.start) * p.length / tot, r = { text: pretty(p), a: t, b: t + d }; t += d; return r; }); });
  S.captions = caps;
  function caption() { const c = caps.find((c, i) => now >= c.a - .05 && now < Math.min(c.b + .35, caps[i + 1]?.a - .05 || 1e9)); if (c) hud.push({ text: c.text, at: { x: .5, y: .925 }, size: 38, weight: 500, color: '#fff', bg: 'rgba(30,36,48,.88)' }); }
  function chapter() { const s = S.current(); if (!s.chapter) return; const a = clamp((now - s.start) / .5) * clamp((s.end - now) / .3);
    hud.push({ text: s.chapter, at: { x: .045, y: .075 }, size: 36, weight: 600, align: 'left', alpha: a }); }

  S.frame = (t, draw) => { now = t; hud = []; draw(t); sun.target.updateMatrixWorld(); renderer.render(scene, camera); ctx.drawImage(gl, 0, 0); chapter(); caption(); drawHud(); return out.toDataURL('image/jpeg', .93).split(',')[1]; };
  return S;
}
