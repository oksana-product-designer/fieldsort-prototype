import type {Metadata} from 'next';
import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import {MachineView} from '@/components/fieldsort/machine-view';
import {LineView} from '@/components/fieldsort/line-view';
import {Skeleton, SkeletonText} from '@/components/sodium/ui/skeleton';
import {MACHINES, findMachine} from '@/lib/fieldsort/mockData';

/** Every line and machine, so each page's title is built ahead of time. */
export function generateStaticParams() {
  return MACHINES.flatMap(line => [line, ...(line.children ?? [])]).map(m => ({id: m.objectNo}));
}

/** The page title names what the page is about, the same as its h1. */
export async function generateMetadata({params}: PageProps<'/machines/[id]'>): Promise<Metadata> {
  'use cache';
  const {id} = await params;
  const found = findMachine(id);
  if (!found) return {title: 'Machine not found'};
  return {title: found.parent ? `${found.machine.type} ${id}` : `Sorting line ${id}`};
}

async function Machine({params}: {params: PageProps<'/machines/[id]'>['params']}) {
  const {id} = await params;
  const found = findMachine(id);
  if (!found) notFound();
  // A sorting line has no telemetry of its own: its page holds its facts and the machines it is built from. The
  // telemetry dashboard belongs to a machine on a line.
  if (!found.parent) return <LineView line={found.machine}/>;
  const customer = found.parent.customer;
  return <MachineView machine={found.machine} line={found.parent} customer={customer}/>;
}

/** The page's shape while the machine id resolves. */
function Loading() {
  return <div className="flex flex-col gap-6 p-6" aria-busy>
    <SkeletonText type="heading" className="w-80"/>
    <Skeleton className="h-64 w-full"/>
    <Skeleton className="h-32 w-full"/>
  </div>;
}

export default function MachinePage({params}: PageProps<'/machines/[id]'>) {
  return <Suspense fallback={<Loading/>}><Machine params={params}/></Suspense>;
}
