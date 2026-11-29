import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { initFirebase, type FirebaseStatus } from './index';

type State = { status: 'loading' } | { status: 'ready'; info: FirebaseStatus } | { status: 'error'; error: string };

const Ctx = createContext<State>({ status: 'loading' });

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    initFirebase()
      .then((info) => setState({ status: 'ready', info }))
      .catch((e: unknown) => setState({ status: 'error', error: e instanceof Error ? e.message : String(e) }));
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useFirebase = () => useContext(Ctx);
