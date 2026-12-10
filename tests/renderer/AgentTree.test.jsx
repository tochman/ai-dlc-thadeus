// US-1505 FR4.2: the subagent graph of a free session.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import AgentTree from '../../src/renderer/AgentTree.jsx';
import { formatDuration } from '../../src/renderer/format.js';
import { t } from '../../src/shared/i18n.js';

afterEach(cleanup);

const S = 1000;
const TURN = { kind: 'turn', name: '1', turn: 1, startMs: 0, endMs: 90 * S, open: true };
const A1 = { kind: 'agent', name: 'Explore', agent: 'Explore', agentId: 'a1', turn: 1, startMs: 2 * S, endMs: 30 * S, open: false };
const A2 = { kind: 'agent', name: 'general', agent: 'general', agentId: 'a2', turn: 1, startMs: 40 * S, endMs: 90 * S, open: true };
const nodes = () => screen.getAllByTestId('agent-tree-node');

describe('AgentTree (US-1505 FR4.2)', () => {
  it('shows the main agent on top and each subagent below it with type, status and time', () => {
    render(<AgentTree spans={[TURN, A1, A2]} />);
    expect(screen.getByTestId('agent-tree-main').textContent).toContain(t('freeFlight.timeline.mainAgent'));
    expect(nodes()).toHaveLength(2);
    expect(nodes()[0].textContent).toContain('Explore');
    expect(nodes()[0].textContent).toContain(t('freeFlight.timeline.done'));
    expect(nodes()[0].textContent).toContain(formatDuration(28 * S));
    expect(nodes()[1].textContent).toContain(t('freeFlight.timeline.running'));
    expect(nodes()[1].getAttribute('data-status')).toBe('running');
  });

  it('adds a subagent that appears in new spans, without a reload', () => {
    const { rerender } = render(<AgentTree spans={[TURN, A1]} />);
    expect(nodes()).toHaveLength(1);
    rerender(<AgentTree spans={[TURN, A1, A2]} />);
    expect(nodes()).toHaveLength(2);
  });

  it('renders nothing for a session without subagents', () => {
    const { container } = render(<AgentTree spans={[TURN]} />);
    expect(container.innerHTML).toBe('');
    render(<AgentTree spans={undefined} />);
    expect(screen.queryByTestId('agent-tree')).toBeNull();
  });

  it('names an agent without a type by the plain agent word', () => {
    render(<AgentTree spans={[{ ...A1, name: 'agent', agent: null }]} />);
    expect(nodes()[0].textContent).toContain(t('freeFlight.timeline.subagent'));
  });
});
