'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {Suspense, useEffect, useRef, useState, type ReactNode} from 'react';
import {cn} from '@/lib/sodium/utils';
import {Button} from '@/components/sodium/ui/button';
import {Tag} from '@/components/sodium/ui/tag';
import {Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle} from '@/components/sodium/ui/sheet';
import {Icon, Cube, Enterprise, Launch, Logout, Menu, Notification, Settings} from '@/components/sodium/icon';
import {ACCOUNT, NOTIFICATIONS, SUPPORT} from '@/lib/fieldsort/mockData';

/** Three curved strokes in the accent, and the word. */
export function Logo() {
  return <Link href="/machines" className="inline-flex items-center gap-2 text-text-1 focus-visible:focus-ring" aria-label="Fieldsort, machines">
    <svg aria-hidden width={24} height={24} viewBox="0 0 24 24" fill="none" className="text-accent-text">
      <path d="M3 18 C 7 8, 13 5, 21 4" strokeWidth={2} strokeLinecap="square" className="stroke-current"/>
      <path d="M3 21 C 8 13, 14 10, 21 9.5" strokeWidth={2} strokeLinecap="square" className="stroke-current"/>
      <path d="M8 21.5 C 11 17, 15 15.5, 21 15" strokeWidth={2} strokeLinecap="square" className="stroke-current"/>
    </svg>
    <span className="type-heading-sm">Fieldsort</span>
  </Link>;
}

const NAV = [
  {href: '/machines', label: 'Machines', icon: Cube},
  {href: '/customers', label: 'Customers', icon: Enterprise},
];

function NavList({path, onNavigate}: {path: string | null; onNavigate?: () => void}) {
  return <nav aria-label="Main" className="flex flex-col gap-0.5 p-2">
    {NAV.map(item => {
      const active = path !== null && (path === item.href || path.startsWith(`${item.href}/`));
      return <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex h-(--control) items-center gap-2 px-3 type-label text-text-2 transition-colors duration-(--dur-state) focus-visible:focus-ring-inset pointer-coarse:h-11',
          active ? 'selected text-text-1' : 'hover:bg-hover hover:text-text-1',
        )}
      ><Icon icon={item.icon}/><span data-fs-side-label>{item.label}</span></Link>;
    })}
  </nav>;
}

function CurrentNav({onNavigate}: {onNavigate?: () => void}) {
  return <NavList path={usePathname()} onNavigate={onNavigate}/>;
}

/** The nav, its current page marked once the path is known; the links themselves render at once. */
function NavLinks({onNavigate}: {onNavigate?: () => void}) {
  return <Suspense fallback={<NavList path={null} onNavigate={onNavigate}/>}><CurrentNav onNavigate={onNavigate}/></Suspense>;
}

function SidebarFoot() {
  return <div data-fs-side-label className="mt-auto flex flex-col">
    <a
      href="https://fieldsort.example/knowledge"
      target="_blank"
      rel="noreferrer"
      className="flex h-(--control) items-center justify-between gap-2 px-5 type-label text-text-2 hover:text-text-1 focus-visible:focus-ring-inset"
    >Knowledge Center<Icon icon={Launch}/><span className="sr-only">(opens in a new tab)</span></a>
    <div className="flex flex-col gap-1 border-t border-line p-5">
      <span className="type-micro text-text-3">Contact support</span>
      <a href="tel:+31111230002" className="type-code-sm text-text-1 hover:underline focus-visible:focus-ring">{SUPPORT.phone}</a>
      <a href={`mailto:${SUPPORT.email}`} className="truncate type-code-sm text-text-1 hover:underline focus-visible:focus-ring">{SUPPORT.email}</a>
    </div>
  </div>;
}

function Header({onMenu}: {onMenu: () => void}) {
  return <header className="sticky top-0 z-(--z-raised) flex h-(--fs-header) shrink-0 items-center gap-3 border-b border-line bg-page px-4 min-[769px]:px-6">
    <Button variant="ghost" size="icon" className="min-[769px]:hidden" aria-label="Open menu" onClick={onMenu}><Icon icon={Menu}/></Button>
    <Logo/>
    <div className="ms-auto flex items-center gap-1">
      <span className="relative inline-flex">
        <Button variant="ghost" size="icon" aria-label={`Notifications, ${NOTIFICATIONS} new`}><Icon icon={Notification}/></Button>
        <Tag variant="fail" size="sm" count={NOTIFICATIONS} aria-hidden className="pointer-events-none absolute -top-1 -end-1"/>
      </span>
      <Button variant="ghost" size="icon" aria-label="Settings"><Icon icon={Settings}/></Button>
      <span aria-hidden className="mx-2 h-8 border-s border-line max-sm:hidden"/>
      <div className="flex items-center gap-2 max-sm:hidden">
        <span aria-hidden className="grid size-(--control) place-items-center border border-line bg-panel text-text-2"><Icon icon={Enterprise}/></span>
        <div className="flex min-w-0 flex-col">
          <span className="type-body-sm text-text-1">{ACCOUNT.name}</span>
          <span className="max-w-48 truncate type-code-sm text-text-3">{ACCOUNT.company}</span>
        </div>
      </div>
      <Button variant="ghost" size="icon" aria-label="Log out"><Icon icon={Logout}/></Button>
    </div>
  </header>;
}

export function AppShell({children}: {children: ReactNode}) {
  const [menu, setMenu] = useState(false);
  // Escape folds the rail: opened by keyboard, focus leaves it; opened by hover, it stays folded until the pointer
  // leaves, so it can be dismissed without moving the pointer (WCAG 1.4.13).
  const panel = useRef<HTMLDivElement>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const el = panel.current;
      if (event.key !== 'Escape' || !el) return;
      if (el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      if (el.matches(':hover')) setDismissed(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return <div className="flex min-h-dvh flex-col bg-page text-text-1">
    <Header onMenu={() => setMenu(true)}/>
    <div className="flex min-h-0 flex-1">
      {/* From 769 to 1280 wide the sidebar keeps only its icons, and opens over the page on hover or keyboard focus;
          fieldsort-theme.css holds that rail. Below 769 it moves into the menu sheet. */}
      <aside data-fs-side className="sticky top-(--fs-header) h-[calc(100dvh-var(--fs-header))] w-(--fs-sidebar) shrink-0 max-[769px]:hidden">
        <div ref={panel} data-fs-side-panel data-fs-dismissed={dismissed || undefined} onPointerLeave={() => setDismissed(false)} className="flex h-full flex-col border-e border-line bg-panel">
          <NavLinks/>
          <SidebarFoot/>
        </div>
      </aside>
      <main className="isolate min-w-0 flex-1">{children}</main>
    </div>
    <Sheet open={menu} onOpenChange={setMenu}>
      <SheetContent side="start">
        <SheetHeader><SheetTitle>Menu</SheetTitle></SheetHeader>
        <SheetBody className="flex flex-1 flex-col p-0">
          <NavLinks onNavigate={() => setMenu(false)}/>
          <SidebarFoot/>
        </SheetBody>
      </SheetContent>
    </Sheet>
  </div>;
}
