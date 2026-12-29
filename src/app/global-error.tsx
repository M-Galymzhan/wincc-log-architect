'use client';

import { ErrorFallback } from '../components/ErrorFallback';

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ru">
      <body style={{ margin: 0, colorScheme: 'light dark' }}>
        <title>WinCC Log Architect</title>
        <ErrorFallback retry={retry} />
      </body>
    </html>
  );
}
