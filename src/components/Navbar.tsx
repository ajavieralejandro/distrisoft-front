import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Boxes, Menu, ShieldCheck, Store, UserCheck, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCompany } from '@/context/CompanyContext';

type NavbarProps = {
  onOpenRegisterModal: () => void;
};

const NAV_LINKS = [
  { href: '#catalogo', label: 'Catálogo', mobileLabel: 'Catálogo mayorista' },
  { href: '#beneficios', label: 'Beneficios', mobileLabel: 'Beneficios para comercios' },
  { href: '#como-funciona', label: 'Cómo funciona', mobileLabel: 'Cómo funciona' },
  { href: '#faq', label: 'Preguntas', mobileLabel: 'Preguntas frecuentes' },
];

export const Navbar: React.FC<NavbarProps> = ({ onOpenRegisterModal }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { isAuthenticated, isAdmin, isSales } = useAuth();
  const { company } = useCompany();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-3">
      <div
        className={`max-w-7xl mx-auto rounded-full transition-all duration-300 ${
          scrolled || mobileMenuOpen
            ? 'bg-white/85 backdrop-blur-xl shadow-lg shadow-stone-900/5 ring-1 ring-stone-200/70'
            : 'bg-transparent'
        }`}
      >
        <div className="flex items-center justify-between h-16 pl-3 pr-2 sm:pl-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-400 flex items-center justify-center text-white shadow-md shadow-teal-500/30 group-hover:rotate-6 transition-transform">
              <Boxes className="w-5 h-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-stone-900">
              {company.tradeName}
            </span>
          </Link>

          {/* Desktop links */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-semibold text-stone-600">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="px-4 py-2 rounded-full hover:bg-stone-100 hover:text-stone-900 transition-colors"
              >
                {l.label}
              </a>
            ))}
          </nav>

          {/* Actions */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={onOpenRegisterModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-bold text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
            >
              <Store className="w-4 h-4" />
              Sumar mi comercio
            </button>

            {isAuthenticated ? (
              isSales ? (
                <button
                  onClick={() => navigate('/ventas')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-100" />
                  Portal ventas
                </button>
              ) : isAdmin ? (
                <button
                  onClick={() => navigate('/admin')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold bg-stone-900 hover:bg-stone-800 text-white transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-teal-300" />
                  Panel admin
                </button>
              ) : (
                <button
                  onClick={() => navigate('/portal')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  Mi portal
                </button>
              )
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold bg-stone-900 hover:bg-stone-800 text-white transition-colors"
              >
                <UserCheck className="w-4 h-4 text-teal-300" />
                Ingresar
              </Link>
            )}
          </div>

          {/* Mobile */}
          <div className="flex sm:hidden items-center gap-1.5">
            <button
              onClick={onOpenRegisterModal}
              className="px-3.5 py-2 text-xs font-bold bg-teal-600 text-white rounded-full"
            >
              Sumar comercio
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-stone-700 hover:bg-stone-100 rounded-full"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile dropdown */}
      {mobileMenuOpen && (
        <div className="sm:hidden mt-2 mx-auto max-w-7xl rounded-3xl bg-white shadow-xl ring-1 ring-stone-200/70 p-4 space-y-3">
          <nav className="flex flex-col gap-1 font-semibold text-stone-700 text-sm">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-3 rounded-2xl hover:bg-stone-50"
              >
                {l.mobileLabel}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-stone-100 flex flex-col gap-2">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenRegisterModal();
              }}
              className="w-full py-3 px-4 text-center text-sm font-bold bg-teal-600 text-white rounded-full"
            >
              Registrar mi comercio
            </button>
            <Link
              to={
                isAuthenticated
                  ? isSales
                    ? '/ventas'
                    : isAdmin
                      ? '/admin'
                      : '/portal'
                  : '/login'
              }
              onClick={() => setMobileMenuOpen(false)}
              className="w-full py-3 px-4 text-center text-sm font-bold bg-stone-900 text-white rounded-full"
            >
              {isAuthenticated
                ? isSales
                  ? 'Ir al portal de ventas'
                  : isAdmin
                    ? 'Ir al panel admin'
                    : 'Ir a mi portal'
                : 'Ingresar'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
