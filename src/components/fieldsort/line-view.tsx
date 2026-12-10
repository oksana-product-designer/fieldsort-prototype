'use client';

import Link from 'next/link';
import {useState} from 'react';
import {Button} from '@/components/sodium/ui/button';
import {DataList, DataListItem, DataListLabel, DataListValue} from '@/components/sodium/ui/data-list';
import {Table, TableBody, TableHead, TableHeader, TableRow} from '@/components/sodium/ui/table';
import {Tabs, TabsContent, TabsCount, TabsList, TabsTrigger} from '@/components/sodium/ui/tabs';
import {Icon, Edit, Launch} from '@/components/sodium/icon';
import {ABOUT, LINE_ABOUT, lineReportAge, type Machine} from '@/lib/fieldsort/mockData';
import {relativeTime} from '@/lib/fieldsort/time';
import {StateBadge} from './bits';
import {Cell, Row} from './table-rows';
import {AssignCustomerDialog, RemoteConnectDialog} from './row-actions';
import {PageTrail} from './page-trail';

/** A sorting line's page: who and where, remote access, its general facts and the machines it is assembled from. */
export function LineView({line}: {line: Machine}) {
  const [customer, setCustomer] = useState(line.customer);
  const [assigning, setAssigning] = useState(false);
  const [remote, setRemote] = useState(false);
  const machines = line.children ?? [];
  const offline = line.state === 'Inactive';

  const general: [string, string][] = [
    ['Date of Delivery', ABOUT.delivery],
    ['Warranty', `${ABOUT.warranty} (${ABOUT.warrantyLeft})`],
    ['Machine Type', line.type],
    ['Last Maintenance Date', `${LINE_ABOUT.lastMaintenance} (${LINE_ABOUT.maintenanceAge})`],
    ['Crop Type', LINE_ABOUT.cropType],
    ['Software Version', LINE_ABOUT.software],
  ];

  return <div className="flex flex-col gap-6 p-6 max-sm:p-4">
    <PageTrail line={line}/>
    {/* The same header as a machine's page: the type and number over a mono subtitle, and the page's status and
        action at the end. */}
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <div className="flex flex-col">
        <h1 className="type-title">{line.type} {line.objectNo}</h1>
        <span className="type-code text-text-2">{machines.length} {machines.length === 1 ? 'machine' : 'machines'} on the line</span>
      </div>
      <div className="ms-auto flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:ms-0">
        <StateBadge state={line.state}/>
        <span className="type-code-sm text-text-2">Updated {relativeTime(lineReportAge(line)).toLowerCase()}</span>
        {offline && <span id="remote-off" className="sr-only">Remote access is unavailable while the line is offline.</span>}
        <Button disabled={offline} aria-describedby={offline ? 'remote-off' : undefined} onClick={() => setRemote(true)}>
          <Icon icon={Launch}/>Remote access
        </Button>
      </div>
    </div>

    <DataList>
      <DataListItem>
        <DataListLabel>Customer</DataListLabel>
        <DataListValue prose>
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={customer ? undefined : 'text-text-3'}>{customer ?? 'Unassigned'}</span>
            <Button variant="ghost" size="sm" onClick={() => setAssigning(true)}>
              {/* Green like the page's other inline actions (View all events), so it reads as clickable without a slab. */}
              <span className="inline-flex items-center gap-1.5 text-accent-text"><Icon icon={Edit}/>{customer ? 'Reassign' : 'Assign'}</span>
            </Button>
          </span>
        </DataListValue>
      </DataListItem>
      <DataListItem>
        <DataListLabel>Location</DataListLabel>
        <DataListValue prose>{line.location}</DataListValue>
      </DataListItem>
    </DataList>


    <Tabs defaultValue="general">
      <TabsList>
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="assembly">Assembly <TabsCount>{machines.length + 1}</TabsCount></TabsTrigger>
      </TabsList>
      <TabsContent value="general" className="pt-4">
        <DataList orientation="vertical">
          {general.map(([label, value]) => <DataListItem key={label}>
            <DataListLabel>{label}</DataListLabel>
            <DataListValue prose>{value}</DataListValue>
          </DataListItem>)}
        </DataList>
      </TabsContent>
      <TabsContent value="assembly" className="pt-4">
        <Table aria-label={`Assembly of line ${line.objectNo}`} className="min-w-lg">
          <TableHeader>
            <TableRow>
              <TableHead>Object No.</TableHead>
              <TableHead>Serial No.</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>State</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <Row>
              <Cell mono>{line.objectNo}</Cell>
              <Cell mono className="text-text-3">{line.serialNo ?? '—'}</Cell>
              <Cell>{line.type}</Cell>
              <Cell><StateBadge state={line.state}/></Cell>
            </Row>
            {machines.map(machine => <Row key={machine.objectNo} fill="panel">
              <Cell mono className="ps-8">
                <Link href={`/machines/${machine.objectNo}`} className="text-text-1 underline-offset-2 hover:underline focus-visible:focus-ring">{machine.objectNo}</Link>
              </Cell>
              <Cell mono>{machine.serialNo}</Cell>
              <Cell>{machine.type}</Cell>
              <Cell><StateBadge state={machine.state}/></Cell>
            </Row>)}
          </TableBody>
        </Table>
      </TabsContent>
    </Tabs>

    <AssignCustomerDialog open={assigning} onOpenChange={setAssigning} line={line} current={customer} onAssign={setCustomer}/>
    <RemoteConnectDialog open={remote} onOpenChange={setRemote} machine={line}/>
  </div>;
}
