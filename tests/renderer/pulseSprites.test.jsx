// US-0428 FR3, FR4: the trace's top GPU costs (blurred shadows and a long per-glyph draw list) are drawn from cached
// sprites when drawFrame is asked for `sprites`: a sphere's name and a resting file mark are painted once, with their
// glow, into an offscreen canvas, and each frame only stamps that canvas. The look is the same picture, drawn once.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_TILT,
  boltPath,
  buildScene,
  drawFrame,
  drawSphereNames,
  drawMarks,
  fitRing,
  fitSphere,
  floorHeight,
  lcarsTheme,
  projectTilt,
  releaseSprites,
  ringLift,
  ringKey,
  sphereLabel,
  strokeBolt
} from '../../src/renderer/pulse/scene.js';
import { createRing } from '../../src/renderer/pulse/vendor/components/ring.js';
import { frameGeometry } from '../../src/renderer/pulse/vendor/scene/geometry.js';
import { createRandom } from '../../src/renderer/pulse/vendor/core/random.js';

/** A 2D context that records every call by name, and every property set as `=name`. */
function stubCtx() {
  const calls = [];
  return new Proxy(
    // US-9903: a monospace glyph is 0.6 of the font size, since a name's room now depends on it
    {
      calls,
      measureText: (s) => ({ width: String(s).length * 0.6 * parseFloat(/([\d.]+)px/.exec(calls.findLast((c) => c[0] === '=font')?.[1])?.[1] ?? 8) }),
      createRadialGradient: () => ({ addColorStop() {} })
    },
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

  describe('sharp and readable at every zoom (US-9903 AC4)', () => {
    const LOWEST = [0.75, 1, 2]; // the lowest zoom, 100% and 200%
    const roomy = fitRing(1400, 700);
    const small = fitRing(1400, floorHeight(1400, 700)); // the ring at its floor
    /** One frame on a screen of `dpr`, with every context it drew into: `texture` is the ring's own picture. */
    const shoot = (geo, zoom, dpr = 2, label = 'reader', tilt = DEFAULT_TILT, pan = { x: 0, y: 0 }) => {
      releaseSprites();
      const s = sceneOf(label);
      made = [];
      canvases = [];
      const own = createRing(geo, s.layout, theme.base, createRandom(7), dpr);
      const texture = { ctx: made[0], canvas: canvases[0] };
      texture.ctx.calls.length = 0;
      const ctx = stubCtx();
      ctx.getTransform = () => ({ a: dpr, b: 0, c: 0, d: dpr, e: 0, f: 0 });
      const placed = drawFrame(ctx, s, own, geo, theme, NOW, { motion: false, tilt, view: { zoom, pan }, sprites: true });
      return { ctx, texture, placed, others: made.slice(1) };
    };
    /** The font size, in the context's own units, of every text drawn. */
    const sizes = (ctx, text = /./) => {
      let px = 0;
      const out = [];
      for (const c of ctx.calls) {
        if (c[0] === '=font') px = parseFloat(/([\d.]+)px/.exec(c[1])[1]);
        if (c[0] === 'fillText' && text.test(c[1])) out.push(px);
      }
      return out;
    };

    /** Device pixels per unzoomed CSS px at each of a context's `op` calls, from its own transforms. */
    const scalesAt = (ctx, op) => {
      let m = [1, 0, 0, 1];
      const stack = [];
      const out = [];
      const by = ([a, b, c, d]) => (m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d]);
      for (const [name, ...v] of ctx.calls) {
        if (name === 'save') stack.push(m);
        else if (name === 'restore') m = stack.pop() ?? m;
        else if (name === 'scale') by([v[0], 0, 0, v[1]]);
        else if (name === 'transform') by(v);
        else if (name === op) out.push(Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])));
      }
      return out;
    };

    it('builds the ring’s picture at the screen’s pixel scale up to 100%', () => {
      for (const [zoom, dpr] of [
        [0.75, 2],
        [1, 1],
        [1, 2]
      ])
        expect(shoot(roomy, zoom, dpr).texture.canvas.width).toBeGreaterThanOrEqual((roomy.ro + 60) * 2 * dpr);
    });

    // the person: "sometimes it is in poor quality, above all when zoomed in hard"
    it('paints the ring sharp up to 400%, tilted and flat, on a canvas no larger than the stage', () => {
      for (const tilt of [DEFAULT_TILT, {}])
        for (const zoom of [1.25, 2, 4]) {
          const own = shoot(roomy, zoom, 2, 'reader', tilt, { x: 500, y: 0 }); // the ring's left band in the stage
          const ring = own.others.filter((c) => count(c, 'quadraticCurveTo') > 0); // where the ticks are stroked
          expect(ring).toHaveLength(1);
          const scales = scalesAt(ring[0], 'quadraticCurveTo');
          const depth = tilt.pitch ? 0.8 : 1; // the far side of a tilted ring is smaller
          for (const px of scales) expect(px).toBeGreaterThanOrEqual(2 * zoom * depth - 1e-6);
          expect(count(ring[0], 'drawImage')).toBe(0); // no picture stretched into it
          // the dark base once, under everything: again in each triangle, its soft edge drew a line across the cells
          expect(ring[0].calls.filter((c) => c[0] === '=fillStyle' && c[1] === theme.base.ring)).toHaveLength(1);
          if (!tilt.pitch) expect(count(ring[0], 'clip')).toBe(0); // flat: one piece, no seams
          expect(scales.length).toBeLessThan(1440 * 8); // only the part in view
          for (const c of canvases.slice(1)) {
            expect(c.width).toBeLessThanOrEqual(roomy.w * 2 + 8);
            expect(c.height).toBeLessThanOrEqual(roomy.h * 2 + 8);
          }
        }
    });

    it('paints the zoomed ring once while the view is still, and again after a pan', () => {
      releaseSprites();
      const own = createRing(roomy, scene.layout, theme.base, createRandom(7));
      const ticks = (x, t) => {
        const from = made.length;
        const before = made.reduce((n, c) => n + count(c, 'quadraticCurveTo'), 0);
        drawFrame(stubCtx(), scene, own, roomy, theme, NOW + t, { motion: false, tilt: DEFAULT_TILT, view: { zoom: 4, pan: { x, y: 0 } } });
        return { made: made.length - from, painted: made.reduce((n, c) => n + count(c, 'quadraticCurveTo'), 0) - before };
      };
      expect(ticks(500, 0).painted).toBeGreaterThan(0);
      expect(ticks(500, 40).painted).toBe(0);
      expect(ticks(520, 80).painted).toBeGreaterThan(0);
    });

    // the person: "I like text on the ring, preferably based on the current project's folder structure"
    describe('the cells hold the open project’s folders (AC6)', () => {
      const FOLDERS = ['docs', 'src', 'docs/🚀 plans', 'src/main', 'src/renderer', 'src/renderer/pulse/vendor/components'];
      const NONE = { agents: [], files: [], touches: [] };
      const TOUCHED = {
        ...NONE,
        files: ['src/a.js', 'docs/b.md', 'README.md'].map((path) => ({ path, kind: 'read', weight: 1, deleted: false, lastAt: NOW, agents: [] }))
      };
      /** Every text of a painted ring but its degree numbers, with the ring angle it is painted at. */
      const cellTexts = (snapshot, folders, g = roomy) => {
        const { layout } = buildScene(snapshot, { name: () => '', folders });
        createRing(g, layout, theme.base, createRandom(7));
        const { calls } = made.at(-1);
        const out = [];
        let angle = 0;
        for (const [op, a] of calls) {
          if (op === 'save') angle = null;
          if (op === 'rotate' && angle === null) angle = a;
          if (op === 'fillText' && !/^\d{3}$/.test(a)) out.push({ text: a, angle, layout });
        }
        return out;
      };
      const known = (text) => FOLDERS.some((f) => f.replace('🚀 ', '').endsWith(text.replace(/^…\/?/, '')));

      it('with no file touched, round the whole ring', () => {
        const texts = cellTexts(NONE, FOLDERS);
        expect(texts.length).toBeGreaterThan(50);
        expect(texts.filter((c) => !known(c.text))).toEqual([]);
        for (let q = 0; q < 4; q++) expect(texts.some((c) => c.angle > (q * Math.PI) / 2 && c.angle < ((q + 1) * Math.PI) / 2)).toBe(true);
        expect(new Set(texts.map((c) => c.text)).size).toBeGreaterThanOrEqual(FOLDERS.length);
      });

      it('with files touched, each sector its own top folder’s, and the sectors where they were', () => {
        const texts = cellTexts(TOUCHED, FOLDERS);
        const { layout } = texts[0];
        const plain = buildScene(TOUCHED, { name: () => '' }).layout;
        expect(layout.sectors.map((s) => [s.name, s.a0, s.a1])).toEqual(plain.sectors.map((s) => [s.name, s.a0, s.a1]));
        for (const s of layout.sectors.filter((x) => x.name !== '.')) {
          const own = texts.filter((c) => c.angle > s.a0 && c.angle < s.a1);
          expect(own.length).toBeGreaterThan(0);
          const its = FOLDERS.map((f) => f.replace('🚀 ', '')).filter((f) => f === s.name || f.startsWith(`${s.name}/`));
          for (const c of own)
            expect(
              its.some((f) => f.endsWith(c.text.replace(/^…\/?/, ''))),
              `${c.text} in ${s.name}`
            ).toBe(true);
        }
      });

      it('keeps the last part of a path too long for its cell, and shows no emoji', () => {
        const texts = cellTexts(NONE, FOLDERS).map((c) => c.text);
        expect(texts).toContain('…/components');
        expect(texts.some((x) => /\p{Extended_Pictographic}/u.test(x))).toBe(false);
      });

      it('shows a touched folder that is not among them, as one git ignores, by its own name', () => {
        const file = { path: 'dist-tmp/x.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW, agents: [] };
        expect(new Set(cellTexts({ ...NONE, files: [file] }, FOLDERS).map((c) => c.text))).toEqual(new Set(['dist-tmp']));
        expect(cellTexts({ ...NONE, files: [{ ...file, outside: true }] }, FOLDERS)).toEqual([]); // outside the project: no folder of it
      });

      it('turns the names on the left half, so none reads upside down', () => {
        const { layout } = buildScene(NONE, { name: () => '', folders: FOLDERS });
        createRing(roomy, layout, theme.base, createRandom(7));
        let turn = 0;
        let seen = 0;
        for (const [op, a] of made.at(-1).calls) {
          if (op === 'save') turn = 0;
          if (op === 'rotate') turn += a;
          if (op !== 'fillText' || /^\d{3}$/.test(a)) continue;
          seen++;
          expect(Math.cos(turn), a).toBeGreaterThanOrEqual(-1e-9);
        }
        expect(seen).toBeGreaterThan(50);
      });

      it('draws a whole ring, with no text in its cells, for a project with no folders', () => {
        expect(cellTexts(NONE, [])).toEqual([]);
        expect(count(made.at(-1), 'fillRect')).toBeGreaterThan(200); // the dot and barcode cells
      });

      it('shows the same text each time it is painted, and a new ring for another project’s folders', () => {
        expect(cellTexts(NONE, FOLDERS).map((c) => c.text)).toEqual(cellTexts(NONE, FOLDERS).map((c) => c.text));
        const key = (folders) => ringKey(buildScene(NONE, { name: () => '', folders }));
        expect(key(FOLDERS)).toBe(key([...FOLDERS]));
        expect(key(FOLDERS)).not.toBe(key(['lib', 'lib/x']));
      });
    });

    it('stamps a softer ring while a gesture moves the view, and paints it sharp once it holds still', () => {
      for (const tilt of [DEFAULT_TILT, {}]) {
        releaseSprites();
        made = [];
        const own = createRing(roomy, scene.layout, theme.base, createRandom(7));
        const [texture] = made;
        const textureCanvas = canvases.at(-1);
        const frame = (soft) => {
          const seen = made.map((c) => c.calls.length);
          const view = stubCtx();
          drawFrame(view, scene, own, roomy, theme, NOW, { motion: false, tilt, view: { zoom: 4, pan: { x: 500, y: 0 } }, soft });
          const fresh = made.filter((c) => c !== texture).map((c) => ({ calls: c.calls.slice(seen[made.indexOf(c)] ?? 0) }));
          const onView = view.calls.filter((c) => c[0] === 'drawImage' && c[1] === textureCanvas).length;
          return [fresh.reduce((n, c) => n + count(c, 'quadraticCurveTo'), 0), onView];
        };
        const [strokes, stamps] = frame(true);
        expect(strokes).toBe(0);
        expect(stamps).toBeGreaterThan(0);
        expect(stamps).toBeLessThan(192); // only the part in view
        expect(frame(false)[0]).toBeGreaterThan(0); // held still: sharp
        expect(frame(true)).toEqual([0, 0]); // the sharp picture of this same view serves
      }
    });

    // AC6: the cells' folder names are left out: a texture at 100%, read by zooming in
    const NUMBER = /^\d{3}$/;
    it('draws no text on the ring under 10 px on screen, at any zoom, on a full and on a small ring', () => {
      for (const geo of [roomy, small])
        for (const zoom of LOWEST) {
          const { ctx, others, texture } = shoot(geo, zoom);
          const scaled = sizes(texture.ctx, NUMBER).map((px) => px * zoom); // empty when the first painting still serves
          const own = [ctx, ...others].flatMap((c) => sizes(c, count(c, 'quadraticCurveTo') > 200 ? NUMBER : /./)); // the ring's own ticks: its numbers
          expect(own.length).toBeGreaterThan(0);
          for (const px of [...own, ...scaled]) expect(px).toBeGreaterThanOrEqual(10);
        }
      const first = createRing(roomy, scene.layout, theme.base, createRandom(7)) && sizes(made.at(-1), NUMBER); // painted at 100%
      expect(first.length).toBeGreaterThan(0); // the degree numbers
      for (const px of first) expect(px).toBeGreaterThanOrEqual(10);
    });

    it('puts a sphere’s name that has no room inside under it, and does not shrink it', () => {
      const m = (t) => String(t).length * 3; // a monospace glyph at the sphere font, 5 px
      const min = 2; // the type may not go under twice the sphere font
      expect(fitSphere({ name: 'Main agent', r: 32 }, m, min).lines).toEqual(['Main agent']);
      expect(fitSphere({ name: 'Main agent', r: 20 }, m, min).lines).toEqual(['Main', 'agent']);
      expect(fitSphere({ name: 'developer · 9c1d', r: 36 }, m, min).lines).toEqual(['developer ·', '9c1d']);
      expect(fitSphere({ name: 'architecture-reviewer · 9c1d', r: 42 }, m, min).lines).toEqual(['architecture-', 'reviewer']); // its type, whole, before its id
      expect(fitSphere({ name: 'developer · 9c1d', r: 12 }, m, min)).toMatchObject({ lines: ['developer'], inside: false }); // under it, never without a name
      for (const r of [20, 24, 30]) expect(fitSphere({ name: 'Main agent', r }, m, min).fs).toBeGreaterThanOrEqual(min);
    });

    it('writes a small sphere’s name in full beside it, over every sphere, and clear of the others', () => {
      const [r, ctx] = [40, stubCtx()];
      const at = (name, main, y) => ({
        name,
        main,
        active: true,
        x: 0,
        y,
        rx: 0,
        ry: y,
        r,
        w: 2 * r,
        h: 2 * r,
        u: 1,
        alpha: 1,
        fs: 2.5,
        inside: false,
        lines: [name]
      });
      drawSphereNames(ctx, [at('developer', false, 0), at('Main agent', true, 60)], theme, NOW, (x, y) => [x, y, 1]);
      const texts = ctx.calls.filter((c) => c[0] === 'fillText');
      expect(texts.map((c) => c[1])).toEqual(['developer', 'Main agent']);
      expect(texts[0][3]).toBeLessThan(-r); // over it: the main agent's sphere is under it
      expect(texts[1][3]).toBeGreaterThan(60 + r);
      expect(Math.min(...sizes(ctx))).toBeGreaterThanOrEqual(10);
      // side by side, their names do not touch
      const pair = stubCtx();
      const main = { ...at('Main agent', true, 12), x: 28, rx: 28, r: 22 };
      drawSphereNames(pair, [{ ...at('developer', false, 0), r: 22 }, main], theme, NOW, (x, y) => [x, y, 1]);
      const [one, two] = pair.calls.filter((c) => c[0] === 'fillText').map((c) => c[3]);
      expect(Math.abs(one - two)).toBeGreaterThan(12.5 * 1.2);
      // in a whole frame: no sphere is painted after the first name
      const { ctx: whole } = shoot(small, 0.75);
      const names = whole.calls.map((c, i) => (c[0] === 'fillText' && /agent|developer/i.test(c[1]) ? i : -1)).filter((i) => i >= 0);
      if (names.length) expect(whole.calls.slice(names[0]).filter((c) => c[0] === 'createRadialGradient')).toEqual([]);
    });

    // the ring was cut along a straight line above the terminal, with room to spare at the top
    it('keeps the whole tilted ring, its ticks and its numbers inside the stage, flat and at every size', () => {
      for (const h of [700, 463, floorHeight(1332, 700), floorHeight(1332, 463)])
        for (const tilt of [{}, DEFAULT_TILT, { yaw: 0, pitch: -15 }, { yaw: 10, pitch: 30 }]) {
          const g = fitRing(1332, h);
          const edge = g.ro + 32; // the outer edge of the degree numbers
          const ys = Array.from({ length: 360 }, (_, i) => projectTilt(Math.cos(i) * edge, Math.sin(i) * edge, tilt, 3 * g.ri)[1] + g.cy + ringLift(g, tilt));
          expect(Math.min(...ys), `${h} ${tilt.pitch}`).toBeGreaterThanOrEqual(-0.5);
          expect(Math.max(...ys), `${h} ${tilt.pitch}`).toBeLessThanOrEqual(h + 0.5);
        }
      const ctx = stubCtx();
      drawFrame(ctx, scene, createRing(roomy, scene.layout, theme.base, createRandom(7)), roomy, theme, NOW, { motion: false, tilt: DEFAULT_TILT });
      expect(ctx.calls.find((c) => c[0] === 'translate')[2]).toBeCloseTo(roomy.cy + ringLift(roomy, DEFAULT_TILT), 6);
      expect(ringLift(roomy, DEFAULT_TILT)).toBeLessThan(0);
    });

    it('keeps the ticks apart when zoomed in: as wide on screen as at 100%, with room between them', () => {
      const ring = createRing(roomy, scene.layout, theme.base, createRandom(7));
      const ticks = (zoom) => {
        const g = stubCtx();
        ring.paint(g, zoom);
        let width = 0;
        let from = null;
        const out = [];
        for (const c of g.calls) {
          if (c[0] === '=lineWidth') width = c[1];
          if (c[0] === 'moveTo') from = c.slice(1);
          if (c[0] === 'quadraticCurveTo') out.push({ width: width * zoom, curl: Math.hypot(c[1] - from[0], c[2] - from[1]) * zoom });
        }
        return out;
      };
      const spacing = (zoom) => ((2 * Math.PI * (roomy.ro + 9)) / 1440) * zoom;
      const [now, near] = [ticks(1), ticks(4)];
      expect(now[0].width).toBe(2);
      for (const t of near) {
        expect(t.width).toBeLessThan(spacing(4) / 2);
        expect(t.curl).toBeLessThanOrEqual(5.001);
      }
      expect(Math.max(...now.map((t) => t.curl))).toBeCloseTo(Math.max(...near.map((t) => t.curl)), 6);
    });

    it('keeps every letter of a sphere’s name on its front, none squeezed against the rim', () => {
      const m = (t) => String(t).length * 3;
      let shown = 0;
      for (const name of ['Main agent', 'developer · 9c1d', 'architecture-reviewer · 9c1d'])
        for (let r = 16; r <= 60; r += 2) {
          const s = fitSphere({ name, r }, m, 2);
          if (!s.inside) continue; // straight, under the sphere
          for (const g of sphereLabel({ ...s, z: s.fs }, DEFAULT_TILT, m).glyphs) {
            shown++;
            expect(Math.hypot(g.m[0], g.m[1]), `${g.ch} in ${s.lines} at ${r}`).toBeGreaterThanOrEqual(0.6); // of its own width
            expect(g.alpha).toBe(1);
          }
        }
      expect(shown).toBeGreaterThan(100);
    });

    it('thins out the ring’s ticks where they would run together, and keeps every tick on a full ring', () => {
      const ticks = (g, zoom) => {
        const own = createRing(g, scene.layout, theme.base, createRandom(7));
        const { calls } = made.at(-1);
        own.prepare(1, 0.99); // so the next one paints afresh
        calls.length = 0;
        own.prepare(1, zoom);
        return count({ calls }, 'quadraticCurveTo');
      };
      expect(ticks(roomy, 1)).toBe(1440);
      const short = fitRing(1400, 304);
      for (const [g, zoom] of [
        [small, 1],
        [roomy, 0.75],
        [short, 1]
      ])
        expect((2 * Math.PI * (g.ro + 9) * zoom) / ticks(g, zoom)).toBeGreaterThanOrEqual(1.2); // px from one tick to the next
      expect(ticks(short, 1)).toBe(360); // the longer ticks and the numbers' places stay
    });

    it('draws the spheres’ lines and rims at least 1 px wide', () => {
      for (const geo of [roomy, small])
        for (const zoom of LOWEST) {
          const { ctx, placed } = shoot(geo, zoom);
          const widths = ctx.calls.filter((c) => c[0] === '=lineWidth').map((c) => c[1]);
          expect(widths.length).toBeGreaterThan(0);
          for (const w of widths) expect(w).toBeGreaterThanOrEqual(1);
          const rims = ctx.calls.flatMap((c, i) => {
            const out = ctx.calls[i - 1];
            return c[0] === 'arc' && c[6] === true && out?.[0] === 'arc' && out[3] > placed[0].r * 0.8 && out[3] < placed[0].r * 1.2 ? [out[3] - c[3]] : [];
          });
          expect(rims.length).toBeGreaterThan(0);
          for (const w of rims) expect(w).toBeGreaterThanOrEqual(1 - 1e-9);
        }
    });

    // the US-9902 guard against negative radii also grew every small dot to 2 px, so the net's nodes became white blobs
    it('draws the net’s small dots at their own size, and no radius below 0', () => {
      for (const zoom of LOWEST) {
        const radii = shoot(roomy, zoom)
          .ctx.calls.filter((c) => c[0] === 'arc')
          .map((c) => c[3]);
        expect(Math.min(...radii)).toBeGreaterThanOrEqual(0);
        expect(radii.filter((r) => r > 0 && r < 1).length).toBeGreaterThan(10); // the nodes and the free dots
      }
    });

    it('writes the hover callout at 10 px or more', () => {
      const ctx = stubCtx();
      drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: false, hover: { angle: 1, title: 'src/a.js', lines: ['read'] } });
      const texts = ctx.calls.findIndex((c) => c[0] === 'fillText' && c[1] === 'src/a.js');
      const fonts = ctx.calls.slice(0, texts).filter((c) => c[0] === '=font');
      expect(parseFloat(/([\d.]+)px/.exec(fonts.at(-1)[1])[1])).toBeGreaterThanOrEqual(10);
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
