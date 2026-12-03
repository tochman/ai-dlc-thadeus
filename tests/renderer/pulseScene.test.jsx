// US-0418 FR1, FR2, FR3.4, FR7, FR8, FR9, NFR3: the Pulse adapter (scene.js) and the vendored pretty-events modules,
// drawn against a stub 2D context so they count toward coverage.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_TILT,
  LABEL_SPACE,
  buildScene,
  cloudWords,
  drawFrame,
  drawMarks,
  fitRing,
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
  MIN_ZOOM,
  strokeBolt,
  hubStart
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
    { calls, measureText: (s) => ({ width: String(s).length * 5 }) },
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

  it('sizes each agent word by its touches in the last minute and fades it out four seconds after its last touch (step 14)', () => {
    const scene = buildScene(SNAP, { name });
    const words = cloudWords(scene.bundles, NOW);
    expect(words.map((w) => w.name)).toEqual(['main', 'Unattributed']);
    expect(words[0]).toMatchObject({ n: 3, kind: 'write', ids: ['a1'] });
    expect(words[0].alpha).toBeCloseTo(0.75);
    expect(words[0].size).toBeGreaterThan(words[1].size);
    expect(words.map((w) => w.size)).toEqual([16, 12]); // step 18: smaller centre labels, 10 px + 2 per touch, at most 18
    expect(cloudWords(scene.bundles, NOW + 4000)).toEqual([]);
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
    drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: true });
    drawFrame(ctx, scene, ring, geo, theme, NOW + 16, { motion: true });
    expect(count(ctx, 'drawImage')).toBe(2);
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
    const tilted = stubCtx();
    drawFrame(tilted, scene, ring, geo, theme, NOW, { motion: false, tilt: { yaw: 20, pitch: -10 } });
    const stamps = count(tilted, 'drawImage');
    expect(stamps).toBeGreaterThan(1);
    expect(count(tilted, 'clip')).toBe(stamps); // one clipped triangle per stamp
    expect(tilted.calls.filter((call) => call[0] === 'transform').every((call) => call[1] !== 1 || call[2] !== 0)).toBe(true);
    const flat = stubCtx();
    drawFrame(flat, scene, ring, geo, theme, NOW, { motion: false });
    expect(count(flat, 'drawImage')).toBe(1);
    expect(count(flat, 'transform')).toBe(0);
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
    const bolts = strokes(ctx).filter((s) => s.pts.length >= 8); // a bolt core has 28 points; a fork 2 or 3
    expect(bolts.length).toBeGreaterThan(0);
    expect(Math.max(...bolts.map((s) => s.alpha))).toBeGreaterThanOrEqual(0.35);
    expect(Math.max(...bolts.map((s) => s.alpha))).toBeLessThanOrEqual(0.8);
  });

  it('flickers the bolt shape from slot to slot, and holds it still under reduced motion (US-0424 FR4.3, FR7.1)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const core = (now, motion) => JSON.stringify(strokes(stillCtx(scene, ring, now, motion)).filter((s) => s.pts.length >= 8)[0].pts);
    expect(core(NOW - 600, true)).not.toBe(core(NOW - 200, true));
    expect(core(NOW - 600, false)).toBe(core(NOW - 200, false));
  });

  it('zooms and pans the geometry only, so text keeps its size (US-0421 FR2)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const flat = stubCtx();
    drawFrame(flat, scene, ring, geo, theme, NOW, { motion: false });
    const zoomed = stubCtx();
    drawFrame(zoomed, scene, ring, geo, theme, NOW, { motion: false, view: { zoom: 2, pan: { x: 30, y: -20 } } });
    expect(zoomed.calls.find((c) => c[0] === 'translate').slice(1)).toEqual([geo.cx + 30, geo.cy - 20]);
    expect(zoomed.calls.some((c) => c[0] === 'scale' && c[1] === 2 && c[2] === 2)).toBe(true);
    const fonts = (ctx) => ctx.calls.filter((c) => c[0] === 'fillText').length;
    expect(fonts(zoomed)).toBe(fonts(flat));
  });

  it('draws only still bolts with reduced motion: no flashes, no asteroids, no pulse (NFR3, US-0424 FR7.1)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: false });
    expect(strokes(ctx).filter((s) => s.pts.length >= 8).length).toBeGreaterThan(0);
    expect(filledCurves(ctx)).toBe(0); // no asteroid rock (a filled curved path); bolts are stroked curves
    expect(count(ctx, 'drawImage')).toBe(1);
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

  it('shortens a long file name with an ellipsis so it fits the band inside the ring (steps 14, 15)', () => {
    const long = { path: `src/${'x'.repeat(80)}.js`, kind: 'write', weight: 1, deleted: false, lastAt: NOW, agents: ['a1'] };
    const scene = buildScene({ agents: SNAP.agents, files: [long], touches: [] }, { name });
    const geo = fitRing(1200, 700);
    const ring = createRing(geo, scene.layout, themes.base, createRandom(7));
    const ctx = stubCtx();
    const seen = [];
    const fill = ctx.fillText;
    ctx.fillText = (s, ...rest) => (seen.push(s), fill(s, ...rest));
    drawFrame(ctx, scene, ring, geo, themes, NOW, { motion: false });
    const shown = seen.find((s) => s.startsWith('xxx'));
    expect(shown.endsWith('…')).toBe(true);
    expect(shown.length * 5).toBeLessThanOrEqual(0.3 * geo.ri);
    expect(shown.length * 5).toBeGreaterThan(0.3 * geo.ri - 20);
  });

  it('shows Unattributed only once, even for two agents with no name (step 11, step 14)', () => {
    const snap = {
      ...SNAP,
      agents: [...SNAP.agents, { id: 'u2', label: null, count: 0 }],
      touches: [...SNAP.touches, { agent: 'u2', outside: true, kind: 'read', at: NOW - 100 }]
    };
    const words = cloudWords(buildScene(snap, { name }).bundles, NOW);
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

  it('limits zoom to 0.5 to 4 (FR1.4, US-0425 FR9)', () => {
    expect(clampZoom(0.4)).toBe(0.5);
    expect(clampZoom(0.5)).toBe(0.5);
    expect(clampZoom(2.5)).toBe(2.5);
    expect(clampZoom(9)).toBe(4);
    expect(clampZoom(NaN)).toBe(1);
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

  // US-0425 FR1.2 replaces the 1/3 s slots: the shape drifts every frame and never jumps.
  it('drifts a little from frame to frame and always ends at the file (US-0425 FR1.2, NFR1)', () => {
    const a = linkBolt(link, 10 * SLOT, true);
    const b = linkBolt(link, 10 * SLOT + 16, true);
    expect(b.core).not.toEqual(a.core);
    a.core.forEach((p, i) => expect(Math.hypot(p[0] - b.core[i][0], p[1] - b.core[i][1])).toBeLessThan(1));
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
    const tokens = { '--steel-text': '#7cc0ea', '--text': '#e6e9f2', '--coral': '#ee6c56' };
    const theme = lcarsTheme((k) => tokens[k] ?? '');
    expect(theme.trace).toEqual({ read: '124,192,234', write: '230,233,242', delete: '238,108,86' });
  });
});

describe('lightning flashes (US-0422)', () => {
  const from = [0, 0];
  const to = [100, 40];

  it('builds the same branching bolt for one seed, ending at the file', () => {
    const bolt = boltPath(42, from, to);
    expect(boltPath(42, from, to)).toEqual(bolt);
    expect(boltPath(43, from, to)).not.toEqual(bolt);
    expect(bolt.core[0]).toEqual(from);
    expect(bolt.core.at(-1)).toEqual(to);
    expect(bolt.forks.length).toBeGreaterThanOrEqual(3);
    expect(bolt.forks.length).toBeLessThanOrEqual(4);
    for (const fork of bolt.forks) expect(fork.length).toBeGreaterThanOrEqual(2);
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

  it('gives the cloud no word with an emoji or markdown, and drops words left empty (FR5)', () => {
    const bundles = DIRTY.map((word, i) => ({ word, at: NOW - 100 - i, kind: 'read', agent: `a${i}` }));
    const words = cloudWords(bundles, NOW);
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

  it('zooms out to 50%, falls back to 100% on a bad value, and keeps the ring centred (FR9)', () => {
    expect(MIN_ZOOM).toBe(0.5);
    expect(clampZoom(0.4)).toBe(0.5);
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(Infinity)).toBe(1);
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: false, view: { zoom: clampZoom(0.2), pan: { x: 0, y: 0 } } });
    expect(ctx.calls.find((c) => c[0] === 'translate').slice(1)).toEqual([geo.cx, geo.cy]);
    expect(ctx.calls.some((c) => c[0] === 'scale' && c[1] === 0.5 && c[2] === 0.5)).toBe(true);
  });

  // FR1: the sideways offset of each point from the straight line from-to.
  const sideways = (pts, from, to) => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const len = Math.hypot(dx, dy);
    return pts.map(([x, y]) => ((x - from[0]) * -dy + (y - from[1]) * dx) / len);
  };

  it('samples a bolt at 24 to 32 points that start and end exactly on the anchors (FR1.1)', () => {
    const from = [10, -20];
    const to = [180, 90];
    for (const seed of [1, 42, 999]) {
      const { core } = boltPath(seed, from, to, 3.2);
      expect(core.length).toBeGreaterThanOrEqual(24);
      expect(core.length).toBeLessThanOrEqual(32);
      expect(core[0]).toEqual(from);
      expect(core.at(-1)).toEqual(to);
      const off = sideways(core, from, to);
      expect(Math.abs(off[1])).toBeLessThan(Math.max(...off.map(Math.abs))); // tapered towards the ends
      expect(Math.max(...off.map(Math.abs))).toBeGreaterThan(1); // it does bend
    }
  });

  it('drifts continuously: two frames 16 ms apart differ only a little, and the shape changes over time (FR1.2, NFR1)', () => {
    const from = [0, 0];
    const to = [200, 0];
    for (let t = 0; t < 5; t += 0.37) {
      const a = boltPath(7, from, to, t).core;
      const b = boltPath(7, from, to, t + 0.016).core;
      for (let i = 0; i < a.length; i++) expect(Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1])).toBeLessThan(2);
    }
    expect(boltPath(7, from, to, 0).core).not.toEqual(boltPath(7, from, to, 1).core);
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

  it('glows with three additive strokes, halo, mid and core, never shadowBlur and never above 0.8 alpha (FR2, NFR1)', () => {
    const bolt = boltPath(5, [0, 0], [200, 50], 1);
    for (const kind of ['write', 'tokens']) {
      const ctx = stubCtx();
      const style = boltStyle(kind);
      strokeBolt(ctx, bolt, '200,100,50', { core: style.alpha, width: style.width, glow: style.glow });
      const core = strokeStates(ctx);
      expect(core).toHaveLength(3);
      expect(core.every((s) => s.globalCompositeOperation === 'lighter')).toBe(true);
      expect(ctx.calls.some((c) => c[0] === '=shadowBlur')).toBe(false);
      for (const s of core) expect(s.alpha).toBeLessThanOrEqual(0.8);
      expect(core[0].lineWidth).toBeGreaterThan(core[1].lineWidth); // halo widest
      expect(core[1].lineWidth).toBeGreaterThan(core[2].lineWidth); // core thinnest
      expect(core[0].alpha).toBeLessThan(core[2].alpha); // core brightest
      expect(count(ctx, 'quadraticCurveTo')).toBeGreaterThan(0); // smooth, not straight segments
      expect(ctx.calls.at(-1)).toEqual(['=globalCompositeOperation', 'source-over']);
    }
    const halo = (kind) => {
      const ctx = stubCtx();
      const st = boltStyle(kind);
      strokeBolt(ctx, bolt, '200,100,50', { core: st.alpha, width: st.width, glow: st.glow });
      return strokeStates(ctx)[0];
    };
    expect(halo('write').lineWidth).toBeGreaterThan(halo('tokens').lineWidth);
    expect(halo('write').alpha).toBeGreaterThan(halo('tokens').alpha);
  });

  it('strokes the forks too, no wider than the core (FR2)', () => {
    const ctx = stubCtx();
    strokeBolt(ctx, boltPath(5, [0, 0], [200, 50], 1), '200,100,50', { core: 0.8, forks: 0.4, width: 2.5, glow: 10 });
    const s = strokeStates(ctx);
    expect(s.length).toBeGreaterThan(3);
    expect(s.at(-1).lineWidth).toBeLessThan(s[2].lineWidth + 0.01);
  });

  // FR3: the stroked bolt paths of a frame (curve end points), with their alpha.
  const boltStrokes = (ctx) => {
    let style = null;
    let pts = [];
    const out = [];
    for (const c of ctx.calls) {
      if (c[0] === '=strokeStyle') style = c[1];
      if (c[0] === 'beginPath') pts = [];
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
      if (c[0] === 'quadraticCurveTo') pts.push(c.slice(3));
      if (c[0] === 'stroke' && pts.length >= 8) out.push({ alpha: Number(/,([\d.]+)\)$/.exec(style)?.[1]), pts });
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

  it('starts bolts from one hub at distinct points on its edge, even towards one target (FR4)', () => {
    const word = { x: 10, y: -5, w: 40, h: 12 };
    const to = [200, 80];
    const starts = [0, 1, 2, 3].map((i) => hubStart(word, to, i, 4));
    expect(new Set(starts.map(String)).size).toBe(4);
    for (const [x, y] of starts) expect(((x - word.x) / 24) ** 2 + ((y - word.y) / 10) ** 2).toBeCloseTo(1); // half-axes w/2+4, h/2+4
    const one = hubStart(word, to, 0, 1);
    expect(Math.atan2(one[1] - word.y, (one[0] - word.x) * (10 / 24))).toBeCloseTo(Math.atan2(to[1] - word.y, to[0] - word.x), 0); // faces its target
  });

  it('draws one bolt per word and file from distinct edge points, never the word centre, at most FLASH_CAP of them (FR4, NFR1)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    const placed = drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: false });
    const starts = boltStrokes(ctx).map((s) => String(s.pts[0]));
    const byStart = Object.groupBy(starts, (x) => x);
    expect(Object.values(byStart).every((g) => g.length === 3)).toBe(true); // halo, mid, core of one bolt; no two bolts share a start
    expect(Object.keys(byStart)).toHaveLength(3); // main: src/a.js (read then write: one bolt) and src/gone.js; Unattributed: outside
    for (const w of placed) expect(starts).not.toContain(String([w.x, w.y]));

    const many = {
      agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: 20 }],
      files: Array.from({ length: 20 }, (_, i) => ({ path: `f${i}.js`, kind: 'write', weight: 1, deleted: false, lastAt: NOW - 100, agents: ['a1'] })),
      touches: Array.from({ length: 20 }, (_, i) => ({ agent: 'a1', path: `f${i}.js`, kind: 'write', at: NOW - 100 - i }))
    };
    const busy = buildScene(many, { name });
    const crowd = stubCtx();
    drawFrame(crowd, busy, createRing(geo, busy.layout, theme.base, createRandom(7)), geo, theme, NOW, { motion: false });
    expect(boltStrokes(crowd).length).toBe(3 * FLASH_CAP);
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

  it('places words inside the visible stage when the view is panned, and draws each label centred on its anchor (FR6, FR7)', () => {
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
      const w = c[0] === 'fillText' && placed.find((p) => p.name === c[1]);
      if (!w) continue;
      expect([state.textAlign, state.textBaseline]).toEqual(['center', 'middle']);
      expect(c.slice(2)).toEqual([w.x, w.y]);
    }
  });
});
