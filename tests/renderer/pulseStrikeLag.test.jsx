// US-0428 (the person: "the first few lightnings appear okay, and then it slows down"): more touches than one per
// STRIKE_GAP_MS no longer queue without end. A strike that would start more than STRIKE_LAG_MS after its touch shows is
// skipped, and the live links are ranked by when their strike started, so a queued or skipped one takes no bolt's place.
import { describe, expect, it } from 'vitest';
import { FLASH_CAP, STRIKE_GAP_MS, STRIKE_LAG_MS, buildScene, drawFrame, lcarsTheme, strikeClock } from '../../src/renderer/pulse/scene.js';
import { frameGeometry } from '../../src/renderer/pulse/vendor/scene/geometry.js';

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

HTMLCanvasElement.prototype.getContext = () => stubCtx(); // jsdom has no canvas: offscreen pictures record too

const T = 30 * 60000;
const N = 20; // a burst: far more touches than fit in STRIKE_LAG_MS at one per STRIKE_GAP_MS
const burst = (n = N, at = T) => ({
  agents: [{ id: 'a1', label: 'busy', group: 'g', active: true, count: n }],
  files: Array.from({ length: n }, (_, i) => ({ path: `f${i}.js`, kind: 'write', weight: 1, deleted: false, lastAt: at, agents: ['a1'] })),
  touches: Array.from({ length: n }, (_, i) => ({ agent: 'a1', path: `f${i}.js`, kind: 'write', at }))
});
const name = (a) => a.label;

describe('the strike lag cap (US-0428)', () => {
  it('starts the strikes that fit within STRIKE_LAG_MS, STRIKE_GAP_MS apart, and skips the rest for good', () => {
    const ctx = stubCtx();
    strikeClock(ctx, { bundles: [] }, T - 100); // the view is already open
    const scene = buildScene(burst(), { name });
    const start = strikeClock(ctx, scene, T);
    const starts = scene.bundles.map(start).sort((a, b) => a - b);
    const shown = starts.filter(Number.isFinite);
    expect(shown).toHaveLength(Math.floor(STRIKE_LAG_MS / STRIKE_GAP_MS) + 1);
    expect(shown.at(-1) - T).toBeLessThanOrEqual(STRIKE_LAG_MS); // none waits longer than the cap
    expect(starts.filter((s) => s === Infinity)).toHaveLength(N - shown.length); // the rest never start ...
    const later = strikeClock(ctx, scene, T + 2000);
    expect(scene.bundles.map(later).filter(Number.isFinite)).toHaveLength(shown.length); // ... not even later
  });

  it('does not hold a later touch behind the skipped ones', () => {
    const ctx = stubCtx();
    strikeClock(ctx, { bundles: [] }, T - 100);
    strikeClock(ctx, buildScene(burst(), { name }), T);
    const next = buildScene({ ...burst(), touches: [...burst().touches, { agent: 'a1', path: 'f0.js', kind: 'write', at: T + 1500 }] }, { name });
    const start = strikeClock(ctx, next, T + 1500);
    expect(start(next.bundles.find((b) => b.at === T + 1500))).toBe(T + 1500); // at once, not after N gaps
  });

  it('keeps drawing bolts under a steady stream: the started strikes fill the live links, never more than FLASH_CAP', () => {
    const geo = frameGeometry({ width: 1080, height: 720, hero: 'orbit', panels: '0' });
    const theme = lcarsTheme(() => '#808080');
    const ring = { draw() {}, flash() {} };
    const ctx = stubCtx();
    // each touch a millisecond after the last: ranked by touch time, the FLASH_CAP newest are the skipped ones
    const stream = burst();
    stream.touches.forEach((t, i) => (t.at = T + i));
    const scene = buildScene(stream, { name });
    drawFrame(ctx, buildScene(burst(0), { name }), ring, geo, theme, T - 16, { motion: true }); // the view is open
    for (let t = T + N; t <= T + 1500; t += 100) drawFrame(ctx, scene, ring, geo, theme, t, { motion: true });
    ctx.calls.length = 0;
    drawFrame(ctx, scene, ring, geo, theme, T + 1600, { motion: true });
    // a bolt is one long connected stroked path; count their distinct end points (the files struck)
    let pts = [];
    const ends = new Set();
    for (const c of ctx.calls) {
      if (c[0] === 'beginPath') pts = [];
      if (c[0] === 'moveTo' || c[0] === 'lineTo') pts.push(c.slice(1));
      if (c[0] === 'stroke' && pts.length >= 30) ends.add(String(pts.at(-1)));
    }
    expect(ends.size).toBeGreaterThan(0);
    expect(ends.size).toBeLessThanOrEqual(FLASH_CAP);
  });
});
