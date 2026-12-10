import type {Metadata} from 'next';
import {MachinesTable} from '@/components/fieldsort/machines-table';

export const metadata: Metadata = {title: 'Machines'};

export default function MachinesPage() {
  return <div className="flex flex-col gap-6 p-6 max-sm:p-4">
    <h1 className="type-title">Machines</h1>
    <MachinesTable/>
  </div>;
}
