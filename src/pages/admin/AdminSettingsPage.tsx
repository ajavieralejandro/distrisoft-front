import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Globe,
  Loader2,
  RefreshCw,
  Server,
} from 'lucide-react';
import { probeServer } from '@/api/http';
import { getDefaultApiBaseUrl, resetApiBaseUrl, setApiBaseUrl } from '@/config';

export const AdminSettingsPage: React.FC = () => {
  const [apiUrl, setApiUrlState] = useState(getDefaultApiBaseUrl());
  const [isTesting, setIsTesting] = useState(false);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    message: string;
    targetUrl?: string;
    isSslOrCors?: boolean;
  } | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const handleTestConnection = async () => {
    setIsTesting(true);
    setPingResult(null);
    try {
      const res = await probeServer(apiUrl);
      setPingResult({
        ok: res.ok,
        message: res.message,
        targetUrl: res.targetUrl,
        isSslOrCors: res.isSslOrCors,
      });
    } catch (e: any) {
      setPingResult({
        ok: false,
        message: e?.message || 'Error desconocido al probar conexión.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveUrl = () => {
    setApiBaseUrl(apiUrl.trim());
    setSaveMessage('Dirección guardada exitosamente.');
    setTimeout(() => setSaveMessage(null), 3000);
  };

  const handleResetUrlToDefault = () => {
    resetApiBaseUrl();
    const defaultUrl = getDefaultApiBaseUrl();
    setApiUrlState(defaultUrl);
    setSaveMessage('Restablecida a la URL por defecto del entorno.');
    setTimeout(() => setSaveMessage(null), 3000);
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Configuración y Servidor API
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Conexión con el backend `distri-api` y diagnóstico de conectividad
        </p>
      </div>

      {/* Backend Status Card */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-50 text-emerald-700 rounded-2xl">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Modo de Operación</h3>
              <p className="text-xs text-slate-500">
                La plataforma opera 100% conectada a la API real
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            distri-api Real
          </span>
        </div>
      </div>

      {/* API Endpoint Configuration & Ping */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-700 rounded-2xl">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">URL del Servidor API</h3>
            <p className="text-xs text-slate-500">
              Dirección base para las peticiones HTTP (`/auth`, `/orders`, `/commerces`, `/products`)
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Host / Dirección Base
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="text"
                  value={apiUrl}
                  onChange={(e) => setApiUrlState(e.target.value)}
                  placeholder="https://distrisoft.duckdns.org:8443/api"
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveUrl}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Guardar URL
              </button>
              <button
                type="button"
                onClick={handleResetUrlToDefault}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                title="Restablecer a la URL configurada en variables de entorno"
              >
                Por Defecto
              </button>
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Probando...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    Probar Conexión
                  </>
                )}
              </button>
            </div>
            {saveMessage && (
              <span className="text-xs text-emerald-600 font-bold mt-1 block">
                {saveMessage}
              </span>
            )}
          </div>

          {pingResult && (
            <div
              className={`p-4 rounded-2xl border flex flex-col gap-2.5 text-xs font-medium animate-in fade-in duration-200 ${
                pingResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-3">
                {pingResult.ok ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
                <span className="font-semibold">{pingResult.message}</span>
              </div>
              {!pingResult.ok && pingResult.targetUrl && (
                <div className="pl-8 pt-1 text-[11px] text-rose-700 space-y-1">
                  <p>
                    Comprobá que el backend esté accesible y que el certificado SSL no esté bloqueado.
                  </p>
                  <p>
                    Podés probar abrir directamente:{' '}
                    <a
                      href={pingResult.targetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-bold hover:text-rose-900"
                    >
                      {pingResult.targetUrl}
                    </a>{' '}
                    en una nueva pestaña para inspeccionar o aceptar el certificado del puerto 8443.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
