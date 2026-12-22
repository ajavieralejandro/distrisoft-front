import React, { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Boxes,
  Building,
  CreditCard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  ShoppingCart,
  Store,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCompany } from '@/context/CompanyContext';
import { services } from '@/services';
import type { Commerce } from '@/types';

type CommerceLayoutProps = {
  onOpenCart?: () => void;
};

export const CommerceLayout: React.FC<CommerceLayoutProps> = () => {
  const { user, logout } = useAuth();
  const { totalItems } = useCart();
  const { company } = useCompany();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commerce, setCommerce] = useState<Commerce | null>(null);

  // Guard: Solo usuarios con perfil COMMERCE
  if (!user || user.profile !== 'COMMERCE') {
    return <Navigate to="/login" replace />;
  }

  useEffect(() => {
    if (user.commerceId) {
      services
        .getCommerce(user.commerceId)
        .then((data) => setCommerce(data))
        .catch(() => {});
    }
  }, [user.commerceId]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    {
      to: '/portal',
      label: 'Catálogo & Pedido',
      icon: <Package className="w-4 h-4" />,
      end: true,
    },
    {
      to: '/portal/pedidos',
      label: 'Mis Pedidos',
      icon: <ShoppingBag className="w-4 h-4" />,
      end: false,
    },
    {
      to: '/portal/cuenta',
      label: 'Mi Cuenta Corriente',
      icon: <Wallet className="w-4 h-4" />,
      end: false,
    },
    {
      to: '/portal/perfil',
      label: 'Mi Perfil & Datos',
      icon: <Building className="w-4 h-4" />,
      end: false,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header / Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand Logo & Client Badge */}
            <div className="flex items-center gap-3">
              <Link to="/portal" className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-400 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-base font-extrabold text-slate-900 tracking-tight">
                    {company.tradeName}
                  </span>
                  <span className="hidden sm:inline-block ml-2 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-teal-50 text-teal-700 border border-teal-200/80 rounded-md">
                    Portal Clientes
                  </span>
                </div>
              </Link>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 border border-teal-200/80 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>

            {/* Right: Cart, Commerce info & Logout */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Commerce info pill */}
              <Link
                to="/portal/perfil"
                className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200/80 rounded-xl text-xs border border-slate-200 transition-colors"
                title="Ver y editar datos del comercio"
              >
                <Store className="w-4 h-4 text-teal-600" />
                <div className="text-left">
                  <p className="font-bold text-slate-900 leading-none">
                    {commerce?.tradeName || user.displayName}
                  </p>
                  {commerce?.taxId && (
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-none">
                      CUIT: {commerce.taxId}
                    </p>
                  )}
                </div>
              </Link>

              {/* Cart Button */}
              <Link
                to="/portal/carrito"
                className="relative inline-flex items-center gap-2 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="hidden sm:inline">Carrito</span>
                {totalItems > 0 && (
                  <span className="w-5 h-5 bg-teal-400 text-slate-950 font-black text-[11px] rounded-full flex items-center justify-center animate-in zoom-in">
                    {totalItems}
                  </span>
                )}
              </Link>

              {/* Logout button */}
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                title="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>

              {/* Mobile menu button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 text-slate-600 hover:bg-slate-100 rounded-xl md:hidden"
                aria-label="Abrir menú"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-4 space-y-1">
            <div className="py-2 px-3 mb-2 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs font-bold text-slate-900">{commerce?.tradeName || user.displayName}</p>
              {commerce?.taxId && (
                <p className="text-[10px] text-slate-500">CUIT: {commerce.taxId}</p>
              )}
            </div>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 border border-teal-200'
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

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <Outlet context={{ commerce }} />
      </main>
    </div>
  );
};
