import { createContext, useState, useContext, useEffect } from 'react';
import authService, { AUTH_CHANGE_EVENT } from '../services/auth.service';

const AuthContext = createContext();

function readSessionUser() {
  return authService.isAuthenticated() ? authService.getUser() : null;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readSessionUser);

  // authService owns the stored session; follow it so a login, logout or
  // profile save anywhere in the app is reflected here immediately.
  useEffect(() => {
    const sync = () => setUser(readSessionUser());
    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const login = (token, userData) => {
    authService.setAuth({ token, user: userData });
  };

  const logout = () => {
    authService.clearAuth();
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading: false }}>
      {children}
    </AuthContext.Provider>
  );
};

// The hook lives beside its provider; fast refresh just reloads this file in full.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
