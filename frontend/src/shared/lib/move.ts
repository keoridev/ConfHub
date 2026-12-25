import { flushSync } from "react-dom";

/** A copy of the list with one item moved to another place */
export function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Items with a viewTransitionName glide to their new places instead of jumping */
export function animateMove(change: () => void) {
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) change();
  else document.startViewTransition(() => flushSync(change));
}
