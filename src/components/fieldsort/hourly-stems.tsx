'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {cn} from '@/lib/sodium/utils';
import {ChartDataTable, ChartTooltipContent, ChartTooltipRow, useDrawn, useElementWidth, useRovingPoints} from '@/components/sodium/ui/chart-parts';
import {niceScale, tickCount} from '@/components/sodium/ui/chart-scale';
import {DarkTooltip} from './dark-tooltip';
import {SeriesSwatch} from './time-chart';

// The hourly stems for a tablet or a phone. Sodium's StemChart prints every value above its stem and every period
// below it, turned a quarter; 24 of them at this width are too small to read. Here the stems and heads stay, the
// values move into the readout a stem shows on hover, tap or the arrow keys, and the hours are labelled every six,
// level, as on the page's time charts. A table still carries every value for a screen reader.

const GAP = 8;
const X_ROOM = 24;
const TICK_CHAR = 7.2;
const HEAD = 8;
const EVERY = 6;

type HourlyStemsProps = {
  label: string;
  /** Each bar's hour as a clock time, oldest first; the last is the hour in progress. */
  hours: string[];
  values: number[];
  valueLabel: string;
  valueFormat: (v: number) => string;
  height: number;
  className?: string;
};

export function HourlyStems({label, hours, values, valueLabel, valueFormat, height, className}: HourlyStemsProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const drawn = useDrawn(width > 0);
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<{x: number; y: number} | null>(null);
  const n = values.length;
  const last = n - 1;
  const span = (i: number) => (i === last ? `${hours[i]} to now` : `${hours[i]} to ${hours[i + 1]}`);

  const scale = niceScale(0, Math.max(0, ...values), tickCount(height - X_ROOM - GAP));
  const yText = (v: number) => `${v}%`;
  const axisRoom = Math.max(...scale.ticks.map(t => yText(t).length)) * TICK_CHAR + GAP;
  const plot = {left: axisRoom, right: Math.max(axisRoom + 1, width - GAP), top: GAP, bottom: height - X_ROOM};
  const band = (plot.right - plot.left) / Math.max(n - 1, 1);
  const x = (i: number) => plot.left + band * i;
  const y = (v: number) => plot.bottom - ((v - scale.min) / (scale.max - scale.min || 1)) * (plot.bottom - plot.top);

  const show = (i: number) => {
    setActive(i);
    const rect = svgRef.current?.getBoundingClientRect();
    setAnchor(rect ? {x: rect.left + x(i), y: rect.top + y(values[i])} : null);
  };
  const hide = () => { setActive(null); setAnchor(null); };
  const roving = useRovingPoints(n, show);

  // Escape hides a readout the mouse opened, too, without moving the pointer (WCAG 1.4.13); the next point shows it.
  useEffect(() => {
    if (active === null) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  // The hours every six, from the first bar, and the hour in progress as Now.
  const ticks = hours.map((h, i) => ({index: i, text: i === last ? 'Now' : h})).filter(t => t.index === last || (t.index % EVERY === 0 && last - t.index >= EVERY / 2));

  // value-ok: the chart's height is a prop in px, so the drawing and its box agree; it can only live inline.
  const box = {'--fs-h': `${height}px`} as CSSProperties;

  return <div ref={ref} data-slot="hourly-stems" className={cn('relative h-(--fs-h) w-full min-w-0', className)} style={box}>
    <ChartDataTable
      caption={label}
      rowHeader="Hour"
      columns={[{key: 'v', label: valueLabel}]}
      rows={values.map((v, i) => ({key: String(i), label: span(i), values: {v: valueFormat(v)}}))}
    />
    {width > 0 && <>
      <svg ref={svgRef} aria-hidden width={width} height={height} className="block overflow-visible">
        {scale.ticks.map(t => <g key={t}>
          <line x1={plot.left} x2={plot.right} y1={y(t)} y2={y(t)} strokeWidth={1} className={t === 0 ? 'stroke-line' : 'stroke-line-faint'} shapeRendering="crispEdges"/>
          <text x={plot.left - GAP} y={y(t)} dy="0.34em" textAnchor="end" className="fill-text-3 type-code-sm">{yText(t)}</text>
        </g>)}
        {ticks.map(t => <text
          key={t.index}
          x={x(t.index)}
          y={height - 6}
          textAnchor={t.index === last ? 'end' : t.index === 0 ? 'start' : 'middle'}
          className={cn('type-micro', active === t.index ? 'fill-text-1' : 'fill-text-3')}
        >{t.text}</text>)}
        {values.map((v, i) => {
          const on = active === i;
          return <g key={i}>
            <line
              x1={x(i)} x2={x(i)} y1={y(scale.min)} y2={y(v)} strokeWidth={1.5}
              className={cn(
                on ? 'stroke-text-1' : 'stroke-data-3', 'forced-colors:stroke-[CanvasText]',
                'origin-bottom transition-[scale] duration-(--dur-wipe) ease-linear [transform-box:fill-box]', drawn ? 'scale-y-100' : 'scale-y-0',
              )}
            />
            <rect
              x={x(i) - HEAD / 2 + 0.5} y={y(v) - HEAD / 2 + 0.5} width={HEAD - 1} height={HEAD - 1} strokeWidth={1}
              className={cn(
                'fill-data-1 stroke-accent-text forced-colors:fill-[CanvasText]',
                'transition-opacity delay-(--dur-wipe) duration-(--dur-state) ease-out', drawn ? 'opacity-100' : 'opacity-0',
              )}
            />
          </g>;
        })}
      </svg>
      <div
        role="group"
        aria-label={`${label}, use the arrow keys to read each hour`}
        className="absolute top-0 bottom-(--fs-xroom) left-(--fs-left) flex w-(--fs-pw)"
        style={{'--fs-left': `${plot.left - band / 2}px`, '--fs-pw': `${plot.right - plot.left + band}px`, '--fs-xroom': `${X_ROOM}px`} as CSSProperties}
        onPointerLeave={() => { if (!ref.current?.contains(document.activeElement)) hide(); }}
      >
        {values.map((v, i) => <span
          key={i}
          ref={roving.ref(i)}
          role="img"
          tabIndex={roving.tabIndex(i)}
          aria-label={`${span(i)}: ${valueFormat(v)}`}
          onPointerEnter={() => { roving.setCurrent(i); show(i); }}
          onClick={() => { roving.setCurrent(i); show(i); }}
          onFocus={() => { roving.setCurrent(i); show(i); }}
          onBlur={event => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node)) hide(); }}
          onKeyDown={event => { if (event.key === 'Escape') hide(); else roving.onKeyDown(event, i); }}
          className="h-full min-w-0 flex-1 cursor-crosshair focus-visible:focus-ring-inset"
        />)}
      </div>
      <DarkTooltip anchor={active !== null ? anchor : null}>
        {active !== null && <ChartTooltipContent title={span(active)}>
          <ChartTooltipRow indicator={<SeriesSwatch tone="accent"/>} label={valueLabel} value={valueFormat(values[active])}/>
        </ChartTooltipContent>}
      </DarkTooltip>
    </>}
  </div>;
}
