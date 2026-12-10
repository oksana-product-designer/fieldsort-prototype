'use client';

import Link from 'next/link';
import {useState} from 'react';
import {Button} from '@/components/sodium/ui/button';
import {ComboboxField} from '@/components/sodium/ui/combobox';
import {Field, FieldLabel} from '@/components/sodium/ui/field';
import {Dialog, DialogAction, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/sodium/ui/dialog';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLinkItem, DropdownMenuSeparator, DropdownMenuTrigger} from '@/components/sodium/ui/dropdown-menu';
import {toast} from '@/components/sodium/ui/toast';
import {Icon, OverflowMenuHorizontal} from '@/components/sodium/icon';
import {CUSTOMERS, type Machine} from '@/lib/fieldsort/mockData';

// The row menus of the machine list, and the two dialogs their actions open. A sorting line is where a customer is
// assigned; a machine on the line is what has a dashboard and a computer to connect to.

/** A request to the (absent) backend: resolves after a short wait, so the dialogs show their pending state. */
const request = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const copy = (text: string) => navigator.clipboard?.writeText(text);

function MenuTrigger({label}: {label: string}) {
  return <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={label}/>}>
    <Icon icon={OverflowMenuHorizontal}/>
  </DropdownMenuTrigger>;
}

export function LineMenu({line, customer, onAssign}: {line: Machine; customer: string | null; onAssign: () => void}) {
  return <DropdownMenu>
    <MenuTrigger label={`Actions for line ${line.objectNo}`}/>
    <DropdownMenuContent align="end">
      <DropdownMenuLinkItem render={<Link href={`/machines/${line.objectNo}`}/>}>Open line page</DropdownMenuLinkItem>
      <DropdownMenuItem onClick={onAssign}>{customer ? 'Reassign customer' : 'Assign customer'}</DropdownMenuItem>
      <DropdownMenuSeparator/>
      <DropdownMenuItem onClick={() => copy(line.objectNo)}>Copy object number</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}

export function MachineMenu({machine, onRemote}: {machine: Machine; onRemote: () => void}) {
  const offline = machine.state === 'Inactive';
  return <DropdownMenu>
    <MenuTrigger label={`Actions for ${machine.type} ${machine.objectNo}`}/>
    <DropdownMenuContent align="end">
      <DropdownMenuLinkItem render={<Link href={`/machines/${machine.objectNo}`}/>}>Open machine page</DropdownMenuLinkItem>
      <DropdownMenuItem disabled={offline} onClick={onRemote}>{offline ? 'Remote connect (offline)' : 'Remote connect'}</DropdownMenuItem>
      <DropdownMenuSeparator/>
      <DropdownMenuItem onClick={() => copy(machine.objectNo)}>Copy object number</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}

/** Picks the customer a sorting line belongs to. The machines on the line follow it. */
export function AssignCustomerDialog({open, onOpenChange, line, current, onAssign}: {
  open: boolean; onOpenChange: (open: boolean) => void; line: Machine | null; current: string | null; onAssign: (customer: string) => void;
}) {
  const [choice, setChoice] = useState<string | null>(current);
  const [lastLine, setLastLine] = useState(line);
  // A new line starts from its own customer.
  if (line !== lastLine) {
    setLastLine(line);
    setChoice(current);
  }
  const verb = current ? 'reassign customer of line' : 'assign customer to line';
  const machines = line?.children?.length ?? 0;
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent size="sm">
      <DialogHeader><DialogTitle>{verb} {line?.objectNo}</DialogTitle></DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        <DialogDescription>
          {current ? `Now with ${current}. ` : 'No customer yet. '}
          The {machines === 1 ? 'machine' : `${machines} machines`} on the line move with it.
        </DialogDescription>
        <Field>
          <FieldLabel>Customer</FieldLabel>
          <ComboboxField items={CUSTOMERS} value={choice} onValueChange={value => setChoice(value as string | null)} placeholder="Search customers" emptyText="No customers match."/>
        </Field>
      </DialogBody>
      <DialogFooter>
        <DialogClose>Cancel</DialogClose>
        <DialogAction
          disabled={!choice || choice === current}
          pendingLabel="Saving"
          onAction={() => request(500).then(() => { if (choice) onAssign(choice); })}
        >{current ? 'Reassign customer' : 'Assign customer'}</DialogAction>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

/** Opens a remote session to a machine's computing modules, or to a whole sorting line when line is left out. */
export function RemoteConnectDialog({open, onOpenChange, machine, line = null}: {
  open: boolean; onOpenChange: (open: boolean) => void; machine: Machine | null; line?: Machine | null;
}) {
  const name = machine ? `${machine.type} ${machine.objectNo}` : '';
  const where = line ? `${name} on line ${line.objectNo}` : name;
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent size="sm">
      <DialogHeader><DialogTitle>remote connect {machine?.objectNo}</DialogTitle></DialogHeader>
      <DialogBody>
        <DialogDescription>
          Opens a remote session to the computing modules of {where}. The operator panel shows
          that a session is active, and it ends after 30 minutes without input.
        </DialogDescription>
      </DialogBody>
      <DialogFooter>
        <DialogClose>Cancel</DialogClose>
        <DialogAction
          pendingLabel="Connecting"
          onAction={() => request(1200).then(() => { toast.success('Remote session started', {description: line ? `${name}, line ${line.objectNo}.` : `${name}.`}); })}
        >Connect</DialogAction>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
