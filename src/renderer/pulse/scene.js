// US-0418 FR1, FR2, FR3.4, FR7, FR8, FR9, NFR3: the adapter between the pulse store and the vendored pretty-events
// drawing code. The ring holds the folder sectors with a mark per file and the file names outside it; the agents are a
// cloud of words in the centre, sized by their touches in the last minute; every fresh touch sends an asteroid from its
// agent's word to its file (steps 10-14). It reads one LCARS theme from the CSS tokens.
// US-0424 FR2.1-FR2.3, FR4, FR5, FR6.1, FR7.1, NFR3: one perspective projection places the ring, the marks, the words and
// the callout anchor; every word-to-file link is a flickering lightning bolt (at most 3 shapes a second, core alpha <= 0.8).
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
export const MAX_VIEW_TILT = 25;
/** US-0422 FR8: the ring opens slightly tilted so it reads as a space, inside the ±25° drag limits. */
export const DEFAULT_TILT = Object.freeze({ yaw: -5, pitch: 15 });

/** Clamp the two view angles to keep the ring readable. */
export function clampTilt(tilt = {}) {
  const clamp = (n) => Math.max(-MAX_VIEW_TILT, Math.min(MAX_VIEW_TILT, Number.isFinite(n) ? n : 0));
  return { yaw: clamp(tilt.yaw), pitch: clamp(tilt.pitch) };
}

/**
 * US-0424 FR2.1, FR2.3: project a point on the ring plane through a perspective camera. The plane turns by `pitch`
 * about the screen's x axis and by `yaw` about its y axis, then divides by depth; the camera sits `d` away (the scene
 * uses 3 x the ring radius). Returns [u, v, scale]: positive pitch brings y > 0 near, positive yaw brings x > 0 near,
 * and `scale` > 1 marks a near point, for sizing text and marks. A flat tilt gives the point back unchanged.
 */
export function projectTilt(x, y, tilt = {}, d = 600) {
  const { yaw, pitch } = clampTilt(tilt);
  if (!yaw && !pitch) return [x, y, 1];
  const [e1, e2] = basis(pitch, yaw);
  const z = x * e1[2] + y * e2[2];
  const s = d / (d + z);
  return [(x * e1[0] + y * e2[0]) * s, (x * e1[1] + y * e2[1]) * s, s];
}

/** US-0424 FR6.1: invert projectTilt by meeting the pointer's ray with the ring plane (Cramer's rule on two lines). */
export function unprojectTilt(u, v, tilt = {}, d = 600) {
  const { yaw, pitch } = clampTilt(tilt);
  if (!yaw && !pitch) return [u, v];
  const [e1, e2] = basis(pitch, yaw);
  const [a, b, c, k] = [d * e1[0] - u * e1[2], d * e2[0] - u * e2[2], d * e1[1] - v * e1[2], d * e2[1] - v * e2[2]];
  const det = a * k - b * c;
  return [(u * d * k - b * v * d) / det, (a * v * d - u * d * c) / det];
}

/** The ring plane's two axes in camera space after pitch then yaw (degrees). */
function basis(pitch, yaw) {
  const [p, q] = [(pitch * Math.PI) / 180, (yaw * Math.PI) / 180];
  return [
    [Math.cos(q), 0, -Math.sin(q)],
    [-Math.sin(p) * Math.sin(q), Math.cos(p), -Math.sin(p) * Math.cos(q)]
  ];
}

/** The flat projection: a ring-plane point as it is, at depth scale 1. */
const FLAT = (x, y) => [x, y, 1];
/** A plane point [x, y] through the projection `P`, on screen, without its scale. */
const xy = (P, p) => P(p[0], p[1]).slice(0, 2);

/** The affine map that takes the plane triangle `p` exactly onto the screen triangle `q`, as ctx.transform arguments. */
function triangleAffine(p, q) {
  const [x1, y1, x2, y2] = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[2][0] - p[0][0], p[2][1] - p[0][1]];
  const [u1, v1, u2, v2] = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[2][0] - q[0][0], q[2][1] - q[0][1]];
  const det = x1 * y2 - x2 * y1;
  const [a, b, c, d] = [(u1 * y2 - u2 * y1) / det, (v1 * y2 - v2 * y1) / det, (u2 * x1 - u1 * x2) / det, (v2 * x1 - v1 * x2) / det];
  return [a, b, c, d, q[0][0] - a * p[0][0] - c * p[0][1], q[0][1] - b * p[0][0] - d * p[0][1]];
}

/** US-0424 FR2.2: the projection's local affine at plane point (x, y), so a small vendor drawing there follows it. */
function localAffine(ctx, P, x, y) {
  const p = [
    [x, y],
    [x + 1, y],
    [x, y + 1]
  ];
  ctx.transform(
    ...triangleAffine(
      p,
      p.map((pt) => xy(P, pt))
    )
  );
}

/** Points on the circle of radius r from a0 to a1, about one per 1/64 of a turn. */
function circlePts(r, a0 = 0, a1 = TAU) {
  const n = Math.max(2, Math.ceil((64 * (a1 - a0)) / TAU));
  return Array.from({ length: n + 1 }, (_, i) => [Math.cos(a0 + ((a1 - a0) * i) / n) * r, Math.sin(a0 + ((a1 - a0) * i) / n) * r]);
}

/** A closed path through plane points, projected by `P`. */
function polygon(ctx, P, pts) {
  ctx.beginPath();
  pts.forEach((pt, i) => (i ? ctx.lineTo(...xy(P, pt)) : ctx.moveTo(...xy(P, pt))));
  ctx.closePath();
}

/** US-0424 FR2.2: a filled band w wide around radius r (a0 to a1), so a ring line bends with the projection. */
function band(ctx, P, r, w, a0 = 0, a1 = TAU) {
  polygon(ctx, P, [...circlePts(r + w / 2, a0, a1), ...circlePts(r - w / 2, a0, a1).reverse()]);
  ctx.fill();
}
const MARGIN = 4; // step 15: as small as it can be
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

/**
 * US-0425 FR5: text safe to draw in the scene: no emoji (pictographs, variation selectors, joiners) and no markdown
 * fragment (`*`, `^`, `\`, `|`, `#`, backticks), trimmed. An empty result means the word is not drawn.
 */
export const cleanWord = (s) =>
  String(s ?? '')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D|[*^\\|#`]/gu, '')
    .trim();

/** FR2, FR3.4, FR7: the whole scene for one snapshot. `name(agent)` gives an agent's shown name. */
export function buildScene(snapshot, { name }) {
  const word = new Map();
  const used = new Set();
  const agents = new Map();
  for (const a of snapshot.agents) {
    const base = cleanWord(name(a)); // US-0425 FR5: bolts and words look each other up by this clean name
    // Step 11: every agent with no name shares the one word; two named alike are told apart by a number.
    if ((a.label == null || !base) && used.has(base)) {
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
    const name = cleanWord(b.word); // US-0425 FR5: drawWords only ever gets clean text
    if (!name || b.at > now || now - b.at >= MIN) continue;
    const w = words.get(name) ?? { name, n: 0, ids: [], first: b.at };
    w.n++;
    w.kind = b.kind;
    w.last = b.at;
    if (!w.ids.includes(b.agent)) w.ids.push(b.agent);
    words.set(name, w);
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

const PAD = 4; // US-0425 FR6: the least gap between two words

/**
 * Step 14, US-0425 FR6: the words on an Archimedean spiral from the centre, biggest first, at least PAD apart, all inside
 * 0.7 x ri and inside `bounds` ({x0, y0, x1, y1} around the centre) when given; a word that finds no room is left out.
 * `measure(text, size)` gives a word's width.
 * ponytail: re-placed every frame, so a word can hop when sizes change; keep last positions if that shows.
 */
export function placeCloud(words, ri, measure, bounds) {
  const limit = 0.7 * ri;
  const placed = [];
  for (const word of [...words].sort((a, b) => b.size - a.size)) {
    const w = measure(word.name, word.size);
    const h = word.size;
    for (let t = 0, r = 0; r <= limit; t += 0.15, r = 2 * t) {
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r * 0.7;
      if (Math.hypot(Math.abs(x) + w / 2, Math.abs(y) + h / 2) > limit) continue;
      if (bounds && (x - w / 2 < bounds.x0 || x + w / 2 > bounds.x1 || y - h / 2 < bounds.y0 || y + h / 2 > bounds.y1)) continue;
      if (placed.some((p) => Math.abs(p.x - x) * 2 < p.w + w + 2 * PAD && Math.abs(p.y - y) * 2 < p.h + h + 2 * PAD)) continue;
      placed.push({ ...word, x, y, w, h });
      break;
    }
  }
  return placed;
}

/**
 * Steps 10, 15, US-0063 FR4, US-0424 FR1.2: a centred ring that fits a w x h canvas with its scale and a 4 px margin.
 * Flat (pitch 0) it fills min(w, h); the legend and bars live in the LCARS elbow, so nothing on the stage shrinks it.
 */
export function fitRing(w, h) {
  const outer = Math.min(w / 2 - MARGIN, h / 2 - MARGIN);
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
  [x, y] = unprojectTilt(x - view.pan.x, y - view.pan.y, tilt, 3 * ri * view.zoom);
  const word = words.find((w) => Math.abs(x - w.x) <= w.w / 2 && Math.abs(y - w.y) <= w.h / 2);
  if (word) return { word };
  [x, y] = [x / view.zoom, y / view.zoom];
  const d = Math.hypot(x, y);
  if (d < ri * 0.5 || d > ri * 1.4) return null;
  const a = wrap(Math.atan2(y, x));
  let best = null;
  let gap = 0.04;
  for (const f of scene.files) {
    const g = Math.abs(wrap(f.angle - a + Math.PI) - Math.PI);
    if (g < gap) [best, gap] = [f, g];
  }
  return best ? { file: best } : null;
}

/** US-0421 FR1.4, US-0425 FR9: the zoom limits (out to 50%) and the unzoomed, centred view. */
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;
export const NO_VIEW = Object.freeze({ zoom: 1, pan: Object.freeze({ x: 0, y: 0 }) });

/** US-0421 FR1.4, US-0425 FR9: zoom kept within 0.5 to 4; a bad value falls back to 100%. */
export function clampZoom(zoom) {
  return Number.isFinite(zoom) ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)) : 1;
}

/** US-0421 FR1.4, US-0073: the ring centre stays inside the stage, at every zoom (1:1 included). */
export function clampPan(pan, geo) {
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
  const radius = Math.hypot(...unprojectTilt(...screenToScene(x, y, view), tilt, 3 * geo.ri));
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

/** US-0421 FR3.1: the legend colour token of each kind of link. */
const LEGEND_TOKENS = { read: '--steel-text', write: '--text', delete: '--coral' };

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
  const trace = Object.fromEntries(Object.entries(LEGEND_TOKENS).map(([k, token]) => [k, toRgb(read(token))])); // US-0421: the legend's colours
  return { base, kinds, trace, read: { ...base, ink: kinds.read }, write: { ...base, ink: kinds.write }, delete: { ...base, ink: kinds.delete } };
}

/** Step 12, FR7.1: one mark per file in the ring band, in its kind's colour (coral once deleted); a fresh one is larger and glows. */
export function drawMarks(ctx, files, now, geo, themes, P = FLAT) {
  const r = (geo.ri + geo.ro) / 2;
  for (const f of files) {
    const age = Math.max(0, now - f.lastAt);
    if (age > FADE) continue;
    const fresh = 1 - age / FADE;
    ctx.shadowColor = rgba(colourOf(f, themes), 0.9);
    ctx.shadowBlur = 12 * fresh;
    ctx.fillStyle = rgba(colourOf(f, themes), 0.35 + 0.65 * fresh);
    const [x, y, s] = P(Math.cos(f.angle) * r, Math.sin(f.angle) * r); // US-0424 FR2.2: a near mark is larger
    ctx.beginPath();
    ctx.arc(x, y, (2.5 + 3 * fresh) * s, 0, TAU);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

const colourOf = (x, themes) => (x.deleted || x.kind === 'delete' ? themes.base.accent : (themes.kinds?.[x.kind] ?? themes.base.ink));

/** A file's shown name: its base name, or `path/` for a folder mark, cut with '…' when wider than `band`. */
function fileLabel(ctx, f, band) {
  const label = cleanWord(f.folder ? `${f.path}/` : f.path.slice(f.path.lastIndexOf('/') + 1)); // US-0425 FR5
  if (ctx.measureText(label).width <= band) return label;
  // ponytail: a long name is cut to the band inside the ring; the hover tip shows it whole.
  let cut = label;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > band) cut = cut.slice(0, -1);
  return `${cut}…`;
}

/** Steps 14, 15: the latest file names at 11 px, along the radius just inside the ring (outside the word cloud), newest first and never upside down. */
function drawFileNames(ctx, files, now, geo, themes, P) {
  const recent = files.filter((f) => !f.outside && now - f.lastAt < FADE).sort((a, b) => b.lastAt - a.lastAt);
  ctx.font = `12px ${FONT}`; // US-0419: one step larger than the first pass
  ctx.textBaseline = 'middle';
  const edge = geo.ri - 6;
  const band = edge - 0.7 * geo.ri; // the word cloud keeps within 0.7·ri
  for (const f of recent.slice(0, NAMES)) {
    // US-0424 FR2.2: placed and turned along the projected radius, sized by its depth.
    const [x, y, s] = P(Math.cos(f.angle) * edge, Math.sin(f.angle) * edge);
    const [ix, iy] = P(Math.cos(f.angle) * (edge - 10), Math.sin(f.angle) * (edge - 10));
    const screenAngle = Math.atan2(y - iy, x - ix);
    const right = Math.cos(screenAngle) >= 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(screenAngle + (right ? 0 : Math.PI));
    ctx.scale(s, s);
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillStyle = rgba(colourOf(f, themes), 0.32 + 0.62 * (1 - (now - f.lastAt) / FADE));
    ctx.fillText(fileLabel(ctx, f, band), 0, 0);
    ctx.restore();
  }
}

/** Step 14: the cloud of agent words, each in the colour of its last touch, fading in and out. */
function drawWords(ctx, placed, themes, P) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const w of placed) {
    const rgb = colourOf(w, themes);
    const [x, y, s] = P(w.x, w.y); // US-0424 FR2.2: a near word is larger
    ctx.font = `bold ${w.size * s}px ${FONT}`;
    ctx.shadowColor = rgba(rgb, 1);
    ctx.shadowBlur = 10 * w.alpha;
    ctx.fillStyle = rgba(rgb, w.alpha);
    ctx.fillText(w.name, x, y);
  }
  ctx.shadowBlur = 0;
}

/**
 * US-0419: the LCARS scope behind the ring. Range rings, a dashed crosshair and an outer bezel in the theme's steel,
 * faint enough to stay behind the data; it gives the body the shape of an instrument instead of empty space.
 */
function drawScope(ctx, geo, themes, P) {
  const ink = themes.base.ink;
  const { ri, ro } = geo;
  ctx.save();
  // US-0424 FR2.2: filled bands and strips through the projection keep the frame free of stroked path lines.
  ctx.fillStyle = rgba(ink, 0.09);
  for (const f of [0.4, 0.7]) band(ctx, P, ri * f, 1);
  const span = ro + 22;
  ctx.fillStyle = rgba(ink, 0.07);
  for (const [w, h] of [
    [span, 0.5],
    [0.5, span]
  ]) {
    polygon(ctx, P, [
      [-w, -h],
      [w, -h],
      [w, h],
      [-w, h]
    ]);
    ctx.fill();
  }
  ctx.fillStyle = rgba(ink, 0.14);
  band(ctx, P, ro + 2, 1);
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
function drawSweep(ctx, geo, themes, t, P) {
  const a = (t * 0.6) % TAU;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = rgba(themes.base.ink, 0.012 * (i + 1));
    polygon(ctx, P, [[0, 0], ...circlePts(geo.ri, a - 0.6 + i * 0.1, a)]);
    ctx.fill();
  }
}

/** Motion only: the vendor ring's pulse (ring.js `pulse`, once a second), drawn as bands so it bends with the projection. */
function drawPulse(ctx, geo, themes, t, load, P) {
  const z = geo.zoom;
  const p = Math.exp(-(((t % 1) + 1) % 1) * 14) * (0.35 + 0.65 * load);
  ctx.fillStyle = rgba(themes.base.ink, 0.15 + 0.6 * p);
  band(ctx, P, geo.ri - 2 * z, (1 + 2 * p) * z);
  const sweep = (t * 0.9) % TAU;
  ctx.fillStyle = rgba(themes.base.ink, 0.9);
  band(ctx, P, geo.ro + 9 * z, 2 * z, sweep, sweep + 0.06);
}

const WEDGES = 48;

/**
 * US-0424 FR2.1, FR2.2: the ring texture through the perspective projection, with a soft instrument shadow. Flat, it is
 * stamped once; tilted, each of WEDGES wedges is cut into two bands of two triangles, and each triangle is stamped
 * through the affine map that takes it exactly onto its projected corners.
 * ponytail: 192 clipped stamps per tilted frame; fewer WEDGES, or a projected texture cached per tilt, if a frame runs slow.
 */
function drawRing(ctx, ring, geo, themes, P, flat) {
  const z = geo.zoom;
  ctx.save();
  ctx.shadowColor = rgba(themes.base.ink, 0.45);
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 12;
  if (flat) {
    ctx.scale(z, z);
    ring.draw(ctx, 0);
    ctx.restore();
    return;
  }
  ctx.fillStyle = themes.base.ring;
  band(ctx, P, (geo.ri + geo.ro) / 2, geo.ro - geo.ri);
  ctx.restore();
  const radii = [geo.ri - 2 * z, geo.ro, geo.ro + 40 * z];
  const pt = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  for (let k = 0; k < WEDGES; k++) {
    const [a0, a1] = [(k * TAU) / WEDGES, ((k + 1) * TAU) / WEDGES];
    for (let j = 0; j < 2; j++) {
      const [r0, r1] = [radii[j], radii[j + 1]];
      stampTriangle(ctx, ring, z, [pt(r0, a0), pt(r1, a0), pt(r1, a1)], P);
      stampTriangle(ctx, ring, z, [pt(r0, a0), pt(r1, a1), pt(r0, a1)], P);
    }
  }
}

/** One triangle of the ring texture, clipped 1 px wide of its edges so neighbours meet without a seam. */
function stampTriangle(ctx, ring, z, tri, P) {
  const [cx, cy] = [0, 1].map((i) => (tri[0][i] + tri[1][i] + tri[2][i]) / 3);
  const grown = tri.map(([x, y]) => {
    const d = Math.hypot(x - cx, y - cy) || 1;
    return [x + (x - cx) / d, y + (y - cy) / d];
  });
  ctx.save();
  ctx.transform(
    ...triangleAffine(
      tri,
      tri.map((p) => xy(P, p))
    )
  );
  ctx.beginPath();
  ctx.moveTo(...grown[0]);
  ctx.lineTo(...grown[1]);
  ctx.lineTo(...grown[2]);
  ctx.closePath();
  ctx.clip();
  ctx.scale(z, z);
  ring.draw(ctx, 0);
  ctx.restore();
}

/** The bend of the path from a word to the file at angle a1. */
const bend = (a1, ri) => [Math.cos(a1 - 0.5) * ri * 0.55, Math.sin(a1 - 0.5) * ri * 0.55];

/** US-0422 NFR3: the most new flashes in any one second; the rest are dropped. */
export const FLASH_CAP = 8;
const FLASH_LIFE = 1000; // the core fades out over 1 s
const FORK_LIFE = 600; // the forks over 0.6 s
const SOFT_LIFE = 400; // a soft flash over 0.4 s
const FLASH_ALPHA = 0.8; // NFR3: capped, never a full white

/** US-0425 FR1.1: a value in -1..1 for the integer lattice point i of one seed. */
function lattice(seed, i) {
  let h = Math.imul(i, 374761393) ^ Math.imul(seed, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
}

/** US-0425 FR1.1, FR1.2: smooth value noise in -1..1 with 3 octaves (fbm); continuous in x, so the shape drifts, never jumps. */
function fbm(seed, x) {
  let sum = 0;
  for (let k = 0, amp = 1, f = 1; k < 3; k++, amp /= 2, f *= 2) {
    const i = Math.floor(x * f);
    const u = x * f - i;
    sum += amp * (lattice(seed + k, i) + (lattice(seed + k, i + 1) - lattice(seed + k, i)) * u * u * (3 - 2 * u));
  }
  return sum / 1.75;
}

const BOLT_POINTS = 28; // US-0425 FR1.1: 24 to 32 samples
const BOLT_BEND = 0.09; // the widest sideways offset, as a share of the bolt's length
const BOLT_DRIFT = 0.7; // noise units per second the shape drifts by

/**
 * US-0422 FR5, US-0425 FR1.1, FR1.2: a bolt from `from` to `to` at `time` (seconds), sampled at 28 points and bent
 * sideways by fbm noise tapered by sin(πt), so it ends exactly on both anchors; it has 3 or 4 short forks. The same seed
 * and time give the same bolt, and a nearby time a nearby shape.
 */
export function boltPath(seed, from, to, time = 0) {
  const rnd = createRandom(seed);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const len = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / len, dx / len];
  const last = BOLT_POINTS - 1;
  const core = [from];
  for (let i = 1; i < last; i++) {
    const t = i / last;
    const off = fbm(seed, t * 3 + time * BOLT_DRIFT) * Math.sin(Math.PI * t) * BOLT_BEND * len;
    core.push([from[0] + dx * t + nx * off, from[1] + dy * t + ny * off]);
  }
  core.push(to);
  const forks = [];
  for (let n = rnd.int(3, 4); n > 0; n--) {
    let p = core[rnd.int(4, last - 4)];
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

/** US-0425 FR1.1: a smooth path through `pts`: a quadratic curve through each point to the midpoint of the next. */
const strokePath = (ctx, pts) => {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  ctx.lineTo(...pts.at(-1));
  ctx.stroke();
};

/** US-0425 FR2: a colour mixed `k` of the way towards white, for the hot core of a bolt. */
const towardWhite = (rgb, k) =>
  rgb
    .split(',')
    .map((v) => Math.round(+v + (255 - v) * k))
    .join(',');

/**
 * US-0424 FR4.3, US-0425 FR2, NFR1: one bolt as layered additive light: a wide faint halo, a mid stroke and a thin
 * near-white core, then thinner forks. No shadowBlur (costly and smeary) and no alpha above the `core` given (<= 0.8).
 */
export function strokeBolt(ctx, bolt, rgb, { core, forks = 0, width, glow }) {
  ctx.globalCompositeOperation = 'lighter';
  for (const [lineWidth, alpha, colour] of [
    [glow, core * 0.12, rgb],
    [width + 1, core * 0.35, rgb],
    [Math.max(1, width * 0.5), core, towardWhite(rgb, 0.7)]
  ]) {
    ctx.strokeStyle = rgba(colour, alpha);
    ctx.lineWidth = lineWidth;
    strokePath(ctx, bolt.core);
  }
  if (forks > 0) {
    ctx.strokeStyle = rgba(rgb, forks);
    ctx.lineWidth = Math.max(0.5, width * 0.3);
    for (const fork of bolt.forks) strokePath(ctx, fork);
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** US-0424 FR2.2: a bolt's plane points (core and forks) through the projection `P`. */
const liftBolt = (P, bolt) => ({ ...bolt, core: bolt.core.map((p) => xy(P, p)), forks: bolt.forks.map((f) => f.map((p) => xy(P, p))) });

/** US-0422 FR5, FR6: each admitted flash as a bolt from its word to its file, or a short soft one beside the word. */
function drawFlashes(ctx, scene, placed, geo, themes, now, P) {
  const byName = new Map(placed.map((w) => [w.name, w]));
  ctx.lineJoin = 'round';
  for (const f of admitFlashes(scene.flashes ?? [], now)) {
    const w = byName.get(f.word);
    if (!w) continue;
    const { core, forks } = flashAlpha(f, now);
    const rgb = themes.trace?.[f.kind] ?? colourOf(f, themes);
    const seed = strHash(`${f.key}:${f.at}`);
    const to = f.soft ? [w.x + 24 * Math.cos(seed), w.y + 24 * Math.sin(seed)] : [Math.cos(f.a1) * geo.ri, Math.sin(f.a1) * geo.ri];
    strokeBolt(ctx, liftBolt(P, boltPath(seed, [w.x, w.y], to, now / 1000)), rgb, { core, forks, width: f.soft ? 1 : 2, glow: f.soft ? 4 : 10 });
  }
}

/**
 * US-0424 FR4.2, FR7.1, US-0425 FR1.2, FR3: the bolt of one link (`key`, `from`, `to`) at `now`. The link seeds the path
 * and a brightness `waver` (0.7 to 1); both drift continuously with time. With motion off time stands at 0, so the bolt is
 * a still, steady glow.
 */
export function linkBolt(link, now, motion) {
  const seed = strHash(link.key);
  const time = motion ? now / 1000 : 0;
  return { ...boltPath(seed, link.from, link.to, time), waver: motion ? 0.85 + 0.15 * fbm(seed + 7, time * 3) : 1 };
}

const FILE_KINDS = new Set(['read', 'write', 'delete']);

/** US-0424 FR5.2, NFR3, US-0425 FR2: file actions are thicker, brighter and glow more than token use and other activity; alpha <= 0.8. */
export function boltStyle(kind) {
  return FILE_KINDS.has(kind) ? { width: 2.5, alpha: FLASH_ALPHA, glow: 10 } : { width: 1.5, alpha: 0.5, glow: 8 };
}

/**
 * US-0425 FR4: where bolt `index` of `count` from a placed word towards `to` starts: on the edge of the word's box
 * (an ellipse 4 px outside it), facing its target and fanned out by index, so bolts never pile up in one point.
 */
export function hubStart(word, to, index, count) {
  const a = Math.atan2(to[1] - word.y, to[0] - word.x) + (index - (count - 1) / 2) * 0.25;
  return [word.x + Math.cos(a) * (word.w / 2 + 4), word.y + Math.sin(a) * (word.h / 2 + 4)];
}

/**
 * US-0424 FR4.1, FR4.2, FR5, FR7.1 (was the trace lines), US-0425 FR4, NFR1: one bolt from each word to every file it
 * touched in the last minute (the latest touch per file), at most FLASH_CAP in all, in the legend colour of its kind,
 * fading with the word and the touch. Under reduced motion it stands still.
 */
function drawLinks(ctx, scene, placed, geo, themes, now, motion, P) {
  const byName = new Map(placed.map((w) => [w.name, w]));
  const latest = new Map();
  for (const b of scene.bundles) {
    if (!byName.has(b.word) || b.at > now || now - b.at >= MIN) continue;
    const key = `${b.word}:${b.a1}`;
    if (!(latest.get(key)?.at >= b.at)) latest.set(key, b);
  }
  const links = [...latest].sort((x, y) => y[1].at - x[1].at).slice(0, FLASH_CAP);
  const perWord = Object.groupBy(links, ([, b]) => b.word);
  ctx.lineJoin = 'round';
  for (const [key, b] of links) {
    const w = byName.get(b.word);
    const style = boltStyle(b.kind);
    const rgb = themes.trace?.[b.kind] ?? colourOf(b, themes);
    const to = [Math.cos(b.a1) * geo.ri, Math.sin(b.a1) * geo.ri];
    const mine = perWord[b.word];
    const bolt = linkBolt(
      {
        key,
        from: hubStart(
          w,
          to,
          mine.findIndex(([k]) => k === key),
          mine.length
        ),
        to
      },
      now,
      motion
    );
    const core = style.alpha * bolt.waver * (0.55 + 0.45 * (1 - (now - b.at) / MIN)) * w.alpha;
    strokeBolt(ctx, liftBolt(P, bolt), rgb, { core, forks: core / 2, width: style.width, glow: style.glow });
  }
}

/** The point at p on the quadratic curve a-c-b. */
const at = (a, c, b, p) => [0, 1].map((i) => (1 - p) * (1 - p) * a[i] + 2 * (1 - p) * p * c[i] + p * p * b[i]);

/**
 * Step 14, motion only: every touch of the last 1.5 s as an asteroid flying from its word to its file. A glowing
 * tail streams after it and the small rock tumbles; the file's cell flashes as it lands. US-0424 FR4.1: no trail line.
 */
function drawAsteroids(ctx, scene, placed, ring, geo, themes, now, P) {
  const byName = new Map(placed.map((w) => [w.name, w]));
  for (const b of scene.bundles) {
    const age = now - b.at;
    const from = byName.get(b.word);
    if (!from || age < 0 || age > LINK) continue;
    const p = Math.min(1, age / LINK);
    const q = 1 - (1 - p) * (1 - p); // eases out as it nears the ring
    const rgb = colourOf(b, themes);
    const a = [from.x, from.y];
    const end = [Math.cos(b.a1) * geo.ri, Math.sin(b.a1) * geo.ri];
    const c = bend(b.a1, geo.ri);
    const [hx, hy, s] = P(...at(a, c, end, q)); // US-0424 FR2.2: the flight, the tail and the rock through the projection
    const head = [hx, hy];
    // The tail: glowing dots behind the rock, smaller and dimmer further back.
    ctx.shadowColor = rgba(rgb, 1);
    for (let i = 1; i <= 5; i++) {
      const [x, y] = xy(P, at(a, c, end, Math.max(0, q - i * 0.03)));
      ctx.shadowBlur = 8;
      ctx.fillStyle = rgba(rgb, 0.5 * (1 - i / 6));
      ctx.beginPath();
      ctx.arc(x, y, 2.5 * (1 - i / 7) * s, 0, TAU);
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
      const r = (3 + ((seed >> (k % 12)) & 3) * 0.6) * s;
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
      localAffine(ctx, P, ...end);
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
  // US-0425 FR6: the visible stage around the ring centre, less a margin, so no word is cut off by the edge.
  // ponytail: flat bounds; under tilt a word near the edge may still poke out a little.
  const [ox, oy] = [geo.cx + view.pan.x, geo.cy + view.pan.y];
  const stage = { x0: MARGIN - ox, y0: MARGIN - oy, x1: geo.w - MARGIN - ox, y1: geo.h - MARGIN - oy };
  const placed = placeCloud(cloudWords(scene.bundles, now), geo.ri, measure, stage);
  ctx.save();
  ctx.fillStyle = themes.base.bg;
  ctx.fillRect(0, 0, geo.w, geo.h);
  drawBrackets(ctx, brackets, themes); // US-0419
  ctx.translate(geo.cx + view.pan.x, geo.cy + view.pan.y);
  // US-0424 FR2.1, FR2.2: one perspective projection places everything in the ring plane; its scale sizes text and marks.
  const flat = !tilt.pitch && !tilt.yaw;
  const P = flat ? FLAT : (x, y) => projectTilt(x, y, tilt, 3 * geo.ri);
  ctx.save();
  drawScope(ctx, geo, themes, P); // US-0419
  drawRing(ctx, ring, geo, themes, P, flat); // US-0419: with a soft instrument shadow for depth
  drawMarks(ctx, scene.files, now, geo, themes, P);
  if (motion) {
    drawSweep(ctx, geo, themes, t, P);
    drawPulse(ctx, geo, themes, t, Math.min(1, scene.bundles.filter((b) => b.at <= now && now - b.at < MIN).length / 30), P);
  }
  drawFileNames(ctx, scene.files, now, geo, themes, P);
  drawLinks(ctx, scene, placed, geo, themes, now, motion, P); // US-0424 FR7.1: still bolts under reduced motion
  drawWords(ctx, placed, themes, P);
  if (motion) drawAsteroids(ctx, scene, placed, ring, geo, themes, now, P);
  if (motion) drawFlashes(ctx, scene, placed, geo, themes, now, P); // US-0422 FR9, FR10: none under reduced motion
  ctx.restore();
  if (hover) {
    const anchorAt = hover.at ?? [Math.cos(hover.angle) * geo.ri, Math.sin(hover.angle) * geo.ri];
    const anchor = xy(P, anchorAt);
    const out = anchor[0] >= 0;
    const box = [anchor[0] + (out ? 1 : -1) * (geo.ro - geo.ri + 40), anchor[1] - 20];
    const callout = { t0: t - 1, t1: t + 1, alert: hover.alert, title: wrapPath(cleanWord(hover.title), TIP_WRAP, (l) => measure(l, 7.5)), lines: hover.lines };
    drawCallouts(ctx, [callout], t, () => ({ anchor, box, right: !out }), themes.base);
  }
  ctx.restore();
  return placed;
}
