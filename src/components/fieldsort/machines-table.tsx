'use client';

import Link from 'next/link';
import {useEffect, useMemo, useState} from 'react';
import {cn} from '@/lib/sodium/utils';
import {Button} from '@/components/sodium/ui/button';
import {Input} from '@/components/sodium/ui/input';
import {ComboboxField} from '@/components/sodium/ui/combobox';
import {Table, TableBody, TableEmpty, TableHead, TableHeader, TableRow} from '@/components/sodium/ui/table';
import {Cell, Row} from './table-rows';
import {PaginationNav} from '@/components/sodium/ui/pagination';
import {Tooltip, TooltipContent, TooltipProvider, TooltipTrigger} from '@/components/sodium/ui/tooltip';
import {Icon, ChevronRight} from '@/components/sodium/icon';
import {COUNTRIES, MACHINES, type Machine, type MachineState} from '@/lib/fieldsort/mockData';
import {UptimeStrip} from './blocks';
import {StateBadge} from './bits';
import {AssignCustomerDialog, LineMenu, MachineMenu, RemoteConnectDialog} from './row-actions';

type SortKey = 'objectNo' | 'customer' | 'state';
const stateRank: Record<MachineState, number> = {Inactive: 0, Maintenance: 1, Active: 2};
const COLUMNS = 9;
const PER_PAGE = 10;

/** Text that may not fit: an ellipsis, and the whole text in a tooltip. */
function Truncated({text, muted}: {text: string; muted?: boolean}) {
  return <Tooltip>
    <TooltipTrigger render={<span/>} className={cn('block truncate', muted && 'text-text-3')}>{text}</TooltipTrigger>
    <TooltipContent>{text}</TooltipContent>
  </Tooltip>;
}

/** Child rows open and close by height over --dur-wipe; they stay mounted until the close has played. */
function useExpand(open: boolean) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    const ms = parseFloat(getComputedStyle(document.body).getPropertyValue('--dur-wipe')) || 0;
    const timer = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(timer);
  }, [open]);
  return {mounted, shown};
}

// Sticky cells take the row's own fill, so the hover and the child rows' panel show through them.
const stickyStart = 'sticky start-0 z-(--z-raised)';
// State is pinned beside the menu from 769 wide; on a phone it scrolls with the rest, so the screen is not shared by
// two pinned columns and the middle ones have room.
const stickyEnd = 'min-[769px]:sticky end-(--fs-menu-col) z-(--z-raised)';
const stickyMenu = 'sticky end-0 z-(--z-raised)';
/** Sticky cells take the row's fill, its hover wash included, so nothing scrolls through them. */
// Pinned cells cover the cells scrolling under them, so they need an opaque fill: the row's own surface, with the row
// hover wash (4% ink, translucent) laid over it as an image while the pointer is on the row.
const parentFill = 'bg-page group-hover/row:bg-(image:--fs-hover-wash)';
const childFill = 'bg-panel group-hover/row:bg-(image:--fs-hover-wash)';

function ObjectLink({id}: {id: string}) {
  return <Link href={`/machines/${id}`} className="text-text-1 underline-offset-2 hover:underline focus-visible:focus-ring">{id}</Link>;
}

/** A sorting line: its number opens the line page, and its menu assigns the customer. */
function ParentRow({line, customer, open, onToggle, onAssign}: {line: Machine; customer: string | null; open: boolean; onToggle: () => void; onAssign: () => void}) {
  const kids = line.children?.length ?? 0;
  return <Row>
    <Cell className="pe-0">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-expanded={open}
        aria-label={`${open ? 'Hide' : 'Show'} the ${kids === 1 ? 'machine' : `${kids} machines`} on line ${line.objectNo}`}
        onClick={onToggle}
      ><Icon icon={ChevronRight} className={cn('transition-transform duration-(--dur-wipe) ease-out', open && 'rotate-90')}/></Button>
    </Cell>
    <Cell mono className={cn(stickyStart, parentFill)}><ObjectLink id={line.objectNo}/></Cell>
    <Cell mono className="text-text-3">{line.serialNo ?? '—'}</Cell>
    <Cell>{customer ? <Truncated text={customer}/> : <span className="text-text-3">Unassigned</span>}</Cell>
    <Cell>{line.type}</Cell>
    <Cell><Truncated text={line.location}/></Cell>
    <Cell><UptimeStrip blocks={line.uptime}/></Cell>
    <Cell className={cn(stickyEnd, parentFill)}><StateBadge state={line.state}/></Cell>
    <Cell className={cn(stickyMenu, parentFill, 'text-end')}><LineMenu line={line} customer={customer} onAssign={onAssign}/></Cell>
  </Row>;
}

function ChildRows({machine, open, onRemote}: {machine: Machine; open: boolean; onRemote: (child: Machine) => void}) {
  const {mounted, shown} = useExpand(open);
  if (!mounted || !machine.children) return null;
  // Each cell's content opens from no height to a row, so the rows slide open rather than appear.
  const cell = (content: React.ReactNode) => <div className={cn('flex items-center overflow-y-clip transition-[max-height] duration-(--dur-wipe) ease-out', shown ? 'max-h-[max(var(--row),var(--control))]' : 'max-h-0')}>
    <div className="flex h-(--row) min-w-0 flex-1 items-center">{content}</div>
  </div>;
  return <>{machine.children.map(child => <Row key={child.objectNo} fill="panel">
    <Cell className="h-auto"/>
    <Cell mono className={cn(stickyStart, childFill, 'h-auto')}>{cell(<ObjectLink id={child.objectNo}/>)}</Cell>
    <Cell mono className="h-auto">{cell(child.serialNo)}</Cell>
    <Cell className="h-auto">{cell(<span className="text-text-3">Same Customer</span>)}</Cell>
    <Cell className="h-auto">{cell(child.type)}</Cell>
    <Cell className="h-auto">{cell(<span className="text-text-3">Same Location</span>)}</Cell>
    <Cell className="h-auto">{cell(<UptimeStrip blocks={child.uptime} className="flex-1"/>)}</Cell>
    <Cell className={cn(stickyEnd, childFill, 'h-auto')}>{cell(<StateBadge state={child.state}/>)}</Cell>
    <Cell className={cn(stickyMenu, childFill, 'h-auto')}>{cell(<span className="ms-auto"><MachineMenu machine={child} onRemote={() => onRemote(child)}/></span>)}</Cell>
  </Row>)}</>;
}

export function MachinesTable() {
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState<string | null>(null);
  const [sort, setSort] = useState<{key: SortKey; dir: 'asc' | 'desc'} | null>(null);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  // Customers assigned here, by line; no backend, so they last until the page reloads.
  const [assigned, setAssigned] = useState<Record<string, string>>({});
  const [assigning, setAssigning] = useState<{open: boolean; line: Machine | null}>({open: false, line: null});
  const [remote, setRemote] = useState<{open: boolean; machine: Machine | null; line: Machine | null}>({open: false, machine: null, line: null});

  const customerOf = (line: Machine) => assigned[line.objectNo] ?? line.customer;
  const q = query.trim().toLowerCase();
  const childMatches = (line: Machine) => !!q && (line.children ?? []).some(c => [c.objectNo, c.serialNo ?? '', c.type].some(v => v.toLowerCase().includes(q)));

  const rows = useMemo(() => {
    const list = MACHINES.filter(m => {
      if (country && m.country !== country) return false;
      if (!q) return true;
      return [m.objectNo, assigned[m.objectNo] ?? m.customer ?? 'Unassigned', m.location].some(v => v.toLowerCase().includes(q)) || childMatches(m);
    });
    if (!sort) return list;
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sort.key === 'state') return (stateRank[a.state] - stateRank[b.state]) * factor;
      if (sort.key === 'customer') {
        const ca = assigned[a.objectNo] ?? a.customer;
        const cb = assigned[b.objectNo] ?? b.customer;
        if (!ca) return 1;
        if (!cb) return -1;
        return ca.localeCompare(cb) * factor;
      }
      return a.objectNo.localeCompare(b.objectNo) * factor;
    });
    // childMatches reads q only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, country, sort, assigned]);

  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  const sortBy = (key: SortKey) => setSort(prev => (prev?.key !== key ? {key, dir: 'asc'} : prev.dir === 'asc' ? {key, dir: 'desc'} : null));
  const sortOf = (key: SortKey) => (sort?.key === key ? sort.dir : false);
  const toggle = (id: string) => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  // A search that finds a machine inside a line opens that line, so the match is in view.
  const search = (text: string) => {
    setQuery(text);
    setPage(1);
    const term = text.trim().toLowerCase();
    if (!term) return;
    const hits = MACHINES.filter(m => (m.children ?? []).some(c => [c.objectNo, c.serialNo ?? ''].some(v => v.toLowerCase().includes(term))));
    if (hits.length) setExpanded(prev => new Set([...prev, ...hits.map(m => m.objectNo)]));
  };

  return <TooltipProvider>
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          mode="search"
          aria-label="Search by object number, customer or location"
          placeholder="Search object, customer, location"
          className="w-80 max-sm:w-full"
          value={query}
          onChange={event => search(event.target.value)}
        />
        <ComboboxField
          aria-label="Country"
          items={COUNTRIES}
          value={country}
          onValueChange={value => { setCountry((value as string | null) ?? null); setPage(1); }}
          placeholder="All countries"
          emptyText="No countries match."
          showClear
          className="w-50 max-sm:w-full"
        />
      </div>

      <Table
        aria-label="Machines"
        className="min-w-(--fs-table-min) table-fixed"
        footer={<PaginationNav
          className="flex-1"
          size="sm"
          page={current}
          pages={pages}
          onPageChange={(next, event) => { event.preventDefault(); setPage(next); }}
        />}
      >
        <colgroup>
          <col className="w-10"/>
          {/* At phone width Object No. and State give up a little width. */}
          <col className="w-28 max-sm:w-24"/>
          <col className="w-24"/>
          <col/>
          <col className="w-32"/>
          <col/>
          <col className="w-64"/>
          <col className="w-40 max-sm:w-36"/>
          <col className="w-(--fs-menu-col)"/>
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead><span className="sr-only">Expand</span></TableHead>
            <TableHead className="sticky start-0 z-(--z-raised)" sort={sortOf('objectNo')} onSort={() => sortBy('objectNo')}>Object No.</TableHead>
            <TableHead>Serial No.</TableHead>
            <TableHead sort={sortOf('customer')} onSort={() => sortBy('customer')}>Customer</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Uptime · 24 h</TableHead>
            <TableHead className={stickyEnd} sort={sortOf('state')} onSort={() => sortBy('state')}>State</TableHead>
            <TableHead className="sticky end-0 z-(--z-raised)"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.length === 0 && <TableEmpty colSpan={COLUMNS} title="No machines match the search." description="Try another object number, customer or country."/>}
          {shown.map(line => <LineRows
            key={line.objectNo}
            line={line}
            customer={customerOf(line)}
            open={expanded.has(line.objectNo)}
            onToggle={() => toggle(line.objectNo)}
            onAssign={() => setAssigning({open: true, line})}
            onRemote={machine => setRemote({open: true, machine, line})}
          />)}
        </TableBody>
      </Table>
    </div>
    <AssignCustomerDialog
      open={assigning.open}
      onOpenChange={open => setAssigning(prev => ({...prev, open}))}
      line={assigning.line}
      current={assigning.line ? customerOf(assigning.line) : null}
      onAssign={customer => { const line = assigning.line; if (line) setAssigned(prev => ({...prev, [line.objectNo]: customer})); }}
    />
    <RemoteConnectDialog
      open={remote.open}
      onOpenChange={open => setRemote(prev => ({...prev, open}))}
      machine={remote.machine}
      line={remote.line}
    />
  </TooltipProvider>;
}

function LineRows({line, customer, open, onToggle, onAssign, onRemote}: {
  line: Machine; customer: string | null; open: boolean; onToggle: () => void; onAssign: () => void; onRemote: (machine: Machine) => void;
}) {
  return <>
    <ParentRow line={line} customer={customer} open={open} onToggle={onToggle} onAssign={onAssign}/>
    <ChildRows machine={line} open={open} onRemote={onRemote}/>
  </>;
}

