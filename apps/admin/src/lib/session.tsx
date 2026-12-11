'use client';

import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DEFAULT_CONFIG, PublicConfig, SessionUser, api } from './api';

const TOKEN_KEY = 'metalart_admin_token';

interface Session {
  config: PublicConfig;
  /** false until the stored session has been checked */
  ready: boolean;
  user: SessionUser | null;
  token: string | null;
  loginWithGoogle(credential: string): Promise<void>;
  loginDev(email: string): Promise<void>;
  logout(): void;
}

const SessionContext = createContext<Session | null>(null);

type LoginResult = { token: string; user: SessionUser };

export function SessionProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    api<PublicConfig>('/config').then(setConfig).catch(() => undefined);
    const stored = window.localStorage.getItem(TOKEN_KEY);
    if (!stored) {
      setReady(true);
      return;
    }
    api<SessionUser>('/auth/me', { token: stored })
      .then((u) => {
        setUser(u);
        setToken(stored);
      })
      .catch(() => window.localStorage.removeItem(TOKEN_KEY))
      .finally(() => setReady(true));
  }, []);

  const accept = useCallback((r: LoginResult) => {
    window.localStorage.setItem(TOKEN_KEY, r.token);
    setToken(r.token);
    setUser(r.user);
  }, []);

  const value = useMemo<Session>(
    () => ({
      config,
      ready,
      user,
      token,
      loginWithGoogle: async (credential) =>
        accept(await api<LoginResult>('/auth/google', { body: { credential } })),
      loginDev: async (email) =>
        accept(await api<LoginResult>('/auth/dev', { body: { email } })),
      logout: () => {
        window.localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      },
    }),
    [config, ready, user, token, accept],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
