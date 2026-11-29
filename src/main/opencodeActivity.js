// US-0058 FR1, FR3, US-0061: project-scoped opencode tool activity from its stored timeline; content and tool inputs stay private.
import { pulsePaths } from './pulse.js';

const record = (value) => {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
};

/** US-0058 FR1, FR3, US-0061: map only observed tool-time fields and project-relative path classifications. */
export function opencodeActivityEvents({ sessions = [], parts = [], messages = [] } = {}, projectRoot = null) {
  const byId = new Map(sessions.filter((s) => typeof s?.id === 'string').map((s) => [s.id, s]));
  const events = [];
  const startedChildren = new Set();
  const who = (session) => {
    const parent = typeof session.parent_id === 'string' && byId.has(session.parent_id) ? byId.get(session.parent_id) : null;
    return {
      parent,
      base: {
        sessionId: parent?.id ?? session.id,
        harness: 'opencode',
        agentType: typeof session.agent === 'string' ? session.agent : null,
        ...(parent ? { agentId: session.id, ref: session.id } : {})
      }
    };
  };
  const startChild = (session, parent, base, atMs) => {
    if (!parent || startedChildren.has(session.id) || !Number.isFinite(atMs)) return;
    startedChildren.add(session.id);
    events.push({ ...base, atMs, name: 'agentStart' });
  };
  const toolEvents = (session, tool, toolId, input, start, end) => {
    const { parent, base } = who(session);
    const paths = pulsePaths(tool, record(input), session.directory, projectRoot ?? session.directory);
    startChild(session, parent, base, start);
    for (const [name, atMs] of [
      ['toolStart', start],
      ['toolEnd', end]
    ]) {
      if (Number.isFinite(atMs)) events.push({ ...base, atMs, name, tool, toolId: toolId ?? null, paths });
    }
  };
  const finished = (state) => ['completed', 'error'].includes(state?.status);
  for (const message of messages) {
    if (typeof message?.session_id !== 'string') continue;
    const session = byId.get(message.session_id);
    const data = record(message.data);
    const times = record(data?.time);
    if (!session || !times) continue;
    const { parent, base: agent } = who(session);
    startChild(session, parent, { ...agent, toolId: null }, times.created);
    const base = { ...agent, toolId: message.id ?? null };
    if (Number.isFinite(times.created)) events.push({ ...base, atMs: times.created, name: 'prompt' });
    const completedAt = Number.isFinite(times.completed) ? times.completed : times.streamed;
    if (Number.isFinite(completedAt)) events.push({ ...base, atMs: completedAt, name: 'stop' });
    // US-0061: opencode 2 keeps tool calls in the message's content, not in the part table.
    for (const item of Array.isArray(data.content) ? data.content : []) {
      const state = record(item?.state);
      const t = record(item?.time);
      if (item?.type !== 'tool' || typeof item.name !== 'string' || !t || !finished(state)) continue;
      toolEvents(session, item.name, typeof item.id === 'string' ? item.id : null, state.input, t.ran ?? t.created, t.completed);
    }
  }
  for (const part of parts) {
    if (part?.type !== 'tool' || typeof part.session_id !== 'string') continue;
    const session = byId.get(part.session_id);
    const data = record(part.data);
    const state = record(data?.state);
    const times = record(state?.time);
    const tool = typeof data?.tool === 'string' ? data.tool : null;
    if (!session || !times || !tool || !finished(state)) continue;
    toolEvents(session, tool, typeof data.callID === 'string' ? data.callID : part.id, state.input, times.start, times.end);
  }
  return events.sort((a, b) => a.atMs - b.atMs);
}
