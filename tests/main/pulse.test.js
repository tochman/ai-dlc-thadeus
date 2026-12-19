// US-0418 FR2, FR7, FR9; US-0420 FR3–FR4: Pulse store with session attribution. US-0100 FR3.5: free-session touches.
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createPulseHub, createPulseStore, FADE_MS, GROUP_LIMIT, HISTORY_MS, pulsePaths, TOUCH_LIMIT, UNATTRIBUTED, wirePulse } from '../../src/main/pulse.js';
import { readJournals } from '../../src/main/freeSessions.js';
import { JOURNAL_DIR } from '../../src/main/journal.js';

const T0 = 1_000_000;
const dev = { id: 's1', label: 'Main', group: 'Main' };

describe('createPulseStore', () => {
  it('keeps a touch and shows its file with full weight, credited to its agent (FR2.1, FR7.1)', () => {
    const store = createPulseStore();
    store.add({ agent: dev, path: 'src/a.js', kind: 'read', at: T0 });
    const snap = store.snapshot(T0);
    expect(snap.files).toEqual([{ path: 'src/a.js', kind: 'read', weight: 1, deleted: false, lastAt: T0, agents: ['s1'] }]);
    expect(snap.agents.map((a) => a.id)).toEqual(['s1', UNATTRIBUTED]);
    expect(snap.touches).toEqual([{ agent: 's1', harness: null, intentId: null, path: 'src/a.js', kind: 'read', at: T0 }]);
  });

  it('credits a touch with no agent to Unattributed, which is always on the ring (FR2.3)', () => {
    const store = createPulseStore();
    expect(store.snapshot(T0).agents).toEqual([
      { id: UNATTRIBUTED, label: null, name: null, group: null, harness: null, intentId: null, active: false, count: 0 }
    ]);
    store.add({ agent: null, path: 'b.md', kind: 'write', at: T0 });
    expect(store.snapshot(T0).agents).toEqual([
      { id: UNATTRIBUTED, label: null, name: null, group: null, harness: null, intentId: null, active: false, count: 1 }
    ]);
  });

  it('fades a file mark over 10 minutes with no action on it (FR7.1)', () => {
    const store = createPulseStore();
    store.add({ agent: dev, path: 'a.js', kind: 'read', at: T0 });
    expect(store.snapshot(T0 + FADE_MS / 2).files[0].weight).toBe(0.5);
    expect(store.snapshot(T0 + FADE_MS).files).toEqual([]);
  });

  it('marks a deleted file, and a later write brings it back (FR8.2)', () => {
    const store = createPulseStore();
    store.add({ agent: null, path: 'a.js', kind: 'delete', at: T0 });
    expect(store.snapshot(T0).files[0].deleted).toBe(true);
    store.add({ agent: null, path: 'a.js', kind: 'write', at: T0 + 1 });
    expect(store.snapshot(T0 + 1).files[0]).toMatchObject({ deleted: false, kind: 'write' });
  });

  it('keeps only 15 minutes of history, pruned on add (FR9.2)', () => {
    const store = createPulseStore();
    store.add({ agent: dev, path: 'a.js', kind: 'read', at: T0 });
    store.add({ agent: dev, path: 'b.js', kind: 'read', at: T0 + HISTORY_MS + 1 });
    expect(store.snapshot(T0 + HISTORY_MS + 1).touches.map((t) => t.path)).toEqual(['b.js']);
  });

  it('keeps at most TOUCH_LIMIT touches, the newest, inside the 15 minutes (US-0427 FR3.7)', () => {
    const store = createPulseStore();
    for (let i = 0; i < TOUCH_LIMIT + 50; i++) store.add({ agent: dev, path: `f${i}.js`, kind: 'read', at: T0 + i });
    const { touches } = store.snapshot(T0 + TOUCH_LIMIT + 50);
    expect(touches).toHaveLength(TOUCH_LIMIT);
    expect(touches[0].path).toBe('f50.js');
    expect(touches.at(-1).path).toBe(`f${TOUCH_LIMIT + 49}.js`);
  });

  it('still drops touches older than 15 minutes when under the count cap (US-0427 FR3.7)', () => {
    const store = createPulseStore();
    store.add({ agent: dev, path: 'old.js', kind: 'read', at: T0 });
    store.add({ agent: dev, path: 'new.js', kind: 'read', at: T0 + 10 });
    expect(store.snapshot(T0 + HISTORY_MS + 5).touches.map((t) => t.path)).toEqual(['new.js']);
  });

  it('counts an agent from the capped touches only (US-0427 FR3.7)', () => {
    const store = createPulseStore();
    store.add({ agent: { id: 'old' }, path: 'a.js', kind: 'read', at: T0 });
    for (let i = 1; i <= TOUCH_LIMIT; i++) store.add({ agent: dev, path: 'b.js', kind: 'read', at: T0 + i });
    const snap = store.snapshot(T0 + TOUCH_LIMIT);
    expect(snap.agents.find((a) => a.id === 's1').count).toBe(TOUCH_LIMIT);
    expect(snap.agents.find((a) => a.id === 'old')).toBeUndefined();
  });

  it('preserves session intent and harness for each touch and each file attribution', () => {
    const store = createPulseStore();
    const claude = { id: 'main:s1', label: 'Main', group: 's1', harness: 'claude', intentId: 'intent-a' };
    const opencode = { id: 'agent:s1:a1', label: 'Explore', group: 's1', harness: 'opencode', intentId: 'intent-a' };
    store.add({ agent: claude, path: 'src/a.js', kind: 'read', at: T0 });
    store.add({ agent: opencode, path: 'src/b.js', kind: 'write', at: T0 + 1 });
    const snapshot = store.snapshot(T0 + 1);
    expect(snapshot.touches).toMatchObject([
      { harness: 'claude', intentId: 'intent-a' },
      { harness: 'opencode', intentId: 'intent-a' }
    ]);
    expect(snapshot.agents.filter((a) => a.id !== UNATTRIBUTED).map((a) => a.harness)).toEqual(['claude', 'opencode']);
  });

  it('exposes harness and intent for working agents before their first file touch', () => {
    const store = createPulseStore();
    store.setAgents([{ id: 'main:s1', label: 'Main', group: 's1', harness: 'opencode', intentId: 'intent-b' }]);
    expect(store.snapshot(T0).agents[0]).toMatchObject({ harness: 'opencode', intentId: 'intent-b', active: true });
  });

  it('keeps missing harness attribution visible as unknown rather than dropping the touch', () => {
    const store = createPulseStore();
    store.add({ agent: { id: 'main:legacy', label: 'Main', group: 'legacy', harness: null, intentId: null }, path: 'old.js', kind: 'read', at: T0 });
    expect(store.snapshot(T0).touches).toMatchObject([{ harness: null, intentId: null, path: 'old.js' }]);
  });

  it('groups files by folder past the limit (FR7.2)', () => {
    const store = createPulseStore();
    for (let i = 0; i <= GROUP_LIMIT; i++) store.add({ agent: null, path: `d${i % 3}/f${i}.js`, kind: 'read', at: T0 });
    const files = store.snapshot(T0).files;
    expect(files.map((f) => f.path).sort()).toEqual(['d0', 'd1', 'd2']);
    expect(files[0]).toMatchObject({ folder: true, weight: 1 });
    expect(files.reduce((n, f) => n + f.count, 0)).toBe(GROUP_LIMIT + 1);
  });

  it('counts a path outside the project as one mark with no path (FR5.2)', () => {
    const store = createPulseStore();
    store.add({ agent: dev, outside: true, kind: 'read', at: T0 });
    store.add({ agent: dev, outside: true, kind: 'read', at: T0 + 1 });
    const snap = store.snapshot(T0 + 1);
    expect(snap.files).toEqual([{ outside: true, kind: 'read', weight: 1, deleted: false, lastAt: T0 + 1, agents: ['s1'] }]);
    expect(JSON.stringify(snap)).not.toContain('path":"/');
  });

  it('shows working agents as active and refuses an unknown action (FR2.2)', () => {
    const store = createPulseStore();
    store.setAgents([dev]);
    expect(store.snapshot(T0).agents[0]).toEqual({ ...dev, name: null, harness: null, intentId: null, active: true, count: 0 });
    store.setAgents([]);
    expect(store.snapshot(T0).agents.map((a) => a.id)).toEqual([UNATTRIBUTED]);
    expect(() => store.add({ agent: dev, path: 'a.js', kind: 'rename', at: T0 })).toThrow(/kind/);
  });
});

// US-0418 FR3, FR4.2: the hook store's touches and activity rows feed the hub (the ipc.js wiring).
function fakeEvents() {
  const fns = { touch: new Set(), activity: new Set() };
  return {
    onTouch: (fn) => (fns.touch.add(fn), () => fns.touch.delete(fn)),
    onActivity: (fn) => (fns.activity.add(fn), () => fns.activity.delete(fn)),
    touch: (t) => fns.touch.forEach((fn) => fn(t)),
    activity: (c) => fns.activity.forEach((fn) => fn(c)),
    count: () => fns.touch.size + fns.activity.size
  };
}
function fakeHub() {
  const calls = [];
  return {
    calls,
    touch: (x) => calls.push(['touch', x]),
    setAgents: (...a) => calls.push(['setAgents', ...a]),
    setActive: (...a) => calls.push(['setActive', ...a])
  };
}
const row = (over) => ({ key: 'main:s1', sessionId: 's1', agentId: null, agentType: null, state: 'working', stale: false, ...over });

describe('wirePulse', () => {
  it('turns a tool start and end into hub touches with the activity row id of their agent (FR3.1)', () => {
    const events = fakeEvents();
    const hub = fakeHub();
    wirePulse({ events, hub, rootOf: () => '/p' });
    const paths = [{ path: 'a.js', kind: 'read' }];
    events.touch({ projectId: 'p1', sessionId: 's1', agentId: 'a7', agentType: 'Explore', name: 'toolStart', tool: 'Read', toolId: 't1', paths, atMs: T0 });
    events.touch({ projectId: 'p1', sessionId: 's1', agentId: null, agentType: null, name: 'toolEnd', tool: 'Read', toolId: 't1', paths: null, atMs: T0 + 5 });
    expect(hub.calls).toEqual([
      [
        'touch',
        {
          projectId: 'p1',
          agent: { id: 'agent:s1:a7', label: 'Explore', name: 'Explore · a7', group: 's1', harness: null, intentId: null },
          tool: 'Read',
          toolId: 't1',
          paths,
          phase: 'start',
          at: T0
        }
      ],
      [
        'touch',
        {
          projectId: 'p1',
          agent: { id: 'main:s1', label: null, name: null, group: 's1', harness: null, intentId: null },
          tool: 'Read',
          toolId: 't1',
          paths: null,
          phase: 'end',
          at: T0 + 5
        }
      ]
    ]);
  });

  it('US-0077 FR1, FR5: sets the working agents and keeps the observer running while the project is open, idle or not', () => {
    const events = fakeEvents();
    const hub = fakeHub();
    wirePulse({ events, hub, rootOf: (id) => (id === 'p1' ? '/p' : null) });
    const agentRow = row({ key: 'agent:s1:a7', agentId: 'a7', agentType: 'Explore', state: 'tool' });
    events.activity({
      projectId: 'p1',
      rows: [row(), agentRow, row({ key: 'main:s2', sessionId: 's2', state: 'idle' }), row({ key: 'main:s3', sessionId: 's3', stale: true })]
    });
    events.activity({ projectId: 'p1', rows: [row({ state: 'idle' })] });
    expect(hub.calls).toEqual([
      [
        'setAgents',
        'p1',
        [
          { id: 'main:s1', label: null, name: null, group: 's1', harness: null, intentId: null },
          { id: 'agent:s1:a7', label: 'Explore', name: 'Explore · a7', group: 's1', harness: null, intentId: null }
        ]
      ],
      ['setActive', 'p1', '/p'],
      ['setAgents', 'p1', []],
      ['setActive', 'p1', '/p']
    ]);
  });

  it('US-0077 FR1: a waiting chat holds its segment and the observer keeps running', () => {
    const events = fakeEvents();
    const hub = fakeHub();
    wirePulse({ events, hub, rootOf: () => '/p' });
    events.activity({ projectId: 'p1', rows: [row({ state: 'waiting' })] });
    expect(hub.calls).toEqual([
      ['setAgents', 'p1', [{ id: 'main:s1', label: null, name: null, group: 's1', harness: null, intentId: null }]],
      ['setActive', 'p1', '/p']
    ]);
  });

  it('US-0426 FR4.2, FR4.3: names a child agent by its type and short id, by its harness with no type, the main chat not at all', () => {
    const events = fakeEvents();
    const hub = fakeHub();
    wirePulse({ events, hub, rootOf: () => '/p' });
    const base = { projectId: 'p1', sessionId: 's1', name: 'toolStart', tool: 'Read', toolId: 't1', paths: null, atMs: T0 };
    events.touch({ ...base, agentId: 'a3f9c2d1', agentType: 'general', harness: 'claude' });
    events.touch({ ...base, agentId: 'ses_x9y8z7w6', agentType: null, harness: 'opencode' });
    events.touch({ ...base, agentId: 'q1', agentType: null, harness: null });
    events.touch({ ...base, agentId: null, agentType: null, harness: 'claude' });
    expect(hub.calls.map(([, x]) => x.agent.name)).toEqual(['general · a3f9', 'opencode · x9y8', 'agent · q1', null]);
  });

  it('US-0426 FR4.2: the working agents carry the same name as their touches', () => {
    const events = fakeEvents();
    const hub = fakeHub();
    wirePulse({ events, hub, rootOf: () => '/p' });
    events.activity({ projectId: 'p1', rows: [row({ key: 'agent:s1:a7b6', agentId: 'a7b6c5', agentType: 'Explore', harness: 'claude' })] });
    expect(hub.calls[0][2][0]).toMatchObject({ id: 'agent:s1:a7b6c5', name: 'Explore · a7b6', harness: 'claude' });
  });

  it('US-0426 FR4.2: the store keeps an agent’s name in its snapshot', () => {
    const store = createPulseStore();
    store.setAgents([{ id: 'agent:s1:a7', name: 'Explore · a7', harness: 'claude' }]);
    store.add({ agent: { id: 'agent:s1:b8', name: 'general · b8', harness: 'opencode' }, path: 'a.js', kind: 'read', at: T0 });
    expect(store.snapshot(T0).agents.map((a) => a.name)).toEqual(['Explore · a7', 'general · b8', null]);
  });

  it('ignores a project that is no longer open and unsubscribes on stop', () => {
    const events = fakeEvents();
    const hub = fakeHub();
    const stop = wirePulse({ events, hub, rootOf: () => null });
    events.touch({ projectId: 'gone', sessionId: 's1', name: 'toolStart', tool: 'Read', toolId: 't1', paths: null, atMs: T0 });
    events.activity({ projectId: 'gone', rows: [row()] });
    expect(hub.calls).toEqual([]);
    stop();
    expect(events.count()).toBe(0);
  });

  it('drives a real hub end to end: a hooked read reaches the batched push (FR3.1, FR9)', async () => {
    const events = fakeEvents();
    const pushed = [];
    const hub = createPulseHub({ watch: () => ({ close() {} }), push: (id, snap) => pushed.push([id, snap]), intervalMs: 1, now: () => T0 });
    wirePulse({ events, hub, rootOf: () => '/p' });
    events.touch({ projectId: 'p1', sessionId: 's1', name: 'toolStart', tool: 'Read', toolId: 't1', paths: [{ path: 'a.js', kind: 'read' }], atMs: T0 });
    await new Promise((r) => setTimeout(r, 10));
    expect(pushed).toHaveLength(1);
    expect(pushed[0][1].files.map((f) => f.path)).toEqual(['a.js']);
    hub.close();
  });
});

// US-0100 FR3.5, ADR-005: under "All project activity" the ring also gets the files free sessions changed, from the
// free-session index (U1, v4), rebuilt sessions included, next to the live hook touches.
describe('free-session touches (US-0100 FR3.5)', () => {
  const journal = async (root, key, lines) => {
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    await fs.writeFile(path.join(root, JOURNAL_DIR, `${key}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  };
  const turn = (n, at, paths, extra = {}) => [
    { turn: n, atMs: at - 30_000, name: 'prompt', ...extra },
    { turn: n, atMs: at, name: 'stop', paths, ...extra }
  ];
  async function fixture() {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pulse-free-'));
    await journal(root, 'claude-s1', turn(1, T0 - 60_000, ['src/a.js'])); // a hook-recorded free session
    await journal(root, 'claude-r2', turn(1, T0 - 90_000, ['docs/b.md'], { rebuilt: true })); // rebuilt from a transcript
    await journal(root, 'claude-f3', turn(1, T0 - 10_000, ['aidlc/x.md'], { command: '/aidlc' })); // a framework turn
    await journal(root, 'claude-old', turn(1, T0 - HISTORY_MS - 1, ['old.js'])); // outside the 15 minutes
    return root;
  }
  const watch = () => ({ close() {} });

  it('lists the files free turns changed, rebuilt ones included, beside the live touches; the index read is cached', async () => {
    const root = await fixture();
    let reads = 0;
    const freeOf = async () => (reads++, { entries: await readJournals(root, { indexDir: path.join(root, 'index') }), context: {} });
    const hub = createPulseHub({ watch, push: () => {}, now: () => T0, freeOf });
    hub.touch({ projectId: 'p1', agent: { id: 'main:live', group: 'live' }, tool: 'Read', toolId: 't1', paths: [{ path: 'README.md', kind: 'read' }], at: T0 });
    const snap = await hub.listAll('p1');
    expect(snap.files.map((f) => f.path).sort()).toEqual(['README.md', 'docs/b.md', 'src/a.js']);
    expect(snap.touches.find((t) => t.path === 'docs/b.md')).toMatchObject({
      agent: 'main:r2',
      harness: 'claude',
      intentId: null,
      kind: 'write',
      at: T0 - 90_000
    });
    expect(snap.agents.find((a) => a.id === 'main:s1')).toMatchObject({ group: 's1', intentId: null, count: 1 });
    await hub.listAll('p1');
    const again = await hub.listAll('p1');
    expect(reads).toBe(1);
    expect(again.touches.filter((t) => t.path === 'src/a.js')).toHaveLength(1); // each turn is added once
    hub.close();
    await fs.rm(root, { recursive: true, force: true });
  });

  it('does not add again a file the live agent of the same session already touched', async () => {
    const root = await fixture();
    const freeOf = async () => ({ entries: await readJournals(root), context: {} });
    const hub = createPulseHub({ watch, push: () => {}, now: () => T0, freeOf });
    hub.touch({
      projectId: 'p1',
      agent: { id: 'main:s1', group: 's1' },
      tool: 'Edit',
      toolId: 't1',
      paths: [{ path: 'src/a.js', kind: 'write' }],
      at: T0 - 70_000
    });
    const snap = await hub.listAll('p1');
    expect(snap.touches.filter((t) => t.path === 'src/a.js')).toHaveLength(1);
    expect(snap.files.find((f) => f.path === 'src/a.js').lastAt).toBe(T0 - 70_000);
    hub.close();
    await fs.rm(root, { recursive: true, force: true });
  });

  it('keeps the live list when the index cannot be read', async () => {
    const hub = createPulseHub({ watch, push: () => {}, now: () => T0, freeOf: async () => Promise.reject(new Error('gone')) });
    hub.touch({ projectId: 'p1', agent: null, tool: 'Read', toolId: 't1', paths: [{ path: 'a.js', kind: 'read' }], at: T0 });
    expect((await hub.listAll('p1')).files.map((f) => f.path)).toEqual(['a.js']);
    hub.close();
  });
});

describe('pulsePaths for opencode patch (US-0061)', () => {
  it('reads added, updated and deleted files out of patchText as writes', () => {
    const patchText = [
      '*** Begin Patch',
      '*** Add File: src/new.js',
      '+x',
      '*** Update File: /project/src/old.js',
      '@@',
      '*** Delete File: src/gone.js',
      '*** End Patch'
    ].join('\n');
    expect(pulsePaths('patch', { patchText }, '/project', '/project')).toEqual([
      { path: 'src/new.js', kind: 'write' },
      { path: 'src/old.js', kind: 'write' },
      { path: 'src/gone.js', kind: 'write' }
    ]);
  });
});

describe('pulsePaths for shell commands (US-0091)', () => {
  it('AC1: code fragments in a command give no file marks', () => {
    const command = 'node -e "m.sphereLabel; g.map(x=>x.ch+\':\'); n.edges.length; d${i; `f${i}.js`"';
    expect(pulsePaths('Bash', { command }, '/project', '/project')).toBeNull();
  });

  it('AC2: real paths in a command still give marks', () => {
    const command = 'cat src/main/pulse.js; ls src/main && node scripts/perf.mjs | vim README.md';
    expect(pulsePaths('Bash', { command }, '/project', '/project')).toEqual([
      { path: 'src/main/pulse.js', kind: 'read' },
      { path: 'src/main', kind: 'read' },
      { path: 'scripts/perf.mjs', kind: 'read' },
      { path: 'README.md', kind: 'read' }
    ]);
  });

  it('AC2: Read, Edit and Write keep their file marks', () => {
    expect(pulsePaths('Read', { file_path: '/project/g.map' }, '/project', '/project')).toEqual([{ path: 'g.map', kind: 'read' }]);
    expect(pulsePaths('Edit', { file_path: 'src/main/pulse.js' }, '/project', '/project')).toEqual([{ path: 'src/main/pulse.js', kind: 'write' }]);
    expect(pulsePaths('Write', { file_path: 'docs/a.md' }, '/project', '/project')).toEqual([{ path: 'docs/a.md', kind: 'write' }]);
  });
});
