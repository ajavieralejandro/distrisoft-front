import React, { useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Boxes,
  Database,
  ExternalLink,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type SidebarNavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
  end: boolean;
  requiredAny: readonly string[];
};

const OPERATIONS_NAV_ITEMS: SidebarNavItem[] = [
  {
    to: '/admin',
    label: 'Panel General',
    icon: <LayoutDashboard className="w-5 h-5" />,
    end: true,
    requiredAny: ['orders:read_all', 'accounting:read', 'commerces:read'],
  },
  {
    to: '/admin/pedidos',
    label: 'Pedidos',
    icon: <ShoppingBag className="w-5 h-5" />,
    end: false,
    requiredAny: ['orders:read_all'],
  },
  {
    to: '/admin/reparto',
    label: 'Repartición y Rutas',
    icon: <Truck className="w-5 h-5" />,
    end: false,
    requiredAny: [
      'delivery:read_pool',
      'delivery:trips_read_all',
      'delivery:read_stock_transit',
      'delivery:vehicles_read',
      'delivery:drivers_manage',
    ],
  },
  {
    to: '/admin/comercios',
    label: 'Comercios',
    icon: <Store className="w-5 h-5" />,
    end: false,
    requiredAny: ['commerces:read'],
  },
  {
    to: '/admin/cuentas-corrientes',
    label: 'Cuentas Corrientes',
    icon: <Wallet className="w-5 h-5" />,
    end: false,
    requiredAny: ['current_account:read_all'],
  },
  {
    to: '/admin/productos',
    label: 'Productos y Stock',
    icon: <Package className="w-5 h-5" />,
    end: false,
    requiredAny: ['catalog:read'],
  },
  {
    to: '/admin/facturacion',
    label: 'Facturación y Caja',
    icon: <Receipt className="w-5 h-5" />,
    end: false,
    requiredAny: ['accounting:read', 'stock_purchases:read'],
  },
];

const SECURITY_NAV_ITEMS: SidebarNavItem[] = [
  {
    to: '/admin/perfiles',
    label: 'Perfiles y Permisos',
    icon: <ShieldCheck className="w-5 h-5" />,
    end: false,
    requiredAny: ['profiles:read'],
  },
  {
    to: '/admin/usuarios',
    label: 'Usuarios',
    icon: <Users className="w-5 h-5" />,
    end: false,
    requiredAny: ['users:read'],
  },
];

export const AdminLayout: React.FC = () => {
  const { user, isAdmin, canAny, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleOperations = useMemo(
    () => OPERATIONS_NAV_ITEMS.filter((item) => canAny(item.requiredAny)),
    [canAny],
  );

  const visibleSecurity = useMemo(
    () => SECURITY_NAV_ITEMS.filter((item) => canAny(item.requiredAny)),
    [canAny],
  );

  if (!user || !isAdmin) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const profileBadge = user.profileMeta?.name || 'Administrador';

  const renderNavLink = (item: SidebarNavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      onClick={() => setSidebarOpen(false)}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
          isActive
            ? 'bg-teal-500 text-white font-bold shadow-md shadow-teal-500/20'
            : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
        }`
      }
    >
      {item.icon}
      <span>{item.label}</span>
    </NavLink>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-slate-900 text-slate-300 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* Brand header */}
          <div className="h-18 px-6 border-b border-slate-800 flex items-center justify-between">
            <Link to="/admin" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
                <Boxes className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-black tracking-tight text-white">Distrisoft</span>
                <span className="block text-[10px] font-bold text-teal-400 tracking-wider uppercase truncate max-w-[140px]">
                  {profileBadge}
                </span>
              </div>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation links */}
          <div className="px-3 py-6 space-y-6">
            {visibleOperations.length > 0 && (
              <div className="space-y-1">
                <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Operaciones
                </div>
                {visibleOperations.map(renderNavLink)}
              </div>
            )}

            {visibleSecurity.length > 0 && (
              <div className="space-y-1 pt-5 border-t border-slate-800/90">
                <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-teal-400/80">
                  Accesos y Seguridad
                </div>
                {visibleSecurity.map(renderNavLink)}
              </div>
            )}
          </div>
        </div>

        {/* Footer info & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-3 shrink-0">
          <Link
            to="/"
            target="_blank"
            className="flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-800 rounded-xl transition-colors"
          >
            <span className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-teal-400" />
              Ver Landing Web
            </span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <div className="p-3 bg-slate-800/70 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-teal-400 shrink-0 font-bold text-xs">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{user.displayName}</p>
                <p className="text-[10px] text-teal-400 font-semibold truncate">{profileBadge}</p>
                <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-clip">
        <header className="h-18 bg-white border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 text-slate-600 hover:bg-slate-100 rounded-xl lg:hidden cursor-pointer"
              aria-label="Abrir barra lateral"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Distrisoft · {profileBadge}
              </span>
              <h2 className="text-base font-bold text-slate-800 leading-tight">
                Consola de Administración
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              API Conectada
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
