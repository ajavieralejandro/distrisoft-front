import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  Store,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { services } from '@/services';
import type { Commerce, CommerceBranch } from '@/types';

export const PortalProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [commerce, setCommerce] = useState<Commerce | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form fields
  const [tradeName, setTradeName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');

  // Branches
  const [branches, setBranches] = useState<CommerceBranch[]>([]);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchAddress, setNewBranchAddress] = useState('');
  const [newBranchPhone, setNewBranchPhone] = useState('');

  const commerceId = user?.commerceId;

  useEffect(() => {
    if (!commerceId) return;
    setIsLoading(true);
    services
      .getCommerce(commerceId)
      .then((data) => {
        if (!data) return;
        setCommerce(data);
        setTradeName(data.tradeName || '');
        setBusinessName(data.businessName || '');
        setTaxId(data.taxId || '');
        setPhone(data.phone || '');
        setEmail(data.email || '');
        setAddress(data.address || '');
        setCity(data.city || '');
        setBranches(data.branches || []);
      })
      .catch((err: any) => {
        setError(err?.message || 'Error al cargar los datos del comercio');
      })
      .finally(() => setIsLoading(false));
  }, [commerceId]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commerceId) return;

    setError(null);
    setSuccessMessage(null);
    setIsSaving(true);

    try {
      const updated = await services.updateCommerce(commerceId, {
        tradeName: tradeName.trim(),
        businessName: businessName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        branches,
      });

      setCommerce(updated);
      setSuccessMessage('¡Datos del comercio actualizados correctamente!');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Error al guardar los cambios en el perfil');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim() || !newBranchAddress.trim()) return;

    const newBranch: CommerceBranch = {
      id: `br-${Date.now()}`,
      commerceId: commerceId || '',
      name: newBranchName.trim(),
      address: newBranchAddress.trim(),
      phone: newBranchPhone.trim(),
    };

    setBranches((prev) => [...prev, newBranch]);
    setNewBranchName('');
    setNewBranchAddress('');
    setNewBranchPhone('');
  };

  const handleRemoveBranch = (branchId: string) => {
    setBranches((prev) => prev.filter((b) => b.id !== branchId));
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto" />
        <p className="text-xs font-bold text-slate-500">Cargando datos de tu comercio...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Datos de Mi Comercio
        </h1>
        <p className="text-xs text-slate-500">
          Mantené actualizados tus datos de facturación, contacto y puntos de entrega
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-2xl flex items-center gap-3 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <p className="font-bold">{successMessage}</p>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-6">
        {/* General Data Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Identificación Comercial</h3>
              <p className="text-[11px] text-slate-500">Datos públicos y fiscales de tu negocio</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Nombre de Fantasía
              </label>
              <input
                type="text"
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Razón Social
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                CUIT / Identificación Fiscal
              </label>
              <input
                type="text"
                value={taxId}
                disabled
                className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-500 cursor-not-allowed font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Para modificar el CUIT comunicate con administración
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Teléfono de Contacto
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej. 3624-998877"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Correo Electrónico
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="comercio@ejemplo.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Primary Delivery Address */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Dirección Principal de Entrega</h3>
              <p className="text-[11px] text-slate-500">
                Ubicación predeterminada para el envío de tus pedidos
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Calle y Número
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                placeholder="Av. 9 de Julio 1200"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Ciudad / Localidad
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
                placeholder="Resistencia"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Branches / Additional Delivery Points */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Sucursales y Puntos de Entrega Adicionales ({branches.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Podés registrar sucursales para recibir mercadería en distintas direcciones
              </p>
            </div>
          </div>

          {branches.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden bg-slate-50/50">
              {branches.map((b) => (
                <div key={b.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <h5 className="text-xs font-bold text-slate-900">{b.name}</h5>
                    <p className="text-[11px] text-slate-500">
                      {b.address} {b.phone ? `· Tel: ${b.phone}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveBranch(b.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                    title="Eliminar sucursal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add branch row */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-3">
            <h5 className="text-xs font-bold text-slate-800">Sumar nueva sucursal</h5>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Nombre (ej. Sucursal Norte)"
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500"
              />
              <input
                type="text"
                placeholder="Dirección completa"
                value={newBranchAddress}
                onChange={(e) => setNewBranchAddress(e.target.value)}
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Teléfono (opcional)"
                  value={newBranchPhone}
                  onChange={(e) => setNewBranchPhone(e.target.value)}
                  className="flex-1 px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500"
                />
                <button
                  type="button"
                  onClick={handleAddBranch}
                  className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Guardando cambios...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Guardar Cambios</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
