// US-0418 FR1, FR2, FR3.4, FR7, FR8, FR9, NFR3: the adapter between the pulse store and the vendored pretty-events
// drawing code. The ring holds the folder sectors with a mark per file and the file names outside it; the agents are a
// cloud of words in the centre, sized by their touches in the last minute; every fresh touch sends an asteroid from its
// agent's word to its file (steps 10-14). It reads one LCARS theme from the CSS tokens.
// US-0424 FR2.1-FR2.3, FR4, FR5, FR6.1, FR7.1, NFR3: one perspective projection places the ring, the marks, the words and
// the callout anchor; every word-to-file link is a flickering lightning bolt (at most 3 shapes a second, core alpha <= 0.8).
// US-0426 FR1–FR5: the layout eases and the ring picture cross-fades on a change; agents are holographic spheres in their
// harness colour; lightning runs from the centre to the file; and isSettled tells the view when it may stop drawing.
import { drawCallouts } from './vendor/components/callouts.js';
import { eventAngle } from './vendor/components/exhaust.js';
import { layoutSectors } from './vendor/scene/layout.js';
import { TAU, wrap } from './vendor/core/math.js';
import { FONT, offscreen, rgba } from './vendor/components/canvas.js';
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
const WORD_LIFE = 4000; // an idle agent's sphere and its bolts last 4 s after its last touch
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
// US-0100 FR3.2: also flags, skin tones and keycaps, a markdown link (its text is kept) and `~~`; runs of spaces left
// behind become one.
export const cleanWord = (s) =>
  String(s ?? '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}]|\uFE0F|\u200D|\u20E3|~~|[*^\\|#`]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

/** US-0100 FR3.2: no ring label is drawn smaller than the app's base label size (`.field-label`, 12 px) at 100% zoom. */
export const LABEL_MIN_PX = 12;
/** US-9903 AC4: no text on the ring is drawn smaller than this on screen, at any zoom; what has no room is left out. */
const TEXT_MIN_PX = 10;
/** US-9903 AC4: a file name's size at `z` (see shrink): it follows the zoom below 100% down to TEXT_MIN_PX. */
const fileNamePx = (z) => Math.max(TEXT_MIN_PX, LABEL_MIN_PX * z);

/**
 * US-9903 AC6: the stretches of the ring's cells, each with the project folders its cells show, cleaned as the labels are:
 * a sector those of its own top folder (root files: all of them; a folder git ignores: its own name; outside: none), a
 * ring with no sectors all of them the whole way round.
 */
function folderCells(sectors, folders) {
  const shown = (list) => [...new Set(list.map((f) => f.split('/').map(cleanWord).filter(Boolean).join('/')).filter(Boolean))];
  if (!sectors.length) return [{ a0: 0, a1: TAU, folders: shown(folders) }];
  return sectors.map(({ name, a0, a1 }) => {
    if (name === 'outside') return { a0, a1, folders: [] };
    const own = name === '.' ? folders : folders.filter((f) => f === name || f.startsWith(`${name}/`));
    return { a0, a1, folders: shown(own.length || name === '.' ? own : [name]) };
  });
}

/**
 * FR2, FR3.4, FR7: the whole scene for one snapshot. `name(agent)` gives an agent's shown name; `folders` are the
 * project's own, root-relative (US-9903 AC6).
 */
export function buildScene(snapshot, { name, folders: projectFolders = [] }) {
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
  const sectored = layoutSectors([], folders);
  const layout = { ...sectored, cells: folderCells(sectored.sectors, projectFolders) };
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
    else
      bundles.push({
        kind: touch.kind,
        failed: touch.kind === 'delete',
        t0: touch.at / 1000,
        at: touch.at,
        word: w,
        agent: touch.agent,
        key: file.key,
        a1: file.angle
      });
  }
  bundles.sort((x, y) => x.at - y.at);
  // US-0427 FR3.2: built once per scene, so a frame looks touches up instead of scanning them: each file's latest touch
  // (its strike) and the latest touch of each agent on each file (its live link).
  const lastByFile = new Map();
  const lastByLink = new Map();
  for (const b of bundles) {
    if (!(lastByFile.get(b.key)?.at >= b.at)) lastByFile.set(b.key, b);
    const link = `${b.word}:${b.key}`;
    if (!(lastByLink.get(link)?.at >= b.at)) lastByLink.set(link, b);
  }
  // US-0422 FR5: one flash candidate per touch, keyed by its file so one place flashes at most twice a second.
  const flashes = [...bundles.map((b) => ({ at: b.at, key: b.key, word: b.word, kind: b.kind, a1: b.a1 })), ...soft].sort((x, y) => x.at - y.at);
  return { layout, fileLayout, agents, files, bundles, flashes, lastByFile, lastByLink };
}

/** US-0426 FR1.1: how long a layout change takes to ease in. */
export const LAYOUT_EASE_MS = 600;
const easeOut = (k) => 1 - (1 - k) ** 3;

/** US-0426 FR1.1: the target angle of every file mark of a scene, by file key. */
export const sceneAngles = (scene) => new Map(scene.files.map((f) => [f.key, f.angle]));

/** US-0426 FR1.1, FR1.3: the angles shown at `now`; each file takes the short way round to its target. A new file is at its place. */
export function layoutAt(display, now) {
  const k = easeOut(Math.min(1, Math.max(0, (now - display.t0) / LAYOUT_EASE_MS)));
  const out = new Map();
  for (const [key, to] of display.to) {
    const from = display.from.get(key);
    out.set(key, from === undefined || k === 1 ? to : from + (wrap(to - from + Math.PI) - Math.PI) * k);
  }
  return out;
}

/**
 * US-0426 FR1.1, FR1.3, FR1.4, FR5.1: the display layout `{ from, to, t0 }` after `target` arrives at `now`. An unchanged
 * target keeps the same display (nothing moves); a new one eases from the angles shown now; the first one, and any one
 * under reduced motion, applies at once.
 */
export function easeLayout(display, target, now, motion = true) {
  if (display && display.to.size === target.size && [...target].every(([k, a]) => display.to.get(k) === a)) return display;
  return { from: display && motion ? layoutAt(display, now) : target, to: target, t0: now };
}

/** US-0426 FR1.1: the scene with its marks, bolts and flashes at the shown angles. */
function withAngles(scene, angles) {
  const at = (key, a) => angles.get(key) ?? a;
  return {
    ...scene,
    files: scene.files.map((f) => ({ ...f, angle: at(f.key, f.angle) })),
    bundles: scene.bundles.map((b) => ({ ...b, a1: at(b.key, b.a1) })),
    // US-0427: the live links draw at the eased angles too (only while an ease runs)
    lastByLink: scene.lastByLink && new Map([...scene.lastByLink].map(([k, b]) => [k, { ...b, a1: at(b.key, b.a1) }])),
    flashes: scene.flashes.map((f) => (f.soft ? f : { ...f, a1: at(f.key, f.a1) }))
  };
}

/** US-0426 FR2.4: a sphere fades in or out over this long. */
export const SPHERE_FADE_MS = 800;
/** US-0426 FR2.3, NFR6: the rim of an active sphere pulses this often a second (at most 3). */
export const SPHERE_PULSE_HZ = 0.5;
/** US-0426 glow pass: spheres are fitted on a ring of this inner radius, then scaled with the zoomed ring. */
const SPHERE_BASE_RI = 170;
const SPHERE_R = 26; // the largest sphere's radius in base units: a compact plasma ball, about a tenth of the inner ring
const SPHERE_MIN = 0.85; // the least active sphere is this share of SPHERE_R
export const SPHERE_R_MS = 600; // a sphere's size eases across the whole range in this long
/** US-0426 FR2.2, glow pass: bold type in base units, following the zoom (was 6.5; the person: "even smaller font"). */
export const SPHERE_FONT = 5;
const SPHERE_LINE = SPHERE_FONT * 1.25; // the line height of a wrapped name

/**
 * US-0426 FR2.4, FR2.5, FR5.1: one sphere per agent that is active, or touched a file in the last 4 s. Its alpha moves
 * towards its target (1 while it shows, 0 once it does not) by SPHERE_FADE_MS a unit, from where `prev` (the last frame's
 * spheres) left it, so it fades in and out smoothly; with motion off it is at its target at once. A sphere that has faded
 * out is dropped. The person: "the spheres should not be equally big ... the smallest should be -15%": the radius is
 * SPHERE_R for the agent with the most touches in the last minute and down to SPHERE_MIN of it for one with none, by its
 * share of that most; one sphere alone (or none touching) is full size. It eases there at SPHERE_R_MS for the whole
 * range (`rt` is its target), at once with motion off.
 */
export function cloudSpheres(scene, now, prev = [], motion = true) {
  const touches = new Map(); // name -> { n, last, ids }
  // US-0427 FR3.2: only the last minute's bundles are walked
  for (let i = recentFrom(scene.bundles, now, MIN); i < scene.bundles.length; i++) {
    const b = scene.bundles[i];
    if (b.at > now) continue;
    const t = touches.get(b.word) ?? { n: 0, last: -Infinity, ids: [] };
    t.n++;
    t.last = Math.max(t.last, b.at);
    if (!t.ids.includes(b.agent)) t.ids.push(b.agent);
    touches.set(b.word, t);
  }
  const before = new Map(prev.map((s) => [s.name, s]));
  const out = [];
  for (const name of new Set([...scene.agents.keys(), ...before.keys()])) {
    if (!name) continue; // US-0425 FR5: a name left empty by cleanWord is not drawn
    const agent = scene.agents.get(name);
    const t = touches.get(name) ?? { n: 0, last: -Infinity, ids: [] };
    const target = agent && (agent.active || now - t.last < WORD_LIFE) ? 1 : 0;
    const p = before.get(name);
    const step = motion ? Math.max(0, now - (p?.at ?? now)) / SPHERE_FADE_MS : Infinity;
    const from = p?.alpha ?? 0;
    const alpha = from < target ? Math.min(target, from + step) : Math.max(target, from - step);
    if (alpha <= 0 && target === 0) continue;
    const ids = [...new Set([agent?.id, ...t.ids, ...(p?.ids ?? [])].filter(Boolean))];
    const main = agent ? String(agent.id).startsWith('main:') : Boolean(p?.main); // US-0426 glow pass: a session's own agent
    out.push({
      name,
      ids,
      harness: agent?.harness ?? p?.harness ?? null,
      active: Boolean(agent?.active),
      main,
      slot: main ? undefined : p?.slot,
      n: t.n,
      r: p?.r != null ? p.r / (p.u ?? 1) : null, // eased below, once the most active is known; prev's r is zoomed by u
      alpha,
      target,
      at: now
    });
  }
  const most = Math.max(0, ...out.map((o) => o.n));
  for (const o of out) {
    o.rt = SPHERE_R * (out.length < 2 || !most ? 1 : SPHERE_MIN + (1 - SPHERE_MIN) * (o.n / most));
    const p = before.get(o.name);
    const step = motion && o.r != null ? (Math.max(0, now - (p?.at ?? now)) / SPHERE_R_MS) * SPHERE_R * (1 - SPHERE_MIN) : Infinity;
    o.r = o.r == null || step === Infinity ? o.rt : o.r < o.rt ? Math.min(o.rt, o.r + step) : Math.max(o.rt, o.r - step);
  }
  // US-0426 glow pass: a child agent keeps its colour slot while it shows; a new one takes the lowest free slot.
  const taken = new Set(out.map((s) => s.slot).filter((x) => x != null));
  for (const s of out) {
    if (s.main || s.slot != null) continue;
    let i = 0;
    while (taken.has(i)) i++;
    s.slot = i;
    taken.add(i);
  }
  return out;
}

/**
 * US-0426 FR2.2 (glow pass, the person: "try to place all agent names inside the sphere"): a sphere's name wrapped like the
 * ring popups, at spaces and after `/`, `-` and `_`, to 1.6 x its radius, always inside. A part wider than that is broken
 * by characters. The type (`fs`, a share of SPHERE_FONT) shrinks in steps down to 0.6 until the lines fit the sphere's
 * height. `measure(text)` gives a width at the sphere font.
 * ponytail: at fs 0.6 a very long name may still run past the sphere's top and bottom; shorten it then.
 */
/** US-0427 FR3.5: fitted names per measure, by `name|r`, so a frame re-measures only a name or radius that changed. */
const FITTED = new WeakMap();
const FIT_CAP = 256;

/** US-9903 AC4: `min` is the least `fs` that is readable on screen; a name with no room at it stands beside the sphere (`inside` false), its type without the id. */
export function fitSphere(s, measure, min = 0) {
  let cache = FITTED.get(measure);
  if (!cache) FITTED.set(measure, (cache = new Map()));
  const key = `${s.name}|${s.r}|${min}`;
  let fit = cache.get(key);
  if (!fit) {
    if (cache.size >= FIT_CAP) cache.clear(); // ponytail: dropped whole when full (radii ease); an LRU if it ever thrashes
    cache.set(key, (fit = fitName(s, measure, min)));
  }
  return { ...s, ...fit };
}

function fitName(s, measure, min) {
  const room = 1.6 * s.r;
  const shown = sphereName(s.name); // US-0427: the short display name; the callout keeps s.name
  const widestOf = (text) => Math.max(...text.split(/(?<=[\s/_-])/).map((p) => measure(p.trimEnd())));
  const widest = widestOf(shown);
  const least = Math.max(0.6, min);
  let fs = Math.max(1, least);
  let lines = wrapName(shown, room / fs, measure);
  // smaller type before a word is broken by characters, and until the lines fit the sphere's height and number at most 2
  while (fs > least && (widest * fs > room || lines.length * SPHERE_LINE * fs > room || lines.length > 2)) {
    fs = Math.max(least, Math.round((fs - 0.1) * 10) / 10);
    lines = wrapName(shown, room / fs, measure);
  }
  // US-9903 AC4: at its least readable size a name takes the line that stays readable over the front (NAME_FRONT); the
  // name, else its type without the id, whole or not at all
  if (min && fs === least) {
    const line = (2 * NAME_FRONT * 0.97 * s.r) / (LABEL_SCALE * fs);
    lines = [shown, shown.split(' · ')[0]]
      .filter((text) => widestOf(text) <= line)
      .map((text) => wrapName(text, line, measure))
      .find((l) => l.length <= 2 && l.length * SPHERE_LINE * LABEL_SCALE * fs <= room);
    if (!lines) return { lines: [shown.split(' · ')[0]], inside: false, fs, w: 2 * s.r, h: 2 * s.r };
  }
  // US-0427: at most two curved lines; whatever is left joins the second (sphereLabel packs it tighter)
  if (lines.length > 2) lines = [lines[0], lines.slice(1).join(' ')];
  return { lines, inside: true, fs, w: 2 * s.r, h: 2 * s.r };
}

/** US-0426 FR2.2: `name` in lines no wider than `max`, broken at spaces and after `/`, `-`, `_`, else by characters. */
function wrapName(name, max, measure) {
  const lines = [];
  const add = (piece) => {
    if (lines.length && measure((lines.at(-1) + piece).trimEnd()) <= max) lines[lines.length - 1] += piece;
    else lines.push(piece);
  };
  for (const part of String(name).split(/(?<=[\s/_-])/)) {
    if (measure(part.trimEnd()) <= max) add(part);
    else for (const ch of part) add(ch);
  }
  return lines.map((l) => l.trimEnd());
}

const PAD = 4; // US-0425 FR6: the least gap between two words
/**
 * US-0426 glow pass: two spheres overlap by this share of the smaller one's diameter, like the person's second picture.
 * The person allows up to 0.7; past about a third the names inside start to collide.
 */
const SPHERE_OVERLAP = 0.35;

/** US-0425 FR6, US-0426 glow pass: two spheres may overlap by SPHERE_OVERLAP; anything else keeps PAD clear of its box. */
const clearOf = (p, x, y, w, h, r) =>
  p.r != null && r != null
    ? Math.hypot(p.x - x, p.y - y) >= p.r + r - 2 * SPHERE_OVERLAP * Math.min(p.r, r)
    : !(Math.abs(p.x - x) * 2 < p.w + w + 2 * PAD && Math.abs(p.y - y) * 2 < p.h + h + 2 * PAD);

/**
 * Step 14, US-0425 FR6: the words on an Archimedean spiral from the centre, biggest first, at least PAD apart, all inside
 * 0.7 x ri and inside `bounds` ({x0, y0, x1, y1} around the centre) when given; a word that finds no room is left out.
 * `measure(text, size)` gives a word's width, unless the word brings its own `w` and `h`.
 * US-0426 FR1.5: a word placed in `prev` (the last frame) keeps its place while it still has room there; only new words,
 * and ones that lost their room, search the spiral, so adding or removing an agent never moves the others.
 */
export function placeCloud(words, ri, measure, bounds, prev = []) {
  const limit = 0.7 * ri;
  const placed = [];
  const was = new Map(prev.map((p) => [p.name, p]));
  // ponytail: a name written under an overlapped sphere can be covered by its neighbour; fine while names fit inside.
  const fits = (x, y, w, h, r) =>
    Math.hypot(Math.abs(x) + w / 2, Math.abs(y) + h / 2) <= limit &&
    !(bounds && (x - w / 2 < bounds.x0 || x + w / 2 > bounds.x1 || y - h / 2 < bounds.y0 || y + h / 2 > bounds.y1)) &&
    placed.every((p) => clearOf(p, x, y, w, h, r));
  const sized = words.map((word) => ({ word, w: word.w ?? measure(word.name, word.size), h: word.h ?? word.size }));
  const rest = [];
  for (const s of sized) {
    const p = was.get(s.word.name);
    if (p && fits(p.x, p.y, s.w, s.h, s.word.r)) placed.push({ ...s.word, x: p.x, y: p.y, w: s.w, h: s.h });
    else rest.push(s);
  }
  // US-0426 glow pass: a main agent searches first, so it takes the centre and the others cluster round it.
  for (const { word, w, h } of rest.sort((a, b) => Number(Boolean(b.word.main)) - Number(Boolean(a.word.main)) || b.h - a.h)) {
    for (let t = 0, r = 0; r <= limit; t += 0.15, r = 2 * t) {
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r * 0.7;
      if (!fits(x, y, w, h, word.r)) continue;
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
// US-9902: the least radius anything is drawn with; v0.4.9 drew a sphere at -0.65 px on a collapsed stage and the view crashed
const MIN_R = 2;
const rad = (r) => (r >= MIN_R ? r : MIN_R); // NaN too

export function fitRing(w, h) {
  const outer = Math.min(w / 2 - MARGIN, h / 2 - MARGIN);
  const ri = rad((outer - LABEL_SPACE) / 1.15);
  return { w, h, cx: w / 2, cy: h / 2, ri, ro: ri * 1.15, facing: null };
}

/**
 * How far the ring's centre moves from the stage's middle (px, up is negative) so the tilted ring stands in the middle:
 * its near side reaches further than its far side, and was cut at the stage's bottom edge (US-9903).
 */
export function ringLift(geo, tilt = {}) {
  if (!tilt.pitch && !tilt.yaw) return 0;
  const edge = geo.ro + LABEL_SPACE;
  let [top, bottom] = [0, 0];
  for (let i = 0; i < 72; i++) {
    const y = projectTilt(Math.cos((i * TAU) / 72) * edge, Math.sin((i * TAU) / 72) * edge, tilt, 3 * geo.ri)[1];
    [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
  }
  return -(top + bottom) / 2;
}

/** US-9903 AC1 (the person): the ring is never drawn smaller than this share of its size with the terminal closed at 100%. */
export const RING_FLOOR = 0.75;

/** US-9903 AC1: the least stage height, in whole pixels, whose ring is RING_FLOOR of the ring on a w x h stage. */
export const floorHeight = (w, h) => Math.ceil(2 * (RING_FLOOR * fitRing(w, h).ro + LABEL_SPACE + MARGIN));

/** Step 11: the turn that sets a name along the ring at angle `a` so it never reads upside down or mirrored. */
export const labelTurn = (a) => (Math.sin(a) > 0 ? -Math.PI / 2 : Math.PI / 2);

/** The ring texture only changes when its sectors or the folders in its cells (US-9903 AC6) change. */
export const ringKey = (scene) => [...scene.layout.sectors.map((s) => `${s.kind}:${s.name}`), ...scene.layout.cells.map((c) => c.folders.join('/|'))].join('|');

/** US-0426 FR2.6: a point on a placed sphere, or on the name line under it. A word with no radius is its box. */
const onSphere = (s, x, y) =>
  s.r == null
    ? Math.abs(x - s.x) <= s.w / 2 && Math.abs(y - s.y) <= s.h / 2
    : Math.hypot(x - s.x, y - s.y) <= s.r || (!s.inside && Math.abs(x - s.x) <= s.w / 2 && y - s.y > s.r && y - s.y <= s.h / 2);

/** FR8: what the pointer at (x, y), relative to the ring's centre, is over: a placed sphere, else a file, else nothing. */
export function hitTest(scene, x, y, ri, words = [], tilt = {}, view = NO_VIEW) {
  // US-0421 FR1.5: undo pan and tilt; spheres are placed in zoomed space, files on the unzoomed ring.
  [x, y] = unprojectTilt(x - view.pan.x, y - view.pan.y, tilt, 3 * ri * view.zoom);
  const word = words.find((w) => onSphere(w, x, y));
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

/** US-0421 FR1.4, US-0425 FR9: the highest zoom (the lowest is minZoom's, US-9903) and the unzoomed, centred view. */
export const MAX_ZOOM = 4;
export const NO_VIEW = Object.freeze({ zoom: 1, pan: Object.freeze({ x: 0, y: 0 }) });

/**
 * US-9903 AC3: the lowest zoom, one floor for space and zoom together: the zoom that draws `geo`'s ring at RING_FLOOR of
 * the ring on a stage `fullH` px tall (the terminal closed); 100% once the space alone has brought it there.
 */
export const minZoom = (geo, fullH) => Math.min(1, fitRing(geo.w, floorHeight(geo.w, fullH)).ro / geo.ro);

/** US-0421 FR1.4, US-0425 FR9, US-9903 AC3: zoom kept within `min` (see minZoom) to 4; a bad value falls back to 100%. */
export function clampZoom(zoom, min = RING_FLOOR) {
  return Number.isFinite(zoom) ? Math.max(min, Math.min(MAX_ZOOM, zoom)) : 1;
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
  // US-0100 change 2 (FR3.3): the changes no agent can be tied to (the file watcher's) are never the busiest agent
  const top = snapshot.agents.reduce((b, a) => (a.id !== 'unattributed' && a.count > (b?.count ?? 0) ? a : b), null);
  // US-0100: a folder mark (FR7.2, past 200 files) counts the files in it, so Files says how many files, not marks
  const files = snapshot.files.reduce((n, f) => n + (f.folder ? (f.count ?? 1) : 1), 0);
  return { perMinute, files, busiest: top ? name(top) : null, bars };
}

/** '#rrggbb' or '#rgb' to 'r,g,b'; anything else to '0,0,0'. */
function toRgb(value) {
  let h = String(value).trim().replace(/^#/, '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return '0,0,0';
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
}

/** US-0421 FR3.1: the legend colour token of each kind of link. */
const LEGEND_TOKENS = { read: '--steel-text', write: '--amber', delete: '--coral' }; // US-0426 glow pass: writes are amber
/** US-0426 FR2.1: the harness legend's colour tokens (theme.css `.pulse-harness--*`); a harness with none gets the neutral slate. */
const HARNESS_TOKENS = { claude: '--slate-5', copilot: '--slate-5', opencode: '--steel', codex: '--coral', cursor: '--coral-soft', unknown: '--slate-4' };
/** US-0426 FR2 glow pass: the LCARS colours a child agent's sphere takes by its slot, so overlapping spheres stay apart. */
const PALETTE_TOKENS = ['--amber', '--coral-soft', '--go', '--steel-light', '--steel-text']; // warm first, as in the picture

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
  const harness = Object.fromEntries(Object.entries(HARNESS_TOKENS).map(([k, token]) => [k, toRgb(read(token))])); // US-0426 FR2.1
  const palette = PALETTE_TOKENS.map((token) => toRgb(read(token))); // US-0426 FR2 glow pass: one colour per sphere slot
  return {
    base,
    kinds,
    trace,
    harness,
    palette,
    read: { ...base, ink: kinds.read },
    write: { ...base, ink: kinds.write },
    delete: { ...base, ink: kinds.delete }
  };
}

/** US-0426 glow pass: below 100% zoom the file names, ring dots and sphere rims shrink with it; above, they keep their size. */
const shrink = (geo) => Math.min(1, geo.zoom ?? 1);
/**
 * US-0426 glow pass: above 125% zoom the bolts, the build-up and the sphere rims thicken with it (the person: zoomed in
 * heavily is when the build-up shows best); from 100% to 125% they keep their size.
 */
const grow = (zoom = 1) => Math.max(1, zoom / 1.25);

/** US-0426 glow pass: the plane point of a file's mark at angle `a`, mid-band; the lightning aims here. */
const markPoint = (geo, a) => [Math.cos(a) * ((geo.ri + geo.ro) / 2), Math.sin(a) * ((geo.ri + geo.ro) / 2)];

/** US-0426 glow pass: a struck mark keeps its energy this long after its bolt has faded ("a lasting energy effect"). */
export const HIT_LINGER_MS = 3500; // the person: the afterglow is "important for the effect"
const ENERGY_HZ = 1.5; // the left-over energy shimmers this often a second (NFR6: at most 3)

/**
 * US-0426 glow pass: how much extra a struck mark glows at `now` (0..1): a flare when its strike lands (CHARGE_MS +
 * STRIKE_MS after the touch) that settles to a shimmering glow while the bolt fades (WORD_LIFE), then dies away over
 * HIT_LINGER_MS after it. ponytail: reckoned from the touch, not from strikeClock's first shown frame.
 */
function hitGlow(f, now, strike = f.lastAt) {
  // `strike`: when the bolt to this dot started (fileStrike, the bolt's own clock), so the dot never flares early
  const landed = now - strike - CHARGE_MS - STRIKE_MS;
  const gone = now - strike - WORD_LIFE;
  if (landed < 0 || gone >= HIT_LINGER_MS) return 0;
  const level = 0.7 + 0.3 * Math.exp(-landed / 400);
  const tail = gone <= 0 ? 1 : (1 - gone / HIT_LINGER_MS) ** 1.2;
  return level * tail * (0.85 + 0.15 * Math.sin((TAU * ENERGY_HZ * now) / 1000 + 7 * f.angle));
}

/**
 * Step 12, FR7.1: one mark per file in the ring band, in its kind's colour (coral once deleted); a fresh one is larger and
 * glows. US-0426 glow pass: a struck mark flares with a halo and more glow, and its energy lingers (hitGlow).
 */
export function drawMarks(ctx, files, now, geo, themes, P = FLAT, motion = true, strikeOf = (f) => f.lastAt, sprites = false, which = 'all') {
  for (const f of files) {
    const age = Math.max(0, now - f.lastAt);
    if (age > FADE) continue;
    const fresh = 1 - age / FADE;
    const hit = motion ? hitGlow(f, now, strikeOf(f)) : 0; // NFR3: no flare when still
    if (which !== 'all' && (which === 'old') !== isOldMark(age, hit)) continue; // US-0430 FR1.2: the mark layer's split
    const rgb = colourOf(f, themes);
    const [x, y, depth] = P(...markPoint(geo, f.angle)); // US-0424 FR2.2: a near mark is larger
    const s = depth * shrink(geo); // glow pass: and smaller below 100% zoom, afterglow and all
    const size = (2.5 + 3 * fresh + 2 * hit) * s;
    if (hit) {
      // The afterglow: a wide halo, a corona ring that breathes out and back, and a few sparks crackling round the dot.
      const halo = size * (4 + 5 * hit);
      const t = now / 1000;
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = radial(ctx, x, y, 0, x, y, halo, [
        [0, rgba(towardWhite(rgb, 0.6), Math.min(FLASH_ALPHA, 0.7 * hit))],
        [0.35, rgba(rgb, 0.3 * hit)],
        [1, rgba(rgb, 0)]
      ]);
      dot(ctx, [x, y], halo);
      const ring = size * (2 + 0.6 * Math.sin(TAU * ENERGY_HZ * t + f.angle));
      ctx.fillStyle = rgba(towardWhite(rgb, 0.4), 0.35 * hit);
      annulus(ctx, x, y, Math.max(0, ring - 0.8 * s), ring);
      const seed = strHash(String(f.path ?? f.key ?? f.angle));
      ctx.fillStyle = rgba(towardWhite(rgb, 0.7), Math.min(FLASH_ALPHA, 0.8 * hit));
      for (let i = 0; i < 4; i++) {
        // ponytail: sin-hash sparks, no state; each hops to a new place SPARK_HZ times a second
        const hop = Math.floor(t * SPARK_HZ) + i * 17 + seed;
        const ang = (Math.sin(hop * 12.9898) * 43758.5453) % TAU;
        const d = size * (1.6 + 1.4 * Math.abs(Math.sin(hop * 4.1414)));
        dot(ctx, [x + Math.cos(ang) * d, y + Math.sin(ang) * d], 0.5 * s + 0.6 * hit * s);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (sprites && !hit) {
      glowDot(ctx, x, y, s, fresh, rgb);
      continue;
    }
    ctx.shadowColor = rgba(rgb, 0.9);
    ctx.shadowBlur = 12 * fresh + 20 * hit;
    ctx.fillStyle = rgba(hit ? towardWhite(rgb, 0.5 * hit) : rgb, 0.35 + 0.65 * fresh);
    dot(ctx, [x, y], size);
  }
  ctx.shadowBlur = 0;
}

/** The canvas's device pixels per CSS pixel (the view's devicePixelRatio transform), so a cached picture stays sharp. */
function deviceScale(ctx) {
  const m = ctx.getTransform?.();
  return typeof m?.a === 'number' ? Math.hypot(m.a, m.b) || 1 : 1;
}

/**
 * US-0428 FR3 (the trace's top cost: blurred shadows filled on the GPU every frame): a resting mark's glowing dot is
 * painted once, shadow and all, into a small sprite and stamped each frame. `fresh` is rounded to 1/16 and the depth
 * scale `s` to a quarter, and the stamp is stretched by what is left of `s`, so marks share sprites keyed only by
 * colour, fade step, scale step and device scale: a tilt or zoom builds none, a mark fading a step reuses or builds one.
 * ponytail: bounded LRU of GLOW_CAP (128) sprites, each at most 68 x 68 device px at scale 2 (about 18 KB), so at most
 * about 2.3 MB; the leftover stretch (at most 1/8) also widens or narrows the glow that much.
 */
const GLOWS = new Map();
const GLOW_CAP = 128;
function glowDot(ctx, x, y, s, fresh, rgb) {
  const dpr = deviceScale(ctx);
  const [fq, sq] = [Math.round(fresh * 16) / 16, Math.max(0.25, Math.round(s * 4) / 4)];
  const hit = remember(GLOWS, `${rgb}|${fq}|${sq}|${dpr}`, GLOW_CAP, () => {
    const size = (2.5 + 3 * fq) * sq;
    const blur = 12 * fq; // device pixels: a shadow's blur ignores the transform, on screen and here alike
    const half = Math.ceil(size + (1.5 * blur) / dpr + 2);
    const canvas = offscreen(2 * half * dpr, 2 * half * dpr);
    const off = canvas.getContext('2d');
    off.scale(dpr, dpr);
    off.shadowColor = rgba(rgb, 0.9);
    off.shadowBlur = blur;
    off.fillStyle = rgba(rgb, 0.35 + 0.65 * fq);
    dot(off, [half, half], size);
    return { canvas, half };
  });
  if (ctx.shadowBlur) ctx.shadowBlur = 0; // a struck mark drawn just before leaves its glow on
  const half = (hit.half * s) / sq;
  ctx.drawImage(hit.canvas, x - half, y - half, 2 * half, 2 * half);
}

/**
 * US-0428 (the 2026-12-08 06:43 trace: 77% of the GPU process replayed a new radial gradient per bolt blob, about 31 ms a
 * frame): one soft glow blob of radius `r` at (x, y), brightness `a`, stamped from a cached sprite (a radial fade from the
 * colour's pale tint to clear) instead of a new gradient fill. Sprites are keyed by colour and a power-of-two size bucket
 * in device pixels (8 to 64), so a blob that flickers or a bolt that grows reuses one, and share GLOWS' LRU and its cap.
 */
function glowBlob(ctx, x, y, r, a, rgb) {
  if (!(r > 0) || !(a > 0)) return;
  const R = Math.min(64, 2 ** Math.max(3, Math.ceil(Math.log2(r * deviceScale(ctx)))));
  const hit = remember(GLOWS, `blob|${rgb}|${R}`, GLOW_CAP, () => {
    const canvas = offscreen(2 * R, 2 * R);
    const off = canvas.getContext('2d');
    off.fillStyle = radial(off, R, R, 0, R, R, R, [
      [0, rgba(towardWhite(rgb, 0.3), 1)],
      [1, rgba(rgb, 0)]
    ]);
    dot(off, [R, R], R);
    return { canvas };
  });
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * a;
  ctx.drawImage(hit.canvas, x - r, y - r, 2 * r, 2 * r);
  ctx.globalAlpha = alpha;
}

/**
 * US-0428: a bounded least-recently-used cache. A hit moves to the back; a miss builds and, past `cap`, drops the oldest
 * entry and frees its canvas. Nothing is kept per frame or per touch: the keys are what the picture depends on.
 */
function remember(map, key, cap, build) {
  let hit = map.get(key);
  if (hit) map.delete(key);
  else {
    hit = build();
    if (map.size >= cap) {
      const [oldKey, old] = map.entries().next().value;
      free(old);
      map.delete(oldKey);
    }
  }
  map.set(key, hit);
  return hit;
}

/** Gives a cached canvas's pixels back at once rather than at the next garbage collection. */
const free = (entry) => entry?.canvas && (entry.canvas.width = entry.canvas.height = 0);

/**
 * US-0428: empties the glow, name and ring sprite caches and frees their canvases; the view calls it when the canvas changes
 * size and when Astrometrics closes, so no sprite outlives the ring it was drawn for.
 */
export function releaseSprites() {
  for (const map of [GLOWS, NAMES_CACHE, RING_CACHE, LABELS, BOLT_LAYERS, GRADS, NETS]) {
    map.forEach(free);
    map.clear();
  }
  free(FX);
  FX = null;
  free(MARK_LAYER);
  MARK_LAYER = null;
  lastMarkSig = null;
  PLACED = new WeakMap();
  NAME_LAYOUT = new WeakMap(); // US-0100 FR3.2: the placed names hold LABELS' widths, so they go with them
}

/**
 * US-0428 option 3 (the person, 2026-12-07): the blurred and additive effects are filled at device scale 1, a quarter of
 * the pixels at scale 2, in one layer the size of the canvas in CSS pixels, then stretched onto the screen canvas; the
 * glows come out slightly softer, text, lines and the ring stay sharp on the screen canvas.
 * ponytail: one layer, reused every frame and replaced on a resize; 1500 x 950 CSS px is about 5.7 MB (it would be
 * 22.8 MB at device scale 2). Returns its context, cleared and translated to the ring centre like the screen canvas.
 */
let FX = null;
let MARK_LAYER = null; // US-0430 FR1.2: the resting marks and names (markLayer)
let PLACED = new WeakMap(); // US-0430 FR1.2: per canvas, the last settled placement (drawFrame)
function effectsLayer(geo, ox, oy) {
  const [w, h] = [Math.ceil(geo.w), Math.ceil(geo.h)];
  if (FX?.w !== w || FX?.h !== h) {
    free(FX);
    const canvas = offscreen(w, h);
    FX = { canvas, w, h, ctx: canvas.getContext('2d') };
  }
  FX.ctx.setTransform(1, 0, 0, 1, 0, 0);
  FX.ctx.clearRect(0, 0, w, h);
  FX.ctx.setTransform(1, 0, 0, 1, ox, oy);
  return FX.ctx;
}

/** Adds the effects layer onto the screen canvas (its effects are additive light), then clears it for the next pass. */
function stampEffects(ctx, fx, geo, ox, oy) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.drawImage(FX.canvas, -ox, -oy, FX.w, FX.h);
  ctx.restore();
  fx.setTransform(1, 0, 0, 1, 0, 0);
  fx.clearRect(0, 0, FX.w, FX.h);
  fx.setTransform(1, 0, 0, 1, ox, oy);
}

const colourOf = (x, themes) => (x.deleted || x.kind === 'delete' ? themes.base.accent : (themes.kinds?.[x.kind] ?? themes.base.ink));

/**
 * A file's shown name `{ text, w }`: its base name, or its last folder and `/` for a folder mark (US-0100 FR3.2: not a
 * cut prefix of the whole path); empty when it is wider than `band` (change 3: whole names only).
 * US-0428 (the 06:43 trace: `measureText` per name per frame): kept by path, band and font in LABELS, a bounded LRU of
 * LABEL_CAP entries emptied by releaseSprites.
 */
const LABELS = new Map();
const LABEL_CAP = 512;
const fileLabel = (ctx, f, band, parents = 0) =>
  remember(LABELS, `${f.folder ? 1 : 0}|${parents}|${f.path}|${Math.round(band)}|${ctx.font}`, LABEL_CAP, () => cutLabel(ctx, f, band, parents));
/** `parents`: how many folders above the name to show too (change 2: 1 tells two same-named folders apart). */
function cutLabel(ctx, f, band, parents = 0) {
  const path = f.folder ? f.path.replace(/\/+$/, '') : f.path;
  const base = path
    .split('/')
    .slice(-1 - parents)
    .join('/');
  const label = cleanWord(f.folder ? `${base}/` : base); // US-0425 FR5
  // change 3 (the person: "whole names, fewer"): a name that does not fit whole is left out, never shortened; its mark
  // stays on the ring and the hover tip names it
  const w = ctx.measureText(label).width;
  return w <= band ? { text: label, w } : { text: '', w: 0 };
}

/** US-0100 FR3.2: whether two convex quads (four [x, y] corners each, in order) overlap; touching is not overlapping. */
export function quadsOverlap(a, b) {
  // US-9903 AC5: most pairs are far apart; their upright boxes say so without the lists below
  for (const i of [0, 1]) {
    if (Math.max(a[0][i], a[1][i], a[2][i], a[3][i]) <= Math.min(b[0][i], b[1][i], b[2][i], b[3][i])) return false;
    if (Math.max(b[0][i], b[1][i], b[2][i], b[3][i]) <= Math.min(a[0][i], a[1][i], a[2][i], a[3][i])) return false;
  }
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const [[x1, y1], [x2, y2]] = [poly[i], poly[(i + 1) % poly.length]];
      const [nx, ny] = [y1 - y2, x2 - x1];
      const pa = a.map(([x, y]) => x * nx + y * ny);
      const pb = b.map(([x, y]) => x * nx + y * ny);
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  return true;
}

/**
 * US-0100 FR3.2: where the latest file names go, newest first: along the projected radius from just inside the ring,
 * each as a box `quad` (ring-centred screen pixels); a name whose box would overlap one already placed is left out, so a
 * crowded folder shows a few readable names instead of a pile. Worked out again only when the files, the ring, the
 * tilt, the zoom or the number of recent files change, not per frame.
 */
let NAME_LAYOUT = new WeakMap(); // emptied by releaseSprites with LABELS, so a release measures the names again
function placeFileNames(ctx, files, recent, geo, P, z, tiltKey, spheres = []) {
  // change 3: the spheres' resting boxes, so a name never runs into one (rounded: their float and growth move little)
  const keep = spheres.map((p) => [p.rx ?? p.x, p.ry ?? p.y, p.r + 4 * z]);
  const key = `${geo.ri}|${geo.zoom ?? 1}|${tiltKey}|${recent.length}|${ctx.font}|${keep.map((v) => v.map(Math.round).join(',')).join(';')}`;
  const memo = NAME_LAYOUT.get(files);
  if (memo?.key === key) return memo.labels;
  const edge = geo.ri - 6 * z;
  // change 2, 3: a name runs from the ring inwards, never past 0.4·ri, where the spheres sit (about 0.35·ri)
  const band = edge - 0.4 * geo.ri;
  const line = fileNamePx(z) * 1.25; // a name's height with its leading
  const labels = [];
  // change 2: two folders shown with the same name (src/renderer/, tests/renderer/) get their parent folder too; the
  // clash is found by the whole names, before any is left out for its length
  const shown = new Map();
  for (const f of recent.slice(0, NAMES * 4)) {
    const text = fileLabel(ctx, f, Infinity).text;
    shown.set(text, (shown.get(text) ?? new Set()).add(f.path));
  }
  const boxes = keep.map(([cx, cy, r]) => [
    [cx - r, cy - r],
    [cx + r, cy - r],
    [cx + r, cy + r],
    [cx - r, cy + r]
  ]);
  for (const f of recent) {
    if (labels.length >= NAMES) break;
    // US-0424 FR2.2: placed and turned along the projected radius, sized by its depth.
    const [x, y, s] = P(Math.cos(f.angle) * edge, Math.sin(f.angle) * edge);
    const [ix, iy] = P(Math.cos(f.angle) * (edge - 10), Math.sin(f.angle) * (edge - 10));
    const screenAngle = Math.atan2(y - iy, x - ix);
    const right = Math.cos(screenAngle) >= 0;
    const k = Math.max(1, s); // US-0100 FR3.2: a near name grows with its depth; a far one is not shrunk below the label size
    // change 3: whole at its own size, so a near name, grown by its depth, still stops at 0.4·ri
    const parents = shown.get(fileLabel(ctx, f, Infinity).text)?.size > 1 ? 1 : 0;
    const { text, w } = fileLabel(ctx, f, band / k, parents);
    if (!text) continue;
    const [ux, uy] = [Math.cos(screenAngle), Math.sin(screenAngle)];
    const [bx, by] = [x - ux * w * k, y - uy * w * k]; // the name runs from the anchor inwards
    const [nx, ny] = [(-uy * line * k) / 2, (ux * line * k) / 2];
    const quad = [
      [x + nx, y + ny],
      [x - nx, y - ny],
      [bx - nx, by - ny],
      [bx + nx, by + ny]
    ];
    if (labels.some((l) => quadsOverlap(l.quad, quad)) || boxes.some((b) => quadsOverlap(b, quad))) continue;
    labels.push({ f, text, quad, x, y, k, rot: screenAngle + (right ? 0 : Math.PI), align: right ? 'right' : 'left' });
  }
  NAME_LAYOUT.set(files, { key, labels });
  return labels;
}

/** Steps 14, 15: the latest file names at 12 px, along the radius just inside the ring (outside the word cloud), newest first, never upside down and never on top of each other. */
function drawFileNames(ctx, files, now, geo, themes, P, tiltKey, spheres) {
  const recent = files.filter((f) => !f.outside && now - f.lastAt < FADE).sort((a, b) => b.lastAt - a.lastAt);
  const z = shrink(geo); // glow pass: below 100% zoom the names shrink, so they no longer pile up
  ctx.font = `${fileNamePx(z)}px ${FONT}`; // US-0419: one step larger than the first pass; US-0100 FR3.2
  ctx.textBaseline = 'middle';
  const labels = placeFileNames(ctx, files, recent, geo, P, z, tiltKey, spheres);
  for (const l of labels) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(l.rot);
    ctx.scale(l.k, l.k);
    ctx.textAlign = l.align;
    ctx.fillStyle = rgba(colourOf(l.f, themes), 0.32 + 0.62 * (1 - (now - l.f.lastAt) / FADE));
    ctx.fillText(l.text, 0, 0);
    ctx.restore();
  }
  return labels;
}

/**
 * US-0430 FR1.2: a mark the layer holds: no strike glow and untouched for longer than a bolt and its afterglow last, so
 * it changes only at a fade step. A newer one is drawn live, so a busy session's touches do not rebuild the layer.
 */
const OLD_MARK_MS = WORD_LIFE + HIT_LINGER_MS;
const isOldMark = (age, hit) => !hit && age > OLD_MARK_MS;

/** US-0430 FR1.2: a mark's freshness in the 1/16 steps glowDot draws it in. */
const freshStep = (age) => Math.round((1 - Math.max(0, age) / FADE) * 16) / 16;

/**
 * US-0430 FR1.2 (the US-0430 profile: `drawImage` 9% of the heavy frame, one stamp per resting mark): the old resting
 * marks (isOldMark) are drawn into one layer the size of the canvas and stamped with one drawImage. It is drawn again
 * only when what it shows changes: a mark aged in or out, a fade step (FADE / 16), the tilt, zoom, pan, size, scale or
 * colours. The signature is a number mixed from those, so a frame builds no key string. The file names stay live: they
 * follow every new touch, so in the layer they would rebuild it with each one (their fillText was 1.5% of the frame).
 * ponytail: one layer at device scale, the canvas's size (1500 x 950 CSS px at scale 2 is about 23 MB), freed by
 * releaseSprites when the canvas changes size or the view closes.
 */
let markLayerBuilds = 0;
let lastMarkSig = null;
const THEME_IDS = new WeakMap();
let themeSeq = 0;
const mix = (h, v) => Math.imul(h ^ (v | 0), 16777619) >>> 0;
const KIND_IDS = { read: 1, write: 2, delete: 3 };
function markLayer(ctx, files, now, geo, themes, P, motion, strikeOf, view) {
  const dpr = deviceScale(ctx);
  const [w, h] = [Math.ceil(geo.w), Math.ceil(geo.h)];
  if (!THEME_IDS.has(themes)) THEME_IDS.set(themes, ++themeSeq);
  let sig = 2166136261;
  for (const v of [w, h, dpr * 100, geo.ri * 100, geo.ro * 100, (geo.zoom ?? 1) * 1000, view.ox * 10, view.oy * 10, view.yaw * 1000, view.pitch * 1000])
    sig = mix(sig, v);
  sig = mix(sig, THEME_IDS.get(themes) * 7919);
  for (const f of files) {
    const age = now - f.lastAt;
    if (age > FADE || !isOldMark(age, motion ? hitGlow(f, now, strikeOf(f)) : 0)) continue;
    sig = mix(sig, f.angle * 1e5);
    sig = mix(sig, (KIND_IDS[f.kind] ?? 0) * 4 + (f.deleted ? 2 : 0) + (f.outside ? 1 : 0));
    sig = mix(sig, freshStep(age) * 16);
  }
  // A signature seen for the first time is drawn straight onto the canvas; the layer is built only once the same one
  // comes again, so a busy session whose marks change every frame (the heavy scenario) never pays to build it.
  const seen = lastMarkSig === sig;
  lastMarkSig = sig;
  if (MARK_LAYER?.sig !== sig && !seen) return false;
  if (!MARK_LAYER || MARK_LAYER.w !== w || MARK_LAYER.h !== h || MARK_LAYER.dpr !== dpr) {
    free(MARK_LAYER);
    const canvas = offscreen(w * dpr, h * dpr);
    MARK_LAYER = { canvas, w, h, dpr, ctx: canvas.getContext('2d'), sig: null };
  }
  if (MARK_LAYER.sig !== sig) {
    markLayerBuilds++;
    const off = MARK_LAYER.ctx;
    off.setTransform(1, 0, 0, 1, 0, 0);
    off.clearRect(0, 0, w * dpr, h * dpr);
    off.setTransform(dpr, 0, 0, dpr, dpr * view.ox, dpr * view.oy);
    drawMarks(off, files, now, geo, themes, P, motion, strikeOf, true, 'old');
    MARK_LAYER.sig = sig;
  }
  ctx.drawImage(MARK_LAYER.canvas, -view.ox, -view.oy, w, h);
  return true;
}

/** A filled band between two circles at (x, y): a rim ring that is filled, never stroked (a stroke is a bolt). */
function annulus(ctx, x, y, r0, r1) {
  ctx.beginPath();
  ctx.arc(x, y, rad(r1), 0, TAU);
  ctx.arc(x, y, rad(r0), 0, TAU, true);
  ctx.fill();
}

/** A radial gradient from (x, y, r0) to (x1, y1, r1) through `stops` ([offset, colour] pairs). */
function radial(ctx, x, y, r0, x1, y1, r1, stops) {
  const g = ctx.createRadialGradient(x, y, Math.max(0, r0) || 0, x1, y1, Math.max(0, r1) || 0);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

const NET_NODES = 42; // US-0426 glow pass: the geodesic wireframe's nodes (the person's sphere picture)
const NET_LINKS = 4; // each node joined to its nearest four
const NET_SPIN_HZ = 0.05; // an active sphere's network turns once in 20 s
const SPHERE_HALO = 2.4; // the outer halo reaches this many radii out
const RAYS = 14; // a faint starburst of rays around each sphere, fainter than the picture
const EDGE_PIECES = 36; // the plasma edge is laid in this many pieces round the circle
const EDGE_DRIFT = 0.6; // how fast its knots drift round (noise units a second)
const EDGE_FLICKER_HZ = 2; // its flicker (NFR6: at most 3)

const NET_DOTS = 24; // US-0427 FR2.1: the free dots, a second layer that turns against the wireframe
const DOT_SPIN_HZ = 0.035; // they turn the other way, a little slower, about another axis
/** US-0427 FR2.3: the farthest a wireframe node wanders from its place on the sphere (rad). */
export const NET_WANDER = 0.12;
const NET_MIN_R = 8; // US-9903 AC4: px; on a smaller sphere the net and the rays would only be a blot
const NET_BANDS = 4; // US-0427 FR3.3: depth bands the wireframe is stroked in
const EDGE_BANDS = 3; // US-0427 FR3.3: noise bands the plasma edge is stroked in
const WANDER_RATE = 0.15; // noise units a second: a slow wander
const NET_TIP = 0.35; // the view tips the sphere forward a little, so the poles are not face on

const unit = (v) => {
  const n = Math.hypot(...v) || 1;
  return v.map((c) => c / n);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** v turned `angle` radians about the unit `axis` (Rodrigues), right-handed. */
function turn3(v, axis, angle) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const k = cross(axis, v);
  const d = dot3(axis, v) * (1 - c);
  return [v[0] * c + k[0] * s + axis[0] * d, v[1] * c + k[1] * s + axis[1] * d, v[2] * c + k[2] * s + axis[2] * d];
}

const netCache = new Map();
/**
 * US-0426 glow pass: a sphere's geodesic wireframe: NET_NODES points spread evenly over a unit sphere (a Fibonacci spiral,
 * nudged by its name's `seed`), each joined to its NET_LINKS nearest. The shape is built once per seed and cached.
 * US-0427 FR2.1, FR2.2: with it a scatter of NET_DOTS free dots, each node's two tangent directions for its wander, and the
 * seed's own axes and phases for the two layers, so no two spheres turn in step.
 * ponytail: the cache never forgets a seed; fine for a session's few dozen agents.
 */
function netShape(seed) {
  if (netCache.has(seed)) return netCache.get(seed);
  const rnd = createRandom(seed);
  const nodes = Array.from({ length: NET_NODES }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / NET_NODES;
    const lon = i * Math.PI * (3 - Math.sqrt(5)) + rnd.range(-0.15, 0.15);
    const w = Math.sqrt(1 - y * y);
    return [Math.cos(lon) * w, y, Math.sin(lon) * w];
  });
  // the wireframe turns about a near-vertical axis, the dots about a near-horizontal one: different axes
  const axes = {
    net: { axis: unit([rnd.range(-0.4, 0.4), 1, rnd.range(-0.4, 0.4)]), phase: rnd.range(0, TAU) },
    dots: { axis: unit([1, rnd.range(-0.4, 0.4), rnd.range(-0.4, 0.4)]), phase: rnd.range(0, TAU) }
  };
  const dots = Array.from({ length: NET_DOTS }, () => {
    const y = rnd.range(-1, 1);
    const lon = rnd.range(0, TAU);
    const w = Math.sqrt(1 - y * y);
    return [Math.cos(lon) * w, y, Math.sin(lon) * w];
  });
  const tangents = nodes.map((p) => {
    const t1 = unit(cross(p, Math.abs(p[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    return [t1, cross(p, t1)];
  });
  const seen = new Set();
  const edges = [];
  nodes.forEach((p, i) => {
    const near = nodes
      .map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), j])
      .filter(([, j]) => j !== i)
      .sort((u, v) => u[0] - v[0])
      .slice(0, NET_LINKS);
    for (const [, j] of near) {
      const key = i < j ? `${i}:${j}` : `${j}:${i}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push([i, j]);
    }
  });
  const rest = nodes.flatMap((_, i) => [fbm(seed * 64 + 2 * i, 0), fbm(seed * 64 + 2 * i + 1, 0)]);
  const shape = { nodes, edges, dots, tangents, axes, rest };
  netCache.set(seed, shape);
  return shape;
}

/** US-0427 FR2.1, FR2.2: the axes and phases (radians) the wireframe and the free dots of seed `seed` turn by. */
export const netAxes = (seed) => netShape(seed).axes;

/**
 * US-0427 FR2.1–FR2.3: a sphere's two layers at `t` seconds (hold t at 0 for reduced motion), as unit vectors (x right,
 * y up, z to the viewer). Each wireframe node first wanders on the sphere by slow noise, at most NET_WANDER from its
 * place, its edges still joining the same nodes; then the wireframe turns NET_SPIN_HZ one way about its axis and the free
 * dots DOT_SPIN_HZ the other way about theirs, each from its seed's phase. `turn` false leaves the turning out (the
 * wander alone).
 */
export function sphereNet(seed, t = 0, turn = true) {
  const { nodes, edges, dots, tangents, axes, rest } = netShape(seed);
  const wandered = nodes.map((p, i) => {
    // measured from t = 0, so a node starts at its place; |fbm| <= 1 keeps each offset <= 0.7 NET_WANDER
    // US-0429 FR2.4: the noise at t = 0 (`rest`) is the same every frame, so it is worked out once per seed
    const off = (k) => 0.35 * NET_WANDER * (fbm(seed * 64 + 2 * i + k, t * WANDER_RATE) - rest[2 * i + k]);
    const [a, b] = [off(0), off(1)];
    const th = Math.hypot(a, b); // <= 0.99 NET_WANDER
    if (!th) return p;
    const [t1, t2] = tangents[i];
    const dir = [0, 1, 2].map((k) => (a * t1[k] + b * t2[k]) / th);
    return unit([0, 1, 2].map((k) => p[k] * Math.cos(th) + dir[k] * Math.sin(th)));
  });
  if (!turn) return { nodes: wandered, edges, dots };
  const spinNet = axes.net.phase + TAU * NET_SPIN_HZ * t;
  const spinDots = axes.dots.phase - TAU * DOT_SPIN_HZ * t;
  return {
    nodes: wandered.map((p) => turn3(p, axes.net.axis, spinNet)),
    edges,
    dots: dots.map((p) => turn3(p, axes.dots.axis, spinDots))
  };
}

/**
 * The view's forward tip: a unit vector to [x, y, depth] on screen in units of the radius (depth -1 back to 1 front).
 * US-0427 (the person: "the dots and lines in the sphere should follow the tilt as well", and "straight when the ring is
 * facing the camera"): the ring's tilt from facing the camera turns the sphere with it, the yaw about the vertical, then
 * the pitch added to the forward tip, as the name card turns (sphereLabel); an eased tilt turns the network smoothly.
 */
const tipper = (tilt = {}) => {
  const { yaw, pitch } = clampTilt(tilt);
  const q = (yaw * Math.PI) / 180;
  // as on the ring, a positive pitch brings the lower half near, so the sphere's front turns up
  const tip = NET_TIP - (pitch * Math.PI) / 180;
  const [cq, sq, ct, st] = [Math.cos(q), Math.sin(q), Math.cos(tip), Math.sin(tip)];
  return ([x0, y, z0]) => {
    const [x, z] = [x0 * cq - z0 * sq, z0 * cq + x0 * sq]; // positive yaw brings x > 0 near, as on the ring
    return [x, -(y * ct - z * st), y * st + z * ct];
  };
};

/** US-0427 FR1.3: a name glyph is never drawn smaller than this (px). */
export const SPHERE_LABEL_MIN = 4;
const LABEL_R = 0.92; // a line is at most this share of the sphere's diameter wide, just inside its surface
const LABEL_SCALE = 0.8; // the person: "a bit smaller font size"
/** US-9903 AC4: the least font scale a sphere's name is drawn at, so it is TEXT_MIN_PX on screen. */
const NAME_Z_MIN = TEXT_MIN_PX / (SPHERE_FONT * LABEL_SCALE);

/**
 * US-0427 (the person: "aidlc-developer-agent ... reads badly"): the name shown on a sphere: a leading `aidlc-` and a
 * trailing `-agent` of the agent type are dropped ("aidlc-developer-agent · 9c1d" shows "developer · 9c1d"). The hover
 * callout keeps the full name.
 */
export const sphereName = (name) =>
  String(name ?? '')
    .replace(/^aidlc-/i, '')
    .replace(/-agent(?=$|\s)/i, '');

/** US-0427 FR1.1: the name on the sphere's surface is drawn only when this is on; off, straight centred lines. */
export const NAME_3D = true;
const NAME_SPAN = 1.1; // rad: a line spans at most this far either side of the front, so it stays on the visible face
const NAME_FRONT = 0.8; // rad, US-9903 AC4: a name at its least readable size stays within this, where no letter is squeezed against the rim

/**
 * US-0427 FR1.1–FR1.4 (the person: "why can't we attach the text to the sphere's surface?"): a sphere's name lies on
 * its surface, one or two lines on latitudes just above and below the equator, centred on the point that faces the
 * viewer when the ring faces the camera, each glyph spaced along its line by its measured width (arc length = width /
 * radius). The points turn with exactly the network's rotation (tipper) and are projected as its nodes are, so the
 * text moves as one with the net and the ring; each glyph's affine is its projected position plus the projected east
 * (along the line) and north (up) tangents there, so curvature, foreshortening, slant and roll come from the sphere.
 * A glyph turning to the back fades out (`alpha`, 0 behind), like the net's back lines. `cx, cy` is the sphere's centre
 * on screen, `r` its radius, `z` the font scale; `measure(ch)` a glyph's width at SPHERE_FONT; a line longer than
 * ±NAME_SPAN is packed narrower. Returns { size, glyphs: [{ ch, m, alpha }] }, each `m` as ctx.transform arguments for
 * drawing the glyph at (0, 0) with textAlign left and textBaseline middle.
 */
export function sphereLabel(s, tilt = {}, measure = (ch) => String(ch).length * SPHERE_FONT * 0.6) {
  const size = Math.max(SPHERE_LABEL_MIN, SPHERE_FONT * LABEL_SCALE * (s.z ?? 1));
  const g = size / SPHERE_FONT;
  const lines = (s.lines ?? []).slice(0, 2);
  const R = s.r * 0.97; // where the net's nodes sit
  const turn = tipper(tilt);
  // a point or tangent given as seen with the ring facing the camera (x right, y down, z toward the viewer), back in the
  // sphere's own frame: the inverse of tipper's fixed forward tip, so tipper at facing gives it back unchanged
  const [ct, st] = [Math.cos(NET_TIP), Math.sin(NET_TIP)];
  const own = ([x, y, z]) => [x, -y * ct + z * st, y * st + z * ct];
  const glyphs = [];
  lines.forEach((line, li) => {
    const chars = [...line];
    const widths = chars.map((ch) => measure(ch) * g);
    const total = widths.reduce((a, b) => a + b, 0);
    const pack = Math.min(1, (2 * NAME_SPAN * R) / (total || 1));
    const phi = (-(li - (lines.length - 1) / 2) * 1.25 * size) / R; // latitude, the first line north
    const [cp, sp] = [Math.cos(phi), Math.sin(phi)];
    let along = (-total * pack) / 2;
    chars.forEach((ch, i) => {
      const lam = along / R; // longitude of the glyph's left edge, east to the right
      const [cl, sl] = [Math.cos(lam), Math.sin(lam)];
      const p = turn(own([sl * cp, -sp, cl * cp]));
      const east = turn(own([cl, 0, -sl]));
      const north = turn(own([-sl * sp, -cp, -cl * sp]));
      const mid = turn(own([Math.sin((along + (widths[i] * pack) / 2) / R) * cp, -sp, Math.cos((along + (widths[i] * pack) / 2) / R) * cp]));
      glyphs.push({
        ch,
        m: [east[0] * pack, east[1] * pack, -north[0], -north[1], (s.cx ?? 0) + p[0] * R, (s.cy ?? 0) + p[1] * R],
        alpha: Math.max(0, Math.min(1, mid[2] / 0.3)) // fades over the last 0.3 of depth before the rim
      });
      along += widths[i] * pack;
    });
  });
  return { size, glyphs };
}

/** US-0426 FR2.1, glow pass: a sphere's colour: a main agent's harness colour, a child agent's palette colour by its slot. */
const sphereColour = (s, themes) =>
  s.slot != null && themes.palette?.length
    ? themes.palette[s.slot % themes.palette.length]
    : (themes.harness?.[s.harness] ?? themes.harness?.unknown ?? themes.base.ink);

/**
 * US-0430 FR1.2: a sphere's gradients, built at the origin and drawn translated, so a sphere that floats keeps them.
 * Keyed by everything their stops read: colour, radius (to half a pixel), alpha (1/32) and pulse (1/16).
 * ponytail: bounded LRU of GRAD_CAP gradients, about four per sphere look; the quantised pulse steps the halo's
 * brightness by at most 0.3% of a channel.
 */
const GRADS = new Map();
const GRAD_CAP = 128;
const fillGradient = (ctx, key, x, y, r, build) => {
  ctx.translate(x, y);
  ctx.fillStyle = remember(GRADS, key, GRAD_CAP, build);
  dot(ctx, [0, 0], r);
  ctx.translate(-x, -y);
};

/** US-0430 FR1.2: a sphere's rays as [cos, sin, length per radius], from its name's seed, worked out once per name. */
const RAY_DIRS = new Map();
const RAYS_CAP = 64;
const raysOf = (name) =>
  remember(RAY_DIRS, name, RAYS_CAP, () => {
    const rnd = createRandom(strHash(name) ^ 0x5bd1e995);
    return Array.from({ length: RAYS }, (_, i) => {
      const ang = (TAU * (i + rnd.range(-0.3, 0.3))) / RAYS;
      return [Math.cos(ang), Math.sin(ang), rnd.range(0.4, 1.3)];
    });
  });

/**
 * US-0430 FR1.2: a still sphere's net (reduced motion, or an idle agent) tipped by the ring's tilt, once per name and tilt;
 * a live one wanders and turns, so it is worked out each frame as before.
 */
const NETS = new Map();
const NETS_CAP = 64;
const netOf = (name, live, t, tilt) => {
  const make = () => {
    const layers = sphereNet(strHash(name), t);
    const tipped = tipper(tilt);
    return { nodes: layers.nodes.map(tipped), edges: layers.edges, dots: layers.dots.map(tipped) };
  };
  return live ? make() : remember(NETS, `${name}|${tilt.yaw ?? 0}|${tilt.pitch ?? 0}`, NETS_CAP, make);
};

/**
 * US-0426 FR2.1–FR2.3, NFR6, glow pass: one agent as a plasma ball, drawn additively so overlapping spheres blend: a wide
 * soft halo and a faint starburst of rays past its rim, a see-through body (its glow from the halo, US-0427: no blur), a
 * brighter fresnel edge, a turning geodesic wireframe with bright front nodes (the person's sphere picture), a thick
 * bright rim, a faint core that keeps the name readable, and a small highlight. While its agent is active and motion is
 * on, the rim pulses SPHERE_PULSE_HZ times a second, the rays twinkle and the wireframe turns slowly; under reduced
 * motion all hold still. The name is wrapped inside (fitSphere) and lies on the surface (sphereLabel).
 * US-0427 FR3.3: four gradients and at most 13 strokes a sphere each frame: the net in NET_BANDS depth bands, the rays in
 * 3 fading steps, the edge in EDGE_BANDS noise bands of two strokes each.
 * ponytail: cache a sprite per colour if very many agents run.
 */
function drawSphere(ctx, s, themes, now, motion, P, zoom = 1, tilt = {}) {
  const rgb = sphereColour(s, themes);
  const [x, y, k] = P(s.x, s.y); // US-0424 FR2.2: a near sphere is larger
  const r = s.r * k;
  const a = s.alpha;
  const live = motion && s.active;
  const pulse = live ? 0.5 + 0.5 * Math.sin((now / 1000) * TAU * SPHERE_PULSE_HZ) : 0.5;
  const glow = s.active ? 1 : 0.6;
  // US-0430 FR1.2: the gradients come from GRADS, keyed by what their stops read (quantised alpha and pulse)
  const [rq, aq, pq] = [Math.round(r * 2) / 2, Math.round(a * 32) / 32, Math.round(pulse * 16) / 16];
  const look = `${rgb}|${rq}|${aq}|${pq}|${glow}`;
  ctx.globalCompositeOperation = 'lighter';
  // The halo: the sphere's light spilling out into the dark, past its rim.
  fillGradient(ctx, `halo|${look}`, x, y, r * SPHERE_HALO, () =>
    radial(ctx, 0, 0, 0, 0, 0, rq * SPHERE_HALO, [
      [0, rgba(rgb, 0.15 * glow * aq)],
      [1 / SPHERE_HALO, rgba(rgb, (0.1 + 0.05 * pq) * glow * aq)],
      [0.7, rgba(rgb, 0.03 * glow * aq)],
      [1, rgba(rgb, 0)]
    ])
  );
  // The body: see-through, breathing with the pulse. US-0427 FR3.3: no blur; the halo above carries its glow.
  ctx.fillStyle = rgba(rgb, (0.12 + 0.04 * pulse) * a);
  dot(ctx, [x, y], r);
  // The fresnel edge: a glass ball is brightest where you look along its surface.
  fillGradient(ctx, `fresnel|${look}`, x, y, r, () =>
    radial(ctx, 0, 0, rq * 0.55, 0, 0, rq, [
      [0, rgba(rgb, 0)],
      [0.75, rgba(rgb, 0.16 * aq)],
      [1, rgba(towardWhite(rgb, 0.3), 0.5 * aq)]
    ])
  );
  if (a > 0 && r >= NET_MIN_R) {
    // The rays: a faint starburst out past the rim, each fading in three steps, twinkling slowly while active.
    // US-0427 FR3.3: one path per fading step, all rays in it. US-0430 FR1.2: their directions once per name (raysOf).
    // ponytail: the rays twinkle together now, not each on its own phase; per-ray paths cost RAYS x 3 strokes.
    const rays = raysOf(s.name);
    const tw = live ? 0.6 + 0.4 * Math.sin((now / 1000) * TAU * SPHERE_PULSE_HZ + (strHash(s.name) % 7)) : 0.8;
    ctx.lineWidth = Math.max(1, 0.7 * k); // US-9903 AC4: no line of a sphere is thinner than 1 px
    for (let j = 0; j < 3; j++) {
      ctx.strokeStyle = rgba(towardWhite(rgb, 0.4), 0.16 * (1 - j / 3) * tw * glow * a);
      ctx.beginPath();
      for (const [cx, cy, per] of rays) {
        const len = r * per;
        ctx.moveTo(x + cx * (r + (len * j) / 3), y + cy * (r + (len * j) / 3));
        ctx.lineTo(x + cx * (r + (len * (j + 1)) / 3), y + cy * (r + (len * (j + 1)) / 3));
      }
      ctx.stroke();
    }
    // The geodesic wireframe: thin lines between nodes, the front ones bright, the back ones faint, and a bright dot on
    // each front node, like the person's sphere picture. Nothing invisible is stroked.
    // US-0427 FR2: two layers that move against each other, the nodes wandering; still under reduced motion.
    // US-0427: both layers follow the ring's tilt; depth shading follows the turned positions. US-0430: a still net is cached.
    const net = netOf(s.name, live, live ? now / 1000 : 0, tilt);
    const at = (p) => [x + p[0] * r * 0.97, y + p[1] * r * 0.97];
    // US-0427 FR3.3: the edges in NET_BANDS depth bands, one path each, shaded by the band's middle depth
    ctx.lineWidth = Math.max(1, 0.5 * k); // US-9903 AC4
    const bands = Array.from({ length: NET_BANDS }, () => []);
    for (const [i, j] of net.edges) {
      const front = (net.nodes[i][2] + net.nodes[j][2] + 2) / 4;
      bands[Math.min(NET_BANDS - 1, Math.floor(front * NET_BANDS))].push([i, j]);
    }
    bands.forEach((edges, b) => {
      if (!edges.length) return;
      const front = (b + 0.5) / NET_BANDS;
      ctx.strokeStyle = rgba(towardWhite(rgb, 0.55), (0.05 + 0.4 * front * front) * a);
      ctx.beginPath();
      for (const [i, j] of edges) {
        ctx.moveTo(...at(net.nodes[i]));
        ctx.lineTo(...at(net.nodes[j]));
      }
      ctx.stroke();
    });
    // US-0429 FR2.4: the front nodes in one path, one fill instead of one each (US-0428's ranking: sphere ops next)
    ctx.fillStyle = rgba(towardWhite(rgb, 0.8), 0.7 * a);
    ctx.beginPath();
    for (const p of net.nodes) {
      if (p[2] <= 0.2) continue;
      const [nx, ny] = at(p);
      const nr = Math.max(0.5, 0.9 * k);
      ctx.moveTo(nx + nr, ny);
      ctx.arc(nx, ny, nr, 0, TAU); // US-9903 AC4: not through rad(), whose 2 px made every node a white blob
    }
    ctx.fill();
    // the free dots: smaller and dimmer, front half only, in one path
    ctx.fillStyle = rgba(towardWhite(rgb, 0.6), 0.45 * a);
    ctx.beginPath();
    for (const p of net.dots) {
      if (p[2] <= 0) continue;
      const [dx, dy] = at(p);
      const dr = Math.max(0.4, 0.6 * k);
      ctx.moveTo(dx + dr, dy);
      ctx.arc(dx, dy, dr, 0, TAU);
    }
    ctx.fill();
  }
  // The edge: a thin base line in the sphere's own colour, then a plasma edge laid in EDGE_PIECES pieces whose width,
  // brightness and soft glow follow slow noise round the circle (bright knots, faint gaps) and drift with time, with a
  // little flicker. The person: "the edge glow is too regular". Under reduced motion it holds still.
  const rim = k * Math.min(1, zoom) * grow(zoom); // glow pass: the border thins below 100% zoom and thickens above 125%
  ctx.fillStyle = rgba(rgb, (0.3 + 0.15 * pulse) * a);
  annulus(ctx, x, y, r - Math.max(1, rim), r); // US-9903 AC4: never under 1 px, nor the edge below
  const t = motion ? now / 1000 : 0;
  const seed = strHash(s.name);
  ctx.lineCap = 'round';
  // US-0427 FR3.3: the pieces go into EDGE_BANDS noise bands, each band one glow path and one edge path, so the knots
  // and gaps stay while the strokes drop from 2 x EDGE_PIECES to 2 x EDGE_BANDS.
  // ponytail: a band shares one width and flicker; finer bands if the edge looks stepped.
  const pieces = Array.from({ length: EDGE_BANDS }, () => []);
  for (let i = 0; i < (a > 0 ? EDGE_PIECES : 0); i++) {
    const n = Math.max(0, Math.min(1, 0.5 + 0.6 * fbm(seed, i * 0.45 + t * EDGE_DRIFT)));
    pieces[Math.min(EDGE_BANDS - 1, Math.floor(n * EDGE_BANDS))].push(i);
  }
  pieces.forEach((idx, b) => {
    if (!idx.length) return;
    const n = (b + 0.5) / EDGE_BANDS;
    const flick = 0.85 + 0.15 * Math.sin(TAU * EDGE_FLICKER_HZ * t + b * 1.7);
    const w = Math.max(1, rim * (0.4 + 3.2 * n * n));
    const arcs = (rr) => {
      ctx.beginPath();
      for (const i of idx) {
        const [a0, a1] = [(TAU * i) / EDGE_PIECES, (TAU * (i + 1)) / EDGE_PIECES];
        ctx.moveTo(x + rr * Math.cos(a0), y + rr * Math.sin(a0));
        ctx.arc(x, y, rad(rr), a0, a1);
      }
      ctx.stroke();
    };
    // the soft, uneven outer glow
    ctx.strokeStyle = rgba(rgb, 0.12 * n * flick * a);
    ctx.lineWidth = w * 3;
    arcs(r);
    // the edge itself: its own colour, warming towards white only in the brightest knots
    ctx.strokeStyle = rgba(towardWhite(rgb, 0.1 + 0.5 * n * n), Math.min(FLASH_ALPHA, (0.15 + 0.65 * n) * flick * (0.8 + 0.2 * pulse) * a));
    ctx.lineWidth = w;
    arcs(r - w / 2);
  });
  // A faint core: the centre stays dark enough for the name to read.
  fillGradient(ctx, `core|${look}`, x, y, r * 0.5, () =>
    radial(ctx, 0, 0, 0, 0, 0, rq * 0.5, [
      [0, rgba(rgb, (0.12 + 0.06 * pq) * glow * aq)],
      [1, rgba(rgb, 0)]
    ])
  );
  const [hx, hy] = [x - 0.38 * r, y - 0.42 * r];
  fillGradient(ctx, `light|${rq}|${aq}`, hx, hy, r * 0.3, () =>
    radial(ctx, 0, 0, 0, 0, 0, rq * 0.3, [
      [0, rgba('255,255,255', 0.28 * aq)],
      [1, 'rgba(255,255,255,0)']
    ])
  );
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * US-9903 AC4: the spheres' names, over all the spheres, so an overlapping one does not hide them. A name with no room
 * inside its sphere stands just under it, or just over it when another sphere or name is under it.
 * ponytail: two places to choose from; with both taken in a tight crowd it stands under its sphere all the same.
 */
export function drawSphereNames(ctx, placed, themes, now, P, tilt = {}, sprites = false) {
  const beside = []; // the boxes of the names drawn beside their spheres
  for (const main of [false, true]) for (const s of placed) if (Boolean(s.main) === main) drawSphereName(ctx, s, placed, themes, now, P, tilt, sprites, beside);
}

function drawSphereName(ctx, s, placed, themes, now, P, tilt, sprites, beside) {
  if (!s.lines.length) return;
  const rgb = sphereColour(s, themes);
  const [x, y, k] = P(s.x, s.y);
  const [r, a] = [s.r * k, s.alpha];
  // The name, crisp and lit by its sphere. US-0427 FR1: a card in 3D at the sphere's centre, in perspective.
  const z = Math.max(NAME_Z_MIN, k * (s.u ?? 1) * (s.fs ?? 1)); // glow pass: the name follows the sphere's zoom, in its fitted size
  if (sprites && s.inside && NAME_3D && nameSprite(ctx, s, x, y, r, z, tilt, rgb, a, now)) return; // US-0428 FR3
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = rgba(rgb, 1);
  ctx.shadowBlur = 2 * a; // US-0427 (the person: more see-through): a soft glow and alpha 0.6, so the network shows through
  ctx.fillStyle = rgba(towardWhite(rgb, 0.8), 0.6 * a);
  if (!s.inside) {
    ctx.font = `bold ${SPHERE_FONT * z}px ${FONT}`;
    const line = 1.25 * SPHERE_FONT * z;
    const w = ctx.measureText(s.lines[0]).width;
    const free = (at) =>
      !placed.some((o) => o !== s && Math.hypot(o.x * k - x, o.y * k - at) < o.r * k) &&
      !beside.some((b) => Math.abs(b.y - at) < line && Math.abs(b.x - x) < (b.w + w) / 2);
    const under = y + r + 0.6 * line;
    const at = [under, y - r - 0.6 * line].find(free) ?? under;
    beside.push({ x, y: at, w });
    ctx.fillText(s.lines[0], x, at);
  } else {
    const size = Math.max(SPHERE_LABEL_MIN, SPHERE_FONT * LABEL_SCALE * z);
    if (!NAME_3D) {
      // the approved straight, centred lines, until the 3D card is approved
      ctx.font = `bold ${size}px ${FONT}`;
      s.lines.slice(0, 2).forEach((line, i, all) => ctx.fillText(line, x, y + (i - (all.length - 1) / 2) * 1.25 * size, 2 * r * LABEL_R));
    } else paintName(ctx, s.lines, x, y, r, z, tilt);
  }
  ctx.shadowBlur = 0;
}

/** US-0427 FR1: the name's glyphs on the sphere's surface (sphereLabel), in the fill and glow already set on `ctx`. */
function paintName(ctx, lines, x, y, r, z, tilt) {
  // widths measured at a large size and scaled, since tiny sizes round them and the glyphs would not join
  ctx.font = `bold 100px ${FONT}`;
  const measure = (ch) => (ctx.measureText(ch).width * SPHERE_FONT) / 100;
  const label = sphereLabel({ cx: x, cy: y, r, z, lines }, tilt, measure);
  ctx.font = `bold ${label.size}px ${FONT}`;
  ctx.textAlign = 'left';
  for (const gl of label.glyphs) {
    if (gl.alpha <= 0) continue; // on the back of the sphere
    ctx.save();
    ctx.globalAlpha *= gl.alpha;
    ctx.transform(...gl.m);
    ctx.fillText(gl.ch, 0, 0);
    ctx.restore();
  }
}

/**
 * US-0428 FR3 (the trace's second cost: a long draw list, one blurred glyph after another, replayed on the GPU): a
 * sphere's name is painted once, glow and all, into a sprite kept per sphere, and stamped at its centre each frame with
 * the sphere's alpha. The sprite is rebuilt when the name, tilt, colour or device scale change, or when the radius or
 * font scale move a step (0.5 px, 1/100), so a floating sphere does not rebuild it every frame. While a drag or zoom
 * changes it frame after frame it is not rebuilt at all: the name is drawn directly (returns false) until its new look
 * has held for NAME_HOLD_MS, then built once.
 * ponytail: painted at full alpha, so during a fade the glow is 2 px, not 2 x alpha px; invisible at that size.
 * Bounded: one sprite per sphere, replaced in place (the old canvas freed), at most NAME_CAP (16) spheres, least
 * recently drawn dropped first. A sprite is (r + font + 6) x 2 CSS px a side, about 150 x 150 device px at scale 2 for a
 * 30 px sphere (90 KB), so the cache stays under about 1.5 MB for 16 spheres of that size.
 */
const NAMES_CACHE = new Map();
const NAME_CAP = 16;
const NAME_HOLD_MS = 200;
function nameSprite(ctx, s, x, y, r, z, tilt, rgb, a, now) {
  const dpr = deviceScale(ctx);
  const [rq, zq] = [Math.round(r * 2) / 2, Math.round(z * 100) / 100];
  const key = `${s.lines.join('\n')}|${rq}|${zq}|${tilt.yaw}|${tilt.pitch}|${rgb}|${dpr}`;
  let hit = NAMES_CACHE.get(s.name);
  if (hit && hit.key !== key) {
    if (hit.seen !== key) [hit.seen, hit.seenAt] = [key, now];
    if (now - hit.seenAt < NAME_HOLD_MS) return false;
  }
  NAMES_CACHE.delete(s.name); // re-set below: the most recently drawn sphere goes to the back
  if (hit?.key !== key) {
    free(hit);
    if (NAMES_CACHE.size >= NAME_CAP) {
      const [oldName, old] = NAMES_CACHE.entries().next().value;
      free(old);
      NAMES_CACHE.delete(oldName);
    }
    const size = Math.max(SPHERE_LABEL_MIN, SPHERE_FONT * LABEL_SCALE * zq);
    const half = Math.ceil(rq + size + 6);
    const canvas = offscreen(2 * half * dpr, 2 * half * dpr);
    const off = canvas.getContext('2d');
    off.scale(dpr, dpr);
    off.textBaseline = 'middle';
    off.shadowColor = rgba(rgb, 1);
    off.shadowBlur = 2;
    off.fillStyle = rgba(towardWhite(rgb, 0.8), 0.6);
    paintName(off, s.lines, half, half, rq, zq, tilt);
    hit = { key, canvas, half };
  }
  NAMES_CACHE.set(s.name, hit);
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.drawImage(hit.canvas, x - hit.half, y - hit.half, 2 * hit.half, 2 * hit.half);
  ctx.restore();
  return true;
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

/**
 * US-0419: corner brackets, in canvas coordinates, so the field reads as a display. US-0426 (the person: "fix this edge
 * in the LCARS elbow"): the top-left one is left out, since the frame's elbow already turns that corner.
 */
function drawBrackets(ctx, geo, themes) {
  const ink = themes.base.ink;
  const m = 12;
  const arm = 26;
  const t = 2;
  ctx.save();
  ctx.fillStyle = rgba(ink, 0.18);
  for (const [x, y, dx, dy] of [
    [geo.w - m, m, -1, 1],
    [m, geo.h - m, 1, -1],
    [geo.w - m, geo.h - m, -1, -1]
  ]) {
    ctx.fillRect(dx > 0 ? x : x - arm, y - (dy > 0 ? 0 : t), arm, t);
    ctx.fillRect(x - (dx > 0 ? 0 : t), dy > 0 ? y : y - arm, t, arm);
  }
  ctx.restore();
}

/**
 * Motion only, while bolts are live: the vendor ring's pulse (ring.js `pulse`, once a second), drawn as a band so it bends
 * with the projection. US-0426 FR1.4: the radar sweep and the turning tick are gone, so a quiet ring does not move.
 */
function drawPulse(ctx, geo, themes, t, load, P) {
  const z = geo.zoom;
  const p = Math.exp(-(((t % 1) + 1) % 1) * 14) * (0.35 + 0.65 * load);
  ctx.fillStyle = rgba(themes.base.ink, 0.15 + 0.6 * p);
  band(ctx, P, geo.ri - 2 * z, Math.max(1, (1 + 2 * p) * z)); // US-9903 AC4
}

/**
 * US-0428 FR5 (the person, 2026-12-07: yes): after this long without a new snapshot or pointer movement the view's loop
 * stops, even while an agent is active (which otherwise never settles); longer than any bolt, afterglow or float ease.
 */
export const IDLE_MS = 10 * 1000;

/**
 * US-0426 FR5.2: true when nothing on the instrument changes from frame to frame: no layout ease or ring cross-fade
 * running, no sphere fading, no active agent pulsing, no flash and no bolt live. With motion off it is always settled.
 * ponytail: a file mark's 10-minute fade only moves on the next redraw (a new snapshot, hover or drag); fine for a fade.
 */
export function isSettled(scene, display, now, { spheres = [], fade = null, motion = true } = {}) {
  if (!motion) return true;
  if (display && display.from !== display.to && now - display.t0 < LAYOUT_EASE_MS) return false;
  if (fade && now - fade.t0 < LAYOUT_EASE_MS) return false;
  if (spheres.some((s) => s.alpha !== s.target || s.fl > 0 || (s.rt != null && Math.abs(s.r / (s.u ?? 1) - s.rt) > 1e-6))) return false;
  // US-0427 FR3.2: the frame drawFrame just drew says whether it was busy; it is not worked out a second time
  const frame = spheres.frame;
  const isBusy = frame?.scene === scene && frame.at === now ? frame.busy : busy(scene, now);
  return !isBusy && admitFlashes(scene.flashes ?? [], now).length === 0;
}

/**
 * US-0426: something is going on: an agent is active, a bolt is live, or a struck dot's energy still lingers (timed by
 * the same strike clock the bolts use). The spheres float only then (floatSpheres), so an idle view still stops its loop.
 * US-0427 FR3.2: `live` is the frame's live links when the caller has them already.
 */
function busy(scene, now, live = null) {
  for (const a of scene.agents.values()) if (a.active) return true;
  if ((live ?? liveLinks(scene, now)).length > 0) return true;
  const shown = (t) => SHOWN.get(touchId(t)) ?? t.at;
  return (scene.files ?? []).some((f) => hitGlow(f, now, fileStrike(scene, f, shown)) > 0);
}

// The person: "do not move them too fast" and "a bit too fast. slow them down. it is for effect only": amplitude and
// periods are set so a floating sphere never moves faster than FLOAT_SPEED radii a second:
// FLOAT_AMP x 2 pi / shortest period x sqrt 2 (both axes) = 0.16 x 0.209 x 1.41 = 0.047.
export const FLOAT_SPEED = 0.05; // radii a second, at most, once floating
const FLOAT_AMP = 0.16; // a sphere drifts up to this share of its radius from its resting place, an axis
const FLOAT_PERIOD = [30, 40]; // s: each of a sphere's sines takes this long a cycle (seeded per agent)
export const FLOAT_EASE_MS = 5000; // the float fades in on activity and out to rest when all is idle in this long
const FLOAT_MAX_OVERLAP = 0.7; // floating spheres may overlap by at most this share of the smaller one's diameter

/**
 * US-0426 (the person: "the spheres can float within the centre perimeter independent of each other"): each placed
 * sphere (base units) drifts round its resting place on its own smooth path, two slow sines an axis whose periods
 * (FLOAT_PERIOD) and phases are seeded by its name, so no two move in step. The float's strength `fl` (0..1) eases towards 1
 * while `lively`, else back to 0 over FLOAT_EASE_MS, from where `prev` left it. Floating spheres stay inside the
 * cluster's 0.7 x SPHERE_BASE_RI and are pushed apart past FLOAT_MAX_OVERLAP. `rx`, `ry` keep the resting place.
 * ponytail: one pass of pairwise pushes, O(n^2); fine for a handful of agents, iterate if a crowd ever jams.
 */
export function floatSpheres(placed, now, prev = [], lively = false) {
  const was = new Map(prev.map((p) => [p.name, p]));
  const out = placed.map((p) => {
    const q = was.get(p.name);
    const step = q?.at != null ? Math.max(0, now - q.at) / FLOAT_EASE_MS : 0;
    const from = q?.fl ?? 0;
    const fl = lively ? Math.min(1, from + step) : Math.max(0, from - step);
    const out = { ...p, rx: p.x, ry: p.y, fl };
    if (!fl) return out;
    const rnd = createRandom(strHash(p.name));
    const t = now / 1000;
    const wave = () => {
      const [p1, p2, f1, f2] = [rnd.range(...FLOAT_PERIOD), rnd.range(...FLOAT_PERIOD), rnd.range(0, TAU), rnd.range(0, TAU)];
      return 0.6 * Math.sin((TAU * t) / p1 + f1) + 0.4 * Math.sin((TAU * t) / p2 + f2);
    };
    const ease = fl * fl * (3 - 2 * fl);
    out.x += wave() * FLOAT_AMP * p.r * ease;
    out.y += wave() * FLOAT_AMP * p.r * ease;
    return out;
  });
  for (let i = 0; i < out.length; i++)
    for (let j = i + 1; j < out.length; j++) {
      const [a, b] = [out[i], out[j]];
      const need = a.r + b.r - 2 * FLOAT_MAX_OVERLAP * Math.min(a.r, b.r);
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
      if (d >= need) continue;
      const push = (need - d) / 2;
      const [nx, ny] = [(b.x - a.x) / d, (b.y - a.y) / d];
      [a.x, a.y, b.x, b.y] = [a.x - nx * push, a.y - ny * push, b.x + nx * push, b.y + ny * push];
    }
  const limit = 0.7 * SPHERE_BASE_RI;
  for (const o of out) {
    const d = Math.hypot(o.x, o.y);
    if (d + o.r > limit && d > 0) [o.x, o.y] = [(o.x * Math.max(0, limit - o.r)) / d, (o.y * Math.max(0, limit - o.r)) / d];
  }
  return out;
}

const WEDGES = 48;

/**
 * US-0424 FR2.1, FR2.2: the ring texture through the perspective projection, with a soft instrument shadow. Flat, it is
 * stamped once; tilted, each of WEDGES wedges is cut into two bands of two triangles, and each triangle is stamped
 * through the affine map that takes it exactly onto its projected corners.
 * ponytail: 192 clipped stamps per tilted frame; fewer WEDGES, or a projected texture cached per tilt, if a frame runs slow.
 */
/**
 * US-0427 FR3.6: a tilted ring's picture, kept per ring texture and drawn again until the tilt, zoom, size or colours
 * change, so a still tilted view stamps its 192 clipped triangles once instead of every frame.
 */
/**
 * US-0428 FR3 (the 2026-12-08 trace: the flat ring's shadow was blurred every frame): the ring, its shadow included, is
 * painted once per ring, view, size, scale and colour into a canvas and stamped each frame, flat or tilted.
 * US-9903 AC4 (the person: poor quality "when zoomed in hard"): above 100% the canvas is the stage, and only the wedges
 * in view are painted, as lines and text at the screen's own pixels, so nothing is stretched. Painting them takes longer
 * than a frame, so while a gesture moves the view (`geo.soft`) the 100% texture is stamped straight on the view.
 * ponytail: at most RING_CAP (2: the ring and the one fading out) canvases, of about 2 x 1.3 ring radii up to 100%, else
 * the stage, at device scale; the oldest is freed past that, and all by releaseSprites on a resize or when the view closes.
 */
const RING_CACHE = new Map();
const RING_CAP = 2;

function drawRing(ctx, ring, geo, themes, P, flat, tiltKey = '') {
  // US-0427: built at the canvas's device pixels (the view's devicePixelRatio transform), so it is sharp on retina
  const s = deviceScale(ctx);
  const zoomed = geo.zoom > 1 && Boolean(ring.paint); // the tests' stub rings have neither paint nor prepare
  // the perspective brings the near side up to ~1.2x closer; the margin holds the shadow's blur and offset
  const half = Math.ceil((geo.ro + 40 * geo.zoom) * 1.3 + 60);
  const [x, y, w, h] = zoomed ? [-geo.ox, -geo.oy, geo.w, geo.h] : [-half, -half, 2 * half, 2 * half];
  const key = `${flat ? 'flat' : tiltKey}|${geo.ri}|${geo.ro}|${geo.zoom}|${x}|${y}|${s}|${themes.base.ring}|${themes.base.ink}`;
  let hit = RING_CACHE.get(ring);
  const part = zoomed ? { x0: x, y0: y, x1: x + w, y1: y + h, soft: Boolean(geo.soft) } : null;
  if (hit?.key !== key && part?.soft) {
    ring.prepare?.(s, 1);
    return paintRing(ctx, ring, geo, themes, P, flat, part);
  }
  if (hit?.key !== key) {
    RING_CACHE.delete(ring);
    const canvas = hit?.canvas ?? offscreen(1, 1); // a gesture paints into the same one
    const [pw, ph] = [Math.ceil(w * s), Math.ceil(h * s)];
    const off = canvas.getContext('2d');
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
    else off.clearRect(0, 0, pw, ph);
    off.save();
    off.scale(s, s);
    off.translate(-x, -y);
    if (!zoomed) ring.prepare?.(s, geo.zoom); // US-9903 AC4: the texture at the size it is shown
    paintRing(off, ring, geo, themes, P, flat, part);
    off.restore();
    if (RING_CACHE.size >= RING_CAP) {
      const [oldRing, old] = RING_CACHE.entries().next().value;
      free(old);
      RING_CACHE.delete(oldRing);
    }
    RING_CACHE.set(ring, (hit = { key, canvas }));
  }
  ctx.drawImage(hit.canvas, x, y, w, h);
}

/** `part`: the stage's rectangle around the ring's centre when only what is in view is painted, as lines (`soft`: stamped from the texture); else null. */
function paintRing(ctx, ring, geo, themes, P, flat, part = null) {
  const z = geo.zoom;
  ctx.save();
  ctx.shadowColor = rgba(themes.base.ink, 0.45);
  ctx.shadowBlur = flat && part?.soft ? 0 : 18; // blurring the whole stretched texture each frame of a pan is the slow part
  ctx.shadowOffsetY = 12;
  if (flat && (!part || part.soft)) {
    ctx.scale(z, z);
    ring.draw(ctx, 0);
    ctx.restore();
    return;
  }
  ctx.fillStyle = themes.base.ring;
  band(ctx, P, (geo.ri + geo.ro) / 2, geo.ro - geo.ri);
  ctx.restore();
  if (flat) {
    ctx.save();
    ctx.scale(z, z);
    ring.paint(ctx, z);
    ctx.restore();
    return;
  }
  const radii = [geo.ri - 2 * z, geo.ro, geo.ro + 40 * z];
  const pt = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  const outside = (tri) => {
    const [xs, ys] = [0, 1].map((i) => tri.map((p) => xy(P, p)[i]));
    return Math.max(...xs) < part.x0 - 2 || Math.min(...xs) > part.x1 + 2 || Math.max(...ys) < part.y0 - 2 || Math.min(...ys) > part.y1 + 2;
  };
  for (let k = 0; k < WEDGES; k++) {
    const [a0, a1] = [(k * TAU) / WEDGES, ((k + 1) * TAU) / WEDGES];
    const stamp = (tri) => {
      if (part && outside(tri)) return;
      stampTriangle(ctx, z, tri, P, () => (part && !part.soft ? ring.paint(ctx, z, a0, a1) : ring.draw(ctx, 0)));
    };
    for (let j = 0; j < 2; j++) {
      const [r0, r1] = [radii[j], radii[j + 1]];
      stamp([pt(r0, a0), pt(r1, a0), pt(r1, a1)]);
      stamp([pt(r0, a0), pt(r1, a1), pt(r0, a1)]);
    }
  }
}

/** One triangle of the ring, drawn by `draw`, clipped 1 px wide of its edges so neighbours meet without a seam. */
function stampTriangle(ctx, z, tri, P, draw) {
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
  draw();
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

const BOLT_POINTS = 64; // US-0426 glow pass: enough samples for a fine crackle (was 28, US-0425 FR1.1)
const BOLT_JAG = 0.1; // glow pass: the zig-zag's widest swing, as a share of the bolt's length ...
const BOLT_JAG_MAX = 30; // ... and in px at most
const JAG_OCTAVES = [
  [16, 1], // a slow meander every 16 samples
  [6, 0.5], // kinks every 6
  [2, 0.3], // smaller ones every 2
  [1, 0.2] // and a crackle at every sample
];
const JAG_NORM = 2; // the octave weights' sum, so the swing stays within BOLT_JAG

/** US-0426 glow pass: the point at share t along the polyline `pts` (evenly sampled). */
const along = (pts, t) => {
  const k = Math.min(1, Math.max(0, t)) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(k));
  const u = k - i;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u];
};

/**
 * US-0422 FR5, US-0425 FR1.1, US-0426 FR3 (glow pass, "more of a lightning effect"): a lightning bolt from `from` to `to`:
 * one gentle bow, broken by a fractal zig-zag (big kinks, smaller kinks and a crackle) that is pinned to both anchors,
 * sampled at 64 points, with 2 to 4 jagged forks, 3 to 5 sparks and 2 or 3 uneven glow spots (`blooms`). The bow and the
 * sparks belong to the link (`seed`); the zig-zag, forks and blooms belong to the strike `frame`, so each re-strike is a
 * new bolt along the same way. `upto` (0..1) cuts it at that share of its way out, for a strike that grows from the sphere
 * (step 27a); forks, sparks and blooms past the tip are left out.
 */
export function boltPath(seed, from, to, upto = 1, frame = 0) {
  const rnd = createRandom(seed);
  const shape = createRandom((seed ^ Math.imul(frame + 1, 0x9e3779b1)) >>> 0);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const len = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / len, dx / len];
  const bow = (rnd.chance(0.5) ? 1 : -1) * rnd.range(0.03, 0.09) * len;
  const amp = Math.min(BOLT_JAG_MAX, BOLT_JAG * len);
  const last = BOLT_POINTS - 1;
  const knots = JAG_OCTAVES.map(([step]) => Array.from({ length: Math.ceil(last / step) + 2 }, () => shape.range(-1, 1)));
  const jag = (i) =>
    JAG_OCTAVES.reduce((sum, [step, w], o) => {
      const j = Math.floor(i / step);
      const u = i / step - j;
      return sum + w * (knots[o][j] + (knots[o][j + 1] - knots[o][j]) * u);
    }, 0) / JAG_NORM;
  const full = Array.from({ length: BOLT_POINTS }, (_, i) => {
    if (i === 0) return from;
    if (i === last) return to;
    const t = i / last;
    const off = 4 * t * (1 - t) * bow + jag(i) * amp * Math.sin(Math.PI * t) ** 0.7;
    return [from[0] + dx * t + nx * off, from[1] + dy * t + ny * off];
  });
  const end = Math.min(1, Math.max(0, upto));
  const core = end === 1 ? full : full.map((_, i) => (i === 0 ? from : along(full, (end * i) / last)));
  const forks = [];
  for (let n = shape.int(2, 4); n > 0; n--) {
    const root = shape.int(4, last - 6);
    const turn = shape.range(0.35, 0.8) * (shape.chance(0.5) ? 1 : -1);
    const span = shape.range(0.1, 0.24) * len;
    const [ux, uy] = [full[root + 1][0] - full[root][0], full[root + 1][1] - full[root][1]];
    const ul = Math.hypot(ux, uy) || 1;
    const [fx, fy] = [(Math.cos(turn) * ux - Math.sin(turn) * uy) / ul, (Math.sin(turn) * ux + Math.cos(turn) * uy) / ul];
    const fork = [full[root]];
    for (let k = 1; k <= 10; k++) {
      const wob = shape.range(-0.5, 0.5) * (span / 10);
      fork.push([full[root][0] + fx * span * (k / 10) - fy * wob, full[root][1] + fy * span * (k / 10) + fx * wob]);
    }
    if (root / last <= end) forks.push(fork);
  }
  const blooms = [];
  for (let n = shape.int(2, 3); n > 0; n--) {
    const i = shape.int(3, last - 2);
    const r = shape.range(1.2, 2.8);
    if (i / last <= end) blooms.push({ x: full[i][0], y: full[i][1], r });
  }
  const sparks = [];
  for (let n = rnd.int(3, 5); n > 0; n--) {
    const t = rnd.range(0.15, 0.85);
    const off = rnd.range(-7, 7);
    const spark = { r: rnd.range(0.8, 1.6), phase: rnd.range(0, TAU) };
    const [x, y] = along(full, t);
    if (t <= end) sparks.push({ ...spark, x: x + nx * off, y: y + ny * off });
  }
  return { core, forks, blooms, sparks, glowSeed: shape.int(1, 1e6) };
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

/** US-0426 glow pass ("more of a lightning effect"): a jagged path through `pts`, straight segments with sharp corners. */
const strokePath = (ctx, pts) => {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
  ctx.stroke();
};

/**
 * US-0425 FR2: a colour mixed `k` of the way towards white, for the hot core of a bolt.
 * US-0430 FR1.2: kept by colour and share in WHITE, a bounded LRU of WHITE_CAP strings, so a frame does not split, map and
 * join the same colour again for every sphere band, ray step and mark.
 */
const WHITE = new Map();
const WHITE_CAP = 512;
export const towardWhite = (rgb, k) =>
  remember(WHITE, `${rgb}|${k}`, WHITE_CAP, () =>
    rgb
      .split(',')
      .map((v) => Math.round(+v + (255 - v) * k))
      .join(',')
  );

/** US-0430 FR1.2: the sizes of the per-frame caches (for the tests). */
export const sceneCacheSizes = () => ({
  white: WHITE.size,
  gradients: GRADS.size,
  rays: RAY_DIRS.size,
  nets: NETS.size,
  markLayers: MARK_LAYER ? 1 : 0,
  markLayerBuilds
});

/** US-0426 FR3, NFR6: a tendril's sparks shimmer this often a second (at most 3). */
export const SPARK_HZ = 2;
/** US-0426 glow pass, NFR6: the torn glow flickers and the bolt re-strikes in a new shape this often a second (at most 3). */
const GLOW_HZ = 2.5;
export const RESTRIKE_HZ = 2;

/**
 * US-0428 FR3 (the 2026-12-08 trace: per-frame shadowBlur strokes kept the GPU at 100% and its memory at 7-10 GB): a
 * stroke's glow is two wider, faint strokes in the `halo` colour under it, added as light, instead of a blurred shadow.
 * The halos have round joins, so the bolt's sharp corners make no long mitre spikes.
 */
function glowStroke(ctx, pts, colour, alpha, width, blur, halo = colour) {
  if (blur > 0) {
    const join = ctx.lineJoin;
    ctx.lineJoin = 'round';
    for (const [k, a] of [
      [1.4, 0.16],
      [0.6, 0.3]
    ]) {
      ctx.strokeStyle = rgba(halo, alpha * a);
      ctx.lineWidth = width + blur * k;
      strokePath(ctx, pts);
    }
    ctx.lineJoin = join;
  }
  ctx.strokeStyle = rgba(colour, alpha);
  ctx.lineWidth = width;
  strokePath(ctx, pts);
}

/** US-0426 glow pass: a short white-hot run along a tendril (the leader, an energy packet), glowing in the bolt's `rgb`. */
function hotRun(ctx, pts, colour, alpha, width, glow, rgb) {
  if (pts.length < 2) return;
  glowStroke(ctx, pts, colour, alpha, width, glow, rgb);
}

/** A filled dot of radius r at p. */
const dot = (ctx, p, r) => {
  ctx.beginPath();
  ctx.arc(p[0], p[1], rad(r), 0, TAU);
  ctx.fill();
};

/**
 * US-0424 FR4.3, US-0425 FR2, US-0426 FR3 (glow pass): one lightning bolt as layered additive light: a mottled, flickering
 * cloud of glow in its colour, jagged forks, a glowing coloured body and a thin white-hot core; then a dot at its tip and
 * its faint sparks, which shimmer SPARK_HZ times a second with `time` (seconds; hold it at 0 for reduced motion). No
 * alpha above the `core` given (<= 0.8).
 * ponytail: at most BLOBS_PER_BOLT stamped blobs plus its blooms and a few haloed strokes per bolt, at most FLASH_CAP bolts.
 */
const BLOBS_PER_BOLT = 12;
/**
 * US-0429 FR2.3: `only` splits a settled bolt in two: `'body'` (forks, root, channel and tip, the same between re-strikes
 * but for brightness, so drawLinks caches it) and `'live'` (the flickering glow, leader, packet, impact and sparks).
 * All of it is added as light, so the two halves drawn apart add up to the whole.
 */
export function strokeBolt(
  ctx,
  bolt,
  rgb,
  { core, sparks = 0, width, glow, time = 0, head = false, surge = 1, impact = null, pulse = null, scale = 1, root = 0, only = 'all' }
) {
  const body = only !== 'live';
  const live = only !== 'body';
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowBlur = 0; // US-0428: every glow below is drawn, none blurred
  const hot = towardWhite(rgb, 0.92);
  // `surge` (>= 1) is the return stroke: when the leader lands the whole channel flares, wider and brighter, then settles.
  const lit = Math.min(FLASH_ALPHA, core * surge);
  ctx.lineJoin = 'miter';
  // The glow is a mottled cloud, not a sleeve ("too regular, more distorted"): soft blobs along the channel whose size and
  // brightness jump from blob to blob and flicker GLOW_HZ times a second, plus 2 or 3 larger hot spots (`blooms`).
  const pts = bolt.core;
  const jit = (k, f = 0) => {
    const v = Math.sin((bolt.glowSeed ?? 1) * 12.9898 + k * 78.233 + f) * 43758.5453;
    return v - Math.floor(v);
  };
  const flick = (k) => 0.6 + 0.4 * Math.sin(TAU * GLOW_HZ * time + jit(k) * TAU);
  // US-0428: at most BLOBS_PER_BOLT channel blobs, spread evenly; when thinned each is wider by the root of the spacing
  // gained, so about the same light covers the channel.
  const step = Math.max(2, Math.ceil((pts.length - 1) / BLOBS_PER_BOLT));
  const widen = Math.sqrt(step / 2);
  const blobs = [];
  for (let i = 1; i < pts.length; i += step)
    blobs.push({ x: pts[i][0], y: pts[i][1], r: (0.5 + 1.6 * jit(i, 1) ** 2) * widen, a: 0.08 + 0.2 * jit(i, 2), k: i });
  for (const [k, b] of (bolt.blooms ?? []).entries()) blobs.push({ ...b, a: 0.3, k: k + 400 });
  for (const b of live ? blobs : []) {
    const r = glow * b.r * surge * (0.8 + 0.2 * flick(b.k));
    glowBlob(ctx, b.x, b.y, r, Math.min(FLASH_ALPHA, core * b.a * surge * flick(b.k + 1)), rgb);
  }
  // The forks: thin jagged side channels, fainter than the main one.
  for (const fork of body ? (bolt.forks ?? []) : []) {
    glowStroke(ctx, fork, rgb, Math.min(FLASH_ALPHA, core * 0.5 * surge), Math.max(1, width * 0.6), glow * 0.6);
    ctx.strokeStyle = rgba(hot, Math.min(FLASH_ALPHA, core * 0.6 * surge));
    ctx.lineWidth = Math.max(0.6, width * 0.25);
    strokePath(ctx, fork);
  }
  // The root: the surge from the build-up pours into the first ROOT_SHARE of the bolt, so it is thicker at the sphere's
  // edge (the person: "the beginning of the lightning should probably be a bit thicker"); for ROOT_SURGE_MS after
  // launch (`root` 1 to 0) its core flashes nearer white.
  // Round 2 (the person: "a bit too bright"; the screenshot showed a straight white cone ending in a blob): the root is
  // no separate shape but the channel itself, segment by segment along the same jagged points, only wider (up to
  // ROOT_WIDTH at the edge, tapering smoothly to 1 at ROOT_SHARE of the bolt's full length, so a growing leader is never
  // one cone); its core is a pale tint of the colour (ROOT_ALPHA at most), with half the halo of a plain bolt.
  const full = (pts.length - 1) / Math.max(bolt.reach ?? 1, 1e-6); // the bolt's whole length in points
  const m = Math.min(pts.length - 1, Math.ceil(ROOT_SHARE * full));
  const thick = (i) => 1 + (ROOT_WIDTH - 1) * Math.max(0, 1 - i / (ROOT_SHARE * full)) ** 2; // smooth: no step at the end
  const layers = (w) => [
    [(width + 1) * w, Math.min(FLASH_ALPHA, core * 0.6 * surge), rgb, (glow * 0.7 * surge) / w],
    [Math.max(1, width * 0.4) * w, w > 1 ? Math.min(ROOT_ALPHA, lit) : lit, w > 1 ? towardWhite(rgb, 0.45 + 0.45 * root) : hot, 0]
  ];
  // The channel itself: a coloured body with a tight glow hugging it, and a thin white-hot core on top; the root first,
  // then the rest as one path from where the root ends (they share that point, so there is no seam).
  // US-0428 (the 2026-12-08 07:25 trace: about 48 root strokes per bolt): the root is ROOT_STEPS paths, each at the mean
  // width of its stretch, instead of one path per segment, so at most 12 root strokes per bolt.
  // ponytail: the taper is in ROOT_STEPS width steps, not smooth; more steps if the steps show.
  const steps = body ? Math.min(ROOT_STEPS, m) : 0;
  for (let s = 0; s < steps; s++) {
    const [a, b] = [Math.floor((s * m) / steps), Math.floor(((s + 1) * m) / steps)];
    for (const [lineWidth, alpha, colour, blur] of layers((thick(a) + thick(b)) / 2)) glowStroke(ctx, pts.slice(a, b + 1), colour, alpha, lineWidth, blur);
  }
  if (body && m < pts.length - 1) for (const [lineWidth, alpha, colour, blur] of layers(1)) glowStroke(ctx, pts.slice(m), colour, alpha, lineWidth, blur);
  const n = bolt.core.length - 1;
  // The leader: while the strike grows, its front tenth burns white-hot and thin, so the eye rides it out to the ring
  // (glow pass: thinner and shorter; the person's screenshot showed thick white worms).
  if (live && head) hotRun(ctx, bolt.core.slice(Math.floor(n * 0.9)), hot, FLASH_ALPHA, width * 0.7, glow * 0.8, rgb);
  // An energy packet: a short, thin white-hot run travelling out along the living bolt, at share `pulse` of the way.
  if (live && pulse != null) {
    const [i0, i1] = [Math.max(0, Math.floor((pulse - 0.08) * n)), Math.min(n, Math.ceil(pulse * n))];
    if (i1 > i0) hotRun(ctx, bolt.core.slice(i0, i1 + 1), hot, lit * 0.8, width * 0.5, glow * 0.6, rgb);
  }
  // The tip: a soft bloom and a bright dot. While the strike grows (`head`) it is white-hot and larger, so the eye
  // follows it out from the centre to the ring; once it lands it is the glowing dot on the file's mark.
  const tip = bolt.core.at(-1);
  const size = (width + 1.5) * (head ? 1.4 : 1);
  if (body) {
    ctx.fillStyle = radial(ctx, tip[0], tip[1], 0, tip[0], tip[1], size * 5, [
      [0, rgba(towardWhite(rgb, 0.5), 0.55 * core)],
      [0.35, rgba(rgb, 0.22 * core)],
      [1, rgba(rgb, 0)]
    ]);
    dot(ctx, tip, size * 5);
    ctx.fillStyle = rgba(rgb, lit * 0.3); // US-0428: the dot's own glow, a faint wider disc in place of a blur
    dot(ctx, tip, size + glow * 0.75);
    ctx.fillStyle = rgba(towardWhite(rgb, head ? 0.85 : 0.5), lit);
    dot(ctx, tip, size);
  }
  // The impact: when the strike lands, a shockwave ring spreads from the mark and fades (`impact` runs 0 to 1).
  if (live && impact != null) {
    const k = easeOut(impact);
    const r = size * (1.5 + 7 * k);
    ctx.fillStyle = rgba(hot, FLASH_ALPHA * (1 - impact));
    annulus(ctx, tip[0], tip[1], Math.max(0, r - 1.5 - 2 * (1 - impact)), r);
    ctx.fillStyle = radial(ctx, tip[0], tip[1], 0, tip[0], tip[1], r * 1.6, [
      [0, rgba(hot, 0.5 * (1 - impact))],
      [1, rgba(rgb, 0)]
    ]);
    dot(ctx, tip, r * 1.6);
  }
  for (const s of live ? bolt.sparks : []) {
    ctx.fillStyle = rgba(towardWhite(rgb, 0.4), sparks * (0.55 + 0.45 * Math.sin(TAU * SPARK_HZ * time + s.phase)));
    dot(ctx, [s.x, s.y], s.r * scale); // `scale`: the zoom above 125%
  }
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';
}

/** US-0424 FR2.2: a tendril's plane points (core and sparks) through the projection `P`. */
const liftBolt = (P, bolt) => ({
  ...bolt,
  core: bolt.core.map((p) => xy(P, p)),
  forks: (bolt.forks ?? []).map((f) => f.map((p) => xy(P, p))),
  blooms: (bolt.blooms ?? []).map((b) => {
    const [x, y] = xy(P, [b.x, b.y]);
    return { ...b, x, y };
  }),
  sparks: bolt.sparks.map((s) => {
    const [x, y] = xy(P, [s.x, s.y]);
    return { ...s, x, y };
  })
});

/** US-0426 FR3 (glow pass): how long a strike takes to grow from its sphere out to the ring. */
export const STRIKE_MS = 700; // long enough to watch it travel (the person: "now it just appears")
const IMPACT_MS = 450; // the shockwave on the ring after it lands
const SURGE_MS = 160; // the return stroke's flare decays over about this long
const PACKET_EVERY = 1.3; // s between energy packets on a living tendril (NFR6: under 1 a second)
const PACKET_TRAVEL = 0.5; // s a packet takes from the sphere to the ring

/**
 * US-0426 FR3 (step 27a): the share of its way out a strike that began at `at` has reached: it gathers at the sphere,
 * speeds across and slows onto the ring (ease in and out), in LEADER_STEPS quick steps like a stepped leader (glow
 * pass); the whole of it under reduced motion.
 */
export const strikeReach = (at, now, motion) => {
  if (!motion || at == null) return 1;
  const k = Math.min(1, Math.max(0, (now - at) / STRIKE_MS));
  // glow pass: the first step is out at once, so the bolt leaves in the very frame the build-up peaks and pops
  return Math.max(1, Math.ceil(k * k * (3 - 2 * k) * LEADER_STEPS)) / LEADER_STEPS;
};
const ROOT_SURGE_MS = 80; // the root's core flashes nearer white for this long after launch, then is a pale tint
const ROOT_SHARE = 0.18; // the root: the first 18% of the bolt's full length, tapering to normal width
const ROOT_WIDTH = 2; // the root is this many times as wide at the sphere's edge
const ROOT_STEPS = 3; // US-0428: the root's taper is drawn in this many width steps
const ROOT_ALPHA = 0.75; // the root's core never brighter than this
const LEADER_STEPS = 10;

const SEEN = new WeakMap(); // canvas context -> Map(touch id -> when the view first drew it)

/**
 * US-0426 FR3 (glow pass): when each touch's strike starts on this canvas. A snapshot reaches the view some hundred ms after
 * the touch (the pulse runs at most 3 times a second), so a strike timed from the touch was mostly over before its first
 * frame and seemed to just appear. A touch that is new to this canvas strikes from the frame that first shows it; the
 * touches already there on the canvas's first frame keep their own times, so opening the view replays nothing.
 * The struck dots (fileStrike) read the same clock, so a dot can never flare before its bolt lands; SHOWN mirrors it for
 * isSettled, which has no canvas.
 * ponytail: one entry per live touch per canvas, kept until its afterglow is over; SHOWN is shared by all canvases (the
 * app has one Astrometrics view).
 */
export function strikeClock(ctx, scene, now) {
  let seen = SEEN.get(ctx);
  const first = !seen;
  if (first) SEEN.set(ctx, (seen = new Map()));
  // The person: "lightnings can not begin at the same time": new strikes queue in a stable order (touch time, then
  // file) and each starts at least STRIKE_GAP_MS after the latest start already on the clock, across all agents.
  let last = -Infinity;
  for (const t of seen.values()) if (t > last && t !== SKIPPED) last = t; // US-0427 FR3.2: a loop, not a spread of the whole map
  const fresh = [];
  const live = new Set(); // the touches still in the window, so a skipped one is forgotten only once it has left it
  for (let i = recentFrom(scene.bundles, now, WORD_LIFE); i < scene.bundles.length; i++) {
    const id = touchId(scene.bundles[i]);
    live.add(id);
    if (!seen.has(id)) fresh.push(scene.bundles[i]);
  }
  fresh.sort((x, y) => x.at - y.at || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  for (const b of fresh) {
    const id = touchId(b);
    if (seen.has(id)) continue; // the same touch twice in one snapshot
    const from = first ? b.at : Math.max(b.at, now);
    const next = Math.max(from, last + STRIKE_GAP_MS);
    // US-0428: more touches than one per STRIKE_GAP_MS queued without end, each bolt further behind its touch until none
    // showed at all (the person: "the first few lightnings appear okay, and then it slows down"). A strike that would
    // wait more than STRIKE_LAG_MS is skipped: no bolt, no flare, and no slot among the live links.
    const at = next - from > STRIKE_LAG_MS ? SKIPPED : (last = next);
    seen.set(id, at);
    SHOWN.set(id, at);
  }
  for (const map of [seen, SHOWN]) for (const [k, t] of map) if (t === SKIPPED ? !live.has(k) : now - t > WORD_LIFE + HIT_LINGER_MS) map.delete(k);
  return (t) => seen.get(touchId(t)) ?? t.at;
}
const SHOWN = new Map(); // touch id -> when a view first drew its strike
export const STRIKE_GAP_MS = 120; // no two strikes start closer together than this
export const STRIKE_LAG_MS = 1000; // US-0428: a strike starts at most this long after its touch shows, or is skipped
const SKIPPED = Infinity; // the strike clock's time for a skipped strike: it never starts
const touchId = (t) => `${t.word}:${t.key}:${t.at}`;

/** US-0426 glow pass: when the strike of file `f`'s latest touch started, by the strike clock `start`; its touch time else. */
export function fileStrike(scene, f, start) {
  const latest = scene.lastByFile?.get(f.key); // US-0427 FR3.2: looked up, not scanned
  return latest ? start(latest) : f.lastAt;
}

/**
 * US-0427 FR3.2: the index of the first bundle less than `span` ms before `now` (bundles are sorted by time), so a frame
 * walks only its recent touches, however long the history.
 */
function recentFrom(bundles, now, span) {
  let i = bundles.length;
  while (i > 0 && now - bundles[i - 1].at < span) i--;
  return i;
}

/**
 * US-0426 FR3 glow pass: the life of one strike at `now`, all outward: `reach` while the leader grows (with a white-hot
 * `head`), then a return-stroke `surge` and an `impact` shockwave on the ring, then, while `packets` is on, an energy
 * packet travelling out every PACKET_EVERY seconds at `pulse` of the way (seeded so tendrils do not pulse in step).
 * Under reduced motion only the whole, still tendril is left.
 */
function strikeFx(at, now, motion, seed, packets = true) {
  if (!motion) return { reach: 1, head: false, surge: 1, impact: null, pulse: null, root: 0 };
  const age = now - at;
  const reach = strikeReach(at, now, motion);
  const since = age - STRIKE_MS;
  const phase = ((now / 1000 + ((seed % 997) / 997) * PACKET_EVERY) % PACKET_EVERY) / PACKET_TRAVEL;
  return {
    reach,
    // glow pass: the surge from the build-up pours into the root: white-hot at launch, settling over ROOT_SURGE_MS
    root: age >= 0 ? Math.max(0, 1 - age / ROOT_SURGE_MS) : 0,
    head: reach < 1,
    surge: since >= 0 ? 1 + 0.9 * Math.exp(-since / SURGE_MS) : 0.75, // the leader's channel is dimmer until it connects
    impact: since >= 0 && since < IMPACT_MS ? since / IMPACT_MS : null,
    pulse: packets && since >= IMPACT_MS && phase <= 1 ? phase : null
  };
}

/** US-0426 FR3 (step 27c): the point on sphere `s`'s rim that faces `to`; the centre when the agent has no sphere. */
const rimToward = (s, to) => {
  if (!s?.r) return [0, 0];
  const d = Math.hypot(to[0] - s.x, to[1] - s.y) || 1;
  return [s.x + ((to[0] - s.x) * s.r) / d, s.y + ((to[1] - s.y) * s.r) / d];
};

/**
 * US-0422 FR5, FR6, US-0426 FR3.1, glow pass: each admitted flash as a tendril that grows from the rim of its agent's
 * sphere out to its file, or a short soft one leaving its agent's sphere (activity that touches no file).
 */
function drawFlashes(ctx, scene, placed, geo, themes, now, P) {
  const byName = new Map(placed.map((w) => [w.name, w]));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const f of admitFlashes(scene.flashes ?? [], now)) {
    const w = byName.get(f.word);
    // glow pass: a file touch already strikes as its link's tendril (drawLinks); a second one beside it muddled the strike.
    if (!f.soft || !w) continue;
    const { core, forks } = flashAlpha(f, now);
    const rgb = themes.trace?.[f.kind] ?? colourOf(f, themes);
    const seed = strHash(`${f.key}:${f.at}`);
    const dir = [Math.cos(seed), Math.sin(seed)];
    const to = f.soft ? [w.x + (w.r + 24) * dir[0], w.y + (w.r + 24) * dir[1]] : [Math.cos(f.a1) * geo.ri, Math.sin(f.a1) * geo.ri];
    const fx = strikeFx(f.at, now, true, seed, false);
    const bolt = boltPath(seed, rimToward(w, to), to, fx.reach, Math.floor((now / 1000) * RESTRIKE_HZ));
    strokeBolt(ctx, liftBolt(P, bolt), rgb, { ...fx, core, sparks: forks, width: f.soft ? 1 : 2, glow: f.soft ? 5 : 12, time: now / 1000 });
  }
}

/**
 * US-0424 FR4.2, FR7.1, US-0425 FR3, US-0426 FR3: the tendril of one link (`key`, `from`, `to`, and `at`, when it struck)
 * at `now`. The link seeds its way and the bolt re-strikes in a new jagged shape RESTRIKE_HZ times a second, with a brightness `waver` (0.7 to 1) that drifts with time.
 * For STRIKE_MS after `at` it grows from `from` towards `to` (step 27b: the old drifting noise travelled inwards, so the
 * bolts read as flowing from the ring to the centre). With motion off time stands at 0 and the tendril is whole and still.
 */
export function linkBolt(link, now, motion) {
  const { seed, time, fx, waver } = linkFx(link, now, motion);
  return { ...boltPath(seed, link.from, link.to, fx.reach, Math.floor(time * RESTRIKE_HZ)), fx, reach: fx.reach, waver };
}

/** US-0429 FR2.3: what of a link's bolt changes every frame (its strike effects and brightness), without its path. */
function linkFx(link, now, motion) {
  const seed = strHash(link.key);
  const time = motion ? now / 1000 : 0;
  const fx = link.at == null ? strikeFx(now - 1e9, now, motion, seed) : strikeFx(link.at, now, motion, seed);
  // glow pass: each re-strike flashes bright, then dims until the next (RESTRIKE_HZ, at most 3 a second)
  // (FR4.3: still within 0.7 to 1)
  const waver = motion ? 0.7 + 0.3 * Math.exp(-6 * ((time * RESTRIKE_HZ) % 1)) * (0.75 + 0.25 * fbm(seed + 7, time * 3)) : 1;
  return { seed, time, fx, waver };
}

/**
 * US-0429 FR2.3 (the lightning stutter: every bolt's ~90 drawing ops replayed by the GPU each frame): a settled bolt's
 * body, drawn once per re-strike into its own canvas, keyed by link, re-strike, end points, colour, size and device scale.
 * Entries not drawn in a frame are dropped at its end (the bolt ended, moved, or the view was resized).
 * ponytail: one canvas per live bolt, at most FLASH_CAP, each the bolt's box at device scale (up to about 1.5 MB).
 */
const BOLT_LAYERS = new Map();
let boltFrame = 0;

/** US-0429: how many bolt layers are cached (for the tests). */
export const boltLayerCount = () => BOLT_LAYERS.size;

/** US-0429 FR2.3: a bolt whose strike has landed, whose shockwave is over and whose return-stroke flare has died down. */
const isSettledBolt = (fx) => fx.reach === 1 && !fx.head && fx.impact == null && !(fx.root > 0) && fx.surge < 1.01;

/** US-0429 FR2.3: the cached layer of a settled bolt, built from `make()` (the bolt, already clipped to its rim) on a miss. */
function boltLayer(ctx, key, make, rgb, opts) {
  const hit = BOLT_LAYERS.get(key);
  if (hit) {
    hit.frame = boltFrame;
    return hit;
  }
  const bolt = make();
  const s = deviceScale(ctx);
  const box = boltBox(bolt, opts.glow * 1.5 + 6 * (opts.width + 1.5)); // the widest halo and the tip's bloom
  const [w, h] = [box[2] - box[0], box[3] - box[1]];
  const canvas = offscreen(w * s, h * s);
  const off = canvas.getContext('2d');
  off.scale(s, s);
  off.translate(-box[0], -box[1]);
  off.lineCap = 'round';
  strokeBolt(off, bolt, rgb, { ...opts, only: 'body' });
  const layer = { bolt, canvas, box, w, h, lit: opts.core * opts.surge, frame: boltFrame };
  BOLT_LAYERS.set(key, layer);
  return layer;
}

/** US-0429 FR2.3: stamps a cached bolt body at the bolt's brightness now, relative to when it was drawn. */
function stampLayer(ctx, layer, core, surge) {
  const alpha = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * Math.min(1, layer.lit > 0 ? (core * surge) / layer.lit : 0);
  ctx.drawImage(layer.canvas, layer.box[0], layer.box[1], layer.w, layer.h);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'source-over';
}

const FILE_KINDS = new Set(['read', 'write', 'delete']);

/** US-0424 FR5.2, NFR3, US-0425 FR2: file actions are thicker, brighter and glow more than token use and other activity; alpha <= 0.8. */
export function boltStyle(kind) {
  return FILE_KINDS.has(kind) ? { width: 3, alpha: FLASH_ALPHA, glow: 16 } : { width: 1.5, alpha: 0.5, glow: 8 };
}

/**
 * US-0426 FR3.4: the latest touch of each agent on each file in the last 4 s, newest first, at most FLASH_CAP.
 * US-0427 FR3.2: read from the scene's per-link latest touches, so it costs the number of links, not of touches.
 * ponytail: a link whose latest touch is still in the future shows no older one; only a test clock runs behind a snapshot.
 * US-0428: ranked by when its strike started on the strike clock `start`, and only once it has: a strike still queued
 * (STRIKE_GAP_MS) or skipped (STRIKE_LAG_MS) draws nothing, so it no longer takes the place of one that is showing. Before,
 * under a steady stream the FLASH_CAP newest touches were all still queued and no bolt was drawn at all.
 */
function liveLinks(scene, now, start = (t) => t.at) {
  const live = [];
  for (const b of scene.lastByLink?.values() ?? []) {
    const at = b.at <= now && now - b.at < WORD_LIFE ? start(b) : Infinity;
    if (at <= now) live.push([`${b.word}:${b.key}`, b, at]);
  }
  return live
    .sort((x, y) => y[2] - x[2])
    .slice(0, FLASH_CAP)
    .map(([key, b]) => [key, b]);
}

/**
 * US-0424 FR4.1, FR4.2, FR5, FR7.1, US-0425 NFR1, US-0426 FR3.1–FR3.4, glow pass: one tendril from the rim of the agent's
 * sphere (the centre when it has none) to each file it touched in the last 4 s, at most FLASH_CAP, growing outwards over
 * STRIKE_MS, in the legend colour of its kind, fading out with the touch.
 * Each agent's bolt to a file has its own seed, so two at once stay apart. Under reduced motion it stands still.
 * Glow pass: each bolt is clipped out of the other agents' spheres, so it reads as passing behind them, never across; the
 * build-ups and launch flashes are returned as draws for after the spheres, so no sphere paints over them.
 * ponytail: one even-odd clip per bolt, at most FLASH_CAP a frame.
 */
function drawLinks(ctx, links, placed, geo, themes, now, motion, P, start, sprites = false) {
  boltFrame++;
  const after = [];
  if (!links.length) {
    // US-0430 FR1.2: no live link, no sphere maps; the layers of bolts that ended are still let go
    dropOldBoltLayers();
    return after;
  }
  const byName = new Map(placed.map((w) => [w.name, w]));
  const discs = new Map(
    placed.map((w) => {
      const [x, y, k] = P(w.x, w.y);
      return [w.name, { x, y, r: w.r * k }];
    })
  );
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [key, b] of links) {
    const style = boltStyle(b.kind);
    const rgb = themes.trace?.[b.kind] ?? colourOf(b, themes);
    // glow pass: built on screen, from the drawn sphere's rim point nearest the file's dot (the shortest way out) to the
    // dot itself, so tilt cannot start a bolt inside its sphere; a kink that swings back in is pushed out to the rim.
    const to = xy(P, markPoint(geo, b.a1));
    const w = byName.get(b.word);
    const disc = w ? discs.get(w.name) : null;
    const from = disc ? rimToward(disc, to) : xy(P, [0, 0]);
    const g = grow(geo.zoom); // glow pass: thicker above 125% zoom
    const z = shrink(geo) * g; // the build-up: smaller below 100%, larger above 125%
    const at = start(b);
    if (motion && now < at) continue; // queued behind another strike (STRIKE_GAP_MS): nothing of it yet
    // The build-up: for CHARGE_MS the sphere gathers light where the bolt will leave, then it fires.
    const fire = motion ? at + CHARGE_MS : at;
    if (now < fire) {
      after.push(() => drawCharge(ctx, from, disc, rgb, (now - at) / CHARGE_MS, strHash(key), now, z));
      continue;
    }
    if (motion && now - fire < POP_MS) after.push(() => drawPop(ctx, from, rgb, (now - fire) / POP_MS, z, disc));
    const link = { key, from, to, at: fire };
    const make = () => {
      const bolt = linkBolt(link, now, motion);
      const out = (p) => {
        if (!disc) return p;
        const d = Math.hypot(p[0] - disc.x, p[1] - disc.y);
        return d >= disc.r || d === 0 ? p : [disc.x + ((p[0] - disc.x) * disc.r) / d, disc.y + ((p[1] - disc.y) * disc.r) / d];
      };
      bolt.core = bolt.core.map(out);
      bolt.forks = bolt.forks.map((f) => f.map(out));
      return bolt;
    };
    const { fx, waver, time } = linkFx(link, now, motion);
    const core = style.alpha * waver * Math.max(0, 1 - (now - at) / WORD_LIFE);
    const look = { width: style.width * g, glow: style.glow * g, scale: g };
    const opts = { ...fx, ...look, core, sparks: core / 2, time: motion ? now / 1000 : 0 };
    // US-0429 FR2.3: a settled bolt's body comes from its layer, drawn once per re-strike; the rest is drawn live
    const cacheKey = `${key}|${Math.floor(time * RESTRIKE_HZ)}|${Math.round(from[0])},${Math.round(from[1])}|${Math.round(to[0])},${Math.round(to[1])}|${rgb}|${g}|${deviceScale(ctx)}`;
    const layer = sprites && isSettledBolt(fx) ? boltLayer(ctx, cacheKey, make, rgb, opts) : null;
    const bolt = layer ? layer.bolt : make();
    const draw = () => {
      if (!layer) return strokeBolt(ctx, bolt, rgb, opts);
      strokeBolt(ctx, bolt, rgb, { ...opts, only: 'live' });
      stampLayer(ctx, layer, core, fx.surge);
    };
    // US-0428 (the 2026-12-08 07:25 trace: every bolt op clipped by a path with one arc per sphere): the clip holds only
    // the other spheres that meet the bolt's box, padded by the most its glow, tip bloom, shockwave and sparks reach;
    // with none, no clip at all.
    const box = boltBox(bolt, 8 * look.glow + 20 * (look.width + 1.5) + 10 * g);
    const hidden = [...discs].filter(([n, d]) => n !== w?.name && discMeetsBox(d, box));
    if (!hidden.length) {
      draw();
      continue;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1e5, -1e5, 2e5, 2e5);
    for (const [, d] of hidden) {
      ctx.moveTo(d.x + d.r, d.y);
      ctx.arc(d.x, d.y, rad(d.r), 0, TAU);
    }
    ctx.clip('evenodd');
    draw();
    ctx.restore();
  }
  dropOldBoltLayers();
  return after;
}

/** US-0429 FR2.3: frees the layers of bolts not drawn this frame. */
function dropOldBoltLayers() {
  for (const [k, layer] of BOLT_LAYERS) {
    if (layer.frame === boltFrame) continue;
    free(layer);
    BOLT_LAYERS.delete(k);
  }
}

/** US-0428: the box [x0, y0, x1, y1] round a bolt's channel, forks and sparks, grown by `pad` on every side. */
function boltBox(bolt, pad) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (x, y) => {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  };
  for (const p of bolt.core) add(p[0], p[1]);
  for (const f of bolt.forks) for (const p of f) add(p[0], p[1]);
  for (const sp of bolt.sparks ?? []) add(sp.x, sp.y);
  return [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
}

/** US-0428: whether the disc {x, y, r} overlaps the box [x0, y0, x1, y1]. */
const discMeetsBox = (d, [x0, y0, x1, y1]) => Math.hypot(d.x - Math.min(x1, Math.max(x0, d.x)), d.y - Math.min(y1, Math.max(y0, d.y))) < d.r;

/**
 * US-0426 glow pass: how long a sphere builds up energy before its bolt shoots (the person: "we really want to see an
 * energy build up on the sphere ... just before it is sent off"; 250 ms was not visible enough).
 */
export const CHARGE_MS = 450;
const POP_MS = 160; // the launch point's flash as the bolt leaves it
const RIM_TAPER = 5; // the build-up's lit stretch of edge is laid in this many pieces a side, fading out from the centre
const CRACKLE_HZ = 3; // the crawling arcs take a new shape this often a second (NFR6: at most 3)
const CHARGE_FLICKER_HZ = 2.5; // the hot spot flickers this often a second (NFR6: at most 3)

/**
 * US-0426 glow pass: the build-up before a strike, at share `k` (0..1) of CHARGE_MS: a hot spot at the launch point `p` on
 * the sphere's rim that grows and turns near-white, the rim lighting up around it, jagged arcs crawling over the sphere's
 * surface towards it, and sparks pulled in. Sizes scale by `z` (the zoom below 100%).
 */
function drawCharge(ctx, p, disc, rgb, k, seed, now, z = 1) {
  // The crescendo: size rises faster and faster (k^1.5) and brightness faster still (k^3), peaking at k = 1, the instant
  // the bolt leaves and the pop flashes (the person: "tie the start of the lightning to the crescendo of the build up").
  const e = k * k;
  const grow3 = k ** 1.5;
  const peak = k ** 3;
  const t = now / 1000;
  const flick = 0.85 + 0.15 * Math.sin(TAU * CHARGE_FLICKER_HZ * t + seed);
  const white = towardWhite(rgb, 0.3 + 0.3 * k); // round 2: a bright centre, but a tint of the colour, not a white disc
  ctx.globalCompositeOperation = 'lighter';
  // the hot spot on the edge, sized to the sphere; it falls off steeply from a white-hot centre to nothing at its edge
  // (the person: "the edges of the build up should glow less than the centre")
  const r = Math.max((4 + 18 * e) * z, (disc?.r ?? 20) * (0.15 + 0.3 * grow3));
  ctx.fillStyle = radial(ctx, p[0], p[1], 0, p[0], p[1], r, [
    [0, rgba(white, 0.5 + 0.2 * peak)],
    [0.12, rgba(towardWhite(rgb, 0.2), (0.25 + 0.25 * peak) * flick)],
    [0.4, rgba(rgb, 0.08 + 0.08 * peak)],
    [0.75, rgba(rgb, 0.02)],
    [1, rgba(rgb, 0)]
  ]);
  dot(ctx, p, r);
  if (disc) {
    const a = Math.atan2(p[1] - disc.y, p[0] - disc.x);
    // the edge swells into a white-hot bulge at the launch point and tapers to the normal edge at the ends of the lit
    // stretch: RIM_TAPER pieces a side, faintest and thinnest outermost, the centre piece last and brightest
    const span = 0.9 * (1 - 0.6 * e);
    const bulge = Math.max(1.5 * z, disc.r * (0.03 + 0.12 * grow3));
    const u = span / (RIM_TAPER + 0.5); // one piece's angle: the centre piece straddles the launch angle, the rest abut it
    for (let j = RIM_TAPER; j >= 0; j--) {
      const w = (1 - j / (RIM_TAPER + 1)) ** 2; // 1 at the launch angle, near 0 at the ends
      ctx.strokeStyle = rgba(j < 2 ? white : rgb, (0.3 + 0.45 * peak) * w);
      ctx.lineWidth = bulge * (0.3 + 1.7 * w);
      for (const side of j ? [-1, 1] : [1]) {
        const [a0, a1] = j ? [a + side * (u / 2 + (j - 1) * u), a + side * (u / 2 + j * u)] : [a - u / 2, a + u / 2];
        ctx.beginPath();
        ctx.arc(disc.x, disc.y, rad(disc.r), Math.min(a0, a1), Math.max(a0, a1));
        ctx.stroke();
      }
    }
    // crackling arcs crawling over the surface towards the spot
    const crackle = createRandom((seed ^ Math.imul(Math.floor(t * CRACKLE_HZ) + 1, 0x85ebca6b)) >>> 0);
    ctx.strokeStyle = rgba(white, Math.min(FLASH_ALPHA, 0.2 + 0.6 * e));
    ctx.lineWidth = Math.max(0.5, 0.8 * z);
    for (let i = 0; i < 3; i++) {
      const start = a + (i - 1) * crackle.range(0.6, 1.2) * (1.4 - k) + crackle.range(-0.3, 0.3);
      ctx.beginPath();
      for (let j = 0; j <= 6; j++) {
        const u = j / 6;
        const ang = start + (a - start) * u;
        const rr = disc.r + crackle.range(-2, 2) * z * (1 - u); // on the rim line ("I mean the sphere edge")
        const q = [disc.x + Math.cos(ang) * rr, disc.y + Math.sin(ang) * rr];
        if (j) ctx.lineTo(...q);
        else ctx.moveTo(...q);
      }
      ctx.stroke();
    }
  }
  // sparks pulled in
  const rnd = createRandom(seed);
  ctx.fillStyle = rgba(white, Math.min(FLASH_ALPHA, 0.3 + 0.6 * e));
  for (let i = 0; i < 8; i++) {
    const ang = rnd.range(0, TAU);
    const d = (1 - k) * rnd.range(12, 28) * z;
    dot(ctx, [p[0] + Math.cos(ang) * d, p[1] + Math.sin(ang) * d], (0.6 + 0.8 * e) * z);
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** US-0426 glow pass: the launch point's flash as the bolt leaves it, `k` (0..1) through POP_MS. */
function drawPop(ctx, p, rgb, k, z = 1, disc = null) {
  // it starts exactly where the build-up's peak left off (same size), so the two read as one discharge; it is white-hot
  // only for its first half (about 80 ms), then a pale tint of the colour
  const r = Math.max((22 + 14 * k) * z, (disc?.r ?? 0) * (0.45 + 0.35 * k));
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = radial(ctx, p[0], p[1], 0, p[0], p[1], r, [
    [0, rgba(towardWhite(rgb, 0.4 + 0.5 * Math.max(0, 1 - 2 * k)), FLASH_ALPHA * (1 - k))],
    [0.35, rgba(rgb, 0.4 * (1 - k))],
    [1, rgba(rgb, 0)]
  ]);
  dot(ctx, p, r);
  ctx.globalCompositeOperation = 'source-over';
}

/** The point at p on the quadratic curve a-c-b. */
const at = (a, c, b, p) => [0, 1].map((i) => (1 - p) * (1 - p) * a[i] + 2 * (1 - p) * p * c[i] + p * p * b[i]);

/**
 * Step 14, motion only: every touch of the last 1.5 s as an asteroid flying from the centre (US-0426 FR3.1) to its file. A
 * glowing tail streams after it and the small rock tumbles; the file's cell flashes as it lands. US-0424 FR4.1: no trail line.
 */
function drawAsteroids(ctx, scene, ring, geo, themes, now, P) {
  for (let i = recentFrom(scene.bundles, now, LINK + 1); i < scene.bundles.length; i++) {
    const b = scene.bundles[i]; // US-0427 FR3.2: only the last 1.5 s
    const age = now - b.at;
    if (age < 0 || age > LINK) continue;
    const p = Math.min(1, age / LINK);
    const q = 1 - (1 - p) * (1 - p); // eases out as it nears the ring
    const rgb = colourOf(b, themes);
    const a = [0, 0];
    const end = [Math.cos(b.a1) * geo.ri, Math.sin(b.a1) * geo.ri];
    const c = bend(b.a1, geo.ri);
    const [hx, hy, s] = P(...at(a, c, end, q)); // US-0424 FR2.2: the flight, the tail and the rock through the projection
    const head = [hx, hy];
    // The tail: glowing dots behind the rock, smaller and dimmer further back; US-0428: each glow is a faint wider disc
    // under the dot, not a blur.
    for (let i = 1; i <= 5; i++) {
      const [x, y] = xy(P, at(a, c, end, Math.max(0, q - i * 0.03)));
      const [alpha, r] = [0.5 * (1 - i / 6), 2.5 * (1 - i / 7) * s];
      ctx.fillStyle = rgba(rgb, alpha * 0.3);
      dot(ctx, [x, y], r + 4);
      ctx.fillStyle = rgba(rgb, alpha);
      dot(ctx, [x, y], r);
    }
    // The rock: an irregular outline of curved segments around the head, turning as it flies.
    const spin = age / 150 + b.t0;
    const seed = strHash(`${b.at}${b.word}`);
    // US-0428: the rock's glow is two faint wider discs under it, not a blur
    for (const [r, alpha] of [
      [5 * s + 8, 0.12],
      [4 * s + 4, 0.22]
    ]) {
      ctx.fillStyle = rgba(rgb, alpha);
      dot(ctx, head, r);
    }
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

/** US-0427 FR3.5: one name measurer per canvas, kept across frames so fitSphere's cache holds. */
const MEASURERS = new WeakMap();
function sphereMeasure(ctx) {
  if (!MEASURERS.has(ctx))
    MEASURERS.set(ctx, (text) => {
      ctx.font = `bold ${SPHERE_FONT}px ${FONT}`;
      return ctx.measureText(text).width;
    });
  return MEASURERS.get(ctx);
}

/**
 * One frame. `now` is in milliseconds; with motion off (NFR3) nothing flies or pulses and the cloud stands still.
 * Returns the placed words, for hit-testing.
 * US-0428 FR3: `sprites` stamps sphere names and resting marks from cached sprites (the view turns it on; off, the
 * direct drawing, the same picture, which the older tests read call by call).
 */
/** US-0430 FR1.2: a placed sphere at rest: at its alpha and size targets and not floating. */
const restingSphere = (p) => p.alpha === p.target && !(p.fl > 0) && (p.rt == null || Math.abs(p.r / (p.u ?? 1) - p.rt) <= 1e-6);

export function drawFrame(
  ctx,
  scene,
  ring,
  geo,
  themes,
  now,
  { motion, hover, tilt = {}, view = NO_VIEW, display = null, fade = null, prev = [], sprites = false, lowFx = false, soft = false } = {}
) {
  const t = now / 1000;
  const given = scene; // isSettled is handed the scene the view knows, not the eased copy
  if (display && now - display.t0 < LAYOUT_EASE_MS) scene = withAngles(scene, layoutAt(display, now)); // US-0426 FR1.1
  // glow pass: one strike clock per frame (from the frame that first shows each strike) for the bolts and their dots; set
  // before the live links, so a strike skipped this frame (STRIKE_LAG_MS) takes no link's place
  const start = motion ? strikeClock(ctx, scene, now) : (t) => t.at;
  // US-0427 FR3.2: the frame's live links and whether anything is going on, worked out once for the whole frame
  const links = liveLinks(scene, now, start);
  const isBusy = busy(scene, now, links);
  const brackets = geo;
  geo = { ...geo, cy: geo.cy + ringLift(geo, tilt) };
  // US-0421 FR2: zoom moves and spreads the geometry only; text, marks and the callout keep their size on screen.
  geo = { ...geo, ri: geo.ri * view.zoom, ro: geo.ro * view.zoom, zoom: view.zoom, ox: geo.cx + view.pan.x, oy: geo.cy + view.pan.y, soft };
  const measure = (s, size) => {
    ctx.font = `bold ${size}px ${FONT}`;
    return ctx.measureText(s).width;
  };
  // US-0425 FR6: the visible stage around the ring centre, less a margin, so no word is cut off by the edge.
  // ponytail: flat bounds; under tilt a word near the edge may still poke out a little.
  const { ox, oy } = geo;
  const stage = { x0: MARGIN - ox, y0: MARGIN - oy, x1: geo.w - MARGIN - ox, y1: geo.h - MARGIN - oy };
  // US-0426 FR1.5, FR2: the agents as spheres, carried on from the last frame's `prev` for their fade and their place.
  const sphereFont = sphereMeasure(ctx);
  // US-0426 glow pass: the spheres follow the ring's zoom. They are fitted and placed on a ring of SPHERE_BASE_RI, then
  // scaled by `u` to the zoomed ring, names and all; `u` rides on each placed sphere so the next frame can undo it.
  const u = geo.ri / SPHERE_BASE_RI;
  // US-0430 FR1.2: a settled layout (no ease, nothing floating, fading or growing, the same scene, stage and live links)
  // hands back the last frame's spheres as they are, so a quiet frame builds no sphere list, placement or copies.
  const placeKey = `${u}|${stage.x0}|${stage.y0}|${stage.x1}|${stage.y1}|${motion}|${links.length}|${recentFrom(scene.bundles, now, MIN)}`;
  const memo = PLACED.get(ctx);
  const easing = scene !== given;
  let placed;
  if (memo && memo.placed === prev && memo.scene === given && memo.key === placeKey && !easing && (!motion || !isBusy) && prev.every(restingSphere)) {
    placed = prev;
    for (const p of placed) p.at = now; // a later fade or growth eases from this frame, as if it had been worked out
  } else {
    const spheres = cloudSpheres(scene, now, prev, motion).map((s) => fitSphere(s, sphereFont, NAME_Z_MIN / u));
    // the last frame's resting places (`rx`, `ry`), not where they had floated to, so the float never creeps into the cluster
    const base = prev.map((p) => ({ ...p, x: (p.rx ?? p.x) / (p.u ?? 1), y: (p.ry ?? p.y) / (p.u ?? 1) }));
    const stageBase = { x0: stage.x0 / u, y0: stage.y0 / u, x1: stage.x1 / u, y1: stage.y1 / u };
    // US-0426 glow pass: one agent alone always sits on the centre; several keep their places in the cluster (FR1.5).
    const rest = placeCloud(spheres, SPHERE_BASE_RI, null, stageBase, spheres.length > 1 ? base : []);
    placed = (motion ? floatSpheres(rest, now, prev, isBusy) : floatSpheres(rest, now)).map((p) => ({
      ...p,
      x: p.x * u,
      y: p.y * u,
      rx: p.rx * u,
      ry: p.ry * u,
      r: p.r * u,
      w: p.w * u,
      h: p.h * u,
      u
    }));
    PLACED.set(ctx, { placed, scene: given, key: placeKey });
  }
  ctx.save();
  // US-0426: cleared, not filled: an opaque background cut a square out of the LCARS elbow's inner curve, which the
  // canvas's top-left corner overlaps; the page's own background shows through instead
  ctx.clearRect(0, 0, geo.w, geo.h);
  drawBrackets(ctx, brackets, themes); // US-0419
  ctx.translate(geo.cx + view.pan.x, geo.cy + view.pan.y);
  // US-0424 FR2.1, FR2.2: one perspective projection places everything in the ring plane; its scale sizes text and marks.
  const flat = !tilt.pitch && !tilt.yaw;
  const P = flat ? FLAT : (x, y) => projectTilt(x, y, tilt, 3 * geo.ri);
  const tiltKey = `${tilt.yaw}|${tilt.pitch}`;
  ctx.save();
  drawScope(ctx, geo, themes, P); // US-0419
  // US-0426 FR1.2: the old ring picture fades out while the new one fades in, over the same time as the layout ease.
  const k = fade ? Math.min(1, Math.max(0, (now - fade.t0) / LAYOUT_EASE_MS)) : 1;
  if (k < 1) {
    ctx.globalAlpha = 1 - k;
    drawRing(ctx, fade.ring, geo, themes, P, flat, tiltKey);
  }
  ctx.globalAlpha = k;
  drawRing(ctx, ring, geo, themes, P, flat, tiltKey); // US-0419: with a soft instrument shadow for depth
  ctx.globalAlpha = 1;
  const strikeOf = (f) => fileStrike(scene, f, start);
  // US-0430 FR1.2: the old resting marks in one stamped layer once they hold still; newer and struck marks are drawn live
  const layered = sprites && markLayer(ctx, scene.files, now, geo, themes, P, motion, strikeOf, { ox, oy, yaw: tilt.yaw ?? 0, pitch: tilt.pitch ?? 0 });
  drawMarks(ctx, scene.files, now, geo, themes, P, motion, strikeOf, sprites, layered ? 'new' : 'all');
  if (motion && links.length) drawPulse(ctx, geo, themes, t, Math.min(1, links.length / FLASH_CAP), P);
  const labels = drawFileNames(ctx, scene.files, now, geo, themes, P, tiltKey, placed);
  // US-0428 option 3: with `lowFx` the bolts, build-ups, asteroids and flashes are drawn at device scale 1 into one effects
  // layer, stamped twice (under the spheres, then over them) so the stacking order stays; under reduced motion, as before
  const fx = lowFx && motion ? effectsLayer(geo, ox, oy) : null;
  const buildUps = drawLinks(fx ?? ctx, links, placed, geo, themes, now, motion, P, start, sprites); // US-0424 FR7.1: still bolts under reduced motion
  if (fx) stampEffects(ctx, fx, geo, ox, oy);
  // US-0426 glow pass: the main agent is drawn last, on top of the cluster. US-0430 FR1.2: two passes, no sorted copy.
  for (const main of [false, true]) for (const s of placed) if (Boolean(s.main) === main) drawSphere(ctx, s, themes, now, motion, P, geo.zoom, tilt);
  drawSphereNames(ctx, placed, themes, now, P, tilt, sprites);
  // glow pass: the build-ups and launch flashes go over the spheres (under them, the edge washed them out: "I do not see
  // any build up effect")
  for (const draw of buildUps) draw();
  if (motion) drawAsteroids(fx ?? ctx, scene, ring, geo, themes, now, P);
  if (motion) drawFlashes(fx ?? ctx, scene, placed, geo, themes, now, P); // US-0422 FR9, FR10: none under reduced motion
  if (fx) stampEffects(ctx, fx, geo, ox, oy);
  ctx.restore();
  if (hover) {
    const anchorAt = hover.at ?? [Math.cos(hover.angle) * geo.ri, Math.sin(hover.angle) * geo.ri];
    const anchor = xy(P, anchorAt);
    const out = anchor[0] >= 0;
    const box = [anchor[0] + (out ? 1 : -1) * (geo.ro - geo.ri + 40), anchor[1] - 20];
    const callout = {
      t0: t - 1,
      t1: t + 1,
      alert: hover.alert,
      title: wrapPath(cleanWord(hover.title), TIP_WRAP, (l) => measure(l, TEXT_MIN_PX)),
      lines: hover.lines
    };
    drawCallouts(ctx, [callout], t, () => ({ anchor, box, right: !out }), themes.base);
  }
  ctx.restore();
  placed.frame = { scene: given, at: now, busy: isBusy }; // US-0427 FR3.2: read by isSettled for this same frame
  placed.labels = labels; // US-0100 FR3.2: the file names' boxes, the same object while they hold still
  return placed;
}
