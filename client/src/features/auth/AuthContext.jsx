import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api.onSignedOut(() => setUser(null));
    api.refresh().then(setUser).catch(() => {}).finally(() => setReady(true));
  }, []);

  const value = {
    user,
    ready,
    login: async (form) => setUser(await api.login(form)),
    verifyEmail: async (form) => setUser(await api.verifyEmail(form)),
    logout: async (everywhere) => { await api.logout(everywhere); setUser(null); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
