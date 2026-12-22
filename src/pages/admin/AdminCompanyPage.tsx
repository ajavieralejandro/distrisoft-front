import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileText,
  Landmark,
  Loader2,
  MapPin,
  RefreshCw,
  Save,
} from 'lucide-react';
import { useCompany } from '@/context/CompanyContext';
import { services } from '@/services';
import type { CompanySettings } from '@/types';

const TAX_CONDITION_OPTIONS = [
  '',
  'Responsable Inscripto',
  'Responsable Monotributo',
  'IVA Sujeto Exento',
  'Consumidor Final',
  'Sujeto No Categorizado',
];

type CompanyFormState = Omit<CompanySettings, 'updatedAt'>;

export const AdminCompanyPage: React.FC = () => {
  const { company, setCompany } = useCompany();
  const [form, setForm] = useState<CompanyFormState>({
    tradeName: company.tradeName,
    businessName: company.businessName,
    tagline: company.tagline,
    taxId: company.taxId,
    taxCondition: company.taxCondition,
    grossIncomeTax: company.grossIncomeTax,
    activityStartDate: company.activityStartDate,
    address: company.address,
    city: company.city,
    phone: company.phone,
    email: company.email,
    businessHours: company.businessHours,
    receiptTitle: company.receiptTitle,
    receiptFooterNote: company.receiptFooterNote,
    bankName: company.bankName,
    bankAccountHolder: company.bankAccountHolder,
    bankCbuCvu: company.bankCbuCvu,
    bankAlias: company.bankAlias,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(company.updatedAt);

  const loadFromApi = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await services.getCompanySettings();
      setCompany(data);
      setForm({
        tradeName: data.tradeName,
        businessName: data.businessName,
        tagline: data.tagline,
        taxId: data.taxId,
        taxCondition: data.taxCondition,
        grossIncomeTax: data.grossIncomeTax,
        activityStartDate: data.activityStartDate,
        address: data.address,
        city: data.city,
        phone: data.phone,
        email: data.email,
        businessHours: data.businessHours,
        receiptTitle: data.receiptTitle,
        receiptFooterNote: data.receiptFooterNote,
        bankName: data.bankName,
        bankAccountHolder: data.bankAccountHolder,
        bankCbuCvu: data.bankCbuCvu,
        bankAlias: data.bankAlias,
      });
      setUpdatedAt(data.updatedAt);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar la configuración de la distribuidora');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFromApi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (field: keyof CompanyFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (successMessage) setSuccessMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (form.tradeName.trim().length < 2) {
      setError('El nombre de fantasía es obligatorio (al menos 2 caracteres).');
      return;
    }

    setSaving(true);
    try {
      const updated = await services.updateCompanySettings({
        tradeName: form.tradeName.trim(),
        businessName: form.businessName.trim(),
        tagline: form.tagline.trim(),
        taxId: form.taxId.trim(),
        taxCondition: form.taxCondition.trim(),
        grossIncomeTax: form.grossIncomeTax.trim(),
        activityStartDate: form.activityStartDate.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        businessHours: form.businessHours.trim(),
        receiptTitle: form.receiptTitle.trim() || 'REMITO / ORDEN DE PEDIDO',
        receiptFooterNote: form.receiptFooterNote.trim(),
        bankName: form.bankName.trim(),
        bankAccountHolder: form.bankAccountHolder.trim(),
        bankCbuCvu: form.bankCbuCvu.trim(),
        bankAlias: form.bankAlias.trim(),
      });
      setCompany(updated);
      setUpdatedAt(updated.updatedAt);
      setSuccessMessage(
        'Datos de la distribuidora guardados. Ya se reflejan en el sistema y en los próximos comprobantes PDF.',
      );
    } catch (err: any) {
      setError(err?.message || 'No se pudieron guardar los datos de la distribuidora.');
    } finally {
      setSaving(false);
    }
  };

  // Preview lines matching OrderPdfService header
  const previewBusinessParts = [
    form.businessName.trim() &&
    form.businessName.trim().toLowerCase() !== form.tradeName.trim().toLowerCase()
      ? form.businessName.trim()
      : '',
    form.taxId.trim() ? `CUIT: ${form.taxId.trim()}` : '',
    form.taxCondition.trim(),
  ].filter(Boolean);

  const previewFiscalExtras = [
    form.grossIncomeTax.trim() ? `IIBB: ${form.grossIncomeTax.trim()}` : '',
    form.activityStartDate.trim() ? `Inicio act.: ${form.activityStartDate.trim()}` : '',
  ].filter(Boolean);

  const previewLocation = [form.address.trim(), form.city.trim()].filter(Boolean).join(', ');

  const previewContact = [
    form.phone.trim() ? `Tel: ${form.phone.trim()}` : '',
    form.email.trim(),
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Mi Distribuidora
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configurá el nombre de fantasía, datos fiscales, contacto y cuentas bancarias que aparecen en facturas, remitos y el portal
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={loadFromApi}
            disabled={loading}
            className="p-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200/90 shadow-xs cursor-pointer disabled:opacity-50"
            title="Recargar configuración"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2.5 text-rose-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-emerald-800 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs py-20 text-center">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500">Cargando datos de la distribuidora...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Live Receipt Header Preview */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Vista previa del encabezado en comprobantes PDF
              </span>
              {updatedAt && (
                <span className="text-[11px] text-slate-400">
                  Última actualización: {new Date(updatedAt).toLocaleString('es-AR')}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-lg font-black text-teal-700 tracking-tight uppercase truncate">
                  {form.tradeName.trim() || 'NOMBRE DE FANTASÍA'}
                </p>
                <p className="text-xs font-extrabold text-slate-900 uppercase">
                  {form.receiptTitle.trim() || 'REMITO / ORDEN DE PEDIDO'}
                </p>
                {previewBusinessParts.length > 0 && (
                  <p className="text-xs text-slate-600">{previewBusinessParts.join(' · ')}</p>
                )}
                {previewFiscalExtras.length > 0 && (
                  <p className="text-xs text-slate-600">{previewFiscalExtras.join(' · ')}</p>
                )}
                {previewLocation && <p className="text-xs text-slate-600">{previewLocation}</p>}
                {previewContact.length > 0 && (
                  <p className="text-xs text-slate-600">{previewContact.join(' · ')}</p>
                )}
                {form.receiptFooterNote.trim() && (
                  <p className="text-[11px] italic text-slate-400 pt-0.5">
                    {form.receiptFooterNote.trim()}
                  </p>
                )}
              </div>
              <div className="shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-right">
                <p className="text-sm font-black text-teal-700">PED-0001</p>
                <p className="text-[11px] text-slate-600">Fecha: 22/12/2026 10:30</p>
                <p className="text-[11px] text-slate-600">Estado: Confirmado</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Identidad comercial */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Identidad comercial</h2>
                  <p className="text-xs text-slate-500">
                    Nombre visible en facturas, remitos, reportes y portal
                  </p>
                </div>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Nombre de Fantasía *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.tradeName}
                    onChange={(e) => handleChange('tradeName', e.target.value)}
                    placeholder="Ej: Distribuidora Del Sur"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Razón Social
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={form.businessName}
                    onChange={(e) => handleChange('businessName', e.target.value)}
                    placeholder="Ej: Del Sur Mayorista S.R.L."
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Descripción breve / Lema comercial
                  </label>
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={form.tagline}
                    onChange={(e) => handleChange('tagline', e.target.value)}
                    placeholder="Ej: Distribución mayorista para almacenes, kioscos y autoservicios."
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
              </div>
            </section>

            {/* 2. Contacto y depósito */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Contacto y depósito</h2>
                  <p className="text-xs text-slate-500">
                    Dirección comercial, teléfono y mail de atención
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Dirección comercial / Depósito
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={form.address}
                    onChange={(e) => handleChange('address', e.target.value)}
                    placeholder="Ej: Av. Colón 1250"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Localidad / Provincia
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={form.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    placeholder="Ej: Bahía Blanca, Buenos Aires"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={form.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    placeholder="Ej: +54 291 555-1234"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Email de contacto
                  </label>
                  <input
                    type="email"
                    maxLength={120}
                    value={form.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="Ej: ventas@midistribuidora.com.ar"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Horarios de atención / Retiro
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.businessHours}
                    onChange={(e) => handleChange('businessHours', e.target.value)}
                    placeholder="Ej: Lun a Vie 8:00 a 17:00 hs"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
              </div>
            </section>

            {/* 3. Datos fiscales y comprobantes */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Datos fiscales y comprobantes
                  </h2>
                  <p className="text-xs text-slate-500">
                    Información impresa en remitos, órdenes de pedido y reportes PDF
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    CUIT / Identificación Fiscal
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={form.taxId}
                    onChange={(e) => handleChange('taxId', e.target.value)}
                    placeholder="Ej: 30-71234567-8"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Condición frente al IVA
                  </label>
                  <select
                    value={form.taxCondition}
                    onChange={(e) => handleChange('taxCondition', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  >
                    {TAX_CONDITION_OPTIONS.map((opt) => (
                      <option key={opt || 'empty'} value={opt}>
                        {opt || 'Sin especificar'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Ingresos Brutos (IIBB)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={form.grossIncomeTax}
                    onChange={(e) => handleChange('grossIncomeTax', e.target.value)}
                    placeholder="Ej: 902-123456-7"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Inicio de Actividades
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={form.activityStartDate}
                    onChange={(e) => handleChange('activityStartDate', e.target.value)}
                    placeholder="Ej: 01/03/2020"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Título del comprobante
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.receiptTitle}
                    onChange={(e) => handleChange('receiptTitle', e.target.value)}
                    placeholder="REMITO / ORDEN DE PEDIDO"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Leyenda / Nota del comprobante
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={form.receiptFooterNote}
                    onChange={(e) => handleChange('receiptFooterNote', e.target.value)}
                    placeholder="Documento no válido como factura"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
              </div>
            </section>

            {/* 4. Datos bancarios */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Datos bancarios (Transferencias)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Se muestran a los comercios al elegir transferencia bancaria en el checkout
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Banco / Billetera
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.bankName}
                    onChange={(e) => handleChange('bankName', e.target.value)}
                    placeholder="Ej: Banco Provincia / Mercado Pago"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Titular de la cuenta
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.bankAccountHolder}
                    onChange={(e) => handleChange('bankAccountHolder', e.target.value)}
                    placeholder="Ej: Del Sur Mayorista S.R.L."
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    CBU / CVU
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={form.bankCbuCvu}
                    onChange={(e) => handleChange('bankCbuCvu', e.target.value)}
                    placeholder="22 dígitos"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Alias
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={form.bankAlias}
                    onChange={(e) => handleChange('bankAlias', e.target.value)}
                    placeholder="Ej: DELSUR.MAYORISTA"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Submit bar */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Guardando cambios...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Guardar Datos de la Distribuidora</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
