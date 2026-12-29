'use client';

import { useEffect } from 'react';
import { ErrorFallback } from '../../components/ErrorFallback';

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorFallback retry={retry} />;
}
