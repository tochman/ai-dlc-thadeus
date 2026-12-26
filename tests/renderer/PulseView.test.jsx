// US-0418 FR1, FR3.4, FR8, FR9, NFR3; US-0420 FR2–FR4: project-wide Pulse focus and harness attribution with a stub canvas.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '../../src/shared/i18n.js';
import { EditorCtx } from '../../src/renderer/editor/EditorContext.jsx';

vi.mock('../../src/renderer/pulse/vendor/components/ring.js', async (orig) => {
  const real = await orig();
  return { createRing: vi.fn(real.createRing) };
});
// US-0428: the sprite caches' release is watched, the rest of the scene is real
vi.mock('../../src/renderer/pulse/scene.js', async (orig) => {
  const real = await orig();
  return { ...real, releaseSprites: vi.fn(real.releaseSprites) };
});
const { createRing } = await import('../../src/renderer/pulse/vendor/components/ring.js');
const { default: PulseView } = await import('../../src/renderer/PulseView.jsx');
const { buildScene, DEFAULT_TILT, fitRing, IDLE_MS, projectTilt, releaseSprites, ringLift } = await import('../../src/renderer/pulse/scene.js');

const MIN = 60000;
const NOW = Date.UTC(2026, 10, 27, 12);

let ctx;
function stubCtx() {
  const calls = [];
  return new Proxy(
    {
      calls,
      measureText: (s) => ({ width: String(s).length * 5 }),
      createRadialGradient: () => ({ addColorStop() {} }) // US-0426 FR2 glow pass: the spheres' halo and core
    },
    {
      get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, ...args])),
      set: (target, key, value) => ((target[key] = value), true)
    }
  );
}
const lines = () => ctx.calls.filter((c) => c[0] === 'quadraticCurveTo').length;
// US-0425 FR1.1: bolts are stroked curves now, even when still; a filled curved path is a flying asteroid rock.
const rocks = () => {
  let curved = false;
  return ctx.calls.filter((c) => {
    if (c[0] === 'beginPath') curved = false;
    if (c[0] === 'quadraticCurveTo') curved = true;
    return c[0] === 'fill' && curved;
  }).length;
};

const SNAP = {
  agents: [
    { id: 'a1', label: 'main', group: 'pulse-view', harness: 'claude', intentId: 'intent-a', active: true, count: 3 },
    { id: 'b1', label: 'Explore', group: 'free-session', harness: 'opencode', intentId: null, active: false, count: 1 },
    { id: 'unattributed', label: null, group: null, harness: null, intentId: null, active: false, count: 1 }
  ],
  files: [
    { path: 'src/a.js', kind: 'write', weight: 1, deleted: false, lastAt: NOW - 400, agents: ['a1'] },
    { path: 'src/gone.js', kind: 'delete', weight: 1, deleted: true, lastAt: NOW - 2 * MIN, agents: ['a1'] },
    { outside: true, kind: 'read', weight: 1, deleted: false, lastAt: NOW - 3 * MIN, agents: ['unattributed'] }
  ],
  touches: [
    { agent: 'unattributed', harness: null, intentId: null, outside: true, kind: 'read', at: NOW - 3 * MIN },
    { agent: 'a1', harness: 'claude', intentId: 'intent-a', path: 'src/gone.js', kind: 'delete', at: NOW - 2 * MIN },
    { agent: 'a1', harness: 'claude', intentId: 'intent-a', path: 'src/a.js', kind: 'write', at: NOW - 400 }
  ]
};

let changed;
function mount(snapshot = SNAP, open = vi.fn(), intents = []) {
  window.bridge = {
    pulse: {
      list: vi.fn(async () => snapshot),
      onChanged: vi.fn((cb) => {
        changed = cb;
        return () => {};
      })
    }
  };
  render(
    <EditorCtx.Provider value={{ open }}>
      <PulseView projectId="p1" intents={intents} />
    </EditorCtx.Provider>
  );
  return open;
}

/** The ring on the 1080 x 720 canvas, its centre where the tilted ring stands in the middle (US-9903). */
function shownRing(tilt = DEFAULT_TILT) {
  const g = fitRing(1080, 720);
  return { ...g, cy: g.cy + ringLift(g, tilt) };
}

/** Points at a file's angle on the canvas (1080 x 720 logical, the stub rect is the same size). */
function pointAt(snapshot, pick, tilt = DEFAULT_TILT) {
  const scene = buildScene(snapshot, { name: (a) => a.label ?? t('pulse.unattributed') });
  const f = scene.files.find(pick);
  const { cx, cy, ri } = shownRing(tilt);
  const [x, y] = projectTilt(Math.cos(f.angle) * ri, Math.sin(f.angle) * ri, tilt, 3 * ri);
  return { clientX: cx + x, clientY: cy + y };
}

/** The view's tilt as the canvas carries it (data-yaw, data-pitch). */
const tiltOf = (canvas) => ({ yaw: Number(canvas.dataset.yaw), pitch: Number(canvas.dataset.pitch) });

function pointOnRing(radius = 1) {
  const { cx, cy, ri, ro } = shownRing();
  const r = ((ri + ro) / 2) * radius;
  return { clientX: cx + r, clientY: cy };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  vi.setSystemTime(NOW);
  ctx = stubCtx();
  // The view's canvas records; the ring's offscreen texture gets its own stub, so its tick lines do not count.
  HTMLCanvasElement.prototype.getContext = function () {
    return this.dataset.testid === 'pulse-canvas' ? ctx : stubCtx();
  };
  HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1080, height: 720 });
  document.documentElement.dataset.motion = 'full';
  createRing.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete document.documentElement.dataset.motion;
});

const settle = () => act(async () => {});

describe('PulseView', () => {
  it('shows the diagonal frame with the readouts and no latest actions list (FR9, step 14)', async () => {
    mount();
    await settle();
    expect(screen.getByTestId('lcars-diagonal-frame')).toBeTruthy();
    expect(screen.getByTestId('pulse-readout-rate').textContent).toBe('1');
    expect(screen.getByTestId('pulse-readout-files').textContent).toBe('3');
    expect(screen.getByTestId('pulse-readout-busiest').textContent).toBe('main · Claude Code');
    expect(screen.queryAllByTestId('pulse-latest-row')).toHaveLength(0);
    expect(screen.getByTestId('pulse-bars').querySelectorAll('rect').length).toBeGreaterThan(0);
  });

  it('US-0100 FR3.3: shows a busiest subagent by its name and tool on one line, with no id fragment or tool code', async () => {
    const dev = {
      id: 'agent:s1:a545f00d',
      label: 'aidlc-developer-agent',
      name: 'aidlc-developer-agent · a545',
      group: 's1',
      harness: 'claude',
      intentId: null,
      active: true,
      count: 9
    };
    mount({ ...SNAP, agents: [dev, ...SNAP.agents] });
    await settle();
    const tile = screen.getByTestId('pulse-readout-busiest');
    expect(tile.textContent).toBe('developer · Claude Code');
    expect(tile.className).toContain('pulse-one-line'); // theme.css: no wrap, an ellipsis when too long
    // the whole name in the app's LCARS tooltip (US-0414), not a native title
    expect(tile.getAttribute('title')).toBeNull();
    fireEvent.focus(tile);
    expect(screen.getByRole('tooltip').className).toBe('lcars-tip');
    expect(screen.getByRole('tooltip').textContent).toBe('aidlc-developer-agent · Claude Code');
  });

  it('fits the canvas to its frame and rebuilds the ring only when the size changes (step 10)', async () => {
    let fire;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          this.cb = cb;
        }
        observe(target) {
          if (target.classList.contains('pulse-stage')) fire = (w, h) => this.cb([{ target, contentRect: { width: w, height: h } }]);
        }
        disconnect() {}
      }
    );
    mount(SNAP, vi.fn(), [{ dirName: 'intent-a', slug: 'Astro' }]);
    await settle();
    await act(async () => fire(600, 0));
    const canvas = screen.getByTestId('pulse-canvas');
    expect([canvas.width, canvas.height]).toEqual([600, 400]);
    expect(createRing).toHaveBeenCalledTimes(2);
    await act(async () => fire(600, 0));
    expect(createRing).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it('US-0100 FR3.1: survives a refit under reduced motion (the wake effect returns no cleanup)', async () => {
    let fire;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          this.cb = cb;
        }
        observe(target) {
          if (target.classList.contains('pulse-stage')) fire = (w, h) => this.cb([{ target, contentRect: { width: w, height: h } }]);
        }
        disconnect() {}
      }
    );
    document.documentElement.dataset.motion = 'reduced';
    mount();
    await settle();
    await act(async () => fire(900, 500));
    await act(async () => fire(700, 400));
    cleanup(); // unmounting runs every effect's cleanup
    vi.unstubAllGlobals();
  });

  it('frees the sprite caches when the canvas changes size and when the view closes (US-0428)', async () => {
    let fire;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          this.cb = cb;
        }
        observe(target) {
          if (target.classList.contains('pulse-stage')) fire = (w, h) => this.cb([{ target, contentRect: { width: w, height: h } }]);
        }
        disconnect() {}
      }
    );
    mount();
    await settle();
    releaseSprites.mockClear();
    await act(async () => fire(600, 0));
    expect(releaseSprites).toHaveBeenCalledTimes(1); // the new size
    await act(async () => fire(600, 0));
    expect(releaseSprites).toHaveBeenCalledTimes(1); // the same size again: kept
    cleanup();
    expect(releaseSprites).toHaveBeenCalledTimes(2); // closed
    vi.unstubAllGlobals();
  });

  it('draws at the screen’s device pixels on a retina screen, in CSS-pixel coordinates (US-0427)', async () => {
    vi.stubGlobal('devicePixelRatio', 2);
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    expect([canvas.width, canvas.height]).toEqual([2 * 1080, 2 * 720]);
    const set = ctx.calls.filter((c) => c[0] === 'setTransform').at(-1);
    expect(set.slice(1)).toEqual([2, 0, 0, 2, 0, 0]);
    vi.unstubAllGlobals();
  });

  it('runs the stage down to the foot bar, and above the terminal when it is open, so the ring is never under it (US-9902)', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
    const rects = { 'terminal-footbar': { top: 900, height: 28 } };
    const orig = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      // the open terminal's top is 240 px above the foot bar's; a closed one is the foot bar alone
      if (this.classList.contains('terminal-panel'))
        return this.classList.contains('is-collapsed')
          ? { top: rects['terminal-footbar'].top, bottom: 0, height: 28 }
          : { top: rects['terminal-footbar'].top - 240, bottom: 0, height: 268 };
      const key = Object.keys(rects).find((k) => this.classList.contains(k));
      return { top: 100, bottom: 100, height: 0, ...rects[key] };
    };
    const shell = document.createElement('div');
    shell.innerHTML = '<section class="terminal-panel"><div class="terminal-footbar"></div></section>';
    document.body.append(shell);
    const term = shell.querySelector('.terminal-panel');
    const stageHeight = async (collapsed) => {
      cleanup();
      term.classList.toggle('is-collapsed', collapsed);
      term.style.height = collapsed ? '28px' : '240px';
      window.bridge = { pulse: { list: vi.fn(async () => SNAP), onChanged: vi.fn(() => () => {}) } };
      render(<PulseView projectId="p1" />);
      await settle();
      return screen.getByTestId('pulse-canvas').parentElement.style.height;
    };
    try {
      // the foot bar's top, 900, less a gap of 14, less the stage's top, 100 (step 18: Pulse has no message row),
      // less the legend and the footer strip, 0 px each in jsdom with no stylesheet margins (US-0419, US-0063)
      expect(await stageHeight(true)).toBe('786px');
      // the open terminal: the stage ends 14 px above its top (660 - 14 - 100), so the ring and the frame's foot show whole
      expect(await stageHeight(false)).toBe('546px');
      await stageHeight(true);
      // US-0427: a window made shorter moves the foot bar up without resizing anything observed; the stage (and so the
      // canvas, the only place the ring is drawn) still ends above it, never under the terminal or past the window
      rects['terminal-footbar'] = { top: 700, height: 28 };
      act(() => window.dispatchEvent(new Event('resize')));
      expect(screen.getByTestId('pulse-canvas').parentElement.style.height).toBe('586px');
      // US-0427: a notice that appears above pushes the stage down without resizing anything observed (the person's
      // screenshot: the ring under the terminal and past the window's bottom); the stage refits to end above the foot bar
      rects['pulse-stage'] = { top: 200, height: 0 };
      await act(async () => document.body.append(document.createElement('div'))); // the observer refits after this
      expect(screen.getByTestId('pulse-canvas').parentElement.style.height).toBe('486px');
    } finally {
      HTMLElement.prototype.getBoundingClientRect = orig;
      shell.remove();
      vi.unstubAllGlobals();
    }
  });

  // US-9903 (the person: the ring "must not get too small", then goes in under the terminal; 75%, 2026-12-26): the stage follows the
  // free space down to the height that draws the ring at 75% of its size with the terminal closed, and no further.
  // The foot bar is at 900 and the stage's top at 100, so the closed room is 786 px and its ring 361 px.
  const withTerminal = async (run) => {
    let fire;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          this.cb = cb;
        }
        observe(target) {
          if (target.classList.contains('pulse-stage')) fire = (w, h) => this.cb([{ target, contentRect: { width: w, height: h } }]);
        }
        disconnect() {}
      }
    );
    let foot = 900;
    let tall = 0; // the open terminal's height above the foot bar; 0 is closed
    const orig = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.classList.contains('terminal-panel')) return { top: foot - tall, bottom: foot + 28, height: 28 + tall };
      if (this.classList.contains('terminal-footbar')) return { top: foot, bottom: foot + 28, height: 28 };
      return { top: 100, bottom: 100, height: 0 };
    };
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1200 });
    const shell = document.createElement('div');
    shell.innerHTML = '<section class="terminal-panel is-collapsed"><div class="terminal-footbar"></div></section>';
    document.body.append(shell);
    /** Opens the terminal `h` px tall (0 closes it), as the browser would: refit, then the stage reports its new size. */
    const terminal = async (h, footTop = 900) => {
      tall = h;
      foot = footTop;
      shell.firstChild.classList.toggle('is-collapsed', h === 0);
      await act(async () => window.dispatchEvent(new Event('resize')));
      const height = parseFloat(screen.getByTestId('pulse-canvas').parentElement.style.height);
      await act(async () => fire(1200, height));
      return { height, ro: fitRing(1200, height).ro };
    };
    try {
      mount();
      await settle();
      await run(terminal);
    } finally {
      HTMLElement.prototype.getBoundingClientRect = orig;
      delete HTMLElement.prototype.clientWidth;
      shell.remove();
      vi.unstubAllGlobals();
    }
  };

  it('keeps the ring at 75% of its full size or more, under a tall terminal too (US-9903 AC1, AC2)', async () => {
    await withTerminal(async (terminal) => {
      const full = await terminal(0);
      expect(full).toEqual({ height: 786, ro: 361 });
      expect((await terminal(120)).height).toBe(666); // over the floor: the stage still ends above the terminal
      expect((await terminal(170)).height).toBe(616); // just above it
      for (const h of [200, 400, 700]) {
        const { height, ro } = await terminal(h);
        expect(height).toBe(606); // the stage goes on in under the terminal
        expect(ro).toBeGreaterThanOrEqual(0.75 * full.ro);
        expect(ro).toBeLessThan(0.75 * full.ro + 1);
      }
      expect(await terminal(0)).toEqual(full); // closed again: full size again
    });
  });

  it('fits the arm to the room above the open terminal when the frame goes on in under it (US-9903 AC2)', async () => {
    await withTerminal(async (terminal) => {
      const arm = document.querySelector('.pulse-view .lcars-df-arm');
      const need = (el) => (el.classList.contains('pulse-arm--tight') ? 365 : 420);
      const tall = () => parseFloat(arm.style.height) || 520; // the frame gives it 520 px
      Object.defineProperty(arm, 'clientHeight', { configurable: true, get: tall });
      Object.defineProperty(arm, 'scrollHeight', { configurable: true, get: () => Math.max(tall(), need(arm)) });
      arm.getBoundingClientRect = () => ({ top: 100 });
      await terminal(200);
      expect(arm.style.transform).toBe('');
      await terminal(330); // 456 px above it: the five tiles still fit whole
      expect(arm.style.transform).toBe('');
      await terminal(460); // its top at 440, so 326 px above it
      expect(arm.style.transform.replace(/(\.\d{3})\d+/, '$1')).toBe('scale(0.893)');
      await terminal(0);
      expect(arm.style.transform).toBe('');
    });
  });

  it('has one floor for space and zoom: 75% with the terminal closed, higher when open, 100% at the floor (US-9903 AC3)', async () => {
    await withTerminal(async (terminal) => {
      const pct = () => screen.getByTestId('pulse-zoom-level').textContent;
      const out = screen.getByTestId('pulse-zoom-out');
      const canvas = screen.getByTestId('pulse-canvas');
      await terminal(0);
      for (let i = 0; i < 6; i++) fireEvent.click(out);
      expect(pct()).toBe('75 %');
      expect(out.disabled).toBe(true);
      await terminal(120); // the ring is 301 px of 361: a view already zoomed out is lifted, the ring keeps its 75%
      expect(pct()).toBe('90 %');
      expect(out.disabled).toBe(true);
      for (let i = 0; i < 6; i++) fireEvent.keyDown(canvas, { key: '-' });
      expect(pct()).toBe('90 %');
      await terminal(400); // at the floor
      expect(pct()).toBe('100 %');
      expect(out.disabled).toBe(true);
      act(() => canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: 600, clientY: 200, bubbles: true, cancelable: true })));
      expect(pct()).toBe('100 %');
      fireEvent.click(screen.getByTestId('pulse-zoom-in'));
      expect(pct()).toBe('125 %');
      expect(out.disabled).toBe(false);
      await terminal(0); // room again: the view stays as it is, and may go out to 75% again
      expect(pct()).toBe('125 %');
      for (let i = 0; i < 6; i++) fireEvent.click(out);
      expect(pct()).toBe('75 %');
      await terminal(0, 1100); // a taller window: 75% of the larger ring is still the lowest, so the view stays there
      expect(pct()).toBe('75 %');
    });
  });

  // US-9902, the person's real input: two open projects (Fulcrum first, aidlc-dash second). Every open project stays
  // mounted in its own hidden `.project-pane` (App.jsx), so a global query found the first project's foot bar, hidden
  // and measured as 0 px: in every other project the stage fell to STAGE_MIN, the ring collapsed and, with an agent at
  // work, the spheres drew with a negative radius ("The view could not be loaded").
  it("fits the stage to its own project pane, not to the first open project's hidden terminal (US-9902)", async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
    const orig = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.closest('[hidden]')) return { top: 0, bottom: 0, height: 0 }; // a hidden pane has no box
      if (this.classList.contains('terminal-footbar')) return { top: 900, bottom: 928, height: 28 };
      return { top: 100, bottom: 100, height: 0 };
    };
    const app = document.createElement('div');
    app.innerHTML =
      '<div class="project-pane" hidden><section class="terminal-panel"><div class="terminal-footbar"></div></section></div>' +
      '<div class="project-pane"><div class="mount"></div><section class="terminal-panel"><div class="terminal-footbar"></div></section></div>';
    document.body.append(app);
    try {
      window.bridge = { pulse: { list: vi.fn(async () => SNAP), onChanged: vi.fn(() => () => {}) } };
      render(<PulseView projectId="p2" />, { container: app.querySelector('.mount') });
      await settle();
      expect(screen.getByTestId('pulse-canvas').parentElement.style.height).toBe('786px');
    } finally {
      cleanup();
      HTMLElement.prototype.getBoundingClientRect = orig;
      app.remove();
      vi.unstubAllGlobals();
    }
  });

  // US-0063: render the view with stubbed layout and return the stage height it sets.
  let lastShort = null; // US-0063 FR10: whether the last fit switched the frame to its short layout
  // `during` runs with the layout still stubbed, after the first fit (US-0095 AC2).
  const fittedHeight = async (snapshot, framePad, footTop = 900, during) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
    const rects = {
      'terminal-footbar': () => ({ top: footTop, height: 28 }),
      // US-0095: the arm is as tall as its blocks; the activity block (60 px) adds to it whenever it is in the arm, hidden or not
      'lcars-df-arm': (el) => ({ height: 240 + (el.querySelector('[data-testid="pulse-hud-activity"]') ? 60 : 0) }),
      // US-0100: the short layout puts the arm as a row above the stage, so the stage starts lower
      'pulse-stage': (el) => ({ top: el.closest('.pulse-view--short') ? 250 : 200 }),
      'pulse-hud-tools': () => ({ height: 40 }),
      'pulse-hud-activity': () => ({ height: 60 })
    };
    const orig = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      const key = Object.keys(rects).find((k) => this.classList.contains(k));
      return { top: 100, bottom: 100, height: 0, ...rects[key]?.(this) };
    };
    const shell = document.createElement('div');
    shell.innerHTML = '<section class="terminal-panel"><div class="terminal-footbar"></div></section>';
    const sheet = document.createElement('style');
    sheet.textContent = framePad ? `.pulse-view .lcars-df-in { padding-bottom: ${framePad}; }` : '';
    document.body.append(shell);
    document.head.append(sheet);
    try {
      window.bridge = {
        pulse: {
          list: vi.fn(async () => snapshot),
          onChanged: vi.fn((cb) => {
            changed = cb;
            return () => {};
          })
        }
      };
      render(<PulseView projectId="p1" />);
      await settle();
      const isShort = () => document.querySelector('.pulse-view').classList.contains('pulse-view--short');
      lastShort = isShort();
      await during?.(isShort);
      return screen.getByTestId('pulse-canvas').parentElement.style.height;
    } finally {
      HTMLElement.prototype.getBoundingClientRect = orig;
      shell.remove();
      sheet.remove();
      vi.unstubAllGlobals();
    }
  };

  it('takes no row under the stage off it: the HUD lies inside the stage (US-0423 FR4, FR6)', async () => {
    // 900 less the gap of 14, less the stage top 200; the 40 and 60 px HUD panels take nothing
    expect(await fittedHeight(SNAP)).toBe('686px');
  });

  it('puts both HUD panels in the LCARS elbow, off the stage (US-0424 FR1.1)', async () => {
    mount();
    await settle();
    const stage = screen.getByTestId('pulse-canvas').parentElement;
    for (const id of ['pulse-hud-tools', 'pulse-hud-activity']) {
      const panel = screen.getByTestId(id);
      expect(panel.closest('.lcars-df-arm')).not.toBeNull();
      expect(stage.contains(panel)).toBe(false);
    }
  });

  it("takes the frame's bottom padding off the stage, so the frame ends above the foot bar (US-0063 FR3)", async () => {
    // 686 from US-0423 FR4, less the frame's 70 px bottom padding that holds the LCARS bottom bar
    expect(await fittedHeight(SNAP, '70px')).toBe('616px');
  });

  // US-9902 (the person: one layout always, the tiles in the left arm): no row-across-the-top layout at any height, live or
  // idle; the stage still ends above the foot bar (at least STAGE_MIN)
  it.each([
    ['tall', 900],
    ['short', 500],
    ['very short', 400]
  ])('keeps the tiles in the left arm in a %s window, live and idle, the stage ending above the foot bar (US-9902)', async (_, foot) => {
    for (const snapshot of [SNAP, { ...SNAP, files: [], touches: [] }]) {
      expect(await fittedHeight(snapshot, undefined, foot)).toBe(`${Math.max(160, foot - 14 - 200)}px`);
      expect(lastShort).toBe(false);
      cleanup();
    }
  });

  // US-9902, the person's choice of 2026-12-19 (US-0100 step 28): in a short room (a notice row, a low window, the
  // terminal open) Tools goes to two columns and the arm scales down as a whole, never under 60 %. The arm needs 420 px
  // (its content, scrollHeight), 365 with Tools in two columns; its room is its own height (clientHeight)
  it.each([
    ['tall room: full size', 420, false, '', ''],
    ['short room: two columns, scaled to fit', 330, true, 'scale(0.904)', '365px'],
    ['very short room: two columns, never under 60 %', 200, true, 'scale(0.6)', '333.333px']
  ])('fits the arm in a %s (US-9902)', async (_, room, tight, scale, height) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
    const isArm = (el) => el.classList.contains('lcars-df-arm');
    const need = (el) => (el.classList.contains('pulse-arm--tight') ? 365 : 420);
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => room });
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get() {
        return isArm(this) ? Math.max(room, need(this)) : room;
      }
    });
    try {
      mount();
      await settle();
      const arm = document.querySelector('.pulse-view .lcars-df-arm');
      expect(arm.classList.contains('pulse-arm--tight')).toBe(tight);
      expect(arm.style.transform.replace(/(\.\d{3})\d+/, '$1')).toBe(scale);
      // scaled, it is made taller by as much, so it still reaches the lower elbow
      expect(arm.style.height.replace(/(\.\d{3})\d+/, '$1')).toBe(height);
    } finally {
      delete HTMLElement.prototype.clientHeight;
      delete HTMLElement.prototype.scrollHeight;
      vi.unstubAllGlobals();
    }
  });

  it('shows all five tiles in the arm, Last 15 minutes included, idle with no files as live (US-9902)', async () => {
    for (const snapshot of [{ ...SNAP, files: [], touches: [] }, SNAP]) {
      mount(snapshot);
      await settle();
      const arm = document.querySelector('.pulse-view .lcars-df-arm');
      for (const id of ['pulse-readout-rate', 'pulse-readout-files', 'pulse-readout-busiest', 'pulse-hud-tools', 'pulse-hud-activity'])
        expect(arm.contains(screen.getByTestId(id))).toBe(true);
      expect(screen.getByTestId('pulse-hud-activity').hasAttribute('aria-hidden')).toBe(false);
      cleanup();
    }
  });

  it('does not change the layout when an open idle view goes live (US-0095 AC2)', async () => {
    await fittedHeight({ ...SNAP, touches: [] }, undefined, 740, async (isShort) => {
      const before = isShort();
      await act(async () => changed({ projectId: 'p1', snapshot: SNAP }));
      await act(async () => window.dispatchEvent(new Event('resize'))); // any later refit measures the arm again
      expect(isShort()).toBe(before);
    });
  });

  it('keeps the stage height when the first touch arrives (US-0063 FR2)', async () => {
    const empty = await fittedHeight({ ...SNAP, touches: [] });
    cleanup();
    expect(await fittedHeight(SNAP)).toBe(empty);
  });

  it('re-fits when the terminal is added after Astrometrics mounts (US-0419)', async () => {
    let notify;
    const observed = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          notify = cb;
        }
        observe(target) {
          observed.push(target);
        }
        disconnect() {}
      }
    );
    const orig = HTMLElement.prototype.getBoundingClientRect;
    let terminal;
    let terminalTop = 600;
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.classList.contains('terminal-footbar')) return { top: terminalTop, bottom: terminalTop + 28, height: 28 };
      return { top: 100, bottom: 100, height: 0 };
    };
    window.bridge = { pulse: { list: vi.fn(async () => SNAP), onChanged: vi.fn(() => () => {}) } };
    try {
      render(<PulseView projectId="p1" />);
      await settle();
      const stage = screen.getByTestId('pulse-canvas').parentElement;
      expect(stage.style.height).toBe('160px');
      terminal = document.createElement('section');
      terminal.className = 'terminal-panel';
      terminal.innerHTML = '<div class="terminal-footbar"></div>';
      await act(async () => {
        document.body.append(terminal);
        await Promise.resolve();
      });
      expect(stage.style.height).toBe('486px');
      terminalTop = 500;
      await act(async () => {
        notify(observed.map((target) => ({ target, contentRect: { width: 800, height: 400 } })));
      });
      expect(stage.style.height).toBe('386px');
    } finally {
      terminal?.remove();
      HTMLElement.prototype.getBoundingClientRect = orig;
      vi.unstubAllGlobals();
    }
  });

  it('goes back with the header pill and with Esc (US-0419)', async () => {
    const onBack = vi.fn();
    window.bridge = { pulse: { list: vi.fn(async () => SNAP), onChanged: vi.fn(() => () => {}) } };
    render(<PulseView projectId="p1" onBack={onBack} />);
    await settle();
    fireEvent.click(screen.getByTestId('pulse-back'));
    expect(screen.getByTestId('pulse-back').textContent).toBe(t('app.back'));
    // US-0419: Back heads the body, above the canvas, so the terminal cannot cover it.
    expect(screen.getByTestId('pulse-back').closest('.lcars-df-top')).not.toBeNull();
    expect(screen.getByTestId('pulse-back').closest('.lcars-df-arm')).toBeNull();
    fireEvent.keyDown(screen.getByTestId('pulse-canvas'), { key: 'Escape' });
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  it('keeps Back in reach and names the state while the pulse loads or is empty (US-0419)', async () => {
    const onBack = vi.fn();
    window.bridge = { pulse: { list: vi.fn(async () => ({ agents: [], files: [], touches: [] })), onChanged: vi.fn(() => () => {}) } };
    render(<PulseView projectId="p1" onBack={onBack} />);
    await settle();
    expect(screen.getByTestId('pulse-back').closest('.lcars-df-top')).not.toBeNull();
    expect(screen.getByText((_, el) => el.classList.contains('lcars-tagbox')).textContent).toContain(t('pulse.idle'));
    expect(screen.getByText((_, el) => el.classList.contains('lcars-tagbox')).textContent).toContain(t('pulse.agents', { n: 0 }));
    expect(screen.getByTestId('pulse-canvas')).toBeTruthy();
    // US-0419: the empty ring is an LCARS standby panel, with no row of empty bars.
    expect(screen.getByTestId('pulse-empty')).toBeTruthy();
    expect(screen.getByText(t('pulse.emptyTitle'))).toBeTruthy();
    expect(screen.getByText(t('pulse.empty'))).toBeTruthy();
    // US-9902: the Last 15 minutes tile stays in the arm, its bars empty
    expect(screen.getByTestId('pulse-hud-activity')).toBeTruthy();
    expect(screen.queryByTestId('pulse-foot')).toBeNull();
  });

  it('puts the fifteen-minute bars and their key in the activity HUD panel (US-0419, US-0423 FR2)', async () => {
    mount();
    await settle();
    const hud = screen.getByTestId('pulse-hud-activity');
    expect(screen.queryByTestId('pulse-foot')).toBeNull();
    expect(hud.querySelector('[data-testid="pulse-bars"]')).not.toBeNull();
    expect(hud.textContent).toContain(t('pulse.window'));
    const key = hud.querySelector('.pulse-hud-key');
    expect(key.getAttribute('aria-hidden')).toBe('true');
    expect(key.textContent).toContain(t('pulse.kind.read'));
    expect(key.textContent).toContain(t('pulse.kind.write'));
    expect(key.textContent).toContain(t('pulse.kind.delete'));
    expect(screen.getByText((_, el) => el.classList.contains('lcars-tagbox')).textContent).toContain(t('pulse.live'));
    expect(screen.getByText((_, el) => el.classList.contains('lcars-tagbox')).textContent).toContain(t('pulse.agents', { n: SNAP.agents.length }));
  });

  it('builds the ring once and keeps it while only the touches change (FR1)', async () => {
    mount();
    await settle();
    expect(createRing).toHaveBeenCalledTimes(1);
    await act(async () => changed({ projectId: 'p1', snapshot: { ...SNAP, touches: SNAP.touches.slice(1) } }));
    await act(async () => changed({ projectId: 'other', snapshot: { agents: [], files: [], touches: [] } }));
    expect(createRing).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByTestId('pulse-latest-row')).toHaveLength(0);
  });

  it('draws a fresh ribbon and none once it has faded (FR3.4)', async () => {
    mount();
    await settle();
    act(() => vi.advanceTimersByTime(16));
    expect(lines()).toBeGreaterThan(0);
    act(() => vi.advanceTimersByTime(5000)); // the word and its lines are gone after 4 s
    ctx.calls.length = 0;
    act(() => vi.advanceTimersByTime(16));
    expect(lines()).toBe(0);
  });

  it('draws one still frame with no ribbons under reduced motion (NFR3)', async () => {
    document.documentElement.dataset.motion = 'reduced';
    mount();
    await settle();
    const frames = ctx.calls.filter((c) => c[0] === 'drawImage').length;
    act(() => vi.advanceTimersByTime(500));
    expect(ctx.calls.filter((c) => c[0] === 'drawImage').length).toBe(frames);
    expect(frames).toBeGreaterThan(0);
    expect(rocks()).toBe(0);
  });

  it('shows the hovered file name and its last actions (FR8.1)', async () => {
    mount();
    await settle();
    fireEvent.pointerMove(
      screen.getByTestId('pulse-canvas'),
      pointAt(SNAP, (f) => f.path === 'src/a.js')
    );
    const tip = screen.getByTestId('pulse-tooltip').textContent;
    expect(tip).toContain('src/a.js');
    expect(tip).toContain(t('pulse.kind.write'));
    expect(tip).toContain('Claude');
    fireEvent.pointerLeave(screen.getByTestId('pulse-canvas'));
    expect(screen.getByTestId('pulse-tooltip').textContent).toBe('');
  });

  it('names the agent and its harness in a sphere hover callout (US-0426 FR2.6, FR4.2)', async () => {
    mount({ ...SNAP, agents: SNAP.agents.map((a) => (a.id === 'a1' ? { ...a, name: 'Explore · a3f9' } : a)) });
    await settle();
    act(() => vi.advanceTimersByTime(100));
    const geo = fitRing(1080, 720);
    // the only sphere (the active agent; the others have no touch in the last 4 s) takes the centre of the cloud
    fireEvent.pointerMove(screen.getByTestId('pulse-canvas'), { clientX: geo.cx + 3, clientY: geo.cy + 3 });
    const tip = screen.getByTestId('pulse-tooltip').textContent;
    expect(tip).toContain('Explore · a3f9');
    expect(tip).toContain('Claude Code [CLD]');
    expect(tip).toContain('src/a.js');
  });

  it('shows tags only and a short key in a narrow stage, names kept in the tooltip and the accessible text (US-0423 FR7)', async () => {
    let fire;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) {
          this.cb = cb;
        }
        observe(target) {
          if (target.classList.contains('pulse-stage')) fire = (w, h) => this.cb([{ target, contentRect: { width: w, height: h } }]);
        }
        disconnect() {}
      }
    );
    mount();
    await settle();
    const panel = () => screen.getByTestId('pulse-hud-activity');
    await act(async () => fire(900, 600));
    expect(panel().closest('.lcars-df-arm')).not.toBeNull();
    expect(panel().classList.contains('pulse-hud--compact')).toBe(false);
    await act(async () => fire(600, 400));
    expect(panel().classList.contains('pulse-hud--compact')).toBe(true); // US-0424 FR3.2: the elbow's compact view
    const claude = [...screen.getByTestId('pulse-hud-tools').querySelectorAll('li')].find((li) => li.textContent.includes('CLD'));
    // US-0414 FR2.1: no native title; the shared Tooltip shows the name.
    expect(claude.hasAttribute('title')).toBe(false);
    fireEvent.focus(claude);
    expect(screen.getByRole('tooltip').textContent).toBe('Claude Code');
    fireEvent.blur(claude);
    expect(claude.textContent).toContain('Claude Code');
    const key = screen.getByTestId('pulse-hud-activity').querySelector('.pulse-hud-key');
    expect(key.textContent).toBe(['read', 'write', 'delete'].map((k) => t(`pulse.kindShort.${k}`)).join(''));
    vi.unstubAllGlobals();
  });

  it('shows a harness legend with an Unknown fallback and can focus one intent or a free session', async () => {
    mount(SNAP, vi.fn(), [{ dirName: 'intent-a', slug: 'Astro' }]);
    await settle();
    // US-0423 FR1, NFR1: a HUD list titled Tools, one item per harness plus Unknown.
    expect(screen.queryByTestId('pulse-harness-legend')).toBeNull();
    const hud = screen.getByTestId('pulse-hud-tools');
    expect(hud.textContent).toContain(t('pulse.tools'));
    const list = hud.querySelector('ul');
    expect(list.getAttribute('aria-label')).toBe(t('pulse.harnessLegend'));
    const items = [...list.querySelectorAll('li')];
    expect(items.map((li) => li.textContent)).toEqual(expect.arrayContaining(['CLDClaude Code', 'OPNopencode', `UNK${t('pulse.unknownHarness')}`]));
    const focus = screen.getByTestId('pulse-focus-select');
    expect(focus.options[1].textContent).toContain('Astro');
    fireEvent.change(focus, { target: { value: 'intent:intent-a' } });
    expect(screen.getByTestId('pulse-readout-files').textContent).toBe('2');
  });

  it('opens a clicked file, but not the outside mark or a deleted file (FR8.2)', async () => {
    const open = mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    fireEvent.click(
      canvas,
      pointAt(SNAP, (f) => f.outside)
    );
    fireEvent.click(
      canvas,
      pointAt(SNAP, (f) => f.path === 'src/gone.js')
    );
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(
      canvas,
      pointAt(SNAP, (f) => f.path === 'src/a.js')
    );
    expect(open).toHaveBeenCalledWith('src/a.js');
  });

  it('tilts from a ring drag, captures the pointer, and keeps the orientation after release', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    canvas.releasePointerCapture = vi.fn();
    const start = pointOnRing();
    fireEvent.pointerDown(canvas, { ...start, pointerId: 7, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { ...start, clientX: start.clientX + 48, clientY: start.clientY - 32, pointerId: 7 });
    fireEvent.pointerUp(canvas, { ...start, clientX: start.clientX + 48, clientY: start.clientY - 32, pointerId: 7 });

    expect(canvas.setPointerCapture).toHaveBeenCalledWith(7);
    // US-0428 FR3: the tilted glyphs now go into the name sprites, so the tilt is read from the canvas itself
    expect(tiltOf(canvas)).not.toEqual(DEFAULT_TILT);
  });

  it('keeps a press-and-release below the drag threshold as a file click', async () => {
    const open = mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    const file = pointAt(SNAP, (entry) => entry.path === 'src/a.js');
    fireEvent.pointerDown(canvas, { ...file, pointerId: 9, button: 0, pointerType: 'mouse' });
    fireEvent.pointerUp(canvas, { ...file, pointerId: 9 });
    fireEvent.click(canvas, file);
    expect(open).toHaveBeenCalledWith('src/a.js');
  });

  it('opens a file at its projected location after tilting the ring', async () => {
    const open = mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    const start = pointOnRing();
    fireEvent.pointerDown(canvas, { ...start, pointerId: 12, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { ...start, clientX: start.clientX + 32, clientY: start.clientY - 20, pointerId: 12 });
    fireEvent.pointerUp(canvas, { ...start, clientX: start.clientX + 32, clientY: start.clientY - 20, pointerId: 12 });
    const projectedFile = pointAt(SNAP, (entry) => entry.path === 'src/a.js', { yaw: DEFAULT_TILT.yaw + 8, pitch: DEFAULT_TILT.pitch + 5 });
    fireEvent.pointerDown(canvas, { ...projectedFile, pointerId: 13, button: 0, pointerType: 'mouse' });
    fireEvent.pointerUp(canvas, { ...projectedFile, pointerId: 13 });
    fireEvent.click(canvas, projectedFile);
    expect(open).toHaveBeenCalledWith('src/a.js');
  });

  it('does not open a file from the click synthesized after a drag', async () => {
    const open = mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    const file = pointAt(SNAP, (entry) => entry.path === 'src/a.js');
    fireEvent.pointerDown(canvas, { ...file, pointerId: 10, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { ...file, clientX: file.clientX + 12, pointerId: 10 });
    fireEvent.pointerMove(canvas, { ...file, pointerId: 10 });
    fireEvent.pointerUp(canvas, { ...file, pointerId: 10 });
    fireEvent.click(canvas, file);
    expect(open).not.toHaveBeenCalled();
  });

  it('pans instead of tilting when a drag starts away from the ring, at 100 % too (US-0073)', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    const before = tiltOf(canvas);
    fireEvent.pointerDown(canvas, { clientX: 540, clientY: 245, pointerId: 8, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { clientX: 580, clientY: 265, pointerId: 8 });
    expect(tiltOf(canvas)).toEqual(before);
  });

  it('ends a cancelled drag without resetting tilt or keeping pointer capture', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    canvas.hasPointerCapture = vi.fn(() => true);
    canvas.releasePointerCapture = vi.fn();
    const start = pointOnRing();
    fireEvent.pointerDown(canvas, { ...start, pointerId: 11, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { ...start, clientX: start.clientX + 32, pointerId: 11 });
    fireEvent.pointerCancel(canvas, { ...start, clientX: start.clientX + 32, pointerId: 11 });

    expect(canvas.releasePointerCapture).toHaveBeenCalledWith(11);
    const tilted = tiltOf(canvas);
    expect(tilted).not.toEqual(DEFAULT_TILT);
    fireEvent.pointerMove(canvas, { ...start, clientX: start.clientX + 80, pointerId: 11 });
    expect(tiltOf(canvas)).toEqual(tilted);
  });

  it('names a grouped folder mark with its file count and does not open it (FR7.2, FR8.2)', async () => {
    const snap = {
      agents: SNAP.agents.slice(0, 1),
      files: [{ path: 'lib', folder: true, count: 4, kind: 'write', weight: 4, deleted: false, lastAt: NOW - 400, agents: ['a1'] }],
      touches: [{ agent: 'a1', path: 'lib/x.js', kind: 'write', at: NOW - 400 }]
    };
    const open = mount(snap);
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    fireEvent.pointerMove(
      canvas,
      pointAt(snap, (f) => f.folder === true)
    );
    expect(screen.getByTestId('pulse-tooltip').textContent).toContain(t('pulse.folder', { path: 'lib', n: 4 }));
    fireEvent.click(
      canvas,
      pointAt(snap, (f) => f.folder === true)
    );
    expect(open).not.toHaveBeenCalled();
  });

  it('names the main session "main agent", not "other" (step 15)', async () => {
    mount({ ...SNAP, agents: [{ id: 'main:s1', label: null, group: null, active: true, count: 9 }, ...SNAP.agents] });
    await settle();
    expect(screen.getByTestId('pulse-readout-busiest').textContent).toContain(t('pulse.main'));
    expect(t('pulse.main')).toBe('Huvudagent');
  });

  it('says so when nothing has been touched yet, and when the snapshot cannot be read', async () => {
    mount({ agents: [], files: [], touches: [] });
    await settle();
    expect(screen.getByText(t('pulse.empty'))).toBeTruthy();
    cleanup();
    window.bridge.pulse.list = vi.fn(async () => {
      throw new Error('gone');
    });
    render(<PulseView projectId="p1" />);
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(t('pulse.loadFailed', { error: 'gone' }));
  });
});

// US-0421 FR1.1–FR1.4, FR4: the zoom block, its limits, keys, wheel and pan.
describe('PulseView zoom (US-0421)', () => {
  const level = () => screen.getByTestId('pulse-zoom-level').textContent;
  // The frame's centre translate is the first one after the last full-stage fill (file labels translate later).
  const lastTranslate = () => {
    act(() => vi.advanceTimersByTime(50)); // US-0427 FR3.4: a pointer change draws on the loop's next due tick (16 ms ticks, 33 ms cap)
    const start = ctx.calls.findLastIndex((c) => c[0] === 'clearRect' && c[1] === 0 && c[2] === 0);
    return ctx.calls
      .slice(start)
      .find((c) => c[0] === 'translate')
      .slice(1, 3);
  };

  it('shows an LCARS zoom block with translated labels and a live readout', async () => {
    mount();
    await settle();
    const group = screen.getByRole('group', { name: t('pulse.zoom.group') });
    expect(group.classList.contains('pulse-zoom')).toBe(true);
    expect(screen.getByTestId('pulse-zoom-in').getAttribute('aria-label')).toBe(t('pulse.zoom.in'));
    expect(screen.getByTestId('pulse-zoom-out').getAttribute('aria-label')).toBe(t('pulse.zoom.out'));
    expect(screen.getByTestId('pulse-zoom-reset').getAttribute('aria-label')).toBe(t('pulse.zoom.reset'));
    expect(screen.getByTestId('pulse-zoom-level').getAttribute('aria-live')).toBe('polite');
    expect(level()).toBe('100 %');
    expect(group.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  // US-0425 FR8: the zoom pills stack under the focus select in one column, so a taller select can never cover them.
  it('stacks the zoom block under the focus select instead of at a fixed offset', async () => {
    mount();
    await settle();
    const group = screen.getByRole('group', { name: t('pulse.zoom.group') });
    const controls = screen.getByTestId('pulse-focus-select').closest('.pulse-controls');
    expect(controls.contains(group)).toBe(true);
    expect(controls.lastElementChild).toBe(group);
    const css = (await import('node:fs')).readFileSync(`${process.cwd()}/src/renderer/theme.css`, 'utf8');
    expect(css).toMatch(/\.pulse-controls \{[^}]*flex-direction: column/);
    expect(css).not.toMatch(/\.pulse-zoom \{[^}]*position: absolute/);
  });

  it('steps by 1.25 and disables the pill that cannot act at a limit', async () => {
    mount();
    await settle();
    expect(screen.getByTestId('pulse-zoom-out').disabled).toBe(false); // US-0425 FR9: 100 % is no longer the floor
    fireEvent.click(screen.getByTestId('pulse-zoom-in'));
    expect(level()).toBe('125 %');
    expect(screen.getByTestId('pulse-zoom-out').disabled).toBe(false);
    for (let i = 0; i < 10; i++) fireEvent.click(screen.getByTestId('pulse-zoom-in'));
    expect(level()).toBe('400 %');
    expect(screen.getByTestId('pulse-zoom-in').disabled).toBe(true);
    fireEvent.click(screen.getByTestId('pulse-zoom-reset'));
    expect(level()).toBe('100 %');
  });

  it('answers the keys +, - and 0 on the focused canvas', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    expect(canvas.tabIndex).toBe(0);
    fireEvent.keyDown(canvas, { key: '+' });
    fireEvent.keyDown(canvas, { key: '+' });
    expect(level()).toBe('156 %');
    fireEvent.keyDown(canvas, { key: '-' });
    expect(level()).toBe('125 %');
    fireEvent.keyDown(canvas, { key: '0' });
    expect(level()).toBe('100 %');
  });

  // US-0425 FR9, US-9903 AC3: the zoom goes below 100 %, down to 75 %, by pill, key and wheel; reset still gives 100 %.
  it('zooms out to 75 % with the pill, disables it there, and resets to 100 %', async () => {
    mount();
    await settle();
    const out = screen.getByTestId('pulse-zoom-out');
    fireEvent.click(out);
    expect(level()).toBe('80 %');
    for (let i = 0; i < 5; i++) fireEvent.click(out);
    expect(level()).toBe('75 %');
    expect(out.disabled).toBe(true);
    expect(lastTranslate()).toEqual([shownRing().cx, shownRing().cy]); // still centred
    fireEvent.click(screen.getByTestId('pulse-zoom-reset'));
    expect(level()).toBe('100 %');
    expect(out.disabled).toBe(false);
  });

  it('reaches 75 % with the - key and with the wheel, and goes no lower', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    for (let i = 0; i < 6; i++) fireEvent.keyDown(canvas, { key: '-' });
    expect(level()).toBe('75 %');
    fireEvent.keyDown(canvas, { key: '0' });
    for (let i = 0; i < 12; i++) {
      act(() => canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: 540, clientY: 360, bubbles: true, cancelable: true })));
    }
    expect(level()).toBe('75 %');
  });

  it('puts the project’s folders on the ring from the first answer, and keeps them through later pushes (US-9903 AC6)', async () => {
    const none = { agents: [], files: [], touches: [] };
    let changed;
    mount();
    cleanup();
    window.bridge.pulse = { list: vi.fn(async () => ({ ...none, folders: ['src', 'src/main'] })), onChanged: vi.fn((cb) => ((changed = cb), () => {})) };
    render(
      <EditorCtx.Provider value={{ open: vi.fn() }}>
        <PulseView projectId="p1" intents={[]} />
      </EditorCtx.Provider>
    );
    await settle();
    const cells = () => createRing.mock.calls.at(-1)[1].cells.flatMap((c) => c.folders);
    expect(cells()).toEqual(['src', 'src/main']);
    const rings = createRing.mock.calls.length;
    await act(async () => changed({ projectId: 'p1', snapshot: none }));
    expect(createRing.mock.calls.length).toBe(rings); // the same folders: the same ring
  });

  // US-9903 AC4: under reduced motion too, where a change draws one frame and no loop runs
  it.each(['full', 'reduced'])('paints the zoomed ring sharp once a gesture has settled, not in each of its frames (motion %s)', async (motion) => {
    document.documentElement.dataset.motion = motion;
    mount();
    await settle();
    const paint = vi.spyOn(createRing.mock.results.at(-1).value, 'paint');
    const canvas = screen.getByTestId('pulse-canvas');
    const turn = () => act(() => canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, clientX: 540, clientY: 360, bubbles: true, cancelable: true })));
    for (let i = 0; i < 5; i++) {
      turn();
      act(() => vi.advanceTimersByTime(50));
    }
    expect(paint).not.toHaveBeenCalled();
    await act(async () => new Promise((resolve) => setTimeout(resolve, 250)));
    expect(paint).not.toHaveBeenCalled(); // no frame shown since: a move may still be waiting for one
    act(() => vi.advanceTimersByTime(100));
    expect(paint).toHaveBeenCalled();
  });

  it('zooms around the pointer on the wheel and keeps the page from scrolling', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    const wheel = new WheelEvent('wheel', { deltaY: -100, clientX: 640, clientY: shownRing().cy, bubbles: true, cancelable: true });
    act(() => canvas.dispatchEvent(wheel));
    expect(wheel.defaultPrevented).toBe(true);
    expect(level()).toBe('110 %');
    const { cx, cy } = shownRing();
    // The point 100 px right of the centre stays put: pan = 100 - 100 * 1.1.
    expect(lastTranslate()[0]).toBeCloseTo(cx - 10);
    expect(lastTranslate()[1]).toBeCloseTo(cy);
  });

  it('pans from an empty-space drag when zoomed and opens no file afterwards', async () => {
    const open = mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    fireEvent.click(screen.getByTestId('pulse-zoom-in'));
    const start = { clientX: 540, clientY: 360 };
    fireEvent.pointerDown(canvas, { ...start, pointerId: 21, button: 0, pointerType: 'mouse' });
    expect(canvas.classList.contains('is-pannable')).toBe(true);
    fireEvent.pointerMove(canvas, { clientX: 580, clientY: 390, pointerId: 21 });
    fireEvent.pointerUp(canvas, { clientX: 580, clientY: 390, pointerId: 21 });
    fireEvent.click(canvas, { clientX: 580, clientY: 390 });
    const { cx, cy } = shownRing();
    expect(lastTranslate()).toEqual([cx + 40, cy + 30]);
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('pulse-zoom-reset'));
    expect(lastTranslate()).toEqual([cx, cy]);
  });

  // US-0073: the ring moves at 100 % too, and the 1:1 pill puts it back in the middle.
  it('pans from an empty-space drag at 100 % and recentres on the 1:1 pill (US-0073)', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    expect(canvas.classList.contains('is-pannable')).toBe(true);
    fireEvent.pointerDown(canvas, { clientX: 540, clientY: 360, pointerId: 22, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { clientX: 580, clientY: 390, pointerId: 22 });
    fireEvent.pointerUp(canvas, { clientX: 580, clientY: 390, pointerId: 22 });
    const { cx, cy } = shownRing();
    expect(level()).toBe('100 %');
    expect(lastTranslate()).toEqual([cx + 40, cy + 30]);
    fireEvent.click(screen.getByTestId('pulse-zoom-reset'));
    expect(lastTranslate()).toEqual([cx, cy]);
  });

  // US-0073: the Activity focus select lies over the stage, so the canvas reaches up to the frame line.
  it('puts the focus select inside the stage (US-0073)', async () => {
    mount();
    await settle();
    expect(screen.getByTestId('pulse-focus-select').closest('.pulse-stage')).not.toBeNull();
  });

  // US-0422 FR8: the ring opens tilted; a double-click on the ring puts the tilt back and leaves zoom and pan alone.
  // US-0424 FR2.1: the projection is now drawn as a mesh, so the tilt is read from the canvas it was drawn with.
  const lastAxes = () => ['pitch', 'yaw'].map((k) => Number(screen.getByTestId('pulse-canvas').dataset[k]));
  const defaultAxes = () => [DEFAULT_TILT.pitch, DEFAULT_TILT.yaw];

  it('opens with the default tilt (US-0422 FR8)', async () => {
    mount();
    await settle();
    lastAxes().forEach((v, i) => expect(v).toBeCloseTo(defaultAxes()[i]));
  });

  it('restores the default tilt on a double-click on the ring, keeping zoom and pan (US-0422 FR8)', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    const start = pointOnRing();
    fireEvent.pointerDown(canvas, { ...start, pointerId: 32, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { ...start, clientX: start.clientX + 40, clientY: start.clientY - 30, pointerId: 32 });
    fireEvent.pointerUp(canvas, { ...start, clientX: start.clientX + 40, clientY: start.clientY - 30, pointerId: 32 });
    expect(lastAxes()).not.toEqual(defaultAxes());
    fireEvent.click(screen.getByTestId('pulse-zoom-in'));
    // the pan: how far the ring is from where its tilt puts it (US-9903: the centre follows the tilt)
    const panned = () => lastTranslate().map((v, i) => v - [shownRing().cx, shownRing(tiltOf(canvas)).cy][i]);
    const view = panned();
    // The ring's middle at 125 %, zoomed around the centre.
    fireEvent.doubleClick(canvas, pointOnRing(1.25));
    lastAxes().forEach((v, i) => expect(v).toBeCloseTo(defaultAxes()[i]));
    expect(level()).toBe('125 %');
    panned().forEach((v, i) => expect(v).toBeCloseTo(view[i], 6));
  });

  it('drags the ring flat at pitch 0 and stops at 25 degrees either way (US-0424 FR3.1)', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    const drag = (dy, pointerId) => {
      const start = pointOnRing();
      fireEvent.pointerDown(canvas, { ...start, pointerId, button: 0, pointerType: 'mouse' });
      fireEvent.pointerMove(canvas, { ...start, clientY: start.clientY + dy, pointerId });
      fireEvent.pointerUp(canvas, { ...start, clientY: start.clientY + dy, pointerId });
    };
    drag(DEFAULT_TILT.pitch * 4, 41); // 0.25 degrees a pixel: down by 60 px takes 15 degrees off
    expect(lastAxes()[0]).toBeCloseTo(0);
    drag(1000, 42);
    expect(lastAxes()[0]).toBe(-25);
    drag(-4000, 43);
    expect(lastAxes()[0]).toBe(25);
  });

  it('does not reset the tilt on a double-click away from the ring (US-0422 FR8)', async () => {
    mount();
    await settle();
    const canvas = screen.getByTestId('pulse-canvas');
    canvas.setPointerCapture = vi.fn();
    const start = pointOnRing();
    fireEvent.pointerDown(canvas, { ...start, pointerId: 33, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(canvas, { ...start, clientX: start.clientX + 40, pointerId: 33 });
    fireEvent.pointerUp(canvas, { ...start, clientX: start.clientX + 40, pointerId: 33 });
    const tilted = lastAxes();
    fireEvent.doubleClick(canvas, { clientX: 540, clientY: 245 });
    expect(lastAxes()).toEqual(tilted);
  });

  it('hides the zoom block on an empty ring', async () => {
    mount({ agents: [], files: [], touches: [] });
    await settle();
    expect(screen.queryByTestId('pulse-zoom-in')).toBeNull();
  });
});

// US-0083 FR3: at most 30 frames a second, none while the window is hidden, and one at once when it shows again.
describe('PulseView frame rate (US-0083)', () => {
  let visibility = 'visible';
  const draws = () => ctx.calls.filter((c) => c[0] === 'drawImage').length;
  const setVisibility = (v) => {
    visibility = v;
    act(() => document.dispatchEvent(new Event('visibilitychange')));
  };
  beforeEach(() => {
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  });
  afterEach(() => {
    delete document.visibilityState;
  });

  it('with motion full, frames 16 ms apart draw at most every second frame, never two within 33 ms (FR3.1)', async () => {
    mount();
    await settle();
    const at = [];
    let n = draws();
    for (let i = 0; i < 30; i += 1) {
      act(() => vi.advanceTimersByTime(16));
      if (draws() > n) at.push(Date.now());
      n = draws();
    }
    expect(at.length).toBeGreaterThanOrEqual(10);
    expect(at.length).toBeLessThanOrEqual(15);
    for (let i = 1; i < at.length; i += 1) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(33);
  });

  it('hidden, it draws no frames and requests none (FR3.2)', async () => {
    mount();
    await settle();
    act(() => vi.advanceTimersByTime(100));
    setVisibility('hidden');
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const n = draws();
    act(() => vi.advanceTimersByTime(1000));
    expect(draws()).toBe(n);
    expect(raf).not.toHaveBeenCalled();
    raf.mockRestore();
  });

  it('shown again, it draws at once and keeps animating (FR3.2)', async () => {
    mount();
    await settle();
    setVisibility('hidden');
    act(() => vi.advanceTimersByTime(1000));
    const n = draws();
    setVisibility('visible');
    expect(draws()).toBeGreaterThan(n);
    const shown = draws();
    act(() => vi.advanceTimersByTime(100));
    expect(draws()).toBeGreaterThan(shown);
  });

  // US-0426 FR5: a quiet ring (no active agent, the last touch two minutes old) settles and stops drawing.
  const QUIET = {
    agents: [{ id: 'b1', label: 'Explore', group: 'g', harness: 'opencode', intentId: null, active: false, count: 0 }],
    files: [{ path: 'src/a.js', kind: 'read', weight: 1, deleted: false, lastAt: NOW - 2 * MIN, agents: ['b1'] }],
    touches: [{ agent: 'b1', harness: 'opencode', intentId: null, path: 'src/a.js', kind: 'read', at: NOW - 2 * MIN }]
  };

  it('requests no frame and draws nothing once settled (FR5.2, NFR3)', async () => {
    mount(QUIET);
    await settle();
    act(() => vi.advanceTimersByTime(100));
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const n = draws();
    act(() => vi.advanceTimersByTime(2000));
    expect(draws()).toBe(n);
    expect(raf).not.toHaveBeenCalled();
    raf.mockRestore();
  });

  it('starts again on a new snapshot and stops when it has settled again (FR5.2)', async () => {
    mount(QUIET);
    await settle();
    const n = draws();
    const touch = { agent: 'b1', harness: 'opencode', intentId: null, path: 'docs/b.md', kind: 'write', at: NOW };
    const file = { path: 'docs/b.md', kind: 'write', weight: 1, deleted: false, lastAt: NOW, agents: ['b1'] };
    await act(async () => changed({ projectId: 'p1', snapshot: { ...QUIET, files: [...QUIET.files, file], touches: [...QUIET.touches, touch] } }));
    act(() => vi.advanceTimersByTime(500));
    const moving = draws();
    expect(moving).toBeGreaterThan(n + 2); // a new folder: the layout eases, the ring cross-fades, a bolt flies
    act(() => vi.advanceTimersByTime(8000)); // the bolt, the sphere fade-out and the dot's afterglow (HIT_LINGER_MS) are over
    const settled = draws();
    act(() => vi.advanceTimersByTime(1000));
    expect(draws()).toBe(settled);
  });

  it('draws again on a hover and on a drag while settled, and ring hover and drag still work (FR5.2)', async () => {
    mount(QUIET);
    await settle();
    act(() => vi.advanceTimersByTime(100));
    const canvas = screen.getByTestId('pulse-canvas');
    let n = draws();
    fireEvent.pointerMove(
      canvas,
      pointAt(QUIET, (f) => f.path === 'src/a.js')
    );
    expect(screen.getByTestId('pulse-tooltip').textContent).toContain('src/a.js');
    act(() => vi.advanceTimersByTime(40)); // US-0427 FR3.4: the change wakes the loop, which draws on its next tick
    expect(draws()).toBeGreaterThan(n);
    n = draws();
    const start = pointOnRing();
    fireEvent.pointerDown(canvas, { ...start, pointerId: 3, button: 0 });
    fireEvent.pointerMove(canvas, { ...start, clientX: start.clientX + 40, pointerId: 3 });
    act(() => vi.advanceTimersByTime(40));
    expect(draws()).toBeGreaterThan(n);
    expect(Number(canvas.dataset.yaw)).not.toBe(DEFAULT_TILT.yaw);
  });

  // US-0427 FR3.4: hover, drag, tilt and zoom feed one long-lived loop; they never tear it down or draw out of turn.
  it('keeps the loop running through hover, tilt, pan and zoom, never drawing two frames within 33 ms (US-0427 FR3.4)', async () => {
    mount();
    await settle();
    act(() => vi.advanceTimersByTime(100));
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const canvas = screen.getByTestId('pulse-canvas');
    const at = [];
    let n = draws();
    const step = (fn) => {
      act(fn);
      act(() => vi.advanceTimersByTime(8));
      if (draws() > n) at.push(Date.now());
      n = draws();
    };
    const ring = pointOnRing();
    for (let i = 0; i < 6; i++) {
      step(() => fireEvent.pointerMove(canvas, { clientX: 500 + i, clientY: 300 }));
      step(() => fireEvent.pointerDown(canvas, { ...ring, pointerId: 7, button: 0 }));
      step(() => fireEvent.pointerMove(canvas, { ...ring, clientX: ring.clientX + 20 + i * 5, pointerId: 7 }));
      step(() => fireEvent.pointerUp(canvas, { ...ring, clientX: ring.clientX + 20 + i * 5, pointerId: 7 }));
      step(() => fireEvent.keyDown(canvas, { key: i % 2 ? '-' : '+' }));
      step(() => fireEvent.pointerDown(canvas, { clientX: 20, clientY: 20, pointerId: 8, button: 0 }));
      step(() => fireEvent.pointerMove(canvas, { clientX: 40 + i, clientY: 30, pointerId: 8 }));
      step(() => fireEvent.pointerUp(canvas, { clientX: 40 + i, clientY: 30, pointerId: 8 }));
    }
    expect(cancel).not.toHaveBeenCalled();
    expect(at.length).toBeGreaterThan(5);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(33);
    cancel.mockRestore();
  });

  // US-0428 FR5 (the person, 2026-12-07: yes): with an agent active the picture never settles, so the 30 fps loop ran on
  // while nothing new happened. Now it stops after IDLE_MS without a new snapshot or pointer movement.
  it('stops the loop after IDLE_MS with no new activity even while an agent is active, and picks up on a pointer move (FR5)', async () => {
    mount(); // SNAP: an agent is active
    await settle();
    act(() => vi.advanceTimersByTime(IDLE_MS - 1000));
    let n = draws();
    act(() => vi.advanceTimersByTime(500));
    expect(draws()).toBeGreaterThan(n); // still drawing before the idle time
    act(() => vi.advanceTimersByTime(1500));
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    n = draws();
    act(() => vi.advanceTimersByTime(2000));
    expect(draws()).toBe(n); // stopped
    expect(raf).not.toHaveBeenCalled();
    raf.mockRestore();
    fireEvent.pointerMove(screen.getByTestId('pulse-canvas'), { clientX: 30, clientY: 30 }); // empty space: no hover change
    act(() => vi.advanceTimersByTime(500));
    expect(draws()).toBeGreaterThan(n + 5); // running again
  });

  it('picks up again on a new snapshot after going idle (FR5)', async () => {
    mount();
    await settle();
    act(() => vi.advanceTimersByTime(IDLE_MS + 1000));
    const n = draws();
    await act(async () => changed({ projectId: 'p1', snapshot: { ...SNAP } }));
    act(() => vi.advanceTimersByTime(500));
    expect(draws()).toBeGreaterThan(n + 5);
  });

  it('wakes a settled loop on a pointer change, drawing on its next tick rather than at once (US-0427 FR3.4)', async () => {
    mount(QUIET);
    await settle();
    act(() => vi.advanceTimersByTime(100));
    const canvas = screen.getByTestId('pulse-canvas');
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const n = draws();
    fireEvent.pointerMove(
      canvas,
      pointAt(QUIET, (f) => f.path === 'src/a.js')
    );
    expect(draws()).toBe(n); // not drawn out of turn
    expect(raf).toHaveBeenCalled(); // but woken
    act(() => vi.advanceTimersByTime(40));
    expect(draws()).toBeGreaterThan(n);
    const settled = draws();
    act(() => vi.advanceTimersByTime(1000));
    expect(draws()).toBe(settled); // and settles again
    raf.mockRestore();
  });

  it('under reduced motion draws one still frame for a layout change, with no ease (FR5.1)', async () => {
    document.documentElement.dataset.motion = 'reduced';
    mount(QUIET);
    await settle();
    const frames = () => ctx.calls.filter((c) => c[0] === 'clearRect' && c[1] === 0 && c[2] === 0).length; // one clear per frame
    const n = frames();
    const file = { path: 'docs/b.md', kind: 'write', weight: 1, deleted: false, lastAt: NOW - MIN, agents: ['b1'] };
    await act(async () => changed({ projectId: 'p1', snapshot: { ...QUIET, files: [...QUIET.files, file] } }));
    expect(frames()).toBe(n + 1);
    act(() => vi.advanceTimersByTime(1000));
    expect(frames()).toBe(n + 1);
  });
});
