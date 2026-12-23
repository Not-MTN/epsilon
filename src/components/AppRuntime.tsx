'use client';
import {useEffect, useState} from 'react';
import {startSyncEngine} from '@/lib/syncEngine';

/** Mounts the sync engine and, in production builds only, the service worker with its update toast. */
export default function AppRuntime() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    startSyncEngine();
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker
      .register('/sw.js', {scope: '/'})
      .then(reg => {
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const next = reg.installing;
          next?.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) setWaiting(next);
          });
        });
      })
      .catch(() => {});
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);

  if (!waiting) return null;
  return (
    <div className="sw-update" role="status">
      <span>نسخه جدید اپسیلون آماده است</span>
      <button type="button" className="primary" onClick={() => waiting.postMessage({type: 'SKIP_WAITING'})}>
        بروزرسانی
      </button>
    </div>
  );
}
