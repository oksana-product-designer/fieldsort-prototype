'use client';

import {useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {cn} from '@/lib/sodium/utils';
import {useSodiumPortal} from '@/lib/sodium/portal';

// The chart readout, placed the way Sodium's ChartTooltip places it (above the point, flipped under it near the top,
// 8px inside the viewport), but in Sodium's dark theme: the spec asks for a dark readout, and the dark theme's own
// tokens give it its surface, text and the dark fail colour for stale values. It fades in on --dur-state.

const GAP = 8;
const EDGE = 8;

export function DarkTooltip({anchor, children, className}: {anchor: {x: number; y: number} | null; children?: ReactNode; className?: string}) {
  const container = useSodiumPortal();
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{left: number; top: number} | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!anchor || !el) { setPlace(null); return; }
    const {width, height} = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const top = anchor.y - GAP - height < EDGE ? anchor.y + GAP : anchor.y - GAP - height;
    const left = Math.min(Math.max(anchor.x - width / 2, EDGE), vw - width - EDGE);
    setPlace({left, top});
  }, [anchor, children]);

  if (!anchor || container === null) return null;
  const tooltip = <div
    ref={ref}
    data-slot="chart-tooltip"
    data-theme="dark"
    aria-hidden
    className={cn(
      'sodium overlay pointer-events-none fixed top-(--fs-y) left-(--fs-x) z-(--z-overlay) flex min-w-44 flex-col text-text-1',
      'transition-opacity duration-(--dur-state) ease-out starting:opacity-0',
      !place && 'invisible',
      className,
    )}
    style={{'--fs-x': `${place?.left ?? 0}px`, '--fs-y': `${place?.top ?? 0}px`} as CSSProperties}
  >{children}</div>;
  return container ? createPortal(tooltip, container) : tooltip;
}
