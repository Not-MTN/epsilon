'use client';
import {useSyncExternalStore} from 'react';
import LocalAuthModal from './LocalAuthModal';
import CloudAuthModal from './CloudAuthModal';
import {getSyncStore, subscribeSync} from '@/lib/syncEngine';
import type {AuthUser} from '@/lib/auth';

/** Cloud sign-in when a database is configured; otherwise the existing local-only modal keeps working. */
export default function AuthModal({onClose, onSignedIn}: {onClose: () => void; onSignedIn: (u: AuthUser | null) => void}) {
  const store = useSyncExternalStore(subscribeSync, getSyncStore, getSyncStore);
  const cloud = store.state !== 'checking' && store.state !== 'unconfigured';
  if (!cloud) return <LocalAuthModal onClose={onClose} onSignedIn={onSignedIn} />;
  return <CloudAuthModal onClose={onClose} onSignedIn={onSignedIn} />;
}
