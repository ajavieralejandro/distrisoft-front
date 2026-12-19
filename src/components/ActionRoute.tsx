import React, { useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type ActionRouteProps = {
  anyOf?: readonly string[];
  allOf?: readonly string[];
  children: React.ReactNode;
};

export const ActionRoute: React.FC<ActionRouteProps> = ({
  anyOf,
  allOf,
  children,
}) => {
  const { user, canAny, canAll, refreshProfile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const allowedAny = !anyOf || anyOf.length === 0 || canAny(anyOf);
  const allowedAll = !allOf || allOf.length === 0 || canAll(allOf);

  if (allowedAny && allowedAll) {
    return <>{children}</>;
  }

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto my-12 bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-xs space-y-4">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-xl font-black text-slate-900">Acceso restringido</h2>
        <p className="text-sm text-slate-600">
          Tu perfil actual{' '}
          <span className="font-bold text-slate-800">
            ({user?.profileMeta?.name || user?.profile || 'Sin perfil'})
          </span>{' '}
          no tiene habilitada esta sección.
        </p>
        <p className="text-xs text-slate-500">
          Si un administrador actualizó tus permisos recientemente, podés sincronizarlos ahora sin cerrar sesión.
        </p>
      </div>
      <div className="pt-2 flex items-center justify-center">
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Actualizando permisos...' : 'Actualizar permisos'}
        </button>
      </div>
    </div>
  );
};
