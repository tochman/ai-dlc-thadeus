// US-0511 FR2–FR6: Go back here on a stage, its dialog, the typed line and the notice after AI-DLC's jump.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HARNESSES } from '../../src/shared/harnesses.js';

const CLAUDE = HARNESSES.find((h) => h.id === 'claude');
const terminal = { state: vi.fn(() => 'idle'), type: vi.fn(), sequence: vi.fn(), harness: CLAUDE };
vi.mock('../../src/renderer/TerminalContext.jsx', () => ({ agentTab: (harness) => `agent:${harness.id}`, useTerminal: () => terminal }));
const { default: GoBackDialog, goBackLine, jumpNotice, laterFiles, unitsOf } = await import('../../src/renderer/GoBackDialog.jsx');
const { default: Pipeline } = await import('../../src/renderer/Pipeline.jsx');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  terminal.type.mockClear();
  delete terminal.anyBusy;
});

const stageOf = (slug, status, extra = {}) => ({ slug, status, mode: 'EXECUTE', units: null, current: false, ...extra });
const pipeline = {
  phases: [
    { name: 'inception', stages: [stageOf('requirements-analysis', 'done'), stageOf('reverse-engineering', 'not-started', { mode: 'SKIP' })] },
    { name: 'construction', stages: [stageOf('nfr-design', 'done'), stageOf('code-generation', 'awaiting-approval'), stageOf('build-and-test', 'not-started')] }
  ]
};
const group = (dir, ...names) => ({ dir, files: names.map((name) => ({ name, rel: `${dir}/${name}` })) });
const files = [
  group('inception/requirements-analysis', 'requirements.md'),
  group('construction/alpha/nfr-design', 'nfr-design.md'),
  group('construction/beta/nfr-design', 'nfr-design.md'),
  group('construction/alpha/code-generation', 'code-summary.md'),
  group('construction/beta/code-generation', 'code-summary.md'),
  group('construction/build-and-test', 'test-results.md')
];
const intent = { dirName: '261130-go-back-fix-this', slug: 'go-back-fix-this', status: 'in-flight', active: true };

describe('goBackLine (FR3, FR3.1, FR5, NFR3)', () => {
  it('names the stage and quotes the instruction', () => {
    expect(goBackLine('/aidlc', 'requirements-analysis', '', 'add the error case')).toBe('/aidlc --stage requirements-analysis "add the error case"');
  });

  it('names one chosen unit, and keeps quotes and line breaks safe', () => {
    const line = goBackLine('/aidlc', 'nfr-design', 'beta', 'say "hi"\nand go');
    expect(line).toBe('/aidlc --stage nfr-design --unit beta "say \\"hi\\" and go"');
    expect(line).not.toMatch(/\n/);
  });
});

describe('unitsOf and laterFiles (FR3, FR3.1)', () => {
  it('reads the units from the stage folders under construction', () => {
    expect(unitsOf(files, 'nfr-design')).toEqual(['alpha', 'beta']);
    expect(unitsOf(files, 'requirements-analysis')).toEqual([]);
  });

  it('lists the files of the later stages that run, skipping the stage itself and stages not included', () => {
    expect(laterFiles(pipeline, files, 'requirements-analysis', '')).toEqual([
      'construction/alpha/nfr-design/nfr-design.md',
      'construction/beta/nfr-design/nfr-design.md',
      'construction/alpha/code-generation/code-summary.md',
      'construction/beta/code-generation/code-summary.md',
      'construction/build-and-test/test-results.md'
    ]);
  });

  it("narrows the list to the chosen unit's later files", () => {
    expect(laterFiles(pipeline, files, 'nfr-design', 'beta')).toEqual(['construction/beta/code-generation/code-summary.md']);
  });
});

describe('jumpNotice (FR6)', () => {
  const at = Date.UTC(2026, 10, 30, 10, 0);
  const jump = (target, minutes, list) => ({
    event: 'STAGE_JUMPED',
    timeMs: at + minutes * 60_000,
    fields: { Target: target, 'Invalidated Downstream Artifacts': JSON.stringify(list) }
  });

  it('gives the invalidated artifacts of a jump to that stage within 10 minutes', () => {
    expect(jumpNotice([jump('nfr-design', 3, ['a.md', 'b.md'])], 'nfr-design', at)).toEqual(['a.md', 'b.md']);
  });

  it('gives nothing for a jump after 10 minutes, before the confirm, or to another stage', () => {
    expect(jumpNotice([jump('nfr-design', 11, ['a.md'])], 'nfr-design', at)).toBeNull();
    expect(jumpNotice([jump('nfr-design', -1, ['a.md'])], 'nfr-design', at)).toBeNull();
    expect(jumpNotice([jump('code-generation', 1, ['a.md'])], 'nfr-design', at)).toBeNull();
  });

  it('gives nothing when the event names no artifacts, or its list cannot be read', () => {
    expect(jumpNotice([jump('nfr-design', 1, [])], 'nfr-design', at)).toBeNull();
    const broken = { event: 'STAGE_JUMPED', timeMs: at + 1000, fields: { Target: 'nfr-design', 'Invalidated Downstream Artifacts': '[oops' } };
    expect(jumpNotice([broken], 'nfr-design', at)).toBeNull();
  });
});

describe('GoBackDialog (FR3, FR3.1, FR3.2)', () => {
  const show = (props = {}) =>
    render(<GoBackDialog open stage={pipeline.phases[1].stages[0]} pipeline={pipeline} files={files} command="/aidlc" onClose={() => {}} {...props} />);

  it("labels the preview as the app's expectation and lists the later files", () => {
    show();
    expect(screen.getByTestId('go-back-expectation')).toBeTruthy();
    expect(screen.getAllByTestId('go-back-preview-file').map((li) => li.textContent)).toHaveLength(3);
  });

  it('narrows the preview and the line to the chosen unit', () => {
    show();
    fireEvent.change(screen.getByTestId('go-back-unit'), { target: { value: 'alpha' } });
    fireEvent.change(screen.getByTestId('go-back-instruction'), { target: { value: 'tighten it' } });
    expect(screen.getAllByTestId('go-back-preview-file').map((li) => li.textContent)).toEqual(['construction/alpha/code-generation/code-summary.md']);
    expect(screen.getByTestId('go-back-line').textContent).toBe('/aidlc --stage nfr-design --unit alpha "tighten it"');
  });

  it('confirms with the line, and only once there is an instruction', () => {
    const onConfirm = vi.fn();
    show({ onConfirm });
    fireEvent.click(screen.getByTestId('go-back-confirm'));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.change(screen.getByTestId('go-back-instruction'), { target: { value: 'redo' } });
    fireEvent.click(screen.getByTestId('go-back-confirm'));
    expect(onConfirm).toHaveBeenCalledWith('/aidlc --stage nfr-design "redo"');
  });
});

describe('Pipeline: Go back here (FR2, FR3, FR4, FR6)', () => {
  const open = (slug) => fireEvent.click(screen.getAllByTestId('pipeline-stage').find((b) => b.textContent.includes(slug)));
  const show = (props = {}) =>
    render(<Pipeline pipeline={pipeline} files={files} hasGraph onOpenFile={() => {}} goBackIntent={intent} events={[]} {...props} />);

  it('offers it on a done or waiting stage, not on one not started', () => {
    show();
    open('requirements-analysis');
    expect(screen.getByTestId('pipeline-go-back')).toBeTruthy();
    open('code-generation');
    expect(screen.getByTestId('pipeline-go-back')).toBeTruthy();
    open('build-and-test');
    expect(screen.queryByTestId('pipeline-go-back')).toBeNull();
  });

  it('is not offered on a skipped stage, nor for an intent that is not the active one in flight', () => {
    show();
    fireEvent.click(screen.getByRole('button', { expanded: false, name: /Visa/ }));
    open('reverse-engineering');
    expect(screen.queryByTestId('pipeline-go-back')).toBeNull();
    cleanup();
    show({ goBackIntent: null });
    open('requirements-analysis');
    expect(screen.queryByTestId('pipeline-go-back')).toBeNull();
  });

  it('cannot be used while the agent works, and gives the reason', () => {
    terminal.anyBusy = () => true;
    show();
    open('requirements-analysis');
    const button = screen.getByTestId('pipeline-go-back');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(screen.queryByTestId('go-back-dialog-confirm')).toBeNull();
    fireEvent.focus(button);
    expect(screen.getByRole('tooltip').textContent).toBe('Claude arbetar — vänta eller avbryt först');
  });

  it('types the line without Enter, then shows the invalidated artifacts of the jump that follows', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.UTC(2026, 10, 30, 10, 0));
    const view = show();
    open('nfr-design');
    fireEvent.click(screen.getByTestId('pipeline-go-back'));
    fireEvent.change(screen.getByTestId('go-back-instruction'), { target: { value: 'redo' } });
    fireEvent.click(screen.getByTestId('go-back-confirm'));
    expect(terminal.type).toHaveBeenCalledWith('agent', '/aidlc --stage nfr-design "redo"', { submit: false });
    expect(screen.queryByTestId('pipeline-jump-notice')).toBeNull();
    const event = {
      event: 'STAGE_JUMPED',
      timeMs: Date.now() + 60_000,
      fields: { Target: 'nfr-design', 'Invalidated Downstream Artifacts': '["construction/build-and-test/test-results.md"]' }
    };
    view.rerender(<Pipeline pipeline={pipeline} files={files} hasGraph onOpenFile={() => {}} goBackIntent={intent} events={[event]} />);
    expect(screen.getByTestId('pipeline-jump-notice').textContent).toContain('construction/build-and-test/test-results.md');
  });
});
