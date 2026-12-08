// US-0428 FR3, FR4: the trace's top GPU costs (blurred shadows and a long per-glyph draw list) are drawn from cached
// sprites when drawFrame is asked for `sprites`: a sphere's name and a resting file mark are painted once, with their
// glow, into an offscreen canvas, and each frame only stamps that canvas. The look is the same picture, drawn once.
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_TILT, boltPath, buildScene, drawFrame, drawMarks, lcarsTheme, releaseSprites, strokeBolt } from '../../src/renderer/pulse/scene.js';
import { createRing } from '../../src/renderer/pulse/vendor/components/ring.js';
import { frameGeometry } from '../../src/renderer/pulse/vendor/scene/geometry.js';
import { createRandom } from '../../src/renderer/pulse/vendor/core/random.js';

/** A 2D context that records every call by name, and every property set as `=name`. */
function stubCtx() {
  const calls = [];
  return new Proxy(
    { calls, measureText: (s) => ({ width: String(s).length * 5 }), createRadialGradient: () => ({ addColorStop() {} }) },
    {
      get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, ...args])),
      set(target, key, value) {
        target[key] = value;
        calls.push([`=${String(key)}`, value]);
        return true;
      }
    }
  );
}

let made = []; // every offscreen context made during a test
let canvases = []; // and their canvases
HTMLCanvasElement.prototype.getContext = function () {
  const c = stubCtx();
  made.push(c);
  canvases.push(this);
  return c;
};
beforeEach(() => {
  made = [];
  canvases = [];
});

const MIN = 60000;
const NOW = 20 * MIN;
const SNAP = {
  agents: [{ id: 'a1', label: 'builder', group: 'g', harness: 'claude', active: true, count: 2 }],
  files: Array.from({ length: 6 }, (_, i) => ({ path: `src/f${i}.js`, kind: 'read', weight: 1, deleted: false, lastAt: NOW - (2 + i) * MIN, agents: ['a1'] })),
  touches: Array.from({ length: 6 }, (_, i) => ({ agent: 'a1', path: `src/f${i}.js`, kind: 'read', at: NOW - (2 + i) * MIN }))
};
const geo = frameGeometry({ width: 1080, height: 720, hero: 'orbit', panels: '0' });
const theme = lcarsTheme(() => '#808080');
/** The scene with its one agent named `label`; each test names its own, so no sprite is cached for it yet. */
const sceneOf = (label) => buildScene({ ...SNAP, agents: [{ ...SNAP.agents[0], label }] }, { name: (a) => a.label });
const scene = sceneOf('builder');
const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
const count = (ctx, name) => ctx.calls.filter((c) => c[0] === name).length;
const blurred = (ctx) => ctx.calls.filter((c) => c[0] === '=shadowBlur' && c[1] > 0).length;

/** Two settled frames 40 ms apart, as the loop draws them. */
function twoFrames(sprites, tilt = DEFAULT_TILT, scene = sceneOf('builder')) {
  const first = stubCtx();
  const prev = drawFrame(first, scene, ring, geo, theme, NOW, { motion: true, tilt, sprites });
  const madeAfterFirst = made.length;
  const second = stubCtx();
  drawFrame(second, scene, ring, geo, theme, NOW + 40, { motion: true, tilt, prev, sprites });
  return { first, second, madeAfterFirst };
}
const glyphOps = (ctx) => ctx.calls.filter((c) => ['fillText', 'transform', 'save', 'restore'].includes(c[0])).length;

describe('Astrometrics sprites (US-0428 FR3)', () => {
  it('stamps each sphere name and resting mark from a sprite: no blurred draws and no glyphs on the screen canvas', () => {
    const { second: direct } = twoFrames(false);
    const { second } = twoFrames(true);
    expect(blurred(direct)).toBeGreaterThan(0); // before: every mark and every glyph blurs on the screen canvas
    expect(blurred(second)).toBe(0);
    expect(count(direct, 'fillText') - count(second, 'fillText')).toBeGreaterThanOrEqual('builder'.length);
    // a shorter draw list for the GPU to replay: per glyph a save, transform, fillText and restore become one stamp
    expect(glyphOps(direct) - glyphOps(second)).toBeGreaterThanOrEqual(3 * 'builder'.length);
  });

  it('builds the sprites once and reuses them on the next frame (a cache hit, not a rebuild)', () => {
    const { madeAfterFirst } = twoFrames(true, { yaw: 7, pitch: 3 }, sceneOf('tester')); // nothing cached yet for either
    expect(madeAfterFirst).toBeGreaterThan(1); // the ring and the name, at least
    expect(made.length).toBe(madeAfterFirst);
  });

  it('builds no sprite while a drag or zoom changes the name every frame, and one once it holds still', () => {
    let prev = [];
    const frame = (t, tilt) => (prev = drawFrame(stubCtx(), scene, ring, geo, theme, NOW + t, { motion: true, tilt, prev, sprites: true }));
    // the name sprites made since `from` (the ring keeps its own per-tilt cache, US-0427 FR3.6, which has no text)
    const names = (from) => made.slice(from).filter((c) => count(c, 'fillText') > 0).length;
    frame(0, { yaw: 13, pitch: 4 });
    const start = made.length;
    for (let i = 1; i <= 10; i++) frame(i * 33, { yaw: 13 + i, pitch: 4 }); // a drag: a new tilt every frame
    expect(names(start)).toBe(0); // drawn directly meanwhile, as before
    for (let i = 11; i <= 30; i++) frame(i * 33, { yaw: 23, pitch: 4 }); // let go: the tilt holds
    expect(names(start)).toBe(1); // one sprite for the name, then stamped
  });

  it('keeps the glow sprites bounded: past the cap the oldest is dropped and its canvas freed', () => {
    // 300 marks in 300 colours: far more sprites than the cache may hold
    const kinds = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`k${i}`, `${i % 256},${(i * 7) % 256},9`]));
    const files = Array.from({ length: 300 }, (_, i) => ({ path: `f${i}`, kind: `k${i}`, angle: i / 50, lastAt: NOW - MIN }));
    drawMarks(stubCtx(), files, NOW, { ...geo, zoom: 1 }, { ...theme, kinds }, undefined, false, undefined, true);
    const live = canvases.filter((c) => c.width > 0);
    expect(canvases.length).toBe(300);
    expect(live.length).toBeLessThanOrEqual(128);
  });

  it('releases every sprite when asked (the view does on resize and close), so the next frame builds afresh', () => {
    twoFrames(true, DEFAULT_TILT, sceneOf('reviewer'));
    const built = canvases.filter((c) => c.width > 0 && made[canvases.indexOf(c)].calls.some((k) => k[0] === 'fillText' || k[0] === 'arc'));
    expect(built.length).toBeGreaterThan(0);
    releaseSprites();
    expect(built.every((c) => c.width === 0)).toBe(true);
    const before = made.length;
    drawFrame(stubCtx(), sceneOf('reviewer'), ring, geo, theme, NOW + 80, { motion: true, tilt: DEFAULT_TILT, sprites: true });
    expect(made.slice(before).some((c) => c.calls.some((k) => k[0] === 'fillText'))).toBe(true); // the name, built again at once
  });

  it('releases the glow blob sprites, the cached file labels and the ring picture too, and builds them again after', () => {
    releaseSprites(); // start from empty caches
    const bolt = boltPath(9, [0, 0], [180, 60]);
    const blobCtx = stubCtx();
    blobCtx.globalAlpha = 1;
    strokeBolt(blobCtx, bolt, '1,2,3', { core: 0.8, width: 3, glow: 16 }); // a colour no other test uses
    const blobs = canvases.slice();
    expect(blobs.length).toBeGreaterThan(0);
    // file labels: measured once per path and band, then kept
    const measured = [];
    const frame = (t) => {
      const ctx = stubCtx();
      ctx.measureText = (s) => (measured.push(String(s)), { width: String(s).length * 5 });
      drawFrame(ctx, scene, ring, geo, theme, NOW + t, { motion: false });
    };
    frame(0);
    const ringCanvas = canvases.find((c, i) => made[i].calls.some((k) => k[0] === 'translate' && k[1] === k[2] && k[1] > 100));
    expect(ringCanvas.width).toBeGreaterThan(0);
    measured.length = 0;
    frame(40);
    const label = 'f0.js';
    expect(measured).not.toContain(label); // a cache hit
    releaseSprites();
    expect(blobs.every((c) => c.width === 0)).toBe(true);
    expect(ringCanvas.width).toBe(0);
    const before = canvases.length;
    frame(80);
    expect(measured).toContain(label); // measured again
    expect(canvases.length).toBeGreaterThan(before); // the ring painted again
  });

  describe('the effects layer at device scale 1 (US-0428 option 3)', () => {
    // a live bolt: the active agent touched a file 300 ms ago
    const live = buildScene(
      {
        ...SNAP,
        agents: [{ ...SNAP.agents[0], label: 'striker' }],
        files: [...SNAP.files, { path: 'src/hot.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 300, agents: ['a1'] }],
        touches: [...SNAP.touches, { agent: 'a1', path: 'src/hot.js', kind: 'write', at: NOW - 300 }]
      },
      { name: (a) => a.label }
    );
    const draw = (lowFx, t = NOW) => {
      const ctx = stubCtx();
      ctx.getTransform = () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }); // a retina screen
      drawFrame(ctx, live, ring, geo, theme, t, { motion: true, tilt: DEFAULT_TILT, sprites: true, lowFx });
      return ctx;
    };
    const strokes = (ctx) => count(ctx, 'stroke');
    const layerOf = () => canvases.find((c, i) => c.width === geo.w && c.height === geo.h && strokes(made[i]) > 0);

    it('draws the bolts into a layer of CSS size, not device size, and stamps it onto the screen canvas additively', () => {
      const direct = draw(false);
      const main = draw(true);
      const layer = layerOf();
      expect(layer).toBeTruthy(); // 1080 x 720: device scale 1 on a scale-2 screen
      expect(strokes(direct) - strokes(main)).toBeGreaterThan(0); // the bolt strokes left the screen canvas
      const stamps = main.calls.filter((c) => c[0] === 'drawImage' && c[1] === layer);
      expect(stamps.length).toBeGreaterThanOrEqual(1);
      expect(main.calls.some((c) => c[0] === '=globalCompositeOperation' && c[1] === 'lighter')).toBe(true);
    });

    it('keeps text on the screen canvas at full scale, and reuses the one layer frame to frame until released', () => {
      releaseSprites(); // so this test makes its own layer
      const main = draw(true);
      expect(count(main, 'fillText')).toBeGreaterThan(0); // the file names
      const before = canvases.length;
      draw(true, NOW + 40);
      expect(canvases.slice(before).filter((c) => c.width === geo.w && c.height === geo.h)).toHaveLength(0); // no new layer
      const layer = layerOf();
      releaseSprites();
      expect(layer.width).toBe(0); // freed
    });
  });

  it('paints the same glyphs and glow into the name sprite as the direct path does on screen (look unchanged)', () => {
    const glyphs = (ctx) => ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
    const tilt = { yaw: -9, pitch: 11 };
    const { second: direct } = twoFrames(false, tilt, sceneOf('planner'));
    const name = glyphs(direct).filter((g) => 'planner'.includes(g));
    expect(name.join('')).toBe('planner');
    twoFrames(true, tilt, sceneOf('planner'));
    const sprite = made.find((c) => glyphs(c).join('') === 'planner');
    expect(sprite).toBeTruthy();
    expect(blurred(sprite)).toBeGreaterThan(0); // the glow is baked in
  });
});
