import type { Metadata, Viewport } from 'next';
import React from 'react';
import { notFound } from 'next/navigation';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '../globals.css';
import { OfflineSupport } from '../../components/OfflineSupport';
import { ProjectProvider } from '../../hooks/useProjectStore';
import { SITE_URL } from '../../lib/routeSeo';

/** Only /ru and /en exist; any other first segment is a 404 decided by the router. */
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ lang: 'ru' }, { lang: 'en' }];
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8FAFC' },
    { media: '(prefers-color-scheme: dark)', color: '#0B1120' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Siemens WinCC Log & Storage Architect',
    template: '%s',
  },
  description:
    'Engineering archive calculator for Siemens WinCC Unified (SQLite & MS SQL), Comfort / RT Advanced (RDB/CSV), and WinCC Professional / V7-V8.',
  authors: [{ name: 'M-Galymzhan', url: 'https://github.com/M-Galymzhan' }],
  creator: 'M-Galymzhan',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: 'nBx0GzmBVShlot-mQstVXw77mBRJ1eCBGgCYkDNrMDE',
    yandex: '1a5f55f8fb175a8c',
    other: {
      'msvalidate.01': '22C81DFDE9BEA178D20BC10BC163F3F5',
    },
  },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('wincc_theme');var d=t?t==='dark':true;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

/** Root layout: it sits under [lang] so that the served HTML already carries the right language. */
export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') notFound();

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased min-h-screen">
        <ProjectProvider initialLang={lang}>{children}</ProjectProvider>
        <OfflineSupport />
      </body>
    </html>
  );
}
