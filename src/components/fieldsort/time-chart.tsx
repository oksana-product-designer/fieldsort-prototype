'use client';

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {cn} from '@/lib/sodium/utils';
import {ChartDataTable, ChartTooltipContent, ChartTooltipRow, useDrawn, useElementWidth, useRovingPoints} from '@/components/sodium/ui/chart-parts';
import {linearPath} from '@/components/sodium/ui/chart-scale';
import {axisTicks, pointHeader, type RangeKey} from '@/lib/fieldsort/time';
import {DarkTooltip} from './dark-tooltip';

// A time series on Sodium's chart parts: its measured width, its draw-in, its roving keyboard points, its readout rows
// and its screen-reader table. Sodium's own ChartPlot fixes the readout and rounds the y axis to nice ticks; this plot
// takes a fixed y range, its own gridlines, a dashed limit and a custom readout, which the machine page needs.

export type SeriesTone = 'accent' | 'data-2' | 'data-3' | 'data-5';

export type TimeSeries = {
  key: string;
  label: string;
  values: (number | null)[];
  tone: SeriesTone;
  /** A light fill under the line. */
  area?: boolean;
};

export const toneText: Record<SeriesTone, string> = {accent: 'text-accent-text', 'data-2': 'text-data-2', 'data-3': 'text-data-3', 'data-5': 'text-data-5'};

/** A series' key: an 8px square, filled, or its edge alone when the series has no data. */
export function SeriesSwatch({tone, off}: {tone: SeriesTone | 'muted'; off?: boolean}) {
  return <svg aria-hidden width={8} height={8} viewBox="0 0 8 8" className={cn('shrink-0', tone === 'muted' ? 'text-text-3' : toneText[tone])}>
    <rect x={0.5} y={0.5} width={7} height={7} strokeWidth={1} className={cn('stroke-current', off ? 'fill-none' : 'fill-current')}/>
  </svg>;
}

type TimeChartProps = {
  /** Names the chart's points and its table. */
  label: string;
  /** What the chart shows, in a sentence: the accessible name of the drawing. */
  summary: string;
  series: TimeSeries[];
  domain: [number, number];
  /** Values that get a gridline and a y label. */
  gridlines?: number[];
  yFormat?: (v: number) => string;
  valueFormat: (v: number) => string;
  limit?: number;
  height: number;
  range: RangeKey;
  /** No axes or gridlines: a sparkline. It keeps the hover readout. */
  spark?: boolean;
  /** Replaces the readout's rows for the point under the pointer. */
  readout?: (index: number) => ReactNode;
  className?: string;
};

const X_ROOM = 24;
const AXIS_GAP = 8;
const TICK_CHAR = 7.2;
const HEAD = 8;

export function TimeChart({label, summary, series, domain, gridlines = [], yFormat = String, valueFormat, limit, height, range, spark, readout, className}: TimeChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const drawn = useDrawn(width > 0);
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<{x: number; y: number} | null>(null);
  const n = series[0]?.values.length ?? 0;

  const axisRoom = spark ? 0 : Math.max(...gridlines.map(v => yFormat(v).length), 2) * TICK_CHAR + AXIS_GAP;
  const plot = {left: axisRoom, right: Math.max(axisRoom + 1, width - (spark ? 0 : AXIS_GAP)), top: spark ? 2 : AXIS_GAP, bottom: height - (spark ? 2 : X_ROOM)};
  const band = (plot.right - plot.left) / Math.max(n - 1, 1);
  const x = (i: number) => plot.left + band * i;
  const y = (v: number) => plot.bottom - ((v - domain[0]) / (domain[1] - domain[0])) * (plot.bottom - plot.top);

  const anchorFor = (index: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const values = series.map(s => s.values[index]).filter((v): v is number => v !== null && v !== undefined);
    const top = values.length ? y(Math.max(...values)) : plot.top;
    return {x: rect.left + x(index), y: rect.top + top};
  };
  const show = (index: number) => { setActive(index); setAnchor(anchorFor(index)); };
  const hide = () => { setActive(null); setAnchor(null); };
  const roving = useRovingPoints(n, show);

  // Keep the readout on its point as live data moves the line under it.
  const latest = useRef(show);
  latest.current = show;
  useEffect(() => { if (active !== null) latest.current(active); }, [series, active]);

  // Escape hides a readout the mouse opened, too, without moving the pointer (WCAG 1.4.13); the next point shows it.
  useEffect(() => {
    if (active === null) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hide(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  // A readout fixed to the viewport would drift on scroll, so it closes.
  useEffect(() => {
    if (active === null) return;
    const close = () => { if (!ref.current?.contains(document.activeElement)) hide(); };
    window.addEventListener('scroll', close, {capture: true, passive: true});
    return () => window.removeEventListener('scroll', close, {capture: true});
  }, [active, ref]);

  // Every tick label wants about 56px; on a narrow plot every other one goes, and "Now" always stays.
  const allTicks = spark ? [] : axisTicks(range, n);
  const roomy = (plot.right - plot.left) / Math.max(allTicks.length - 1, 1) >= (range === '7d' ? 96 : 56);
  const ticks = roomy ? allTicks : allTicks.filter((t, i) => i % 2 === 0 || t.index === n - 1).filter((t, i, list) => !(i === list.length - 2 && list[list.length - 1].index - t.index < n / 4));
  const pointName = (i: number) => `${pointHeader(range, i, n)}: ${series.map(s => `${s.label} ${s.values[i] == null ? 'no data' : valueFormat(s.values[i]!)}`).join(', ')}`;

  const table = <ChartDataTable
    caption={label}
    rowHeader="Time"
    columns={series.map(s => ({key: s.key, label: s.label}))}
    rows={Array.from({length: n}, (_, i) => ({
      key: String(i),
      label: pointHeader(range, i, n),
      values: Object.fromEntries(series.map(s => [s.key, s.values[i] == null ? 'No data' : valueFormat(s.values[i]!)])),
    }))}
  />;

  const runs = (values: (number | null)[]) => {
    const out: {x: number; y: number}[][] = [];
    let cur: {x: number; y: number}[] = [];
    values.forEach((v, i) => {
      if (v === null || v === undefined) { if (cur.length) out.push(cur); cur = []; return; }
      cur.push({x: x(i), y: y(v)});
    });
    if (cur.length) out.push(cur);
    return out;
  };

  // value-ok: the plot's height is the chart's, so the drawing and its box agree; it can only live inline.
  const box = {'--fs-h': `${height}px`} as CSSProperties;
  const wipe = {'--fs-clip': drawn ? 'inset(0)' : 'inset(0 100% 0 0)'} as CSSProperties;

  return <div ref={ref} data-slot="time-chart" className={cn('relative h-(--fs-h) w-full min-w-0', className)} style={box}>
    {table}
    {width > 0 && <>
      <svg ref={svgRef} role="img" aria-label={summary} width={width} height={height} className="block overflow-visible">
        {gridlines.map(v => <g key={v}>
          <line x1={plot.left} x2={plot.right} y1={y(v)} y2={y(v)} strokeWidth={1} className="stroke-line-faint" shapeRendering="crispEdges"/>
          <text x={plot.left - AXIS_GAP} y={y(v)} dy="0.34em" textAnchor="end" className="fill-text-3 type-code-sm">{yFormat(v)}</text>
        </g>)}
        {!spark && <line x1={plot.left} x2={plot.right} y1={plot.bottom} y2={plot.bottom} strokeWidth={1} className="stroke-line" shapeRendering="crispEdges"/>}
        {ticks.map(t => <text
          key={t.index}
          x={x(t.index)}
          y={height - 6}
          textAnchor={t.index === n - 1 ? 'end' : t.index === 0 ? 'start' : 'middle'}
          className="fill-text-3 type-micro"
        >{t.label}</text>)}
        {active !== null && <line x1={x(active)} x2={x(active)} y1={plot.top} y2={plot.bottom} strokeWidth={1} className="stroke-line-control" shapeRendering="crispEdges"/>}
        {series.map(s => {
          const segments = runs(s.values);
          return <g key={s.key} className={toneText[s.tone]}>
            {s.area && <g className="transition-[clip-path] duration-(--dur-wipe) ease-linear [clip-path:var(--fs-clip)]" style={wipe}>
              {segments.map((pts, i) => pts.length > 1 && <path
                key={i}
                d={`${linearPath(pts)}L${pts[pts.length - 1].x},${plot.bottom}L${pts[0].x},${plot.bottom}Z`}
                className="fill-data-1/15 stroke-none forced-colors:hidden"
              />)}
            </g>}
            {segments.map((pts, i) => <DrawPath key={i} d={linearPath(pts)} drawn={drawn}/>)}
          </g>;
        })}
        {limit !== undefined && <line
          x1={plot.left} x2={plot.right} y1={y(limit)} y2={y(limit)}
          strokeWidth={1.5} strokeDasharray="4 3"
          className="stroke-fail transition-[clip-path] duration-(--dur-wipe) ease-linear [clip-path:var(--fs-clip)]"
          style={wipe}
        />}
        {active !== null && series.map(s => {
          const v = s.values[active];
          if (v === null || v === undefined) return null;
          return <rect key={s.key} x={x(active) - HEAD / 2 + 0.5} y={y(v) - HEAD / 2 + 0.5} width={HEAD - 1} height={HEAD - 1} strokeWidth={1} className={cn(toneText[s.tone], 'fill-current stroke-page')}/>;
        })}
      </svg>
      <div
        role="group"
        aria-label={`${label}, use the arrow keys to read each point`}
        className="absolute top-(--fs-top) left-(--fs-left) flex h-(--fs-ph) w-(--fs-pw)"
        style={{'--fs-left': `${plot.left - band / 2}px`, '--fs-top': `${plot.top}px`, '--fs-pw': `${plot.right - plot.left + band}px`, '--fs-ph': `${plot.bottom - plot.top}px`} as CSSProperties}
        onPointerLeave={() => { if (!ref.current?.contains(document.activeElement)) hide(); }}
      >
        {Array.from({length: n}, (_, i) => <span
          key={i}
          ref={roving.ref(i)}
          role="img"
          tabIndex={roving.tabIndex(i)}
          aria-label={pointName(i)}
          onPointerEnter={() => { roving.setCurrent(i); show(i); }}
          onFocus={() => { roving.setCurrent(i); show(i); }}
          onBlur={event => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node)) hide(); }}
          onKeyDown={event => { if (event.key === 'Escape') hide(); else roving.onKeyDown(event, i); }}
          className="h-full min-w-0 flex-1 cursor-crosshair focus-visible:focus-ring-inset"
        />)}
      </div>
      <DarkTooltip anchor={active !== null ? anchor : null}>
        {active !== null && <ChartTooltipContent title={pointHeader(range, active, n)}>
          {readout ? readout(active) : series.map(s => {
            const v = s.values[active];
            return <ChartTooltipRow key={s.key} indicator={<SeriesSwatch tone={s.tone}/>} label={s.label} value={v == null ? 'No data' : valueFormat(v)}/>;
          })}
        </ChartTooltipContent>}
      </DarkTooltip>
    </>}
  </div>;
}

/**
 * A line that draws itself in from its first point over --dur-draw, ease-out. Its dash is its own measured length,
 * re-measured as live data reshapes it, so a drawn line stays whole.
 */
function DrawPath({d, drawn}: {d: string; drawn: boolean}) {
  const ref = useRef<SVGPathElement>(null);
  const [length, setLength] = useState(0);
  useLayoutEffect(() => {
    const next = Math.ceil(ref.current?.getTotalLength() ?? 0) + 2;
    if (next !== length) setLength(next);
  }, [d, length]);
  const vars = {'--fs-len': `${length || 1}`, '--fs-off': drawn && length ? '0' : `${length || 1}`} as CSSProperties;
  return <path
    ref={ref}
    d={d}
    fill="none"
    strokeWidth={1.5}
    strokeLinejoin="miter"
    strokeLinecap="square"
    className={cn(
      'stroke-current [stroke-dasharray:var(--fs-len)] [stroke-dashoffset:var(--fs-off)] forced-colors:stroke-[CanvasText]',
      drawn && length > 0 && 'transition-[stroke-dashoffset] duration-(--dur-draw) ease-out',
    )}
    style={vars}
  />;
}

/** The legend entry for a threshold: a dashed fail-colour sample, then "Limit 78%". */
export function LimitKey({value}: {value: string}) {
  return <span className="inline-flex items-center gap-1.5 type-label-sm text-text-2">
    <svg aria-hidden width={14} height={8} viewBox="0 0 14 8" className="shrink-0 text-fail">
      <line x1={0} y1={4} x2={14} y2={4} strokeWidth={1.5} strokeDasharray="4 3" className="stroke-current"/>
    </svg>
    <span>Limit {value}</span>
  </span>;
}
