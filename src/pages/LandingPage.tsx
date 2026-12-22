import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Heart,
  MapPin,
  Package,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { CommerceRegistrationModal } from '@/components/CommerceRegistrationModal';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { useCompany } from '@/context/CompanyContext';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { Category, Product } from '@/types';

const PRODUCT_TINTS = [
  'from-teal-100 to-emerald-50 text-teal-700',
  'from-amber-100 to-orange-50 text-amber-700',
  'from-sky-100 to-indigo-50 text-sky-700',
  'from-rose-100 to-pink-50 text-rose-700',
  'from-lime-100 to-green-50 text-lime-700',
  'from-violet-100 to-fuchsia-50 text-violet-700',
];

const ProductVisual: React.FC<{ product: Product; index: number }> = ({ product, index }) => {
  const [failed, setFailed] = useState(false);
  const tint = PRODUCT_TINTS[index % PRODUCT_TINTS.length];

  if (product.imageUrl && !failed) {
    return (
      <div className="relative h-44 rounded-2xl bg-stone-50 overflow-hidden flex items-center justify-center">
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative h-44 rounded-2xl bg-gradient-to-br ${tint} overflow-hidden flex items-center justify-center`}
    >
      <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/40" />
      <div className="absolute -left-4 -top-4 w-16 h-16 rounded-full bg-white/30" />
      <span className="relative text-5xl font-black opacity-80 transition-transform duration-500 group-hover:scale-110">
        {product.name.trim().charAt(0).toUpperCase() || '•'}
      </span>
    </div>
  );
};

const SectionHeading: React.FC<{
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: string;
  dark?: boolean;
}> = ({ eyebrow, title, subtitle, dark }) => (
  <div className="text-center max-w-2xl mx-auto mb-12 animate-fade-up">
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-bold tracking-wide px-3.5 py-1.5 rounded-full ${
        dark ? 'bg-white/10 text-teal-200' : 'bg-teal-100/70 text-teal-800'
      }`}
    >
      <Sparkles className="w-3.5 h-3.5" />
      {eyebrow}
    </span>
    <h2
      className={`text-3xl sm:text-[2.6rem] font-extrabold tracking-tight mt-4 leading-tight ${
        dark ? 'text-white' : 'text-stone-900'
      }`}
    >
      {title}
    </h2>
    {subtitle && (
      <p className={`text-base mt-3 leading-relaxed ${dark ? 'text-teal-100/80' : 'text-stone-500'}`}>
        {subtitle}
      </p>
    )}
  </div>
);

export const LandingPage: React.FC = () => {
  const { company } = useCompany();
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');

  useEffect(() => {
    Promise.all([services.listCategories(), services.listProducts()]).then(
      ([cats, prods]) => {
        setCategories(cats);
        setProducts(prods);
      },
    );
  }, []);

  const displayedProducts = (
    activeCategory === 'ALL'
      ? products
      : products.filter((p) => p.categoryId === activeCategory)
  ).slice(0, 6);

  const faqs = [
    {
      q: `¿Qué comercios pueden registrarse en ${company.tradeName}?`,
      a: `${company.tradeName} está diseñado para comercios minoristas: almacenes, autoservicios, kioscos, minimarkets y gastronómicos que buscan abastecerse con listas de precios mayoristas transparentes.`,
    },
    {
      q: '¿Cómo funciona la línea de crédito y cuenta corriente?',
      a: 'Al dar de alta tu comercio, se te asigna un límite de crédito inicial para que puedas operar de inmediato. Podés pagar tus pedidos mediante transferencia bancaria o en efectivo al momento de recibir la mercadería.',
    },
    {
      q: '¿Cuál es la frecuencia y zona de entrega?',
      a: 'Contamos con recorridos diarios y programados. El pedido se coordina con franja horaria para que no interrumpas la atención de tu local.',
    },
    {
      q: '¿Puedo comprar también desde el celular?',
      a: `¡Sí! ${company.tradeName} cuenta con aplicación móvil conectada en tiempo real al mismo catálogo y stock central.`,
    },
  ];

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const openRegister = () => setIsRegisterModalOpen(true);

  return (
    <div className="min-h-screen bg-[#fbfaf7] text-stone-900 flex flex-col selection:bg-teal-500 selection:text-white overflow-x-hidden">
      <Navbar onOpenRegisterModal={openRegister} />

      {/* Hero */}
      <section className="relative pt-10 pb-24 lg:pt-16 lg:pb-32">
        {/* Soft blobs */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-[28rem] h-[28rem] rounded-full bg-teal-200/50 blur-3xl animate-blob" />
        <div className="pointer-events-none absolute top-20 right-[-6rem] w-[26rem] h-[26rem] rounded-full bg-amber-200/50 blur-3xl animate-blob [animation-delay:-6s]" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 w-80 h-80 rounded-full bg-emerald-100/60 blur-3xl animate-blob [animation-delay:-12s]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 items-center">
            <div className="lg:col-span-7 space-y-7 text-center lg:text-left animate-fade-up">
              <div className="inline-flex items-center gap-2 pl-1.5 pr-4 py-1.5 rounded-full bg-white shadow-sm ring-1 ring-stone-200/80 text-sm font-semibold text-stone-700">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-xs font-bold">
                  <Heart className="w-3 h-3 fill-current" /> Nuevo
                </span>
                La plataforma mayorista para tu negocio
              </div>

              <h1 className="text-[2.6rem] sm:text-6xl lg:text-[4.2rem] font-extrabold text-stone-900 tracking-tight leading-[1.05]">
                Tu almacén,{' '}
                <span className="relative inline-block">
                  <span className="relative z-10 text-teal-700">siempre lleno</span>
                  <span className="absolute left-0 right-0 bottom-1 sm:bottom-2 h-3 sm:h-4 bg-amber-300/70 rounded-full -z-0" />
                </span>
                <br className="hidden sm:block" /> sin salir del local.
              </h1>

              <p className="text-lg sm:text-xl text-stone-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                Pedí a precio mayorista desde el celu o la compu y recibilo en tu puerta en 24/48 hs.
                Con crédito comercial para que nunca te quedes sin stock.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
                <button
                  onClick={openRegister}
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 bg-teal-600 hover:bg-teal-700 text-white font-bold text-base rounded-full shadow-xl shadow-teal-600/25 transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <Store className="w-5 h-5" />
                  Sumá tu comercio gratis
                  <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                </button>
                <a
                  href="#catalogo"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 bg-white hover:bg-stone-50 text-stone-800 font-bold text-base rounded-full ring-1 ring-stone-200 shadow-sm transition-colors"
                >
                  <Package className="w-5 h-5 text-teal-600" />
                  Ver catálogo
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 text-sm text-stone-600 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" /> Alta sin costo
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" /> Envío sin cargo
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" /> Pagás al recibir
                </span>
              </div>
            </div>

            {/* Hero visual */}
            <div className="lg:col-span-5 animate-fade-up [animation-delay:150ms]">
              <div className="relative mx-auto max-w-md">
                {/* Floating chips */}
                <div className="absolute left-8 -top-10 z-20 hidden sm:flex items-center gap-2.5 bg-white rounded-2xl shadow-xl ring-1 ring-stone-100 px-4 py-3 animate-float">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-stone-900">Llega mañana</p>
                    <p className="text-[11px] text-stone-500">09:30 a 11:00 hs</p>
                  </div>
                </div>
                <div className="absolute -right-4 -bottom-6 z-20 flex items-center gap-2.5 bg-white rounded-2xl shadow-xl ring-1 ring-stone-100 px-4 py-3 animate-float [animation-delay:-3s]">
                  <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-stone-900">Crédito disponible</p>
                    <p className="text-[11px] text-teal-700 font-semibold">$ 150.000</p>
                  </div>
                </div>

                <div className="relative bg-white rounded-[2rem] shadow-2xl shadow-stone-900/10 ring-1 ring-stone-200/70 p-6 space-y-5 rotate-1 hover:rotate-0 transition-transform duration-500">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-400 text-white flex items-center justify-center shadow-md shadow-teal-500/30">
                        <ShoppingBasket className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-stone-900">Almacén Los Andes</h4>
                        <p className="text-xs text-stone-500 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> CABA
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                      ● Cuenta activa
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      { name: 'Agua Mineral 1.5 L (x6)', meta: '4 packs', price: '$ 5.000,00', tint: 'bg-sky-100 text-sky-700' },
                      { name: 'Cerveza Rubia 473ml (x6)', meta: '2 packs', price: '$ 12.840,00', tint: 'bg-amber-100 text-amber-700' },
                      { name: 'Arroz Largo Fino 1kg', meta: '2 un', price: '$ 3.960,00', tint: 'bg-lime-100 text-lime-700' },
                    ].map((item) => (
                      <div key={item.name} className="flex items-center gap-3 p-2.5 rounded-2xl bg-stone-50">
                        <div className={`w-10 h-10 rounded-xl ${item.tint} flex items-center justify-center font-black`}>
                          {item.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-stone-800 truncate">{item.name}</p>
                          <p className="text-[11px] text-stone-500">{item.meta}</p>
                        </div>
                        <span className="text-sm font-bold text-stone-900">{item.price}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <p className="text-xs text-stone-500">Total mayorista · envío gratis</p>
                      <p className="text-2xl font-extrabold text-stone-900">$ 21.800,00</p>
                    </div>
                    <button
                      onClick={openRegister}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-stone-900 hover:bg-teal-700 text-white text-sm font-bold rounded-full transition-colors cursor-pointer"
                    >
                      Pedir <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats strip */}
          <div className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto">
            {[
              { value: '+150', label: 'Comercios que ya compran', icon: Store },
              { value: '24/48 hs', label: 'Entregas programadas', icon: Truck },
              { value: '$150.000', label: 'Crédito inicial', icon: CreditCard },
            ].map(({ value, label, icon: Icon }) => (
              <div
                key={label}
                className="flex items-center gap-4 bg-white/80 backdrop-blur rounded-3xl ring-1 ring-stone-200/70 px-6 py-5 shadow-sm"
              >
                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-stone-900">{value}</div>
                  <div className="text-sm text-stone-500">{label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Catalog */}
      <section id="catalogo" className="py-24 bg-white rounded-t-[3rem] relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Lo que más se vende"
            title="Todo lo que tu estantería necesita"
            subtitle="Bebidas, almacén y limpieza con stock en tiempo real y precios mayoristas."
          />

          <div className="flex items-center gap-2 mb-10 overflow-x-auto pb-2 justify-start sm:justify-center [scrollbar-width:none]">
            {[{ id: 'ALL', name: 'Todos' }, ...categories].map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveCategory(c.id)}
                className={`shrink-0 px-5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                  activeCategory === c.id
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/25'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedProducts.map((p, idx) => (
              <div
                key={p.id}
                className="group bg-white rounded-3xl ring-1 ring-stone-200/80 p-3 flex flex-col hover:shadow-xl hover:shadow-stone-900/5 hover:-translate-y-1 transition-all duration-300"
              >
                <div className="relative">
                  <ProductVisual product={p} index={idx} />
                  <span
                    className={`absolute top-3 left-3 text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur bg-white/90 ${
                      p.availableStock > 10
                        ? 'text-emerald-700'
                        : p.availableStock > 0
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    ● {p.availableStock > 0 ? 'En stock' : 'Agotado'}
                  </span>
                </div>

                <div className="px-2 pt-4 pb-2 flex-1 flex flex-col">
                  <p className="text-xs font-semibold text-stone-400 uppercase tracking-wide">{p.brand}</p>
                  <h3 className="font-bold text-stone-900 text-lg leading-snug mt-0.5">{p.name}</h3>
                  <p className="text-sm text-stone-500 mt-1 line-clamp-2">{p.description}</p>
                  <p className="text-xs text-stone-500 mt-2">{p.presentation}</p>

                  <div className="mt-auto pt-4 flex items-end justify-between">
                    <div>
                      <span className="text-[11px] text-stone-400 block">Precio mayorista</span>
                      <span className="text-2xl font-extrabold text-stone-900">{formatMoney(p.price)}</span>
                    </div>
                    <button
                      onClick={openRegister}
                      aria-label={`Pedir ${p.name}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-teal-50 group-hover:bg-teal-600 text-teal-700 group-hover:text-white font-bold text-sm rounded-full transition-all cursor-pointer"
                    >
                      Pedir
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <button
              onClick={openRegister}
              className="group inline-flex items-center gap-2 px-7 py-3.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm rounded-full shadow-lg transition-colors cursor-pointer"
            >
              Ver el catálogo completo con más de 200 productos
              <ArrowRight className="w-4 h-4 text-teal-300 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </section>

      {/* Benefits (bento) */}
      <section id="beneficios" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow={`¿Por qué ${company.tradeName}?`}
            title="Pensado para el comerciante de barrio"
            subtitle="Menos tiempo comprando, más tiempo atendiendo a tus clientes."
          />

          <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
            <div className="md:col-span-4 relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-600 to-emerald-500 p-8 sm:p-10 text-white">
              <div className="absolute -right-10 -bottom-10 w-56 h-56 rounded-full bg-white/10" />
              <div className="absolute right-16 top-6 w-20 h-20 rounded-full bg-white/10" />
              <div className="relative max-w-md space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
                  <CreditCard className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-extrabold">Crédito y cuenta corriente</h3>
                <p className="text-teal-50/90 leading-relaxed">
                  Financiá tus reposiciones con un límite de crédito inmediato, para que tu stock nunca se corte en los días de más venta.
                </p>
              </div>
            </div>

            <div className="md:col-span-2 rounded-[2rem] bg-amber-50 ring-1 ring-amber-100 p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <BadgePercent className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-stone-900">Precios mayoristas netos</h3>
              <p className="text-stone-600 leading-relaxed">
                Sin intermediarios ni sorpresas. Escalas por bulto cerrado y promos semanales.
              </p>
            </div>

            <div className="md:col-span-3 rounded-[2rem] bg-sky-50 ring-1 ring-sky-100 p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Truck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-stone-900">Logística en tu puerta</h3>
              <p className="text-stone-600 leading-relaxed">
                Ahorrá fletes, tiempo y combustible. Entregamos en tu local con franja horaria confirmada.
              </p>
            </div>

            <div className="md:col-span-3 rounded-[2rem] bg-rose-50 ring-1 ring-rose-100 p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-stone-900">Pedidos 24/7, en la web o en la app</h3>
              <p className="text-stone-600 leading-relaxed">
                Hacé tu pedido al cerrar la caja o en un descanso, desde el celular o la compu.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="como-funciona" className="py-24 bg-[#fbfaf7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Así de simple"
            title="Empezá a comprar en 3 pasos"
            subtitle="100% digital y sin trámites engorrosos."
          />

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="hidden md:block absolute top-10 left-[16%] right-[16%] border-t-2 border-dashed border-teal-200" />
            {[
              {
                n: 1,
                icon: Store,
                title: 'Registrá tu comercio',
                text: 'Completá el formulario con el nombre de tu local, CUIT y dirección de entrega. La activación es inmediata.',
              },
              {
                n: 2,
                icon: ShoppingBasket,
                title: 'Armá tu pedido',
                text: 'Navegá las categorías, elegí cantidades y mirá el stock en tiempo real con precios mayoristas.',
              },
              {
                n: 3,
                icon: Truck,
                title: 'Recibí y pagá cómodo',
                text: 'Llegamos a tu local. Pagás en efectivo, por transferencia o desde tu cuenta corriente.',
              },
            ].map(({ n, icon: Icon, title, text }) => (
              <div key={n} className="relative text-center space-y-4 px-4">
                <div className="relative mx-auto w-20 h-20 rounded-[1.75rem] bg-white ring-1 ring-stone-200 shadow-lg shadow-stone-900/5 flex items-center justify-center">
                  <Icon className="w-8 h-8 text-teal-600" />
                  <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-amber-400 text-stone-900 text-sm font-extrabold flex items-center justify-center ring-4 ring-[#fbfaf7]">
                    {n}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-stone-900">{title}</h3>
                <p className="text-stone-600 leading-relaxed max-w-xs mx-auto">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Registration CTA */}
      <section id="registro" className="px-4 sm:px-6 lg:px-8 py-10 bg-[#fbfaf7]">
        <div className="max-w-6xl mx-auto relative overflow-hidden rounded-[2.5rem] bg-stone-900 px-6 py-16 sm:px-16 sm:py-20 text-center">
          <div className="pointer-events-none absolute -top-20 -left-20 w-80 h-80 rounded-full bg-teal-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-16 w-80 h-80 rounded-full bg-amber-400/20 blur-3xl" />

          <div className="relative max-w-2xl mx-auto space-y-5">
            <div className="flex items-center justify-center gap-1 text-amber-300">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="w-5 h-5 fill-current" />
              ))}
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Sumá tu negocio hoy mismo
            </h2>
            <p className="text-lg text-stone-300">
              Precios diferenciales, crédito inicial de $150.000 y entregas sin cargo. Te lleva menos de 2 minutos.
            </p>
            <div className="pt-2">
              <button
                onClick={openRegister}
                className="group inline-flex items-center gap-2.5 px-8 py-4 bg-teal-400 hover:bg-teal-300 text-stone-950 font-extrabold text-base rounded-full shadow-xl shadow-teal-400/20 transition-all hover:scale-[1.03] cursor-pointer"
              >
                <Store className="w-5 h-5" />
                Quiero registrarme
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
            <p className="text-sm text-stone-400">
              ¿Sos administrador de {company.tradeName}?{' '}
              <Link to="/login" className="text-teal-300 hover:underline font-semibold">
                Ingresá a la consola de gestión
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-24 bg-[#fbfaf7]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Dudas comunes" title="Preguntas frecuentes" />

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className={`rounded-3xl bg-white ring-1 transition-all ${
                    isOpen ? 'ring-teal-200 shadow-lg shadow-teal-900/5' : 'ring-stone-200/80'
                  }`}
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left font-bold text-stone-900 cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <span
                      className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                        isOpen ? 'bg-teal-600 text-white rotate-180' : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      <ChevronDown className="w-5 h-5" />
                    </span>
                  </button>
                  <div
                    className={`grid transition-all duration-300 ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-6 pb-6 text-stone-600 leading-relaxed">{faq.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />

      <CommerceRegistrationModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
      />
    </div>
  );
};
