import type {Metadata} from 'next';
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/sodium/ui/empty-state';

export const metadata: Metadata = {title: 'Customers'};

export default function Customers() {
  return <div className="flex flex-col gap-6 p-6">
    <h1 className="type-title">Customers</h1>
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Not part of this prototype</EmptyTitle>
        <EmptyDescription>The prototype covers the machines list and the machine page.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </div>;
}
