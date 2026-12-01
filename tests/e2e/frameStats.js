// US-0057 FR1: frame-time helpers for the US-0050 (b) check.

/** US-0057 FR1: the 95th-percentile frame time, as the check has always computed it. */
export function p95(frames) {
  const sorted = [...frames].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * 0.95)];
}

/** US-0057 FR1: the middle value, so one slow run alone cannot fail the check. */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
