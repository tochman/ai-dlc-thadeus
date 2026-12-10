// US-0308 FR1-FR8: Bridge replay. A scrubber with markers, playback with speeds and skip idle, stage cards and the
// waterfall as they were at the playhead, readouts, the question that was waiting, and live follow.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Waterfall, { findGaps } from './Waterfall.jsx';
import { Block, Pill } from './Lcars.jsx';
import { formatDuration, formatTime, stageStatusLabel, stageTitle } from './format.js';
import { stateAt } from '../main/parsers/spans.js';
import { advance, clipSpans, currentStage, markersOf, questionAt, stepMarker } from './replay.js';
import { useTicker } from './useTicker.js';

const SPEEDS = [1, 10, 60, 600];
const ROW_KINDS = ['phase', 'stage', 'unit', 'agent', 'turn', 'tool']; // US-1505 FR4.3: a free session's rows too
const IDLE_MS = 2 * 60 * 1000; // US-0308 FR3: skip idle jumps gaps over 2 minutes
const NOTICE_MS = 2000;

/** US-1505 FR4.3: `commits` (`[{subject, time}]`, a free session's) become markers on the scrubber at their commit time. */
export default function Replay({ events, spans, pipeline, commits, live = false }) {
  const { t: tr } = useTranslation();
  const list = useMemo(() => (Array.isArray(spans) ? spans : []).filter(Boolean), [spans]);
  const rows = useMemo(() => list.filter((s) => ROW_KINDS.includes(s.kind)), [list]);
  const gaps = useMemo(() => findGaps(rows, IDLE_MS), [rows]);
  const markers = useMemo(() => markersOf(list, commits), [list, commits]);
  const start = list.length ? Math.min(...list.map((s) => s.startMs ?? 0)) : 0;
  const lastMs = list.length ? Math.max(...list.map((s) => s.endMs ?? s.startMs ?? 0)) : 0;

  const [following, setFollowing] = useState(true);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(60);
  const [skip, setSkip] = useState(true);
  const [skipped, setSkipped] = useState(0);

  // US-0308 FR6: live, the end of the range is now, moved once a second. US-0083 FR1.2, FR2: only while playing or
  // following the live edge, and while shown; a paused playhead off the live edge needs no clock.
  const now = useTicker(live && (playing || following));

  const end = live ? Math.max(lastMs, now) : lastMs;
  const t = following ? end : Math.min(Math.max(pos, start), end);
  const tRef = useRef(t);
  tRef.current = t;
  const loop = useRef({ gaps, skip, end });
  loop.current = { gaps, skip, end };

  // US-0308 FR2, FR3: requestAnimationFrame playback; time moves by the frame delta times the speed.
  useEffect(() => {
    if (!playing) return undefined;
    let alive = true;
    let last = null;
    let id;
    const step = (ts) => {
      if (!alive) return;
      if (last != null) {
        const c = loop.current;
        const r = advance(tRef.current, ts - last, speed, c.skip ? c.gaps : [], c.end);
        tRef.current = r.t;
        setPos(r.t);
        if (r.skippedMs) setSkipped(r.skippedMs);
        if (r.t >= c.end) {
          setPlaying(false);
          return;
        }
      }
      last = ts;
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => {
      alive = false;
      cancelAnimationFrame(id);
    };
  }, [playing, speed]);

  // US-0308 FR3: the "+N min" notice clears itself.
  useEffect(() => {
    if (!skipped) return undefined;
    const id = setTimeout(() => setSkipped(0), NOTICE_MS);
    return () => clearTimeout(id);
  }, [skipped]);

  const seek = (v) => {
    setFollowing(false);
    setPos(Math.min(Math.max(v, start), end));
  };
  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (t >= end) seek(start);
    else seek(t);
    setPlaying(true);
  };

  // US-0308 FR2, FR4, FR7: Space plays, [ and ] step between markers; arrows, Home and End move the scrubber.
  const stepMs = Math.max(1000, Math.round((end - start) / 100));
  const onKeyDown = (e) => {
    const onScrubber = e.target?.dataset?.testid === 'replay-scrubber';
    let next = null;
    if (e.key === ' ' && e.target?.tagName !== 'BUTTON') {
      e.preventDefault();
      togglePlay();
      return;
    }
    if (e.key === ']' || e.key === '[') next = stepMarker(markers, t, e.key === ']' ? 1 : -1)?.t ?? null;
    else if (onScrubber && e.key === 'ArrowRight') next = t + stepMs;
    else if (onScrubber && e.key === 'ArrowLeft') next = t - stepMs;
    else if (onScrubber && e.key === 'Home') next = start;
    else if (onScrubber && e.key === 'End') next = end;
    if (next == null) return;
    e.preventDefault();
    seek(next);
  };

  if (rows.length === 0) {
    return (
      <section className="replay replay--empty" data-testid="replay" aria-label={tr('intents.replay.label')}>
        <p data-testid="replay-empty">{tr('intents.replay.empty')}</p>
      </section>
    );
  }

  const states = stateAt(list, t);
  const stages = (pipeline?.phases ?? []).flatMap((p) => p.stages ?? []);
  const cur = currentStage(list, t);
  const question = questionAt(events, list, t);
  const clock = formatTime(new Date(t).toISOString());
  const elapsed = formatDuration(t - start);
  const pct = (ms) => `${((ms - start) / Math.max(1, end - start)) * 100}%`;

  return (
    <section className="replay" data-testid="replay" aria-label={tr('intents.replay.label')} onKeyDown={onKeyDown}>
      <div className="replay-track">
        <input
          type="range"
          className="replay-scrubber"
          data-testid="replay-scrubber"
          aria-label={tr('intents.replay.scrubber')}
          aria-valuetext={`${clock}, ${elapsed}`}
          min={start}
          max={end}
          step="any"
          value={t}
          onChange={(e) => seek(Number(e.target.value))}
        />
        {markers.map((m, i) => (
          <span key={i} className={`replay-marker replay-marker--${m.kind}`} data-testid="replay-marker" style={{ left: pct(m.t) }} aria-hidden="true" />
        ))}
      </div>
      <div className="replay-controls">
        <Pill tone="primary" data-testid="replay-play" aria-pressed={playing} onClick={togglePlay}>
          {playing ? tr('intents.replay.pause') : tr('intents.replay.play')}
        </Pill>
        <span role="group" aria-label={tr('intents.replay.speedsLabel')} className="replay-speeds">
          {SPEEDS.map((n) => (
            <Pill key={n} data-testid={`replay-speed-${n}`} aria-pressed={speed === n} onClick={() => setSpeed(n)}>
              {tr('intents.replay.speed', { n })}
            </Pill>
          ))}
        </span>
        <Pill data-testid="replay-skip" aria-pressed={skip} onClick={() => setSkip((s) => !s)}>
          {tr('intents.replay.skip')}
        </Pill>
        {skipped > 0 && (
          <span className="lcars-chip" data-testid="replay-skipped" role="status">
            {tr('intents.replay.skipped', { n: Math.round(skipped / 60000) })}
          </span>
        )}
        {live && !following && (
          <Pill tone="notice" data-testid="replay-live" onClick={() => setFollowing(true)}>
            {tr('intents.replay.live')}
          </Pill>
        )}
      </div>
      <div className="replay-readouts">
        <Block figure={clock} data-testid="replay-clock">
          {tr('intents.replay.clock')}
        </Block>
        <Block figure={elapsed} tone="steel" data-testid="replay-elapsed">
          {tr('intents.replay.elapsed')}
        </Block>
        <Block figure={cur ? stageTitle(cur) : tr('intents.replay.none')} tone="dark" data-testid="replay-current">
          {tr('intents.replay.current')}
        </Block>
      </div>
      <ol className="replay-stages" data-testid="replay-stages" aria-label={tr('intents.replay.stages')}>
        {stages.map((s) => {
          const status = states[s.slug] ?? 'not-started';
          return (
            <li key={s.slug} className={`replay-stage replay-stage--${status}`} data-testid="replay-stage" data-stage={s.slug} data-status={status}>
              <span>{stageTitle(s.slug)}</span>
              <span className="replay-stage-status">{stageStatusLabel(status)}</span>
            </li>
          );
        })}
      </ol>
      {question && (
        <aside className="replay-ghost" data-testid="replay-ghost" aria-label={tr('intents.replay.ghost')}>
          <p className="replay-ghost-text">{question.text ?? question.id}</p>
          {question.options.length > 0 && (
            <ul className="replay-ghost-options">
              {question.options.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          )}
          <p className="replay-ghost-reply" data-testid="replay-ghost-reply">
            {question.reply ?? tr('intents.replay.noReply')}
          </p>
        </aside>
      )}
      <Waterfall spans={clipSpans(list, t)} cost={null} finished />
    </section>
  );
}
