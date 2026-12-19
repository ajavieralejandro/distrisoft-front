import React, { useMemo } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Boxes, CarFront, Map, Route as RouteIcon, Truck, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const SUB_NAV = [
  {
    to: '/admin/reparto',
    label: 'Planificar y Cargar',
    icon: Map,
    end: true,
    requiredAny: ['delivery:read_pool'],
  },
  {
    to: '/admin/reparto/viajes',
    label: 'Viajes',
    icon: RouteIcon,
    end: false,
    requiredAny: ['delivery:trips_read_all', 'delivery:trips_read_assigned'],
  },
  {
    to: '/admin/reparto/stock-transito',
    label: 'Stock en Transporte',
    icon: Boxes,
    end: false,
    requiredAny: ['delivery:read_stock_transit'],
  },
  {
    to: '/admin/reparto/vehiculos',
    label: 'Vehículos',
    icon: CarFront,
    end: false,
    requiredAny: ['delivery:vehicles_read'],
  },
  {
    to: '/admin/reparto/repartidores',
    label: 'Repartidores',
    icon: Users,
    end: false,
    requiredAny: ['delivery:drivers_manage'],
  },
];

export const DistributionLayout: React.FC = () => {
  const { canAny } = useAuth();

  const visibleNav = useMemo(
    () => SUB_NAV.filter((item) => canAny(item.requiredAny)),
    [canAny],
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl shrink-0">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Repartición y Rutas
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Carga de pedidos, seguimiento de viajes, stock en medios de transporte, vehículos y repartidores
            </p>
          </div>
        </div>

        <nav
          aria-label="Secciones de Repartición y Rutas"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-2 border-t border-slate-100"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-sm shadow-teal-600/20'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <Outlet />
    </div>
  );
};
