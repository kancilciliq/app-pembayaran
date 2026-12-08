import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function boot() {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const payload = await api.get('/auth/me');
        if (active) setUser(payload.data.user);
      } catch {
        if (active) logout();
      } finally {
        if (active) setLoading(false);
      }
    }

    boot();
    return () => {
      active = false;
    };
  }, [logout]);

  useEffect(() => {
    window.addEventListener('sibayar:unauthorized', logout);
    return () => window.removeEventListener('sibayar:unauthorized', logout);
  }, [logout]);

  const login = useCallback(async (identifier, password) => {
    const payload = await api.post('/auth/login', { username: identifier, password });
    setToken(payload.data.token);
    setUser(payload.data.user);
    return payload.data.user;
  }, []);

  const refresh = useCallback(async () => {
    const payload = await api.get('/auth/me');
    setUser(payload.data.user);
    return payload.data.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, refresh }),
    [user, loading, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  return context;
}
