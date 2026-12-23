import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Package, RefreshCw, Search } from 'lucide-react';
import { StockBadge } from '@/components/Badge';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { Category, Product, ProductUnit } from '@/types';

const UNIT_LABELS: Record<ProductUnit, string> = {
  UNIT: 'Unidad',
  PACK: 'Pack',
  BOX: 'Caja',
};

export const SalesCatalogPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const loadCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        services.listProducts(),
        services.listCategories(),
      ]);
      setProducts(prods.filter((p) => p.isVisible !== false && p.active !== false));
      setCategories(cats);
    } catch (err: any) {
      setError(err?.message || 'No se pudo cargar el catálogo de productos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryId) {
        const matchesCat =
          p.categoryId === categoryId ||
          p.categoryIds?.includes(categoryId) ||
          p.categories?.some((c) => c.id === categoryId);
        if (!matchesCat) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (categoryNameById.get(p.categoryId) || '').toLowerCase().includes(q)
      );
    });
  }, [products, categoryId, search, categoryNameById]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Catálogo Comercial
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Consulta de precios de venta y stock disponible para toma de pedidos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCatalog()}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, marca, SKU o categoría..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
          />
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryId('')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                !categoryId
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todas
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setCategoryId(categoryId === cat.id ? '' : cat.id)
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  categoryId === cat.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-7 h-7 text-emerald-600 animate-spin mx-auto mb-2" />
            <p className="text-sm text-slate-500">Cargando catálogo...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">
              No se encontraron productos
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Probá ajustando el texto de búsqueda o la categoría.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Producto</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Presentación</th>
                  <th className="py-3 px-4 text-right">Precio de venta</th>
                  <th className="py-3 px-4 text-right">Stock disponible</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 font-black flex items-center justify-center shrink-0">
                            {product.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-slate-900 text-sm">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {product.brand}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {product.sku}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {categoryNameById.get(product.categoryId) || 'General'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {product.presentation} ({UNIT_LABELS[product.unit]})
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-emerald-700 text-sm tabular-nums">
                      {formatMoney(product.price)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <span className="font-bold text-slate-800 tabular-nums">
                          {product.availableStock}
                        </span>
                        <StockBadge stock={product.availableStock} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
