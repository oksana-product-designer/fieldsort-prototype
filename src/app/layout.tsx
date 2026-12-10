import type {Metadata} from 'next';
import {Geist_Mono, Inter} from 'next/font/google';
import '@/components/sodium/styles.css';
import '@/styles/fieldsort-theme.css';
import {SodiumPortalProvider} from '@/lib/sodium/portal';
import {Toaster} from '@/components/sodium/ui/toast';

const inter = Inter({variable: '--font-inter', subsets: ['latin']});
const geistMono = Geist_Mono({variable: '--font-geist-mono', subsets: ['latin']});

export const metadata: Metadata = {
  // Each page names itself first, so tabs, history and screen readers can tell them apart.
  title: {template: '%s · Fieldsort', default: 'Fieldsort'},
  description: 'Machine monitoring for sorting and grading lines',
};

export default function RootLayout({children}: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable}`}>
      <body className="sodium min-h-dvh bg-page text-text-1">
        <SodiumPortalProvider>{children}<Toaster/></SodiumPortalProvider>
      </body>
    </html>
  );
}
