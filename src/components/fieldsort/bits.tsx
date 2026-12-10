'use client';

import {useEffect, useRef, useState, type ReactNode} from 'react';
import {cn} from '@/lib/sodium/utils';
import {Icon, Checkmark, Information, WarningAlt, Wrench} from '@/components/sodium/icon';
import {Tag} from '@/components/sodium/ui/tag';
import {StatusMark} from '@/components/sodium/ui/status';
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/sodium/ui/tooltip';
import {Button} from '@/components/sodium/ui/button';
import type {MachineState} from '@/lib/fieldsort/mockData';

/** A number that eases to each new value over --dur-scramble (400 ms), ease-out; at once under reduced motion. */
export function TweenNumber({value, digits, className}: {value: number; digits: number; className?: string}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const el = ref.current;
    const start = from.current;
    if (!el || start === value) return;
    const ms = parseFloat(getComputedStyle(el).getPropertyValue('--dur-scramble')) || 0;
    if (ms === 0) { from.current = value; setShown(value); return; }
    // The clock starts on the first frame: a frame's timestamp can be earlier than the moment this effect ran.
    let t0: number | null = null;
    let frame = 0;
    const step = (now: number) => {
      t0 ??= now;
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      const eased = 1 - Math.pow(1 - p, 3);
      const v = start + (value - start) * eased;
      from.current = v;
      setShown(v);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <span ref={ref} className={cn('tabular-nums', className)}>{shown.toFixed(digits)}</span>;
}

/** The machine's state as a badge: a mark or an icon, and its word, on the status tint. */
export function StateBadge({state}: {state: MachineState}) {
  if (state === 'Active') return <Tag variant="ok"><StatusMark status="ok"/>Active</Tag>;
  if (state === 'Maintenance') return <Tag variant="fail"><Icon icon={Wrench} size={14}/>Maintenance</Tag>;
  return <Tag variant="fail"><StatusMark status="fail"/>Inactive</Tag>;
}

/** A section heading's status: a check on green or a warning on red, always with its words. */
export function HealthBadge({tone, children}: {tone: 'ok' | 'fail'; children: ReactNode}) {
  return <Tag variant={tone}><Icon icon={tone === 'ok' ? Checkmark : WarningAlt} size={14}/>{children}</Tag>;
}

/** An info icon beside a tile label; its tooltip says what the number is. */
export function InfoTip({label}: {label: string}) {
  return <Tooltip>
    <TooltipTrigger render={<Button variant="ghost" size="icon-sm"/>}>
      <Icon icon={Information} size={14}/>
    </TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>;
}

/** "Live · updated just now" behind a square that pulses every 2 s; still under reduced motion. */
export function LiveIndicator({updated}: {updated: string}) {
  return <span className="inline-flex items-center gap-2 type-code-sm text-text-2">
    <span aria-hidden className="size-(--marker) shrink-0 bg-accent-fill animate-[fs-pulse_var(--fs-pulse)_ease-in-out_infinite] motion-reduce:animate-none"/>
    <span>Live · updated {updated.toLowerCase()}</span>
  </span>;
}
