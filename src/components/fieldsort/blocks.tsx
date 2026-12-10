'use client';

import {cn} from '@/lib/sodium/utils';
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/sodium/ui/tooltip';
import {halfHourBlockLabel, hourBlockLabel} from '@/lib/fieldsort/time';
import {hasUptime, runningHours, type Beat, type Uptime} from '@/lib/fieldsort/mockData';

// Rows of time blocks with hairline gaps: the 24 h uptime strip, each computing module's uptime and the compressed air
// supply. A block's colour is one
// cue; the readout and the strip's accessible name say the state in words.

const uptimeFill: Record<Uptime, string> = {
  running: 'bg-accent-fill',
  idle: 'bg-line',
  down: 'bg-fail',
  none: 'bg-page bg-(image:--fs-hatch)',
};

export const uptimeWord: Record<Uptime, string> = {running: 'Running', idle: 'Idle', down: 'Down', none: 'No data'};

const beatFill: Record<Beat, string> = {ok: 'bg-accent-fill', gap: 'bg-fail', none: 'bg-page bg-(image:--fs-hatch)'};
const beatWord: Record<Beat, string> = {ok: 'Running', gap: 'Down', none: 'No data'};

/** Spells out the runs of a state, for the strip's accessible name: "Down 12:00 to 13:00". */
function describe(blocks: Uptime[]) {
  if (!hasUptime(blocks)) return 'No data in the last 24 hours';
  const down = blocks.map((b, i) => (b === 'down' ? hourBlockLabel(i) : null)).filter(Boolean);
  return `${runningHours(blocks)} h running in the last 24 hours${down.length ? `, down ${down.join(', ')}` : ''}`;
}

function Block({fill, label, className}: {fill: string; label: string; className?: string}) {
  return <Tooltip>
    <TooltipTrigger render={<span/>} className={cn('block min-w-0 flex-1', fill, className)}/>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>;
}

/** 24 hourly blocks, oldest first, then the running total in mono. */
export function UptimeStrip({blocks, size = 'sm', total = true, className}: {blocks: Uptime[]; size?: 'sm' | 'lg'; total?: boolean; className?: string}) {
  const any = hasUptime(blocks);
  return <div className={cn('flex min-w-0 items-center gap-2', className)}>
    <div role="img" aria-label={describe(blocks)} className={cn('flex min-w-0 flex-1 gap-px', size === 'lg' ? 'h-7' : 'h-4')}>
      {blocks.map((b, i) => <Block key={i} fill={uptimeFill[b]} label={`${hourBlockLabel(i)} · ${uptimeWord[b]}`}/>)}
    </div>
    {total && <span className="w-8 shrink-0 text-end type-code-sm text-text-1" aria-hidden>{any ? `${runningHours(blocks)} h` : '—'}</span>}
  </div>;
}

/** 48 half-hour blocks of one computing module's uptime. */
export function ModuleUptimeRow({beats, name}: {beats: Beat[]; name: string}) {
  const running = beats.filter(b => b === 'ok').length;
  const down = beats.filter(b => b === 'gap').length;
  const label = running === 0 && down === 0
    ? `${name}: no data in the last 24 hours`
    : `${name}: running ${running} of 48 half hours${down ? `, down ${down}` : ''}`;
  return <div role="img" aria-label={label} className="flex h-5 min-w-0 flex-1 gap-px">
    {beats.map((b, i) => <Block key={i} fill={beatFill[b]} label={`${halfHourBlockLabel(i)} · ${beatWord[b]}`}/>)}
  </div>;
}

/** 48 half-hour blocks of compressed air: available, or out for any part of the half hour. */
export function AirStrip({outages, label}: {outages: {from: number; to: number}[]; label: string}) {
  // Outages are minutes before now; block i runs from (48 - i) to (47 - i) half hours before now.
  const out = (i: number) => outages.some(o => (48 - i) * 30 > o.to && (47 - i) * 30 < o.from);
  return <div role="img" aria-label={label} className="flex h-7 min-w-0 gap-px">
    {Array.from({length: 48}, (_, i) => <Block
      key={i}
      fill={out(i) ? uptimeFill.down : uptimeFill.running}
      label={`${halfHourBlockLabel(i)} · ${out(i) ? 'Unavailable' : 'Available'}`}
    />)}
  </div>;
}

/** A legend key: a small square in the block's fill, then its word. */
export function BlockKey({kind, children}: {kind: 'running' | 'idle' | 'down' | 'none'; children: React.ReactNode}) {
  return <span className="inline-flex items-center gap-1.5 type-label-sm text-text-2">
    <span aria-hidden className={cn('size-(--marker) shrink-0', uptimeFill[kind], kind === 'none' && 'outline outline-1 -outline-offset-1 outline-line')}/>
    {children}
  </span>;
}
