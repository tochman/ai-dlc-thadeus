import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PlanDesigner from '../../src/renderer/PlanDesigner.jsx';
import { HARNESSES } from '../../src/shared/harnesses.js';

const CLAUDE = HARNESSES.find((h) => h.id === 'claude');
const terminal = { type: vi.fn(), harness: CLAUDE };
vi.mock('../../src/renderer/TerminalContext.jsx', () => ({ useTerminal: () => terminal }));

const graph = [
  { slug: 'workspace-scaffold', phase: 'initialization' },
  { slug: 'scope-definition', phase: 'ideation' },
  { slug: 'code-generation', phase: 'construction' }
];

beforeEach(() => {
  window.bridge = {
    previewPlanEdit: vi.fn(async () => ({ file: 'aidlc/scopes/demo.md', diff: 'stage diff' })),
    applyPlanEdit: vi.fn(async () => ({ ok: true })),
    onConfigChanged: vi.fn(() => () => {}),
    previewSpeckitHookEdit: vi.fn(async () => ({ file: '.specify/extensions.yml', diff: 'hook diff' })),
    applySpeckitHookEdit: vi.fn(async () => ({ ok: true }))
  };
  terminal.type.mockClear();
});
afterEach(cleanup);

describe('PlanDesigner command bar (US-0907)', () => {
  const listen = () => {
    const on = {};
    window.bridge.onPlanComposed = vi.fn((listener) => ((on.composed = listener), () => {}));
    window.bridge.onRecomposed = vi.fn((listener) => ((on.recomposed = listener), () => {}));
    return on;
  };
  const designer = (props = {}) => (
    <PlanDesigner
      projectId="p"
      planName="demo"
      framework="aidlc"
      graph={graph}
      stages={{ 'workspace-scaffold': 'EXECUTE', 'code-generation': 'EXECUTE' }}
      {...props}
    />
  );

  it('shows the command bar in the side panel above the defaults, and Compose waits for a request (FR1, FR1.1)', () => {
    render(designer());
    const aside = screen.getByTestId('plan-designer-defaults');
    const input = screen.getByTestId('plan-designer-command-input');
    expect(aside.contains(input)).toBe(true);
    expect(screen.getByLabelText(/plan/i)).toBe(input);
    expect(screen.getByTestId('plan-designer-compose').disabled).toBe(true);
  });

  it('types the quoted compose command in the agent tab without submitting it, and writes no plan (FR2, FR5)', () => {
    render(designer());
    fireEvent.change(screen.getByTestId('plan-designer-command-input'), { target: { value: 'add "security" review' } });
    fireEvent.click(screen.getByTestId('plan-designer-compose'));
    expect(terminal.type).toHaveBeenCalledWith('agent', `${CLAUDE.commands.aidlc} compose "add \\"security\\" review"`, { submit: false });
    expect(window.bridge.previewPlanEdit).not.toHaveBeenCalled();
    expect(window.bridge.applyPlanEdit).not.toHaveBeenCalled();
  });

  it('focuses the command bar with Cmd+K and Ctrl+K (FR1.1, NFR2)', () => {
    render(designer());
    const input = screen.getByTestId('plan-designer-command-input');
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(document.activeElement).toBe(input);
    input.blur();
    fireEvent.keyDown(window, { key: 'K', ctrlKey: true });
    expect(document.activeElement).toBe(input);
  });

  it('marks added, removed and changed stages after a composed plan arrives, with a Before/After toggle (FR3, FR3.1)', () => {
    const on = listen();
    const { rerender } = render(designer());
    expect(screen.queryByTestId('plan-designer-before-after')).toBeNull();
    fireEvent.change(screen.getByTestId('plan-designer-command-input'), { target: { value: 'lighter plan' } });
    fireEvent.click(screen.getByTestId('plan-designer-compose'));
    rerender(designer({ stages: { 'workspace-scaffold': 'EXECUTE', 'scope-definition': 'EXECUTE', 'code-generation': 'SKIP' } }));
    act(() => on.composed({ projectId: 'other' }));
    expect(screen.queryByTestId('plan-designer-before-after')).toBeNull();
    act(() => on.composed({ projectId: 'p' }));
    const toggle = screen.getByTestId('plan-designer-before-after');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByTestId('plan-designer-stage-scope-definition').className).toContain('mark-added');
    expect(screen.getByTestId('plan-designer-stage-code-generation').className).toContain('mark-removed');
    expect(screen.getByTestId('plan-designer-stage-workspace-scaffold').className).not.toMatch(/mark-/);
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('plan-designer-stage-scope-definition').textContent).toContain('Av');
    expect(screen.getByTestId('plan-designer-stage-code-generation').textContent).toContain('På');
  });

  it('marks a stage whose setting changed without turning on or off as changed (FR3.1)', () => {
    const on = listen();
    const { rerender } = render(designer({ stages: { 'workspace-scaffold': 'EXECUTE', 'code-generation': 'EXECUTE' } }));
    fireEvent.change(screen.getByTestId('plan-designer-command-input'), { target: { value: 'x' } });
    fireEvent.click(screen.getByTestId('plan-designer-compose'));
    rerender(designer({ stages: { 'workspace-scaffold': 'EXECUTE', 'scope-definition': 'SKIP', 'code-generation': 'EXECUTE' } }));
    act(() => on.composed({ projectId: 'p' }));
    expect(screen.getByTestId('plan-designer-stage-scope-definition').className).toContain('mark-changed');
  });

  it('in flight, turning a stage off types --skip, shows it dashed until RECOMPOSED, and opens no preview (FR4, FR4.1, FR5)', () => {
    const on = listen();
    render(designer({ inFlight: true }));
    fireEvent.click(screen.getByTestId('plan-designer-toggle-code-generation'));
    expect(terminal.type).toHaveBeenCalledWith('agent', `${CLAUDE.commands.aidlc} --skip code-generation`, { submit: false });
    expect(window.bridge.previewPlanEdit).not.toHaveBeenCalled();
    expect(screen.getByTestId('plan-designer-stage-code-generation').className).toContain('is-skipped');
    act(() => on.recomposed({ projectId: 'p' }));
    expect(screen.getByTestId('plan-designer-stage-code-generation').className).not.toContain('is-skipped');
  });

  // US-0066 (US-0907 criterion 3): every stage turned off goes into one --skip line.
  const all = { 'workspace-scaffold': 'EXECUTE', 'scope-definition': 'EXECUTE', 'code-generation': 'EXECUTE' };

  it('in flight, turning two stages off types one --skip a,b line in place of the first, without Enter (US-0066)', () => {
    listen();
    render(designer({ inFlight: true, stages: all }));
    fireEvent.click(screen.getByTestId('plan-designer-toggle-scope-definition'));
    fireEvent.click(screen.getByTestId('plan-designer-toggle-code-generation'));
    expect(terminal.type).toHaveBeenCalledTimes(2);
    expect(terminal.type).toHaveBeenLastCalledWith('agent', `\x15${CLAUDE.commands.aidlc} --skip scope-definition,code-generation`, { submit: false });
  });

  it('clears a dashed stage once the stage map records it as SKIP (US-0066)', () => {
    listen();
    const { rerender } = render(designer({ inFlight: true, stages: all }));
    fireEvent.click(screen.getByTestId('plan-designer-toggle-scope-definition'));
    fireEvent.click(screen.getByTestId('plan-designer-toggle-code-generation'));
    rerender(designer({ inFlight: true, stages: { ...all, 'scope-definition': 'SKIP' } }));
    expect(screen.getByTestId('plan-designer-stage-scope-definition').className).not.toContain('is-skipped');
    expect(screen.getByTestId('plan-designer-stage-code-generation').className).toContain('is-skipped');
  });

  it('shows the marking instantly under reduced motion (NFR1)', () => {
    const orig = window.matchMedia;
    window.matchMedia = (q) => ({ matches: q.includes('reduce') });
    render(designer());
    expect(screen.getByTestId('plan-designer-root').className).toContain('is-instant');
    cleanup();
    window.matchMedia = () => ({ matches: false });
    render(designer());
    expect(screen.getByTestId('plan-designer-root').className).toContain('is-animated');
    window.matchMedia = orig;
  });
});

describe('PlanDesigner (US-0906)', () => {
  it('shows ordered framework stages, marks skipped stages off, and keeps defaults in a side panel', () => {
    render(
      <PlanDesigner
        projectId="p"
        planName="demo"
        framework="aidlc"
        graph={graph}
        stages={{ 'workspace-scaffold': 'EXECUTE', 'code-generation': 'EXECUTE' }}
        defaults={{ plan_approval: 'on' }}
      />
    );
    const nodes = screen.getAllByTestId(/plan-designer-stage-/);
    expect(nodes.map((node) => node.dataset.stage)).toEqual(['workspace-scaffold', 'scope-definition', 'code-generation']);
    expect(screen.getByTestId('plan-designer-stage-scope-definition').textContent).toContain('Av');
    expect(screen.getByTestId('plan-designer-defaults').textContent).toContain('on');
  });

  it('previews a keyboard toggle and does not apply until Apply is selected', async () => {
    render(
      <PlanDesigner
        projectId="p"
        planName="demo"
        framework="aidlc"
        graph={graph}
        stages={{ 'workspace-scaffold': 'EXECUTE', 'scope-definition': 'EXECUTE' }}
        defaults={{}}
      />
    );
    fireEvent.click(screen.getByTestId('plan-designer-toggle-scope-definition'));
    await waitFor(() => expect(window.bridge.previewPlanEdit).toHaveBeenCalled());
    expect(window.bridge.applyPlanEdit).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByTestId('plan-designer-apply'));
    expect(window.bridge.applyPlanEdit).toHaveBeenCalledWith('p');
  });

  it('routes stage additions and removals through preview without writing early', async () => {
    render(
      <PlanDesigner
        projectId="p"
        planName="demo"
        framework="aidlc"
        graph={graph}
        stages={{ 'workspace-scaffold': 'EXECUTE', 'code-generation': 'EXECUTE' }}
        defaults={{}}
      />
    );
    fireEvent.change(screen.getByTestId('plan-designer-add-select'), { target: { value: 'scope-definition' } });
    fireEvent.click(screen.getByTestId('plan-designer-add-stage'));
    await waitFor(() =>
      expect(window.bridge.previewPlanEdit).toHaveBeenCalledWith('p', 'demo', {
        stages: { 'workspace-scaffold': 'EXECUTE', 'code-generation': 'EXECUTE', 'scope-definition': 'EXECUTE' }
      })
    );
    expect(window.bridge.applyPlanEdit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('plan-designer-cancel'));

    fireEvent.click(screen.getByTestId('plan-designer-remove-code-generation'));
    await waitFor(() => expect(window.bridge.previewPlanEdit).toHaveBeenLastCalledWith('p', 'demo', { stages: { 'workspace-scaffold': 'EXECUTE' } }));
    expect(window.bridge.applyPlanEdit).not.toHaveBeenCalled();
  });

  it('toggles a focused stage with Space and explains that arrow moves cannot change pipeline order', async () => {
    render(
      <PlanDesigner
        projectId="p"
        planName="demo"
        framework="aidlc"
        graph={graph}
        stages={{ 'workspace-scaffold': 'EXECUTE', 'scope-definition': 'EXECUTE' }}
        defaults={{}}
      />
    );
    const stage = screen.getByTestId('plan-designer-stage-scope-definition');
    stage.focus();
    fireEvent.keyDown(stage, { key: ' ', code: 'Space' });
    await waitFor(() => expect(window.bridge.previewPlanEdit).toHaveBeenCalled());
    fireEvent.click(screen.getByTestId('plan-designer-cancel'));
    fireEvent.keyDown(stage, { key: 'ArrowUp' });
    expect((await screen.findByTestId('plan-designer-problem')).textContent).toContain('ordning');
  });

  it('shows the Spec Kit spine locked and sends hook edits through preview before Apply', async () => {
    render(
      <PlanDesigner
        projectId="p"
        planName="speckit"
        framework="speckit"
        graph={[]}
        stages={{}}
        defaults={{}}
        extensions={[{ id: 'git', commands: ['git.push'] }]}
      />
    );
    expect(screen.getByTestId('plan-designer-speckit-spine').textContent).toContain('implement');
    fireEvent.click(screen.getByTestId('plan-designer-hook-add'));
    await waitFor(() => expect(window.bridge.previewSpeckitHookEdit).toHaveBeenCalled());
    expect(window.bridge.applySpeckitHookEdit).not.toHaveBeenCalled();
  });

  it('settles when the Spec Kit designer uses its default empty graph', () => {
    render(<PlanDesigner projectId="p" planName="speckit" framework="speckit" />);

    expect(screen.getByTestId('plan-designer-speckit-spine').textContent).toContain('implement');
  });

  it('shows existing Spec Kit hooks and previews their removal', async () => {
    const onReload = vi.fn();
    render(
      <PlanDesigner
        projectId="p"
        planName="speckit"
        framework="speckit"
        graph={[]}
        stages={{}}
        defaults={{}}
        extensions={[{ id: 'git', commands: ['git.push'], hooks: [{ when: 'after', target: 'tasks', command: 'git.push', mode: 'optional' }] }]}
        onReload={onReload}
      />
    );
    expect(screen.getByTestId('plan-designer-speckit-hooks').textContent).toContain('git.push');
    fireEvent.click(screen.getByTestId('plan-designer-hook-remove-git-git-push'));
    await waitFor(() =>
      expect(window.bridge.previewSpeckitHookEdit).toHaveBeenCalledWith('p', expect.objectContaining({ action: 'remove', target: 'tasks', when: 'after' }))
    );
    expect(window.bridge.applySpeckitHookEdit).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByTestId('plan-designer-apply'));
    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
  });

  it('reloads the selected AI-DLC plan after a matching configuration change', async () => {
    let changed;
    window.bridge.onConfigChanged.mockImplementation((listener) => {
      changed = listener;
      return () => {};
    });
    window.bridge.getPlanStages = vi.fn(async () => ({
      ordered: ['workspace-scaffold', 'code-generation'],
      execute: ['workspace-scaffold', 'code-generation']
    }));
    const onReload = vi.fn();
    render(
      <PlanDesigner
        projectId="p"
        planName="demo"
        framework="aidlc"
        harness="claude"
        graph={graph}
        stages={{ 'workspace-scaffold': 'EXECUTE', 'scope-definition': 'EXECUTE' }}
        defaults={{}}
        onReload={onReload}
      />
    );

    changed({ projectId: 'other' });
    expect(window.bridge.getPlanStages).not.toHaveBeenCalled();
    changed({ projectId: 'p' });

    await waitFor(() => expect(window.bridge.getPlanStages).toHaveBeenCalledWith('p', 'claude', 'demo'));
    await waitFor(() => expect(screen.getByTestId('plan-designer-toggle-scope-definition').getAttribute('aria-pressed')).toBe('false'));
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
