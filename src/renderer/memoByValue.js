import { memo } from 'react';

/**
 * US-0428 (the 2026-12-08 trace: every watcher refresh re-rendered the intent list, the pipeline and the token meters in
 * full): a component memoised by the value of its props, since each refresh brings new intent, cost and pipeline objects
 * over IPC and a memo comparing by reference would re-render anyway. Functions and refs compare by reference, so their
 * callers keep them stable (useCallback, setters).
 * ponytail: JSON per changed prop per render, cheap next to rendering; a value JSON cannot hold (a cycle) counts as changed.
 */
export function sameValue(a, b) {
  if (a === b) return true;
  if (typeof a === 'function' || typeof b === 'function') return false;
  if (differsCheaply(a, b)) return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * US-0428 (the 2026-12-08 06:43 trace: `sameValue` was 5% of renderer JS): proves two values different without JSON, from
 * their type, array length, key count or a version key (`updatedAt`, `version`, `mtime`). It only ever answers "different";
 * when it cannot tell, the deep compare decides.
 */
const VERSION_KEYS = ['updatedAt', 'version', 'mtime'];
function differsCheaply(a, b) {
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return typeof a !== typeof b || a !== b;
  if (Array.isArray(a) !== Array.isArray(b)) return true;
  if (Array.isArray(a)) return a.length !== b.length;
  if (Object.keys(a).length !== Object.keys(b).length) return true;
  return VERSION_KEYS.some((k) => k in a && k in b && typeof a[k] !== 'object' && a[k] !== b[k]);
}

const sameProps = (a, b) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => sameValue(a[k], b[k]));
};

export const memoByValue = (Component) => memo(Component, sameProps);
