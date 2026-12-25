export const canMove = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const CLOSED = { height: 0, opacity: 0, paddingBlock: 0, marginBlock: 0, overflow: 'hidden' };

/** Says "no" to a field or a message. */
export function shake(element: Element | null) {
  if (!element || !canMove()) return;
  const at = (x: number) => ({ transform: `translateX(${x}px)` });
  element.animate([at(0), at(-6), at(5), at(-3), at(2), at(0)], 350);
}

/** A ref for a list: rows that come later open up, and removed rows fold away. */
export function listMotion(list: HTMLElement | null) {
  if (!list) return;
  const leaving = new Set<Node>();

  new MutationObserver((records) => {
    if (!canMove()) return;
    const before = new Set(records.flatMap(({ removedNodes }) => [...removedNodes]));
    // A row that only moved is in both lists.
    const added = [...new Set(records.flatMap(({ addedNodes }) => [...addedNodes]))].filter(
      (node): node is HTMLElement =>
        node instanceof HTMLElement && node.isConnected && !before.has(node) && !leaving.has(node),
    );
    const removed = records.flatMap(({ removedNodes, nextSibling }) =>
      [...removedNodes]
        .filter((node): node is HTMLElement => node instanceof HTMLElement && !node.isConnected && !leaving.has(node))
        .map((node) => ({ node, nextSibling })),
    );
    // More than a few at once is a first load, a search or a new page, not news.
    if (added.length <= 3 && added.length < list.children.length) {
      added.forEach((node) => node.animate([CLOSED, { overflow: 'hidden' }], { duration: 250, easing: EASE }));
    }
    if (removed.length > 3) return;
    removed.forEach(({ node, nextSibling }) => {
      // React has let go of the row, so it can stay until it is folded away.
      leaving.add(node);
      node.inert = true;
      list.insertBefore(node, nextSibling?.parentNode === list ? nextSibling : null);
      node.animate([{ overflow: 'hidden' }, CLOSED], {
        duration: 200,
        easing: EASE,
        fill: 'forwards',
      });
      setTimeout(() => node.remove(), 200);
    });
  }).observe(list, { childList: true });
}
