import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '404 | WinCC Log Architect',
  robots: { index: false },
};

const linkStyle = { color: '#22C4D6', fontWeight: 600 };

/** Used for addresses outside /ru and /en, where no layout exists. */
export default function GlobalNotFound() {
  return (
    <html lang="ru">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#0B1120',
          color: '#F8FAFC',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <main style={{ padding: 24, maxWidth: 520 }}>
          <h1 style={{ fontSize: 24, margin: '0 0 12px' }}>Такой страницы нет</h1>
          <p style={{ lineHeight: 1.6 }}>
            Откройте{' '}
            <Link href="/ru" style={linkStyle}>
              калькулятор архивов WinCC
            </Link>
            .
          </p>
          <p lang="en" style={{ lineHeight: 1.6, color: '#94A3B8' }}>
            This page does not exist. Open the{' '}
            <Link href="/en" style={linkStyle}>
              WinCC log calculator
            </Link>
            .
          </p>
        </main>
      </body>
    </html>
  );
}
