// Vendored from MoulikRT/pretty-events@3f003aad4ec241761e090af0753d62984eb312a8 src/components/ring.ts (MIT, see LICENSE); types stripped, logic unchanged except: the 7 px sector name is removed (scene.js draws the names, US-0418 step 11), the ring is painted at the scale it is shown with readable numbers (US-9903 AC4), and its cells show the project's own folders instead of made-up text (AC6). US-0418 FR1.
import { TAU } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { FONT, context, offscreen, rgba } from './canvas.js';

const NUMBER_PX = 12; // US-9903 AC4: the degree numbers, still 10 px on the ring's far side under the perspective
const REACH = 0.06; // rad: the most a tick, a number or a cell reaches to either side of its own angle

/** A path in at most `n` characters: its last folders, whole while they fit, never cut at the end. */
function pathEnd(path, n) {
  if (path.length <= n) return path;
  for (let i = path.indexOf('/'); i >= 0; i = path.indexOf('/', i + 1)) if (path.length - i + 1 <= n) return `…${path.slice(i)}`;
  return n > 1 ? `…${path.slice(1 - n)}` : '';
}

function shade(theme, rnd) {
  const d = Math.floor(rnd.range(0, 13));
  const [r, g, b] = theme.card;
  return `rgb(${r + d},${g + d},${b + d})`;
}

/** `dpr`: the screen's device pixels per CSS pixel, which the texture is first painted at. */
export function createRing(geo, layout, theme, rnd, dpr = 1) {
  const { ri, ro } = geo;
  const band = ro - ri;
  const f = band / 86;
  const size = (ro + 60) * 2;
  const step = 15.5 / ((ri + ro) / 2);
  const x0 = ri + 5;
  const x1 = ro - 5;
  const hh = 6.2;
  const cellPx = 4.6 * Math.max(0.8, f);
  const canvas = offscreen(size * dpr, size * dpr);
  const g = context(canvas);
  // every painting of this ring, whole or in part, is the same picture: each tick's curl and each cell has its own chance
  const curls = Array.from({ length: 1440 }, () => rnd.range(-5, 5));
  const seed = Math.floor(rnd.next() * 2 ** 31);
  let painted = '';

  /**
   * US-9903 AC4: paints the texture for a ring shown at `zoom`, up to 100%, on a `dpr` screen, when it is not already.
   * The numbers and lines are painted larger by as much as the zoom shrinks them. Above 100% `paint` is used instead.
   */
  const prepare = (dpr, zoom) => {
    const key = `${dpr}|${zoom}`;
    if (key === painted) return;
    painted = key;
    canvas.width = canvas.height = Math.ceil(size * dpr); // also clears it and resets its context
    g.scale(dpr, dpr);
    g.translate(size / 2, size / 2);
    g.fillStyle = theme.ring;
    g.beginPath();
    g.arc(0, 0, ro, 0, TAU);
    g.arc(0, 0, ri, 0, TAU, true);
    g.fill();
    paint(g, zoom);
  };

  /** The ring, centred, from angle `from` to `to`, as lines and text on `g`, without its base colour: sharp at whatever scale `g` has (AC4). */
  const paint = (g, zoom, from = 0, to = TAU) => {
    const small = Math.min(1, zoom);
    const [lo, hi] = [from - REACH, to + REACH];
    const inPart = (a) => {
      const off = Math.abs(a - (lo + hi) / 2) % TAU;
      return Math.min(off, TAU - off) <= (hi - lo) / 2;
    };
    g.lineWidth = 1.5 / small;
    g.strokeStyle = rgba(theme.ink, 0.5);
    for (const r of [ri, ro]) {
      g.beginPath();
      g.arc(0, 0, r, lo, hi);
      g.stroke();
    }
    g.strokeStyle = rgba(theme.ink, 0.35);
    g.beginPath();
    g.arc(0, 0, ro + 9, lo, hi);
    g.stroke();

    const large = Math.max(1, zoom);
    g.lineWidth = 2 / large; // more prominent ticks; US-9903: no wider or more curled on screen zoomed in, so they stand apart
    // US-9903 AC4: every number where a 12 px one has room along the ring, else every second
    const each = (TAU * (ro + 27)) / 36 >= 28 / small ? 40 : 80;
    // US-9903 AC4: every tick where they stand 1.2 px apart on screen, else every second or fourth (the longer ticks all stay)
    let next = 1;
    while (next < 4 && ((TAU * (ro + 9) * small) / 1440) * next < 1.2) next *= 2;
    for (let d = 0; d < 1440; d += next) {
      const a = (d / 1440) * TAU;
      if (!inPart(a)) continue;
      const len = d % 20 === 0 ? 12 : d % 4 === 0 ? 6 : 3;
      g.strokeStyle = rgba(theme.ink, d % 20 === 0 ? 0.8 : 0.5);
      g.beginPath();
      const x1 = Math.cos(a) * (ro + 9);
      const y1 = Math.sin(a) * (ro + 9);
      const x2 = Math.cos(a) * (ro + 9 + len);
      const y2 = Math.sin(a) * (ro + 9 + len);
      g.moveTo(x1, y1);
      // Curl each tick in a random direction so the ring feels alive.
      const curl = curls[d] / large;
      const cpX = x1 + Math.cos(a + Math.PI / 2) * curl;
      const cpY = y1 + Math.sin(a + Math.PI / 2) * curl;
      g.quadraticCurveTo(cpX, cpY, x2, y2);
      g.stroke();
      if (d % each === 0) {
        g.save();
        g.rotate(a);
        g.translate(ro + 21 + 6 / small, 0);
        g.rotate(Math.PI / 2);
        g.fillStyle = rgba(theme.ink, 0.45);
        g.font = `${NUMBER_PX / small}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(d / 4).padStart(3, '0'), 0, 0);
        g.restore();
      }
    }

    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `${cellPx}px ${FONT}`;
    // US-9903 AC6: real folders, small as a texture at 100% and read by zooming in
    const chars = Math.floor((x1 - x0 - 3) / (cellPx * 0.602)); // a monospace glyph is 0.602 of its size
    let cell = seed;
    for (const { a0, a1, folders } of layout.cells ?? []) {
      let line = 0; // each cell takes the next two folders
      for (let a = a0; a < a1 - step * 0.5; a += step) {
        cell++;
        const first = folders[line++ % folders.length];
        const second = folders[line++ % folders.length];
        if (!inPart(a + step / 2)) continue;
        const rnd = createRandom(cell);
        g.save();
        g.rotate(a + step / 2);
        const kind = folders.length ? rnd.next() : rnd.range(0.62, 1); // no folders: only the dots and barcodes
        // US-9903 AC6: as the file names, turned on the left half so none reads upside down
        const left = Math.cos(a + step / 2) < 0;
        if (left) g.rotate(Math.PI);
        const at = left ? -x1 : x0; // where the cell starts, reading rightwards
        g.fillStyle = shade(theme, rnd);
        g.fillRect(at, -hh, x1 - x0, hh * 2);
        if (kind < 0.62) {
          g.fillStyle = rgba(theme.ink, rnd.range(0.45, 0.85));
          g.fillText(pathEnd(first, chars), at + 2, -2.8);
          g.fillStyle = rgba(theme.ink, rnd.range(0.25, 0.5));
          if (second !== first) g.fillText(pathEnd(second, chars), at + 2, 2.9);
        } else if (kind < 0.85) {
          const cols = Math.floor((x1 - x0 - 6) / 4.6);
          for (let gx = 0; gx < cols; gx++) {
            for (let gy = 0; gy < 4; gy++) {
              if (rnd.chance(0.5)) {
                g.fillStyle = rgba(theme.ink, rnd.range(0.25, 0.8));
                g.fillRect(at + 3 + gx * 4.6, -5.4 + gy * 2.9, 2.3, 2.1);
              }
            }
          }
        } else {
          for (let bx = at + 3; bx < at + x1 - x0 - 3; bx += rnd.range(1.2, 3)) {
            g.fillStyle = rgba(theme.ink, rnd.range(0.15, 0.6));
            g.fillRect(bx, -4.5, rnd.range(0.5, 1.4), 9);
          }
        }
        g.restore();
      }
    }
    for (const s of layout.sectors) {
      if (!inPart(s.a0)) continue;
      g.save();
      g.rotate(s.a0 + 0.004);
      g.fillStyle = rgba(theme.ink, 0.9);
      g.fillRect(ri + 1, -0.6 / small, band - 2, 1.2 / small);
      g.restore();
    }
  };
  prepare(dpr, 1);

  const visible = (a) => geo.facing == null || Math.cos(a - geo.facing) > -0.1;

  return {
    step,
    prepare,
    paint,
    draw(ctx, rotation) {
      ctx.save();
      ctx.rotate(rotation);
      ctx.drawImage(canvas, -size / 2, -size / 2, size, size);
      ctx.restore();
    },
    pulse(ctx, t, tick, load) {
      const since = ((t % tick) + tick) % tick;
      const p = Math.exp(-since * 14) * (0.35 + 0.65 * load);
      ctx.strokeStyle = rgba(theme.ink, 0.15 + 0.6 * p);
      ctx.lineWidth = 1 + 2 * p;
      ctx.beginPath();
      if (geo.facing != null) ctx.arc(0, 0, ri - 2, geo.facing - 1.3, geo.facing + 1.3);
      else ctx.arc(0, 0, ri - 2, 0, TAU);
      ctx.stroke();
      const sweep = geo.facing != null ? geo.facing - 1.2 + ((t * 0.9) % 2.4) : (t * 0.9) % TAU;
      ctx.strokeStyle = rgba(theme.ink, 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ro + 9, sweep, sweep + 0.06);
      ctx.stroke();
      ctx.lineWidth = 1;
    },
    flash(ctx, angle, v, failed) {
      if (!visible(angle)) return;
      ctx.save();
      ctx.rotate(Math.round(angle / step) * step);
      ctx.fillStyle = failed ? rgba(theme.accent, 0.55 * v) : rgba(theme.ink, 0.35 * v);
      ctx.fillRect(x0, -hh, x1 - x0, hh * 2);
      ctx.restore();
    },
    alarm(ctx, sector, rotation, t, strength) {
      const v = (0.5 + 0.5 * Math.sin(t * 38)) * strength;
      const a0 = sector.a0 + rotation;
      const a1 = sector.a1 + rotation;
      ctx.strokeStyle = rgba(theme.accent, 0.25 + 0.6 * v);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, ri - 4, a0, a1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, ro + 3, a0, a1);
      ctx.stroke();
      ctx.fillStyle = rgba(theme.accent, 0.08 + 0.1 * v);
      ctx.beginPath();
      ctx.arc(0, 0, ro, a0, a1);
      ctx.arc(0, 0, ri, a1, a0, true);
      ctx.fill();
      ctx.lineWidth = 1;
    }
  };
}
