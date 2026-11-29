import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ApiError,
  apiRequest,
  clearAuthTokens,
  getAuthToken,
  SESSION_EXPIRED_EVENT,
  setAuthTokens,
} from '@/api/http';
import { STORAGE_KEYS } from '@/config';
import type { AppProfile, SessionUser } from '@/types';

type AuthContextType = {
  user: SessionUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password?: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SessionUser | null>(() => {
    try {
      const token = getAuthToken();

      // Si el token no existe o es un remanente de demo viejo, invalidamos sesión previa
      if (!token || token.startsWith('demo-')) {
        clearAuthTokens();
        localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        return null;
      }

      const stored = localStorage.getItem(STORAGE_KEYS.SESSION_USER);
      if (stored) return JSON.parse(stored);
    } catch {}
    return null;
  });

  useEffect(() => {
    const token = getAuthToken();

    if (token && token.startsWith('demo-')) {
      clearAuthTokens();
      localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
      setUser(null);
      return;
    }

    // Si hay token válido pero no usuario en memoria, sincronizar perfil con /auth/me
    if (token && !user) {
      apiRequest<any>('/auth/me')
        .then((profile) => {
          const sessionUser: SessionUser = {
            userId: profile.userId || profile.id,
            email: profile.email,
            displayName: profile.displayName || profile.email,
            profile: (profile.role || profile.profile) as AppProfile,
            commerceId: profile.commerceId || null,
          };
          setUser(sessionUser);
          localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(sessionUser));
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 401) {
            clearAuthTokens();
            localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
            setUser(null);
          }
        });
    }
  }, []);

  // Si la sesión venció y no se pudo renovar, volvemos al login.
  useEffect(() => {
    const onExpired = () => {
      clearAuthTokens();
      localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
      setUser(null);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = async (email: string, password = ''): Promise<SessionUser> => {
    // Autenticación real contra distri-api
    const res = await apiRequest<{
      tokens?: {
        accessToken: string;
        refreshToken: string;
      };
      accessToken?: string;
      refreshToken?: string;
      user?: any;
    }>('/auth/login', {
      method: 'POST',
      body: { email: email.trim(), password },
    });

    const accessToken = res.tokens?.accessToken || res.accessToken;
    const refreshToken = res.tokens?.refreshToken || res.refreshToken;

    if (!accessToken) {
      throw new Error('El servidor no devolvió un token de acceso válido.');
    }

    setAuthTokens(accessToken, refreshToken);

    // Obtener información del usuario autenticado
    let sessionUser: SessionUser;
    const rawUser = res.user;
    if (rawUser) {
      sessionUser = {
        userId: rawUser.userId || rawUser.id,
        email: rawUser.email,
        displayName: rawUser.displayName || rawUser.email,
        profile: (rawUser.role || rawUser.profile) as AppProfile,
        commerceId: rawUser.commerceId || null,
      };
    } else {
      const me = await apiRequest<any>('/auth/me');
      sessionUser = {
        userId: me.userId || me.id,
        email: me.email,
        displayName: me.displayName || me.email,
        profile: (me.role || me.profile) as AppProfile,
        commerceId: me.commerceId || null,
      };
    }

    setUser(sessionUser);
    localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(sessionUser));
    return sessionUser;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {}
    clearAuthTokens();
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
    setUser(null);
  };

  const currentToken = getAuthToken();
  const hasValidToken = Boolean(currentToken) && !currentToken?.startsWith('demo-');
  const isAuthenticated = Boolean(user) && hasValidToken;
  const isAdmin = user?.profile === 'ADMIN' && hasValidToken;

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isAdmin,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
