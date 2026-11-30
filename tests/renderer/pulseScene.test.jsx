// US-0418 FR1, FR2, FR3.4, FR7, FR8, FR9, NFR3: the Pulse adapter (scene.js) and the vendored pretty-events modules,
// drawn against a stub 2D context so they count toward coverage.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_TILT,
  LABEL_SPACE,
  TILT,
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
  traceStyle,
  beadPosition,
  BEAD_MS,
  boltPath,
  admitFlashes,
  flashAlpha,
  FLASH_CAP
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
    expect(TILT).toBeLessThan(1);
    expect(hitTest(scene, Math.cos(f.angle) * r, Math.sin(f.angle) * r * TILT, r).file).toBe(f);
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

  it('keeps neutral tilt unchanged and maps both directions to a bounded plane tilt', () => {
    expect(projectTilt(100, 50, { yaw: 0, pitch: 0 })).toEqual([100, 50]);
    expect(projectTilt(100, 0, { yaw: 20, pitch: 0 })[0]).toBeLessThan(100);
    expect(projectTilt(0, 100, { yaw: 0, pitch: 20 })[1]).toBeLessThan(100);
    expect(projectTilt(0, 100, { yaw: 20, pitch: 0 })[0]).toBeGreaterThan(0);
    expect(projectTilt(0, 100, { yaw: -20, pitch: 0 })[0]).toBeLessThan(0);
    expect(clampTilt({ yaw: 90, pitch: -90 })).toEqual({ yaw: 25, pitch: -25 });
  });

  it('maps projected coordinates back to the original point', () => {
    const tilt = { yaw: -18, pitch: 22 };
    const projected = projectTilt(73, -41, tilt);
    const restored = unprojectTilt(...projected, tilt);
    expect(restored[0]).toBeCloseTo(73);
    expect(restored[1]).toBeCloseTo(-41);
  });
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

  it('applies the optional view tilt to the full map canvas layer', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW, { motion: false, tilt: { yaw: 20, pitch: -10 } });
    const transforms = ctx.calls.filter((call) => call[0] === 'transform');
    expect(transforms).toHaveLength(1);
    expect(transforms[0][1]).not.toBe(1);
  });

  it('hit-tests the same file after the view tilt is inverted', () => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((file) => file.path === 'src/a.js');
    const tilt = { yaw: -18, pitch: 22 };
    const point = projectTilt(Math.cos(f.angle) * geo.ri, Math.sin(f.angle) * geo.ri * TILT, tilt);
    expect(hitTest(scene, ...point, geo.ri, [], tilt)?.file).toBe(f);
  });

  it('links a word to its file while the touch is fresh and not after (FR3.4, step 14)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const fresh = stubCtx();
    const cloud = drawFrame(fresh, scene, ring, geo, theme, NOW - 500, { motion: true });
    expect(cloud.map((w) => w.name)).toContain('main');
    expect(count(fresh, 'quadraticCurveTo')).toBeGreaterThan(0);
    expect(count(fresh, 'lineTo')).toBeGreaterThan(0); // US-0422 FR5: the fresh touch's lightning flash, drawn as straight segments
    const still = stubCtx();
    drawFrame(still, scene, ring, geo, theme, NOW - 500, { motion: false });
    expect(count(still, 'lineTo')).toBe(0); // US-0422 FR10: no flashes under reduced motion
    const late = stubCtx();
    drawFrame(late, scene, ring, geo, theme, NOW + 5000, { motion: true }); // the word and its lines are gone after 4 s
    expect(count(late, 'lineTo')).toBe(0);
    expect(count(late, 'quadraticCurveTo')).toBe(0);
  });

  // US-0063 FR9: the lines from the words to their files are clearly visible and flow, so the ring feels alive.
  const traceStrokes = (ctx) => {
    let style = null;
    let offset = null;
    const out = [];
    for (const c of ctx.calls) {
      if (c[0] === '=strokeStyle') style = c[1];
      if (c[0] === '=lineDashOffset') offset = c[1];
      if (c[0] === 'quadraticCurveTo') out.push({ alpha: Number(/,([\d.]+)\)$/.exec(style)?.[1]), offset });
    }
    return out;
  };

  it('draws the lines from the words to their files clearly visible while the touch is fresh (US-0063 FR9)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: true });
    const strokes = traceStrokes(ctx);
    expect(strokes.length).toBeGreaterThan(0);
    expect(Math.max(...strokes.map((s) => s.alpha))).toBeGreaterThanOrEqual(0.35);
  });

  it('makes the lines flow from frame to frame and leaves later strokes solid (US-0063 FR9)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const a = stubCtx();
    const b = stubCtx();
    drawFrame(a, scene, ring, geo, theme, NOW - 600, { motion: true });
    drawFrame(b, scene, ring, geo, theme, NOW - 400, { motion: true });
    const [first] = traceStrokes(a);
    const [second] = traceStrokes(b);
    expect(typeof first.offset).toBe('number');
    expect(second.offset).not.toBe(first.offset);
    const dashes = a.calls.filter((c) => c[0] === 'setLineDash');
    expect(dashes.at(-1)[1]).toEqual([]);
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

  it('draws no ribbons with reduced motion (NFR3)', () => {
    const scene = buildScene(SNAP, { name });
    const ring = createRing(geo, scene.layout, theme.base, createRandom(7));
    const ctx = stubCtx();
    drawFrame(ctx, scene, ring, geo, theme, NOW - 500, { motion: false });
    expect(count(ctx, 'lineTo')).toBe(0);
    expect(count(ctx, 'quadraticCurveTo')).toBe(0);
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
    [320, 240]
  ])('fits the tilted ring and its scale inside %ix%i, centred, with a 4 px margin (steps 10, 15, US-0063 FR4)', (w, h) => {
    const g = fitRing(w, h);
    const outer = g.ro + LABEL_SPACE;
    // US-0063 FR4: the ring is an ellipse (TILT), so it fills the tighter of the width and height / TILT.
    expect(outer).toBeLessThanOrEqual(w / 2 - 4 + 1e-6);
    expect(outer * TILT).toBeLessThanOrEqual(h / 2 - 4 + 1e-6);
    expect(Math.max(outer / (w / 2 - 4), (outer * TILT) / (h / 2 - 4))).toBeCloseTo(1);
    expect([g.w, g.h, g.cx, g.cy]).toEqual([w, h, w / 2, h / 2]);
    expect(g.ro).toBeCloseTo(g.ri * 1.15);
    expect(g.ri).toBeGreaterThan(0);
  });

  it('fills a wide stage: the ring is sized by height / TILT, not by the short side (US-0063 FR4)', () => {
    const g = fitRing(1140, 600);
    expect((g.ro + LABEL_SPACE) * TILT).toBeCloseTo(300 - 4);
    expect(g.ri).toBeGreaterThan(1.5 * ((300 - LABEL_SPACE - 4) / 1.15));
  });

  it('keeps the ring clear of the HUD panels in the bottom corners (US-0423 FR6)', () => {
    const hud = { w: 220, h: 80 };
    // Narrow stage: the ring reaches the corners, so it stops above the taller panel plus 12 px.
    const g = fitRing(600, 500, hud);
    expect(g.cy + (g.ro + LABEL_SPACE) * TILT).toBeLessThanOrEqual(500 - hud.h - 12 + 1e-6);
    expect([g.cx, g.cy]).toEqual([300, 250]);
    // Wide stage: the corners are clear of the ring, so the panels cost it nothing.
    expect(fitRing(1600, 500, hud).ri).toBeCloseTo(fitRing(1600, 500).ri);
  });

  it('hit-tests against the fitted ring (step 10)', () => {
    const scene = buildScene(SNAP, { name });
    const g = fitRing(600, 900);
    const f = scene.files.find((x) => x.path === 'src/a.js');
    expect(hitTest(scene, Math.cos(f.angle) * g.ri, Math.sin(f.angle) * g.ri * TILT, g.ri).file).toBe(f);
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

  it('limits zoom to 1 to 4 (FR1.4)', () => {
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(2.5)).toBe(2.5);
    expect(clampZoom(9)).toBe(4);
    expect(clampZoom(NaN)).toBe(1);
  });

  it('keeps the ring centre inside the stage and drops the pan at zoom 1 (FR1.4)', () => {
    expect(clampPan({ x: 5000, y: -5000 }, geo, 2)).toEqual({ x: 540, y: -360 });
    expect(clampPan({ x: 30, y: -20 }, geo, 2)).toEqual({ x: 30, y: -20 });
    expect(clampPan({ x: 30, y: -20 }, geo, 1)).toEqual({ x: 0, y: 0 });
  });

  it('inverts the zoom and pan transform (FR1.5)', () => {
    const view = { zoom: 2, pan: { x: 40, y: -10 } };
    const [x, y] = screenToScene(40 + 2 * 15, -10 + 2 * 25, view);
    expect(x).toBeCloseTo(15);
    expect(y).toBeCloseTo(25);
    expect(screenToScene(7, 9)).toEqual([7, 9]);
  });

  it('hit-tests the same file and word at zoom, pan and tilt (FR1.5)', () => {
    const scene = buildScene(SNAP, { name });
    const f = scene.files.find((file) => file.path === 'src/a.js');
    const tilt = { yaw: -10, pitch: 15 };
    const view = { zoom: 2.5, pan: { x: 60, y: -30 } };
    const local = projectTilt(Math.cos(f.angle) * geo.ri * view.zoom, Math.sin(f.angle) * geo.ri * view.zoom * TILT, tilt);
    const point = [local[0] + view.pan.x, local[1] + view.pan.y];
    expect(hitTest(scene, ...point, geo.ri, [], tilt, view)?.file).toBe(f);
    expect(hitTest(scene, ...point, geo.ri, [], tilt)?.file).not.toBe(f);
    expect(isOnRing(...point, geo, tilt, view)).toBe(true);
    const word = { name: 'main', x: 100, y: 50, w: 40, h: 16 };
    const wp = projectTilt(100, 50, tilt);
    expect(hitTest(scene, wp[0] + view.pan.x, wp[1] + view.pan.y, geo.ri, [word], tilt, view)?.word).toBe(word);
  });
});

// US-0421 FR3.1 to FR3.3: stronger pulse lines, told apart by dash as well as colour, with a bead running word to file.
describe('pulse line style (US-0421)', () => {
  it('gives each kind its legend colour token, its own dash and a line about 2.5 wide (FR3.1, FR3.2)', () => {
    expect(traceStyle('read')).toEqual({ token: '--steel-text', dash: [10, 6], width: 2.5 });
    expect(traceStyle('write')).toEqual({ token: '--text', dash: [18, 6], width: 2.5 });
    expect(traceStyle('delete')).toEqual({ token: '--coral', dash: [4, 4], width: 2.5 });
    expect(traceStyle('other').dash).toEqual([10, 6]);
  });

  it('reads the trace colours from the same tokens as the legend', () => {
    const tokens = { '--steel-text': '#7cc0ea', '--text': '#e6e9f2', '--coral': '#ee6c56' };
    const theme = lcarsTheme((k) => tokens[k] ?? '');
    expect(theme.trace).toEqual({ read: '124,192,234', write: '230,233,242', delete: '238,108,86' });
  });

  it('runs a bead from the word to the file and starts again (FR3.3)', () => {
    const trace = { from: [0, 0], ctrl: [50, 100], to: [100, 0], at: 1000 };
    expect(beadPosition(trace, 1000)).toEqual([0, 0]);
    const mid = beadPosition(trace, 1000 + BEAD_MS / 2);
    expect(mid[0]).toBeCloseTo(50);
    expect(mid[1]).toBeCloseTo(50);
    expect(beadPosition(trace, 1000 + BEAD_MS)).toEqual([0, 0]);
    expect(beadPosition(trace, 1000 + BEAD_MS * 0.999)[0]).toBeGreaterThan(99);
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
