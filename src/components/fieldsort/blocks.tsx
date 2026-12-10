'use client';

import {useEffect, useRef, useState} from 'react';
import {cn} from '@/lib/sodium/utils';
import {ChartTooltipContent, ChartTooltipRow, useRovingPoints} from '@/components/sodium/ui/chart-parts';
import {DarkTooltip} from './dark-tooltip';
import {halfHourBlockLabel, hourBlockLabel} from '@/lib/fieldsort/time';
import {hasUptime, runningHours, type Beat, type Uptime} from '@/lib/fieldsort/mockData';

// Rows of time blocks with hairline gaps: the 24 h uptime strip, each computing module's uptime and the compressed air
// supply. A block's colour is one cue; the readout and the strip's accessible name say the state in words.
//
// Each strip is read like the charts: one Tab stop, the arrow keys step block by block, and hover, tap or focus shows
// the block's time and state in the readout, so the times are not for the mouse alone (WCAG 2.1.1).

const uptimeFill: Record<Uptime, string> = {
  running: 'bg-accent-fill',
  idle: 'bg-line',
  down: 'bg-fail',
  none: 'bg-page bg-(image:--fs-hatch)',
};

export const uptimeWord: Record<Uptime, string> = {running: 'Running', idle: 'Idle', down: 'Down', none: 'No data'};

const beatFill: Record<Beat, string> = {ok: 'bg-accent-fill', gap: 'bg-fail', none: 'bg-page bg-(image:--fs-hatch)'};
const beatWord: Record<Beat, string> = {ok: 'Running', gap: 'Down', none: 'No data'};

/** The runs of blocks that match, as times: "12:00 to 14:00, 23:30 to now". `label` gives a block's "start to end". */
export function runTimes(matches: boolean[], label: (i: number) => string) {
  const runs: [number, number][] = [];
  matches.forEach((on, i) => {
    if (!on) return;
    const run = runs[runs.length - 1];
    if (run && run[1] === i - 1) run[1] = i;
    else runs.push([i, i]);
  });
  return runs.map(([a, b]) => `${label(a).split(' to ')[0]} to ${label(b).split(' to ')[1]}`).join(', ');
}

/** Spells out the runs of a state, for the strip's accessible name: "Down 12:00 to 13:00". */
function describe(blocks: Uptime[]) {
  if (!hasUptime(blocks)) return 'No data in the last 24 hours';
  const down = runTimes(blocks.map(b => b === 'down'), hourBlockLabel);
  return `${runningHours(blocks)} h running in the last 24 hours${down ? `, down ${down}` : ''}`;
}

type StripBlock = {fill: string; time: string; word: string};

/** One strip of blocks: a group named by its summary, each block a point to read by pointer, tap or arrow keys. */
function BlockStrip({label, name, blocks, className}: {label: string; name: string; blocks: StripBlock[]; className?: string}) {
  const group = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLSpanElement | null)[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<{x: number; y: number} | null>(null);
  const show = (i: number) => {
    setActive(i);
    const r = items.current[i]?.getBoundingClientRect();
    setAnchor(r ? {x: r.left + r.width / 2, y: r.top} : null);
  };
  const hide = () => { setActive(null); setAnchor(null); };
  const roving = useRovingPoints(blocks.length, show);

  // Escape hides a readout the pointer opened (WCAG 1.4.13); a readout fixed to the viewport closes on scroll.
  useEffect(() => {
    if (active === null) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    const onScroll = () => { if (!group.current?.contains(document.activeElement)) hide(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, {capture: true, passive: true});
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('scroll', onScroll, {capture: true}); };
  }, [active]);

  const current = active === null ? null : blocks[active];
  return <>
    <div
      ref={group}
      role="group"
      aria-label={`${label.replace(/\.$/, '')}. Use the arrow keys to read each block.`}
      className={cn('flex min-w-0 gap-px', className)}
      onPointerLeave={() => { if (!group.current?.contains(document.activeElement)) hide(); }}
    >
      {blocks.map((b, i) => <span
        key={i}
        ref={el => { roving.ref(i)(el); items.current[i] = el; }}
        role="img"
        tabIndex={roving.tabIndex(i)}
        aria-label={`${b.time}: ${b.word}`}
        onPointerEnter={() => { roving.setCurrent(i); show(i); }}
        onClick={() => { roving.setCurrent(i); show(i); }}
        onFocus={() => { roving.setCurrent(i); show(i); }}
        onBlur={event => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node)) hide(); }}
        onKeyDown={event => { if (event.key === 'Escape') hide(); else roving.onKeyDown(event, i); }}
        className={cn('block min-w-0 flex-1 focus-visible:relative focus-visible:z-(--z-raised) focus-visible:focus-ring', b.fill)}
      />)}
    </div>
    <DarkTooltip anchor={current ? anchor : null}>
      {current && <ChartTooltipContent title={current.time}>
        <ChartTooltipRow indicator={<span aria-hidden className={cn('size-(--marker) shrink-0', current.fill)}/>} label={name} value={current.word}/>
      </ChartTooltipContent>}
    </DarkTooltip>
  </>;
}

/** 24 hourly blocks, oldest first, then the running total in mono. */
export function UptimeStrip({blocks, size = 'sm', total = true, className}: {blocks: Uptime[]; size?: 'sm' | 'lg'; total?: boolean; className?: string}) {
  const any = hasUptime(blocks);
  return <div className={cn('flex min-w-0 items-center gap-2', className)}>
    <BlockStrip
      label={`Uptime: ${describe(blocks)}`}
      name="Uptime"
      blocks={blocks.map((b, i) => ({fill: uptimeFill[b], time: hourBlockLabel(i), word: uptimeWord[b]}))}
      className={cn('flex-1', size === 'lg' ? 'h-7' : 'h-4')}
    />
    {total && <span className="w-8 shrink-0 text-end type-code-sm text-text-1" aria-hidden>{any ? `${runningHours(blocks)} h` : '—'}</span>}
  </div>;
}

/** 48 half-hour blocks of one computing module's uptime. */
export function ModuleUptimeRow({beats, name}: {beats: Beat[]; name: string}) {
  const running = beats.filter(b => b === 'ok').length;
  const down = beats.filter(b => b === 'gap').length;
  const downTimes = runTimes(beats.map(b => b === 'gap'), halfHourBlockLabel);
  const label = running === 0 && down === 0
    ? `${name}: no data in the last 24 hours`
    : `${name}: running ${running} of 48 half hours${down ? `, down ${downTimes}` : ''}`;
  return <BlockStrip
    label={label}
    name={name}
    blocks={beats.map((b, i) => ({fill: beatFill[b], time: halfHourBlockLabel(i), word: beatWord[b]}))}
    className="h-5 flex-1"
  />;
}

/** 48 half-hour blocks of compressed air, oldest first: available, or out for any part of the half hour. */
export function AirStrip({out, label}: {out: boolean[]; label: string}) {
  return <BlockStrip
    label={label}
    name="Compressed air"
    blocks={out.map((down, i) => ({fill: down ? uptimeFill.down : uptimeFill.running, time: halfHourBlockLabel(i), word: down ? 'Unavailable' : 'Available'}))}
    className="h-7"
  />;
}

/** A legend key: a small square in the block's fill, then its word. */
export function BlockKey({kind, children}: {kind: 'running' | 'idle' | 'down' | 'none'; children: React.ReactNode}) {
  return <span className="inline-flex items-center gap-1.5 type-label-sm text-text-2">
    <span aria-hidden className={cn('size-(--marker) shrink-0', uptimeFill[kind], kind === 'none' && 'outline outline-1 -outline-offset-1 outline-line')}/>
    {children}
  </span>;
}
