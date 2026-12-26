// US-0418 FR1, FR2, FR3.4, FR7, FR8, FR9, NFR3: the Pulse adapter (scene.js) and the vendored pretty-events modules,
// drawn against a stub 2D context so they count toward coverage.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_TILT,
  LABEL_SPACE,
  buildScene,
  drawFrame,
  drawMarks,
  fitRing,
  LABEL_MIN_PX,
  folderOf,
  hitTest,
  labelTurn,
  lcarsTheme,
  projectTilt,
  unprojectTilt,
  clampTilt,
  placeCloud,
  wrapPath,
  readouts,
  ringKey,
  zoomAt,
  clampZoom,
  clampPan,
  screenToScene,
  isOnRing,
  linkBolt,
  boltStyle,
  boltPath,
  admitFlashes,
  flashAlpha,
  FLASH_CAP,
  cleanWord,
  strokeBolt,
  easeLayout,
  layoutAt,
  LAYOUT_EASE_MS,
  sceneAngles,
  cloudSpheres,
  fitSphere,
  SPHERE_FADE_MS,
  SPHERE_PULSE_HZ,
  SPHERE_FONT,
  STRIKE_MS,
  HIT_LINGER_MS,
  CHARGE_MS,
  SPARK_HZ,
  RESTRIKE_HZ,
  isSettled,
  strikeClock,
  STRIKE_GAP_MS,
  SPHERE_R_MS,
  floatSpheres,
  FLOAT_SPEED,
  FLOAT_EASE_MS,
  fileStrike,
  sphereLabel,
  sphereName,
  SPHERE_LABEL_MIN,
  sphereNet,
  netAxes,
  NET_WANDER,
  boltLayerCount,
  releaseSprites,
  towardWhite,
  sceneCacheSizes,
  quadsOverlap,
  floorHeight,
  minZoom,
  RING_FLOOR
} from '../../src/renderer/pulse/scene.js';
import { createRing } from '../../src/renderer/pulse/vendor/components/ring.js';
import { drawCallouts } from '../../src/renderer/pulse/vendor/components/callouts.js';
import { drawTraces, drawRibbons } from '../../src/renderer/pulse/vendor/components/ribbons.js';
import { frameGeometry, parseInset } from '../../src/renderer/pulse/vendor/scene/geometry.js';
import { layoutSectors, ringRotation } from '../../src/renderer/pulse/vendor/scene/layout.js';
import { createRandom } from '../../src/renderer/pulse/vendor/core/random.js';
import { easeOut, formatInt, quantile, smoothstep, wrap } from '../../src/renderer/pulse/vendor/core/math.js';
import { context, offscreen, text } from '../../src/renderer/pulse/vendor/components/canvas.js';

/** A 2D context that records every call by name. */
export function stubCtx() {
  const calls = [];
  return new Proxy(
    {
      calls,
      measureText: (s) => ({ width: String(s).length * 5 }),
      // US-0426 FR2 glow pass: a gradient records its circles and colour stops.
      createRadialGradient: (...circles) => {
        const g = { circles, stops: [], addColorStop: (o, c) => g.stops.push([o, c]) };
        calls.push(['createRadialGradient', ...circles]);
        return g;
      }
    },
    {
      get(target, key) {
        if (key in target) return target[key];
        return (...args) => calls.push([key, ...args]);
      },
      set(target, key, value) {
        target[key] = value;
        calls.push([`=${String(key)}`, value]); // US-0063 FR9: what each stroke was drawn with
        return true;
      }
    }
  );
}

// jsdom has no canvas: the ring's offscreen texture draws into a recording stub.
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = () => stubCtx();
});

const count = (ctx, name) => ctx.calls.filter((c) => c[0] === name).length;
// US-0428: the ring is painted once into its own canvas (flat or tilted) and stamped centred on the ring each frame;
// glow blobs and sprites are stamped elsewhere and are far smaller, so a centred stamp over 100 px a side is the ring.
const ringStamps = (ctx) => ctx.calls.filter((c) => c[0] === 'drawImage' && c[2] === c[3] && c[2] < -100 && c[4] === -2 * c[2]);
/** Runs `fn` and returns every offscreen context made meanwhile. */
const offscreens = (fn) => {
  const made = [];
  const own = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function () {
    const c = own.call(this);
    made.push(c);
    return c;
  };
  try {
    fn();
  } finally {
    HTMLCanvasElement.prototype.getContext = own;
  }
  return made;
};
/** The offscreen contexts a ring picture was built in: each is translated to its centre, more than 100 px in. */
const ringBuilds = (made) => made.filter((c) => c.calls.some((k) => k[0] === 'translate' && k[1] === k[2] && k[1] > 100));
const MIN = 60000;
const NOW = 10 * MIN;

const SNAP = {
  agents: [
    { id: 'a1', label: 'main', group: 'pulse-view', active: true, count: 3 },
    { id: 'a2', label: 'main', group: 'other', active: false, count: 1 },
    { id: 'unattributed', label: null, group: null, active: false, count: 1 }
  ],
  files: [
    { path: 'src/a.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 1000, agents: ['a1'] },
    { path: 'README.md', kind: 'read', weight: 0.5, deleted: false, lastAt: NOW - 5 * MIN, agents: ['a2'] },
    { path: 'src/gone.js', kind: 'delete', weight: 1, deleted: true, lastAt: NOW - 2000, agents: ['a1'] },
    { outside: true, kind: 'read', weight: 1, deleted: false, lastAt: NOW - 3000, agents: ['unattributed'] }
  ],
  touches: [
    { agent: 'a2', path: 'README.md', kind: 'read', at: NOW - 5 * MIN },
    { agent: 'a1', path: 'src/a.js', kind: 'read', at: NOW - 30000 },
    { agent: 'unattributed', outside: true, kind: 'read', at: NOW - 3000 },
    { agent: 'a1', path: 'src/gone.js', kind: 'delete', at: NOW - 2000 },
    { agent: 'a1', path: 'src/a.js', kind: 'write', at: NOW - 1000 }
  ]
};
const name = (a) => a.label ?? 'Unattributed';

describe('pulse scene adapter', () => {
  it('puts files in folder groups: the top folder, "." for root files, "outside" for the outside mark (FR5.2, FR7)', () => {
    expect(folderOf({ path: 'src/main/a.js' })).toBe('src');
    expect(folderOf({ path: 'README.md' })).toBe('.');
    expect(folderOf({ outside: true })).toBe('outside');
  });

  it('makes the ring of folder sectors only; agents are words in the cloud (FR2, step 14)', () => {
    const scene = buildScene(SNAP, { name });
    expect(scene.layout.producers.size).toBe(0);
    expect([...scene.layout.consumers.keys()].sort()).toEqual(['.', 'outside', 'src']);
    expect(ringKey(scene)).toBe(ringKey(buildScene({ ...SNAP, touches: [] }, { name })));
  });

  it('turns touches into bundles sorted by time, each at its file and named by its agent, delete as the failure (FR3.4, step 14)', () => {
    const scene = buildScene(SNAP, { name });
    expect(scene.bundles.map((b) => b.kind)).toEqual(['read', 'read', 'read', 'delete', 'write']);
    const del = scene.bundles[3];
    expect(del.failed).toBe(true);
    expect(del.t0).toBe((NOW - 2000) / 1000);
    expect(del.word).toBe('main');
    expect(del.a1).toBeCloseTo(scene.files.find((f) => f.path === 'src/gone.js').angle);
    expect(scene.bundles.map((b) => b.word)).toEqual(['main 2', 'main', 'Unattributed', 'main', 'main']);
    const src = scene.layout.consumers.get('src');
    for (const f of scene.files.filter((x) => x.sector === 'src')) expect(f.angle).toBeGreaterThanOrEqual(src.a0);
  });

  it('finds a word under the pointer first, else the nearest file, else nothing (FR8, step 14)', () => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((x) => x.path === 'src/a.js');
    const r = 200;
    expect(hitTest(scene, Math.cos(f.angle) * r, Math.sin(f.angle) * r, r).file).toBe(f);
    const word = { name: 'main', x: 0, y: 0, w: 40, h: 16 };
    expect(hitTest(scene, 5, 3, r, [word]).word).toBe(word);
    expect(hitTest(scene, 0, 0, r)).toBeNull();
  });

  it('sizes each sphere by its touches in the last minute; an idle agent’s sphere goes 4 s after its last touch (step 14, US-0426 FR2.4)', () => {
    const scene = buildScene(SNAP, { name });
    const spheres = cloudSpheres(scene, NOW, [], false);
    expect(spheres.map((s) => s.name)).toEqual(['main', 'Unattributed']);
    expect(spheres[0]).toMatchObject({ n: 3, ids: ['a1'] });
    expect(spheres[0].r).toBeGreaterThan(spheres[1].r);
    expect(cloudSpheres(scene, NOW + 4000, [], false).map((s) => s.name)).toEqual(['main']); // the active agent stays
  });

  // The person: "the spheres should not be equally big. we need a range of sizes. the ones we have now is the biggest and
  // the smallest should be -15% of this. size based on activity perhaps?"
  it('sizes the most active sphere full, an idle one at 0.85 of it, one alone full, easing between sizes (US-0426 FR2.4)', () => {
    const snap = (counts) => ({
      agents: Object.keys(counts).map((id) => ({ id, label: id, group: 'g', active: true, count: counts[id] })),
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 1000, agents: Object.keys(counts) }],
      touches: Object.entries(counts).flatMap(([agent, n]) =>
        Array.from({ length: n }, (_, i) => ({ agent, path: 'x.js', kind: 'write', at: NOW - 1000 - i * 10 }))
      )
    });
    const size = (spheres) => Object.fromEntries(spheres.map((s) => [s.name, s.r]));
    const full = 26;
    const three = size(cloudSpheres(buildScene(snap({ busy: 6, some: 3, idle: 0 }), { name }), NOW, [], false));
    expect(three.busy).toBeCloseTo(full);
    expect(three.idle).toBeCloseTo(full * 0.85);
    expect(three.some).toBeCloseTo(full * (0.85 + 0.15 * 0.5));
    expect(size(cloudSpheres(buildScene(snap({ alone: 0 }), { name }), NOW, [], false)).alone).toBeCloseTo(full); // alone: full
    // easing: a sphere that was full and is now the idle one shrinks over SPHERE_R_MS, not at once
    const scene = buildScene(snap({ busy: 6, idle: 0 }), { name });
    const prev = [{ name: 'idle', r: full, alpha: 1, target: 1, at: NOW, u: 1 }];
    const mid = size(cloudSpheres(scene, NOW + SPHERE_R_MS / 2, prev, true)).idle;
    expect(mid).toBeLessThan(full);
    expect(mid).toBeGreaterThan(full * 0.85);
    expect(size(cloudSpheres(scene, NOW + SPHERE_R_MS, prev, true)).idle).toBeCloseTo(full * 0.85);
    expect(size(cloudSpheres(scene, NOW + 16, prev, false)).idle).toBeCloseTo(full * 0.85); // reduced motion: at once
    const easing = cloudSpheres(scene, NOW + SPHERE_R_MS / 2, prev, true).map((s) => ({ ...s, u: 1 }));
    const calm = { agents: new Map(), bundles: [], files: [] }; // nothing else moving
    expect(isSettled(calm, null, NOW + SPHERE_R_MS / 2, { spheres: easing })).toBe(false); // still easing: not settled
    expect(easing.some((x) => x.alpha !== x.target)).toBe(true); // the new sphere is still fading in at its first frame ...
    expect(isSettled(calm, null, NOW, { spheres: easing.map((x) => ({ ...x, r: x.rt })) })).toBe(false); // ... so not settled yet
    expect(isSettled(calm, null, NOW, { spheres: easing.map((x) => ({ ...x, r: x.rt, alpha: x.target })) })).toBe(true); // faded in and sized
  });

  it('grows a sphere with its activity, always between 85% and 100% of the largest (US-0426 FR2.4)', () => {
    const counts = { a0: 0, a1: 1, a2: 2, a4: 4, a8: 8 };
    const snap = {
      agents: Object.keys(counts).map((id) => ({ id, label: id, group: 'g', active: true, count: counts[id] })),
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 1000, agents: Object.keys(counts) }],
      touches: Object.entries(counts).flatMap(([agent, n]) =>
        Array.from({ length: n }, (_, i) => ({ agent, path: 'x.js', kind: 'write', at: NOW - 1000 - i * 10 }))
      )
    };
    const r = Object.fromEntries(cloudSpheres(buildScene(snap, { name }), NOW, [], false).map((s) => [s.name, s.r]));
    const sizes = ['a0', 'a1', 'a2', 'a4', 'a8'].map((k) => r[k]);
    const largest = Math.max(...sizes);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]); // more touches, bigger
    for (const x of sizes) {
      expect(x / largest).toBeGreaterThanOrEqual(0.85 - 1e-9);
      expect(x / largest).toBeLessThanOrEqual(1);
    }
    expect(sizes[0] / largest).toBeCloseTo(0.85);
  });

  it('places the words without overlap inside the ring, biggest first, and skips a word that does not fit (step 14)', () => {
    const measure = (s, size) => s.length * size * 0.6;
    const words = Array.from({ length: 30 }, (_, i) => ({ name: `agent-${i}`, size: 10 + (i % 5) * 2 }));
    const ri = 150;
    const placed = placeCloud(words, ri, measure);
    expect(placed.length).toBeGreaterThan(3);
    expect(placed.length).toBeLessThan(30);
    for (const p of placed) {
      expect(Math.hypot(Math.abs(p.x) + p.w / 2, Math.abs(p.y) + p.h / 2)).toBeLessThanOrEqual(0.7 * ri + 1e-9);
    }
    for (const a of placed)
      for (const b of placed) if (a !== b) expect(Math.abs(a.x - b.x) * 2 >= a.w + b.w || Math.abs(a.y - b.y) * 2 >= a.h + b.h).toBe(true);
    expect(placed[0].size).toBe(18);
  });

  it('counts touches per minute, files touched, the busiest agent and 15 one-minute bars (FR9)', () => {
    const r = readouts(SNAP, NOW, name);
    expect(r.perMinute).toBe(4);
    expect(r.files).toBe(4);
    expect(r.busiest).toBe('main');
    expect(r.bars).toHaveLength(15);
    expect(r.bars[14]).toEqual({ read: 2, write: 1, delete: 1 });
    expect(r.bars[9]).toEqual({ read: 1, write: 0, delete: 0 });
    expect(readouts({ agents: [], files: [], touches: [] }, NOW, name).busiest).toBeNull();
  });

  it('US-0100 change 2 (FR3.3): Busiest is the busiest agent, never the changes no agent can be tied to', () => {
    const agents = [
      { id: 'unattributed', count: 270 },
      { id: 'sub:a545', label: 'aidlc-developer-agent', count: 13 },
      { id: 'main:s1', count: 2 }
    ];
    expect(readouts({ agents, files: [], touches: [] }, NOW, (a) => a.id).busiest).toBe('sub:a545');
    expect(readouts({ agents: [agents[0]], files: [], touches: [] }, NOW, (a) => a.id).busiest).toBeNull();
  });

  it('counts the files in a folder mark, not the marks, once past 200 files they merge by folder (US-0100, FR7.2)', () => {
    const files = [
      { path: 'tests/.learnings-a1b2', folder: true, count: 120 },
      { path: 'dist-tmp/stage-one/assets', folder: true, count: 90 },
      { path: 'README.md' }
    ];
    expect(readouts({ agents: [], files, touches: [] }, NOW, name).files).toBe(211);
  });

  it('reads the LCARS colours from the CSS tokens as r,g,b (NFR5)', () => {
    const tokens = { '--bg': '#05060a', '--slate-1': '#11151f', '--steel-text': '#7cc0ea', '--text': '#e6e9f2', '--coral': '#ee6c56' };
    const theme = lcarsTheme((k) => tokens[k] ?? '');
    expect(theme.base.accent).toBe('238,108,86');
    expect(theme.base.card).toEqual([17, 21, 31]);
    expect(lcarsTheme(() => '').base.ink).toBe('0,0,0');
  });
});

describe('tilt projection', () => {
  it('opens tilted by default: pitch +15, yaw -5, inside the drag limits (US-0422 FR8)', () => {
    expect(DEFAULT_TILT).toEqual({ yaw: -5, pitch: 15 });
    expect(Object.isFrozen(DEFAULT_TILT)).toBe(true);
    expect(clampTilt(DEFAULT_TILT)).toEqual(DEFAULT_TILT);
  });

  // US-0424 FR2.1, FR2.3, FR6.1: a perspective camera at distance d (about 3 x the ring radius) looking at the tilted plane.
  const D = 600;

  it('shows the ring flat at pitch 0 and yaw 0, with a depth scale of 1 (US-0424 FR2.3)', () => {
    expect(projectTilt(100, 50, { yaw: 0, pitch: 0 }, D)).toEqual([100, 50, 1]);
    expect(projectTilt(-30, 80, {}, D)).toEqual([-30, 80, 1]);
    expect(clampTilt({ yaw: 90, pitch: -90 })).toEqual({ yaw: 25, pitch: -25 });
  });

  it('draws the near edge wider than the far edge when tilted (US-0424 FR2.1)', () => {
    const tilt = { yaw: 0, pitch: 20 };
    const width = (y) => projectTilt(100, y, tilt, D)[0] - projectTilt(-100, y, tilt, D)[0];
    expect(width(200)).toBeGreaterThan(width(-200));
    expect(width(200)).toBeGreaterThan(200);
    expect(width(-200)).toBeLessThan(200);
    // yaw brings one side nearer in the same way
    const yawed = { yaw: 20, pitch: 0 };
    const height = (x) => projectTilt(x, 100, yawed, D)[1] - projectTilt(x, -100, yawed, D)[1];
    expect(height(200)).not.toBeCloseTo(height(-200));
  });

  it('returns a depth scale for text and marks: above 1 near, below 1 far (US-0424 FR2.2)', () => {
    const tilt = { yaw: -10, pitch: 20 };
    expect(projectTilt(0, 200, tilt, D)[2]).toBeGreaterThan(1);
    expect(projectTilt(0, -200, tilt, D)[2]).toBeLessThan(1);
    expect(projectTilt(0, 0, tilt, D)[2]).toBeCloseTo(1);
  });

  it.each([[{ yaw: 0, pitch: 0 }], [{ yaw: -18, pitch: 22 }], [{ yaw: 25, pitch: -25 }], [{ yaw: -5, pitch: 15 }]])(
    'maps a projected point back to the ring plane within 1e-6 at %o (US-0424 FR6.1)',
    (tilt) => {
      for (const [x, y] of [
        [73, -41],
        [-180, 120],
        [0, 0],
        [210, 15]
      ]) {
        const [u, v] = projectTilt(x, y, tilt, D);
        const [rx, ry] = unprojectTilt(u, v, tilt, D);
        expect(Math.abs(rx - x)).toBeLessThan(1e-6);
        expect(Math.abs(ry - y)).toBeLessThan(1e-6);
      }
    }
  );
});

describe('drawing a frame with the vendored modules', () => {
  const geo = frameGeometry({ width: 1080, height: 720, hero: 'orbit', panels: '0' });
  const theme = lcarsTheme(() => '#808080');

  it('draws the ring once to its offscreen canvas and only stamps it per frame (FR1)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    const made = offscreens(() => {
      drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: true });
      drawFrame(ctx, scene, ring, geo, theme, NOW + 16, { motion: true });
    });
    expect(ringBuilds(made)).toHaveLength(1); // US-0428: painted once, its shadow included ...
    expect(ringStamps(ctx)).toHaveLength(2); // ... and stamped once per frame
    expect(count(ctx, 'arc')).toBeGreaterThan(0); // the file marks
  });

  it('does not draw the rejected decorative arches (US-0419)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: false });
    expect(count(ctx, 'bezierCurveTo')).toBe(0);
    expect(ctx.calls.some((call) => call[0] === 'setLineDash')).toBe(false);
  });

  it('stamps the ring through the perspective mesh when tilted, and once when flat (US-0424 FR2.1, FR2.2)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    // US-0427 FR3.6: a tilted ring is stamped into a cached canvas, then that canvas is drawn once
    const main = stubCtx();
    const made = ringBuilds(offscreens(() => drawFrame(main, scene, ring, geo, theme, NOW, { motion: false, tilt: { yaw: 20, pitch: -10 } })));
    expect(made).toHaveLength(1);
    expect(ringStamps(main)).toHaveLength(1);
    const tilted = made[0];
    const stamps = count(tilted, 'drawImage');
    expect(stamps).toBeGreaterThan(1);
    // one clipped triangle per stamp (glow pass: the bolts' own clips, out of other spheres, do not count)
    let open = false;
    let clippedStamps = 0;
    for (const c of tilted.calls) {
      if (c[0] === 'clip') open = true;
      if (c[0] === 'restore') open = false;
      if (c[0] === 'drawImage' && open) clippedStamps++;
    }
    expect(clippedStamps).toBe(stamps);
    expect(tilted.calls.filter((call) => call[0] === 'transform').every((call) => call[1] !== 1 || call[2] !== 0)).toBe(true);
    // US-0428: flat, the ring is cached too (its shadow was blurred every frame), drawn as it is: no mesh, no clip
    const flat = stubCtx();
    const flatMade = ringBuilds(offscreens(() => drawFrame(flat, scene, ring, geo, theme, NOW, { motion: false })));
    expect(flatMade).toHaveLength(1);
    expect(count(flatMade[0], 'clip')).toBe(0);
    expect(count(flatMade[0], 'transform')).toBe(0);
    expect(ringStamps(flat)).toHaveLength(1);
  });

  it('hit-tests the same file after the view tilt is inverted', () => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((file) => file.path === 'src/a.js');
    const tilt = { yaw: -18, pitch: 22 };
    const [u, v] = projectTilt(Math.cos(f.angle) * geo.ri, Math.sin(f.angle) * geo.ri, tilt, 3 * geo.ri);
    expect(hitTest(scene, u, v, geo.ri, [], tilt)?.file).toBe(f);
  });

  it('links a word to its file with a bolt while the touch is fresh and not after (FR3.4, US-0424 FR4.1, FR4.2)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const fresh = stubCtx();
    const cloud = drawFrame(fresh, scene, ring, geo, theme, NOW - 500, { motion: true });
    expect(cloud.map((w) => w.name)).toContain('main');
    expect(count(fresh, 'lineTo')).toBeGreaterThan(0); // the link bolts and the fresh flash, as straight segments
    expect(count(fresh, 'setLineDash')).toBe(0); // US-0424 FR4.1: no dashed trace line
    const late = stubCtx();
    drawFrame(late, scene, ring, geo, theme, NOW + 5000, { motion: true }); // the word and its bolts are gone after 4 s
    expect(strokes(late)).toHaveLength(0); // US-0424 FR2.2: the scope and ring are filled, so a stroke is a bolt
    expect(count(late, 'quadraticCurveTo')).toBe(0);
  });

  /** A frame drawn again, for comparing call counts. */
  const stillCtx = (scene, ring, now, motion) => {
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, now, { motion });
    return ctx;
  };

  /** How many filled paths hold a curve: the asteroid rocks. */
  const filledCurves = (ctx) => {
    let curved = false;
    let n = 0;
    for (const c of ctx.calls) {
      if (c[0] === 'beginPath') curved = false;
      if (c[0] === 'quadraticCurveTo') curved = true;
      if (c[0] === 'fill' && curved) n++;
    }
    return n;
  };

  /** The points of every stroked path, in order, with the alpha it was stroked with. */
  const strokes = (ctx) => {
    let style = null;
    let pts = [];
    const out = [];
    for (const c of ctx.calls) {
      if (c[0] === '=strokeStyle') style = c[1];
      if (c[0] === 'beginPath') pts = [];
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
      if (c[0] === 'quadraticCurveTo') pts.push(c.slice(3)); // US-0425 FR1.1: smooth bolts end each curve on a midpoint
      if (c[0] === 'stroke') out.push({ alpha: Number(/,([\d.]+)\)$/.exec(style)?.[1]), pts });
    }
    return out;
  };

  it('draws the bolts clearly visible while the touch is fresh, with no line left under them (US-0424 FR4.1, FR4.3)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: true });
    const bolts = strokes(ctx).filter((s) => s.pts.length >= 30); // a bolt core has 64 points; a fork 11
    expect(bolts.length).toBeGreaterThan(0);
    expect(Math.max(...bolts.map((s) => s.alpha))).toBeGreaterThanOrEqual(0.35);
    expect(Math.max(...bolts.map((s) => s.alpha))).toBeLessThanOrEqual(0.8);
  });

  // US-0426 FR3 glow pass replaces US-0424 FR4.3's flicker: a tendril holds its seeded shape once it has struck.
  it('writhes the tendril with motion and holds it still under reduced motion (US-0426 FR3, US-0424 FR7.1)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const core = (now, motion) => JSON.stringify(strokes(stillCtx(scene, ring, now, motion)).filter((s) => s.pts.length >= 30)[0].pts);
    expect(core(NOW - 600, true)).not.toBe(core(NOW - 200, true));
    expect(core(NOW - 600, false)).toBe(core(NOW - 200, false));
  });

  it('zooms and pans the geometry only, so text keeps its size (US-0421 FR2)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const flat = stubCtx();
    drawFrame(flat, scene, ring, geo, theme, NOW, { motion: false });
    const zoomed = stubCtx();
    const made = offscreens(() => drawFrame(zoomed, scene, ring, geo, theme, NOW, { motion: false, view: { zoom: 2, pan: { x: 30, y: -20 } } }));
    const built = made.find((c) => count(c, 'quadraticCurveTo') > 0); // US-9903: the stage's part of the ring, its ticks as lines
    expect(zoomed.calls.find((c) => c[0] === 'translate').slice(1)).toEqual([geo.cx + 30, geo.cy - 20]);
    expect(built.calls.some((c) => c[0] === 'scale' && c[1] === 2 && c[2] === 2)).toBe(true); // US-0428: the ring picture is built zoomed
    // the file names; US-9903 AC4: a sphere's name (drawn glyph by glyph) may have room only once zoomed in
    const names = (ctx) => ctx.calls.filter((c) => c[0] === 'fillText' && c[1].length > 1).map((c) => c[1]);
    expect(names(flat).length).toBeGreaterThan(0);
    expect(names(zoomed)).toEqual(names(flat));
  });

  it('draws only still bolts with reduced motion: no flashes, no asteroids, no pulse (NFR3, US-0424 FR7.1)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: false });
    expect(strokes(ctx).filter((s) => s.pts.length >= 30).length).toBeGreaterThan(0);
    expect(filledCurves(ctx)).toBe(0); // no asteroid rock (a filled curved path); bolts are stroked curves
    expect(ringStamps(ctx)).toHaveLength(1); // the ring once; no flash or effects layer stamped over it
  });

  it('draws a hover callout with its title and lines (FR8.1)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    const hover = { angle: 1, title: 'SRC/A.JS', lines: ['write · main'] };
    drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: true, hover });
    const texts = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
    expect(texts).toEqual(expect.arrayContaining(['SRC/A.JS', 'write · main']));
  });

  it('gives callouts bottom padding equal to the title baseline inset (US-0419)', () => {
    const ctx = stubCtx();
    drawCallouts(ctx, [{ t0: 0, t1: 10, title: ['FILE'], lines: ['write · main'] }], 5, () => ({ anchor: [0, 0], box: [10, 20], right: false }), {
      accent: '255,0,0',
      ink: '255,255,255',
      panel: '0,0,0'
    });

    const [, , top, , height] = ctx.calls.find((call) => call[0] === 'fillRect');
    const body = ctx.calls.find((call) => call[0] === 'fillText' && call[1] === 'write · main');
    expect(top + height - body[3]).toBe(14);
  });

  it('wraps a long path at its slashes, and a word with no slash stays whole (step 16)', () => {
    const measure = (s) => s.length * 5;
    expect(wrapPath('src/renderer/pulse/scene.js', 70, measure)).toEqual(['src/renderer/', 'pulse/scene.js']);
    expect(wrapPath('short.js', 70, measure)).toEqual(['short.js']);
    expect(wrapPath('averyveryverylongname', 20, measure)).toEqual(['averyveryverylongname']);
  });

  it('draws a long hover title on several lines and moves the body down to match (step 16)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    const long = `${'docs/features/'.repeat(4)}epic-04.md`;
    drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: false, hover: { angle: 1, title: long, lines: ['write · main'] } });
    const texts = ctx.calls.filter((c) => c[0] === 'fillText');
    const title = texts.filter((c) => String(c[1]).startsWith('docs/') || c[1] === 'epic-04.md');
    expect(title.length).toBeGreaterThan(1);
    expect(title.map((c) => c[1]).join('')).toBe(long);
    const body = texts.find((c) => c[1] === 'write · main');
    expect(body[3]).toBeGreaterThan(title.at(-1)[3]);
  });

  it('keeps the other vendored helpers working: geometry, layout, rotation, traces, callouts, math and canvas', () => {
    expect(parseInset('1,2,3,4')).toEqual({ top: 1, right: 2, bottom: 3, left: 4 });
    const arc = frameGeometry({ width: 1080, height: 1400, hero: 'arc-right' });
    expect(arc.facing).toBe(Math.PI);
    expect(arc.rows).toBe(2);
    const layout = layoutSectors([{ name: 'g', types: ['x', 'y'] }], ['h1', 'h2']);
    expect(layout.sectors.map((s) => s.name)).toEqual(['g', 'h1', 'h2']);
    expect(ringRotation(layout, 'g', 10)(0)).toBeTypeOf('number');
    expect(ringRotation(layout, null, 10, { omega: 0, facing: 1 })(5)).toBeCloseTo(1 - layout.sectors[0].mid + 0.08);
    const ring = createRing({ ...arc, ri: 100, ro: 115 }, layout, theme.base, createRandom(1));
    const ctx = stubCtx();
    ring.pulse(ctx, 1, 2, 0.5);
    ring.flash(ctx, Math.PI, 1, true);
    ring.flash(ctx, 0, 1, false); // behind the facing side: not drawn
    ring.alarm(ctx, layout.sectors[0], 0, 1, 1);
    const orbit = createRing({ ...geo }, layout, theme.base, createRandom(2));
    orbit.pulse(ctx, 1, 2, 0.5);
    const b = { t0: 0, dur: 1, trail: 0.35, a0: 0, a1: 1, n: 2, cross: true, k: 0.35, spacing: 2, alpha: 0.8, failed: true };
    drawTraces(ctx, [b], 2, 0, geo, theme.base);
    drawRibbons(ctx, [b], 0.5, 0, geo, theme.base);
    drawCallouts(ctx, [{ t0: 0, t1: 1, alert: true, title: 'T', lines: ['a'] }], 0.5, () => ({ anchor: [0, 0], box: [10, 10], right: true }), theme.base);
    drawCallouts(ctx, [{ t0: 2, t1: 3, title: 'T', lines: ['a'] }], 0.5, () => null, theme.base);
    expect(count(ctx, 'quadraticCurveTo')).toBe(1);
    expect(count(ctx, 'fillRect')).toBeGreaterThan(0);
    expect([smoothstep(0, 1, 0.5), easeOut(1), wrap(-Math.PI), formatInt(1234.4), quantile([1, 2, 3], 0.5), quantile([], 0.5)]).toEqual([
      0.5,
      1,
      Math.PI,
      '1,234',
      2,
      0
    ]);
    const rnd = createRandom(3);
    expect(rnd.exp(1)).toBeGreaterThan(0);
    expect(offscreen(10.2, 3).width).toBe(11);
    expect(() => context({ getContext: () => null })).toThrow('canvas 2d context unavailable');
    text(ctx, 0, 0, 'x', { color: 'red' });
    expect(ctx.textAlign).toBe('left');
  });
});

describe('the rework: fit, names, colours and marks (steps 10-12)', () => {
  const tokens = { '--bg': '#05060a', '--slate-1': '#11151f', '--steel': '#5b9bd5', '--amber': '#f2a93b', '--coral': '#ee6c56' };
  const themes = lcarsTheme((k) => tokens[k] ?? '#808080');

  it.each([
    [1200, 700],
    [600, 900],
    [320, 240],
    [1140, 600]
  ])('fits the flat ring and its scale inside %ix%i: it fills min(w, h), centred, with a 4 px margin (US-0424 FR1.2)', (w, h) => {
    const g = fitRing(w, h);
    expect(g.ro + LABEL_SPACE).toBeCloseTo(Math.min(w, h) / 2 - 4);
    expect([g.w, g.h, g.cx, g.cy]).toEqual([w, h, w / 2, h / 2]);
    expect(g.ro).toBeCloseTo(g.ri * 1.15);
    expect(g.ri).toBeGreaterThan(0);
  });

  // US-9902: v0.4.9 fitted the ring to its widest tilt by halving down from a floor of 1 px; on a wide, short stage
  // (full screen with the terminal open, 1486 x 160) nothing fitted and the ring fell to that floor: needle lines idle
  // and, with an agent at work, a negative sphere radius that threw in drawFrame ("The view could not be loaded").
  it.each([
    [1486, 160],
    [1766, 300],
    [2400, 200]
  ])('keeps a whole ring on a wide, short %ix%i stage (US-9902)', (w, h) => {
    expect(fitRing(w, h).ro + LABEL_SPACE).toBeCloseTo(h / 2 - 4);
  });

  it('draws a frame with agents at work on the smallest stage without throwing or a negative radius (US-9902)', () => {
    const geo = fitRing(1486, 160);
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    expect(() => drawFrame(ctx, scene, ring, geo, themes, NOW, { motion: true })).not.toThrow();
    expect(ctx.calls.filter((c) => c[0] === 'arc').every((c) => c[3] >= 0)).toBe(true);
  });

  // US-9902: v0.4.9 drew a sphere with radius -0.65 on a collapsed stage and the view crashed; every radius has a floor
  it.each([
    [60, 60],
    [20, 20],
    [0, 0]
  ])('clamps every radius (ring, spheres, glows) to at least 2 px on a %ix%i stage (US-9902)', (w, h) => {
    const geo = fitRing(w, h);
    expect(geo.ri).toBeGreaterThanOrEqual(2);
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    expect(() => drawFrame(ctx, scene, ring, geo, themes, NOW, { motion: true })).not.toThrow();
    const arcs = ctx.calls.filter((c) => c[0] === 'arc').map((c) => c[3]);
    expect(arcs.length).toBeGreaterThan(0);
    expect(arcs.filter((r) => !(r >= 2))).toEqual([]);
    const grads = ctx.calls.filter((c) => c[0] === 'createRadialGradient').flatMap((c) => [c[3], c[6]]);
    expect(grads.filter((r) => !(r >= 0))).toEqual([]);
  });

  it('takes no HUD box: the legend and bars live in the elbow, so nothing on the stage shrinks the ring (US-0424 FR1.2)', () => {
    expect(fitRing(600, 500, { w: 220, h: 80 }).ri).toBeCloseTo(fitRing(600, 500).ri);
    expect(fitRing.length).toBe(2);
  });

  it('hit-tests against the fitted ring (step 10)', () => {
    const scene = buildScene(SNAP, { name });
    const g = fitRing(600, 900);
    const f = scene.files.find((x) => x.path === 'src/a.js');
    expect(hitTest(scene, Math.cos(f.angle) * g.ri, Math.sin(f.angle) * g.ri, g.ri).file).toBe(f);
  });

  it('turns every name so it is never upside down or mirrored (step 11)', () => {
    for (let a = 0; a < 2 * Math.PI; a += 0.1) expect(Math.cos(a + labelTurn(a))).toBeGreaterThanOrEqual(-1e-9);
  });

  it('names each recent file inside the ring at 12 px, newest first, and skips the outside mark (steps 14, 15, US-0419)', () => {
    const scene = buildScene(SNAP, { name });
    const geo = fitRing(1200, 700);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    const seen = [];
    const fill = ctx.fillText;
    ctx.fillText = (s, x, ...rest) => (seen.push([s, ctx.font, x, ctx.textAlign]), fill(s, x, ...rest));
    drawFrame(ctx, scene, ring, geo, themes, NOW + 5000, { motion: false });
    const names = seen.filter(([, font]) => font.includes('12px'));
    expect(names.map(([s]) => s)).toEqual(['a.js', 'gone.js', 'README.md']);
    expect(names.every(([, , x]) => x === 0)).toBe(true); // placed at projected anchors, with text kept upright
    expect(ctx.calls.filter((call) => call[0] === 'translate').length).toBeGreaterThanOrEqual(names.length);
  });

  it('US-0100 FR3.2: names files on the tilted ring without emojis or markdown, never smaller than the app’s label size', () => {
    const file = (p, i) => ({ path: p, kind: 'write', weight: 1, deleted: false, lastAt: NOW - i * 1000, agents: ['a1'] });
    const paths = ['docs/🚀 launch.md', 'src/**scene**.js', 'notes/👍🏽 ~~old~~ [plan](x.md).md', 'flags/🇸🇪 1️⃣ list.md'];
    const scene = buildScene({ agents: SNAP.agents, files: paths.map(file), touches: [] }, { name });
    const geo = fitRing(1200, 700);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    const seen = [];
    let scale = 1;
    const [fill, sc, save, restore] = [ctx.fillText, ctx.scale, ctx.save, ctx.restore];
    const stack = [];
    ctx.save = () => (stack.push(scale), save());
    ctx.restore = () => ((scale = stack.pop() ?? 1), restore());
    ctx.scale = (k, ...rest) => ((scale *= k), sc(k, ...rest));
    ctx.fillText = (s, ...rest) => (seen.push([s, ctx.font, scale]), fill(s, ...rest));
    drawFrame(ctx, scene, ring, geo, themes, NOW + 5000, { motion: false, tilt: DEFAULT_TILT });
    const names = seen.filter(([s]) => /\.(md|js)$/.test(s));
    expect(names.map(([s]) => s).sort()).toEqual(['1 list.md', 'launch.md', 'old plan.md', 'scene.js']);
    for (const [s, font, k] of names) {
      expect(s).not.toMatch(/\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}]|\u20E3|\uFE0F|[*_~[\]()#`]/u);
      expect(parseFloat(font.match(/([\d.]+)px/)[1]) * k).toBeGreaterThanOrEqual(LABEL_MIN_PX);
    }
    expect(LABEL_MIN_PX).toBe(12); // the app's base label size (.field-label in theme.css)
  });

  it('US-0100 change 3 (FR3.2): on a small ring a name is shown whole or not at all, never shortened', () => {
    const files = ['docs/launch.md', 'docs/launch-notes-for-the-whole-team-today.md'].map((path, i) => ({
      path,
      kind: 'write',
      weight: 1,
      deleted: false,
      lastAt: NOW - i * 1000,
      agents: ['a1']
    }));
    const scene = buildScene({ agents: SNAP.agents, files, touches: [] }, { name });
    const geo = fitRing(640, 460); // a ring about 330 px across, as in full screen with the terminal open
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    const seen = [];
    const fill = ctx.fillText;
    ctx.fillText = (s, ...rest) => (seen.push(s), fill(s, ...rest));
    const { labels } = drawFrame(ctx, scene, ring, geo, themes, NOW, { motion: false });
    expect(labels.map((l) => l.text)).toEqual(['launch.md']); // the long one is left out, its mark stays on the ring
    expect(seen.some((s) => s.includes('…'))).toBe(false);
  });

  it('leaves out a file name too long for the ring, never shows it cut (steps 14, 15, US-0100 change 3)', () => {
    const long = { path: `src/${'x'.repeat(80)}-run-3.js`, kind: 'write', weight: 1, deleted: false, lastAt: NOW, agents: ['a1'] };
    const scene = buildScene({ agents: SNAP.agents, files: [long], touches: [] }, { name });
    const geo = fitRing(1200, 700);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    const seen = [];
    const fill = ctx.fillText;
    ctx.fillText = (s, ...rest) => (seen.push(s), fill(s, ...rest));
    const { labels } = drawFrame(ctx, scene, ring, geo, themes, NOW, { motion: false });
    expect(labels).toEqual([]);
    expect(seen.some((s) => s.startsWith('xxx'))).toBe(false);
  });

  it('US-0100 change 3: no file name runs into an agent sphere, on a small ring and tilted', () => {
    const files = Array.from({ length: 16 }, (_, i) => ({
      path: `src/f${i}/name-${i}.js`,
      kind: 'write',
      weight: 1,
      deleted: false,
      lastAt: NOW - i * 500,
      agents: ['a1']
    }));
    const scene = buildScene({ agents: SNAP.agents, files, touches: SNAP.touches.map((t) => ({ ...t, at: NOW - 500 })) }, { name });
    const geo = fitRing(560, 400);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const placed = drawFrame(stubCtx(), scene, ring, geo, themes, NOW, { motion: false, tilt: DEFAULT_TILT });
    const box = (s) => [
      [s.x - s.r, s.y - s.r],
      [s.x + s.r, s.y - s.r],
      [s.x + s.r, s.y + s.r],
      [s.x - s.r, s.y + s.r]
    ];
    expect(placed.length).toBeGreaterThan(0);
    expect(placed.labels.length).toBeGreaterThan(0);
    for (const l of placed.labels) for (const s of placed) expect(quadsOverlap(l.quad, box(s)), l.text).toBe(false);
  });

  it('US-0100 FR3.2: tells overlapping label boxes from separate ones', () => {
    const box = (x, y, w, h) => [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h]
    ];
    expect(quadsOverlap(box(0, 0, 10, 10), box(5, 5, 10, 10))).toBe(true);
    expect(quadsOverlap(box(0, 0, 10, 10), box(11, 0, 10, 10))).toBe(false);
    const diamond = [
      [15, 5],
      [20, 10],
      [15, 15],
      [10, 10]
    ];
    expect(quadsOverlap(box(0, 0, 10.5, 9), diamond)).toBe(false); // apart only along the diamond's own edge normal
    expect(quadsOverlap(box(0, 0, 12, 12), diamond)).toBe(true);
  });

  it.each([
    ['flat', {}],
    ['tilted', { tilt: DEFAULT_TILT }]
  ])('US-0100 FR3.2: a crowd of files in one folder gets names that never overlap, newest kept (%s)', (_, opts) => {
    // as in the person's screenshot: many `tests/.lea…` names piled on top of each other
    const crowd = Array.from({ length: 30 }, (_, i) => ({
      path: `tests/.learnings/session-2026-12-19-run-${i + 1}.md`,
      kind: 'read',
      weight: 1,
      deleted: false,
      lastAt: NOW - i * 1000,
      agents: ['a1']
    }));
    const scene = buildScene({ agents: SNAP.agents, files: [...crowd, ...SNAP.files], touches: [] }, { name });
    const geo = fitRing(1200, 700);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    const seen = [];
    const fill = ctx.fillText;
    ctx.fillText = (s, ...rest) => (seen.push(s), fill(s, ...rest));
    const placed = drawFrame(ctx, scene, ring, geo, themes, NOW + 5000, { motion: false, ...opts });
    const labels = placed.labels;
    expect(labels.length).toBeGreaterThan(2);
    expect(labels.length).toBeLessThan(crowd.length); // crowded names are thinned out
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) expect(quadsOverlap(labels[i].quad, labels[j].quad)).toBe(false);
    expect(labels[0].text.endsWith('-run-1.md')).toBe(true); // the newest is always named, by its readable end
    expect(seen.filter((s) => s.includes('run-'))).toHaveLength(labels.filter((l) => l.text.includes('run-')).length);
  });

  it('US-0100 FR3.2: names a folder mark by its last folder, not a cut prefix of its path', () => {
    const marks = ['tests/.learnings-a1b2/run', 'dist-tmp/stage-one'].map((p, i) => ({
      path: p,
      folder: true,
      count: 4,
      kind: 'write',
      weight: 1,
      deleted: false,
      lastAt: NOW - i * 1000,
      agents: ['a1']
    }));
    const scene = buildScene({ agents: SNAP.agents, files: marks, touches: [] }, { name });
    const geo = fitRing(1200, 700);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const placed = drawFrame(stubCtx(), scene, ring, geo, themes, NOW + 5000, { motion: false });
    expect(placed.labels.map((l) => l.text).sort()).toEqual(['run/', 'stage-one/']);
  });

  const marksAt = (paths, extra = {}) =>
    paths.map((p, i) => ({ path: p, kind: 'write', weight: 1, deleted: false, lastAt: NOW - i * 1000, agents: ['a1'], ...extra }));
  const labelsOf = (files, w = 1200, h = 700) => {
    const scene = buildScene({ agents: SNAP.agents, files, touches: [] }, { name });
    const geo = fitRing(w, h);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    return { geo, labels: drawFrame(stubCtx(), scene, ring, geo, themes, NOW + 5000, { motion: false }).labels };
  };

  it('US-0100 change 2: two folder marks with the same last folder are told apart by their parent', () => {
    const { labels } = labelsOf(marksAt(['src/renderer', 'tests/renderer', 'src/renderer/pulse'], { folder: true, count: 4 }));
    expect(labels.map((l) => l.text).sort()).toEqual(['pulse/', 'src/renderer/', 'tests/renderer/']);
  });

  it('US-0100 change 3: a clashing folder name that does not fit whole with its parent is left out, never shortened', () => {
    const { labels } = labelsOf(marksAt(['a-very-long-parent-folder-name/renderer', 'tests/renderer'], { folder: true, count: 4 }), 640, 460);
    expect(labels.map((l) => l.text)).toEqual(['tests/renderer/']);
  });

  it.each([
    ['small ring', 420, 300],
    ['large ring', 1200, 700]
  ])('US-0100 change 2: file names stop at 0.4·ri, clear of the spheres at the centre (%s)', (_, w, h) => {
    const { geo, labels } = labelsOf(marksAt(Array.from({ length: 12 }, (_, i) => `docs/n${i}.md`)), w, h);
    expect(labels.length).toBeGreaterThan(0);
    for (const l of labels) for (const [x, y] of l.quad) expect(Math.hypot(x, y)).toBeGreaterThanOrEqual(0.4 * geo.ri - 1);
  });

  it('shows Unattributed only once, even for two agents with no name (step 11, step 14)', () => {
    const snap = {
      ...SNAP,
      agents: [...SNAP.agents, { id: 'u2', label: null, count: 0 }],
      touches: [...SNAP.touches, { agent: 'u2', outside: true, kind: 'read', at: NOW - 100 }]
    };
    const words = cloudSpheres(buildScene(snap, { name }), NOW, [], false);
    expect(words.filter((w) => w.name.startsWith('Unattributed'))).toHaveLength(1);
    expect(words.find((w) => w.name === 'Unattributed').ids).toEqual(['unattributed', 'u2']);
  });

  it('colours read steel, write amber and delete coral (step 12)', () => {
    expect(themes.kinds).toEqual({ read: '91,155,213', write: '242,169,59', delete: '238,108,86' });
    expect(themes.read.ink).toBe('91,155,213');
    expect(themes.write.ink).toBe('242,169,59');
  });

  it('draws a fresh mark larger and brighter than a nine-minute-old one, and none after ten minutes (step 12)', () => {
    const geo = fitRing(1200, 700);
    const mark = (age) => {
      const ctx = stubCtx();
      const seen = [];
      const arc = ctx.arc;
      ctx.arc = (...a) => (seen.push({ r: a[2], alpha: Number(/,([\d.]+)\)$/.exec(ctx.fillStyle)[1]), blur: ctx.shadowBlur }), arc(...a));
      drawMarks(ctx, [{ kind: 'write', deleted: false, angle: 1, lastAt: NOW - age }], NOW, geo, themes);
      return seen[0];
    };
    const fresh = mark(0);
    const old = mark(9 * MIN);
    expect(fresh.r).toBeGreaterThan(old.r);
    expect(fresh.alpha).toBeGreaterThan(old.alpha);
    expect(fresh.blur).toBeGreaterThan(old.blur);
    const gone = stubCtx();
    drawMarks(gone, [{ kind: 'delete', deleted: true, angle: 1, lastAt: NOW }], NOW, geo, themes);
    expect(gone.fillStyle).toBe('rgba(238,108,86,1)');
    expect(mark(10 * MIN + 1)).toBeUndefined();
  });
});

// US-0421 FR1.1, FR1.4, FR1.5: zoom around the pointer, kept within limits, with hit-testing that agrees at every view.
const NO_VIEW_T = { zoom: 1, pan: { x: 0, y: 0 } };

describe('zoom and pan view (US-0421)', () => {
  const geo = fitRing(1080, 720);

  it('keeps the point under the pointer fixed when zooming (FR1.1)', () => {
    const p = { x: 120, y: -80 };
    const pan = { x: 10, y: 5 };
    const before = screenToScene(p.x, p.y, { zoom: 1.5, pan });
    const next = zoomAt(p, pan, 1.5, 2.4);
    const after = screenToScene(p.x, p.y, { zoom: 2.4, pan: next });
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it('limits zoom to 0.75 to 4 at full space, and to the lowest zoom it is given (FR1.4, US-9903 AC3)', () => {
    expect(clampZoom(0.4)).toBe(0.75);
    expect(clampZoom(0.75)).toBe(0.75);
    expect(clampZoom(2.5)).toBe(2.5);
    expect(clampZoom(9)).toBe(4);
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(0.8, 0.92)).toBe(0.92);
    expect(clampZoom(2, 1)).toBe(2);
    expect(clampZoom(NaN, 0.92)).toBe(1);
  });

  it('takes the lowest zoom from the ring’s size: 75% at full space, 100% at the floor and under it (US-9903 AC3)', () => {
    const full = fitRing(1400, 700);
    expect(minZoom(full, 700)).toBeCloseTo(0.75, 2);
    expect(minZoom(fitRing(1400, floorHeight(1400, 700)), 700)).toBe(1);
    expect(minZoom(fitRing(1400, 300), 700)).toBe(1); // never over 100%
    const mid = fitRing(1400, 560); // between: the zoom that draws this ring at 75% of the full one
    expect(minZoom(mid, 700)).toBeGreaterThan(0.76);
    expect(mid.ro * minZoom(mid, 700)).toBeCloseTo(0.75 * full.ro, 0);
    expect(minZoom(fitRing(NaN, NaN), NaN)).toBe(1);
  });

  it('gives the least stage height that draws the ring at 75% of its full size (US-9903 AC1)', () => {
    for (const [w, h] of [
      [1400, 700], // the height sets the ring
      [1400, 463],
      [500, 700] // the width does
    ]) {
      const full = fitRing(w, h).ro;
      const floor = floorHeight(w, h);
      expect(floor).toBeLessThan(h);
      expect(fitRing(w, floor).ro).toBeGreaterThanOrEqual(0.75 * full);
      expect(fitRing(w, floor - 1).ro).toBeLessThan(0.75 * full);
    }
  });

  it('keeps the ring centre inside the stage, at zoom 1 too (FR1.4, US-0073)', () => {
    expect(clampPan({ x: 5000, y: -5000 }, geo, 2)).toEqual({ x: 540, y: -360 });
    expect(clampPan({ x: 30, y: -20 }, geo, 2)).toEqual({ x: 30, y: -20 });
    expect(clampPan({ x: 30, y: -20 }, geo, 1)).toEqual({ x: 30, y: -20 });
    expect(clampPan({ x: -5000, y: 5000 }, geo, 1)).toEqual({ x: -540, y: 360 });
  });

  it('inverts the zoom and pan transform (FR1.5)', () => {
    const view = { zoom: 2, pan: { x: 40, y: -10 } };
    const [x, y] = screenToScene(40 + 2 * 15, -10 + 2 * 25, view);
    expect(x).toBeCloseTo(15);
    expect(y).toBeCloseTo(25);
    expect(screenToScene(7, 9)).toEqual([7, 9]);
  });

  // US-0424 FR6.1: the screen point of a ring-plane point (zoomed space) through the same camera drawFrame uses.
  const screenOf = (x, y, tilt, view) => {
    const [u, v] = projectTilt(x, y, tilt, 3 * geo.ri * view.zoom);
    return [u + view.pan.x, v + view.pan.y];
  };

  it.each([
    [{ yaw: 0, pitch: 0 }, NO_VIEW_T],
    [{ yaw: 10, pitch: 25 }, NO_VIEW_T],
    [{ yaw: -10, pitch: -25 }, NO_VIEW_T],
    [
      { yaw: -5, pitch: 15 },
      { zoom: 2, pan: { x: 0, y: 0 } }
    ],
    [
      { yaw: 20, pitch: -20 },
      { zoom: 2.5, pan: { x: 60, y: -30 } }
    ]
  ])('hit-tests the same file and word at tilt %o and view %o (US-0424 FR6.1, US-0421 FR1.5)', (tilt, view) => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((file) => file.path === 'src/a.js');
    const r = (geo.ri + geo.ro) / 2;
    const point = screenOf(Math.cos(f.angle) * r * view.zoom, Math.sin(f.angle) * r * view.zoom, tilt, view);
    expect(hitTest(scene, ...point, geo.ri, [], tilt, view)?.file).toBe(f);
    expect(isOnRing(...point, geo, tilt, view)).toBe(true);
    expect(isOnRing(...screenOf(0, 0, tilt, view), geo, tilt, view)).toBe(false);
    const word = { name: 'main', x: 100, y: 50, w: 40, h: 16 };
    expect(hitTest(scene, ...screenOf(100, 50, tilt, view), geo.ri, [word], tilt, view)?.word).toBe(word);
  });

  it('misses the file when the view is ignored (US-0421 FR1.5)', () => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((file) => file.path === 'src/a.js');
    const tilt = { yaw: -10, pitch: 15 };
    const view = { zoom: 2.5, pan: { x: 60, y: -30 } };
    const point = screenOf(Math.cos(f.angle) * geo.ri * view.zoom, Math.sin(f.angle) * geo.ri * view.zoom, tilt, view);
    expect(hitTest(scene, ...point, geo.ri, [], tilt)?.file).not.toBe(f);
  });
});

// US-0424 FR4.2, FR4.3, FR5, FR7.1, NFR3: every word-to-file link is a flickering lightning bolt.
describe('link bolts (US-0424)', () => {
  const link = { key: 'main:src/a.js', from: [0, 0], to: [120, 40] };
  const SLOT = 333;

  // US-0426 FR3 glow pass replaces US-0425 FR1.2's drift: the tendril is seeded from its link and keeps its shape.
  it('writhes smoothly from frame to frame, wavers only a little, and always ends at the file (US-0426 FR3)', () => {
    const a = linkBolt(link, 10 * SLOT, true);
    const b = linkBolt(link, 10 * SLOT + 16, true);
    a.core.forEach((p, i) => expect(Math.hypot(p[0] - b.core[i][0], p[1] - b.core[i][1])).toBeLessThan(1)); // no jump
    expect(linkBolt(link, 10 * SLOT + 1200, true).core).not.toEqual(a.core); // but it lives
    expect(Math.abs(b.waver - a.waver)).toBeLessThan(0.05);
    expect(a.core[0]).toEqual(link.from);
    expect(a.core.at(-1)).toEqual(link.to);
  });

  it('gives two links different shapes at the same time', () => {
    expect(linkBolt({ ...link, key: 'other:src/a.js' }, 0, true).core).not.toEqual(linkBolt(link, 0, true).core);
  });

  it('wavers in brightness with the slot, within 0.7 to 1 (FR4.3)', () => {
    const wavers = Array.from({ length: 12 }, (_, i) => linkBolt(link, i * SLOT, true).waver);
    for (const w of wavers) {
      expect(w).toBeGreaterThanOrEqual(0.7);
      expect(w).toBeLessThanOrEqual(1);
    }
    expect(new Set(wavers).size).toBeGreaterThan(1);
  });

  it('stands still with steady brightness under reduced motion (FR7.1)', () => {
    const still = linkBolt(link, 0, false);
    expect(linkBolt(link, 99_999, false)).toEqual(still);
    expect(still.waver).toBe(1);
  });

  it('draws file actions thicker and brighter than token use and other activity (FR5.2)', () => {
    for (const kind of ['read', 'write', 'delete']) {
      for (const other of ['tokens', 'other', undefined]) {
        expect(boltStyle(kind).width).toBeGreaterThan(boltStyle(other).width);
        expect(boltStyle(kind).alpha).toBeGreaterThan(boltStyle(other).alpha);
        expect(boltStyle(kind).glow).toBeGreaterThan(boltStyle(other).glow);
      }
    }
  });

  it('never lets a core go above 0.8 alpha (NFR3)', () => {
    for (const kind of ['read', 'write', 'delete', 'tokens', 'other']) expect(boltStyle(kind).alpha).toBeLessThanOrEqual(0.8);
  });

  it('reads the bolt colours from the same tokens as the legend (FR5.1)', () => {
    const tokens = { '--steel-text': '#7cc0ea', '--amber': '#ff9e40', '--coral': '#ee6c56' }; // US-0426 glow pass: writes amber
    const theme = lcarsTheme((k) => tokens[k] ?? '');
    expect(theme.trace).toEqual({ read: '124,192,234', write: '255,158,64', delete: '238,108,86' });
  });
});

describe('lightning flashes (US-0422)', () => {
  const from = [0, 0];
  const to = [100, 40];

  // US-0426 FR3 glow pass: the branching forks are gone; a tendril carries a few faint sparks instead.
  it('builds the same tendril with its sparks for one seed, ending at the file', () => {
    const bolt = boltPath(42, from, to);
    expect(boltPath(42, from, to)).toEqual(bolt);
    expect(boltPath(43, from, to)).not.toEqual(bolt);
    expect(bolt.core[0]).toEqual(from);
    expect(bolt.core.at(-1)).toEqual(to);
    expect(bolt.sparks.length).toBeGreaterThanOrEqual(3);
    expect(bolt.sparks.length).toBeLessThanOrEqual(6);
  });

  it('admits at most 8 flashes in any second and drops the rest', () => {
    const events = Array.from({ length: 20 }, (_, i) => ({ at: 1000 + i * 10, key: `f${i}` }));
    const shown = admitFlashes(events, 1300);
    expect(FLASH_CAP).toBe(8);
    expect(shown.map((e) => e.key)).toEqual(events.slice(0, 8).map((e) => e.key));
    // a later frame keeps the same choice: a flash never appears half-way through its life
    expect(admitFlashes(events, 1500).map((e) => e.key)).toEqual(shown.map((e) => e.key));
  });

  it('flashes one place at most twice per second (NFR3)', () => {
    const events = [0, 100, 200, 300].map((t) => ({ at: 1000 + t, key: 'same' }));
    expect(admitFlashes(events, 1400).map((e) => e.at)).toEqual([1000, 1100]);
    expect(admitFlashes([...events, { at: 2150, key: 'same' }], 2200).map((e) => e.at)).toEqual([2150]);
  });

  it('keeps only live flashes, so the list stays bounded (NFR4)', () => {
    const old = Array.from({ length: 500 }, (_, i) => ({ at: i, key: `o${i}` }));
    const live = { at: 9000, key: 'new' };
    expect(admitFlashes([...old, live], 9500)).toEqual([live]);
    expect(admitFlashes([...old, live], 10_100)).toEqual([]);
    expect(admitFlashes([{ at: 9000, key: 'x' }], 8000)).toEqual([]); // not yet happened
  });

  it('fades forks by 0.6 s and the core by 1 s, with capped alpha', () => {
    const f = { at: 1000 };
    const start = flashAlpha(f, 1000);
    expect(start.core).toBeLessThanOrEqual(0.85);
    expect(start.forks).toBeLessThanOrEqual(start.core);
    expect(flashAlpha(f, 1500).forks).toBeGreaterThan(0);
    expect(flashAlpha(f, 1600).forks).toBe(0);
    expect(flashAlpha(f, 1900).core).toBeGreaterThan(0);
    expect(flashAlpha(f, 2000)).toEqual({ core: 0, forks: 0 });
  });

  it('gives a soft flash half the alpha, gone by 0.4 s, with no forks (FR6)', () => {
    const soft = { at: 1000, soft: true };
    expect(flashAlpha(soft, 1000).core).toBeCloseTo(flashAlpha({ at: 1000 }, 1000).core / 2);
    expect(flashAlpha(soft, 1000).forks).toBe(0);
    expect(flashAlpha(soft, 1400).core).toBe(0);
  });
});

// US-0425: the Astrometrics fourth pass: clean text, smooth glowing bolts, spread hub starts, aligned labels, zoom to 50%.
describe('Astrometrics fourth pass (US-0425)', () => {
  const geo = frameGeometry({ width: 1080, height: 720, hero: 'orbit', panels: '0' });
  const theme = lcarsTheme(() => '#808080');
  // FR5: an emoji (pictograph), a variation selector, a joiner, or a markdown fragment.
  const FORBIDDEN = /\p{Extended_Pictographic}|\uFE0F|\u200D|[*^\\|#`]/u;
  const DIRTY = ['✅Done', '📋', '**bold**', '^**x', 'a|b', '#tag', '`code`', '👨\u200D💻dev', 'ok\\no', '⚠️'];

  it('strips emoji, joiners and markdown from a word and trims it (FR5)', () => {
    expect(DIRTY.map(cleanWord)).toEqual(['Done', '', 'bold', 'x', 'ab', 'tag', 'code', 'dev', 'okno', '']);
    expect(cleanWord('  main  ')).toBe('main');
    expect(cleanWord(null)).toBe('');
  });

  it('gives the cloud no name with an emoji or markdown, and drops names left empty (FR5)', () => {
    const agents = DIRTY.map((label, i) => ({ id: `a${i}`, label, active: true }));
    const words = cloudSpheres(buildScene({ agents, files: [], touches: [] }, { name: (a) => a.label }), NOW, [], false);
    expect(words.length).toBe(DIRTY.length - 2);
    for (const w of words) {
      expect(w.name).not.toMatch(FORBIDDEN);
      expect(w.name).not.toBe('');
    }
  });

  it('never hands fillText an emoji or markdown, for words, file names or the hover tip (FR5)', () => {
    const snap = {
      agents: DIRTY.map((label, i) => ({ id: `a${i}`, label, group: 'g', active: true, count: 1 })),
      files: [{ path: 'src/📋#notes.md', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 100, agents: ['a0'] }],
      touches: DIRTY.map((_, i) => ({ agent: `a${i}`, path: 'src/📋#notes.md', kind: 'write', at: NOW - 100 - i }))
    };
    const scene = buildScene(snap, { name: (a) => a.label });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    const placed = drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: true, hover: { angle: 0, title: '✅ **src/x.js**', lines: [] } });
    expect(placed.length).toBeGreaterThan(0);
    const texts = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => String(c[1]));
    expect(texts.length).toBeGreaterThan(placed.length);
    for (const s of texts) expect(s).not.toMatch(FORBIDDEN);
  });

  it('zooms out to 75%, falls back to 100% on a bad value, and keeps the ring centred (FR9, US-9903)', () => {
    expect(RING_FLOOR).toBe(0.75);
    expect(clampZoom(0.4)).toBe(0.75);
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(Infinity)).toBe(1);
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    const [built] = ringBuilds(
      offscreens(() => drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: false, view: { zoom: clampZoom(0.2), pan: { x: 0, y: 0 } } }))
    );
    expect(ctx.calls.find((c) => c[0] === 'translate').slice(1)).toEqual([geo.cx, geo.cy]);
    expect(built.calls.some((c) => c[0] === 'scale' && c[1] === 0.75 && c[2] === 0.75)).toBe(true); // US-0428: in the cached ring picture
    expect(ringStamps(ctx)).toHaveLength(1);
  });

  // FR1: the sideways offset of each point from the straight line from-to.
  const sideways = (pts, from, to) => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const len = Math.hypot(dx, dy);
    return pts.map(([x, y]) => ((x - from[0]) * -dy + (y - from[1]) * dx) / len);
  };

  it('samples a bolt at 48 to 72 points (glow pass: a fine crackle) that start and end exactly on the anchors (FR1.1)', () => {
    const from = [10, -20];
    const to = [180, 90];
    for (const seed of [1, 42, 999]) {
      const { core } = boltPath(seed, from, to);
      expect(core.length).toBeGreaterThanOrEqual(48);
      expect(core.length).toBeLessThanOrEqual(72);
      expect(core[0]).toEqual(from);
      expect(core.at(-1)).toEqual(to);
      const off = sideways(core, from, to);
      expect(Math.abs(off[1])).toBeLessThan(Math.max(...off.map(Math.abs))); // tapered towards the ends
      expect(Math.max(...off.map(Math.abs))).toBeGreaterThan(1); // it does bend
    }
  });

  // US-0426 glow pass replaces the smooth S-curve (the person: "less snake like line and more of a lightning effect").
  // The person: "see if the lightning animation can be improved further".
  it('grows in quick steps like a stepped leader, flashes at each re-strike and then dims (US-0426 FR3, glow pass)', () => {
    const link = { key: 'a:b', from: [0, 0], to: [200, 0], at: 0 };
    const reach = Array.from({ length: 71 }, (_, i) => linkBolt(link, (i * STRIKE_MS) / 70, true).reach);
    for (let i = 1; i < reach.length; i++) expect(reach[i]).toBeGreaterThanOrEqual(reach[i - 1]); // only ever outwards
    expect(reach.at(-1)).toBe(1);
    expect(new Set(reach).size).toBeLessThanOrEqual(14); // steps, not a glide
    expect(new Set(reach).size).toBeGreaterThanOrEqual(6);
    const period = 1000 / RESTRIKE_HZ;
    const t0 = Math.ceil((STRIKE_MS + 500) / period) * period; // a re-strike well after landing
    expect(linkBolt(link, t0 + 10, true).waver).toBeGreaterThan(linkBolt(link, t0 + period - 20, true).waver);
    expect(linkBolt(link, t0 + 10, false).waver).toBe(1); // reduced motion: steady
  });

  it('keeps its white-hot leader and energy packets thinner than the bolt’s body (US-0426 FR3, glow pass)', () => {
    const bolt = boltPath(5, [0, 0], [200, 50], 0.6);
    const ctx = stubCtx();
    strokeBolt(ctx, bolt, '200,100,50', { core: 0.8, width: 3, glow: 16, head: true, pulse: 0.4 });
    const body = 3 + 1;
    const hotRuns = strokeStates(ctx).filter((s) => {
      const [r, g, b] = /rgba\((\d+),(\d+),(\d+),/.exec(s.strokeStyle).slice(1).map(Number);
      return Math.min(r, g, b) >= 200;
    });
    expect(hotRuns.length).toBeGreaterThan(1);
    for (const s of hotRuns) expect(s.lineWidth).toBeLessThan(body);
  });

  it('zig-zags like lightning with sharp turns and forks off the channel; one shape per seed and strike frame (US-0426 FR3)', () => {
    const from = [0, 0];
    const to = [200, 0];
    for (const seed of [1, 7, 42, 999]) {
      const bolt = boltPath(seed, from, to);
      const { core } = bolt;
      let sharp = 0;
      for (let i = 1; i < core.length - 1; i++) {
        const a1 = Math.atan2(core[i][1] - core[i - 1][1], core[i][0] - core[i - 1][0]);
        const a2 = Math.atan2(core[i + 1][1] - core[i][1], core[i + 1][0] - core[i][0]);
        if (Math.abs(a2 - a1) > 0.4) sharp++;
      }
      expect(sharp).toBeGreaterThan(2); // jagged, not a smooth curve
      expect(bolt.forks.length).toBeGreaterThanOrEqual(2);
      for (const f of bolt.forks) expect(core.some((p) => p[0] === f[0][0] && p[1] === f[0][1])).toBe(true); // forks branch off the channel
      expect(boltPath(seed, from, to)).toEqual(boltPath(seed, from, to));
      const next = boltPath(seed, from, to, 1, 1); // a re-strike: a new bolt along the same way
      expect(next.core).not.toEqual(core);
      expect([next.core[0], next.core.at(-1)]).toEqual([from, to]);
    }
    expect(RESTRIKE_HZ).toBeLessThanOrEqual(3); // NFR6
  });

  // FR2: what each stroke() was drawn with, read from the recorded property sets.
  const strokeStates = (ctx) => {
    const state = {};
    const out = [];
    for (const c of ctx.calls) {
      if (c[0].startsWith('=')) state[c[0].slice(1)] = c[1];
      if (c[0] === 'stroke') out.push({ ...state, alpha: Number(/,([\d.]+)\)$/.exec(state.strokeStyle)?.[1]) });
    }
    return out;
  };

  // US-0426 FR3: each filled dot (an arc then fill) with its centre, alpha and blur.
  const fillStates = (ctx) => {
    const state = {};
    let arc = null;
    const out = [];
    for (const c of ctx.calls) {
      if (c[0].startsWith('=')) state[c[0].slice(1)] = c[1];
      if (c[0] === 'beginPath') arc = null;
      if (c[0] === 'arc') arc = c;
      if (c[0] === 'fill' && arc) out.push({ ...state, x: arc[1], y: arc[2], r: arc[3], alpha: Number(/,([\d.]+)\)$/.exec(state.fillStyle)?.[1]) });
    }
    return out;
  };

  // US-0428: a glow blob is a cached sprite stamped as drawImage(sprite, x - r, y - r, 2r, 2r); its radius is half the width.
  const blobRadii = (ctx) => ctx.calls.filter((c) => c[0] === 'drawImage').map((c) => c[4] / 2);

  // US-0426 FR3 glow pass replaces "never shadowBlur"; the person: the glow "is too regular, it needs to be more distorted".
  // US-0428: the glow is drawn, never blurred: stamped blobs (at most 12 a bolt) and two faint wider halo strokes.
  it('glows with a mottled cloud of uneven blobs, then a haloed body and a thin near-white core, never above 0.8 alpha (FR2, US-0426 FR3, US-0428)', () => {
    const bolt = boltPath(5, [0, 0], [200, 50]);
    for (const kind of ['write', 'tokens']) {
      const ctx = stubCtx();
      const style = boltStyle(kind);
      strokeBolt(ctx, bolt, '200,100,50', { core: style.alpha, width: style.width, glow: style.glow });
      const all = strokeStates(ctx);
      expect(all.every((s) => s.globalCompositeOperation === 'lighter')).toBe(true);
      for (const s of all) expect(s.alpha).toBeLessThanOrEqual(0.8);
      const blobs = blobRadii(ctx);
      expect(blobs.length).toBeGreaterThanOrEqual(6); // a cloud of blobs along the channel ...
      expect(blobs.length).toBeLessThanOrEqual(12 + (bolt.blooms?.length ?? 0)); // ... thinned to a bounded number
      expect(Math.max(...blobs)).toBeGreaterThan(2 * Math.min(...blobs)); // ... of uneven size
      expect(ctx.calls.filter((c) => c[0] === '=shadowBlur').every((c) => c[1] === 0)).toBe(true); // nothing blurred
      const [halo1, halo2, body, core] = all.slice(-4);
      for (const halo of [halo1, halo2]) {
        expect(halo.lineJoin).toBe('round'); // no mitre spikes at the bolt's corners
        expect(halo.lineWidth).toBeGreaterThan(body.lineWidth); // a glow hugs the body ...
        expect(halo.alpha).toBeLessThan(body.alpha); // ... fainter than it
      }
      expect(body.strokeStyle.startsWith('rgba(200,100,50,')).toBe(true);
      expect(body.lineWidth).toBeGreaterThan(core.lineWidth);
      const [r, g, b] = /rgba\((\d+),(\d+),(\d+),/.exec(core.strokeStyle).slice(1).map(Number);
      expect(Math.min(r, g, b)).toBeGreaterThanOrEqual(200); // a near-white core
      expect(count(ctx, 'quadraticCurveTo')).toBe(0); // straight segments, sharp corners
      expect(ctx.calls.at(-1)).toEqual(['=globalCompositeOperation', 'source-over']);
    }
    const haloMax = (kind) => {
      const ctx = stubCtx();
      const st = boltStyle(kind);
      strokeBolt(ctx, bolt, '200,100,50', { core: st.alpha, width: st.width, glow: st.glow });
      return Math.max(...blobRadii(ctx));
    };
    expect(haloMax('write')).toBeGreaterThan(haloMax('tokens'));
    const at = (time) => {
      const ctx = stubCtx();
      strokeBolt(ctx, bolt, '200,100,50', { core: 0.8, width: 3, glow: 16, time });
      return blobRadii(ctx);
    };
    expect(at(0)).not.toEqual(at(0.15)); // the cloud flickers
  });

  // US-0426 FR3 glow pass replaces the stroked forks: a glowing dot at the tip and faint sparks along the curve.
  it('ends in a glowing dot at its tip and scatters faint sparks along the curve, near it (US-0426 FR3, US-0428)', () => {
    const bolt = boltPath(5, [0, 0], [200, 50]);
    const ctx = stubCtx();
    strokeBolt(ctx, bolt, '200,100,50', { core: 0.8, sparks: 0.4, width: 2.5, glow: 14 });
    const dots = fillStates(ctx).filter((d) => typeof d.fillStyle === 'string'); // the tip's soft bloom is a gradient
    expect(dots).toHaveLength(2 + bolt.sparks.length);
    const [halo, tip, ...sparks] = dots;
    expect([tip.x, tip.y]).toEqual(bolt.core.at(-1));
    // US-0428: the dot's glow is a faint wider disc under it, not a blur
    expect([halo.x, halo.y]).toEqual(bolt.core.at(-1));
    expect(halo.r).toBeGreaterThan(tip.r);
    expect(halo.alpha).toBeLessThan(tip.alpha);
    expect(tip.shadowBlur).toBe(0);
    for (const s of sparks) {
      expect(s.alpha).toBeLessThan(tip.alpha);
      expect(Math.min(...bolt.core.map((p) => Math.hypot(p[0] - s.x, p[1] - s.y)))).toBeLessThan(12);
      expect(Math.hypot(s.x - 200, s.y - 50)).toBeGreaterThan(10); // not on the end dot
    }
  });

  it('shimmers its sparks at most 3 times a second, and holds them still when time stands still (US-0426 FR3, NFR6)', () => {
    expect(SPARK_HZ).toBeLessThanOrEqual(3);
    const bolt = boltPath(5, [0, 0], [200, 50]);
    const at = (time) => {
      const ctx = stubCtx();
      strokeBolt(ctx, bolt, '200,100,50', { core: 0.8, sparks: 0.4, width: 2.5, glow: 14, time });
      return fillStates(ctx)
        .slice(1)
        .map((s) => s.alpha);
    };
    expect(at(0)).toEqual(at(0));
    expect(at(0)).not.toEqual(at(0.2));
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const arcs = (now) => {
      const ctx = stubCtx();
      drawFrame(ctx, scene, ring, geo, theme, now, { motion: false });
      return ctx.calls.filter((c) => c[0] === 'arc').map((c) => c.slice(1, 3));
    };
    expect(arcs(NOW - 600)).toEqual(arcs(NOW - 450)); // reduced motion: the sparks and dots stay where they are (a mark's size fades)
  });

  // FR3: the stroked bolt paths of a frame (curve end points), with their alpha.
  const boltStrokes = (ctx) => {
    let style = null;
    let pts = [];
    let moves = 0;
    const out = [];
    for (const c of ctx.calls) {
      if (c[0] === '=strokeStyle') style = c[1];
      if (c[0] === 'beginPath') [pts, moves] = [[], 0];
      if (c[0] === 'moveTo') moves++;
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
      if (c[0] === 'quadraticCurveTo') pts.push(c.slice(3));
      // US-0427: a bolt is one connected path; a sphere's batched net and rays (many moveTo) are not
      if (c[0] === 'stroke' && pts.length >= 30 && moves === 1) out.push({ alpha: Number(/,([\d.]+)\)$/.exec(style)?.[1]), pts });
    }
    return out;
  };

  it('holds every bolt still under reduced motion: same path at any time, and only the slow fade moves the alpha (FR3)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const bolts = (now) => {
      const ctx = stubCtx();
      drawFrame(ctx, scene, ring, geo, theme, now, { motion: false });
      return boltStrokes(ctx);
    };
    const a = bolts(NOW - 600);
    const b = bolts(NOW - 584);
    const c = bolts(NOW - 100);
    expect(a.length).toBeGreaterThan(0);
    expect(b.map((s) => s.pts)).toEqual(a.map((s) => s.pts));
    expect(c.map((s) => s.pts)).toEqual(a.map((s) => s.pts));
    a.forEach((s, i) => expect(Math.abs(s.alpha - b[i].alpha)).toBeLessThan(0.01)); // no flicker frame to frame
  });

  it('draws one bolt (glow cloud, body, core) per agent and file; a read then a write of one file is one bolt (FR4, US-0426 FR3.4)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: false });
    const ends = Object.groupBy(boltStrokes(ctx), (s) => String(s.pts.at(-1)));
    // US-0428: the full-length body with its two halo strokes, and the core; the rest of the glow is stamped blobs
    expect(Object.values(ends).every((g) => g.length === 4)).toBe(true);
    expect(Object.keys(ends)).toHaveLength(3); // main: src/a.js and src/gone.js; Unattributed: outside
  });

  // FR6: a crowd of words of mixed sizes, measured like the stub (5 px a character).
  const crowd = Array.from({ length: 30 }, (_, i) => ({ name: `agent-${i}${'x'.repeat(i % 7)}`, size: 10 + (i % 5) * 2 }));
  const measure5 = (text) => String(text).length * 5;

  it('keeps a 4 px gap between placed words and leaves out a word with no room (FR6)', () => {
    const placed = placeCloud(crowd, 160, measure5);
    expect(placed.length).toBeGreaterThan(3);
    expect(placed.length).toBeLessThan(crowd.length);
    for (const [i, p] of placed.entries())
      for (const q of placed.slice(i + 1)) {
        const gapX = Math.abs(p.x - q.x) - (p.w + q.w) / 2;
        const gapY = Math.abs(p.y - q.y) - (p.h + q.h) / 2;
        expect(Math.max(gapX, gapY)).toBeGreaterThanOrEqual(4 - 1e-9);
      }
  });

  it('keeps every placed word inside the stage bounds it is given (FR6)', () => {
    const bounds = { x0: -60, y0: -30, x1: 200, y1: 30 };
    const placed = placeCloud(crowd, 400, measure5, bounds);
    expect(placed.length).toBeGreaterThan(0);
    for (const p of placed) {
      expect(p.x - p.w / 2).toBeGreaterThanOrEqual(bounds.x0);
      expect(p.x + p.w / 2).toBeLessThanOrEqual(bounds.x1);
      expect(p.y - p.h / 2).toBeGreaterThanOrEqual(bounds.y0);
      expect(p.y + p.h / 2).toBeLessThanOrEqual(bounds.y1);
    }
  });

  it('places spheres inside the visible stage when the view is panned, each name centred on its sphere, inside or under it (FR6, FR7, US-0426 FR2.2)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    const view = { zoom: 1, pan: { x: geo.w / 2 - 20, y: 0 } }; // the ring centre is 20 px from the right edge
    const placed = drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: false, view });
    expect(placed.length).toBeGreaterThan(0);
    for (const p of placed) expect(geo.cx + view.pan.x + p.x + p.w / 2).toBeLessThanOrEqual(geo.w);
    const state = {};
    for (const c of ctx.calls) {
      if (c[0].startsWith('=')) state[c[0].slice(1)] = c[1];
      if (c[0] === 'transform') state.m = c.slice(1); // US-0427: an inside name is drawn in the ring's map at its centre
      if (c[0] === 'restore') state.m = null;
      const w = c[0] === 'fillText' && placed.find((p) => p.lines.includes(c[1]));
      if (!w) continue;
      const [tx, ty] = state.m ? [state.m[4] + c[2], state.m[5] + c[3]] : [c[2], c[3]];
      expect([state.textAlign, state.textBaseline]).toEqual(['center', 'middle']);
      expect(tx).toBeCloseTo(w.x, 9);
      if (w.inside) expect(Math.abs(ty - w.y)).toBeLessThan(w.r);
      else expect(ty).toBeGreaterThan(w.y + w.r);
    }
  });
});

// US-0426: the fifth pass. Eased layout, cross-faded ring, agent spheres, lightning from the centre, settling.
describe('Astrometrics fifth pass (US-0426)', () => {
  const target = (o) => new Map(Object.entries(o));

  it('eases file angles from the shown ones to the target over LAYOUT_EASE_MS, ease-out (FR1.1)', () => {
    const d0 = easeLayout(null, target({ a: 0, b: 1 }), 0);
    expect([...layoutAt(d0, 0)]).toEqual([
      ['a', 0],
      ['b', 1]
    ]); // the first layout applies at once
    const d1 = easeLayout(d0, target({ a: 1, b: 2 }), 1000);
    const mid = layoutAt(d1, 1000 + LAYOUT_EASE_MS / 2);
    expect(mid.get('a')).toBeGreaterThan(0.5); // ease-out: past half way at half the time
    expect(mid.get('a')).toBeLessThan(1);
    expect(layoutAt(d1, 1000 + LAYOUT_EASE_MS).get('a')).toBe(1);
    expect(layoutAt(d1, 99_999).get('b')).toBe(2);
    expect(LAYOUT_EASE_MS).toBe(600);
  });

  it('re-targets mid-ease from the shown angles, with no step between two frames (FR1.3)', () => {
    let d = easeLayout(easeLayout(null, target({ a: 0 }), 0), target({ a: 1 }), 0);
    const t = LAYOUT_EASE_MS / 3;
    const shown = layoutAt(d, t).get('a');
    d = easeLayout(d, target({ a: -1 }), t);
    expect(layoutAt(d, t).get('a')).toBeCloseTo(shown, 9);
    // one 16 ms frame moves at most ease-out's top speed (3 x the mean) times the way left, never a jump to the target
    expect(Math.abs(layoutAt(d, t + 16).get('a') - shown)).toBeLessThanOrEqual(3 * (16 / LAYOUT_EASE_MS) * Math.abs(-1 - shown));
    expect(layoutAt(d, t + LAYOUT_EASE_MS).get('a')).toBe(-1);
  });

  it('moves nothing for an unchanged target, applies a target at once under reduced motion, and takes the short way round (FR1.4, FR5.1)', () => {
    const d = easeLayout(null, target({ a: 0.5 }), 0);
    expect(easeLayout(d, target({ a: 0.5 }), 5000)).toBe(d);
    expect(layoutAt(easeLayout(d, target({ a: 2 }), 5000, false), 5000).get('a')).toBe(2);
    expect([...layoutAt(easeLayout(d, target({ b: 1 }), 6000), 6000)]).toEqual([['b', 1]]); // a new file starts at its place
    const round = easeLayout(easeLayout(null, target({ a: 6.2 }), 0), target({ a: 0.1 }), 0);
    const half = layoutAt(round, LAYOUT_EASE_MS / 2).get('a');
    expect(half > 6.2 || half < 0.1).toBe(true); // across 0, not back round the ring
  });

  const geo5 = fitRing(800, 600);
  const theme5 = lcarsTheme(() => '#808080');

  it('draws the marks at the eased angles during an ease (FR1.1)', () => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((x) => x.path === 'src/a.js');
    const display = easeLayout(easeLayout(null, new Map([[f.key, f.angle + 1]]), NOW), sceneAngles(scene), NOW);
    const ctx = stubCtx();
    drawFrame(ctx, scene, { draw() {}, flash() {} }, geo5, theme5, NOW + LAYOUT_EASE_MS / 2, { motion: true, display });
    const r = (geo5.ri + geo5.ro) / 2;
    const shown = layoutAt(display, NOW + LAYOUT_EASE_MS / 2).get(f.key);
    expect(ctx.calls.some((c) => c[0] === 'arc' && Math.abs(c[1] - Math.cos(shown) * r) < 1e-6 && Math.abs(c[2] - Math.sin(shown) * r) < 1e-6)).toBe(true);
  });

  it('cross-fades the old ring picture into the new one, alphas adding to 1, then draws only the new one (FR1.2)', () => {
    const scene = buildScene(SNAP, { name });
    const built = [];
    const ringOf = (id) => ({ draw: () => built.push(id), flash() {} });
    // US-0428: each ring is painted once into its own cached picture; the fade is the alpha that picture is stamped with
    const stampAlphas = (ctx) => {
      let alpha = 1;
      const out = [];
      for (const c of ctx.calls) {
        if (c[0] === '=globalAlpha') alpha = c[1];
        if (ringStamps({ calls: [c] }).length) out.push(alpha);
      }
      return out;
    };
    const [oldRing, newRing] = [ringOf('old'), ringOf('new')];
    const fade = { ring: oldRing, t0: NOW };
    const mid = stubCtx();
    drawFrame(mid, scene, newRing, geo5, theme5, NOW + LAYOUT_EASE_MS / 4, { motion: true, fade });
    const [a0, a1] = stampAlphas(mid);
    expect(a0 + a1).toBeCloseTo(1);
    expect(a0).toBeGreaterThan(a1); // the old one, still the stronger a quarter of the way in
    expect(built).toEqual(['old', 'new']);
    built.length = 0;
    const end = stubCtx();
    drawFrame(end, scene, newRing, geo5, theme5, NOW + LAYOUT_EASE_MS, { motion: true, fade });
    expect(stampAlphas(end)).toEqual([1]); // only the new one ...
    expect(built).toEqual([]); // ... its picture reused, not painted again
  });

  it('keeps each placed agent where it was when another is added or removed (FR1.5)', () => {
    const words = ['alpha', 'beta', 'gamma', 'delta'].map((n, i) => ({ name: n, size: 12 + i }));
    const m = (s, size) => s.length * size * 0.6;
    const pos = (list) => Object.fromEntries(list.map((p) => [p.name, [p.x, p.y]]));
    const first = placeCloud(words, 200, m);
    const added = placeCloud([{ name: 'epsilon', size: 30 }, ...words], 200, m, undefined, first);
    for (const w of words) expect(pos(added)[w.name]).toEqual(pos(first)[w.name]);
    expect(pos(added).epsilon).toBeDefined();
    const removed = placeCloud(words.slice(1), 200, m, undefined, added);
    for (const w of words.slice(1)) expect(pos(removed)[w.name]).toEqual(pos(first)[w.name]);
  });

  // FR2: agent spheres. Two harnesses, one active agent of each, and one idle agent with an old touch.
  const SPH = {
    agents: [
      // US-0426 FR2 glow pass: two main agents (one per harness) keep their harness colours.
      { id: 'main:c1', label: 'Explore', name: 'Explore · a3f9', harness: 'claude', active: true, count: 2 },
      { id: 'main:o1', label: 'general', name: 'general · b71e', harness: 'opencode', active: true, count: 1 },
      { id: 'x1', label: 'idle', harness: 'kiro', active: false, count: 1 }
    ],
    files: [{ path: 'src/a.js', kind: 'read', weight: 1, deleted: false, lastAt: NOW - 1000, agents: ['main:c1'] }],
    touches: [
      { agent: 'x1', path: 'src/a.js', kind: 'read', at: NOW - 30_000 },
      { agent: 'main:c1', path: 'src/a.js', kind: 'read', at: NOW - 1000 }
    ]
  };
  const sname = (a) => a.name ?? a.label;
  const tokens = { '--slate-5': '#9aa2bb', '--steel': '#4fa3d9', '--coral': '#ee6c56', '--coral-soft': '#f2a389', '--slate-4': '#6b7390' };
  const htheme = lcarsTheme((k) => tokens[k] ?? '#808080');

  it('reads the harness colours of the legend, with a slate for an unknown harness (FR2.1)', () => {
    expect(htheme.harness).toMatchObject({ claude: '154,162,187', opencode: '79,163,217', codex: '238,108,86', cursor: '242,163,137', unknown: '107,115,144' });
  });

  it('gives each active or freshly touching agent a sphere that fades in and out with its activity (FR2.4, FR5.1)', () => {
    const scene = buildScene(SPH, { name: sname });
    const first = cloudSpheres(scene, NOW, []);
    expect(first.map((s) => [s.name, s.harness, s.target])).toEqual([
      ['Explore · a3f9', 'claude', 1],
      ['general · b71e', 'opencode', 1]
    ]); // the idle agent's touch is 30 s old
    expect(first.every((s) => s.alpha === 0)).toBe(true);
    const half = cloudSpheres(scene, NOW + SPHERE_FADE_MS / 2, first);
    expect(half[0].alpha).toBeCloseTo(0.5);
    const full = cloudSpheres(scene, NOW + SPHERE_FADE_MS, half);
    expect(full[0].alpha).toBe(1);
    const quiet = buildScene({ ...SPH, agents: SPH.agents.map((a) => ({ ...a, active: false })) }, { name: sname });
    const T = NOW + 3000; // the last touch is 4 s old: it no longer holds the sphere up
    const out = cloudSpheres(
      quiet,
      T + SPHERE_FADE_MS / 2,
      full.map((s) => ({ ...s, at: T }))
    );
    expect(out.map((s) => [s.target, s.alpha])).toEqual([
      [0, 0.5],
      [0, 0.5]
    ]);
    expect(cloudSpheres(quiet, T + SPHERE_FADE_MS, out)).toEqual([]);
    expect(cloudSpheres(scene, NOW, [], false).every((s) => s.alpha === 1)).toBe(true); // reduced motion: no fade
    expect(first[0].ids).toEqual(['main:c1']);
  });

  // The person: "even smaller font and word wrap for the agent, as we do in the popups over the ring".
  // ... and "try to place all agent names inside the sphere".
  it('wraps every name inside its sphere in a small font, like the ring popups, shrinking it a little when needed (FR2.2)', () => {
    expect(SPHERE_FONT).toBeLessThanOrEqual(5);
    const m = (text) => String(text).length * 5;
    const inside = fitSphere({ name: 'Explore · a3f9', r: 30 }, m);
    expect(inside).toMatchObject({ inside: true, lines: ['Explore ·', 'a3f9'], fs: 1, w: 60, h: 60 });
    expect(fitSphere({ name: 'general-purpose-runner', r: 30 }, m).lines).toEqual(['general-purpose-', 'runner']); // broken after a hyphen
    // US-0427: the short display name (no leading aidlc-, no trailing -agent), on at most two lines
    expect(fitSphere({ name: 'aidlc-dev-agent', r: 30 }, m).lines).toEqual(['dev']);
    for (const name of ['aidlc-developer-agent · 9c1d', 'x'.repeat(40), 'general-purpose/sub_task-runner 7f']) {
      const s = fitSphere({ name, r: 20 }, m);
      expect(s.inside).toBe(true);
      expect(s.lines.length).toBeLessThanOrEqual(2);
      expect(s.lines.join('').replace(/\s/g, '')).toBe(sphereName(name).replace(/\s/g, '')); // nothing of the short name is lost
      expect(s.fs).toBeGreaterThanOrEqual(0.6);
      expect(s.fs).toBeLessThanOrEqual(1);
      expect(m(s.lines[0]) * s.fs).toBeLessThanOrEqual(1.6 * 20 + 1e-9); // the first line fits across (the label packs a long second)
    }
    expect(fitSphere({ name: 'aidlc-developer-agent · 9c1d', r: 20 }, m).fs).toBeLessThan(1); // a long name gets smaller type
  });

  /** The fill colours of one frame, in order. */
  const fills = (ctx) => ctx.calls.filter((c) => c[0] === '=fillStyle' && typeof c[1] === 'string').map((c) => c[1]); // gradients aside
  const sphereFrame = (now, motion, prev) => {
    const ctx = stubCtx();
    const scene = buildScene(SPH, { name: sname });
    const placed = drawFrame(ctx, scene, { draw() {}, flash() {} }, geo5, htheme, now, { motion, prev });
    return { ctx, placed };
  };

  // US-0426 FR2 glow pass replaces "no two overlap": the spheres cluster at the centre and overlap by at most 70%.
  it('draws each main agent holographic in its harness colour: see-through core, rim rings, glow; clustered, overlapping at most 70% (FR2.1, FR2.3, FR2.5)', () => {
    const warm = sphereFrame(NOW, true, []).placed.map((s) => ({ ...s, alpha: 1, at: NOW }));
    const { ctx, placed } = sphereFrame(NOW, true, warm);
    expect(placed).toHaveLength(2);
    const f = fills(ctx);
    expect(f.some((c) => c.startsWith('rgba(154,162,187,'))).toBe(true); // claude
    expect(f.some((c) => c.startsWith('rgba(79,163,217,'))).toBe(true); // opencode
    const core = f.filter((c) => c.startsWith('rgba(79,163,217,')).map((c) => Number(/,([\d.]+)\)$/.exec(c)[1]));
    expect(Math.min(...core)).toBeLessThan(0.3); // a see-through core
    expect(ctx.calls.some((c) => c[0] === '=shadowBlur' && c[1] > 0)).toBe(true);
    expect(ctx.calls.some((c) => c[0] === 'arc' && c[6] === true)).toBe(true); // a rim ring: a filled band between two arcs
    const [a, b] = placed;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    expect(d).toBeLessThan(a.r + b.r); // they overlap ...
    expect(a.r + b.r - d).toBeLessThanOrEqual(0.7 * 2 * Math.min(a.r, b.r) + 1e-9); // ... by at most 70% of the smaller one
  });

  // The person's sphere picture: a geodesic wireframe with bright nodes, and a starburst of faint rays (less than the picture).
  it('draws each sphere as a geodesic wireframe with node dots, and faint rays out past its rim (FR2.3, glow pass)', () => {
    const warm = sphereFrame(NOW, false, []).placed.map((s) => ({ ...s, alpha: 1, at: NOW }));
    const { ctx, placed } = sphereFrame(NOW, false, warm);
    const segs = [];
    let from = null;
    for (const c of ctx.calls) {
      if (c[0] === 'moveTo') from = c.slice(1);
      if (c[0] === 'lineTo' && from) segs.push([from, c.slice(1)]);
    }
    for (const s of placed) {
      const d = ([px, py]) => Math.hypot(px - s.x, py - s.y) / s.r;
      const net = segs.filter(([p, q]) => d(p) < 1 && d(q) < 1);
      expect(net.length).toBeGreaterThanOrEqual(60); // a dense geodesic net
      const rays = segs.filter(([p, q]) => d(p) >= 0.99 && d(q) > 1.3);
      expect(rays.length).toBeGreaterThanOrEqual(8);
      const ray = (c) => Number(/,([\d.]+)\)$/.exec(c)?.[1]);
      expect(ray(ctx.calls.find((c) => c[0] === '=strokeStyle')?.[1]) ?? 0).toBeLessThanOrEqual(0.8);
    }
  });

  it('pulses the rim of an active sphere slowly, at most 3 times a second, and holds it still under reduced motion (FR2.3, FR5.1, NFR6)', () => {
    const warm = sphereFrame(NOW, true, []).placed.map((s) => ({ ...s, alpha: 1, at: NOW }));
    expect(SPHERE_PULSE_HZ).toBeLessThanOrEqual(3);
    // the claude sphere's own fills (its colour is no file kind's), so the file marks' slow fade does not count
    const at = (dt, motion) =>
      fills(
        sphereFrame(
          NOW + dt,
          motion,
          warm.map((s) => ({ ...s, at: NOW + dt }))
        ).ctx
      )
        .filter((c) => c.startsWith('rgba(154,162,187,'))
        .join('|');
    expect(at(0, true)).not.toBe(at(500, true));
    expect(at(0, false)).toBe(at(500, false));
  });

  it('writes the name inside the sphere, or once under it (FR2.2)', () => {
    const warm = sphereFrame(NOW, true, []).placed.map((s) => ({ ...s, alpha: 1, at: NOW }));
    const { ctx, placed } = sphereFrame(NOW, true, warm);
    // US-0427 FR1: written glyph by glyph on the sphere
    const texts = ctx.calls
      .filter((c) => c[0] === 'fillText')
      .map((c) => c[1])
      .join('')
      .replace(/\s/g, '');
    for (const s of placed) for (const line of s.lines) expect(texts).toContain(line.replace(/\s/g, ''));
    // US-9903: a name with no room inside at 10 px stands beside its sphere, whole, once; none is left out
    expect(placed.every((s) => s.lines.length > 0)).toBe(true);
    for (const s of placed.filter((x) => !x.inside)) expect(ctx.calls.filter((c) => c[0] === 'fillText' && c[1] === s.lines[0])).toHaveLength(1);
  });

  it('finds an agent by its sphere at any tilt, zoom and pan, and not by the empty corners of its box (FR2.6)', () => {
    const scene = buildScene(SPH, { name: sname });
    const ri = 200;
    const s = { name: 'x', x: 30, y: -20, r: 20, w: 40, h: 40, inside: true, lines: ['x'], ids: ['c1'] };
    const under = { ...s, name: 'y', x: -60, inside: false, w: 80, h: 79 };
    for (const tilt of [{}, DEFAULT_TILT, { yaw: 20, pitch: -15 }])
      for (const view of [NO_VIEW_T, { zoom: 2, pan: { x: 40, y: -10 } }]) {
        const hit = (px, py) => {
          const [u, v] = projectTilt(px, py, tilt, 3 * ri * view.zoom);
          return hitTest(scene, u + view.pan.x, v + view.pan.y, ri, [s, under], tilt, view)?.word;
        };
        expect(hit(s.x + 5, s.y + 5)).toBe(s);
        expect(hit(s.x + 0.9 * s.r, s.y + 0.9 * s.r)).toBeUndefined(); // inside the box, outside the sphere
        expect(hit(under.x + 30, under.y + under.r + 15)).toBe(under); // its name under it
      }
  });

  /** The points of every stroked path with its colour and alpha. */
  const strokes5 = (ctx) => {
    let style = '';
    let width = 0;
    let pts = [];
    let moves = 0;
    const out = [];
    for (const c of ctx.calls) {
      if (c[0] === '=strokeStyle') style = c[1];
      if (c[0] === '=lineWidth') width = c[1];
      if (c[0] === 'beginPath') [pts, moves] = [[], 0];
      if (c[0] === 'moveTo') moves++;
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
      if (c[0] === 'quadraticCurveTo') pts.push(c.slice(3));
      // US-0427: a sphere's batched net, rays and edge (many moveTo in one path) are not bolt strokes
      if (c[0] === 'stroke' && moves <= 1) out.push({ style, width, alpha: Number(/,([\d.]+)\)$/.exec(style)?.[1]), pts });
    }
    return out;
  };
  // A bolt's whole path: its root is stroked in a few wider paths, then the body as one path from where the root ends,
  // so walk back from the body's first point through the root's paths to the bolt's start.
  const whole = (sts, body) => {
    const pts = [...body.pts];
    for (let k = 0; k < sts.length; k++) {
      // US-0428: the root is a few paths (ROOT_STEPS), each ending where the next begins
      const seg = sts.find((st) => st.pts.length >= 2 && st.pts.at(-1)[0] === pts[0][0] && st.pts.at(-1)[1] === pts[0][1]);
      if (!seg) break;
      pts.unshift(...seg.pts.slice(0, -1));
    }
    return pts;
  };
  const still = { draw() {}, flash() {} };

  // US-0426 FR2 glow pass (step 27c): a tendril leaves from the rim of its own agent's sphere, which sits in the centre cluster.
  // The person: "it should glow extra after being hit by lightning".
  // The person: "the file name font should also follow the zoom when we go below 100%, so should the sphere border".
  // US-9903 AC4: ... but never under 10 px, and the border never under 1 px.
  it('shrinks the file names with the zoom below 100% down to 10 px, holds the sphere rims at 1 px, and keeps both as they are above it (FR2.2, US-9903)', () => {
    const scene = buildScene(SNAP, { name });
    const at = (zoom) => {
      const ctx = stubCtx();
      const placed = drawFrame(ctx, scene, still, geo5, theme5, NOW, { motion: false, view: { zoom, pan: { x: 0, y: 0 } } });
      const fonts = ctx.calls.filter((c) => c[0] === '=font' && /^[\d.]+px /.test(c[1])).map((c) => parseFloat(c[1]));
      let rim = 0;
      ctx.calls.forEach((c, i) => {
        const prev = ctx.calls[i - 1];
        const s = placed[0];
        if (c[0] === 'arc' && c[6] === true && prev?.[0] === 'arc' && Math.abs(prev[3] - s.r) < 1e-6 && Math.hypot(c[1] - s.x, c[2] - s.y) < 1e-6)
          rim = Math.max(rim, prev[3] - c[3]);
      });
      return { label: Math.max(...fonts), rim };
    };
    const [lowest, near, one, big] = [at(0.75), at(0.9), at(1), at(1.5)];
    expect(near.label).toBeCloseTo(one.label * 0.9, 5);
    expect(lowest.label).toBe(10);
    expect(big.label).toBe(one.label);
    expect(one.rim).toBeCloseTo(1, 5);
    expect(lowest.rim).toBeCloseTo(1, 5);
    expect(at(1.2).rim).toBeCloseTo(one.rim, 5); // above 125% the rim thickens again (see the next test)
  });

  // The person: "the ring dot should also be smaller when we go below 100%" (and its afterglow with it).
  it('shrinks a ring dot and its afterglow with the zoom below 100%, and keeps them as they are above it (FR7.1, glow pass)', () => {
    const f = { path: 'a.js', kind: 'write', angle: 0, lastAt: 0 };
    const sizes = (zoom, now) => {
      const ctx = stubCtx();
      drawMarks(ctx, [f], now, { ...geo5, zoom }, theme5);
      const arcs = ctx.calls.filter((c) => c[0] === 'arc' && c[6] !== true).map((c) => c[3]);
      return { dot: arcs.at(-1), halo: Math.max(0, ...ctx.calls.filter((c) => c[0] === 'createRadialGradient').map((c) => c[6])) };
    };
    const still = CHARGE_MS + STRIKE_MS / 2; // in flight: just the dot
    expect(sizes(0.5, still).dot).toBeCloseTo(sizes(1, still).dot / 2, 5);
    expect(sizes(1.5, still).dot).toBeCloseTo(sizes(1, still).dot, 5);
    const lit = CHARGE_MS + STRIKE_MS + 50; // landed: the afterglow
    expect(sizes(0.5, lit).halo).toBeCloseTo(sizes(1, lit).halo / 2, 5);
    expect(sizes(1.5, lit).halo).toBeCloseTo(sizes(1, lit).halo, 5);
  });

  // Bug from the person: "the ring dots start to glow BEFORE the lightning hits them". The dot keeps the bolt's own clock.
  it('flares a dot only when its bolt lands, timed from the frame that first showed the strike, not the raw touch (FR3.3, glow pass)', () => {
    const touch = NOW - 2000;
    const shown = touch + 500; // the snapshot reached the view half a second late
    const file = { path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] };
    const agents = [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }];
    const scene = buildScene({ agents, files: [file], touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: touch }] }, { name });
    const empty = buildScene({ agents, files: [], touches: [] }, { name });
    const ctx = stubCtx();
    drawFrame(ctx, empty, still, geo5, theme5, shown - 16, { motion: true }); // the canvas was open before the touch
    drawFrame(ctx, scene, still, geo5, theme5, shown, { motion: true }); // its strike starts here
    const f = scene.files[0];
    const mr = (geo5.ri + geo5.ro) / 2;
    const [mx, my] = [Math.cos(f.angle) * mr, Math.sin(f.angle) * mr];
    const corona = (now) => {
      ctx.calls.length = 0;
      drawFrame(ctx, scene, still, geo5, theme5, now, { motion: true });
      return ctx.calls.some((c) => c[0] === 'arc' && c[6] === true && Math.hypot(c[1] - mx, c[2] - my) < 1e-6);
    };
    const landing = shown + CHARGE_MS + STRIKE_MS;
    expect(corona(shown + 300)).toBe(false); // the strike has started, not landed
    expect(corona(touch + CHARGE_MS + STRIKE_MS + 50)).toBe(false); // the raw touch's landing: still in flight
    expect(corona(landing + 50)).toBe(true); // it has landed
    // isSettled keeps the same clock: the afterglow outlives the raw touch's timing
    expect(isSettled(scene, null, touch + 4000 + HIT_LINGER_MS + 100, { motion: true })).toBe(false);
  });

  it('keeps the view running while a struck dot’s energy lingers, then settles (FR5.2, glow pass)', () => {
    const touch = NOW - 1000;
    const calm = {
      agents: [{ id: 'a1', label: 'main', active: false, count: 1 }],
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: touch }]
    };
    const scene = buildScene(calm, { name });
    expect(isSettled(scene, null, touch + 4000 + HIT_LINGER_MS / 2)).toBe(false); // the bolt is gone, the energy is not
    expect(isSettled(scene, null, touch + 4000 + HIT_LINGER_MS + 10)).toBe(true);
  });

  it('makes a file’s dot flare when the strike lands and keep glowing HIT_LINGER_MS after the bolt fades (FR3.3, glow pass)', () => {
    const f = { path: 'a.js', kind: 'write', angle: 0, lastAt: 0 };
    const glow = (now) => {
      const ctx = stubCtx();
      drawMarks(ctx, [f], now, geo5, theme5);
      const blur = Math.max(...ctx.calls.filter((c) => c[0] === '=shadowBlur').map((c) => c[1]));
      const halo = Math.max(0, ...ctx.calls.filter((c) => c[0] === 'createRadialGradient').map((c) => c[6]));
      return { blur, halo };
    };
    const before = glow(CHARGE_MS + STRIKE_MS / 2); // the strike is still on its way
    const hit = glow(CHARGE_MS + STRIKE_MS + 50); // it has just landed
    const lingering = glow(4000 + 300); // the bolt has faded (WORD_LIFE 4 s), the energy stays a while ("a lasting energy effect")
    const later = glow(4000 + HIT_LINGER_MS + 50);
    expect(before.halo).toBe(0);
    expect(hit.halo).toBeGreaterThan(0);
    expect(hit.blur).toBeGreaterThan(before.blur);
    expect(lingering.halo).toBeGreaterThan(0);
    expect(lingering.halo).toBeLessThan(hit.halo);
    expect(later.halo).toBe(0);
    expect(HIT_LINGER_MS).toBeGreaterThanOrEqual(1000);
  });

  // The person: "a bit of build up effect on the sphere" the moment before it shoots.
  // The person: "the lightning should be thicker when we are over 125% zoom and try to follow the zoom".
  it('thickens the bolts and the sphere rims with the zoom above 125%, and keeps them as they are from 100% to 125% (FR3, glow pass)', () => {
    const scene = buildScene(SNAP, { name });
    const at = (zoom) => {
      const ctx = stubCtx();
      const placed = drawFrame(ctx, scene, still, geo5, theme5, NOW - 500, { motion: false, view: { zoom, pan: { x: 0, y: 0 } } });
      const core = Math.min(
        ...strokes5(ctx)
          .filter((s) => s.pts.length >= 30)
          .map((s) => s.width)
      );
      let rim = 0;
      ctx.calls.forEach((c, i) => {
        const prev = ctx.calls[i - 1];
        const s = placed[0];
        if (c[0] === 'arc' && c[6] === true && prev?.[0] === 'arc' && Math.abs(prev[3] - s.r) < 1e-6 && Math.hypot(c[1] - s.x, c[2] - s.y) < 1e-6)
          rim = Math.max(rim, prev[3] - c[3]);
      });
      return { core, rim };
    };
    expect(at(2.5).core).toBeCloseTo(2 * at(1.25).core, 5);
    expect(at(1.1).core).toBeCloseTo(at(1).core, 5);
    expect(at(2.5).rim).toBeCloseTo(2 * at(1.25).rim, 5);
    expect(at(1.1).rim).toBeCloseTo(at(1).rim, 5);
  });

  // The person, zoomed in: "I do not see any build up effect" and "the edge glow is too regular".
  const two = (touch) => ({
    agents: [
      { id: 'a1', label: 'main', group: 'g', active: true, count: 1 },
      { id: 'a2', label: 'helper', group: 'g', active: true, count: 1 }
    ],
    files: [
      { path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] },
      { path: 'y.js', kind: 'read', weight: 1, deleted: false, lastAt: touch, agents: ['a2'] }
    ],
    touches: [
      { agent: 'a1', path: 'x.js', kind: 'write', at: touch },
      { agent: 'a2', path: 'y.js', kind: 'read', at: touch }
    ]
  });

  it('draws the build-up over its sphere, large and bright, even for a touch first seen late (FR3, glow pass)', () => {
    const touch = NOW - 5000;
    const shown = touch + 700; // the snapshot came after the raw touch's build-up window
    const one = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }],
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: touch }]
    };
    const scene = buildScene(one, { name });
    const empty = buildScene({ agents: one.agents, files: [], touches: [] }, { name });
    const ctx = stubCtx();
    drawFrame(ctx, empty, still, geo5, theme5, shown - 16, { motion: true });
    drawFrame(ctx, scene, still, geo5, theme5, shown, { motion: true });
    ctx.calls.length = 0;
    const placed = drawFrame(ctx, scene, still, geo5, theme5, shown + CHARGE_MS * 0.6, { motion: true });
    const s = placed[0];
    const f = scene.files[0];
    const mr = (geo5.ri + geo5.ro) / 2;
    const to = [Math.cos(f.angle) * mr, Math.sin(f.angle) * mr];
    const d = Math.hypot(to[0] - s.x, to[1] - s.y);
    const p = [s.x + ((to[0] - s.x) * s.r) / d, s.y + ((to[1] - s.y) * s.r) / d];
    const spotAt = ctx.calls.findIndex(
      (c) =>
        c[0] === '=fillStyle' && typeof c[1] === 'object' && Math.hypot(c[1].circles[0] - p[0], c[1].circles[1] - p[1]) < 1e-6 && c[1].circles[5] >= 0.25 * s.r
    );
    expect(spotAt).toBeGreaterThan(-1); // large: at least a quarter of the sphere's radius
    const spot = ctx.calls[spotAt][1];
    const centre = (g) => Number(/,([\d.]+)\)$/.exec(g.stops[0][1])[1]);
    expect(centre(spot)).toBeGreaterThanOrEqual(0.5); // bright from the start ...
    // ... and brighter still towards the crescendo, the instant before the bolt leaves
    const peakCtx = stubCtx();
    drawFrame(peakCtx, empty, still, geo5, theme5, shown - 16, { motion: true });
    drawFrame(peakCtx, scene, still, geo5, theme5, shown, { motion: true });
    peakCtx.calls.length = 0;
    drawFrame(peakCtx, scene, still, geo5, theme5, shown + CHARGE_MS * 0.95, { motion: true });
    const peak = peakCtx.calls.find(
      (c) =>
        c[0] === '=fillStyle' && typeof c[1] === 'object' && Math.hypot(c[1].circles[0] - p[0], c[1].circles[1] - p[1]) < 1e-6 && c[1].circles[5] >= 0.25 * s.r
    )[1];
    expect(centre(peak)).toBeGreaterThanOrEqual(0.65);
    expect(centre(peak)).toBeGreaterThan(centre(spot));
    const nameAt = ctx.calls.findLastIndex((c) => c[0] === 'fillText' && s.lines.includes(c[1]));
    expect(spotAt).toBeGreaterThan(nameAt); // drawn after the sphere, so nothing paints over it
  });

  it('gives each sphere an irregular plasma edge in its own colour that moves, and holds still under reduced motion (FR2.3, glow pass)', () => {
    const scene = buildScene(two(NOW - 5000), { name });
    const edge = (now, motion) => {
      const warm = drawFrame(stubCtx(), scene, still, geo5, theme5, now, { motion }).map((s) => ({ ...s, alpha: 1, at: now }));
      const ctx = stubCtx();
      const placed = drawFrame(ctx, scene, still, geo5, theme5, now, { motion, prev: warm });
      const s = placed[0];
      const out = [];
      let width = 0;
      let style = '';
      for (const c of ctx.calls) {
        if (c[0] === '=lineWidth') width = c[1];
        if (c[0] === '=strokeStyle') style = c[1];
        if (c[0] === 'arc' && Math.hypot(c[1] - s.x, c[2] - s.y) < 1e-6 && Math.abs(c[3] - s.r) < 0.25 * s.r && c[5] - c[4] < 1) out.push({ width, style });
      }
      return out;
    };
    const a = edge(NOW, true);
    expect(a.length).toBeGreaterThanOrEqual(24); // laid in pieces round the circle
    const widths = a.map((e) => e.width);
    expect(Math.max(...widths)).toBeGreaterThan(2 * Math.min(...widths)); // knots and gaps, not an even ring
    expect(new Set(a.map((e) => e.style)).size).toBeGreaterThan(4); // its brightness varies too
    expect(edge(NOW + 700, true).map((e) => e.width)).not.toEqual(widths); // it moves
    expect(edge(NOW + 700, false)).toEqual(edge(NOW, false)); // reduced motion: still
  });

  it('keeps a bolt out of the other agents’ spheres, so it never reads as crossing them (FR3.1, glow pass)', () => {
    const scene = buildScene(two(NOW - 2000), { name });
    const ctx = stubCtx();
    const placed = drawFrame(ctx, scene, still, geo5, theme5, NOW, { motion: false });
    expect(placed).toHaveLength(2);
    let arcs = [];
    let clipArcs = null;
    let pts = [];
    let segs = []; // the strokes since the clip: the bolt's root segments come before its body
    let bolts = 0;
    let moves = 0;
    for (const c of ctx.calls) {
      if (c[0] === 'beginPath') {
        arcs = [];
        pts = [];
        moves = 0;
      }
      if (c[0] === 'arc') arcs.push([c[1], c[2]]);
      if (c[0] === 'clip') [clipArcs, segs] = [arcs, []];
      if (c[0] === 'restore') clipArcs = null;
      if (c[0] === 'moveTo') moves++;
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
      if (c[0] === 'stroke' && moves <= 1) segs.push({ pts });
      if (c[0] === 'stroke' && pts.length >= 30 && moves === 1) {
        bolts++;
        const [x0, y0] = whole(segs, { pts })[0];
        const own = placed.find((s) => Math.abs(Math.hypot(x0 - s.x, y0 - s.y) - s.r) < 1e-6);
        expect(own).toBeDefined(); // the bolt starts on its own sphere's rim ...
        // ... and is clipped out of the other sphere it passes (US-0428: only spheres near the bolt), never its own
        expect(clipArcs).not.toBeNull();
        for (const s of placed) expect(clipArcs.some(([x, y]) => x === s.x && y === s.y)).toBe(s !== own);
      }
    }
    expect(bolts).toBeGreaterThan(0);
  });

  it('clips a bolt only when another sphere is near it: a lone agent’s bolt is drawn with no clip (US-0428)', () => {
    const lone = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }],
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 2000, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: NOW - 2000 }]
    };
    const ctx = stubCtx();
    drawFrame(ctx, buildScene(lone, { name }), still, geo5, theme5, NOW, { motion: false });
    expect(strokes5(ctx).filter((st) => st.pts.length >= 30).length).toBeGreaterThan(0); // the bolt is drawn ...
    expect(count(ctx, 'clip')).toBe(0); // ... with no clip path for the GPU to apply to every op
    const pair = stubCtx();
    drawFrame(pair, buildScene(two(NOW - 2000), { name }), still, geo5, theme5, NOW, { motion: false });
    expect(count(pair, 'clip')).toBeGreaterThan(0); // a neighbour beside it still clips it
  });

  // The person: "when we talk about build up I mean the sphere edge".
  it('gathers the build-up on the sphere’s edge: a rim arc centred on the launch angle and crackle along the rim (FR3, glow pass)', () => {
    const touch = NOW - 3000;
    const one = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }],
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: touch }]
    };
    const scene = buildScene(one, { name });
    const ctx = stubCtx();
    const placed = drawFrame(ctx, scene, still, geo5, theme5, touch + CHARGE_MS * 0.7, { motion: true });
    const s = placed[0];
    const f = scene.files[0];
    const mr = (geo5.ri + geo5.ro) / 2;
    const launch = Math.atan2(Math.sin(f.angle) * mr - s.y, Math.cos(f.angle) * mr - s.x);
    // the rim arc: an open arc on the sphere's circle, centred on the launch angle (the last one: the build-up is drawn
    // over the sphere, whose plasma edge is laid in open arcs too)
    const rimArc = ctx.calls.findLast(
      (c) => c[0] === 'arc' && Math.hypot(c[1] - s.x, c[2] - s.y) < 1e-6 && Math.abs(c[3] - s.r) < 1e-6 && c[5] - c[4] < 2 * Math.PI - 1e-6
    );
    expect(rimArc).toBeDefined();
    expect(Math.cos((rimArc[4] + rimArc[5]) / 2 - launch)).toBeGreaterThan(0.999);
    // the crackle: every point of the build-up's polylines lies on the rim line (within a few px)
    let pts = [];
    const crackle = [];
    for (const c of ctx.calls) {
      if (c[0] === 'beginPath') pts = [];
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
      if (c[0] === 'stroke' && pts.length === 7) crackle.push(pts);
    }
    expect(crackle.length).toBe(3);
    for (const line of crackle) for (const p of line) expect(Math.abs(Math.hypot(p[0] - s.x, p[1] - s.y) - s.r)).toBeLessThanOrEqual(3);
  });

  // The person: "we really want to see an energy build up on the sphere in the proximity from where the lightning starts".
  it('grows a hot spot at the exact launch point during the build-up, pops at launch, and is gone soon after (FR3, glow pass)', () => {
    const touch = NOW - 3000;
    const one = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }],
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: touch }]
    };
    const scene = buildScene(one, { name });
    const spot = (now) => {
      const ctx = stubCtx();
      const placed = drawFrame(ctx, scene, still, geo5, theme5, now, { motion: true });
      const f = scene.files[0];
      const mr = (geo5.ri + geo5.ro) / 2;
      const to = [Math.cos(f.angle) * mr, Math.sin(f.angle) * mr];
      const s = placed[0];
      const d = Math.hypot(to[0] - s.x, to[1] - s.y);
      const p = [s.x + ((to[0] - s.x) * s.r) / d, s.y + ((to[1] - s.y) * s.r) / d]; // the rim point nearest the dot
      const at = ctx.calls.filter((c) => c[0] === 'createRadialGradient' && Math.hypot(c[1] - p[0], c[2] - p[1]) < 1e-6);
      return Math.max(0, ...at.map((c) => c[6]));
    };
    expect(spot(touch - 50)).toBe(0); // before the strike starts
    const early = spot(touch + CHARGE_MS * 0.3);
    const late = spot(touch + CHARGE_MS * 0.9);
    expect(early).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(early * 1.5); // it grows towards the launch
    expect(spot(touch + CHARGE_MS + 40)).toBeGreaterThan(0); // the pop as it launches
    expect(spot(touch + CHARGE_MS + 400)).toBe(0); // gone soon after
  });

  // The person: "the build up is better now... but the edges of the build up should glow less than the centre. and we
  // really need to tie the start of the lightning to the crescendo of the build up. the beginning of the lightning should
  // probably be a bit thicker in the beginning".
  // The person: "see if we can add another effect: the spheres can float within the centre perimeter independent of each other"
  describe('the spheres’ float (US-0426)', () => {
    const rest = (t) => [
      { name: 'main', x: 0, y: 0, r: 26, at: t },
      { name: 'helper', x: 30, y: 4, r: 24, at: t }
    ];
    const live = (t) =>
      floatSpheres(
        rest(t),
        t,
        rest(t - 16).map((s) => ({ ...s, fl: 1 })),
        true
      );
    const times = Array.from({ length: 80 }, (_, i) => NOW + i * 500);

    it('drifts each sphere on its own path, not in step, while something is going on', () => {
      const a = times.map((t) => live(t)[0]);
      const b = times.map((t) => live(t)[1]);
      expect(new Set(a.map((s) => s.x.toFixed(2))).size).toBeGreaterThan(10); // it moves
      expect(a.every((s) => s.rx === 0 && s.ry === 0)).toBe(true); // its resting place is kept
      const da = a.map((s) => s.x - s.rx);
      const db = b.map((s) => s.x - s.rx);
      expect(da.some((v, i) => Math.abs(v - db[i]) > 0.5)).toBe(true); // not in step
      for (const s of a) expect(Math.hypot(s.x - s.rx, s.y - s.ry)).toBeLessThanOrEqual(0.16 * 26 * Math.SQRT2 + 1e-6);
    });

    // The person: "do not move them too fast..."
    it('moves no more than FLOAT_SPEED (0.05) radii a second', () => {
      expect(FLOAT_SPEED).toBeLessThanOrEqual(0.05);
      for (let t = NOW; t < NOW + 60_000; t += 250) {
        const [a0, b0] = live(t);
        const [a1, b1] = live(t + 1000);
        expect(Math.hypot(a1.x - a0.x, a1.y - a0.y)).toBeLessThanOrEqual(FLOAT_SPEED * a0.r + 1e-6);
        expect(Math.hypot(b1.x - b0.x, b1.y - b0.y)).toBeLessThanOrEqual(FLOAT_SPEED * b0.r + 1e-6);
      }
    });

    it('stays inside the centre area and never overlaps another sphere by more than 70%', () => {
      for (const t of times) {
        const [a, b] = live(t);
        for (const s of [a, b]) expect(Math.hypot(s.x, s.y) + s.r).toBeLessThanOrEqual(0.7 * 170 + 1e-6);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r - 2 * 0.7 * Math.min(a.r, b.r) - 1e-6);
      }
    });

    it('eases back to rest over FLOAT_EASE_MS when all is idle, and then the view settles', () => {
      const t = NOW + 5000;
      const half = floatSpheres(
        rest(t),
        t,
        rest(t - FLOAT_EASE_MS / 2).map((s) => ({ ...s, fl: 1 })),
        false
      );
      expect(half[0].fl).toBeCloseTo(0.5);
      const done = floatSpheres(
        rest(t),
        t,
        rest(t - FLOAT_EASE_MS).map((s) => ({ ...s, fl: 1 })),
        false
      );
      for (const s of done) expect([s.fl, s.x, s.y]).toEqual([0, s.rx, s.ry]);
      const calm = { agents: new Map(), bundles: [], files: [] };
      expect(isSettled(calm, null, t, { spheres: half.map((s) => ({ ...s, alpha: 1, target: 1 })) })).toBe(false);
      expect(isSettled(calm, null, t, { spheres: done.map((s) => ({ ...s, alpha: 1, target: 1 })) })).toBe(true);
    });

    it('does not float under reduced motion', () => {
      const ctx = stubCtx();
      const placed = drawFrame(ctx, buildScene(SNAP, { name }), still, geo5, theme5, NOW, { motion: false });
      for (const s of placed) expect([s.x, s.y, s.fl]).toEqual([s.rx, s.ry, 0]);
    });
  });

  // The person: "fix this edge in the LCARS elbow. what is that?" (a black square and a bracket cut into its inner curve)
  it('clears the canvas instead of filling it and draws no bracket in the top-left corner, under the LCARS elbow (US-0426)', () => {
    const ctx = stubCtx();
    drawFrame(ctx, buildScene(SNAP, { name }), still, geo5, theme5, NOW, { motion: false });
    expect(ctx.calls.some((c) => c[0] === 'clearRect' && c[1] === 0 && c[2] === 0)).toBe(true);
    expect(ctx.calls.some((c) => c[0] === 'fillRect' && c[1] === 0 && c[2] === 0 && c[3] === geo5.w)).toBe(false); // no opaque background
    expect(ctx.calls.some((c) => c[0] === 'fillRect' && c[1] < 40 && c[2] < 40)).toBe(false); // no top-left bracket
    expect(ctx.calls.some((c) => c[0] === 'fillRect' && c[1] > geo5.w - 40 && c[2] < 40)).toBe(true); // the other corners keep theirs
  });

  describe('the build-up’s crescendo and the bolt’s root (FR3, glow pass)', () => {
    const touch = NOW - 3000;
    const one = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }],
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: touch }]
    };
    const alphaOf = (c) => Number(/,([\d.]+)\)$/.exec(c)?.[1] ?? 0);
    // one frame on a fresh canvas: its calls, the sphere and the launch point (the rim point nearest the file's dot)
    const shot = (now) => {
      const scene = buildScene(one, { name });
      const ctx = stubCtx();
      const placed = drawFrame(ctx, scene, still, geo5, theme5, now, { motion: true });
      const f = scene.files[0];
      const mr = (geo5.ri + geo5.ro) / 2;
      const to = [Math.cos(f.angle) * mr, Math.sin(f.angle) * mr];
      const s = placed[0];
      const d = Math.hypot(to[0] - s.x, to[1] - s.y);
      const p = [s.x + ((to[0] - s.x) * s.r) / d, s.y + ((to[1] - s.y) * s.r) / d];
      const launch = Math.atan2(to[1] - s.y, to[0] - s.x);
      return { ctx, s, p, launch };
    };
    // the gradients centred on the launch point, largest first
    const spots = ({ ctx, p }) =>
      ctx.calls
        .filter((c) => c[0] === '=fillStyle' && typeof c[1] === 'object' && Math.hypot(c[1].circles[0] - p[0], c[1].circles[1] - p[1]) < 1e-6)
        .map((c) => c[1])
        .sort((a, b) => b.circles[5] - a.circles[5]);

    it('glows strongest at the launch point and falls off steeply to nothing at its edge', () => {
      const [spot] = spots(shot(touch + CHARGE_MS * 0.8));
      const stops = spot.stops.map(([o, c]) => [o, alphaOf(c)]);
      for (let i = 1; i < stops.length; i++) expect(stops[i][1]).toBeLessThanOrEqual(stops[i - 1][1]); // never brighter outwards
      expect(stops.at(-1)[1]).toBe(0);
      const mid = stops.find(([o]) => o >= 0.4);
      expect(mid[1]).toBeLessThan(stops[0][1] * 0.35); // steep: well under a third of the centre by 40% out
    });

    it('lays the lit edge brightest and widest at the launch angle, tapering to its ends', () => {
      const { ctx, s, launch } = shot(touch + CHARGE_MS * 0.8);
      let style = '';
      let width = 0;
      let arc = null;
      const rim = [];
      for (const c of ctx.calls) {
        if (c[0] === '=strokeStyle') style = c[1];
        if (c[0] === '=lineWidth') width = c[1];
        if (c[0] === 'beginPath') arc = null;
        if (c[0] === 'arc' && Math.hypot(c[1] - s.x, c[2] - s.y) < 1e-6 && Math.abs(c[3] - s.r) < 1e-6) arc = c;
        if (c[0] === 'stroke' && arc && arc[5] - arc[4] < 2 * Math.PI - 1e-6)
          rim.push({ off: Math.abs(Math.cos((arc[4] + arc[5]) / 2 - launch)), width, alpha: alphaOf(style) });
      }
      const lit = rim.slice(-11); // the build-up's pieces are drawn last, over the sphere's own plasma edge
      const centre = lit.reduce((a, b) => (b.off > a.off ? b : a));
      const end = lit.reduce((a, b) => (b.off < a.off ? b : a));
      expect(centre.off).toBeGreaterThan(0.999);
      expect(centre.width).toBeGreaterThan(end.width * 2);
      expect(centre.alpha).toBeGreaterThan(end.alpha * 2);
    });

    it('fires the bolt at the build-up’s peak, in the same frame as the pop, which starts as large as the peak', () => {
      const fire = touch + CHARGE_MS;
      const r = (now) => spots(shot(now))[0]?.circles[5] ?? 0;
      // a crescendo: it swells faster in its second half than in its first
      expect(r(fire - 1) - r(touch + CHARGE_MS / 2)).toBeGreaterThan(r(touch + CHARGE_MS / 2) - r(touch + 1));
      const before = shot(fire - 1);
      expect(strokes5(before.ctx).some((st) => st.pts.length >= 2 && Math.hypot(st.pts[0][0] - before.p[0], st.pts[0][1] - before.p[1]) < 1)).toBe(false);
      const at = shot(fire);
      expect(strokes5(at.ctx).some((st) => st.pts.length >= 2 && Math.hypot(st.pts[0][0] - at.p[0], st.pts[0][1] - at.p[1]) < 1)).toBe(true); // the bolt leaves ...
      expect(r(fire)).toBeGreaterThanOrEqual(r(fire - 1) * 0.98); // ... as the pop flashes, no smaller than the peak
    });

    // Round 2, the person: "it is a bit too bright"; the screenshot showed a straight white cone ending in a round blob.
    it('thickens the bolt’s own jagged path at its root, about 2x at the edge, with no seam, no end blob and no white after the pop', () => {
      const bolt = boltPath(5, [0, 0], [200, 50]);
      // every stroke with its points, width, colour and join; a halo (round join) is the glow under a body stroke
      const paths = (ctx) => {
        const st = {};
        let pts = [];
        const out = [];
        for (const c of ctx.calls) {
          if (c[0].startsWith('=')) st[c[0].slice(1)] = c[1];
          if (c[0] === 'beginPath') pts = [];
          if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
          if (c[0] === 'stroke') out.push({ pts, width: st.lineWidth, style: st.strokeStyle, alpha: alphaOf(st.strokeStyle), halo: st.lineJoin === 'round' });
        }
        return out;
      };
      const draw = (opts) => {
        const ctx = stubCtx();
        ctx.globalAlpha = 1;
        strokeBolt(ctx, bolt, '200,100,50', { core: 0.8, width: 3, glow: 16, ...opts });
        return { ctx, sts: paths(ctx).filter((p) => !p.halo), all: paths(ctx) };
      };
      const n = bolt.core.length - 1;
      const m = Math.ceil(0.18 * n);
      const same = (p, q) => p[0] === q[0] && p[1] === q[1];
      // the strokes along the bolt's own points from point i (a fork also leaves from a core point, but off the channel)
      const from = (sts, i) => sts.filter((st) => st.pts.length >= 2 && st.pts.every((p, k) => bolt.core[i + k] && same(p, bolt.core[i + k])));
      const widest = (sts) => Math.max(0, ...sts.map((st) => st.width));
      const { ctx, sts, all } = draw({ root: 0 });
      // the root is the lightning itself: a few wider paths along the bolt's own points, each starting where the last ended
      const steps = [];
      for (let i = 0; i < m;) {
        const here = from(sts, i);
        expect(here.length).toBeGreaterThan(0);
        const j = i + here[0].pts.length - 1;
        for (const st of here) expect(st.pts).toHaveLength(j - i + 1); // the body and core layers of one step
        steps.push(widest(here));
        i = j;
      }
      expect(steps.length).toBeLessThanOrEqual(3); // US-0428: ROOT_STEPS paths, not one per segment
      expect(sts.some((st) => st.pts.length === n - m + 1 && same(st.pts[0], bolt.core[m]))).toBe(true); // no seam
      expect(steps[0]).toBeGreaterThanOrEqual((3 + 1) * 1.5); // about 2x the body at the sphere's edge (its first step's mean)
      expect(steps[0]).toBeLessThanOrEqual((3 + 1) * 2.1);
      for (let k = 1; k < steps.length; k++) expect(steps[k]).toBeLessThan(steps[k - 1]); // tapering ...
      expect(steps.at(-1)).toBeLessThanOrEqual((3 + 1) * 1.1); // ... into the plain channel
      for (let i = m + 1; i < n; i++) expect(from(sts, i)).toHaveLength(0); // past the root, one path
      // the root's glow is halo strokes along the same points, wider and fainter than the body
      const halos = all.filter((p) => p.halo && same(p.pts[0], bolt.core[0]));
      expect(halos.length).toBeGreaterThan(0);
      for (const h of halos) {
        expect(h.width).toBeGreaterThan(steps[0]);
        expect(h.alpha).toBeLessThan(Math.max(...from(sts, 0).map((st) => st.alpha)));
      }
      // no round blob along the root: no solid disc on its points, only the soft stamped glow cloud, faint
      let fill = null;
      let alpha = 1;
      const solid = [];
      const blobs = [];
      for (const c of ctx.calls) {
        if (c[0] === '=fillStyle') fill = c[1];
        if (c[0] === '=globalAlpha') alpha = c[1];
        if (c[0] === 'arc' && typeof fill === 'string' && bolt.core.slice(1, m + 1).some((p) => Math.hypot(c[1] - p[0], c[2] - p[1]) < 1e-6)) solid.push(c);
        if (c[0] === 'drawImage' && bolt.core.slice(1, m + 1).some((p) => Math.hypot(c[2] + c[4] / 2 - p[0], c[3] + c[5] / 2 - p[1]) < 1e-6)) blobs.push(alpha);
      }
      expect(solid).toHaveLength(0);
      expect(blobs.length).toBeGreaterThan(0);
      for (const a of blobs) expect(a).toBeLessThanOrEqual(0.8 * 0.28 + 1e-9); // faint: well under the channel's own core
      const rgbOf = (st) => /rgba\((\d+),(\d+),(\d+),/.exec(st.style).slice(1).map(Number);
      const whitest = (list) => Math.max(...list.map((st) => Math.min(...rgbOf(st))));
      // after the pop: a pale tint of the colour, never white, and no brighter than 0.75
      for (const st of from(sts, 0)) expect(rgbOf(st)).not.toEqual([255, 255, 255]);
      expect(Math.max(...from(sts, 0).map((st) => st.alpha))).toBeLessThanOrEqual(0.75);
      expect(whitest(from(draw({ root: 1 }).sts, 0))).toBeGreaterThan(whitest(from(sts, 0)) + 40); // nearer white at the pop
      expect(widest(from(draw({ root: 0, width: 6 }).sts, 0))).toBeGreaterThan(steps[0] * 1.5); // zoom widens it
    });

    it('never starts two strikes together: touches in one snapshot queue STRIKE_GAP_MS apart, by touch time then file', () => {
      const three = {
        agents: [
          { id: 'a1', label: 'one', group: 'g', active: true, count: 2 },
          { id: 'a2', label: 'two', group: 'g', active: true, count: 1 }
        ],
        files: ['c.js', 'a.js', 'b.js'].map((path) => ({ path, kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1', 'a2'] })),
        touches: [
          { agent: 'a1', path: 'c.js', kind: 'write', at: touch },
          { agent: 'a2', path: 'a.js', kind: 'write', at: touch },
          { agent: 'a1', path: 'b.js', kind: 'write', at: touch }
        ]
      };
      const scene = buildScene(three, { name });
      expect(scene.bundles).toHaveLength(3);
      const ctx = stubCtx();
      strikeClock(ctx, { bundles: [] }, touch - 100); // the view is already open ...
      const start = strikeClock(ctx, scene, touch + 50); // ... when the three arrive in one snapshot
      const order = [...scene.bundles].sort((x, y) => (x.key < y.key ? -1 : 1)).map(start);
      expect(order[0]).toBe(touch + 50);
      for (let i = 1; i < order.length; i++) expect(order[i] - order[i - 1]).toBeGreaterThanOrEqual(STRIKE_GAP_MS);
      expect(STRIKE_GAP_MS).toBeGreaterThan(0);
      expect(strikeClock(ctx, scene, touch + 400)(scene.bundles[0])).toBe(start(scene.bundles[0])); // stable once queued
    });

    it('keeps STRIKE_GAP_MS between strikes whose touches arrive in snapshots only 30 ms apart, and draws nothing of the queued one', () => {
      const snap = (paths) => ({
        agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: paths.length }],
        files: ['a.js', 'b.js'].map((path) => ({ path, kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] })),
        touches: paths.map((path, i) => ({ agent: 'a1', path, kind: 'write', at: touch + 30 * i }))
      });
      const first = buildScene(snap(['a.js']), { name });
      const both = buildScene(snap(['a.js', 'b.js']), { name });
      const ctx = stubCtx();
      drawFrame(ctx, buildScene(snap([]), { name }), still, geo5, theme5, touch - 16, { motion: true }); // the view is open
      drawFrame(ctx, first, still, geo5, theme5, touch + 10, { motion: true });
      drawFrame(ctx, both, still, geo5, theme5, touch + 40, { motion: true }); // the second touch, 30 ms later
      const start = strikeClock(ctx, both, touch + 50);
      const [a, b] = both.bundles.map(start).sort((x, y) => x - y);
      expect(a).toBe(touch + 10);
      expect(b - a).toBeGreaterThanOrEqual(STRIKE_GAP_MS); // never two strikes within the gap
      // while the second is queued only one build-up shows: the frame matches one drawn with the first touch alone
      const charges = (scene) => {
        const c = stubCtx();
        drawFrame(c, buildScene(snap([]), { name }), still, geo5, theme5, touch - 16, { motion: true });
        drawFrame(c, scene, still, geo5, theme5, touch + 10, { motion: true });
        if (scene === both) drawFrame(c, both, still, geo5, theme5, touch + 40, { motion: true });
        c.calls.length = 0;
        drawFrame(c, scene, still, geo5, theme5, b - 1, { motion: true });
        return c.calls.filter((x) => x[0] === 'createRadialGradient').length;
      };
      expect(charges(both)).toBe(charges(first));
    });
  });

  it('charges up on the sphere for CHARGE_MS before the bolt shoots, with no build-up under reduced motion (FR3, glow pass)', () => {
    const touch = NOW - 1000; // one touch, so no older strike is on screen
    const one = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }],
      files: [{ path: 'x.js', kind: 'write', weight: 1, deleted: false, lastAt: touch, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'x.js', kind: 'write', at: touch }]
    };
    const scene = buildScene(one, { name });
    const frame = (now, motion) => {
      const ctx = stubCtx();
      releaseSprites(); // US-0430: every frame builds its sphere gradients, so only the charge changes the sum
      drawFrame(ctx, scene, still, geo5, theme5, now, { motion });
      return ctx;
    };
    expect(CHARGE_MS).toBeGreaterThanOrEqual(400); // the person: the build-up must be unmistakable
    expect(CHARGE_MS).toBeLessThanOrEqual(600);
    const charging = frame(touch + CHARGE_MS / 2, true);
    expect(strokes5(charging).filter((s) => s.pts.length >= 30)).toHaveLength(0); // not shot yet ...
    const grow = (now) => ctx2charge(frame(now, true));
    expect(grow(touch + CHARGE_MS * 0.8)).toBeGreaterThan(grow(touch + CHARGE_MS * 0.2)); // ... the charge grows
    expect(strokes5(frame(touch + CHARGE_MS + 200, true)).filter((s) => s.pts.length >= 2).length).toBeGreaterThan(
      strokes5(frame(touch + CHARGE_MS - 1, true)).filter((s) => s.pts.length >= 2).length
    ); // then it shoots
    expect(strokes5(frame(touch + CHARGE_MS + STRIKE_MS, true)).filter((s) => s.pts.length >= 30).length).toBeGreaterThan(0); // out to the ring
    expect(strokes5(frame(touch + 10, false)).filter((s) => s.pts.length >= 30).length).toBeGreaterThan(0); // still, whole, no charge
  });
  // the sum of a frame's gradient radii: the spheres' stay the same, so it grows only with the charge bloom
  const ctx2charge = (ctx) => ctx.calls.filter((c) => c[0] === 'createRadialGradient').reduce((sum, c) => sum + c[6], 0);

  it('sends every bolt from the rim of its agent’s sphere to its file mark, never across that sphere, under tilt, zoom, pan and mid-ease (FR3.1, FR3.3)', () => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((x) => x.path === 'src/a.js');
    const display = easeLayout(easeLayout(null, new Map([[f.key, f.angle + 0.8]]), NOW - 200), sceneAngles(scene), NOW - 200);
    const now = NOW - 1000 + CHARGE_MS + STRIKE_MS + 30; // the build-up and the strike of the touch at NOW - 1000 are done; mid-ease
    for (const [tilt, view, disp] of [
      [{}, NO_VIEW_T, null],
      [DEFAULT_TILT, { zoom: 2, pan: { x: 30, y: -20 } }, null],
      [{ yaw: 20, pitch: -15 }, NO_VIEW_T, display]
    ]) {
      const ctx = stubCtx();
      const placed = drawFrame(ctx, scene, still, geo5, theme5, now, { motion: true, tilt, view, display: disp });
      const ri = geo5.ri * view.zoom;
      const mr = ((geo5.ri + geo5.ro) / 2) * view.zoom; // the person: "always aim the lightning at the dot in the ring edge"
      const angles = disp ? layoutAt(disp, now) : sceneAngles(scene);
      const ends = [...angles.values()].map((a) => projectTilt(Math.cos(a) * mr, Math.sin(a) * mr, tilt, 3 * ri));
      const bolts = strokes5(ctx).filter((s) => s.pts.length >= 30);
      expect(bolts.length).toBeGreaterThan(0);
      // each sphere as drawn on screen: its projected centre and radius
      const discs = placed.map((s) => {
        const [x, y, k] = projectTilt(s.x, s.y, tilt, 3 * ri);
        return { x, y, r: s.r * k };
      });
      for (const body of bolts) {
        const b = { pts: whole(strokes5(ctx), body) };
        const [x0, y0] = b.pts[0];
        const own = discs.find((d) => Math.abs(Math.hypot(x0 - d.x, y0 - d.y) - d.r) < 1e-6); // starts on a sphere's rim ...
        expect(own).toBeDefined();
        for (const p of b.pts) expect(Math.hypot(p[0] - own.x, p[1] - own.y)).toBeGreaterThanOrEqual(own.r - 1e-6); // ... never across it
        const end = b.pts.at(-1);
        const near = (e) => Math.hypot(e[0] - end[0], e[1] - end[1]);
        expect(ends.some((e) => near(e) < 1e-6)).toBe(true);
        // the start is the rim point closest to the end: the shortest way out
        expect(Math.hypot(end[0] - x0, end[1] - y0)).toBeCloseTo(Math.hypot(end[0] - own.x, end[1] - own.y) - own.r, 6);
      }
    }
  });

  it('colours each bolt by its kind, keeps the cap and alpha, fades it out with its touch, and keeps activity with no file softer (FR3.2, FR3.4, FR3.5)', () => {
    const kinds = lcarsTheme((k) => ({ '--steel-text': '#0000ff', '--amber': '#00ff00', '--coral': '#ff0000' })[k] ?? '#808080');
    const scene = buildScene(SNAP, { name });
    const ctx = stubCtx();
    drawFrame(ctx, scene, still, geo5, kinds, NOW, { motion: false });
    const styles = strokes5(ctx).map((s) => s.style);
    for (const rgb of ['0,0,255', '0,255,0', '255,0,0']) expect(styles.some((s) => s.startsWith(`rgba(${rgb},`))).toBe(true); // read, write, delete
    expect(Math.max(...strokes5(ctx).map((s) => s.alpha))).toBeLessThanOrEqual(0.8);
    const late = stubCtx();
    drawFrame(late, scene, still, geo5, kinds, NOW + 4000, { motion: true });
    expect(strokes5(late)).toHaveLength(0);
    const many = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 20 }],
      files: Array.from({ length: 20 }, (_, i) => ({ path: `f${i}.js`, kind: 'write', weight: 1, deleted: false, lastAt: NOW - 100, agents: ['a1'] })),
      touches: Array.from({ length: 20 }, (_, i) => ({ agent: 'a1', path: `f${i}.js`, kind: 'write', at: NOW - 100 - i }))
    };
    const crowd = stubCtx();
    drawFrame(crowd, buildScene(many, { name }), still, geo5, kinds, NOW, { motion: false });
    const long = strokes5(crowd).filter((s) => s.pts.length >= 30);
    expect(long).toHaveLength(4 * FLASH_CAP); // US-0428: per bolt two halo strokes, the body and the core ...
    expect(new Set(long.map((s) => String(s.pts.at(-1)))).size).toBe(FLASH_CAP); // ... and at most FLASH_CAP bolts
    expect(flashAlpha({ at: 0, soft: true }, 0).core).toBeLessThan(flashAlpha({ at: 0 }, 0).core);
    expect(boltStyle('token').alpha).toBeLessThan(boltStyle('write').alpha);
  });

  const quiet = { agents: [{ id: 'a1', label: 'main', active: false, count: 0 }], files: SNAP.files, touches: SNAP.touches };

  it('is settled only when no ease, fade, pulse, flash or recent bolt is live (FR5.2)', () => {
    const scene = buildScene(quiet, { name });
    const display = easeLayout(null, sceneAngles(scene), NOW);
    const later = NOW + 10_000;
    expect(isSettled(scene, display, later)).toBe(true);
    expect(isSettled(scene, display, NOW - 500)).toBe(false); // a bolt from the touch at NOW - 1000
    const moving = easeLayout(display, new Map([...sceneAngles(scene)].map(([k, a]) => [k, a + 1])), later);
    expect(isSettled(scene, moving, later + 100)).toBe(false);
    expect(isSettled(scene, moving, later + LAYOUT_EASE_MS)).toBe(true);
    expect(isSettled(scene, display, later, { fade: { ring: still, t0: later - 100 } })).toBe(false);
    expect(isSettled(scene, display, later, { spheres: [{ name: 'main', alpha: 0.4, target: 1 }] })).toBe(false);
    const busy = buildScene({ ...quiet, agents: [{ ...quiet.agents[0], active: true }] }, { name });
    expect(isSettled(busy, display, later)).toBe(false); // an active agent's rim pulses
    expect(isSettled(busy, display, later, { motion: false })).toBe(true);
    const soft = buildScene({ ...quiet, files: [], touches: [{ agent: 'a1', path: 'x.js', kind: 'read', at: later - 200 }] }, { name });
    expect(isSettled(soft, null, later)).toBe(false); // a soft flash
  });

  it('draws the same picture at any time once settled: no sweep and no turning tick (FR1.4)', () => {
    const scene = buildScene({ ...quiet, files: [], touches: [] }, { name });
    const frame = (now) => {
      const ctx = stubCtx();
      drawFrame(ctx, scene, still, geo5, theme5, now, { motion: true });
      return JSON.stringify(ctx.calls);
    };
    expect(frame(NOW)).toBe(frame(NOW + 1234));
  });
});

// US-0426 glow pass (2026-12-05): plasma spheres clustered at the centre, glowing tendrils that grow outwards.
describe('Astrometrics glow pass (US-0426)', () => {
  const geo = fitRing(800, 600);
  const PAL = {
    '--amber': '#ff9e40',
    '--steel-light': '#a9d6f2',
    '--coral-soft': '#f2a389',
    '--go': '#6fd08c',
    '--steel-text': '#7cc0ea',
    '--slate-5': '#9aa2bb'
  };
  const theme = lcarsTheme((k) => PAL[k] ?? '#808080');
  const still = { draw() {}, flash() {} };
  const MAIN = { id: 'main:s1', label: null, name: null, harness: 'claude', active: true, count: 1 };
  const sub = (id, nm) => ({ id: `agent:s1:${id}`, label: nm, name: `${nm} · ${id}`, harness: 'claude', active: true, count: 1 });
  const nm = (a) => a.name ?? a.label ?? 'Main agent';
  const warm = (snap, now = NOW) => {
    const scene = buildScene(snap, { name: nm });
    const first = drawFrame(stubCtx(), scene, still, geo, theme, now, { motion: true });
    const prev = first.map((s) => ({ ...s, alpha: 1, at: now }));
    const ctx = stubCtx();
    releaseSprites(); // US-0430: the measured frame builds its gradients, not the cache
    return { ctx, scene, prev, placed: drawFrame(ctx, scene, still, geo, theme, now, { motion: true, prev }) };
  };
  const snapOf = (agents, touches = [], files = []) => ({ agents, files, touches });

  it('puts one agent alone on the centre, even where it stood before (FR2, step 27c)', () => {
    const { placed } = warm(snapOf([MAIN]));
    expect(placed).toHaveLength(1);
    expect([placed[0].x, placed[0].y]).toEqual([0, 0]);
    const moved = drawFrame(stubCtx(), buildScene(snapOf([MAIN]), { name: nm }), still, geo, theme, NOW, {
      motion: true,
      prev: [{ ...placed[0], x: 40, y: 10, alpha: 1, at: NOW }]
    });
    expect([moved[0].x, moved[0].y]).toEqual([0, 0]);
  });

  it('clusters several agents round the main one, overlapping at most 70%, inside the inner ring, the main one drawn on top (FR2, step 27c)', () => {
    const { ctx, placed } = warm(snapOf([sub('x1', 'Explore'), MAIN, sub('y2', 'developer')]));
    expect(placed).toHaveLength(3);
    const main = placed.find((s) => s.main);
    expect([main.x, main.y]).toEqual([0, 0]);
    for (const [i, a] of placed.entries()) {
      expect(Math.hypot(a.x, a.y) + a.r).toBeLessThanOrEqual(geo.ri);
      for (const b of placed.slice(i + 1)) expect(a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(0.7 * 2 * Math.min(a.r, b.r) + 1e-9);
    }
    const others = placed.filter((s) => !s.main);
    expect(others.every((s) => Math.hypot(s.x, s.y) < s.r + main.r)).toBe(true); // touching the main one: a cluster
    const texts = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
    expect(main.lines.join('').endsWith(texts.at(-1))).toBe(true); // the main sphere's name (glyph by glyph) is written last: on top
  });

  it('gives the main agent its harness colour and each other agent its own palette colour by a stable slot (FR2, step 27c)', () => {
    const scene = buildScene(snapOf([MAIN, sub('x1', 'Explore'), sub('y2', 'developer')]), { name: nm });
    const first = cloudSpheres(scene, NOW, [], false);
    const slots = Object.fromEntries(first.map((s) => [s.name, s.slot]));
    expect(slots['Main agent']).toBeUndefined();
    expect(new Set([slots['Explore · x1'], slots['developer · y2']]).size).toBe(2);
    // Explore leaves; developer keeps its slot, and a newcomer takes the free one
    const later = buildScene(snapOf([MAIN, sub('y2', 'developer'), sub('z3', 'reviewer')]), { name: nm });
    const next = cloudSpheres(later, NOW, first, false);
    expect(next.find((s) => s.name === 'developer · y2').slot).toBe(slots['developer · y2']);
    expect(next.find((s) => s.name === 'reviewer · z3').slot).toBe(slots['Explore · x1']);
    const { ctx } = warm(snapOf([MAIN, sub('x1', 'Explore'), sub('y2', 'developer')]));
    const f = ctx.calls.filter((c) => c[0] === '=fillStyle' && typeof c[1] === 'string').map((c) => c[1]);
    expect(f.some((c) => c.startsWith('rgba(154,162,187,'))).toBe(true); // claude: the main agent
    // slots 0 and 1: amber and coral-soft (the scope's steel ink would blur a check over the whole palette)
    for (const rgb of ['255,158,64', '242,163,137']) expect(f.some((c) => c.startsWith(`rgba(${rgb},`))).toBe(true);
    expect(f.some((c) => c.startsWith('rgba(111,208,140,'))).toBe(false); // slot 2 (green) is free
  });

  it('draws the spheres additively, so overlapping colours blend (FR2, step 27c)', () => {
    const { ctx } = warm(snapOf([MAIN, sub('x1', 'Explore')]));
    const state = {};
    const sphereFills = [];
    for (const c of ctx.calls) {
      if (c[0].startsWith('=')) state[c[0].slice(1)] = c[1];
      if (c[0] === 'fill' && String(state.fillStyle).startsWith('rgba(154,162,187,')) sphereFills.push(state.globalCompositeOperation);
    }
    expect(sphereFills.length).toBeGreaterThan(0);
    expect(sphereFills.every((g) => g === 'lighter')).toBe(true);
    expect(ctx.calls.filter((c) => c[0] === '=globalCompositeOperation').at(-1)[1]).toBe('source-over');
  });

  // The person's sphere picture replaces the white-hot core: the centre stays dark enough for the name; the rim is bright.
  it('gives each sphere a plasma look: a faint core that keeps the name readable and faint network lines inside it (FR2, step 27c)', () => {
    const { ctx, placed } = warm(snapOf([MAIN]));
    const s = placed[0];
    const grads = ctx.calls.filter((c) => c[0] === 'createRadialGradient');
    expect(grads.some((g) => g[3] === 0 || g[1] === s.x)).toBe(true);
    const gradients = ctx.calls.filter((c) => c[0] === '=fillStyle' && typeof c[1] === 'object').map((c) => c[1]);
    const core = gradients.find((g) => g.circles[5] < s.r); // a gradient that ends inside the sphere: its core
    expect(core).toBeDefined();
    expect(Number(/,([\d.]+)\)$/.exec(core.stops[0][1])[1])).toBeLessThan(0.3); // faint, so the name reads
    // the network: short two-point segments (US-0427: batched, several to a path), faint, all inside the sphere
    let segs = [];
    let style = '';
    const net = [];
    for (const c of ctx.calls) {
      if (c[0] === '=strokeStyle') style = c[1];
      if (c[0] === 'beginPath') segs = [];
      if (c[0] === 'moveTo') segs.push([c.slice(1)]);
      if (c[0] === 'lineTo' && segs.length) segs.at(-1).push(c.slice(1));
      if (c[0] === 'stroke') for (const pts of segs) if (pts.length === 2) net.push({ pts, alpha: Number(/,([\d.]+)\)$/.exec(style)?.[1]) });
    }
    const inner = net.filter((l) => Math.hypot(l.pts[0][0] - s.x, l.pts[0][1] - s.y) < s.r * 0.99); // the rays start on the rim
    expect(inner.length).toBeGreaterThanOrEqual(4);
    for (const l of inner) {
      expect(l.alpha).toBeLessThan(0.5);
      for (const p of l.pts) expect(Math.hypot(p[0] - s.x, p[1] - s.y)).toBeLessThanOrEqual(s.r);
    }
  });
});

// US-0427: names on the spheres, counter-moving networks and a faster instrument.
describe('Astrometrics sixth pass (US-0427)', () => {
  const geo6 = fitRing(800, 600);
  const theme6 = lcarsTheme(() => '#808080');
  const still6 = { draw() {}, flash() {} };
  const nm6 = (a) => a.name ?? a.label ?? 'Main agent';
  const one = { agents: [{ id: 'main:s1', label: null, name: 'Main agent', harness: 'claude', active: true, count: 1 }], files: [], touches: [] };
  /** One active sphere, warmed to full alpha, drawn flat with motion on. */
  const oneFrame = (now = NOW) => {
    const scene = buildScene(one, { name: nm6 });
    const first = drawFrame(stubCtx(), scene, still6, geo6, theme6, now, { motion: true });
    const ctx = stubCtx();
    releaseSprites(); // US-0430: the measured frame builds its gradients, not the cache
    const placed = drawFrame(ctx, scene, still6, geo6, theme6, now, { motion: true, prev: first.map((s) => ({ ...s, alpha: 1, at: now })) });
    return { ctx, s: placed[0] };
  };

  /** 200 sessions with a long touch history over many files: the frame's work must not grow with it. */
  const big = (() => {
    const agents = Array.from({ length: 200 }, (_, i) => ({ id: `main:s${i}`, label: `agent ${i}`, harness: 'claude', active: i < 3, count: 100 }));
    const files = [];
    const touches = [];
    for (let i = 0; i < 300; i++) files.push({ path: `src/d${i % 9}/f${i}.js`, kind: 'read', weight: 1, deleted: false, lastAt: NOW - 2 * MIN, agents: [] });
    for (let i = 0; i < 20000; i++)
      touches.push({ agent: `main:s${i % 200}`, path: `src/d${i % 9}/f${i % 300}.js`, kind: ['read', 'write'][i % 2], at: NOW - 14 * MIN + i * 36 });
    // two fresh touches, so bolts are live
    touches.push({ agent: 'main:s0', path: 'src/d0/f0.js', kind: 'write', at: NOW - 500 });
    touches.push({ agent: 'main:s1', path: 'src/d1/f1.js', kind: 'read', at: NOW - 300 });
    return { agents, files, touches };
  })();

  describe('speed (FR3.2, FR3.3, FR3.5, FR3.6)', () => {
    it('builds the per-file latest strike and the per-(agent, file) latest touch once per scene (FR3.2)', () => {
      const scene = buildScene(big, { name: nm6 });
      for (const f of scene.files.slice(0, 20)) {
        const own = scene.bundles.filter((b) => b.key === f.key);
        const latest = own.reduce((a, b) => (a && a.at >= b.at ? a : b), null);
        expect(scene.lastByFile.get(f.key)).toBe(latest);
        expect(fileStrike(scene, f, (t) => t.at + 7)).toBe(latest ? latest.at + 7 : f.lastAt);
      }
      const b = scene.bundles.at(-1);
      expect(scene.lastByLink.get(`${b.word}:${b.key}`)).toBe(b);
      expect(fileStrike(scene, { key: 'nowhere', lastAt: 5 }, (t) => t.at)).toBe(5);
    });

    it('keeps strikeClock answers the same: a new touch strikes from its first frame, queued STRIKE_GAP_MS apart (FR3.2)', () => {
      const scene = buildScene(big, { name: nm6 });
      const ctx = stubCtx();
      const start = strikeClock(ctx, scene, NOW);
      const fresh = scene.bundles.filter((x) => NOW - x.at < 4000);
      expect(fresh.length).toBeGreaterThan(0);
      for (const x of fresh) expect(start(x)).toBeGreaterThanOrEqual(x.at);
      const old = scene.bundles[0];
      expect(start(old)).toBe(old.at);
    });

    it('computes busy and the live links once a frame, and never walks the whole touch history (FR3.2)', () => {
      const scene = buildScene(big, { name: nm6 });
      drawFrame(stubCtx(), scene, still6, geo6, theme6, NOW, { motion: true }); // the strike clock's first frame
      let links = 0;
      const values = scene.lastByLink.values.bind(scene.lastByLink);
      scene.lastByLink.values = () => (links++, values());
      let reads = 0;
      const raw = scene.bundles;
      scene.bundles = new Proxy(raw, { get: (t, k) => (typeof k === 'string' && /^\d+$/.test(k) && reads++, t[k]) });
      const ctx = stubCtx();
      const placed = drawFrame(ctx, scene, still6, geo6, theme6, NOW + 40, { motion: true });
      isSettled(scene, null, NOW + 40, { spheres: placed, motion: true });
      expect(links).toBe(1);
      expect(reads).toBeLessThan(500); // 20,000 touches, a frame reads only the last minute's
    });

    it('measures a sphere’s name once while its name and radius stay the same (FR3.5)', () => {
      let n = 0;
      const m = (s) => (n++, String(s).length * 5);
      const a = fitSphere({ name: 'Explore · c0de', r: 26 }, m);
      const used = n;
      expect(used).toBeGreaterThan(0);
      expect(fitSphere({ name: 'Explore · c0de', r: 26, x: 4 }, m)).toMatchObject({ lines: a.lines, fs: a.fs, x: 4 });
      expect(n).toBe(used);
      fitSphere({ name: 'Explore · c0de', r: 20 }, m);
      expect(n).toBeGreaterThan(used);
      const again = n;
      fitSphere({ name: 'Explore · beef', r: 20 }, m);
      expect(n).toBeGreaterThan(again);
    });

    it('strokes an active sphere’s net, rays and edge as a few batched paths, with no body blur (FR3.3)', () => {
      const { ctx, s } = oneFrame();
      expect(count(ctx, 'stroke')).toBeLessThanOrEqual(16);
      // the sphere's body: from its halo gradient to the name's own soft glow (its last shadowColor before the text)
      const firstText = ctx.calls.findIndex((c) => c[0] === 'fillText');
      const halo = ctx.calls.findIndex((c) => c[0] === 'createRadialGradient' && Math.abs(c[6] - 2.4 * s.r) < 1);
      const textGlow = ctx.calls.slice(0, firstText).findLastIndex((c) => c[0] === '=shadowColor');
      expect(halo).toBeGreaterThan(-1);
      expect(textGlow).toBeGreaterThan(halo);
      const blurs = ctx.calls.slice(halo, textGlow).filter((c) => c[0] === '=shadowBlur');
      expect(blurs.every((c) => c[1] === 0)).toBe(true);
    });

    it('keeps the sphere’s halo, fresnel edge and rim as approved in US-0426 (FR3.3)', () => {
      const { ctx, s } = oneFrame();
      const grads = ctx.calls.filter((c) => c[0] === 'createRadialGradient');
      // US-0430 FR1.2: a cached gradient's radius is the sphere's to half a pixel
      expect(grads.some((g) => Math.abs(g[6] - s.r * 2.4) <= 0.6)).toBe(true); // the halo
      expect(grads.some((g) => Math.abs(g[3] - s.r * 0.55) <= 0.14 && Math.abs(g[6] - s.r) <= 0.25)).toBe(true); // the fresnel edge
      expect(ctx.calls.some((c) => c[0] === 'arc' && c[6] === true && Math.abs(c[3] - s.r * (1 - 0.8 / s.r)) < 1)).toBe(true); // the rim band
    });

    const ringStub = () => {
      const r = { n: 0, draw: () => r.n++, flash() {} };
      return r;
    };
    const tiltedFrame = (ring, tilt, zoom = 1, geo = geo6) =>
      drawFrame(stubCtx(), buildScene(one, { name: nm6 }), ring, geo, theme6, NOW, { motion: true, tilt, view: { zoom, pan: { x: 0, y: 0 } } });

    it('builds a tilted, still ring’s projection once and reuses it on the next frame (FR3.6)', () => {
      const ring = ringStub();
      tiltedFrame(ring, DEFAULT_TILT);
      expect(ring.n).toBeGreaterThan(0);
      const built = ring.n;
      const ctx = stubCtx();
      drawFrame(ctx, buildScene(one, { name: nm6 }), ring, geo6, theme6, NOW + 40, { motion: true, tilt: DEFAULT_TILT });
      expect(ring.n).toBe(built);
      expect(count(ctx, 'drawImage')).toBe(1);
    });

    it('builds the cached ring at the canvas’s device pixels, so it stays sharp on retina (FR3.6)', () => {
      const ring = ringStub();
      const draw = (scale) => {
        const ctx = stubCtx();
        ctx.getTransform = () => ({ a: scale, b: 0, c: 0, d: scale, e: 0, f: 0 });
        drawFrame(ctx, buildScene(one, { name: nm6 }), ring, geo6, theme6, NOW, { motion: false, tilt: { yaw: 20, pitch: -10 } });
        const [, img, ...rest] = ringStamps(ctx)[0];
        return [img.width, ...rest]; // read now: US-0428 frees the old picture (width 0) when the next one replaces it
      };
      const [px1, , , w1] = draw(1);
      const [px2, x2, , w2, h2] = draw(2);
      expect(px2).toBe(2 * px1); // twice the pixels
      expect([w2, h2]).toEqual([w1, w1]); // drawn at the same size in CSS pixels
      expect(x2).toBe(-w2 / 2);
    });

    it('rebuilds the ring’s projection on a new tilt, zoom, size or texture (FR3.6)', () => {
      const ring = ringStub();
      tiltedFrame(ring, DEFAULT_TILT);
      let n = ring.n;
      tiltedFrame(ring, { yaw: 3, pitch: 15 });
      expect(ring.n).toBeGreaterThan(n);
      n = ring.n;
      tiltedFrame(ring, { yaw: 3, pitch: 15 }, 1.5);
      expect(ring.n).toBeGreaterThan(n);
      n = ring.n;
      tiltedFrame(ring, { yaw: 3, pitch: 15 }, 1.5, fitRing(1000, 800)); // a larger ring (900 x 600 keeps its radii)
      expect(ring.n).toBeGreaterThan(n);
      const other = ringStub();
      tiltedFrame(other, { yaw: 3, pitch: 15 }, 1.5, fitRing(1000, 800));
      expect(other.n).toBeGreaterThan(0);
    });
  });

  describe('names on the sphere (FR1.1–FR1.4)', () => {
    // The person: "why can't we attach the text to the sphere's surface?": the glyphs lie on the sphere, turned with the
    // network's rotation from the ring facing the camera, so text, net and ring move as one.
    const s1 = { cx: 30, cy: -20, r: 40, z: 1, lines: ['Main agent'] };
    const m6 = (ch) => String(ch).length * 6;
    const FACING = { yaw: 0, pitch: 0 };
    const glyphs = (tilt, s = s1) => sphereLabel(s, tilt, m6).glyphs;
    const width = (m) => Math.hypot(m[0], m[1]); // a glyph's width on screen per unit of its own
    const angle = (m) => Math.atan2(m[1], m[0]); // its baseline's direction
    const det = (m) => m[0] * m[3] - m[1] * m[2];
    const middle = (gs) => [(gs[0].m[4] + gs.at(-1).m[4]) / 2, (gs[0].m[5] + gs.at(-1).m[5]) / 2];

    it('lays the name across the front, centred and level, when the ring faces the camera (FR1.1)', () => {
      const gs = glyphs(FACING);
      expect(gs.map((g) => g.ch).join('')).toBe('Main agent');
      for (const { m, alpha } of gs) {
        expect(m[5]).toBeCloseTo(s1.cy, 9); // on the equator: one level baseline through the centre
        expect(m[1]).toBeCloseTo(0, 9);
        expect(alpha).toBe(1);
      }
      // centred: the first glyph's left edge and the last glyph's right edge sit at the same distance from the centre
      const last = gs.at(-1).m;
      expect(s1.cx - gs[0].m[4]).toBeCloseTo(last[4] + last[0] * 6 * 0.8 - s1.cx, 0); // to the curve's rounding at the last glyph
      expect(width(gs[0].m)).toBeLessThan(width(gs[4].m)); // a gentle natural curve: the ends turn away a little
    });

    it('moves the name with the sphere’s turn, as the ring tilts: its front turns toward the ring’s far side (FR1.1)', () => {
      const [x0, y0] = middle(glyphs(FACING));
      const [xr] = middle(glyphs({ yaw: -25, pitch: 0 }));
      expect(xr).toBeGreaterThan(x0 + 3); // the left comes near, the front turns right
      const [, yu] = middle(glyphs({ yaw: 0, pitch: 25 }));
      expect(yu).toBeLessThan(y0 - 3); // the lower half comes near, the front turns up
      const [xb, yb] = middle(glyphs({ yaw: 25, pitch: 25 }));
      expect(xb).toBeLessThan(x0 - 3);
      expect(yb).toBeLessThan(y0 - 3);
    });

    it('curves, foreshortens and slants the glyphs as the sphere does (FR1.1)', () => {
      const up = glyphs({ yaw: 0, pitch: 25 });
      expect(Math.sign(angle(up[0].m))).toBe(-Math.sign(angle(up.at(-1).m))); // an arc over the turned front
      expect(Math.abs(angle(up[0].m))).toBeGreaterThan(0.05);
      const side = glyphs({ yaw: -25, pitch: 0 }); // the name moves right: its right end runs round toward the rim
      expect(width(side.at(-1).m)).toBeLessThan(width(side[0].m));
      const both = glyphs({ yaw: 25, pitch: 25 });
      expect(Math.abs(angle(both[4].m))).toBeGreaterThan(0.02); // turned on screen: roll
    });

    it('fades a glyph as it turns to the back of the sphere, and hides it behind (FR1.1)', () => {
      const long = { ...s1, lines: ['x'.repeat(60)] }; // packed to the widest span the front holds
      expect(glyphs(FACING, long).every((g) => g.alpha > 0)).toBe(true);
      const turned = glyphs({ yaw: 25, pitch: 0 }, long);
      expect(turned.at(-1).alpha).toBe(1); // the end turned toward the front
      expect(turned[0].alpha).toBeLessThan(1); // the end turned toward the rim
      expect(turned.every((g) => g.alpha >= 0 && g.alpha <= 1)).toBe(true);
    });

    it('keeps one or two lines centred on the sphere, one above and one below, never more than two (FR1.2)', () => {
      const two = glyphs(FACING, { ...s1, lines: ['developer ·', '9c1d'] });
      const tops = two.filter((g) => g.m[5] < s1.cy);
      expect(tops.map((g) => g.ch).join('')).toBe('developer ·'); // the first line is the upper one
      expect(
        two
          .filter((g) => g.m[5] > s1.cy)
          .map((g) => g.ch)
          .join('')
      ).toBe('9c1d');
      expect(glyphs(FACING, { ...s1, lines: ['a', 'b', 'c'] }).map((g) => g.ch)).toEqual(['a', 'b']);
      const long = glyphs(FACING, { ...s1, lines: ['x'.repeat(40)] });
      expect(long.at(-1).m[4] - long[0].m[4]).toBeLessThan(2 * s1.r); // packed to stay on the sphere
    });

    it('shows a short display name: no leading aidlc-, no trailing -agent, the id kept (FR1.3)', () => {
      expect(sphereName('aidlc-developer-agent · 9c1d')).toBe('developer · 9c1d');
      expect(sphereName('Explore · a3f9')).toBe('Explore · a3f9');
      expect(sphereName('Main agent')).toBe('Main agent');
    });

    it('keeps the text at least the minimum size and never mirrored or upside down at any tilt (FR1.3)', () => {
      expect(sphereLabel({ ...s1, r: 8, z: 0.2 }, FACING, m6).size).toBeGreaterThanOrEqual(SPHERE_LABEL_MIN);
      for (let yaw = -25; yaw <= 25; yaw += 5)
        for (let pitch = -25; pitch <= 25; pitch += 5) {
          const gs = glyphs({ yaw, pitch }).filter((g) => g.alpha > 0);
          for (const { m } of gs) {
            expect(det(m)).toBeGreaterThan(0); // not mirrored
            expect(m[0]).toBeGreaterThan(0); // reads left to right
          }
          for (let i = 1; i < gs.length; i++) expect(gs[i].m[4]).toBeGreaterThan(gs[i - 1].m[4]); // in order across
        }
    });

    it('eases with the ring: a mid-ease tilt places each glyph between the two ends (FR1.4)', () => {
      const [a, mid, b] = [5, 15, 25].map((yaw) => glyphs({ yaw, pitch: 10 }));
      mid.forEach(({ m }, i) => {
        expect(m[4]).toBeGreaterThanOrEqual(Math.min(a[i].m[4], b[i].m[4]) - 1e-9);
        expect(m[4]).toBeLessThanOrEqual(Math.max(a[i].m[4], b[i].m[4]) + 1e-9);
      });
    });

    it('draws every name glyph by glyph on its sphere in a frame, each in its own map (FR1.1)', () => {
      const { ctx, s } = oneFrame();
      const text = ctx.calls
        .filter((c) => c[0] === 'fillText')
        .map((c) => c[1])
        .join('');
      for (const line of s.lines) expect(text).toContain(line);
      expect(count(ctx, 'transform')).toBeGreaterThanOrEqual(s.lines.join('').length);
    });
  });

  describe('two-layer network (FR2.1–FR2.4)', () => {
    const turnOf = (pts0, pts1, axis) =>
      pts0.reduce((sum, p, i) => {
        const q = pts1[i];
        const c = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
        return sum + c[0] * axis[0] + c[1] * axis[1] + c[2] * axis[2];
      }, 0);

    it('turns the wireframe and the free dots in opposite directions about different axes (FR2.1)', () => {
      const seed = 1234;
      const ax = netAxes(seed);
      expect(Math.abs(ax.net.axis.reduce((s, v, i) => s + v * ax.dots.axis[i], 0))).toBeLessThan(0.95);
      const [a, b] = [sphereNet(seed, 10), sphereNet(seed, 10.5)];
      expect(a.dots.length).toBeGreaterThan(0);
      expect(turnOf(a.nodes, b.nodes, ax.net.axis)).toBeGreaterThan(0);
      expect(turnOf(a.dots, b.dots, ax.dots.axis)).toBeLessThan(0);
    });

    it('gives two spheres with different names their own axes and phase (FR2.2)', () => {
      const [a, b] = [netAxes(11), netAxes(12)];
      expect(a.net.axis).not.toEqual(b.net.axis);
      expect(a.net.phase).not.toBe(b.net.phase);
    });

    it('lets each node wander a little on the unit sphere, its edges still joining the same nodes (FR2.3)', () => {
      const seed = 77;
      const start = sphereNet(seed, 0, false);
      for (const t of [3, 17, 60, 240]) {
        const now = sphereNet(seed, t, false);
        expect(now.edges).toEqual(start.edges);
        now.nodes.forEach((p, i) => {
          expect(Math.hypot(...p)).toBeCloseTo(1, 9);
          const dot = p.reduce((s, v, k) => s + v * start.nodes[i][k], 0);
          expect(Math.acos(Math.min(1, dot))).toBeLessThanOrEqual(NET_WANDER + 1e-9);
        });
      }
      expect(sphereNet(seed, 30, false).nodes).not.toEqual(start.nodes); // it does move
    });

    it('holds the networks and the names still under reduced motion (FR2.4)', () => {
      const scene = buildScene(
        { agents: [{ id: 'main:s1', label: null, name: 'Main agent', harness: 'claude', active: true, count: 1 }], files: [], touches: [] },
        { name: nm6 }
      );
      const shot = (now) => {
        const ctx = stubCtx();
        drawFrame(ctx, scene, still6, geo6, theme6, now, { motion: false, tilt: DEFAULT_TILT });
        return ctx.calls.filter((c) => ['moveTo', 'lineTo', 'arc', 'fillText', 'translate'].includes(c[0])).map((c) => c.join(','));
      };
      expect(shot(NOW + 1234)).toEqual(shot(NOW));
    });

    // The person: "the dots and lines in the sphere should follow the tilt as well".
    it('turns the wireframe and the dots with the ring’s tilt away from the default (US-0427)', () => {
      const scene = buildScene(one, { name: nm6 });
      const net = (tilt) => {
        const ctx = stubCtx();
        const [s] = drawFrame(ctx, scene, still6, geo6, theme6, NOW, { motion: false, tilt });
        // the sphere's own short segments inside it, in sphere-relative screen units (the projection moves its centre)
        let from = null;
        const out = [];
        for (const c of ctx.calls) {
          if (c[0] === 'moveTo') from = c.slice(1);
          if (c[0] === 'lineTo' && from) out.push([from, c.slice(1)]);
        }
        return { s, segs: out };
      };
      const a = net(DEFAULT_TILT);
      const b = net(DEFAULT_TILT);
      const c = net({ yaw: 20, pitch: -10 });
      expect(b.segs).toEqual(a.segs); // the same tilt draws the same net
      expect(c.segs.length).toBeGreaterThan(0);
      expect(c.segs.slice(0, 20)).not.toEqual(a.segs.slice(0, 20));
    });
  });
});

// US-0429 FR2.3, NFR3: the lightning stutter under agent load. A settled bolt's path is built once per re-strike and its
// strokes are drawn once into a cached layer, which is stamped each frame; the glow blobs, sparks and packets stay live.
describe('cached bolt layers (US-0429 FR2.3)', () => {
  const T = 30 * MIN; // a multiple of the re-strike period (1000 / RESTRIKE_HZ ms)
  const geo = frameGeometry({ width: 1080, height: 720, hero: 'orbit', panels: '0' });
  const theme = lcarsTheme(() => '#808080');
  const ring = { draw() {}, flash() {} };
  const one = (at) =>
    buildScene(
      {
        agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 1 }],
        files: [{ path: 'f0.js', kind: 'write', weight: 1, deleted: false, lastAt: at, agents: ['a1'] }],
        touches: [{ agent: 'a1', path: 'f0.js', kind: 'write', at }]
      },
      { name: (a) => a.label }
    );
  /** The long stroked paths (a bolt's channel has 64 points) drawn in `ctx`. */
  const boltStrokes = (ctx) => {
    let pts = 0;
    let n = 0;
    for (const c of ctx.calls) {
      if (c[0] === 'beginPath') pts = 0;
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts++;
      if (c[0] === 'stroke' && pts >= 30) n++;
    }
    return n;
  };
  /**
   * Draws the frames at `times` with sprites on; returns the screen context, the offscreen contexts holding bolt strokes
   * (`layers`) and the screen's stamps of those layers, each with the globalAlpha it was stamped at.
   */
  const frames = (times, ctx = stubCtx()) => {
    drawFrame(ctx, one(T - 60 * MIN), ring, geo, theme, T - 16, { motion: true, sprites: true }); // the view is open
    // the strike starts at T (a frame must see it within STRIKE_LAG_MS), charges, grows and lands before the frames measured
    for (let t = T; t < Math.min(times[0], T + 2000); t += 100) drawFrame(ctx, one(T), ring, geo, theme, t, { motion: true, sprites: true });
    ctx.calls.length = 0;
    const made = new Map();
    const own = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function () {
      const c = own.call(this);
      made.set(this, c);
      return c;
    };
    try {
      for (const t of times) drawFrame(ctx, one(T), ring, geo, theme, t, { motion: true, sprites: true });
    } finally {
      HTMLCanvasElement.prototype.getContext = own;
    }
    const layerCanvases = new Set([...made].filter(([, c]) => boltStrokes(c) > 0).map(([canvas]) => canvas));
    const stamps = [];
    let alpha = 1;
    for (const c of ctx.calls) {
      if (c[0] === '=globalAlpha') alpha = c[1];
      if (c[0] === 'drawImage' && layerCanvases.has(c[1])) stamps.push(alpha);
    }
    return { ctx, layers: [...layerCanvases], stamps };
  };
  const settled = Array.from({ length: 10 }, (_, i) => T + 2000 + i * 40); // one re-strike, after the strike has landed

  beforeEach(() => releaseSprites());

  it('builds a settled bolt once per re-strike, in one cached layer, instead of every frame', () => {
    const { ctx, layers } = frames(settled);
    expect(layers).toHaveLength(1);
    expect(boltStrokes(ctx)).toBe(0); // the screen gets no bolt strokes ...
    expect(boltLayerCount()).toBe(1);
  });

  it('stamps the cached layer once each frame, and builds a new one at the next re-strike', () => {
    const { layers, stamps } = frames([...settled, T + 2500, T + 2540]);
    expect(layers).toHaveLength(2);
    expect(stamps).toHaveLength(12);
    expect(boltLayerCount()).toBe(1); // the old re-strike's layer is gone
  });

  it('drops the layer when the bolt ends, and builds a new one on a new device scale (a resize)', () => {
    frames([T + 2100, T + 5000]); // WORD_LIFE (4 s) after the touch, the bolt is gone
    expect(boltLayerCount()).toBe(0);
    const before = frames(settled.slice(0, 2));
    expect(before.layers).toHaveLength(1);
    const retina = stubCtx();
    retina.getTransform = () => ({ a: 2, b: 0 });
    const after = frames(settled.slice(2, 4), retina);
    expect(after.layers).toHaveLength(1); // drawn again for the new scale, not stretched
    expect(boltLayerCount()).toBe(1);
  });

  it('draws a growing strike live, as before, and caches nothing without sprites', () => {
    const growing = frames([T + 700, T + 740]);
    expect(growing.layers).toHaveLength(0);
    expect(boltStrokes(growing.ctx)).toBeGreaterThan(0);
    releaseSprites();
    const plain = stubCtx();
    drawFrame(plain, one(T - 60 * MIN), ring, geo, theme, T - 16, { motion: true });
    for (let t = T; t < T + 2000; t += 100) drawFrame(plain, one(T), ring, geo, theme, t, { motion: true });
    plain.calls.length = 0;
    for (const t of settled) drawFrame(plain, one(T), ring, geo, theme, t, { motion: true });
    expect(boltLayerCount()).toBe(0);
    expect(boltStrokes(plain)).toBeGreaterThan(0);
  });

  it('draws the same bolt: the cached body and the live parts are together exactly what strokeBolt draws in one go (NFR3)', () => {
    const bolt = { ...boltPath(7, [0, 0], [200, 60]), reach: 1 };
    const opts = { core: 0.6, sparks: 0.3, width: 3, glow: 16, time: 1.2, pulse: 0.4 };
    const all = stubCtx();
    strokeBolt(all, bolt, '255,158,64', opts);
    const body = stubCtx();
    strokeBolt(body, bolt, '255,158,64', { ...opts, only: 'body' });
    const live = stubCtx();
    strokeBolt(live, bolt, '255,158,64', { ...opts, only: 'live' });
    const ops = (c) =>
      c.calls.filter((k) => ['stroke', 'fill', 'drawImage', 'lineTo', '=strokeStyle', '=fillStyle', '=lineWidth'].includes(k[0])).map(JSON.stringify);
    expect([...ops(body), ...ops(live)].sort()).toEqual(ops(all).sort());
    expect(boltStrokes(body)).toBeGreaterThan(0);
    expect(boltStrokes(live)).toBe(0);
  });

  // US-0429 FR2.4 (US-0428's cost ranking: sphere ops next): a sphere's front nodes are one filled path, not one each
  it('fills the front nodes of a sphere’s net as one path', () => {
    const first = drawFrame(stubCtx(), one(T), ring, geo, theme, T + 100, { motion: true });
    const ctx = stubCtx();
    drawFrame(ctx, one(T), ring, geo, theme, T + 100, { motion: true, prev: first.map((s) => ({ ...s, alpha: 1, at: T + 100 })) }); // faded in
    let group = null;
    const groups = [];
    for (const c of ctx.calls) {
      if (c[0] === '=fillStyle') groups.push((group = { style: String(c[1]), arcs: 0, fills: 0 }));
      if (group && c[0] === 'arc') group.arcs++;
      if (group && c[0] === 'fill') group.fills++;
    }
    const nodes = groups.find((g) => g.style.endsWith(',0.7)') && g.arcs > 5); // the node dots' colour at full alpha
    expect(nodes).toBeDefined();
    expect(nodes.fills).toBe(1);
  });

  it('stamps the layer at full strength when it is made and dims it with the bolt after', () => {
    const { stamps } = frames([T + 2000, T + 2400]);
    expect(stamps).toHaveLength(2);
    expect(stamps[0]).toBeCloseTo(1, 5);
    expect(stamps[1]).toBeLessThan(1);
    expect(stamps[1]).toBeGreaterThan(0);
  });
});

// US-0430 FR1.2: Astrometrics allocates less per frame. A sphere's gradients, rays and net are built once per size,
// colour and layout; a settled layout makes no new placed list, draw order or link maps; resting marks and names are one
// stamped layer, redrawn only when they change.
describe('per-frame allocation (US-0430 FR1.2)', () => {
  const geo = frameGeometry({ width: 1080, height: 720, hero: 'orbit', panels: '0' });
  const theme = lcarsTheme(() => '#808080');
  const QUIET = { ...SNAP, files: SNAP.files.map((f) => ({ ...f, lastAt: NOW - 3 * MIN })), touches: SNAP.touches.map((t) => ({ ...t, at: NOW - 3 * MIN })) };
  /** Draws `n` frames 16 ms apart, each handed the last one's spheres; returns each frame's context and result. */
  const frames = (snap, n, opts = {}) => {
    releaseSprites();
    const scene = buildScene(snap, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const out = [];
    let prev = [];
    for (let i = 0; i < n; i++) {
      const ctx = stubCtx();
      prev = drawFrame(ctx, scene, ring, geo, theme, NOW + i * 16, { motion: false, prev, ...opts });
      out.push({ ctx, placed: prev });
    }
    return out;
  };

  it('builds a sphere’s gradients once and reuses them on the next frame', () => {
    const [first, second] = frames(QUIET, 2);
    expect(count(first.ctx, 'createRadialGradient')).toBeGreaterThan(0);
    expect(count(second.ctx, 'createRadialGradient')).toBe(0);
  });

  it('builds them again for another colour or size', () => {
    frames(QUIET, 1);
    const scene = buildScene(QUIET, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const other = lcarsTheme(() => '#20a0f0');
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, other, NOW, { motion: false });
    expect(count(ctx, 'createRadialGradient')).toBeGreaterThan(0);
    const zoomed = stubCtx();
    drawFrame(zoomed, scene, ring, geo, theme, NOW, { motion: false, view: { zoom: 2, pan: { x: 0, y: 0 } } });
    expect(count(zoomed, 'createRadialGradient')).toBeGreaterThan(0);
  });

  it('draws the same rays, net and fills from the cache as when it was built', () => {
    const [first, second] = frames(QUIET, 2);
    const strokes = (ctx) => ctx.calls.filter((c) => c[0] === 'moveTo' || c[0] === 'lineTo').map((c) => c.slice(1).map((v) => Math.round(v * 100)));
    expect(strokes(second.ctx)).toEqual(strokes(first.ctx));
  });

  it('mixes a colour towards white once and keeps the string', () => {
    expect(towardWhite('0,0,0', 0.5)).toBe('128,128,128');
    expect(towardWhite('0,0,0', 0.5)).toBe(towardWhite('0,0,0', 0.5));
    const before = sceneCacheSizes().white;
    towardWhite('0,0,0', 0.5);
    expect(sceneCacheSizes().white).toBe(before);
    towardWhite('10,20,30', 0.25);
    expect(sceneCacheSizes().white).toBe(before + 1);
  });

  it('keeps the colour cache bounded', () => {
    for (let i = 0; i < 2000; i++) towardWhite('1,2,3', i / 2000);
    expect(sceneCacheSizes().white).toBeLessThanOrEqual(512);
  });

  it('hands back the same placed spheres on a settled layout, with no new link maps', () => {
    const [, second] = frames(QUIET, 2);
    const scene = buildScene(QUIET, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const canvas = stubCtx(); // one canvas, as the view draws every frame on its own
    const prev = drawFrame(canvas, scene, ring, geo, theme, NOW, { motion: false });
    const Real = globalThis.Map;
    let maps = 0;
    globalThis.Map = class extends Real {
      constructor(...a) {
        super(...a);
        maps++;
      }
    };
    let again;
    try {
      again = drawFrame(canvas, scene, ring, geo, theme, NOW + 16, { motion: false, prev });
    } finally {
      globalThis.Map = Real;
    }
    expect(again).toBe(prev);
    expect(maps).toBe(0);
    expect(second.placed.length).toBeGreaterThan(0);
  });

  it('places the spheres again when the scene changes', () => {
    const scene = buildScene(QUIET, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const prev = drawFrame(stubCtx(), scene, ring, geo, theme, NOW, { motion: false });
    const next = drawFrame(stubCtx(), buildScene(QUIET, { name }), ring, geo, theme, NOW + 16, { motion: false, prev });
    expect(next).not.toBe(prev);
    expect(next.map((p) => p.name)).toEqual(prev.map((p) => p.name));
  });

  it('draws the main agent last without copying the list', () => {
    const [{ ctx, placed }] = frames(QUIET, 1);
    expect(placed.some((p) => p.main)).toBe(false); // the fixture's agents are not main sessions: order kept
    expect(count(ctx, 'arc')).toBeGreaterThan(0);
  });

  it('stamps the old resting marks as one layer, redrawn only when they change', () => {
    const [first, second] = frames(QUIET, 2, { sprites: true });
    const stamps = (ctx) => count(ctx, 'drawImage');
    expect(stamps(second.ctx)).toBeLessThan(stamps(first.ctx)); // three mark stamps became one layer stamp
    expect(count(second.ctx, 'fillText')).toBeGreaterThan(0); // the names stay live
    expect(sceneCacheSizes().markLayers).toBe(1);
    const before = sceneCacheSizes().markLayerBuilds;
    frames(QUIET, 3, { sprites: true });
    expect(sceneCacheSizes().markLayerBuilds - before).toBe(1); // built once in three frames
  });

  it('builds the layer again once a changed mark holds still, and not for a frame a few seconds on', () => {
    frames(QUIET, 2, { sprites: true });
    const scene = buildScene(
      { ...QUIET, files: [...QUIET.files, { path: 'src/new.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 3 * MIN, agents: ['a1'] }] },
      { name }
    );
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const before = sceneCacheSizes().markLayerBuilds;
    const direct = stubCtx();
    drawFrame(direct, scene, ring, geo, theme, NOW, { motion: false, sprites: true });
    expect(sceneCacheSizes().markLayerBuilds - before).toBe(0); // first seen: drawn straight onto the canvas
    expect(count(direct, 'fillText')).toBeGreaterThan(0);
    drawFrame(stubCtx(), scene, ring, geo, theme, NOW + 2000, { motion: false, sprites: true }); // no fade step passed
    expect(sceneCacheSizes().markLayerBuilds - before).toBe(1);
    drawFrame(stubCtx(), scene, ring, geo, theme, NOW + 4000, { motion: false, sprites: true });
    expect(sceneCacheSizes().markLayerBuilds - before).toBe(1);
    const tilt = { yaw: 20, pitch: -10 };
    drawFrame(stubCtx(), scene, ring, geo, theme, NOW, { motion: false, sprites: true, tilt });
    drawFrame(stubCtx(), scene, ring, geo, theme, NOW, { motion: false, sprites: true, tilt });
    expect(sceneCacheSizes().markLayerBuilds - before).toBe(2); // a tilt moves every mark
  });

  it('draws marks and names straight onto the canvas without sprites, as before', () => {
    const [first] = frames(QUIET, 1);
    expect(count(first.ctx, 'fillText')).toBeGreaterThan(0);
  });
});
