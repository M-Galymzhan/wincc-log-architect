'use client';

import { useEffect } from 'react';
import { APP_VERSION } from '../lib/version';

/** Registers the service worker, which stores the whole application for work without a network. */
export function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData) return;

    const prepare = async () => {
      const build = process.env.NEXT_PUBLIC_BUILD_ID || APP_VERSION;
      await navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(build)}`);
      const registration = await navigator.serviceWorker.ready;
      // Adds what an interrupted download has left out; nothing is loaded twice
      registration.active?.postMessage({ type: 'COMPLETE_CACHE' });
    };

    // The first screen must not compete with this for the network
    const timer = window.setTimeout(() => {
      prepare().catch(() => {
        // Private mode or blocked storage: the site keeps working online
      });
    }, 2_000);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
