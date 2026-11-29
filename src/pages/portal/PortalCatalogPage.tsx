import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Boxes,
  Check,
  CheckCircle2,
  Filter,
  Loader2,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Store,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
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

  // Local state for quantity input before adding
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
      [productId]: Math.max(1, val),
    }));
  };

  const handleAddToCart = (product: Product) => {
    const qty = getQuantity(product.id);
    addItem(product, qty);
    setAddedNotice(product.id);
    setTimeout(() => setAddedNotice(null), 1500);
  };

  const filteredProducts = products.filter((p) => {
    if (selectedCategoryId !== 'ALL' && p.categoryId !== selectedCategoryId) {
      return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchBrand = p.brand.toLowerCase().includes(q);
      const matchSku = p.sku.toLowerCase().includes(q);
      return matchName || matchBrand || matchSku;
    }
    return true;
  });

  return (
    <div className="space-y-6">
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
            Seleccioná los productos y cantidades que necesitás. Podés pagar con tu cuenta corriente o al recibir el pedido.
          </p>
        </div>
      </div>

      {/* Search and Filters */}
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
            const isOutOfStock = product.availableStock <= 0;
            const wasJustAdded = addedNotice === product.id;

            return (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
              >
                {/* Product Header & Image */}
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {product.brand} · SKU: {product.sku}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        isOutOfStock
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {isOutOfStock ? 'Sin Stock' : `Stock: ${product.availableStock}`}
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

                {/* Bottom Actions / Add to cart */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
                  {/* Quantity Stepper */}
                  <div className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      disabled={isOutOfStock || currentQty <= 1}
                      onClick={() => setQuantity(product.id, currentQty - 1)}
                      className="p-2 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max={product.availableStock || 999}
                      value={currentQty}
                      onChange={(e) => setQuantity(product.id, parseInt(e.target.value) || 1)}
                      disabled={isOutOfStock}
                      className="w-10 text-center text-xs font-bold text-slate-800 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isOutOfStock || currentQty >= (product.availableStock || 999)}
                      onClick={() => setQuantity(product.id, currentQty + 1)}
                      className="p-2 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Add button */}
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => handleAddToCart(product)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      wasJustAdded
                        ? 'bg-emerald-600 text-white'
                        : isOutOfStock
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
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
