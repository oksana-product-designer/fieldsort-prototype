'use client';

import Link from 'next/link';
import {BreadcrumbTrail} from '@/components/sodium/ui/breadcrumb';
import type {Machine} from '@/lib/fieldsort/mockData';

/**
 * The path to an inner page: Machines, then the sorting line, then the machine on it. The last crumb is the page
 * itself. Names with numbers are values, so they read in mono as written.
 */
export function PageTrail({line, machine}: {line: Machine; machine?: Machine}) {
  const items = [
    {label: 'Machines', href: '/machines'},
    {label: `Sorting line ${line.objectNo}`, href: machine ? `/machines/${line.objectNo}` : undefined, value: true},
    ...(machine ? [{label: `${machine.type} ${machine.objectNo}`, value: true}] : []),
  ];
  // The page's gap is 24px; the trail sits closer to the title it leads into.
  return <BreadcrumbTrail className="-mb-3" items={items} renderLink={href => <Link href={href}/>}/>;
}
