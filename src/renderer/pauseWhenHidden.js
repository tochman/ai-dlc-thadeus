// US-0429 FR2.1 (Step 11b): the endless LCARS animations (glow, wave, pulse) pause while the window is hidden or
// minimised, through `:root[data-hidden]` in theme.css. While it is visible nothing changes.

/**
 * US-0429 FR2.1: marks the root with `data-hidden` while the document is hidden.
 * @param {Document} doc
 * @returns {() => void} stops listening
 */
export function pauseWhenHidden(doc) {
  const sync = () => {
    if (doc.hidden) doc.documentElement.dataset.hidden = '';
    else delete doc.documentElement.dataset.hidden;
  };
  sync();
  doc.addEventListener('visibilitychange', sync);
  return () => doc.removeEventListener('visibilitychange', sync);
}
