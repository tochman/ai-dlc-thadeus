// US-0418 FR1, FR7, FR8, FR9, NFR3; US-0420 FR1–FR4: project-wide Astrometrics with intent focus and harness attribution. The vendored pretty-events ring draws our agents and files
// on a canvas inside the LCARS diagonal frame (FR1); hovering a file or an agent names it with its last actions, as a
// canvas callout and as text for screen readers (FR8.1); clicking a file opens it in the editor (FR8.2); the arm shows
// the readouts and fifteen one-minute bars of reads, writes and deletes (FR9). With reduced motion the canvas is drawn
// once per change as a still frame (NFR3). Step 10: the canvas takes its frame's content size and the ring is fitted to it.
// US-0419: Back and the live state sit in the LCARS title bar, bars are the footer, and the stage counts both when it fits.
// US-0421 FR1, FR4: zoom (pills, wheel, keys) and pan (empty-space drag when zoomed); zoom scales geometry only.
// US-0424 FR1.1, FR1.2, FR3.1, FR3.2: the legend, the key and the bars ride the LCARS elbow, so the ring fills the stage; the
// drag tilts the ring from flat (pitch 0) to ±25°, and a double-click returns it to the default tilt.
// US-0426 FR1, FR5: the view keeps the eased layout and the fading ring picture, and its loop stops once the picture has
// settled; a new snapshot, a hover or a drag starts it again.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DiagonalFrame, Pill, useEntrance } from './Lcars.jsx';
import Tooltip from './Tooltip.jsx';
import { useEditor } from './editor/EditorContext.jsx';
import {
  DEFAULT_TILT,
  ringLift,
  MAX_ZOOM,
  NO_VIEW,
  buildScene,
  clampPan,
  clampTilt,
  clampZoom,
  drawFrame,
  easeLayout,
  fitRing,
  floorHeight,
  hitTest,
  IDLE_MS,
  isOnRing,
  isSettled,
  lcarsTheme,
  minZoom,
  readouts,
  releaseSprites,
  ringKey,
  sceneAngles,
  sphereName,
  zoomAt
} from './pulse/scene.js';
import { createRing } from './pulse/vendor/components/ring.js';
import { createRandom } from './pulse/vendor/core/random.js';
import { HARNESSES } from '../shared/harnesses.js';

// The size before the frame is measured (and in jsdom, which has no layout).
const START = { w: 1080, h: 720 };
const TIP_LINES = 3;
const STAGE_MIN = 160;
const ARM_MIN_SCALE = 0.6; // US-9902, the person's choice (2026-12-19): the arm's tiles are never drawn smaller than this
const HUD_COMPACT = 640; // US-0423 FR7: below this stage width the HUD shows tags only and a short key
const BAR_H = 40;
const DRAG_THRESHOLD = 4;
const NO_FOLDERS = [];
const SETTLE_MS = 120; // US-9903 AC4: the view has held still this long when the zoomed ring is painted sharp
const DEGREES_PER_DRAG_PIXEL = 0.25;
const ZOOM_STEP = 1.25; // US-0421 FR1.2: the pills and keys
const WHEEL_STEP = 1.1; // US-0421 FR1.1: one wheel notch
const FRAME_MS = 33; // US-0083 FR3.1: at most 30 frames a second

const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const keyOf = (x) => (x.outside ? 'outside' : x.path);

/** FR9.1: fifteen one-minute bars, oldest left, reads, writes and deletes stacked. */
function Bars({ bars }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...bars.map((b) => b.read + b.write + b.delete));
  const h = (n) => (n / max) * BAR_H;
  return (
    <svg
      className="pulse-bars"
      viewBox={`0 0 ${bars.length * 4} ${BAR_H}`}
      width="100%"
      height={BAR_H}
      preserveAspectRatio="none"
      role="img"
      aria-label={t('pulse.bars', {
        read: bars.reduce((s, b) => s + b.read, 0),
        write: bars.reduce((s, b) => s + b.write, 0),
        delete: bars.reduce((s, b) => s + b.delete, 0)
      })}
      data-testid="pulse-bars"
    >
      {bars.map((b, i) => {
        let y = BAR_H;
        return ['read', 'write', 'delete'].map((k) => {
          y -= h(b[k]);
          return b[k] > 0 && <rect key={`${i}${k}`} className={`is-${k}`} x={i * 4 + 0.5} y={y} width={3} height={h(b[k])} />;
        });
      })}
    </svg>
  );
}

export default function PulseView({ projectId, onBack, intents = [] }) {
  const { t } = useTranslation();
  const editor = useEditor();
  const [snap, setSnap] = useState(null);
  const [folders, setFolders] = useState(NO_FOLDERS); // US-9903 AC6: from the first answer; the later pushes carry none
  const [error, setError] = useState(null);
  const [hover, setHover] = useState(null);
  const [tilt, setTilt] = useState(DEFAULT_TILT); // US-0422 FR8
  const [focusKey, setFocusKey] = useState('');
  const dragRef = useRef(null);
  const movingRef = useRef(false); // US-9903: the view moved less than SETTLE_MS ago
  const suppressClickRef = useRef(false);
  const canvasRef = useRef(null);
  const ringRef = useRef(null);
  const stageRef = useRef(null);
  const cloudRef = useRef([]); // the last frame's placed spheres (US-0426 FR1.5, FR2.4)
  const displayRef = useRef(null); // US-0426 FR1.1: the eased layout
  const fadeRef = useRef(null); // US-0426 FR1.2: the old ring picture while it fades out
  const pointerRef = useRef(null); // US-0427 FR3.4: hover, tilt and view, read by the running loop
  const wakeRef = useRef(null); // US-0427 FR3.4: wakes a settled loop on a pointer change
  const [size, setSize] = useState(START);
  const geo = useMemo(() => fitRing(size.w, size.h), [size.w, size.h]); // US-0424 FR1.2: the HUD lives in the elbow, so the ring fills the stage
  const lowest = minZoom(geo, size.full ?? size.h); // US-9903 AC3: `full` is the stage's height with the terminal closed
  const [view, setView] = useState(NO_VIEW); // US-0421 FR1: { zoom, pan } relative to the stage centre
  /** US-0421 FR1.1, FR1.4: zoom by a factor around p (relative to the centre), clamped, pan kept inside the stage.
   *  US-0073: factor 0 (the 1:1 pill, the 0 key) puts the ring back at 100 % in the middle. */
  const zoomBy = useCallback(
    (factor, p = { x: 0, y: 0 }) =>
      setView((v) => {
        if (!factor) return NO_VIEW;
        const zoom = clampZoom(v.zoom * factor, lowest);
        return { zoom, pan: clampPan(zoomAt(p, v.pan, v.zoom, zoom), geo) };
      }),
    [geo, lowest]
  );
  // US-0421 FR1.4: a resize keeps the pan inside the new stage. US-9903 AC3: and the zoom at its new lowest or over it.
  useEffect(() => zoomBy(1), [zoomBy]);
  const entering = useEntrance(`pulse:${projectId}`);
  // US-0418 step 15: the main session has no agent type; name it, so "other" stays for changes no one can be tied to.
  const harnessName = useCallback((id) => HARNESSES.find((h) => h.id === id)?.label ?? t('pulse.unknownHarness'), [t]);
  const harnessTag = useCallback((id) => ({ claude: 'CLD', opencode: 'OPN', codex: 'CDX', kiro: 'KRO', cursor: 'CUR', copilot: 'CPL' })[id] ?? 'UNK', []);
  // US-0426 FR4.2: the harness-neutral name from the activity boundary; the sphere's colour and its callout name the harness.
  const name = useCallback((a) => a.name ?? a.label ?? t(a.id.startsWith('main:') ? 'pulse.main' : 'pulse.unattributed'), [t]);
  const kind = useCallback((k) => t(`pulse.kind.${k}`), [t]);

  useEffect(() => {
    let live = true;
    window.bridge.pulse
      .list(projectId)
      .then((s) => live && (setSnap(s), setFolders(s?.folders ?? NO_FOLDERS), setError(null)))
      .catch((err) => live && setError(t('pulse.loadFailed', { error: errorText(err) })));
    const off = window.bridge.pulse.onChanged((c) => c.projectId === projectId && setSnap(c.snapshot));
    return () => {
      live = false;
      off?.();
    };
  }, [projectId, t]);

  const focusOptions = useMemo(() => {
    if (!snap) return [];
    const options = new Map();
    for (const agent of snap.agents) {
      if (agent.id === 'unattributed') continue;
      if (agent.intentId)
        options.set(`intent:${agent.intentId}`, {
          value: `intent:${agent.intentId}`,
          label: intents.find((i) => i.dirName === agent.intentId)?.slug ?? agent.intentId
        });
      else if (agent.group) options.set(`free:${agent.group}`, { value: `free:${agent.group}`, label: t('pulse.freeSessionGroup', { session: agent.group }) });
    }
    return [...options.values()];
  }, [snap, intents, t]);
  const focusedSnap = useMemo(() => {
    if (!snap || !focusKey) return snap;
    const [kind, id] = focusKey.split(':', 2);
    const agents = snap.agents.filter(
      (agent) => agent.id !== 'unattributed' && (kind === 'intent' ? agent.intentId === id : agent.intentId == null && agent.group === id)
    );
    const ids = new Set(agents.map((a) => a.id));
    const touches = snap.touches.filter((touch) => ids.has(touch.agent));
    const files = snap.files.filter((file) => file.agents.some((agentId) => ids.has(agentId)));
    return { ...snap, agents, files, touches };
  }, [snap, focusKey]);
  const scene = useMemo(() => focusedSnap && buildScene(focusedSnap, { name, folders }), [focusedSnap, name, folders]);
  const themes = useMemo(() => {
    const style = getComputedStyle(document.documentElement);
    return lcarsTheme((v) => style.getPropertyValue(v));
  }, []);

  // FR8.1: the hovered thing's name and its last actions, newest first.
  const tip = useMemo(() => {
    if (!hover || !focusedSnap) return null;
    const agentName = new Map(focusedSnap.agents.map((a) => [a.id, name(a)]));
    if (hover.file) {
      const f = hover.file;
      const own = (x) => keyOf(x) === f.key || (f.folder && x.path?.startsWith(`${f.path}/`));
      const title = f.outside ? t('pulse.outside') : f.folder ? t('pulse.folder', { path: f.path, n: f.count ?? 0 }) : f.path;
      const lines = focusedSnap.touches
        .filter(own)
        .slice(-TIP_LINES)
        .reverse()
        .map((x) => `${kind(x.kind)} · ${harnessName(x.harness)} [${harnessTag(x.harness)}] · ${agentName.get(x.agent) ?? t('pulse.unknownHarness')}`);
      return { angle: f.angle, title, lines, alert: f.deleted };
    }
    const { word } = hover;
    const lines = focusedSnap.touches
      .filter((x) => word.ids.includes(x.agent))
      .slice(-TIP_LINES)
      .reverse()
      .map((x) => `${kind(x.kind)} · ${x.outside ? t('pulse.outside') : x.path}`);
    return { at: [word.x, word.y], title: `${word.name} · ${harnessName(word.harness)} [${harnessTag(word.harness)}]`, lines };
  }, [hover, focusedSnap, name, kind, harnessName, harnessTag, t]);

  // Step 10: follow the frame's content size. A frame with no height yet gets a 3:2 canvas.
  // US-0427: the canvas holds the screen's device pixels (sharp on retina); drawing stays in CSS pixels (setTransform).
  // ponytail: read on each render; a window moved to a screen of another density sharpens at its next resize.
  const dpr = window.devicePixelRatio || 1;
  // US-0419: the ring is always drawn, even with nothing on it; the standby panel sits inside it.
  const hasCanvas = Boolean(snap);
  useEffect(() => {
    const box = stageRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return undefined;
    // The stage fills what is left of the project view below it, so the whole ring shows without scrolling.
    let view = box.parentElement;
    while (view && !view.classList.contains('project-mode') && !/(auto|scroll)/.test(getComputedStyle(view).overflowY)) view = view.parentElement;
    view = view ?? document.documentElement;
    // Step 16, US-9902: the stage runs down to the terminal's foot bar, or to the open terminal's top. US-9903 AC1, AC2: but
    // never shorter than its ring at RING_FLOOR of its size with the terminal closed; past that the stage, with the lower
    // elbow and the bottom bar, goes on in under the terminal. Step 18: Pulse has no latest-message row.
    const frame = box.closest('.pulse-view') ?? box;
    // US-9902: every open project stays mounted in its own hidden pane (App.jsx), so the terminal is looked up in this
    // view's pane; a global query found the first project's hidden foot bar (0 px) and shrank the stage to STAGE_MIN
    const pane = box.closest('.project-pane') ?? document;
    const fit = () => {
      const foot = pane.querySelector('.terminal-footbar');
      const term = pane.querySelector('.terminal-panel:not(.is-collapsed)')?.getBoundingClientRect();
      const closed = foot
        ? foot.getBoundingClientRect().top - 14
        : view.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(view).paddingBottom) || 0);
      const bottom = foot && term?.height > 0 ? Math.min(closed, term.top - 14) : closed;
      // US-0063 FR3: the frame's bottom padding (it holds the LCARS bottom bar) comes off too, so the frame ends above the foot bar.
      const inner = frame.querySelector('.lcars-df-in');
      const pad = inner ? parseFloat(getComputedStyle(inner).paddingBottom) || 0 : 0;
      const roomTo = (y) => Math.max(STAGE_MIN, Math.floor(y - box.getBoundingClientRect().top - pad));
      const full = roomTo(closed);
      const w = box.clientWidth;
      const h = Math.max(roomTo(bottom), floorHeight(w, full));
      box.style.height = `${h}px`;
      // the size and its closed height change as one: a new closed height beside the old size would lift the zoom
      if (w > 0) setSize((s) => (s.w === w && s.h === h && s.full === full ? s : { w, h, full }));
      // US-9902 (the person: one layout always, the tiles in the left arm): the arm lies over the frame from the upper
      // elbow to the lower one (theme.css), so it never sets the frame's height. In a short room (a notice row, a low
      // window, the terminal open) Tools goes to two columns and the arm scales down as a whole, never under
      // ARM_MIN_SCALE (the person's choice, 2026-12-19); the v0.4.5 row-across-the-top layout is gone.
      // ponytail: at the floor the arm's foot may cover part of the lower elbow; a shorter arm if that ever matters
      const arm = frame.querySelector('.lcars-df-arm');
      if (!arm) return;
      Object.assign(arm.style, { transform: '', width: '', bottom: '', height: '' });
      arm.classList.remove('pulse-arm--tight');
      // US-9903 AC2: under a tall terminal the frame goes on in under it, but the arm keeps to the room above it
      const above = term?.height > 0 ? Math.floor(bottom - arm.getBoundingClientRect().top) : Infinity;
      if (above > 0 && above < arm.clientHeight) Object.assign(arm.style, { bottom: 'auto', height: `${above}px` });
      const room = arm.clientHeight;
      if (arm.scrollHeight > room) arm.classList.add('pulse-arm--tight');
      const tall = arm.scrollHeight;
      // Tools' two columns keep every name whole, so the arm also scales until they fit its width
      const cols = arm.classList.contains('pulse-arm--tight') ? arm.querySelector('.pulse-hud--tools ul') : null;
      const wide = cols ? cols.scrollWidth / (cols.clientWidth || 1) : 1;
      const fitZ = Math.min(tall > room && room > 0 ? room / tall : 1, wide > 1 ? 1 / wide : 1);
      const z = fitZ < 1 ? Math.max(ARM_MIN_SCALE, fitZ) : 1;
      if (z < 1) Object.assign(arm.style, { transform: `scale(${z})`, width: `calc(var(--bar-thick) / ${z})`, bottom: 'auto', height: `${room / z}px` });
    };
    let panel = null;
    const ro = new ResizeObserver((entries) => {
      if (entries.some((e) => e.target !== box)) fit();
      const entry = entries.find((e) => e.target === box);
      if (!entry) return; // the view, the footer or the terminal moved: only the fit changes
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height) || Math.round((w * 2) / 3);
      if (w > 0) setSize((s) => (s.w === w && s.h === h ? s : { ...s, w, h }));
    });
    fit();
    // The footer's height is only known once it is laid out; one frame later and on every resize of it, fit again.
    const raf = requestAnimationFrame(fit);
    ro.observe(box);
    ro.observe(view);
    const observeTerminal = () => {
      const current = pane.querySelector('.terminal-panel');
      if (current && current !== panel) {
        panel = current;
        ro.observe(panel); // catches terminal open/close after this view has mounted
        fit();
      }
    };
    observeTerminal();
    // US-0427: a notice or row that appears above pushes the stage down without resizing anything observed, which left
    // the canvas running under the terminal and past the window's bottom; refit when the stage's top has moved
    // US-0428 (the trace: one forced layout per DOM change anywhere): only the stage's ancestors are watched, each for
    // its own children, so a row, notice or the terminal panel added beside the stage at any level still refits it.
    // ponytail: a row growing deep inside a sibling is not seen; a ResizeObserver on the rows above if that ever shows
    let lastTop = box.getBoundingClientRect().top;
    const onMutation = () => {
      observeTerminal();
      const top = box.getBoundingClientRect().top;
      if (top === lastTop) return;
      lastTop = top;
      fit();
    };
    const mo = new MutationObserver(onMutation);
    for (let el = box.parentElement; el && el !== document.documentElement; el = el.parentElement) mo.observe(el, { childList: true });
    // US-0427: a shorter window moves the foot bar up while nothing observed changes size (the stage holds the view
    // tall), which left the canvas running under the terminal and past the window's bottom
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, [hasCanvas]);

  useEffect(() => {
    const ctx = scene && canvasRef.current?.getContext('2d');
    if (!ctx) return undefined;
    const motion = document.documentElement.dataset.motion === 'full';
    const now = Date.now();
    const key = `${geo.w}x${geo.h}:${ringKey(scene)}`;
    const size = `${geo.w}x${geo.h}`;
    // FR1: the ring texture is rebuilt only when the size or the sectors change, never for new touches.
    if (ringRef.current?.key !== key) {
      // US-0426 FR1.2: new sectors at the same size cross-fade from the old picture; a resize or reduced motion swaps it.
      const old = ringRef.current;
      if (old && old.size !== size) releaseSprites(); // US-0428: no sprite outlives the size it was drawn for
      fadeRef.current = motion && old?.size === size ? { ring: old.ring, t0: now } : null;
      ringRef.current = { key, size, ring: createRing(geo, scene.layout, themes.base, createRandom(7), dpr) };
    }
    const { ring } = ringRef.current;
    displayRef.current = easeLayout(displayRef.current, sceneAngles(scene), now, motion); // US-0426 FR1.1, FR1.3
    // US-0426 FR5.2: each frame says whether the picture has settled; then the loop stops until something changes.
    const frame = () => {
      const t = Date.now();
      const { tip, tilt, view } = pointerRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // US-0428 FR3: names and resting marks from cached sprites. Option 3 (`lowFx`, the effects at device scale 1) is
      // off: in the hidden-window run each stamp of the layer waited on a GPU flush (p95 17.6 -> 85 ms); try it on with a
      // visible-window trace before turning it on.
      const opts = {
        motion,
        hover: tip,
        tilt,
        view,
        display: displayRef.current,
        fade: fadeRef.current,
        prev: cloudRef.current,
        sprites: true,
        lowFx: false,
        soft: movingRef.current
      };
      cloudRef.current = drawFrame(ctx, scene, ring, geo, themes, t, opts);
      return isSettled(scene, displayRef.current, t, { spheres: cloudRef.current, fade: fadeRef.current, motion });
    };
    const settled = frame();
    if (!motion) {
      wakeRef.current = frame; // NFR3: one still frame per change, pointer changes included
      return () => void (wakeRef.current = null);
    }
    // US-0083 FR3.1: a frame within 33 ms of the last drawn one is skipped.
    // ponytail: a fixed 30 fps cap; make it adaptive if a slower machine needs it.
    let last = Date.now();
    let id = null;
    // US-0428 FR5: the last change: this snapshot (the effect runs again on a new one), a pointer move or being shown
    let changed = last;
    const tick = () => {
      const t = Date.now();
      if (t - last >= FRAME_MS) {
        last = t;
        // settled, or idle for IDLE_MS (FR5): no frame is requested (NFR3) until something changes
        if (frame() || t - changed >= IDLE_MS) return void (id = null);
      }
      id = requestAnimationFrame(tick);
    };
    // US-0083 FR3.2: no frames while hidden; shown again, draw at once and go on until settled.
    const start = () => {
      cancelAnimationFrame(id);
      id = null;
      if (document.visibilityState === 'hidden') return;
      last = changed = Date.now();
      if (!frame()) id = requestAnimationFrame(tick);
    };
    if (document.visibilityState !== 'hidden' && !settled) id = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', start);
    // US-0427 FR3.4: a hover, drag-tilt, pan or zoom never restarts this loop; it only wakes it when it has settled, and
    // the 33 ms cap still holds, so it draws on the next due tick
    wakeRef.current = () => {
      changed = Date.now(); // US-0428 FR5: a pointer change is new activity
      if (id === null && document.visibilityState !== 'hidden') id = requestAnimationFrame(tick);
    };
    return () => {
      wakeRef.current = null;
      document.removeEventListener('visibilitychange', start);
      cancelAnimationFrame(id);
    };
  }, [scene, themes, geo, dpr]);

  // US-0427 FR3.4: the pointer state goes to the loop through a ref; a change only wakes it
  pointerRef.current = { tip, tilt, view };
  useEffect(() => releaseSprites, []); // US-0428: Astrometrics closed, its sprites go with it
  // US-0100: `void`, since under reduced motion the wake is the frame itself, whose boolean React took for a cleanup
  useEffect(() => void wakeRef.current?.(), [tip, tilt, view]);
  // US-9903 AC4: a zoomed ring is softer while the view moves; SETTLE_MS after its last change it is painted sharp. A
  // layout effect, so the flag is up before the frame the change draws.
  useLayoutEffect(() => {
    movingRef.current = view.zoom > 1;
    if (!movingRef.current) return undefined; // up to 100% the ring is always sharp
    // then two frames more: pointer moves wait for a frame, so after a slow one the next move is still on its way
    let raf = null;
    const settle = () => {
      movingRef.current = false;
      wakeRef.current?.();
    };
    const timer = setTimeout(() => (raf = requestAnimationFrame(() => (raf = requestAnimationFrame(settle)))), SETTLE_MS);
    return () => {
      clearTimeout(timer);
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [tilt, view]);

  // US-0421 FR1.1: React's wheel listener is passive, so preventDefault needs a native one.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const s = geo.w / (rect.width || geo.w);
      zoomBy(e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, {
        x: (e.clientX - rect.left) * s - geo.cx,
        y: (e.clientY - rect.top) * s - geo.cy - ringLift(geo, pointerRef.current.tilt)
      });
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [geo, zoomBy, hasCanvas]);

  /** Pointer coordinates relative to the ring centre in canvas CSS-pixel coordinates. */
  const canvasPoint = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const s = geo.w / (rect.width || geo.w);
    return [(e.clientX - rect.left) * s - geo.cx, (e.clientY - rect.top) * s - geo.cy - ringLift(geo, tilt)];
  };
  /** The pointer in canvas coordinates; hitTest inverts the current view and ellipse projections. */
  const at = (e) => {
    const [x, y] = canvasPoint(e);
    return scene && hitTest(scene, x, y, geo.ri, cloudRef.current, tilt, view);
  };
  const onPointerDown = (e) => {
    if (!scene || e.button !== 0) return;
    const [x, y] = canvasPoint(e);
    // US-0421 FR1.3: the ring tilts; empty space pans. US-0073: at 100 % too.
    const pan = !isOnRing(x, y, geo, tilt, view);
    suppressClickRef.current = false;
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, initialTilt: tilt, initialPan: view.pan, pan, dragging: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    wakeRef.current?.(); // US-0428 FR5: any pointer movement wakes an idle loop, hover change or not
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.dragging && Math.hypot(dx, dy) <= DRAG_THRESHOLD) {
        setHover(at(e));
        return;
      }
      drag.dragging = true;
      setHover(null);
      if (drag.pan) {
        const rect = e.currentTarget.getBoundingClientRect();
        const s = geo.w / (rect.width || geo.w);
        setView((v) => ({ ...v, pan: clampPan({ x: drag.initialPan.x + dx * s, y: drag.initialPan.y + dy * s }, geo) }));
        return;
      }
      setTilt(clampTilt({ yaw: drag.initialTilt.yaw + dx * DEGREES_PER_DRAG_PIXEL, pitch: drag.initialTilt.pitch - dy * DEGREES_PER_DRAG_PIXEL }));
      return;
    }
    setHover(at(e));
  };
  const finishDrag = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    suppressClickRef.current = drag.dragging;
    if (!drag.dragging) setHover(at(e));
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  /** US-0422 FR8: a double-click on the ring puts the tilt back to its default; zoom and pan stay. */
  const onDoubleClick = (e) => {
    const [x, y] = canvasPoint(e);
    if (isOnRing(x, y, geo, tilt, view)) setTilt(DEFAULT_TILT);
  };
  const onClick = (e) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      return;
    }
    const f = at(e)?.file; // FR8.2: the outside mark, deleted files and folder marks have nothing to open.
    if (f && !f.outside && !f.deleted && !f.folder) editor?.open(f.path);
  };

  /** US-0421 FR1.2: + and = zoom in, - zooms out, 0 resets, on the focused canvas. */
  const onKeyDown = (e) => {
    const factor = { '+': ZOOM_STEP, '=': ZOOM_STEP, '-': 1 / ZOOM_STEP, 0: 0 }[e.key];
    if (factor === undefined) return;
    e.preventDefault();
    zoomBy(factor);
  };

  // US-0100 FR3.3: Busiest is the agent's name (its type, shortened as on its sphere, never the id fragment) and its tool,
  // on one line, so the arm is as tall whoever is busiest (US-9902: a wrapped name grew the arm and flipped the layout);
  // the hover title keeps the type whole
  const who = (a) => a.label ?? (a.name ? a.name.split(' · ')[0] : name(a));
  const busy = (a) => ({ short: `${sphereName(who(a))} · ${harnessName(a.harness)}`, full: `${who(a)} · ${harnessName(a.harness)}` });
  const r = focusedSnap && readouts(focusedSnap, Date.now(), busy);
  const working = Boolean(focusedSnap?.agents.some((a) => a.active));
  const frameReadouts = r
    ? [
        { k: t('pulse.readout.rate'), v: <span data-testid="pulse-readout-rate">{r.perMinute}</span>, tone: 'steel', strip: 'live' },
        { k: t('pulse.readout.files'), v: <span data-testid="pulse-readout-files">{r.files}</span>, tone: 'deep' },
        {
          k: t('pulse.readout.busiest'),
          v: (
            <Tooltip text={r.busiest?.full}>
              <span className="pulse-one-line" data-testid="pulse-readout-busiest">
                {r.busiest?.short ?? t('pulse.none')}
              </span>
            </Tooltip>
          ),
          tone: 'deep'
        }
      ]
    : [];
  const empty = focusedSnap && focusedSnap.files.length === 0 && focusedSnap.touches.length === 0;
  const compact = size.w < HUD_COMPACT; // US-0423 FR7, US-0424 FR3.2
  const hudClass = (kind) => `pulse-hud pulse-hud--${kind}${compact ? ' pulse-hud--compact' : ''}`;
  // US-0424 FR3.1: the legend, the bars and the key ride the LCARS elbow as arm blocks, clear of the ring.
  const hudArm = snap && (
    <>
      <div className={hudClass('tools')} data-testid="pulse-hud-tools">
        <span className="pulse-hud-title">{t('pulse.tools')}</span>
        <ul aria-label={t('pulse.harnessLegend')}>
          {HARNESSES.map((h) => (
            <Tooltip text={h.label} key={h.id}>
              <li className={`pulse-harness pulse-harness--${h.id}`}>
                <i>{harnessTag(h.id)}</i>
                <span className="pulse-hud-name">{h.label}</span>
              </li>
            </Tooltip>
          ))}
          <Tooltip text={t('pulse.unknownHarness')}>
            <li className="pulse-harness pulse-harness--unknown">
              <i>UNK</i>
              <span className="pulse-hud-name">{t('pulse.unknownHarness')}</span>
            </li>
          </Tooltip>
        </ul>
      </div>
      {/* US-9902 (the person: Last 15 minutes missing when idle): the block is in the arm in every state, its bars empty
          when idle, so the arm is as tall live as idle and the layout never depends on activity (was US-0423 FR2). */}
      {r && (
        <div className={hudClass('activity')} data-testid="pulse-hud-activity">
          <span className="pulse-hud-title">{t('pulse.window')}</span>
          <Bars bars={r.bars} />
          <span className="pulse-hud-key" aria-hidden="true">
            <span>
              <i className="pulse-key pulse-key--read" />
              {t(compact ? 'pulse.kindShort.read' : 'pulse.kind.read')}
            </span>
            <span>
              <i className="pulse-key pulse-key--write" />
              {t(compact ? 'pulse.kindShort.write' : 'pulse.kind.write')}
            </span>
            <span>
              <i className="pulse-key pulse-key--delete" />
              {t(compact ? 'pulse.kindShort.delete' : 'pulse.kind.delete')}
            </span>
          </span>
        </div>
      )}
    </>
  );

  return (
    <section className={`pulse-view${entering ? ' is-entering' : ''}`} data-testid="pulse-view" onKeyDown={(e) => e.key === 'Escape' && onBack?.()}>
      {/* US-0419: Back rides the title bar's right end, clear of the elbow and the thin line; the state rides its tag. */}
      <DiagonalFrame
        title={t('pulse.title')}
        sub={t('pulse.meta')}
        tag={snap ? `${t(working ? 'pulse.live' : 'pulse.idle')} · ${t('pulse.agents', { n: snap.agents.length })}` : undefined}
        trailing={
          onBack && (
            <Pill className="pulse-back" onClick={onBack} data-testid="pulse-back">
              {t('app.back')}
            </Pill>
          )
        }
        readouts={frameReadouts}
        arm={hudArm}
      >
        {error && (
          <p className="banner banner-error" role="alert">
            {error}
          </p>
        )}
        {!snap && !error && <p className="muted">{t('pulse.loading')}</p>}
        {snap && (
          <>
            {/* US-0073: the focus select lies over the stage, so the canvas reaches up to the frame line. US-0425 FR8: the zoom pills stack under it. */}
            <div className="pulse-stage" ref={stageRef}>
              <div className="pulse-controls">
                <label className="field">
                  <span className="field-label">{t('pulse.focus')}</span>
                  <select className="lcars-select" value={focusKey} onChange={(e) => setFocusKey(e.target.value)} data-testid="pulse-focus-select">
                    <option value="">{t('pulse.allActivity')}</option>
                    {focusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                {!empty && (
                  <div className="pulse-zoom" role="group" aria-label={t('pulse.zoom.group')}>
                    <Pill
                      className="pulse-zoom-btn"
                      onClick={() => zoomBy(ZOOM_STEP)}
                      disabled={view.zoom >= MAX_ZOOM}
                      aria-label={t('pulse.zoom.in')}
                      data-testid="pulse-zoom-in"
                    >
                      +
                    </Pill>
                    <span className="pulse-zoom-level" aria-live="polite" data-testid="pulse-zoom-level">
                      {t('pulse.zoom.level', { pct: Math.round(view.zoom * 100) })}
                    </span>
                    <Pill
                      className="pulse-zoom-btn"
                      onClick={() => zoomBy(1 / ZOOM_STEP)}
                      disabled={view.zoom <= lowest}
                      aria-label={t('pulse.zoom.out')}
                      data-testid="pulse-zoom-out"
                    >
                      -
                    </Pill>
                    <Pill className="pulse-zoom-btn" onClick={() => zoomBy(0)} aria-label={t('pulse.zoom.reset')} data-testid="pulse-zoom-reset">
                      1:1
                    </Pill>
                  </div>
                )}
              </div>
              <canvas
                ref={canvasRef}
                className="pulse-canvas is-pannable"
                tabIndex={0}
                width={Math.round(geo.w * dpr)}
                height={Math.round(geo.h * dpr)}
                role="img"
                aria-label={t('pulse.canvas', { agents: focusedSnap.agents.length, files: focusedSnap.files.length })}
                data-testid="pulse-canvas"
                data-pitch={tilt.pitch}
                data-yaw={tilt.yaw}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                onLostPointerCapture={finishDrag}
                onPointerLeave={() => !dragRef.current && setHover(null)}
                onClick={onClick}
                onDoubleClick={onDoubleClick}
                onKeyDown={onKeyDown}
              />
              {empty && (
                <div className="pulse-empty" data-testid="pulse-empty">
                  <span className="pulse-empty-state" aria-hidden="true">
                    <i />
                    {t('pulse.idle')}
                  </span>
                  <p className="pulse-empty-title">{t('pulse.emptyTitle')}</p>
                  <p className="pulse-empty-text">{t('pulse.empty')}</p>
                  <p className="pulse-empty-hint">{t('pulse.emptyHint')}</p>
                </div>
              )}
            </div>
            <p className="sr-only" aria-live="polite" data-testid="pulse-tooltip">
              {tip ? [tip.title, ...tip.lines].join(' · ') : ''}
            </p>
          </>
        )}
      </DiagonalFrame>
    </section>
  );
}
