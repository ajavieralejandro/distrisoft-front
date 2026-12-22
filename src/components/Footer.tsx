import React from 'react';
import { Boxes, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCompany } from '@/context/CompanyContext';

export const Footer: React.FC = () => {
  const { company } = useCompany();
  const fullAddress = [company.address.trim(), company.city.trim()]
    .filter(Boolean)
    .join(', ');

  return (
    <footer className="bg-[#fbfaf7] px-3 sm:px-6 pb-3">
      <div className="max-w-7xl mx-auto rounded-[2.5rem] bg-stone-900 text-stone-300">
        <div className="px-6 sm:px-10 lg:px-14 py-14">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            {/* Brand */}
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-400 flex items-center justify-center text-white shrink-0">
                  <Boxes className="w-5 h-5" />
                </div>
                <span className="text-xl font-extrabold tracking-tight text-white">
                  {company.tradeName}
                </span>
              </div>
              <p className="text-sm text-stone-400 leading-relaxed">
                {company.tagline.trim() ||
                  'Distribución mayorista para almacenes, kioscos y autoservicios. Catálogo en tiempo real y logística integrada.'}
              </p>
            </div>

            <div>
              <h4 className="text-sm font-bold text-white mb-4">Para comercios</h4>
              <ul className="space-y-3 text-sm text-stone-400">
                <li>
                  <a href="#beneficios" className="hover:text-teal-300 transition-colors">
                    Precios mayoristas
                  </a>
                </li>
                <li>
                  <a href="#catalogo" className="hover:text-teal-300 transition-colors">
                    Catálogo de productos
                  </a>
                </li>
                <li>
                  <a href="#como-funciona" className="hover:text-teal-300 transition-colors">
                    Entregas y envíos
                  </a>
                </li>
                <li>
                  <a href="#como-funciona" className="hover:text-teal-300 transition-colors">
                    Cuenta corriente y saldo
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold text-white mb-4">Gestión interna</h4>
              <ul className="space-y-3 text-sm text-stone-400">
                <li>
                  <Link to="/login" className="hover:text-teal-300 transition-colors">
                    Acceso administrador
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-teal-300 transition-colors">
                    Panel de control
                  </Link>
                </li>
                <li>
                  <Link to="/admin/pedidos" className="hover:text-teal-300 transition-colors">
                    Supervisión de pedidos
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold text-white mb-4">Contacto</h4>
              <ul className="space-y-3 text-sm text-stone-400">
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span>{fullAddress || 'Centro de Distribución Central'}</span>
                </li>
                {company.phone.trim() && (
                  <li className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-teal-400 shrink-0" />
                    <span>{company.phone.trim()}</span>
                  </li>
                )}
                {company.email.trim() && (
                  <li className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-teal-400 shrink-0" />
                    <span>{company.email.trim()}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 gap-4">
            <p>
              © {new Date().getFullYear()} {company.tradeName}. Todos los derechos reservados.
            </p>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-800 text-stone-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Todos los sistemas operativos
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
