import { useSyncExternalStore } from 'react';

export const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, () => true);
}
