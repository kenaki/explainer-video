import * as THREE from 'three';
export default function build(S) {
  const { on, off, cue, from, word, lerp, clamp, mix, rnd, ease, label, sceneAt, colors: C } = S;
  const D = 1.45, X = i => (i - 3.5) * D, words = ['The', 'cat', 'sat', 'on', 'the', 'mat', 'because', 'it', 'was', 'tired', '.'];
  const W = [.04, .42, .08, .03, .03, .18, .10, .12], N = 8, NC = 8, TOP = 3.75;
  const world = new THREE.Group(), train = new THREE.Group(); S.scene.add(world, train);

  const tiles = words.map(w => { const t = S.tile(w); world.add(t); return t; });
  const slot = S.tile('?', { fill: '#E4DCCB', ink: C.plum }); world.add(slot);
  const cells = S.blocks(words.length * NC); world.add(cells);
  const v = (i, c) => .1 + .85 * rnd(i * 13 + c * 3 + 1);
  const oranges = i => i === 7 ? [1, 4, 6] : [(i * 3 + 1) % 8, (i * 3 + 4) % 8], greens = i => i === 7 ? [2, 5] : [(i * 3 + 2) % 8, (i * 3 + 6) % 8];
  const color = (i, c, a, m, depth) => { let col = mix(C.pale, C.blue, v(i, c));
    if (oranges(i).includes(c)) col = mix(col, C.orange, a); if (greens(i).includes(c)) col = mix(col, C.green, m);
    if (depth > 0) { const order = (c * 5 + i * 3) % 8, k = clamp(depth * 6.5 - order); return mix(col, order % 2 ? mix(C.green, C.blue, v(i, c) * .4) : mix(C.orange, C.plum, v(i, c) * .4), k); }
    return col; };

  const arcs = W.slice(0, 7).map((w, j) => { const m = S.arch([X(j), TOP + .1, 0], [X(7), TOP + .1, 0], .7 + (7 - j) * .42, .018 + w * .16, C.orange); world.add(m); return m; });
  const beads = S.blocks(7 * 5); beads.material.color.set('#fff'); world.add(beads);
  const query = S.box(.62, .62, .3, C.orange); world.add(query);
  const keys = S.blocks(8); world.add(keys);
  const wall = S.box(.1, 4.3, 2.6, C.ink, { transparent: true, opacity: 0 }); world.add(wall);
  const rings = tiles.map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(.46, .06, 10, 4), S.material(C.green)); m.rotation.set(Math.PI / 2, 0, Math.PI / 4); m.castShadow = true; world.add(m); return m; });

  const L = 8, slabY = k => 2.6 + k * 1.05;
  const slabs = []; for (let k = 0; k < L; k++) for (const [col, dy] of [[C.orange, 0], [C.green, .45]]) { const m = S.box(12.6, .13, 2, col, { transparent: true, opacity: 0, depthWrite: false }); m.userData = { k, dy }; slabs.push(m); world.add(m); }

  const opts = [['was', .61], ['had', .12], ['looked', .05], ['wanted', .04]], BY = 11.6, BX = k => -2.9 + k * 1.6;
  const otiles = opts.map(([w]) => { const t = S.tile(w, { w: 1.4 }); world.add(t); return t; });
  const bars = S.blocks(4); world.add(bars);
  const feed = S.arch([X(7), 12.5, 0], [BX(3) + 1.15, BY - .1, 0], 1.3, .05, C.plum); world.add(feed);

  const GX = 30, GZ = 12, field = S.blocks(GX * GZ); train.add(field);
  const guess = S.tile('hid', { w: 1.9, h: .85, d: .6, ink: C.orange }), actual = S.tile('was', { w: 1.9, h: .85, d: .6, ink: C.green }); train.add(guess, actual);
  const gap = S.box(1, .16, .16, '#B5342B'); train.add(gap);
  const lossAt = u => 2.7 + 4.3 * Math.exp(-3.4 * u) + .5 * (rnd(Math.round(u * 69) + 5) - .5) * Math.exp(-1.6 * u);
  const loss = S.tube([...Array(70)].map((_, i) => [-7 + 14 * i / 69, lossAt(i / 69), -3.6]), .07, '#B5342B'); train.add(loss);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 16), S.material('#B5342B')); train.add(head);

  const T = id => sceneAt(id).start, tk = id => cue(id).start;
  const land = word('pick', 'add it') - .1, t2 = tk('loop') + .2, t3 = tk('loop') + 1.5;

  return t => {
    const id = S.current().id, inTrain = id === 'train', recap = id === 'recap', R0 = T('recap');
    world.visible = !inTrain; train.visible = inTrain;
    S.cameraPath([
      { t: 0, pos: [-2.5, 2.4, 15.5], look: [.7, 1.1, 0] },
      { t: tk('follow'), pos: [0, 2.6, 14.6], look: [0, 1.5, 0], dur: 3.5 },
      { t: T('embed') + .5, pos: [-3.2, 3.6, 13.6], look: [-.3, 1.75, 0], dur: 3 },
      { t: tk('state'), pos: [1.6, 3.3, 13.8], look: [.2, 1.8, 0], dur: 5 },
      { t: T('attn'), pos: [2.4, 4.6, 16], look: [.2, 2.6, 0], dur: 2.5 },
      { t: tk('query'), pos: [6.2, 4.9, 12.6], look: [3.3, 2.5, 0], dur: 1.8 },
      { t: tk('key'), pos: [.6, 4.4, 15.8], look: [.1, 2.8, 0], dur: 2.2 },
      { t: tk('value'), pos: [4.6, 5.6, 17.6], look: [.9, 3.2, 0], dur: 3 },
      { t: tk('mask'), pos: [-3.2, 4.6, 16], look: [1.7, 2.1, 0], dur: 2 },
      { t: T('mlp') - .2, pos: [-3.4, 4.2, 14.2], look: [-.1, 1.9, 0], dur: 2.4 },
      { t: T('stack'), pos: [-7, 7.5, 25], look: [0, 4.6, 0], dur: 2.6 },
      { t: tk('rise') + .2, pos: [7, 9.5, 27], look: [0, 5.3, 0], dur: 5.5 },
      { t: T('predict'), pos: [3, 13.6, 13], look: [.9, 12.7, 0], dur: 2.4 },
      { t: land - .2, pos: [2.2, 4.4, 20], look: [2.2, 2, 0], dur: 1.7 },
      { t: R0 - .01, pos: [-1.5, 4, 16.6], look: [.6, 2, 0], dur: .01 },
      { t: R0 + .5, pos: [1.6, 3.8, 16.6], look: [.9, 2, 0], dur: 7 }]);
    if (inTrain) { // ------------------------------------------------ training
      const a = tk('guess'), n = tk('nudge'), dur = cue('nudge').end - n;
      S.cameraPath([{ t: 0, pos: [-3, 5.8, 18.4], look: [0, 2.5, 0] }, { t: a, pos: [2.5, 6.6, 18.4], look: [0, 2.6, 0], dur: 14 }]);
      const u = S.from(n + .3, dur + .6, ease.lin), settle = 1 - u;
      for (let i = 0; i < GX * GZ; i++) { const x = i % GX, z = Math.floor(i / GX), goal = .25 + 1.1 * (Math.sin(x * .42) * Math.cos(z * .55 + x * .1) * .5 + .5), start = .15 + 1.5 * rnd(i);
        const jig = u > 0 && u < 1 ? Math.sin(t * 9 + i * 1.7) * .22 * settle : 0, h = Math.max(.1, lerp(start, goal, ease.out(u)) + jig) * from(T('train') + x * .015, .6);
        field.set(i, (x - (GX - 1) / 2) * .5, h / 2, (z - 4) * .5 + .6, .4, h, .4, mix(C.pale, C.blue, h / 1.6)); }
      field.flush();
      const g1 = from(word('guess', 'guesses') - .2, .6, ease.back), g2 = from(word('guess', 'measure') - .1, .6, ease.back), out = 1 - from(n, .5), wr = from(word('guess', 'how wrong'), .7);
      guess.position.set(-2.4, 4.6, 1); guess.scale.setScalar(Math.max(1e-4, g1 * out)); actual.position.set(2.4, 4.6, 1); actual.scale.setScalar(Math.max(1e-4, g2 * out));
      gap.visible = wr * out > .01; gap.position.set(0, 4.6, 1); gap.scale.set(Math.max(.01, 2.5 * wr * out), 1, 1);
      label("model's guess", [-2.4, 5.45, 1], { alpha: g1 * out, color: C.orange }); label('real next token', [2.4, 5.45, 1], { alpha: g2 * out, color: C.green }); label('error', [0, 5, 1], { alpha: wr * out, color: '#B5342B' });
      loss.grow(u); head.visible = u > .001; head.position.copy(loss.at(u));
      label('loss', [-7.9, 6.6, -3.6], { alpha: from(n + .2, .5), color: '#B5342B' }); label('training steps', [5.9, 3.9, -3.6], { alpha: from(n + 1.5, .5), color: C.mute, size: 30 });
      label('weights', [-6.4, 2.35, -1.4], { alpha: from(a + .6, .5), color: C.blue });
      return; }

    // ------------------------------------------------------------- shared state for the token row
    const st = id === 'stack' || id === 'predict', back = from(land - .3, .8), after = id === 'predict' && back > 0;
    const born = i => { if (recap) return i < 8 ? from(R0 - .3, .01) : i === 8 ? from(tk('r4') + .9, .7, ease.back) : 0;
      if (i < 7) return from(.35 + i * .13, .6, ease.back); if (i === 7) return from(.35 + 7 * .13, .6, ease.back);
      return [from(land, 1.4), from(t2, .7, ease.back), from(t3, .7, ease.back)][i - 8]; };
    const ghosts = on('mask', .2, .6) * (1 - from(cue('mask').end + .1, .5));
    tiles.forEach((m, i) => { const b = born(i); m.visible = true; m.setOpacity(1); m.scale.setScalar(Math.max(b, 1e-4)); m.rotation.set(0, 0, 0);
      m.position.set(X(i), .28 + (i < 8 ? (1 - b) * 1.5 : (1 - clamp(b)) * 3.5), 0);
      if (i === 8 && id === 'predict') { m.visible = back > 0; m.scale.setScalar(1); const p = from(land, 1.4), q = ease.inout(p); m.position.set(lerp(BX(0), X(8), q), lerp(BY, .28, q), Math.sin(Math.PI * q) * 3); }
      if ((i === 8 || i === 9) && ghosts > 0) { m.scale.setScalar(1); m.position.set(X(i) + .35, .28, 0); m.setOpacity(ghosts * .45); }
      else if (i >= 8 && !recap && id !== 'predict') m.visible = false; });
    // the "?" slot
    const sl = (id === 'hook' ? from(word('one', 'predicts') - .3, .6, ease.back) * (1 - from(T('embed') - .1, .5)) : recap ? from(tk('r4') - .1, .5) * (1 - from(tk('r4') + .9, .3)) : 0);
    slot.visible = sl > .01; slot.scale.setScalar(Math.max(sl, 1e-4) * (1 + .05 * Math.sin(t * 5))); slot.position.set(X(8), .28, 0);
    label('How an LLM works', { x: .5, y: .2 }, { size: 104, weight: 700, alpha: id === 'hook' ? from(.2, .6) * (1 - from(tk('follow') + .2, .6)) : 0 });
    label('next token', [X(8), .95, 0], { color: C.plum, alpha: sl });

    // cells (vectors)
    const sweepA = recap ? on('r2', .2, 1) : from(word('value', 'added') - .5, 1.4), sweepM = recap ? from(tk('r3') + .1, 1.3) : from(tk('alone') + 1.6, 2.6);
    const shrink = st ? from(T('stack') + .1, 1.6) : 0, rise = st ? from(tk('rise') + .1, 5.2, ease.inout) : 0, others = id === 'predict' ? 1 - from(tk('last') + .7, .8) : 1;
    for (let i = 0; i < words.length; i++) for (let c = 0; c < NC; c++) { const n = i * NC + c; let s = 0, y = 0, col;
        if (after) { const pop = i < 8 ? from(land + .6 + i * .04, .6, ease.back) : i === 8 ? from(land + 1.5 + c * .03, .5) : i === 9 ? from(t2 + .6 + c * .03, .5) : from(t3 + .6 + c * .03, .5); s = pop; y = .76 + c * .37; col = color(i, c, 1, 1, 0); }
        else { const pop = recap ? (i < 8 ? on('r1', .5 + i * .08 + c * .03, .5, ease.back) : 0) : i < 8 ? from(word('split', 'looked') + i * .14 + c * .05, .5, ease.back) : 0;
          const k = lerp(1, .42, shrink); s = pop * k * (i === 7 ? 1 : others); const m = clamp(sweepM * 8.5 - c);
          y = lerp(.76 + c * .37, .72 + c * .155 + rise * (slabY(L) - .5), shrink); col = st ? color(i, c, 1, 1, rise) : color(i, c, i === 7 || recap ? sweepA : sweepA * .9, m, 0); }
        cells.set(n, X(i), y, 0, .33 * s, .33 * s, .33 * s, col); }
    cells.flush();
    label('0.12\n−0.87\n1.40\n0.05\n…', [X(0) - 1.05, 2.1, 0], { alpha: id === 'embed' ? from(word('split', 'long list'), .5) * (1 - from(tk('state') + .3, .5)) : 0, color: C.blue, size: 32, weight: 500 });
    const leg = id === 'embed' ? on('state', 2.8, .6) : 0;
    label('added by attention', [X(7) + .5, 4.4, 0], { alpha: id === 'attn' ? from(word('value', 'added') - .7, .5) * (1 - from(tk('mask') + .2, .4)) : 0, color: '#fff', bg: C.orange, align: 'left', size: 30 });
    label('running state = one column per token', [0, 4.35, 0], { alpha: leg, color: C.blue });

    // ------------------------------------------------------------- attention
    const A = id === 'attn', qp = A ? from(word('query', 'sends') - .2, .7, ease.back) * (1 - from(word('score', 'softmax'), .5)) : 0;
    query.visible = qp > .01; query.scale.setScalar(Math.max(qp, 1e-4)); query.position.set(X(7), TOP + .95 + Math.sin(t * 2.4) * .05, 0); query.rotation.y = Math.sin(t * 1.5) * .5;
    label('Query: what am I looking for?', [X(7), TOP + 1.75, 0], { alpha: qp * (1 - from(tk('key') + .2, .5)), color: C.orange, size: 38 });
    label('Q', [X(7), TOP + 1.65, 0], { alpha: qp * from(tk('key') + .4, .5), color: C.orange, size: 42, weight: 700 });
    const sc = A ? from(word('score', 'softmax'), 1.3) : 0, gone = 1 - from(tk('value') + .1, .7);
    for (let j = 0; j < 8; j++) { const kp = A ? from(word('key', 'holds') - .3 + j * .09, .5, ease.back) : 0, h = lerp(.28, .12 + W[j] * 4.2, sc), hot = lerp(0, 1, sc), q = kp * gone;
      const side = j === 7 ? lerp(-.0, 0, sc) : 0; const baseY = TOP + .08 + (j === 7 && qp > .01 ? 0 : 0);
      keys.set(j, X(j) + side, baseY + h / 2, 0, .5 * q, h * q, lerp(.2, .5, sc) * q, mix(C.blue, C.orange, hot));
      label('K', [X(j), TOP + .72 + (j === 7 ? -.0 : 0), 0], { alpha: j === 7 ? 0 : kp * (1 - from(word('score', 'softmax') - .3, .4)), color: C.blue, size: 34, weight: 700 });
      label(Math.round(W[j] * 100) + '%', [X(j), TOP + .42 + h, 0], { alpha: sc * gone, color: j === 1 ? C.orange : C.ink, size: j === 1 ? 46 : 32, weight: j === 1 ? 700 : 600 }); }
    keys.flush();
    label('Key: what do I have to offer?', [X(2.5), TOP + 1.5, 0], { alpha: A ? from(word('key', 'key') - .1, .5) * (1 - from(tk('score') + .1, .4)) : 0, color: C.blue, size: 38 });
    label('Q · K  →  softmax  →  weights', [X(4), TOP + 2.6, 0], { alpha: A ? on('score', .3, .5) * off('score', .1, .3) : 0, size: 40 });
    label('weights are illustrative', { x: .955, y: .075 }, { alpha: A ? sc * (1 - on('mask', 0, .5)) : 0, size: 26, weight: 500, color: C.mute, align: 'right' });
    const flow = A ? on('value', 0, 1.4) * (1 - from(tk('mask') + .1, .7)) : recap ? on('r2', 0, .8) * (1 - from(tk('r3') - .1, .5)) : 0;
    arcs.forEach((m, j) => { m.grow(flow); });
    for (let j = 0; j < 7; j++) for (let b = 0; b < 5; b++) { const p = (t * .55 + b / 5 + j * .13) % 1, q = arcs[j].at(p), s = flow > .98 ? (.08 + W[j] * .55) * Math.sin(Math.PI * p) ** .4 : 0; beads.set(j * 5 + b, q.x, q.y, q.z, s, s, s, mix(C.blue, C.orange, p)); }
    beads.flush();
    label('Value: what actually gets copied', [X(3), TOP + 3.5, 0], { alpha: A ? on('value', .5, .5) * off('value', 0, .3) : 0, color: C.orange, size: 38 });
    wall.visible = ghosts > .01; wall.material.opacity = ghosts * .5; wall.position.set((X(7) + X(8) + .35) / 2, 2.15, 0);
    label('masked', [X(9.1) + .35, 1.3, 0], { alpha: ghosts, color: C.mute });

    // ------------------------------------------------------------- MLP
    const M = id === 'mlp' || recap; rings.forEach((m, i) => { const on1 = M && i < 8 && sweepM > 0 && sweepM < 1; m.visible = on1; m.position.set(X(i), .55 + sweepM * 3.1, 0); });
    label('each column on its own', [0, 4.35, 0], { alpha: id === 'mlp' ? from(word('alone', 'each token'), .5) * (1 - from(tk('facts'), .4)) : 0, color: C.green, size: 38 });
    label('facts, patterns, associations', [0, 4.35, 0], { alpha: id === 'mlp' ? on('facts', .3, .5) : 0, color: C.green, size: 38 });

    // ------------------------------------------------------------- stack
    slabs.forEach(m => { const { k, dy } = m.userData, start = k === 0 ? (dy ? word('pile', 'then') : tk('pile') + .1) : tk('rise') - .5 + k * .13, p = st ? from(start, .8, ease.out) * (1 - from(tk('last') + .5, .8)) : 0;
      m.visible = p > .01; m.material.opacity = p * .5; m.position.set(0, slabY(k) + dy + (1 - from(start, .8, ease.out)) * 2.5, 0); });
    const s1 = id === 'stack' ? 1 : 0;
    label('attention', [7.1, slabY(0) - .15, 0], { alpha: s1 * from(tk('pile') + .5, .4), color: C.orange, align: 'left' }); label('MLP', [7.1, slabY(0) + .75, 0], { alpha: s1 * from(word('pile', 'MLP') + .1, .4), color: C.green, align: 'left' });
    label('28 layers in\nQwen2.5-1.5B', [-8.3, slabY(4), 0], { alpha: s1 * from(word('rise', 'and with'), .6), align: 'right', size: 36 });

    // ------------------------------------------------------------- prediction
    const Pn = id === 'predict', bp = Pn ? from(word('last', 'score') - .2, .7) : 0, pp = Pn ? from(word('last', 'softmax'), 1.2) : 0, end = 1 - from(land + .1, .5);
    feed.grow(Pn ? from(word('last', 'It becomes') - .2, 1) * (end > .5 ? 1 : 0) : 0);
    otiles.forEach((m, k) => { m.visible = Pn && end > .01 && bp > .01 && !(k === 0 && back > 0); m.scale.setScalar(Math.max(from(word('last', 'score') - .2 + k * .1, .6, ease.back) * (k ? end : 1), 1e-4)); m.position.set(BX(k), BY, 0); });
    opts.forEach(([, p], k) => { const h = lerp(.5 + .5 * rnd(k + 3), p * 3.6, pp) * bp * end, won = k === 0 ? from(tk('pick'), .4) : 0; bars.set(k, BX(k), BY + .3 + h / 2, 0, bp * end * .7, h, bp * end * .45, mix(mix(C.pale, C.blue, .55), C.plum, won));
      label(Math.round(p * 100) + '%', [BX(k), BY + .62 + h, 0], { alpha: pp * end, size: 38, color: won > .5 ? C.plum : C.ink }); }); bars.flush();
    label('top 4 of ~150,000 tokens', [BX(1.5), BY - .72, 0], { alpha: bp * end, color: C.mute, size: 30, weight: 500 });
    label('vector for “it”', [X(7), 10.85, 0], { alpha: Pn ? on('last', .9, .5) * end : 0, color: C.plum, size: 32 });
    const lp = Pn ? on('loop', .1, .5) : 0; label('generated', [X(9), 4.3, 0], { alpha: lp, color: C.plum, size: 36 });
  };
}
