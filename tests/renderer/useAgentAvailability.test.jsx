// US-0511 FR0, FR4: whether the agent tab can take a typed line, and the same reason Resume gives when it cannot.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { HARNESSES, selectableHarness } from '../../src/shared/harnesses.js';

const CLAUDE = HARNESSES.find((h) => h.id === 'claude');
const terminal = { state: vi.fn(() => 'idle'), type: vi.fn(), sequence: vi.fn(), harness: CLAUDE };
vi.mock('../../src/renderer/TerminalContext.jsx', () => ({ agentTab: (harness) => `agent:${harness.id}`, useTerminal: () => terminal }));
const { useAgentAvailability } = await import('../../src/renderer/useAgentAvailability.js');
const { default: ResumeButton } = await import('../../src/renderer/ResumeButton.jsx');

const intent = { dirName: '261130-go-back-fix-this', slug: 'go-back-fix-this', status: 'in-flight', active: true };
const availability = (options) => renderHook(() => useAgentAvailability(intent, options)).result.current;

afterEach(() => {
  cleanup();
  terminal.harness = CLAUDE;
  delete terminal.anyBusy;
  delete terminal.asking;
  delete terminal.running;
});

describe('useAgentAvailability', () => {
  it('is free when the agent tab is idle and has the AI-DLC command', () => {
    const a = availability();
    expect(a.reason).toBeNull();
    expect(a.command).toBe('/aidlc');
  });

  it('gives the busy reason while an agent tab works', () => {
    terminal.anyBusy = () => true;
    expect(availability().reason).toBe('Claude arbetar — vänta eller avbryt först');
  });

  it('gives the waiting reason while the agent waits on an answer', () => {
    terminal.asking = () => true;
    expect(availability().reason).toBe('Claude väntar på ditt svar — svara i terminalen först');
  });

  it('gives the missing-command reason for a harness without AI-DLC', () => {
    terminal.harness = selectableHarness('codex');
    expect(availability().reason).toMatch(/inget AI-DLC-kommando/);
    expect(availability().command).toBeNull();
  });

  it('gives the same words as Resume, and lets the own idle session take the line when asked', () => {
    terminal.running = () => true;
    render(<ResumeButton intent={intent} activeDirName={intent.dirName} activeIntent={intent} />);
    const button = screen.getByTestId('intent-resume');
    fireEvent.focus(button);
    expect(availability().reason).toBe(screen.getByRole('tooltip').textContent);
    expect(availability({ ownSession: true }).reason).toBeNull();
  });
});
