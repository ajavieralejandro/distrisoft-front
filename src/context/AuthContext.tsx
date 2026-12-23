import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ApiError,
  apiRequest,
  clearAuthTokens,
  getAuthToken,
  SESSION_EXPIRED_EVENT,
  setAuthTokens,
} from '@/api/http';
import { STORAGE_KEYS } from '@/config';
import type {
  AppProfile,
  AppWorkspace,
  SessionProfileMeta,
  SessionUser,
} from '@/types';

const ADMIN_CONSOLE_ONLY_ACTIONS: readonly string[] = [
  'accounting:read',
  'accounting:export',
  'stock_purchases:read',
  'stock_purchases:create',
  'stock_purchases:create_bulk',
  'products:read_cost',
  'products:create',
  'products:update',
  'products:update_stock',
  'products:update_visibility',
  'products:delete',
  'products:bulk_action',
  'products:excel_import',
  'products:excel_export',
  'categories:create',
  'categories:update',
  'categories:delete',
  'payments:create_all',
  'current_account:read_all',
  'current_account:read_detail',
  'current_account:register_payment',
  'current_account:create_adjustment',
  'current_account:update_credit_limit',
  'delivery:read_pool',
  'delivery:read_stock_transit',
  'delivery:trips_read_all',
  'delivery:trips_create',
  'delivery:vehicles_read',
  'delivery:vehicles_manage',
  'delivery:drivers_manage',
  'profiles:read',
  'profiles:manage',
  'users:read',
  'users:manage',
  'company:update',
];

export function resolveWebWorkspace(
  user: SessionUser | null,
): AppWorkspace | null {
  if (!user) return null;
  if (user.profile === 'COMMERCE') return 'COMMERCE';
  if (user.profile === 'DRIVER') return 'DRIVER';

  const isSystemAdmin = user.profileMeta
    ? user.profileMeta.code === 'SYSTEM_ADMIN' && user.profileMeta.isSystem
    : user.actions === undefined;
  if (isSystemAdmin) return 'ADMIN';

  if (user.profileMeta?.code === 'SYSTEM_SALES') {
    return 'SALES';
  }

  if (user.actions) {
    const actionSet = new Set(user.actions);
    const hasAdminOnlyAction = ADMIN_CONSOLE_ONLY_ACTIONS.some((action) =>
      actionSet.has(action),
    );
    if (!hasAdminOnlyAction) {
      return 'SALES';
    }
  }

  return 'ADMIN';
}

export function homeRouteForWorkspace(workspace: AppWorkspace | null): string {
  if (workspace === 'SALES') return '/ventas';
  if (workspace === 'ADMIN') return '/admin';
  if (workspace === 'COMMERCE') return '/portal';
  return '/login';
}

type AuthContextType = {
  user: SessionUser | null;
  workspace: AppWorkspace | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSales: boolean;
  isSystemAdmin: boolean;
  actions: readonly string[];
  can: (action: string) => boolean;
  canAny: (actions: readonly string[]) => boolean;
  canAll: (actions: readonly string[]) => boolean;
  refreshProfile: () => Promise<SessionUser | null>;
  login: (email: string, password?: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapRawUserToSession(raw: any): SessionUser {
  const rawRole = (raw?.role ||
    (typeof raw?.profile === 'string' ? raw.profile : raw?.profile?.baseRole) ||
    'COMMERCE') as AppProfile;

  const profileMeta: SessionProfileMeta | undefined =
    raw?.profile && typeof raw.profile === 'object' && raw.profile.id
      ? {
          id: String(raw.profile.id),
          code: String(raw.profile.code || ''),
          name: String(raw.profile.name || ''),
          baseRole: (raw.profile.baseRole || rawRole) as AppProfile,
          isSystem: Boolean(raw.profile.isSystem),
          version: Number(raw.profile.version ?? 1),
        }
      : undefined;

  const actions: string[] | undefined = Array.isArray(raw?.actions)
    ? raw.actions.map((a: unknown) => String(a))
    : undefined;

  return {
    userId: String(raw?.userId || raw?.id || ''),
    email: String(raw?.email || ''),
    displayName: String(raw?.displayName || raw?.email || ''),
    profile: rawRole,
    commerceId: raw?.commerceId ?? null,
    profileMeta,
    actions,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SessionUser | null>(() => {
    try {
      const token = getAuthToken();

      if (!token || token.startsWith('demo-')) {
        clearAuthTokens();
        localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        return null;
      }

      const stored = localStorage.getItem(STORAGE_KEYS.SESSION_USER);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object') {
          return parsed as SessionUser;
        }
      }
    } catch {}
    return null;
  });

  const refreshProfile = useCallback(async (): Promise<SessionUser | null> => {
    const token = getAuthToken();
    if (!token || token.startsWith('demo-')) {
      return null;
    }
    try {
      const raw = await apiRequest<any>('/auth/me');
      const sessionUser = mapRawUserToSession(raw);
      setUser(sessionUser);
      localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(sessionUser));
      return sessionUser;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearAuthTokens();
        localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        setUser(null);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (token && token.startsWith('demo-')) {
      clearAuthTokens();
      localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
      setUser(null);
      return;
    }

    // Revalidar /auth/me al cargar para obtener permisos/perfiles actualizados en caliente
    if (token) {
      void refreshProfile();
    }
  }, [refreshProfile]);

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

    let sessionUser: SessionUser;
    if (res.user) {
      sessionUser = mapRawUserToSession(res.user);
    } else {
      const me = await apiRequest<any>('/auth/me');
      sessionUser = mapRawUserToSession(me);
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
  const workspace = isAuthenticated ? resolveWebWorkspace(user) : null;
  const isAdmin = user?.profile === 'ADMIN' && hasValidToken;
  const isSales = workspace === 'SALES';

  const isSystemAdmin = Boolean(
    isAdmin &&
      (user?.profileMeta
        ? user.profileMeta.code === 'SYSTEM_ADMIN' && user.profileMeta.isSystem
        : user?.actions === undefined),
  );

  const actions = useMemo<readonly string[]>(() => user?.actions ?? [], [user?.actions]);
  const actionSet = useMemo(() => new Set<string>(actions), [actions]);

  const can = useCallback(
    (action: string): boolean => {
      if (!isAuthenticated) return false;
      if (isSystemAdmin) return true;
      return actionSet.has(action);
    },
    [isAuthenticated, isSystemAdmin, actionSet],
  );

  const canAny = useCallback(
    (required: readonly string[]): boolean => {
      if (!isAuthenticated) return false;
      if (required.length === 0) return true;
      if (isSystemAdmin) return true;
      return required.some((action) => actionSet.has(action));
    },
    [isAuthenticated, isSystemAdmin, actionSet],
  );

  const canAll = useCallback(
    (required: readonly string[]): boolean => {
      if (!isAuthenticated) return false;
      if (required.length === 0) return true;
      if (isSystemAdmin) return true;
      return required.every((action) => actionSet.has(action));
    },
    [isAuthenticated, isSystemAdmin, actionSet],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        isAuthenticated,
        isAdmin,
        isSales,
        isSystemAdmin,
        actions,
        can,
        canAny,
        canAll,
        refreshProfile,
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
