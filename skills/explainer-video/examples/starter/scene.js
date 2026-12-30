// Smallest useful scene: build objects once, then place everything from the time t on every frame.
export default function build(S) {
  const { on, word, from, lerp, label, ease, colors: C } = S;
  const X = i => (i - 3.5) * 1.6, TARGET = 5;
  const buckets = [...Array(8)].map((_, i) => { const b = S.box(1.35, .5, 1.2, C.tile); b.position.set(X(i), .25, 0); S.scene.add(b); return b; });
  const key = S.tile('cat', { w: 1.2, ink: C.blue }); S.scene.add(key);
  return t => {
    S.cameraPath([{ t: 0, pos: [-2, 4, 15], look: [0, 1.8, 0] }, { t: word('hash', 'jumps'), pos: [3, 3.6, 13], look: [1, 1.6, 0], dur: 2 }]);
    const pop = on('ask', .8, .6, ease.back), go = from(word('hash', 'jumps') - .2, 1.1);
    key.scale.setScalar(Math.max(pop, 1e-4));
    key.position.set(lerp(0, X(TARGET), go), lerp(3.6, .8, go) + Math.sin(Math.PI * go) * .8, 0);
    buckets.forEach((b, i) => { b.material.color.set(i === TARGET ? S.mix(C.tile, C.orange, from(word('hash', 'bucket'), .6)) : C.tile); label(String(i), [X(i), .25, .75], { size: 32 }); });
    label('hash("cat") → 5', [0, 4.6, 0], { alpha: from(word('hash', 'bucket') - .3, .5), color: C.orange, size: 40 });
  };
}
