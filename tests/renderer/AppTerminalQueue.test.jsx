// US-0085 FR2.4: terminal commands sent before the first has run all reach the project view, none is lost.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { viewFields } from '../../src/shared/frameworkViews.js';

const seen = {}; // projectId -> the last terminalCommands prop
vi.mock('../../src/renderer/ProjectView.jsx', () => ({
  default: function ProjectViewStub({ project, terminalCommands }) {
    seen[project.projectId] = terminalCommands;
    return <div data-testid={`project-view-${project.projectId}`} />;
  }
}));

window.bridge = {};
const { default: App } = await import('../../src/renderer/App.jsx');

let menu;
async function renderApp() {
  Object.assign(window.bridge, {
    isFullscreen: vi.fn(async () => false),
    onFullscreen: vi.fn(() => () => {}),
    onMenuCommand: vi.fn((cb) => ((menu = cb), () => {})),
    sendMenuState: vi.fn(async () => {}),
    getSettings: vi.fn(async () => ({ openProjects: ['/p/proj-a'], recentProjects: [], activeProject: '/p/proj-a', projectSettings: {} })),
    setSettings: vi.fn(async () => {}),
    openProject: vi.fn(async (dir) => ({
      projectId: 'p1',
      root: dir,
      name: 'proj-a',
      detection: { framework: 'aidlc', ...viewFields('aidlc'), activeSpace: 'default', spaces: ['default'] }
    })),
    onProjectDetected: vi.fn(() => () => {}),
    agentEvents: {
      list: vi.fn(async () => []),
      onChanged: vi.fn(() => () => {}),
      onFocus: vi.fn(() => () => {}),
      latest: vi.fn(async () => null)
    }
  });
  render(<App />);
  await waitFor(() => expect(seen.p1).toBeDefined());
}

afterEach(() => {
  cleanup();
  for (const k of Object.keys(window.bridge)) delete window.bridge[k];
});

describe('App terminal command queue (US-0085 FR2.4)', () => {
  it('two commands in one batch both reach the project view, in order, each with its own seq', async () => {
    await renderApp();
    act(() => {
      menu({ command: 'terminal', action: 'agent' });
      menu({ command: 'terminal', action: 'shell' });
    });
    const list = seen.p1;
    expect(list.map((c) => c.action)).toEqual(['agent', 'shell']);
    expect(list[1].seq).toBeGreaterThan(list[0].seq);
    expect(list.every((c) => c.projectId === 'p1')).toBe(true);
  });

  it('keeps only the most recent commands, so the list does not grow without end', async () => {
    await renderApp();
    act(() => {
      for (let i = 0; i < 50; i++) menu({ command: 'terminal', action: 'agent' });
    });
    expect(seen.p1.length).toBeLessThanOrEqual(20);
    expect(seen.p1.at(-1).seq - seen.p1[0].seq).toBe(seen.p1.length - 1);
  });
});
