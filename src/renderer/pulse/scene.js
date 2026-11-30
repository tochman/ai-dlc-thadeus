// US-0418 FR1, FR2, FR3.4, FR7, FR8, FR9, NFR3: the adapter between the pulse store and the vendored pretty-events
// drawing code. The ring holds the folder sectors with a mark per file and the file names outside it; the agents are a
// cloud of words in the centre, sized by their touches in the last minute; every fresh touch sends an asteroid from its
// agent's word to its file (steps 10-14). It reads one LCARS theme from the CSS tokens.
import { drawCallouts } from './vendor/components/callouts.js';
import { eventAngle } from './vendor/components/exhaust.js';
import { layoutSectors } from './vendor/scene/layout.js';
import { TAU, wrap } from './vendor/core/math.js';
import { FONT, rgba } from './vendor/components/canvas.js';
import { createRandom } from './vendor/core/random.js';

const MIN = 60000;
const FADE = 10 * MIN; // FR7.1: a file mark fades out over 10 minutes
/** Room outside the ring's outer edge for the vendor scale: its ticks end at ro+21, its numbers sit at ro+24. */
export const LABEL_SPACE = 28;
/** US-0419: vertical projection of the scope ring, leaving its text upright in screen space. */
export const TILT = 0.62;
export const MAX_VIEW_TILT = 25;
/** US-0422 FR8: the ring opens slightly tilted so it reads as a space, inside the ±25° drag limits. */
export const DEFAULT_TILT = Object.freeze({ yaw: -5, pitch: 15 });

/** Clamp the two view angles to keep the ring readable. */
export function clampTilt(tilt = {}) {
  const clamp = (n) => Math.max(-MAX_VIEW_TILT, Math.min(MAX_VIEW_TILT, Number.isFinite(n) ? n : 0));
  return { yaw: clamp(tilt.yaw), pitch: clamp(tilt.pitch) };
}

/** Project a point on the ring plane with an orthographic two-axis tilt. */
export function projectTilt(x, y, tilt = {}) {
  const { yaw, pitch } = clampTilt(tilt);
  const yawRad = (yaw * Math.PI) / 180;
  const pitchRad = (pitch * Math.PI) / 180;
  const shearX = Math.sin(yawRad) * 0.35;
  const shearY = Math.sin(pitchRad) * 0.35;
  return [Math.cos(yawRad) * x + shearX * y, shearY * x + Math.cos(pitchRad) * y];
}

/** Invert projectTilt for hover and file hit-testing. */
export function unprojectTilt(x, y, tilt = {}) {
  const { yaw, pitch } = clampTilt(tilt);
  const yawRad = (yaw * Math.PI) / 180;
  const pitchRad = (pitch * Math.PI) / 180;
  const a = Math.cos(yawRad);
  const b = Math.sin(yawRad) * 0.35;
  const c = Math.sin(pitchRad) * 0.35;
  const d = Math.cos(pitchRad);
  const determinant = a * d - b * c;
  return [(d * x - b * y) / determinant, (a * y - c * x) / determinant];
}
const MARGIN = 4; // step 15: as small as it can be
const HUD_GAP = 12; // US-0423: the HUD panels' distance from the stage edges
const FADE_IN = 1500; // a word fades in over 1.5 s from its first touch
const WORD_LIFE = 4000; // and out over 4 s after its last
const LINK = 1500; // an asteroid flies for 1.5 s
const NAMES = 24; // the most file names drawn at once

/** FR5.2, FR7: the top folder of a file, "." for root files, "outside" for the outside mark. */
export function folderOf(file) {
  if (file.outside) return 'outside';
  const i = file.path.indexOf('/');
  return i < 0 ? '.' : file.path.slice(0, i);
}

const keyOf = (f) => (f.outside ? 'outside' : f.path);
const dirOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '.');

/** A stable small id from a string, for the vendored hash-based angles. */
function strHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % 100003;
  return h;
}

/** FR2, FR3.4, FR7: the whole scene for one snapshot. `name(agent)` gives an agent's shown name. */
export function buildScene(snapshot, { name }) {
  const word = new Map();
  const used = new Set();
  const agents = new Map();
  for (const a of snapshot.agents) {
    const base = name(a);
    // Step 11: every agent with no name shares the one word; two named alike are told apart by a number.
    if (a.label == null && used.has(base)) {
      word.set(a.id, base);
      continue;
    }
    let n = base;
    for (let i = 2; used.has(n); i++) n = `${base} ${i}`;
    used.add(n);
    word.set(a.id, n);
    agents.set(n, a);
  }
  const folders = [...new Set(snapshot.files.map(folderOf))].sort();
  const layout = layoutSectors([], folders);
  const fileLayout = { ...layout, producers: layout.consumers };

  const files = snapshot.files.map((f) => {
    // `sector` is the folder sector; the snapshot's own `folder: true` flag (a grouped mark, FR7.2) is kept as it is.
    const sector = folderOf(f);
    const id = strHash(keyOf(f));
    return { ...f, key: keyOf(f), sector, id, angle: eventAngle(fileLayout, sector, id) };
  });
  const byKey = new Map(files.map((f) => [f.key, f]));

  // One bundle per touch, from its agent's word to its file mark (a file merged into its folder mark, FR7.2, ends there).
  const bundles = [];
  const soft = [];
  for (const touch of snapshot.touches) {
    const file = byKey.get(keyOf(touch)) ?? (touch.path && byKey.get(dirOf(touch.path)));
    const w = word.get(touch.agent) ?? '?';
    // US-0422 FR6: the pulse carries no token events, so a touch with no file mark is the activity that makes a soft flash.
    if (!file) soft.push({ at: touch.at, key: `soft:${w}`, word: w, kind: touch.kind, soft: true });
    else bundles.push({ kind: touch.kind, failed: touch.kind === 'delete', t0: touch.at / 1000, at: touch.at, word: w, agent: touch.agent, a1: file.angle });
  }
  bundles.sort((x, y) => x.at - y.at);
  // US-0422 FR5: one flash candidate per touch, keyed by its file so one place flashes at most twice a second.
  const flashes = [...bundles.map((b) => ({ at: b.at, key: b.a1, word: b.word, kind: b.kind, a1: b.a1 })), ...soft].sort((x, y) => x.at - y.at);
  return { layout, fileLayout, agents, files, bundles, flashes };
}

/** Step 14: the words of the cloud: touches in the last minute per word, gone 4 s after the last one, in order of first touch. */
export function cloudWords(bundles, now) {
  const words = new Map();
  for (const b of bundles) {
    if (b.at > now || now - b.at >= MIN) continue;
    const w = words.get(b.word) ?? { name: b.word, n: 0, ids: [], first: b.at };
    w.n++;
    w.kind = b.kind;
    w.last = b.at;
    if (!w.ids.includes(b.agent)) w.ids.push(b.agent);
    words.set(b.word, w);
  }
  return [...words.values()]
    .filter((w) => now - w.last < WORD_LIFE)
    .map((w) => ({
      ...w,
      alpha: (1 - (now - w.last) / WORD_LIFE) * Math.min(1, (now - w.first) / FADE_IN),
      size: Math.min(18, 10 + 2 * w.n) // step 18: smaller centre labels
    }))
    .sort((x, y) => x.first - y.first);
}

/**
 * Step 14: the words on an Archimedean spiral from the centre, biggest first, none overlapping, all inside 0.7 x ri;
 * a word that finds no room is left out. `measure(text, size)` gives a word's width.
 * ponytail: re-placed every frame, so a word can hop when sizes change; keep last positions if that shows.
 */
export function placeCloud(words, ri, measure) {
  const limit = 0.7 * ri;
  const placed = [];
  for (const word of [...words].sort((a, b) => b.size - a.size)) {
    const w = measure(word.name, word.size);
    const h = word.size;
    for (let t = 0, r = 0; r <= limit; t += 0.15, r = 2 * t) {
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r * 0.7;
      if (Math.hypot(Math.abs(x) + w / 2, Math.abs(y) + h / 2) > limit) continue;
      if (placed.some((p) => Math.abs(p.x - x) * 2 < p.w + w && Math.abs(p.y - y) * 2 < p.h + h)) continue;
      placed.push({ ...word, x, y, w, h });
      break;
    }
  }
  return placed;
}

/**
 * Steps 10, 15, US-0063 FR4: a centred ring that fits a w x h canvas with its scale and a 4 px margin. The ring is
 * drawn squashed by TILT, so its height is (ro + scale) * TILT: it fills the tighter of the width and height / TILT.
 */
export function fitRing(w, h, hud = { w: 0, h: 0 }) {
  let outer = Math.min(w / 2 - MARGIN, (h / 2 - MARGIN) / TILT);
  // US-0423 FR6: when the ring reaches the bottom-corner HUD panels, it stops above the taller one plus 12 px.
  // ponytail: tests the ring's bounding box, not the ellipse, so a ring that only grazes a corner shrinks a little early.
  if (hud.h && outer > w / 2 - HUD_GAP - hud.w) outer = Math.min(outer, (h / 2 - hud.h - HUD_GAP) / TILT);
  const ri = Math.max(1, (outer - LABEL_SPACE) / 1.15);
  return { w, h, cx: w / 2, cy: h / 2, ri, ro: ri * 1.15, facing: null };
}

/** Step 11: the turn that sets a name along the ring at angle `a` so it never reads upside down or mirrored. */
export const labelTurn = (a) => (Math.sin(a) > 0 ? -Math.PI / 2 : Math.PI / 2);

/** The ring texture only changes when its sectors change. */
export const ringKey = (scene) => scene.layout.sectors.map((s) => `${s.kind}:${s.name}`).join('|');

/** FR8: what the pointer at (x, y), relative to the ring's centre, is over: a placed word, else a file, else nothing. */
export function hitTest(scene, x, y, ri, words = [], tilt = {}, view = NO_VIEW) {
  // US-0421 FR1.5: undo pan and tilt; words are placed in zoomed space, files on the unzoomed ring.
  [x, y] = unprojectTilt(x - view.pan.x, y - view.pan.y, tilt);
  const word = words.find((w) => Math.abs(x - w.x) <= w.w / 2 && Math.abs(y - w.y) <= w.h / 2);
  if (word) return { word };
  [x, y] = [x / view.zoom, y / view.zoom];
  const projectedY = y / TILT;
  const d = Math.hypot(x, projectedY);
  if (d < ri * 0.5 || d > ri * 1.4) return null;
  const a = wrap(Math.atan2(projectedY, x));
  let best = null;
  let gap = 0.04;
  for (const f of scene.files) {
    const g = Math.abs(wrap(f.angle - a + Math.PI) - Math.PI);
    if (g < gap) [best, gap] = [f, g];
  }
  return best ? { file: best } : null;
}

/** US-0421 FR1.4: the zoom limits and the unzoomed, centred view. */
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const NO_VIEW = Object.freeze({ zoom: 1, pan: Object.freeze({ x: 0, y: 0 }) });

/** US-0421 FR1.4: zoom kept within 1 to 4. */
export function clampZoom(zoom) {
  return Number.isFinite(zoom) ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)) : MIN_ZOOM;
}

/** US-0421 FR1.4: the ring centre stays inside the stage; at zoom 1 the ring sits centred again. */
export function clampPan(pan, geo, zoom) {
  if (zoom <= MIN_ZOOM) return { x: 0, y: 0 };
  const clamp = (n, max) => Math.max(-max, Math.min(max, n));
  return { x: clamp(pan.x, geo.w / 2), y: clamp(pan.y, geo.h / 2) };
}

/** US-0421 FR1.1: the pan that keeps the point under the pointer (relative to the stage centre) fixed while zooming. */
export function zoomAt(p, pan, zoom, next) {
  const k = next / zoom;
  return { x: p.x - (p.x - pan.x) * k, y: p.y - (p.y - pan.y) * k };
}

/** US-0421 FR1.5: a stage point (relative to the centre) back to unzoomed, unpanned ring space. Tilt is undone separately. */
export function screenToScene(x, y, view = NO_VIEW) {
  return [(x - view.pan.x) / view.zoom, (y - view.pan.y) / view.zoom];
}

/** True when a pointer lies on the ring band or its adjacent instrument ticks after undoing both projections. */
export function isOnRing(x, y, geo, tilt = {}, view = NO_VIEW) {
  const [localX, projectedY] = unprojectTilt(...screenToScene(x, y, view), tilt);
  const radius = Math.hypot(localX, projectedY / TILT);
  return radius >= geo.ri - 4 && radius <= geo.ro + 12;
}

/** FR9: touches in the last minute, files touched, the busiest agent and 15 one-minute bars by kind. */
export function readouts(snapshot, now, name) {
  const bars = Array.from({ length: 15 }, () => ({ read: 0, write: 0, delete: 0 }));
  let perMinute = 0;
  for (const t of snapshot.touches) {
    const ago = now - t.at;
    if (ago < MIN) perMinute++;
    const i = 14 - Math.floor(ago / MIN);
    if (i >= 0 && i < 15 && bars[i][t.kind] != null) bars[i][t.kind]++;
  }
  const top = snapshot.agents.reduce((b, a) => (a.count > (b?.count ?? 0) ? a : b), null);
  return { perMinute, files: snapshot.files.length, busiest: top ? name(top) : null, bars };
}

/** '#rrggbb' or '#rgb' to 'r,g,b'; anything else to '0,0,0'. */
function toRgb(value) {
  let h = String(value).trim().replace(/^#/, '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return '0,0,0';
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
}

/** NFR5, step 12: the LCARS theme from the CSS tokens: steel for read, amber for write, coral for delete. */
export function lcarsTheme(read) {
  const bg = toRgb(read('--bg'));
  const card = toRgb(read('--slate-1'));
  const base = {
    bg: rgba(bg, 1),
    hud: rgba(card, 1),
    panel: rgba(card, 1),
    ring: rgba(bg, 1),
    card: card.split(',').map(Number),
    ink: toRgb(read('--steel-text')),
    accent: toRgb(read('--coral')),
    tints: []
  };
  const kinds = { read: toRgb(read('--steel')), write: toRgb(read('--amber')), delete: toRgb(read('--coral')) };
  const trace = Object.fromEntries(['read', 'write', 'delete'].map((k) => [k, toRgb(read(traceStyle(k).token))])); // US-0421: the legend's colours
  return { base, kinds, trace, read: { ...base, ink: kinds.read }, write: { ...base, ink: kinds.write }, delete: { ...base, ink: kinds.delete } };
}

/** Step 12, FR7.1: one mark per file in the ring band, in its kind's colour (coral once deleted); a fresh one is larger and glows. */
export function drawMarks(ctx, files, now, geo, themes) {
  const r = (geo.ri + geo.ro) / 2;
  for (const f of files) {
    const age = Math.max(0, now - f.lastAt);
    if (age > FADE) continue;
    const fresh = 1 - age / FADE;
    ctx.shadowColor = rgba(colourOf(f, themes), 0.9);
    ctx.shadowBlur = 12 * fresh;
    ctx.fillStyle = rgba(colourOf(f, themes), 0.35 + 0.65 * fresh);
    ctx.beginPath();
    ctx.arc(Math.cos(f.angle) * r, Math.sin(f.angle) * r, 2.5 + 3 * fresh, 0, TAU);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

const colourOf = (x, themes) => (x.deleted || x.kind === 'delete' ? themes.base.accent : (themes.kinds?.[x.kind] ?? themes.base.ink));

/** A file's shown name: its base name, or `path/` for a folder mark, cut with '…' when wider than `band`. */
function fileLabel(ctx, f, band) {
  const label = f.folder ? `${f.path}/` : f.path.slice(f.path.lastIndexOf('/') + 1);
  if (ctx.measureText(label).width <= band) return label;
  // ponytail: a long name is cut to the band inside the ring; the hover tip shows it whole.
  let cut = label;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > band) cut = cut.slice(0, -1);
  return `${cut}…`;
}

/** Steps 14, 15: the latest file names at 11 px, along the radius just inside the ring (outside the word cloud), newest first and never upside down. */
function drawFileNames(ctx, files, now, geo, themes) {
  const recent = files.filter((f) => !f.outside && now - f.lastAt < FADE).sort((a, b) => b.lastAt - a.lastAt);
  ctx.font = `12px ${FONT}`; // US-0419: one step larger than the first pass
  ctx.textBaseline = 'middle';
  const edge = geo.ri - 6;
  const band = edge - 0.7 * geo.ri; // the word cloud keeps within 0.7·ri
  for (const f of recent.slice(0, NAMES)) {
    const x = Math.cos(f.angle) * edge;
    const y = Math.sin(f.angle) * edge * TILT;
    const screenAngle = Math.atan2(Math.sin(f.angle) * TILT, Math.cos(f.angle));
    const right = x >= 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(screenAngle + (right ? 0 : Math.PI));
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillStyle = rgba(colourOf(f, themes), 0.32 + 0.62 * (1 - (now - f.lastAt) / FADE));
    ctx.fillText(fileLabel(ctx, f, band), 0, 0);
    ctx.restore();
  }
}

/** Step 14: the cloud of agent words, each in the colour of its last touch, fading in and out. */
function drawWords(ctx, placed, themes) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const w of placed) {
    const rgb = colourOf(w, themes);
    ctx.font = `bold ${w.size}px ${FONT}`;
    ctx.shadowColor = rgba(rgb, 1);
    ctx.shadowBlur = 10 * w.alpha;
    ctx.fillStyle = rgba(rgb, w.alpha);
    ctx.fillText(w.name, w.x, w.y);
  }
  ctx.shadowBlur = 0;
}

/**
 * US-0419: the LCARS scope behind the ring. Range rings, a dashed crosshair and an outer bezel in the theme's steel,
 * faint enough to stay behind the data; it gives the body the shape of an instrument instead of empty space.
 */
function drawScope(ctx, geo, themes) {
  const ink = themes.base.ink;
  const { ri, ro } = geo;
  ctx.save();
  ctx.lineWidth = 1;
  for (const f of [0.4, 0.7]) {
    ctx.strokeStyle = rgba(ink, 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, ri * f, 0, TAU);
    ctx.stroke();
  }
  // A thin solid crosshair: filled strips keep the frame free of path lines, so a still frame draws none.
  const span = ro + 22;
  ctx.fillStyle = rgba(ink, 0.07);
  ctx.fillRect(-span, -0.5, span * 2, 1);
  ctx.fillRect(-0.5, -span, 1, span * 2);
  ctx.strokeStyle = rgba(ink, 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, ro + 2, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** US-0419: four corner brackets, in canvas coordinates, so the field reads as a display. */
function drawBrackets(ctx, geo, themes) {
  const ink = themes.base.ink;
  const m = 12;
  const arm = 26;
  const t = 2;
  ctx.save();
  ctx.fillStyle = rgba(ink, 0.18);
  for (const [x, y, dx, dy] of [
    [m, m, 1, 1],
    [geo.w - m, m, -1, 1],
    [m, geo.h - m, 1, -1],
    [geo.w - m, geo.h - m, -1, -1]
  ]) {
    ctx.fillRect(dx > 0 ? x : x - arm, y - (dy > 0 ? 0 : t), arm, t);
    ctx.fillRect(x - (dx > 0 ? 0 : t), dy > 0 ? y : y - arm, t, arm);
  }
  ctx.restore();
}

/** Motion only: a soft radar sweep turning inside the ring. */
function drawSweep(ctx, geo, themes, t) {
  const a = (t * 0.6) % TAU;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = rgba(themes.base.ink, 0.012 * (i + 1));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, geo.ri, a - 0.6 + i * 0.1, a);
    ctx.fill();
  }
}

/** The bend of the path from a word to the file at angle a1. */
const bend = (a1, ri) => [Math.cos(a1 - 0.5) * ri * 0.55, Math.sin(a1 - 0.5) * ri * 0.55];

/** US-0421 FR3.1, FR3.3: a pulse line's legend colour token, its dash pattern and its width, by kind. */
const TRACE_STYLES = {
  read: { token: '--steel-text', dash: [10, 6] },
  write: { token: '--text', dash: [18, 6] },
  delete: { token: '--coral', dash: [4, 4] }
};
export function traceStyle(kind) {
  return { ...(TRACE_STYLES[kind] ?? TRACE_STYLES.read), width: 2.5 };
}

/** US-0421 FR3.2: one bead run from the word to the file takes this long, then starts again. */
export const BEAD_MS = 1200;

/** US-0421 FR3.2: where the bead is on a trace (`from`, `ctrl`, `to` of its curve, started `at`) at `now`. */
export function beadPosition(trace, now) {
  const p = ((((now - trace.at) % BEAD_MS) + BEAD_MS) % BEAD_MS) / BEAD_MS;
  return at(trace.from, trace.ctrl, trace.to, p);
}

/**
 * Motion only (FR10): a line from each word to every file it touched in the last minute, fading with the word and the touch.
 * US-0063 FR9 and US-0421 FR3: about 2.5 px with a soft glow, coloured and dashed by kind as the legend shows; the
 * dashes flow out to the ring and a bead runs along each line.
 */
function drawTraces(ctx, scene, placed, geo, themes, now) {
  const byName = new Map(placed.map((w) => [w.name, w]));
  for (const b of scene.bundles) {
    const w = byName.get(b.word);
    if (!w || b.at > now || now - b.at >= MIN) continue;
    const style = traceStyle(b.deleted ? 'delete' : b.kind);
    const rgb = themes.trace?.[b.deleted ? 'delete' : b.kind] ?? colourOf(b, themes);
    const alpha = (0.45 + 0.4 * (1 - (now - b.at) / MIN)) * w.alpha;
    const ctrl = bend(b.a1, geo.ri);
    ctrl[1] *= TILT;
    const to = [Math.cos(b.a1) * geo.ri, Math.sin(b.a1) * geo.ri * TILT];
    ctx.lineWidth = style.width;
    ctx.setLineDash(style.dash);
    ctx.lineDashOffset = -(now / 40) % (style.dash[0] + style.dash[1]); // dashes move from the word to the file
    ctx.shadowColor = rgba(rgb, 0.8);
    ctx.shadowBlur = 6;
    ctx.strokeStyle = rgba(rgb, alpha);
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.quadraticCurveTo(ctrl[0], ctrl[1], to[0], to[1]);
    ctx.stroke();
    const [x, y] = beadPosition({ from: [w.x, w.y], ctrl, to, at: b.at }, now);
    ctx.shadowBlur = 10;
    ctx.fillStyle = rgba(rgb, Math.min(1, alpha + 0.3));
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, TAU);
    ctx.fill();
  }
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.shadowBlur = 0;
}

/** US-0422 NFR3: the most new flashes in any one second; the rest are dropped. */
export const FLASH_CAP = 8;
const FLASH_LIFE = 1000; // the core fades out over 1 s
const FORK_LIFE = 600; // the forks over 0.6 s
const SOFT_LIFE = 400; // a soft flash over 0.4 s
const FLASH_ALPHA = 0.8; // NFR3: capped, never a full white

/** US-0422 FR5: a seeded jagged bolt from `from` to `to` with 3 or 4 short forks; the same seed gives the same bolt. */
export function boltPath(seed, from, to) {
  const rnd = createRandom(seed);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const len = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / len, dx / len];
  const steps = 7;
  const core = [from];
  for (let i = 1; i < steps; i++) {
    const off = rnd.range(-0.12, 0.12) * len;
    core.push([from[0] + (dx * i) / steps + nx * off, from[1] + (dy * i) / steps + ny * off]);
  }
  core.push(to);
  const forks = [];
  for (let n = rnd.int(3, 4); n > 0; n--) {
    let p = core[rnd.int(1, steps - 1)];
    const turn = rnd.range(0.4, 0.9) * (rnd.chance(0.5) ? 1 : -1);
    const [fx, fy] = [Math.cos(turn) * dx - Math.sin(turn) * dy, Math.sin(turn) * dx + Math.cos(turn) * dy].map((v) => v / len);
    const fork = [p];
    for (let i = rnd.int(1, 2); i > 0; i--) {
      const step = rnd.range(0.06, 0.14) * len;
      p = [p[0] + fx * step + nx * rnd.range(-4, 4), p[1] + fy * step + ny * rnd.range(-4, 4)];
      fork.push(p);
    }
    forks.push(fork);
  }
  return { core, forks };
}

/**
 * US-0422 NFR3, NFR4: the flashes alive at `now` from the time-sorted candidates. Walking forwards from 2 s back, a
 * candidate is admitted while fewer than FLASH_CAP were admitted in the second before it and its place had fewer than 2,
 * so each frame makes the same choice and nothing is kept between frames.
 * ponytail: the 2 s look-back can differ from a full replay at its edge under a sustained storm; harmless for a flash.
 */
export function admitFlashes(events, now) {
  let start = events.length;
  while (start > 0 && events[start - 1].at >= now - 2 * FLASH_LIFE) start--;
  const admitted = [];
  for (let i = start; i < events.length && events[i].at <= now; i++) {
    const e = events[i];
    const recent = admitted.filter((a) => a.at > e.at - FLASH_LIFE);
    if (recent.length < FLASH_CAP && recent.filter((a) => a.key === e.key).length < 2) admitted.push(e);
  }
  return admitted.filter((e) => now - e.at < FLASH_LIFE);
}

/** US-0422 FR5, FR6: core and fork alpha of one flash at `now`; a soft flash is half as bright, short and has no forks. */
export function flashAlpha(flash, now) {
  const age = now - flash.at;
  const life = flash.soft ? SOFT_LIFE : FLASH_LIFE;
  if (age < 0 || age >= life) return { core: 0, forks: 0 };
  const core = (flash.soft ? FLASH_ALPHA / 2 : FLASH_ALPHA) * (1 - age / life);
  const forks = flash.soft || age >= FORK_LIFE ? 0 : FLASH_ALPHA * 0.75 * (1 - age / FORK_LIFE);
  return { core, forks };
}

const strokePath = (ctx, pts) => {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (const p of pts.slice(1)) ctx.lineTo(...p);
  ctx.stroke();
};

/** US-0422 FR5, FR6: each admitted flash as a bolt from its word to its file, or a short soft one beside the word. */
function drawFlashes(ctx, scene, placed, geo, themes, now) {
  const byName = new Map(placed.map((w) => [w.name, w]));
  ctx.lineJoin = 'round';
  for (const f of admitFlashes(scene.flashes ?? [], now)) {
    const w = byName.get(f.word);
    if (!w) continue;
    const { core, forks } = flashAlpha(f, now);
    const rgb = themes.trace?.[f.kind] ?? colourOf(f, themes);
    const seed = strHash(`${f.key}:${f.at}`);
    const to = f.soft ? [w.x + 24 * Math.cos(seed), w.y + 24 * Math.sin(seed) * TILT] : [Math.cos(f.a1) * geo.ri, Math.sin(f.a1) * geo.ri * TILT];
    const bolt = boltPath(seed, [w.x, w.y], to);
    ctx.shadowColor = rgba(rgb, core);
    ctx.shadowBlur = f.soft ? 4 : 12;
    ctx.strokeStyle = rgba(rgb, core);
    ctx.lineWidth = f.soft ? 1 : 2;
    strokePath(ctx, bolt.core);
    if (forks > 0) {
      ctx.strokeStyle = rgba(rgb, forks);
      ctx.lineWidth = 1;
      for (const fork of bolt.forks) strokePath(ctx, fork);
    }
  }
  ctx.shadowBlur = 0;
}

/** The point at p on the quadratic curve a-c-b. */
const at = (a, c, b, p) => [0, 1].map((i) => (1 - p) * (1 - p) * a[i] + 2 * (1 - p) * p * c[i] + p * p * b[i]);

/**
 * Step 14, motion only: every touch of the last 1.5 s as an asteroid flying from its word to its file. A faint trail
 * curves behind it, a glowing tail streams after it, and the small rock tumbles; the file's cell flashes as it lands.
 */
function drawAsteroids(ctx, scene, placed, ring, geo, themes, now) {
  const byName = new Map(placed.map((w) => [w.name, w]));
  for (const b of scene.bundles) {
    const age = now - b.at;
    const from = byName.get(b.word);
    if (!from || age < 0 || age > LINK) continue;
    const p = Math.min(1, age / LINK);
    const q = 1 - (1 - p) * (1 - p); // eases out as it nears the ring
    const rgb = colourOf(b, themes);
    const a = [from.x, from.y];
    const end = [Math.cos(b.a1) * geo.ri, Math.sin(b.a1) * geo.ri * TILT];
    const c = bend(b.a1, geo.ri);
    c[1] *= TILT;
    // The trail: the curve from the word up to the rock (de Casteljau split at q), fading as the flight ends.
    const head = at(a, c, end, q);
    ctx.strokeStyle = rgba(rgb, 0.25 * (1 - p));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(a[0] + (c[0] - a[0]) * q, a[1] + (c[1] - a[1]) * q, head[0], head[1]);
    ctx.stroke();
    // The tail: glowing dots behind the rock, smaller and dimmer further back.
    ctx.shadowColor = rgba(rgb, 1);
    for (let i = 1; i <= 5; i++) {
      const [x, y] = at(a, c, end, Math.max(0, q - i * 0.03));
      ctx.shadowBlur = 8;
      ctx.fillStyle = rgba(rgb, 0.5 * (1 - i / 6));
      ctx.beginPath();
      ctx.arc(x, y, 2.5 * (1 - i / 7), 0, TAU);
      ctx.fill();
    }
    // The rock: an irregular outline of curved segments around the head, turning as it flies.
    const spin = age / 150 + b.t0;
    const seed = strHash(`${b.at}${b.word}`);
    ctx.shadowBlur = 14;
    ctx.fillStyle = rgba(rgb, 1);
    ctx.beginPath();
    const corners = 6;
    const pt = (k) => {
      const r = 3 + ((seed >> (k % 12)) & 3) * 0.6;
      const ang = spin + (k / corners) * TAU;
      return [head[0] + Math.cos(ang) * r, head[1] + Math.sin(ang) * r];
    };
    const start = pt(0);
    ctx.moveTo(start[0], start[1]);
    for (let k = 1; k <= corners; k++) {
      const ctl = pt(k - 0.5);
      const next = pt(k % corners);
      ctx.quadraticCurveTo(ctl[0], ctl[1], next[0], next[1]);
    }
    ctx.fill();
    if (p > 0.8) {
      ctx.save();
      ctx.scale(geo.zoom ?? 1, geo.zoom ?? 1);
      ring.flash(ctx, b.a1, (p - 0.8) / 0.2, b.failed);
      ctx.restore();
    }
  }
  ctx.shadowBlur = 0;
}

/** US-0418 step 16: a long path broken after its slashes so each line fits `max`; a part with no slash stays whole. */
export function wrapPath(text, max, measure) {
  const lines = [];
  for (const part of String(text).split(/(?<=\/)/)) {
    if (lines.length && measure(lines.at(-1) + part) <= max) lines[lines.length - 1] += part;
    else lines.push(part);
  }
  return lines;
}

const TIP_WRAP = 220;

/**
 * One frame. `now` is in milliseconds; with motion off (NFR3) nothing flies or pulses and the cloud stands still.
 * Returns the placed words, for hit-testing.
 */
export function drawFrame(ctx, scene, ring, geo, themes, now, { motion, hover, tilt = {}, view = NO_VIEW } = {}) {
  const t = now / 1000;
  const brackets = geo;
  // US-0421 FR2: zoom moves and spreads the geometry only; text, marks and the callout keep their size on screen.
  geo = { ...geo, ri: geo.ri * view.zoom, ro: geo.ro * view.zoom, zoom: view.zoom };
  const measure = (s, size) => {
    ctx.font = `bold ${size}px ${FONT}`;
    return ctx.measureText(s).width;
  };
  const placed = placeCloud(cloudWords(scene.bundles, now), geo.ri, measure);
  ctx.save();
  ctx.fillStyle = themes.base.bg;
  ctx.fillRect(0, 0, geo.w, geo.h);
  drawBrackets(ctx, brackets, themes); // US-0419
  ctx.translate(geo.cx + view.pan.x, geo.cy + view.pan.y);
  const xAxis = projectTilt(1, 0, tilt);
  const yAxis = projectTilt(0, 1, tilt);
  ctx.save();
  ctx.transform(xAxis[0], xAxis[1], yAxis[0], yAxis[1], 0, 0);
  ctx.save();
  ctx.scale(1, TILT);
  drawScope(ctx, geo, themes); // US-0419
  ctx.shadowColor = rgba(themes.base.ink, 0.45);
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 12;
  ctx.save();
  ctx.scale(geo.zoom, geo.zoom);
  ring.draw(ctx, 0); // US-0419: projected into an ellipse, with a soft instrument shadow for depth
  ctx.restore();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  drawMarks(ctx, scene.files, now, geo, themes);
  ctx.restore();
  if (motion) {
    ctx.save();
    ctx.scale(1, TILT);
    drawSweep(ctx, geo, themes, t);
    ctx.scale(geo.zoom, geo.zoom);
    ring.pulse(ctx, t, 1, Math.min(1, scene.bundles.filter((b) => b.at <= now && now - b.at < MIN).length / 30));
    ctx.restore();
  }
  drawFileNames(ctx, scene.files, now, geo, themes);
  if (motion) drawTraces(ctx, scene, placed, geo, themes, now);
  drawWords(ctx, placed, themes);
  if (motion) drawAsteroids(ctx, scene, placed, ring, geo, themes, now);
  if (motion) drawFlashes(ctx, scene, placed, geo, themes, now); // US-0422 FR9, FR10: none under reduced motion
  ctx.restore();
  if (hover) {
    const anchorAt = hover.at ?? [Math.cos(hover.angle) * geo.ri, Math.sin(hover.angle) * geo.ri * TILT];
    const anchor = projectTilt(...anchorAt, tilt);
    const out = anchor[0] >= 0;
    const box = [anchor[0] + (out ? 1 : -1) * (geo.ro - geo.ri + 40), anchor[1] - 20];
    const callout = { t0: t - 1, t1: t + 1, alert: hover.alert, title: wrapPath(hover.title, TIP_WRAP, (l) => measure(l, 7.5)), lines: hover.lines };
    drawCallouts(ctx, [callout], t, () => ({ anchor, box, right: !out }), themes.base);
  }
  ctx.restore();
  return placed;
}
