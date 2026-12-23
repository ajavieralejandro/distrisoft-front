import React, { useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Boxes,
  ClipboardList,
  Home,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import { homeRouteForWorkspace, useAuth } from '@/context/AuthContext';
import { useCompany } from '@/context/CompanyContext';

type SalesNavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
  end: boolean;
  requiredAny: readonly string[];
};

const SALES_NAV_ITEMS: SalesNavItem[] = [
  {
    to: '/ventas',
    label: 'Inicio',
    icon: <Home className="w-4 h-4" />,
    end: true,
    requiredAny: [],
  },
  {
    to: '/ventas/pedidos',
    label: 'Pedidos',
    icon: <ShoppingBag className="w-4 h-4" />,
    end: false,
    requiredAny: ['orders:read_all'],
  },
  {
    to: '/ventas/comercios',
    label: 'Comercios',
    icon: <Store className="w-4 h-4" />,
    end: false,
    requiredAny: ['commerces:read'],
  },
  {
    to: '/ventas/catalogo',
    label: 'Catálogo',
    icon: <Package className="w-4 h-4" />,
    end: false,
    requiredAny: ['catalog:read'],
  },
];

export const SalesLayout: React.FC = () => {
  const { user, workspace, canAny, logout } = useAuth();
  const { company } = useCompany();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNav = useMemo(
    () =>
      SALES_NAV_ITEMS.filter(
        (item) => item.requiredAny.length === 0 || canAny(item.requiredAny),
      ),
    [canAny],
  );

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (workspace !== 'SALES') {
    return <Navigate to={homeRouteForWorkspace(workspace)} replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const profileBadge = user.profileMeta?.name || 'Encargado de Ventas';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-3">
            <Link to="/ventas" className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 shrink-0">
                <Boxes className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-base font-extrabold text-slate-900 tracking-tight truncate block">
                  {company.tradeName}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                  <ClipboardList className="w-3 h-3" />
                  Portal de Ventas
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {visibleNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-xl text-xs border border-slate-200">
                <User className="w-4 h-4 text-emerald-600" />
                <div className="text-left leading-tight">
                  <p className="font-bold text-slate-900">{user.displayName}</p>
                  <p className="text-[10px] font-semibold text-emerald-700">
                    {profileBadge}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 text-slate-600 hover:bg-slate-100 rounded-xl md:hidden cursor-pointer"
                aria-label="Abrir menú"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-4 space-y-1">
            <div className="py-2 px-3 mb-2 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs font-bold text-slate-900">
                {user.displayName}
              </p>
              <p className="text-[10px] font-semibold text-emerald-700">
                {profileBadge}
              </p>
              <p className="text-[10px] text-slate-500">{user.email}</p>
            </div>
            {visibleNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
};
