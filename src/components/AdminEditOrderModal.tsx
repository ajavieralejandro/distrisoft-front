import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import { Modal } from '@/components/Modal';
import { compareMoney, formatMoney, multiplyMoney, sumMoney } from '@/lib/money';
import { services } from '@/services';
import type {
  Category,
  DeliveryMode,
  Order,
  OrderItem,
  OrderPaymentMethod,
  Product,
  UpdateOrderAdminInput,
} from '@/types';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function productBelongsToCategory(product: Product, categoryId: string): boolean {
  if (categoryId === 'ALL') return true;
  if (product.categoryId === categoryId) return true;
  if (Array.isArray(product.categoryIds) && product.categoryIds.includes(categoryId)) {
    return true;
  }
  if (Array.isArray(product.categories)) {
    return product.categories.some((c) => c.id === categoryId);
  }
  return false;
}

type AdminEditOrderModalProps = {
  isOpen: boolean;
  order: Order;
  onClose: () => void;
  onOrderUpdated: (updated: Order) => void;
};

type EditableLine = {
  productId: string;
  sku: string;
  name: string;
  unit: OrderItem['unit'];
  unitPrice: string;
  quantity: number;
};

export const AdminEditOrderModal: React.FC<AdminEditOrderModalProps> = ({
  isOpen,
  order,
  onClose,
  onOrderUpdated,
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [searchTermProduct, setSearchTermProduct] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');

  const [lines, setLines] = useState<EditableLine[]>(() =>
    order.items.map((item) => ({
      productId: item.productId,
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    })),
  );
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(order.delivery.mode);
  const [recipient, setRecipient] = useState(order.delivery.recipient || '');
  const [phone, setPhone] = useState(order.delivery.phone || '');
  const [address, setAddress] = useState(order.delivery.address || '');
  const [city, setCity] = useState(order.delivery.city || '');
  const [references, setReferences] = useState(order.delivery.references || '');
  const [paymentMethod, setPaymentMethod] = useState<OrderPaymentMethod>(
    order.paymentMethod || 'CASH',
  );
  const [notes, setNotes] = useState(order.observations || '');
  const [reason, setReason] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingCatalog(true);
    Promise.all([
      services.listProducts(undefined, false),
      services.listCategories(),
    ])
      .then(([list, catList]) => {
        if (active) {
          setProducts(list.filter((p) => p.active !== false));
          setCategories(catList);
        }
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Error al cargar catálogo de productos');
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const productsById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const existingIds = useMemo(
    () => new Set(lines.map((l) => l.productId)),
    [lines],
  );

  const availableCatalogCount = useMemo(
    () => products.filter((p) => !existingIds.has(p.id)).length,
    [products, existingIds],
  );

  const filteredCatalog = useMemo(() => {
    const s = normalizeSearchText(searchTermProduct.trim());
    return products
      .filter((p) => !existingIds.has(p.id))
      .filter((p) => productBelongsToCategory(p, selectedCategoryId))
      .filter((p) => {
        if (!s) return true;
        const categoryNames = [
          ...(p.categories?.map((c) => c.name) ?? []),
          ...(p.categoryIds?.map((id) => categoryNameById.get(id) ?? '') ?? []),
          categoryNameById.get(p.categoryId) ?? '',
        ];
        return (
          normalizeSearchText(p.name).includes(s) ||
          normalizeSearchText(p.sku).includes(s) ||
          normalizeSearchText(p.brand).includes(s) ||
          categoryNames.some((name) => name && normalizeSearchText(name).includes(s))
        );
      });
  }, [products, existingIds, selectedCategoryId, searchTermProduct, categoryNameById]);

  const nextTotal = useMemo(() => {
    if (lines.length === 0) return '0.00';
    return sumMoney(lines.map((l) => multiplyMoney(l.unitPrice, l.quantity)));
  }, [lines]);

  const belowPaidAmount = compareMoney(nextTotal, order.paidAmount) < 0;
  const hasActiveTrip = Boolean(order.activeTrip);

  const setLineQty = (productId: string, qty: number) => {
    setError(null);
    if (qty <= 0) {
      setLines((prev) => prev.filter((l) => l.productId !== productId));
      return;
    }
    const clamped = Math.min(9999, Math.floor(qty));
    setLines((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, quantity: clamped } : l)),
    );
  };

  const addProduct = (product: Product) => {
    setError(null);
    setLines((prev) => [
      ...prev,
      {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        unit: product.unit,
        unitPrice: product.price,
        quantity: 1,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (lines.length === 0) {
      setError('El pedido debe tener al menos un producto.');
      return;
    }
    if (belowPaidAmount) {
      setError(
        `El nuevo total (${formatMoney(nextTotal)}) no puede ser menor al importe ya cobrado (${formatMoney(order.paidAmount)}).`,
      );
      return;
    }
    if (deliveryMode === 'DELIVERY') {
      if (!recipient.trim() || !phone.trim() || !address.trim() || !city.trim()) {
        setError('Completá destinatario, teléfono, dirección y localidad de entrega.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload: UpdateOrderAdminInput = {
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
        })),
        paymentMethod,
        delivery:
          deliveryMode === 'PICKUP'
            ? { mode: 'PICKUP' }
            : {
                mode: 'DELIVERY',
                recipient: recipient.trim(),
                phone: phone.trim(),
                address: address.trim(),
                city: city.trim(),
                references: references.trim() || undefined,
              },
        notes: notes.trim() ? notes.trim() : null,
        reason: reason.trim() || undefined,
      };

      const updated = await services.updateOrder(order.id, payload);
      onOrderUpdated(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al guardar los cambios del pedido.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const orderLabel = order.orderNumber || order.id;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Editar Pedido ${orderLabel}`}
      subtitle={`${order.commerceName} · Los precios de ítems existentes se conservan y el stock se ajusta automáticamente por diferencia`}
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6 text-xs">
        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Productos actuales + sumar del catálogo */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="font-bold uppercase tracking-wider text-slate-700">
              1. Artículos del Pedido *
            </label>
            <span className="text-slate-500 font-semibold">
              {lines.length} {lines.length === 1 ? 'ítem' : 'ítems'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Líneas actuales del pedido */}
            <div className="border border-slate-200 rounded-2xl p-3 bg-white flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <span className="font-bold uppercase tracking-wider text-slate-500 block">
                  Productos en el Pedido
                </span>

                {lines.length === 0 ? (
                  <div className="py-10 text-center text-slate-400">
                    <ShoppingCart className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    Agregá al menos un producto desde la derecha
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 pr-1 space-y-1">
                    {lines.map((line) => {
                      const catalogProd = productsById.get(line.productId);
                      const lineTotal = multiplyMoney(line.unitPrice, line.quantity);
                      return (
                        <div
                          key={line.productId}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-slate-800 truncate">{line.name}</p>
                            <p className="text-[10px] text-slate-400">
                              {formatMoney(line.unitPrice)} / {line.unit.toLowerCase()}
                              {catalogProd !== undefined && (
                                <span
                                  className={
                                    catalogProd.availableStock <= 0
                                      ? ' text-amber-600 font-semibold'
                                      : ''
                                  }
                                >
                                  {' '}
                                  · Stock: {catalogProd.availableStock}
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setLineQty(line.productId, line.quantity - 1)}
                              className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                              title="Restar 1"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={9999}
                              value={line.quantity}
                              onChange={(e) => {
                                const parsed = parseInt(e.target.value, 10);
                                if (Number.isFinite(parsed) && parsed > 0) {
                                  setLineQty(line.productId, parsed);
                                }
                              }}
                              className="w-12 text-center py-0.5 bg-slate-50 border border-slate-200 rounded font-bold text-slate-800"
                            />
                            <button
                              type="button"
                              onClick={() => setLineQty(line.productId, line.quantity + 1)}
                              className="p-1 bg-teal-50 hover:bg-teal-600 text-teal-700 hover:text-white rounded cursor-pointer"
                              title="Sumar 1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setLineQty(line.productId, 0)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer ml-1"
                              title="Quitar artículo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="font-bold text-slate-900 min-w-16 text-right">
                            {formatMoney(lineTotal)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Total anterior:</span>
                  <span className="font-semibold line-through">{formatMoney(order.total)}</span>
                </div>
                {Number(order.paidAmount) > 0 && (
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Ya abonado:</span>
                    <span className="font-bold text-emerald-700">
                      {formatMoney(order.paidAmount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold text-slate-700">Nuevo Total:</span>
                  <span
                    className={`text-base font-black ${
                      belowPaidAmount ? 'text-rose-600' : 'text-teal-700'
                    }`}
                  >
                    {formatMoney(nextTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Sumar productos del catálogo */}
            <div className="space-y-2 border border-slate-200 rounded-2xl p-3 bg-slate-50/60">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold uppercase tracking-wider text-slate-500 block">
                  Sumar Producto del Catálogo
                </span>
                {!loadingCatalog && (
                  <span className="text-[11px] text-slate-500">
                    {filteredCatalog.length} de {availableCatalogCount}
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Buscar por nombre, marca, SKU o categoría..."
                    value={searchTermProduct}
                    onChange={(e) => setSearchTermProduct(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                {categories.length > 0 && (
                  <select
                    aria-label="Filtrar por categoría"
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                    className="sm:w-40 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
                  >
                    <option value="ALL">Todas las categorías</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {loadingCatalog ? (
                <div className="py-10 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-teal-600" />
                  Cargando catálogo...
                </div>
              ) : filteredCatalog.length === 0 ? (
                <p className="py-8 text-center text-slate-400">
                  No hay más productos que coincidan.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 pr-1 space-y-1">
                  {filteredCatalog.map((p) => (
                    <div
                      key={p.id}
                      className="p-2 bg-white rounded-xl border border-slate-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-400">
                          {p.sku} · {formatMoney(p.price)} ·{' '}
                          <span
                            className={
                              p.availableStock <= 0 ? 'text-amber-600 font-semibold' : ''
                            }
                          >
                            Stock: {p.availableStock}
                            {p.availableStock <= 0 ? ' (permitido)' : ''}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => addProduct(p)}
                        className="px-2.5 py-1 bg-teal-50 hover:bg-teal-600 text-teal-700 hover:text-white rounded-lg font-bold transition-colors shrink-0 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Sumar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Entrega */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <label className="font-bold uppercase tracking-wider text-slate-700 block">
            2. Datos de Entrega
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDeliveryMode('DELIVERY')}
              className={`flex-1 py-2 px-3 rounded-xl border flex items-center justify-center gap-2 font-bold cursor-pointer ${
                deliveryMode === 'DELIVERY'
                  ? 'bg-teal-50 border-teal-400 text-teal-800 shadow-xs'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <Truck className="w-4 h-4" />
              Envío a Domicilio
            </button>
            <button
              type="button"
              disabled={hasActiveTrip}
              onClick={() => setDeliveryMode('PICKUP')}
              title={
                hasActiveTrip
                  ? 'Retirá el pedido del viaje activo antes de cambiarlo a retiro en depósito'
                  : undefined
              }
              className={`flex-1 py-2 px-3 rounded-xl border flex items-center justify-center gap-2 font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                deliveryMode === 'PICKUP'
                  ? 'bg-teal-50 border-teal-400 text-teal-800 shadow-xs'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <MapPin className="w-4 h-4" />
              Retiro en Depósito
            </button>
          </div>

          {hasActiveTrip && (
            <p className="text-[11px] text-sky-700 font-medium">
              Este pedido está cargado en el viaje {order.activeTrip?.number}. Para cambiarlo a retiro en depósito primero retiralo del viaje.
            </p>
          )}

          {deliveryMode === 'DELIVERY' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-slate-600 mb-0.5">Destinatario *</label>
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-0.5">Teléfono *</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-0.5">Dirección *</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-0.5">Localidad *</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-600 mb-0.5">Referencias (opcional)</label>
                <input
                  type="text"
                  value={references}
                  onChange={(e) => setReferences(e.target.value)}
                  placeholder="Entre calles, horario de recepción..."
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* 3. Pago, Notas y Motivo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
              Medio de Pago Acordado
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as OrderPaymentMethod)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold"
            >
              <option value="TRANSFER">Transferencia Bancaria</option>
              <option value="CASH">Efectivo contra entrega</option>
              <option value="CARD">Tarjeta de débito/crédito</option>
              <option value="CURRENT_ACCOUNT">Cuenta Corriente</option>
            </select>
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
              Observaciones del Pedido
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas internas o para entrega..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
              Motivo de la Modificación (opcional — queda en historial)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej: Error de carga, cliente solicitó cambiar cantidades..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
            />
          </div>
        </div>

        {/* Botones */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSubmitting || lines.length === 0 || belowPaidAmount}
            className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition-all shadow-md disabled:opacity-50 cursor-pointer flex items-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Guardando Cambios...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Guardar Cambios ({formatMoney(nextTotal)})
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
