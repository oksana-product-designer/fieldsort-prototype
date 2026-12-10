'use client';

import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {cn} from '@/lib/sodium/utils';
import {Button} from '@/components/sodium/ui/button';
import {SegmentedControl, SegmentedControlItem} from '@/components/sodium/ui/segmented-control';
import {TooltipProvider} from '@/components/sodium/ui/tooltip';
import {StemChart} from '@/components/sodium/ui/stem-chart';
import {useDrawn} from '@/components/sodium/ui/chart-parts';
import {Meter} from '@/components/sodium/ui/meter';
import {TableBody, TableHead, TableHeader, TableRow, tableClassName} from '@/components/sodium/ui/table';
import {useScrollTabStop} from '@/lib/sodium/scroll';
import {DataList, DataListItem, DataListLabel, DataListValue} from '@/components/sodium/ui/data-list';
import {Icon, Checkmark, WarningAlt} from '@/components/sodium/icon';
import {
  ABOUT, LIMITS, M2_LAST, MEMORY_TOTAL_GB, MODULES, machinePhoto, runningHours,
  type Machine, type ModuleId,
} from '@/lib/fieldsort/mockData';
import {NOW, RANGES, axisTicks, clock, relativeTime, type RangeKey} from '@/lib/fieldsort/time';
import {useLiveBlocks, useLiveFeed} from './use-live-feed';
import {TimeChart, LimitKey, SeriesSwatch, type SeriesTone} from './time-chart';
import {AirStrip, BlockKey, ModuleUptimeRow, UptimeStrip} from './blocks';
import {HealthBadge, InfoTip, LiveIndicator, TweenNumber} from './bits';
import {Cell, Row} from './table-rows';
import {PageTrail} from './page-trail';
import {HourlyStems} from './hourly-stems';

// ---------- Small parts ----------

const fmt = (digits: number) => (v: number) => v.toFixed(digits);
const stats = (values: number[]) => ({
  min: Math.min(...values),
  max: Math.max(...values),
  avg: values.reduce((a, b) => a + b, 0) / values.length,
});

/** A section's heading and its status, over the regions it holds. */
function Section({title, badge, children}: {title: string; badge?: ReactNode; children: ReactNode}) {
  const id = title.toLowerCase().replace(/\s+/g, '-');
  return <section aria-labelledby={id} className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-3">
      <h2 id={id} className="type-heading">{title}</h2>
      {badge}
    </div>
    {children}
  </section>;
}

/** A mono label in capitals, with an info tip when it has one. */
function TileLabel({children, info, id}: {children: ReactNode; info?: string; id?: string}) {
  return <div className="flex min-h-(--control-sm) items-center gap-1">
    <h3 id={id} className="type-label-sm text-text-2">{children}</h3>
    {info && <InfoTip label={info}/>}
  </div>;
}

/** A number in sans at a large size, its unit after it. */
function Figure({value, digits, unit, size = 'tile'}: {value: number; digits: number; unit: string; size?: 'hero' | 'tile'}) {
  return <p className={cn('flex items-baseline gap-1.5 text-text-1', size === 'hero' ? 'type-figure' : 'type-heading')}>
    <TweenNumber value={value} digits={digits}/>
    <span className="type-body-sm text-text-2">{unit}</span>
  </p>;
}

/** Tiles in a grid with hairline gaps in the line colour. */
function TileGrid({className, children}: {className?: string; children: ReactNode}) {
  return <div className={cn('grid gap-px border border-line bg-line', className)}>{children}</div>;
}

function Tile({className, children}: {className?: string; children: ReactNode}) {
  return <div className={cn('flex min-w-0 flex-col gap-2 bg-page p-inset', className)}>{children}</div>;
}

const moduleTone: Record<ModuleId, SeriesTone | 'muted'> = {m1: 'data-2', m2: 'muted', m3: 'data-3'};

// ---------- Charts ----------

/** True at phone width, where the hero chart is 160px tall. */
function usePhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = matchMedia('(max-width: 640px)');
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return phone;
}

function HeroChart({values, range}: {values: number[]; range: RangeKey}) {
  const phone = usePhone();
  const last = values[values.length - 1];
  const s = stats(values);
  return <section aria-label="Computing power usage" className="frame flex flex-col gap-3 p-inset">
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="flex flex-col gap-1">
        <TileLabel>Computing Power Usage</TileLabel>
        <Figure value={last} digits={2} unit="%" size="hero"/>
        <span className="type-code-sm text-text-2">{Math.round(LIMITS.power - last)} pt below limit</span>
      </div>
      <div className="flex flex-col items-end gap-2 max-sm:items-start">
        <dl className="flex gap-4 type-code-sm">
          {(['min', 'avg', 'max'] as const).map(k => <div key={k} className="flex gap-1.5">
            <dt className="type-label-sm text-text-3">{k}</dt>
            <dd className="text-text-1">{s[k].toFixed(2)}%</dd>
          </div>)}
        </dl>
        <LimitKey value={`${LIMITS.power}%`}/>
      </div>
    </div>
    <TimeChart
      label="Computing power usage"
      summary={`Computing power usage over the last ${RANGES[range].label}: now ${last.toFixed(2)}%, between ${s.min.toFixed(2)}% and ${s.max.toFixed(2)}%, limit ${LIMITS.power}%.`}
      series={[{key: 'power', label: 'Usage', values, tone: 'accent', area: true}]}
      domain={[20, 100]}
      gridlines={[40, 60, 80]}
      yFormat={v => `${v}%`}
      valueFormat={v => `${v.toFixed(2)}%`}
      limit={LIMITS.power}
      height={phone ? 160 : 200}
      range={range}
    />
  </section>;
}

function SparkTile({label, info, value, digits, unit, values, range, limit, legend, domain, average, className}: {
  label: string; info: string; value: number; digits: number; unit: string; values: number[]; range: RangeKey;
  limit?: number; legend?: ReactNode; domain?: [number, number];
  /** Print the selected range's average under the current value. */
  average?: boolean; className?: string;
}) {
  const s = stats(values);
  const pad = (s.max - s.min) * 0.15 || 1;
  return <Tile className={className}>
    <TileLabel info={info}>{label}</TileLabel>
    <Figure value={value} digits={digits} unit={unit}/>
    {average && <span className="type-code-sm text-text-2">Avg {s.avg.toFixed(digits)} {unit}</span>}
    {legend}
    <TimeChart
      spark
      label={label}
      summary={`${label} over the last ${RANGES[range].label}: now ${value.toFixed(digits)} ${unit}, between ${s.min.toFixed(digits)} and ${s.max.toFixed(digits)}.`}
      series={[{key: 'v', label, values, tone: 'accent'}]}
      domain={domain ?? [s.min - pad, s.max + pad]}
      valueFormat={v => `${v.toFixed(digits)} ${unit}`}
      limit={limit}
      height={44}
      range={range}
      className="mt-auto"
    />
  </Tile>;
}

/** The module charts' readout: M1, then M2 with its last value from before the window, then M3. */
function ModuleReadout({m1, m3, unit, digits, stale, staleAge}: {m1: number; m3: number; unit: string; digits: number; stale: number; staleAge: string}) {
  return <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1">
    <SeriesSwatch tone="data-2"/><span className="type-label-sm text-text-2">M1</span><span className="text-end type-code-sm text-text-1">{m1.toFixed(digits)}{unit}</span>
    <SeriesSwatch tone="muted" off/>
    <span className="flex items-center gap-2"><span className="type-label-sm text-text-3">M2</span><span className="type-code-sm text-text-3">{staleAge}</span></span>
    <span className="text-end type-code-sm text-fail-text">{stale.toFixed(1)}{unit}</span>
    <SeriesSwatch tone="data-3"/><span className="type-label-sm text-text-2">M3</span><span className="text-end type-code-sm text-text-1">{m3.toFixed(digits)}{unit}</span>
  </div>;
}

function ModuleLegend({limit}: {limit: string}) {
  const key = (tone: SeriesTone | 'muted', name: string, off?: boolean) => <span className={cn('inline-flex items-center gap-1.5 type-label-sm', off ? 'text-text-3' : 'text-text-2')}>
    <SeriesSwatch tone={tone} off={off}/>{name}{off && <span className="sr-only">, no data in this window</span>}
  </span>;
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
    {key('data-2', 'M1')}{key('muted', 'M2', true)}{key('data-3', 'M3')}<LimitKey value={limit}/>
  </div>;
}

function ModuleChart({title, m1, m3, range, domain, gridlines, unit, digits, limit, stale, staleAge}: {
  title: string; m1: number[]; m3: number[]; range: RangeKey; domain: [number, number]; gridlines: number[]; unit: string; digits: number; limit: number; stale: number; staleAge: string;
}) {
  const sep = unit === '%' ? '' : ' ';
  return <section aria-label={title} className="frame flex min-w-0 flex-col gap-2 p-inset">
    <TileLabel>{title}</TileLabel>
    <ModuleLegend limit={`${limit}${sep}${unit}`}/>
    <TimeChart
      label={title}
      summary={`${title} over the last ${RANGES[range].label}: module 1 now ${m1[m1.length - 1].toFixed(digits)}${sep}${unit}, module 3 now ${m3[m3.length - 1].toFixed(digits)}${sep}${unit}, module 2 sent no data in this window. Limit ${limit}${sep}${unit}.`}
      series={[
        {key: 'm1', label: 'M1', values: m1, tone: 'data-2'},
        {key: 'm2', label: 'M2', values: m1.map(() => null), tone: 'data-3'},
        {key: 'm3', label: 'M3', values: m3, tone: 'data-3'},
      ].filter(s => s.key !== 'm2') as {key: string; label: string; values: number[]; tone: SeriesTone}[]}
      domain={domain}
      gridlines={gridlines}
      yFormat={v => `${v}${unit === '%' ? '%' : '°'}`}
      valueFormat={v => `${v.toFixed(digits)}${sep}${unit}`}
      limit={limit}
      height={200}
      range={range}
      readout={i => <ModuleReadout m1={m1[i]} m3={m3[i]} unit={`${sep}${unit}`} digits={digits} stale={stale} staleAge={staleAge}/>}
    />
  </section>;
}

// ---------- Compressed air ----------

/** Runs of outage in the 48 half hours, as the first and last block of each. */
function outageRuns(out: boolean[]) {
  const runs: [number, number][] = [];
  out.forEach((down, i) => {
    if (!down) return;
    const run = runs[runs.length - 1];
    if (run && run[1] === i - 1) run[1] = i;
    else runs.push([i, i]);
  });
  return runs;
}

function AirSupply({out}: {out: boolean[]}) {
  const unavailable = out.filter(Boolean).length * 30;
  const available = 24 * 60 - unavailable;
  const runs = outageRuns(out);
  const hm = (min: number) => `${Math.floor(min / 60)} h ${min % 60} m`;
  const ticks = axisTicks('24h');
  // Block i runs from (48 - i) to (47 - i) half hours before now.
  const at = (halfHours: number) => clock(NOW - halfHours * 30 * 60_000);
  const times = runs.length === 1 ? 'once' : `${runs.length} times`;
  const summary = runs.length === 0
    ? 'Compressed air over the last 24 hours: available throughout.'
    : `Compressed air over the last 24 hours: unavailable ${times}, ${runs.map(([a, b]) => `${at(48 - a)} to ${b === 47 ? 'now' : at(47 - b)}`).join(', ')}.`;
  return <section aria-label="Compressed air supply" className="frame flex flex-col gap-3 p-inset">
    <TileLabel>Compressed air supply</TileLabel>
    <AirStrip out={out} label={summary}/>
    <div aria-hidden className="relative h-4">
      {ticks.map(t => <span
        key={t.index}
        className={cn('absolute top-0 start-(--at) type-micro text-text-3', t.index === 48 ? '-translate-x-full' : t.index > 0 && '-translate-x-1/2')}
        style={{'--at': `${(t.index / 48) * 100}%`} as React.CSSProperties}
      >{t.label}</span>)}
    </div>
    <div className="flex flex-wrap gap-x-5 gap-y-1">
      <BlockKey kind="running">Available · {hm(available)}</BlockKey>
      <BlockKey kind="down">Unavailable · {hm(unavailable)} · {times}</BlockKey>
    </div>
  </section>;
}

// ---------- Readings ----------

/** The warning icon's width, held empty after a value or heading so every right edge in a number column lines up. */
const WarnSlot = () => <span aria-hidden className="size-3.5 shrink-0"/>;

/** A number column's heading, ending where the values end rather than over their warning slot. */
function Slotted({children}: {children: ReactNode}) {
  return <span className="inline-flex items-center justify-end gap-1">{children}<WarnSlot/></span>;
}

function Readings({temps, disks, memory, ages}: {
  temps: Record<'m1' | 'm3', number>; disks: Record<'m1' | 'm3', number>; memory: Record<'m1' | 'm3', number>; ages: Record<ModuleId, string>;
}) {
  const drawn = useDrawn();
  const scroller = useRef<HTMLDivElement>(null);
  const tab = useScrollTabStop(scroller);
  // Built like the page's other regions: one frame, a label as its title, then the rows from Sodium's table recipes.
  return <section aria-labelledby="readings" className="frame flex flex-col">
    <div className="px-inset pt-inset pb-2"><TileLabel id="readings">Readings</TileLabel></div>
    <div ref={scroller} data-fs-scroll tabIndex={tab} role={tab === 0 ? 'region' : undefined} aria-labelledby={tab === 0 ? 'readings' : undefined} className="min-w-0 overflow-x-auto focus-visible:focus-ring-inset">
    <table aria-labelledby="readings" className={cn(tableClassName, 'min-w-xl')}>
    <TableHeader>
      <TableRow>
        <TableHead>Module</TableHead>
        <TableHead>Role</TableHead>
        <TableHead>Last update</TableHead>
        <TableHead numeric><Slotted>Disk</Slotted></TableHead>
        <TableHead numeric><Slotted>Memory free</Slotted></TableHead>
        <TableHead numeric><Slotted>Temp</Slotted></TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {MODULES.map(m => {
        const disk = m.stale ? m.disk : disks[m.id as 'm1' | 'm3'];
        const temp = m.stale ? m.temp : temps[m.id as 'm1' | 'm3'];
        const free = m.stale ? m.memoryGb : memory[m.id as 'm1' | 'm3'];
        const used = ((MEMORY_TOTAL_GB - free) / MEMORY_TOTAL_GB) * 100;
        // The warning follows the value. In the number columns the other rows keep an empty slot of its width, so the
        // values stay right-aligned with each other.
        const warn = m.stale ? <Icon icon={WarningAlt} size={14} label="Stale"/> : null;
        const slot = warn ?? <WarnSlot/>;
        return <Row key={m.id} fill={m.stale ? 'fail' : 'page'}>
          <Cell>{m.name}</Cell>
          <Cell className={cn(m.stale && 'text-fail-text')}>{m.role}</Cell>
          <Cell mono className={m.stale ? 'text-fail-text' : 'text-text-2'}><span className="inline-flex items-center gap-1.5">{ages[m.id]}{warn}</span></Cell>
          <Cell>
            <div className="flex items-center justify-end gap-2">
              <Meter size="sm" value={drawn ? disk : 0} warnAt={LIMITS.disk / 100} failAt={null} aria-label={`${m.name} disk usage`} className="w-16" {...(m.stale ? {'data-status': 'fail'} : {})}/>
              <span className={cn('inline-flex w-24 shrink-0 items-center justify-end gap-1 type-code', m.stale && 'text-fail-text')}>{m.stale ? disk.toFixed(3) : disk.toFixed(m.id === 'm1' ? 3 : 2)}%{slot}</span>
            </div>
          </Cell>
          <Cell>
            <div className="flex items-center justify-end gap-2">
              <Meter size="sm" value={drawn ? used : 0} warnAt={LIMITS.memory / 100} failAt={null} aria-label={`${m.name} memory used`} className="w-16"/>
              <span className={cn('inline-flex w-28 shrink-0 items-center justify-end gap-1 type-code', m.stale && 'text-fail-text')}>{free.toFixed(2)} GB{slot}</span>
            </div>
          </Cell>
          <Cell numeric className={cn(m.stale && 'text-fail-text')}><span className="inline-flex items-center justify-end gap-1">{temp.toFixed(2)} °C{slot}</span></Cell>
        </Row>;
      })}
    </TableBody>
    </table>
    </div>
  </section>;
}

// ---------- Aside ----------

function About({machine, line, customer}: {machine: Machine; line: Machine; customer: string | null}) {
  const [all, setAll] = useState(false);
  const items: [string, ReactNode][] = [
    ['Machine Type', machine.type],
    ['Sorting Line', <span key="l" className="type-code">{line.objectNo}</span>],
    ['Customer', customer ?? 'Unassigned'],
    ['Location', machine.location],
    ['Serial Number', <span key="s" className="type-code">{machine.serialNo ?? '—'}</span>],
    ['Date of Delivery', ABOUT.delivery],
    ['Warranty', <span key="w">{ABOUT.warranty} <span className="text-fail-text">({ABOUT.warrantyLeft})</span></span>],
  ];
  return <section aria-labelledby="about" className="frame flex flex-col">
    <div className="px-inset pt-inset"><TileLabel id="about">About Machine</TileLabel></div>
    {/* On a tablet the aside spans the page, so the photo and the details sit side by side. */}
    <div className="grid items-start gap-3 p-inset md:max-[1025px]:grid-cols-2">
      <div className="relative aspect-4/3 bg-panel">
        <Image
          src={machinePhoto(machine)}
          alt={`${machine.type} ${machine.objectNo}`}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1025px) 50vw, 360px"
          className="object-contain p-4"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <DataList orientation="vertical">
          {items.slice(0, all ? items.length : 3).map(([label, value]) => <DataListItem key={label}>
            <DataListLabel>{label}</DataListLabel>
            <DataListValue prose>{value}</DataListValue>
          </DataListItem>)}
        </DataList>
        <Button variant="ghost" size="sm" className="self-start" aria-expanded={all} onClick={() => setAll(v => !v)}>{all ? 'Show less' : 'Show more'}</Button>
      </div>
    </div>
  </section>;
}

// ---------- Page ----------

export function MachineView({machine, line, customer}: {machine: Machine; line: Machine; customer: string | null}) {
  const [range, setRange] = useState<RangeKey>('24h');
  const feed = useLiveFeed(range, machine.objectNo);
  const v = feed.values;
  const last = (key: keyof typeof v) => v[key][v[key].length - 1];

  const moduleAges: Record<ModuleId, string> = {
    m1: relativeTime(feed.ticks ? feed.sinceTick : MODULES[0].ageSec + feed.elapsed),
    m2: relativeTime(MODULES[1].ageSec + feed.elapsed),
    m3: relativeTime(feed.ticks ? feed.sinceTick : MODULES[2].ageSec + feed.elapsed),
  };
  const blocks = useLiveBlocks(feed, machine.objectNo, machine.uptime);
  const missed = blocks.missedHourly;
  const missedAvg = missed.reduce((a, b) => a + b, 0) / missed.length;
  // Bar i is the hour from 15:00 yesterday on; the last is the hour in progress.
  const missedHours = missed.map((_, i) => `${String((15 + i) % 24).padStart(2, '0')}:00`);
  const peak = missed.indexOf(Math.max(...missed));
  const low = missed.indexOf(Math.min(...missed));
  const airOut = blocks.air[blocks.air.length - 1];

  return <TooltipProvider>
    <div className="flex flex-col gap-6 p-6 max-sm:p-4">
      <PageTrail line={line} machine={machine}/>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex flex-col">
          <h1 className="type-title">{machine.type} {machine.objectNo}</h1>
          <Link href={`/machines/${line.objectNo}`} className="self-start type-code text-text-2 underline-offset-2 hover:underline focus-visible:focus-ring">Sorting line {line.objectNo}</Link>
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:ms-0">
          <LiveIndicator updated={relativeTime(feed.sinceTick)}/>
          <SegmentedControl aria-label="Time range" value={range} onValueChange={value => setRange(value as RangeKey)}>
            {(Object.keys(RANGES) as RangeKey[]).map(key => <SegmentedControlItem key={key} value={key}>{RANGES[key].label}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
      </div>

      <div className="grid items-start gap-6 min-[1025px]:grid-cols-[minmax(0,1fr)_clamp(var(--fs-aside-min),var(--fs-aside-share),var(--fs-aside-max))]">
        <div className="flex min-w-0 flex-col gap-8">
          <Section title={`${machine.type} Monitoring`} badge={<HealthBadge tone={machine.state === 'Active' ? 'ok' : 'fail'}>{machine.state}</HealthBadge>}>
            <HeroChart values={v.power} range={range}/>
            <TileGrid className="grid-cols-4 min-[1025px]:max-[1281px]:grid-cols-2 max-[769px]:grid-cols-2 max-sm:grid-cols-1">
              <Tile>
                <TileLabel info="Hours the machine ran in the last 24 hours">Uptime</TileLabel>
                <p className="flex items-baseline gap-1.5"><span className="type-heading">{runningHours(blocks.uptime)} h</span><span className="type-body-sm text-text-2">active</span></p>
                <UptimeStrip blocks={blocks.uptime} size="lg" total={false} className="mt-auto"/>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  <BlockKey kind="running">Running</BlockKey><BlockKey kind="idle">Idle</BlockKey><BlockKey kind="down">Down</BlockKey>
                </div>
              </Tile>
              <SparkTile average label="Belt Speed" info="Rolls passing per second" value={last('beltSpeed')} digits={3} unit="rolls/s" values={v.beltSpeed} range={range}/>
              <SparkTile average label="Belt Usage" info="Share of the belt carrying product" value={last('beltUsage')} digits={2} unit="%" values={v.beltUsage} range={range}/>
              <SparkTile average label="Missed Pulses" info="Sensor signal reliability metric" value={last('missed')} digits={3} unit="%" values={v.missed} range={range}/>
            </TileGrid>
          </Section>

          <Section
            title="Reject Separator Monitoring"
            badge={airOut ? <HealthBadge tone="fail">No compressed air available</HealthBadge> : <HealthBadge tone="ok">Compressed air available</HealthBadge>}
          >
            <AirSupply out={blocks.air}/>
            {/* Two tiles apart on a wide screen; stacked below that, where the hourly stems need the full width to read. */}
            <div className="grid gap-4 min-[1281px]:grid-cols-2">
              <SparkTile
                label="Computing Power Usage" info="Processor load of the separator's controller"
                value={last('rsPower')} digits={2} unit="%" values={v.rsPower} range={range}
                limit={LIMITS.power} domain={[20, 100]} legend={<LimitKey value={`${LIMITS.power}%`}/>}
                className="frame"
              />
              <Tile className="frame">
                <TileLabel info="Sensor signal reliability metric">Missed Pulses</TileLabel>
                <Figure value={last('missed')} digits={3} unit="%"/>
                {/* The facts a person looks for in the hours, so they need not read every stem. */}
                <p className="flex flex-wrap gap-x-3 gap-y-0.5 type-code-sm text-text-2">
                  <span>Hourly · avg {missedAvg.toFixed(2)}%</span>
                  <span>Peak {missed[peak].toFixed(1)}% at {missedHours[peak]}</span>
                  <span>Low {missed[low].toFixed(1)}% at {missedHours[low]}</span>
                </p>
                {/* On a desktop every hour's value is printed; narrower, the values move into a readout and the hours
                    are labelled every six. */}
                <StemChart
                  className="max-[1025px]:hidden"
                  label="Missed pulses per hour, last 24 hours"
                  data={missed.map((value, i) => ({hour: missedHours[i].slice(0, 2), value}))}
                  xKey="hour" valueKey="value" xLabel="Hour" valueLabel="Missed pulses"
                  tone="accent" area={false} height={140}
                  valueFormat={x => x.toFixed(1)}
                />
                <HourlyStems
                  className="min-[1025px]:hidden"
                  label="Missed pulses per hour, last 24 hours"
                  hours={missedHours} values={missed} valueLabel="Missed pulses" valueFormat={x => `${x.toFixed(1)}%`}
                  height={140}
                />
              </Tile>
            </div>
          </Section>

          <Section title="Computing Modules Monitoring">
            <section aria-label="Module uptime" className="frame flex flex-col gap-3 p-inset">
              <TileLabel>Uptime</TileLabel>
              <div className="flex flex-col gap-2">
                {MODULES.map((m, i) => <div key={m.id} className="flex items-center gap-3">
                  <span className="flex w-24 shrink-0 items-center gap-2 type-label-sm text-text-2">
                    <SeriesSwatch tone={moduleTone[m.id]} off={m.id === 'm2'}/>Module {i + 1}
                  </span>
                  <ModuleUptimeRow beats={blocks.modules[m.id]} name={`Module ${i + 1}`}/>
                </div>)}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <BlockKey kind="running">Running</BlockKey><BlockKey kind="down">Down</BlockKey><BlockKey kind="none">No data</BlockKey>
              </div>
            </section>
            <div className="grid gap-3 min-[769px]:grid-cols-2">
              <ModuleChart
                title="Temperature" m1={v.m1Temp} m3={v.m3Temp} range={range} domain={[30, 95]} gridlines={[40, 60, 80]}
                unit="°C" digits={2} limit={LIMITS.temp} stale={M2_LAST.temp} staleAge={moduleAges.m2}
              />
              <ModuleChart
                title="Disk usage" m1={v.m1Disk} m3={v.m3Disk} range={range} domain={[0, 100]} gridlines={[25, 50, 75]}
                unit="%" digits={2} limit={LIMITS.disk} stale={M2_LAST.disk} staleAge={moduleAges.m2}
              />
            </div>
            <Readings
              temps={{m1: last('m1Temp'), m3: last('m3Temp')}} disks={{m1: last('m1Disk'), m3: last('m3Disk')}}
              memory={{m1: last('m1Mem'), m3: last('m3Mem')}} ages={moduleAges}
            />
          </Section>
        </div>

        <aside className="min-w-0" aria-label="Machine details">
          <About machine={machine} line={line} customer={customer}/>
        </aside>
      </div>
    </div>
  </TooltipProvider>;
}

