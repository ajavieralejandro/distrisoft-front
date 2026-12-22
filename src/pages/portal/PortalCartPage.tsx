import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCompany } from '@/context/CompanyContext';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { Commerce } from '@/types';

export const PortalCartPage: React.FC = () => {
  const { user } = useAuth();
  const { items, updateQuantity, removeItem, clearCart, totalItems, totalAmount } = useCart();
  const { company } = useCompany();
  const navigate = useNavigate();
  const { commerce } = useOutletContext<{ commerce: Commerce | null }>();

  // Delivery configuration
  const [deliveryMode, setDeliveryMode] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [recipient, setRecipient] = useState(commerce?.businessName || commerce?.tradeName || user?.displayName || '');
  const [phone, setPhone] = useState(commerce?.phone || '');
  const [address, setAddress] = useState(commerce?.address || '');
  const [city, setCity] = useState(commerce?.city || '');
  const [notes, setNotes] = useState('');

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState<'CURRENT_ACCOUNT' | 'CASH' | 'TRANSFER'>('CURRENT_ACCOUNT');

  // Submit states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('El carrito está vacío. Agregá productos antes de confirmar el pedido.');
      return;
    }

    if (deliveryMode === 'DELIVERY' && (!address.trim() || !city.trim())) {
      setError('Por favor completá la dirección y localidad de entrega.');
      return;
    }

    setIsSubmitting(true);
    try {
      const createdOrder = await services.createOrder({
        commerceId: user?.commerceId || undefined,
        paymentMethod,
        delivery: {
          mode: deliveryMode,
          recipient: recipient.trim() || undefined,
          phone: phone.trim() || undefined,
          address: deliveryMode === 'DELIVERY' ? address.trim() : undefined,
          city: deliveryMode === 'DELIVERY' ? city.trim() : undefined,
        },
        items: items.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
        })),
        notes: notes.trim() || undefined,
      });

      clearCart();
      setSuccessOrderId(createdOrder.id);
    } catch (err: any) {
      setError(err?.message || 'Error al procesar el pedido. Intentá nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successOrderId) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-6">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900">¡Pedido Confirmado!</h2>
          <p className="text-sm text-slate-600">
            Tu pedido <span className="font-mono font-bold text-slate-900">#{successOrderId.slice(0, 8)}</span> fue recibido por la distribuidora y ya está en preparación.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
          <Link
            to="/portal/pedidos"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Ver Mis Pedidos</span>
          </Link>
          <Link
            to="/portal"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-xl transition-colors"
          >
            <span>Seguir comprando</span>
          </Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-3xl flex items-center justify-center mx-auto">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Tu carrito está vacío</h2>
        <p className="text-xs text-slate-500">
          Explorá nuestro catálogo mayorista y sumá los productos que necesitás para tu negocio.
        </p>
        <div className="pt-2">
          <Link
            to="/portal"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ir al Catálogo</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Top Breadcrumb */}
      <div>
        <Link
          to="/portal"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors mb-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al Catálogo
        </Link>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Confirmación de Pedido
        </h1>
        <p className="text-xs text-slate-500">
          Revisá los artículos y elegí la forma de entrega y pago
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <p className="font-semibold">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Items List (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">
                Productos en el pedido ({totalItems})
              </h2>
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-semibold text-rose-600 hover:text-rose-800 transition-colors"
              >
                Vaciar carrito
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {items.map(({ product, quantity }) => {
                const itemSubtotal = (parseFloat(product.price) || 0) * quantity;
                return (
                  <div key={product.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        SKU: {product.sku} · {product.brand}
                      </p>
                      <h4 className="text-sm font-bold text-slate-900 truncate">{product.name}</h4>
                      <p className="text-xs text-slate-500">
                        {formatMoney(product.price)} / {product.unit} · {product.presentation}
                      </p>
                    </div>

                    {/* Stepper */}
                    <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, quantity - 1)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold text-slate-900">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, quantity + 1)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Subtotal & Delete */}
                    <div className="text-right shrink-0 min-w-20">
                      <p className="text-sm font-black text-slate-900">
                        {formatMoney(itemSubtotal)}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        className="text-slate-400 hover:text-rose-600 p-1 transition-colors cursor-pointer"
                        title="Quitar producto"
                      >
                        <Trash2 className="w-3.5 h-3.5 ml-auto" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Delivery Configuration */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Truck className="w-4 h-4 text-teal-600" />
              <span>Modalidad de Entrega</span>
            </h3>

            {/* Mode selection */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeliveryMode('DELIVERY')}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  deliveryMode === 'DELIVERY'
                    ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-teal-600" />
                  <span className="text-xs font-bold text-slate-900">Envío a Domicilio</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Entrega directa en la dirección del comercio
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryMode('PICKUP')}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  deliveryMode === 'PICKUP'
                    ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-teal-600" />
                  <span className="text-xs font-bold text-slate-900">Retiro en Depósito</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Retirás por el depósito central del distribuidor
                </p>
              </button>
            </div>

            {/* Address fields if DELIVERY */}
            {deliveryMode === 'DELIVERY' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Dirección de Entrega
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                    placeholder="Ej. Av. San Martín 1234"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Ciudad / Localidad
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                    placeholder="Ej. Resistencia"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Persona de Contacto / Receptor
                  </label>
                  <input
                    type="text"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="Nombre de quien recibe"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Teléfono de Contacto
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej. 3624-123456"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                  />
                </div>
              </div>
            )}

            {/* Pickup depot info when PICKUP */}
            {deliveryMode === 'PICKUP' &&
              (company.address.trim() ||
                company.city.trim() ||
                company.businessHours.trim() ||
                company.phone.trim()) && (
                <div className="p-3.5 bg-teal-50/60 border border-teal-200/80 rounded-2xl text-xs text-slate-700 space-y-1">
                  <p className="font-bold text-teal-900">Datos para retiro en depósito</p>
                  {(company.address.trim() || company.city.trim()) && (
                    <p>
                      <span className="font-semibold">Dirección:</span>{' '}
                      {[company.address.trim(), company.city.trim()].filter(Boolean).join(', ')}
                    </p>
                  )}
                  {company.businessHours.trim() && (
                    <p>
                      <span className="font-semibold">Horarios:</span> {company.businessHours.trim()}
                    </p>
                  )}
                  {company.phone.trim() && (
                    <p>
                      <span className="font-semibold">Contacto:</span> {company.phone.trim()}
                    </p>
                  )}
                </div>
              )}

            {/* Notes */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Observaciones del pedido (Opcional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Aclaraciones para el armado o entrega..."
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Payment & Order Summary (1 col) */}
        <div className="space-y-6">
          {/* Payment Method */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-teal-600" />
              <span>Medio de Pago</span>
            </h3>

            <div className="space-y-2.5">
              <label
                className={`p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                  paymentMethod === 'CURRENT_ACCOUNT'
                    ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="CURRENT_ACCOUNT"
                    checked={paymentMethod === 'CURRENT_ACCOUNT'}
                    onChange={() => setPaymentMethod('CURRENT_ACCOUNT')}
                    className="text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">Cuenta Corriente</span>
                    <span className="text-[11px] text-slate-500 block">Se imputa a tu saldo a pagar</span>
                  </div>
                </div>
              </label>

              <label
                className={`p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                  paymentMethod === 'CASH'
                    ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="CASH"
                    checked={paymentMethod === 'CASH'}
                    onChange={() => setPaymentMethod('CASH')}
                    className="text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">Efectivo</span>
                    <span className="text-[11px] text-slate-500 block">Pago al chofer contra entrega</span>
                  </div>
                </div>
              </label>

              <label
                className={`p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                  paymentMethod === 'TRANSFER'
                    ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="TRANSFER"
                    checked={paymentMethod === 'TRANSFER'}
                    onChange={() => setPaymentMethod('TRANSFER')}
                    className="text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">Transferencia Bancaria</span>
                    <span className="text-[11px] text-slate-500 block">Envío de comprobante posterior</span>
                  </div>
                </div>
              </label>
            </div>

            {paymentMethod === 'TRANSFER' &&
              (company.bankName.trim() ||
                company.bankAccountHolder.trim() ||
                company.bankCbuCvu.trim() ||
                company.bankAlias.trim()) && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-700 space-y-1">
                  <p className="font-bold text-slate-900 mb-1">Datos para transferir</p>
                  {company.bankName.trim() && (
                    <p>
                      <span className="text-slate-500">Banco:</span>{' '}
                      <span className="font-semibold">{company.bankName.trim()}</span>
                    </p>
                  )}
                  {(company.bankAccountHolder.trim() || company.businessName.trim()) && (
                    <p>
                      <span className="text-slate-500">Titular:</span>{' '}
                      <span className="font-semibold">
                        {company.bankAccountHolder.trim() || company.businessName.trim()}
                      </span>
                    </p>
                  )}
                  {company.taxId.trim() && (
                    <p>
                      <span className="text-slate-500">CUIT:</span>{' '}
                      <span className="font-mono font-semibold">{company.taxId.trim()}</span>
                    </p>
                  )}
                  {company.bankCbuCvu.trim() && (
                    <p>
                      <span className="text-slate-500">CBU / CVU:</span>{' '}
                      <span className="font-mono font-semibold">{company.bankCbuCvu.trim()}</span>
                    </p>
                  )}
                  {company.bankAlias.trim() && (
                    <p>
                      <span className="text-slate-500">Alias:</span>{' '}
                      <span className="font-mono font-bold text-teal-700">
                        {company.bankAlias.trim()}
                      </span>
                    </p>
                  )}
                </div>
              )}
          </div>

          {/* Summary Card */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-200">Resumen del Pedido</h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Subtotal ({totalItems} productos)</span>
                <span className="font-bold">{formatMoney(totalAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Envío</span>
                <span className="text-teal-400 font-bold">
                  {deliveryMode === 'DELIVERY' ? 'A coordinar' : 'Sin cargo (Retiro)'}
                </span>
              </div>
              <div className="pt-3 border-t border-slate-800 flex justify-between items-baseline">
                <span className="text-sm font-bold">Total estimado</span>
                <span className="text-2xl font-black text-white">{formatMoney(totalAmount)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-4 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-teal-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Enviando pedido a la API...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Pedido</span>
                </>
              )}
            </button>

            <p className="text-[10px] text-slate-400 text-center leading-relaxed">
              El pedido ingresará en estado pendiente para validación de stock y crédito por la administración.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};
