// US-0083 FR1, FR2, NFR3: a clock that ticks only while something runs and the window is visible.
import { useEffect, useState } from 'react';

const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

/**
 * US-0083 FR1.3, FR2: the current time, moved every `ms` while `active` is true and the document is visible.
 * Each start reads Date.now() again, so a stopped clock never shows a count of ticks (NFR3).
 * @param {boolean} active something shown has a start and no end (or, in Replay, is playing or following live)
 * @param {number} [ms]
 * @returns {number}
 */
export function useTicker(active, ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  const [shown, setShown] = useState(visible);

  useEffect(() => {
    const onChange = () => setShown(visible());
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  useEffect(() => {
    if (!active || !shown) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, shown, ms]);

  return now;
}
