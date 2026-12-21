import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Boxes,
  Check,
  Flame,
  Loader2,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { LOW_STOCK_THRESHOLD } from '@/domain/stock';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { Category, Product } from '@/types';

export const PortalCatalogPage: React.FC = () => {
  const { addItem, items: cartItems, totalItems, totalAmount } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Local state for quantity input before adding in main grid
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    Promise.all([
      services.listProducts(undefined, false), // solo productos activos
      services.listCategories(),
    ])
      .then(([prodList, catList]) => {
        if (!isMounted) return;
        setProducts(prodList);
        setCategories(catList);
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setError(err?.message || 'Error al cargar el catálogo');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const getQuantity = (productId: string) => quantities[productId] || 1;

  const setQuantity = (productId: string, val: number) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: Math.min(9999, Math.max(1, val)),
    }));
  };

  const handleAddToCart = (product: Product, qty?: number) => {
    const finalQty = qty !== undefined ? qty : getQuantity(product.id);
    addItem(product, finalQty);
    setAddedNotice(product.id);
    setTimeout(() => setAddedNotice(null), 1500);
  };

  // Novedades: tomamos los primeros 6 productos activos del catálogo
  const newArrivals = products.slice(0, 6);

  const categoryNameById = React.useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const filteredProducts = products.filter((p) => {
    if (selectedCategoryId !== 'ALL') {
      const inCategory =
        p.categoryId === selectedCategoryId ||
        (Array.isArray(p.categoryIds) && p.categoryIds.includes(selectedCategoryId)) ||
        (Array.isArray(p.categories) && p.categories.some((c) => c.id === selectedCategoryId));
      if (!inCategory) return false;
    }
    if (searchTerm.trim()) {
      const norm = (value: string) =>
        value
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
      const q = norm(searchTerm.trim());
      const matchName = norm(p.name).includes(q);
      const matchBrand = norm(p.brand).includes(q);
      const matchSku = norm(p.sku).includes(q);
      const categoryNames = [
        ...(p.categories?.map((c) => c.name) ?? []),
        ...(p.categoryIds?.map((id) => categoryNameById.get(id) ?? '') ?? []),
        categoryNameById.get(p.categoryId) ?? '',
      ];
      const matchCategory = categoryNames.some((name) => name && norm(name).includes(q));
      return matchName || matchBrand || matchSku || matchCategory;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Top Banner / Hero */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg">
        <div className="relative z-10 max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            Catálogo Mayorista en Vivo
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Hacé tu pedido de mercadería
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Precios mayoristas directos. Agregá al carrito y confirmá tu pedido en minutos.
          </p>
        </div>
      </div>

      {/* NOVEDADES / RECIÉN INGRESADOS (SECCIÓN SUPERIOR DESTACADA) */}
      {!isLoading && newArrivals.length > 0 && !searchTerm && selectedCategoryId === 'ALL' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-amber-100 text-amber-700 rounded-lg">
                <Flame className="w-4 h-4" />
              </div>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Novedades e Ingresos Recientes
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              Agregá directo a tu pedido con 1 clic
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {newArrivals.map((product) => {
              const wasJustAdded = addedNotice === product.id;
              const inCart = cartItems.find((i) => i.product.id === product.id);

              return (
                <div
                  key={`new-${product.id}`}
                  className="bg-white rounded-2xl p-4 border-2 border-teal-500/30 hover:border-teal-500 shadow-xs hover:shadow-md transition-all flex items-center justify-between gap-3 relative overflow-hidden"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-950">
                        Novedad
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 truncate">
                        {product.brand}
                      </span>
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {product.name}
                    </h4>
                    <p className="text-xs font-black text-teal-700">
                      {formatMoney(product.price)}{' '}
                      <span className="text-[10px] font-normal text-slate-400">
                        /{product.unit} ({product.presentation})
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddToCart(product, 1)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                      wasJustAdded
                        ? 'bg-emerald-600 text-white'
                        : inCart
                        ? 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
                        : 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs'
                    }`}
                  >
                    {wasJustAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>¡Listo!</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>{inCart ? `+1 (${inCart.quantity})` : 'Agregar 1'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Catalog Search and Filters */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por producto, marca o código..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 shadow-xs"
            />
          </div>

          {/* View Cart Button if items exist */}
          {totalItems > 0 && (
            <Link
              to="/portal/carrito"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm rounded-2xl shadow-md transition-all cursor-pointer shrink-0"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Ver Carrito ({totalItems} items · {formatMoney(totalAmount)})</span>
            </Link>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('ALL')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              selectedCategoryId === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            Todas las categorías ({products.length})
          </button>
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedCategoryId === cat.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-20 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500">Cargando catálogo en tiempo real...</p>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {/* Products Grid */}
      {!isLoading && !error && filteredProducts.length === 0 && (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-xs space-y-2">
          <Package className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No encontramos productos</h3>
          <p className="text-xs text-slate-500">
            Probá ajustando los filtros de búsqueda o categoría.
          </p>
        </div>
      )}

      {!isLoading && !error && filteredProducts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredProducts.map((product) => {
            const inCart = cartItems.find((i) => i.product.id === product.id);
            const currentQty = getQuantity(product.id);
            const isLowStock = product.availableStock <= LOW_STOCK_THRESHOLD;
            const wasJustAdded = addedNotice === product.id;

            return (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
              >
                {/* Product Header */}
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {product.brand} · SKU: {product.sku}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        isLowStock
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {isLowStock ? 'Stock bajo' : 'Disponible'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-2">
                      {product.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Presentación: <span className="font-medium text-slate-700">{product.presentation}</span>
                    </p>
                  </div>

                  {/* Price */}
                  <div className="pt-2">
                    <p className="text-lg font-black text-slate-900">
                      {formatMoney(product.price)}
                    </p>
                    <p className="text-[10px] text-slate-400">Precio mayorista por {product.unit}</p>
                  </div>
                </div>

                {/* Bottom Actions / Add to cart with stepper */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
                  {/* Quantity Stepper */}
                  <div className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      disabled={currentQty <= 1}
                      onClick={() => setQuantity(product.id, currentQty - 1)}
                      className="p-2 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="9999"
                      value={currentQty}
                      onChange={(e) => setQuantity(product.id, parseInt(e.target.value, 10) || 1)}
                      className="w-10 text-center text-xs font-bold text-slate-800 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={currentQty >= 9999}
                      onClick={() => setQuantity(product.id, currentQty + 1)}
                      className="p-2 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Add button */}
                  <button
                    type="button"
                    onClick={() => handleAddToCart(product)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      wasJustAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs'
                    }`}
                  >
                    {wasJustAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>¡Agregado!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>{inCart ? `Agregar (+${currentQty})` : 'Agregar'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
