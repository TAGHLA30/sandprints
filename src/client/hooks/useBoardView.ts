import { useEffect, useState } from 'react';
import { fitView } from '../camera';
import type { BoardView } from '../camera';

/**
 * Measures the space for the board and says how many tiles fit in it.
 * Use `ref` as a callback ref: the element may appear after the data has loaded.
 */
export const useBoardView = () => {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [view, setView] = useState<BoardView | null>(null);

  useEffect(() => {
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) setView(fitView(box.width, box.height));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);

  return { ref: setEl, view } as const;
};
