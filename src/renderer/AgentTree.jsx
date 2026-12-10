// US-1505 FR4.2: a free session's subagent graph in the LCARS look: the main agent on top, each subagent below it with
// its type, status (running or done) and time. It renders from the spans it is given, so a subagent that starts while the
// session runs appears on the next timeline reload; a session without subagents shows nothing.
import { useTranslation } from 'react-i18next';
import { Block } from './Lcars.jsx';
import { formatDuration } from './format.js';

/** US-1505 FR4.2: the tree for `spans` (buildJournalSpans' output); none when it holds no `agent` span. */
export default function AgentTree({ spans }) {
  const { t } = useTranslation();
  const agents = (Array.isArray(spans) ? spans : []).filter((s) => s?.kind === 'agent');
  if (agents.length === 0) return null;
  return (
    <section className="agent-tree" data-testid="agent-tree" aria-label={t('freeFlight.timeline.graph')}>
      <Block strip="live" tone="steel" data-testid="agent-tree-main">
        {t('freeFlight.timeline.mainAgent')}
      </Block>
      <ul className="agent-tree-children">
        {agents.map((a, i) => {
          const status = a.open ? 'running' : 'done';
          return (
            <li key={a.agentId ?? i}>
              <Block
                strip={a.open ? 'live' : 'done'}
                tone="dark"
                figure={formatDuration(a.endMs - a.startMs)}
                index={i}
                data-testid="agent-tree-node"
                data-status={status}
              >
                {a.agent ?? t('freeFlight.timeline.subagent')} · {t(`freeFlight.timeline.${status}`)}
              </Block>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
