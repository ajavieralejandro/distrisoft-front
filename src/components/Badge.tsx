import React from 'react';
import type {
  CommerceStatus,
  DeliveryTripStatus,
  DeliveryTripStopStatus,
  OrderStatus,
  PaymentStatus,
  VehicleStatus,
} from '@/types';

export const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  PENDING: {
    label: 'Pendiente',
    bg: 'bg-amber-50 border-amber-200/80',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  CONFIRMED: {
    label: 'Confirmado',
    bg: 'bg-blue-50 border-blue-200/80',
    text: 'text-blue-800',
    dot: 'bg-blue-500',
  },
  PREPARING: {
    label: 'En preparación',
    bg: 'bg-indigo-50 border-indigo-200/80',
    text: 'text-indigo-800',
    dot: 'bg-indigo-500',
  },
  DISPATCHED: {
    label: 'Despachado',
    bg: 'bg-sky-50 border-sky-200/80',
    text: 'text-sky-800',
    dot: 'bg-sky-500',
  },
  DELIVERED: {
    label: 'Entregado',
    bg: 'bg-emerald-50 border-emerald-200/80',
    text: 'text-emerald-800',
    dot: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Cancelado',
    bg: 'bg-rose-50 border-rose-200/80',
    text: 'text-rose-800',
    dot: 'bg-rose-500',
  },
};

export const PAYMENT_STATUS_CONFIG: Record<
  PaymentStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  UNPAID: {
    label: 'Impago',
    bg: 'bg-rose-50 border-rose-200/70',
    text: 'text-rose-700',
    dot: 'bg-rose-500',
  },
  PARTIAL: {
    label: 'Pago parcial',
    bg: 'bg-amber-50 border-amber-200/70',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
  },
  PAID: {
    label: 'Pagado',
    bg: 'bg-emerald-50 border-emerald-200/70',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
  },
};

export const OrderStatusBadge: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const config = ORDER_STATUS_CONFIG[status] || ORDER_STATUS_CONFIG.PENDING;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
};

export const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  const config = PAYMENT_STATUS_CONFIG[status] || PAYMENT_STATUS_CONFIG.UNPAID;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
};

export const CommerceStatusBadge: React.FC<{ status: CommerceStatus }> = ({ status }) => {
  const isActive = status === 'ACTIVE';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        isActive
          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
          : 'bg-slate-100 border-slate-200 text-slate-600'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`}
      />
      {isActive ? 'Activo' : 'Inactivo'}
    </span>
  );
};

export const StockBadge: React.FC<{ stock: number; minStock?: number }> = ({
  stock,
  minStock = 10,
}) => {
  if (stock < 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-700">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
        Faltante ({stock})
      </span>
    );
  }
  if (stock === 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-700">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        Sin stock (0)
      </span>
    );
  }
  if (stock <= minStock) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-700">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
        Stock bajo ({stock})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
      {stock} unidades
    </span>
  );
};

export const VehicleStatusBadge: React.FC<{ status: VehicleStatus }> = ({ status }) => {
  const isAvailable = status === 'AVAILABLE';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
        isAvailable
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-sky-50 border-sky-200 text-sky-800'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          isAvailable ? 'bg-emerald-500' : 'bg-sky-500 animate-pulse'
        }`}
      />
      {isAvailable ? 'Disponible' : 'En reparto'}
    </span>
  );
};

const TRIP_STATUS_CONFIG: Record<
  DeliveryTripStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  LOADING: {
    label: 'En carga',
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  IN_TRANSIT: {
    label: 'En viaje',
    bg: 'bg-sky-50 border-sky-200',
    text: 'text-sky-800',
    dot: 'bg-sky-500 animate-pulse',
  },
  COMPLETED: {
    label: 'Finalizado',
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-800',
    dot: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Cancelado',
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-800',
    dot: 'bg-rose-500',
  },
};

export const TripStatusBadge: React.FC<{ status: DeliveryTripStatus }> = ({ status }) => {
  const cfg = TRIP_STATUS_CONFIG[status] ?? TRIP_STATUS_CONFIG.LOADING;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};

const STOP_STATUS_CONFIG: Record<
  DeliveryTripStopStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  PENDING: {
    label: 'Pendiente',
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  DELIVERED: {
    label: 'Entregado',
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-800',
    dot: 'bg-emerald-500',
  },
  FAILED: {
    label: 'No entregado',
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-800',
    dot: 'bg-rose-500',
  },
};

export const TripStopStatusBadge: React.FC<{ status: DeliveryTripStopStatus }> = ({
  status,
}) => {
  const cfg = STOP_STATUS_CONFIG[status] ?? STOP_STATUS_CONFIG.PENDING;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.bg} ${cfg.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};
