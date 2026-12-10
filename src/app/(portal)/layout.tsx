import {AppShell} from '@/components/fieldsort/shell';

export default function PortalLayout({children}: LayoutProps<'/'>) {
  return <AppShell>{children}</AppShell>;
}
