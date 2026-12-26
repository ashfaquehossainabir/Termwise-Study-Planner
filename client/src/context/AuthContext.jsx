import { createContext, useContext, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function applyTheme(theme) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  const next = dark ? 'dark' : 'light';
  const paint = () => { root.dataset.theme = next; };
  // Cross-fade the whole page where the browser can; otherwise switch at once.
  if (root.dataset.theme !== next && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(paint);
  } else {
    paint();
  }
  try {
    localStorage.setItem('termwise-theme', theme);
  } catch {
    // Storage is blocked: the theme still applies to this visit.
  }
}

export function AuthProvider({ children }) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['me'], queryFn: async () => (await api('/auth/me')).user, staleTime: Infinity });
  const user = query.data ?? null;
  const theme = user?.settings.theme;

  useEffect(() => {
    if (!theme) return undefined;
    applyTheme(theme);
    const system = matchMedia('(prefers-color-scheme: dark)');
    const update = () => applyTheme(theme);
    system.addEventListener('change', update);
    return () => system.removeEventListener('change', update);
  }, [theme]);

  // Drops the previous person's data whenever the account changes.
  const enter = ({ user: next }) => {
    client.removeQueries({ queryKey: ['data'] });
    client.setQueryData(['me'], next);
  };

  const value = {
    user,
    status: query.isPending ? 'loading' : query.isError && !query.data ? 'error' : 'ready',
    retry: query.refetch,
    enter,
    setUser: (next) => client.setQueryData(['me'], next),
    update: async (body) => client.setQueryData(['me'], (await api('/account', { method: 'PATCH', body })).user),
    logout: async () => {
      await api('/auth/logout', { method: 'POST' });
      enter({ user: null });
    },
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}
