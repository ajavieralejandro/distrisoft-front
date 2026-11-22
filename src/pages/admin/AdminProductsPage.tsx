import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Edit,
  FileSpreadsheet,
  Filter,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { StockBadge } from '@/components/Badge';
import { Modal } from '@/components/Modal';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type {
  Category,
  Product,
  ProductExcelImportSummary,
  ProductUnit,
} from '@/types';

function calculateMargin(priceStr: string, costStr?: string) {
  const price = Number(priceStr);
  const cost = Number(costStr || '0');
  if (!cost || cost <= 0 || !price || price <= 0) return null;

  const margin = ((price - cost) / price) * 100;
  const markup = ((price - cost) / cost) * 100;

  return {
    margin: margin.toFixed(1),
    markup: markup.toFixed(1),
    isNegative: price < cost,
    isLow: margin < 15,
    isGood: margin >= 30,
  };
}

export const AdminProductsPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'EXHAUSTED' | 'LOW' | 'NORMAL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [editProduct, setEditProduct] = useState<Product | null>(null);

  // Category Management Modal (M:N)
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [activeManageCategoryId, setActiveManageCategoryId] = useState<string>('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editCategoryName, setEditCategoryName] = useState('');
  const [categoryProductSearch, setCategoryProductSearch] = useState('');
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [categoryModalError, setCategoryModalError] = useState<string | null>(null);

  // Excel import/export state
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [isImportingExcel, setIsImportingExcel] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [excelSummary, setExcelSummary] =
    useState<ProductExcelImportSummary | null>(null);

  // Stock edit state
  const [newStockValue, setNewStockValue] = useState<number>(0);
  const [newCostPriceValue, setNewCostPriceValue] = useState<string>('');
  const [isStockSubmitting, setIsStockSubmitting] = useState(false);

  // Success message toast/banner
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Add Product form state
  const [addForm, setAddForm] = useState({
    sku: '',
    name: '',
    description: '',
    categoryId: '',
    categoryIds: [] as string[],
    brand: '',
    unit: 'UNIT' as ProductUnit,
    presentation: '',
    price: '',
    costPrice: '',
    availableStock: 50,
    imageUrl: '',
    active: true,
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, prods] = await Promise.all([
        services.listCategories(),
        services.listProducts(undefined, true),
      ]);
      setCategories(cats);
      setProducts(prods);
      if (cats.length > 0) {
        if (!addForm.categoryId) {
          setAddForm((prev) => ({
            ...prev,
            categoryId: cats[0].id,
            categoryIds: [cats[0].id],
          }));
        }
        if (!activeManageCategoryId) {
          setActiveManageCategoryId(cats[0].id);
          setEditCategoryName(cats[0].name);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Error al cargar inventario de productos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getProductCategoryIds = (p: Product): string[] => {
    const ids = new Set<string>();
    if (p.categoryId) ids.add(p.categoryId);
    for (const cid of p.categoryIds ?? []) {
      if (cid) ids.add(cid);
    }
    for (const c of p.categories ?? []) {
      if (c?.id) ids.add(c.id);
    }
    for (const cat of categories) {
      if (cat.productIds?.includes(p.id)) {
        ids.add(cat.id);
      }
    }
    return Array.from(ids);
  };

  const getProductCategories = (p: Product): { id: string; name: string }[] => {
    const ids = getProductCategoryIds(p);
    return ids
      .map((id) => {
        const found =
          categories.find((c) => c.id === id) ||
          p.categories?.find((c) => c.id === id);
        return found ? { id: found.id, name: found.name } : null;
      })
      .filter((x): x is { id: string; name: string } => Boolean(x));
  };

  const pendingCount = products.filter((p) => !p.active).length;

  const filteredProducts = products.filter((p) => {
    if (selectedCategory !== 'ALL') {
      const prodCatIds = getProductCategoryIds(p);
      if (!prodCatIds.includes(selectedCategory)) {
        return false;
      }
    }
    if (stockFilter === 'EXHAUSTED' && p.availableStock > 0) {
      return false;
    }
    if (stockFilter === 'LOW' && (p.availableStock <= 0 || p.availableStock > 10)) {
      return false;
    }
    if (stockFilter === 'NORMAL' && p.availableStock <= 10) {
      return false;
    }
    if (statusFilter === 'ACTIVE' && !p.active) {
      return false;
    }
    if (statusFilter === 'PENDING' && p.active) {
      return false;
    }
    if (searchTerm.trim()) {
      const s = searchTerm.toLowerCase();
      const matchName = p.name.toLowerCase().includes(s);
      const matchSku = p.sku.toLowerCase().includes(s);
      const matchBrand = p.brand.toLowerCase().includes(s);
      if (!matchName && !matchSku && !matchBrand) return false;
    }
    return true;
  });

  const handleOpenStockModal = (p: Product) => {
    setStockModalProduct(p);
    setNewStockValue(p.availableStock);
    setNewCostPriceValue(p.costPrice || '');
  };

  const handleStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    setIsStockSubmitting(true);
    try {
      const updated = await services.updateProductStock(
        stockModalProduct.id,
        Number(newStockValue),
        newCostPriceValue.trim() || undefined,
      );
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setStockModalProduct(null);
      showNotice(`Stock actualizado para ${updated.name}`);
    } catch (err: any) {
      alert(err?.message || 'Error al actualizar stock');
    } finally {
      setIsStockSubmitting(false);
    }
  };

  const handleToggleActive = async (p: Product) => {
    try {
      const updated = await services.updateProduct(p.id, { active: !p.active });
      setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showNotice(
        updated.active
          ? `Producto "${updated.name}" publicado en catálogo`
          : `Producto "${updated.name}" pausado`,
      );
    } catch (err: any) {
      alert(err?.message || 'Error al modificar estado activo');
    }
  };

  const handleApproveProduct = async (p: Product) => {
    try {
      const updated = await services.updateProduct(p.id, { active: true });
      setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showNotice(`¡Producto "${updated.name}" aprobado y publicado con éxito!`);
    } catch (err: any) {
      alert(err?.message || 'Error al aprobar producto');
    }
  };

  const showNotice = (msg: string) => {
    setSuccessBanner(msg);
    setTimeout(() => {
      setSuccessBanner((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!addForm.sku.trim() || !addForm.name.trim() || !addForm.price.trim()) {
      setFormError('Por favor completá SKU, nombre y precio del producto.');
      return;
    }
    const chosenCatIds =
      addForm.categoryIds.length > 0
        ? addForm.categoryIds
        : addForm.categoryId
          ? [addForm.categoryId]
          : [];
    if (chosenCatIds.length === 0) {
      setFormError('Seleccioná al menos una categoría para el producto.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await services.createProduct({
        ...addForm,
        categoryId: chosenCatIds[0],
        categoryIds: chosenCatIds,
        price: addForm.price.trim(),
        costPrice: addForm.costPrice.trim() || undefined,
        availableStock: Number(addForm.availableStock),
      });
      await loadData();
      setShowAddModal(false);
      setAddForm({
        sku: '',
        name: '',
        description: '',
        categoryId: categories[0]?.id || '',
        categoryIds: categories[0]?.id ? [categories[0].id] : [],
        brand: '',
        unit: 'UNIT',
        presentation: '',
        price: '',
        costPrice: '',
        availableStock: 50,
        imageUrl: '',
        active: true,
      });
      showNotice(`Producto "${created.name}" creado correctamente`);
    } catch (err: any) {
      setFormError(err?.message || 'Error al crear producto');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProduct) return;
    setFormError(null);
    const chosenCatIds =
      editProduct.categoryIds && editProduct.categoryIds.length > 0
        ? editProduct.categoryIds
        : editProduct.categoryId
          ? [editProduct.categoryId]
          : [];

    if (chosenCatIds.length === 0) {
      setFormError('El producto debe tener al menos una categoría asignada.');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await services.updateProduct(editProduct.id, {
        name: editProduct.name,
        brand: editProduct.brand,
        presentation: editProduct.presentation,
        price: editProduct.price,
        costPrice: editProduct.costPrice || undefined,
        description: editProduct.description,
        imageUrl: editProduct.imageUrl,
        unit: editProduct.unit,
        categoryId: chosenCatIds[0],
        categoryIds: chosenCatIds,
      });
      await loadData();
      setEditProduct(null);
      showNotice(`Cambios guardados en "${updated.name}"`);
    } catch (err: any) {
      setFormError(err?.message || 'Error al actualizar producto');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Category Management (M:N) Handlers
  const handleOpenCategoriesModal = () => {
    setCategoryModalError(null);
    setNewCategoryName('');
    setCategoryProductSearch('');
    const firstCat =
      categories.find((c) => c.id === activeManageCategoryId) || categories[0];
    if (firstCat) {
      setActiveManageCategoryId(firstCat.id);
      setEditCategoryName(firstCat.name);
    }
    setShowCategoriesModal(true);
  };

  const handleSelectManageCategory = (cat: Category) => {
    setCategoryModalError(null);
    setActiveManageCategoryId(cat.id);
    setEditCategoryName(cat.name);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setCategoryModalError(null);
    setIsSavingCategory(true);
    try {
      const created = await services.createCategory(newCategoryName.trim());
      setNewCategoryName('');
      await loadData();
      setActiveManageCategoryId(created.id);
      setEditCategoryName(created.name);
      showNotice(`Categoría "${created.name}" creada`);
    } catch (err: any) {
      setCategoryModalError(err?.message || 'Error al crear categoría');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleRenameCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeManageCategoryId || !editCategoryName.trim()) return;
    setCategoryModalError(null);
    setIsSavingCategory(true);
    try {
      const updated = await services.updateCategory(activeManageCategoryId, {
        name: editCategoryName.trim(),
      });
      await loadData();
      showNotice(`Categoría renombrada a "${updated.name}"`);
    } catch (err: any) {
      setCategoryModalError(err?.message || 'Error al renombrar categoría');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`¿Eliminar la categoría "${cat.name}"?`)) return;
    setCategoryModalError(null);
    setIsSavingCategory(true);
    try {
      await services.deleteCategory(cat.id);
      const remaining = categories.filter((c) => c.id !== cat.id);
      await loadData();
      if (remaining.length > 0) {
        setActiveManageCategoryId(remaining[0].id);
        setEditCategoryName(remaining[0].name);
      } else {
        setActiveManageCategoryId('');
        setEditCategoryName('');
      }
      if (selectedCategory === cat.id) {
        setSelectedCategory('ALL');
      }
      showNotice(`Categoría "${cat.name}" eliminada`);
    } catch (err: any) {
      setCategoryModalError(err?.message || 'No se pudo eliminar la categoría');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleToggleProductInCategory = async (
    categoryId: string,
    product: Product,
    isCurrentlyAssigned: boolean,
  ) => {
    setCategoryModalError(null);
    setIsSavingCategory(true);
    try {
      if (isCurrentlyAssigned) {
        await services.removeProductFromCategory(categoryId, product.id);
      } else {
        await services.addProductsToCategory(categoryId, [product.id]);
      }
      await loadData();
    } catch (err: any) {
      setCategoryModalError(
        err?.message || 'Error al actualizar relación producto-categoría',
      );
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      await services.exportProductsExcel();
      showNotice('Catálogo exportado a Excel (.xlsx) correctamente');
    } catch (err: any) {
      alert(err?.message || 'Error al exportar catálogo a Excel');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setIsDownloadingTemplate(true);
    setExcelError(null);
    try {
      await services.downloadProductsExcelTemplate();
    } catch (err: any) {
      setExcelError(err?.message || 'Error al descargar plantilla Excel');
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleImportExcelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExcelError(null);
    setExcelSummary(null);
    if (!excelFile) {
      setExcelError('Seleccioná un archivo Excel (.xlsx) para importar.');
      return;
    }

    setIsImportingExcel(true);
    try {
      const result = await services.importProductsExcel(excelFile);
      setExcelSummary(result);
      await loadData();
      showNotice(
        `Excel procesado: ${result.createdCount} productos nuevos y ${result.updatedCount} actualizados.`,
      );
    } catch (err: any) {
      setExcelError(err?.message || 'Error al procesar archivo Excel');
    } finally {
      setIsImportingExcel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Supervisión de Catálogo y Stock
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ajuste de existencias, costos, precios mayoristas, importación/exportación Excel y aprobación
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            onClick={loadData}
            className="p-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200/90 shadow-xs cursor-pointer"
            title="Actualizar catálogo"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleOpenCategoriesModal}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold rounded-xl transition-all cursor-pointer"
            title="Gestionar categorías y asignar productos (relación muchos a muchos)"
          >
            <Tag className="w-4 h-4 text-indigo-700" />
            <span>Gestionar Categorías</span>
          </button>

          <button
            onClick={handleExportExcel}
            disabled={isExportingExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl border border-slate-200/90 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            title="Exportar catálogo completo a Excel (.xlsx) sin columna imagen"
          >
            {isExportingExcel ? (
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            ) : (
              <Download className="w-4 h-4 text-teal-600" />
            )}
            <span>Exportar Excel</span>
          </button>

          <button
            onClick={() => {
              setExcelFile(null);
              setExcelError(null);
              setExcelSummary(null);
              setShowExcelModal(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl transition-all cursor-pointer"
            title="Importar y alinear productos desde un archivo Excel (.xlsx)"
          >
            <Upload className="w-4 h-4 text-emerald-700" />
            <span>Importar Excel</span>
          </button>

          <button
            onClick={() => {
              setFormError(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Producto
          </button>
        </div>
      </div>

      {successBanner && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Todas las Categorías
          </button>
          {categories.map((cat) => {
            const count = products.filter((p) =>
              getProductCategoryIds(p).includes(cat.id),
            ).length;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    selectedCategory === cat.id
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/70 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleOpenCategoriesModal}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold whitespace-nowrap text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Categorías</span>
          </button>
        </div>

        {/* Status Filter Tabs & Stock Level Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[11px] font-bold text-slate-400 uppercase mr-1">
              Catálogo:
            </span>
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Todos ({products.length})
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'ACTIVE'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Publicados ({products.filter((p) => p.active).length})
            </button>
            <button
              onClick={() => setStatusFilter('PENDING')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'PENDING'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Pendientes</span>
              {pendingCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    statusFilter === 'PENDING'
                      ? 'bg-white text-amber-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-500">Stock:</span>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-teal-500"
            >
              <option value="ALL">Todo el inventario</option>
              <option value="EXHAUSTED">Solo Agotados (0)</option>
              <option value="LOW">Stock Bajo (&le; 10)</option>
              <option value="NORMAL">Stock Normal (&gt; 10)</option>
            </select>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative pt-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          <input
            type="text"
            placeholder="Buscar por SKU, nombre o marca..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white transition-colors"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-500">Cargando catálogo...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-20 text-center px-4">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">No se encontraron productos</h3>
            <p className="text-xs text-slate-400 mt-1">
              Modificá los filtros de búsqueda o agregá nuevos productos al catálogo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Producto</th>
                  <th className="py-3 px-4">SKU / Marca</th>
                  <th className="py-3 px-4">Presentación</th>
                  <th className="py-3 px-4">Precio / Costo</th>
                  <th className="py-3 px-4">Stock Disponible</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredProducts.map((p) => {
                  const marginData = calculateMargin(p.price, p.costPrice);

                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        !p.active ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 font-bold text-xs shadow-xs"
                              style={{ backgroundColor: p.imageColor || '#0ea5e9' }}
                            >
                              <Package className="w-5 h-5 opacity-90" />
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                              <span>{p.name}</span>
                              {!p.active && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 uppercase tracking-wider">
                                  Pendiente
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-1">
                              {p.description}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {getProductCategories(p).map((cat) => (
                                <span
                                  key={cat.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200/70 text-[10px] font-bold"
                                >
                                  <Tag className="w-2.5 h-2.5 text-teal-600" />
                                  {cat.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-[11px] text-slate-800 font-bold">
                          {p.sku}
                        </span>
                        <div className="text-[11px] text-slate-400 mt-0.5">{p.brand}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {p.presentation || '—'}
                        <div className="text-[10px] text-slate-400 uppercase font-semibold">
                          {p.unit}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 text-sm">
                          {formatMoney(p.price)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] text-slate-400 font-medium">
                            Costo:{' '}
                            {p.costPrice && Number(p.costPrice) > 0
                              ? formatMoney(p.costPrice)
                              : '—'}
                          </span>
                          {marginData && (
                            <span
                              className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                                marginData.isNegative
                                  ? 'bg-rose-100 text-rose-700'
                                  : marginData.isLow
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-emerald-100 text-emerald-800'
                              }`}
                              title={`Margen: ${marginData.margin}% | Markup sobre costo: +${marginData.markup}%`}
                            >
                              {marginData.isNegative ? '' : '+'}
                              {marginData.margin}%
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StockBadge stock={p.availableStock} minStock={p.minStock} />
                      </td>
                      <td className="py-3.5 px-4">
                        {!p.active ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleApproveProduct(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer"
                              title="Aprobar y publicar producto en catálogo"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Aprobar
                            </button>
                            <button
                              onClick={() => handleToggleActive(p)}
                              className="text-[11px] text-slate-400 hover:text-slate-600 px-1 py-1"
                              title="Pausar o mantener inactivo"
                            >
                              Pausado
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleToggleActive(p)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                            title="Click para pausar producto"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Publicado
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenStockModal(p)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-700 font-bold rounded-lg transition-colors cursor-pointer"
                            title="Actualizar Stock y Costo"
                          >
                            Stock
                          </button>
                          <button
                            onClick={() => {
                              setEditProduct({
                                ...p,
                                categoryIds: getProductCategoryIds(p),
                              });
                              setFormError(null);
                            }}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Editar Producto, Categorías, Precio y Costo"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock Adjustment Modal */}
      {stockModalProduct && (
        <Modal
          isOpen={Boolean(stockModalProduct)}
          onClose={() => setStockModalProduct(null)}
          title={`Actualizar Stock: ${stockModalProduct.name}`}
          subtitle={`SKU: ${stockModalProduct.sku} · Unidad: ${stockModalProduct.unit}`}
          maxWidth="sm"
        >
          <form onSubmit={handleStockSubmit} className="space-y-4 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
              <span className="text-slate-500 block mb-1">Stock disponible actual</span>
              <span className="text-2xl font-black text-slate-900">
                {stockModalProduct.availableStock}
              </span>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Nuevo Stock Disponible *
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewStockValue((prev) => Math.max(0, prev - 10))}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold"
                >
                  -10
                </button>
                <button
                  type="button"
                  onClick={() => setNewStockValue((prev) => Math.max(0, prev - 1))}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold"
                >
                  -1
                </button>
                <input
                  type="number"
                  min="0"
                  value={newStockValue}
                  onChange={(e) => setNewStockValue(Number(e.target.value))}
                  required
                  className="w-full text-center px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold focus:outline-none focus:border-teal-500 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setNewStockValue((prev) => prev + 1)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => setNewStockValue((prev) => prev + 10)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold"
                >
                  +10
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Costo Unitario de Reposición (opcional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder={stockModalProduct.costPrice || '0.00'}
                value={newCostPriceValue}
                onChange={(e) => setNewCostPriceValue(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Actualiza el costo unitario de compra en el catálogo.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isStockSubmitting}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition-colors cursor-pointer"
              >
                {isStockSubmitting ? 'Guardando...' : 'Confirmar Stock'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <Modal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          title="Alta de Producto Mayorista"
          subtitle="Completá la información del nuevo artículo en catálogo"
          maxWidth="2xl"
        >
          <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Nombre del Producto *
                </label>
                <input
                  type="text"
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="Ej: Harina 000"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Código SKU *
                </label>
                <input
                  type="text"
                  value={addForm.sku}
                  onChange={(e) => setAddForm({ ...addForm, sku: e.target.value })}
                  placeholder="ALM-009"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-bold uppercase tracking-wider text-slate-700">
                    Categorías (Relación Muchos a Muchos - podés elegir una o varias) *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      handleOpenCategoriesModal();
                    }}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Gestionar categorías
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 p-3 bg-slate-50 border border-slate-300 rounded-xl">
                  {categories.map((c) => {
                    const selectedIds =
                      addForm.categoryIds.length > 0
                        ? addForm.categoryIds
                        : addForm.categoryId
                          ? [addForm.categoryId]
                          : [];
                    const isChecked = selectedIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const next = isChecked
                            ? selectedIds.filter((id) => id !== c.id)
                            : [...selectedIds, c.id];
                          setAddForm({
                            ...addForm,
                            categoryIds: next,
                            categoryId: next[0] || '',
                          });
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          isChecked
                            ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-teal-400'
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 ${
                            isChecked ? 'opacity-100' : 'opacity-0 w-0'
                          }`}
                        />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Marca
                </label>
                <input
                  type="text"
                  value={addForm.brand}
                  onChange={(e) => setAddForm({ ...addForm, brand: e.target.value })}
                  placeholder="Ej: Pureza"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Unidad de Venta
                </label>
                <select
                  value={addForm.unit}
                  onChange={(e) => setAddForm({ ...addForm, unit: e.target.value as any })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                >
                  <option value="UNIT">Unidad individual (UNIT)</option>
                  <option value="PACK">Pack (PACK)</option>
                  <option value="BOX">Caja cerrada (BOX)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Presentación
                </label>
                <input
                  type="text"
                  value={addForm.presentation}
                  onChange={(e) => setAddForm({ ...addForm, presentation: e.target.value })}
                  placeholder="Paquete 1 kg / Pack x 6"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Precio Mayorista Venta (ARS) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={addForm.price}
                  onChange={(e) => setAddForm({ ...addForm, price: e.target.value })}
                  placeholder="1250.00"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Costo de Compra (ARS) (opcional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={addForm.costPrice}
                  onChange={(e) => setAddForm({ ...addForm, costPrice: e.target.value })}
                  placeholder="850.00"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Stock Inicial Disponible *
                </label>
                <input
                  type="number"
                  min="0"
                  value={addForm.availableStock}
                  onChange={(e) => setAddForm({ ...addForm, availableStock: Number(e.target.value) })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                URL de Imagen (opcional)
              </label>
              <input
                type="url"
                value={addForm.imageUrl}
                onChange={(e) => setAddForm({ ...addForm, imageUrl: e.target.value })}
                placeholder="https://... (si se deja vacío se genera una imagen por defecto)"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Opcional. Si no ingresás una URL, el sistema genera automáticamente una imagen con las iniciales del producto.
              </span>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Descripción
              </label>
              <textarea
                rows={2}
                value={addForm.description}
                onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                placeholder="Descripción para el catálogo mayorista..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition-colors cursor-pointer"
              >
                {isSubmitting ? 'Guardando...' : 'Crear Producto'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Excel Import & Template Modal */}
      {showExcelModal && (
        <Modal
          isOpen={showExcelModal}
          onClose={() => setShowExcelModal(false)}
          title="Importar y Alinear Catálogo por Excel (.xlsx)"
          subtitle="Creación masiva de productos, categorías y actualización de precios, costos y stock inicial por código (SKU)"
          maxWidth="2xl"
        >
          <form onSubmit={handleImportExcelSubmit} className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-teal-600" />
                    Estructura de Columnas Alineadas (sin columna imagen)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    La imagen no es necesaria en el Excel: los productos nuevos reciben una imagen generada por defecto automáticamente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={isDownloadingTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 rounded-xl font-bold transition-colors shrink-0 cursor-pointer"
                >
                  {isDownloadingTemplate ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Descargar Plantilla (.xlsx)</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  'nombre del producto',
                  'codigo',
                  'categoría',
                  'marca',
                  'unidad de venta',
                  'presentación',
                  'precio mayorista venta',
                  'costo de compra',
                  'stock inicial disponible',
                  'Descripción',
                ].map((col) => (
                  <span
                    key={col}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg font-mono text-[11px] text-slate-700 font-semibold"
                  >
                    {col}
                  </span>
                ))}
              </div>
            </div>

            {excelError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{excelError}</span>
              </div>
            )}

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Seleccionar Archivo Excel (.xlsx) *
              </label>
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setExcelFile(f);
                  setExcelError(null);
                }}
                className="w-full px-3 py-2.5 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-600 file:text-white hover:file:bg-teal-700 cursor-pointer"
              />
            </div>

            {excelSummary && (
              <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-2xl space-y-3">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>Resultado de la Importación</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Filas procesadas</span>
                    <span className="text-lg font-black text-slate-900">
                      {excelSummary.totalProcessed}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Productos nuevos</span>
                    <span className="text-lg font-black text-emerald-700">
                      {excelSummary.createdCount}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Actualizados (SKU)</span>
                    <span className="text-lg font-black text-indigo-700">
                      {excelSummary.updatedCount}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Categorías creadas</span>
                    <span className="text-lg font-black text-teal-700">
                      {excelSummary.categoriesCreated}
                    </span>
                  </div>
                </div>

                {excelSummary.errors.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5">
                    <p className="font-bold text-amber-900">
                      Observaciones en {excelSummary.errors.length} fila(s):
                    </p>
                    <ul className="max-h-32 overflow-y-auto space-y-1 text-[11px] text-amber-800">
                      {excelSummary.errors.map((err, i) => (
                        <li key={i}>
                          <strong>Fila #{err.rowNumber}</strong>
                          {err.sku ? ` (${err.sku})` : ''}: {err.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowExcelModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={isImportingExcel || !excelFile}
                className="inline-flex items-center gap-2 px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {isImportingExcel ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Procesando Excel...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>Importar y Alinear</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Product & Photo Modal */}
      {editProduct && (
        <Modal
          isOpen={Boolean(editProduct)}
          onClose={() => setEditProduct(null)}
          title={`Editar Producto: ${editProduct.name}`}
          subtitle={`SKU: ${editProduct.sku}`}
          maxWidth="xl"
        >
          <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Nombre
                </label>
                <input
                  type="text"
                  value={editProduct.name}
                  onChange={(e) => setEditProduct({ ...editProduct, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Marca
                </label>
                <input
                  type="text"
                  value={editProduct.brand}
                  onChange={(e) => setEditProduct({ ...editProduct, brand: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Precio Mayorista (ARS)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editProduct.price}
                  onChange={(e) => setEditProduct({ ...editProduct, price: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Costo de Compra (ARS)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editProduct.costPrice || ''}
                  onChange={(e) => setEditProduct({ ...editProduct, costPrice: e.target.value })}
                  placeholder="850.00"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Presentación
                </label>
                <input
                  type="text"
                  value={editProduct.presentation}
                  onChange={(e) => setEditProduct({ ...editProduct, presentation: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Categorías del Producto (Muchos a Muchos) *
                </label>
                <div className="flex flex-wrap gap-2 p-3 bg-slate-50 border border-slate-300 rounded-xl">
                  {categories.map((c) => {
                    const currentIds =
                      editProduct.categoryIds && editProduct.categoryIds.length > 0
                        ? editProduct.categoryIds
                        : editProduct.categoryId
                          ? [editProduct.categoryId]
                          : [];
                    const isChecked = currentIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const next = isChecked
                            ? currentIds.filter((id) => id !== c.id)
                            : [...currentIds, c.id];
                          setEditProduct({
                            ...editProduct,
                            categoryIds: next,
                            categoryId: next[0] || editProduct.categoryId,
                          });
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          isChecked
                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 ${
                            isChecked ? 'opacity-100' : 'opacity-0 w-0'
                          }`}
                        />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Photo / Image URL and Preview */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <label className="block font-bold uppercase tracking-wider text-slate-700">
                Foto del Producto (URL)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="url"
                  value={editProduct.imageUrl || ''}
                  onChange={(e) => setEditProduct({ ...editProduct, imageUrl: e.target.value })}
                  placeholder="https://ejemplo.com/foto.jpg"
                  className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-teal-500"
                />
              </div>
              {editProduct.imageUrl && (
                <div className="flex items-center gap-3 pt-2">
                  <img
                    src={editProduct.imageUrl}
                    alt="Preview"
                    className="w-16 h-16 rounded-xl object-cover border border-slate-300"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <span className="text-[11px] text-slate-500">
                    Vista previa de la imagen cargada
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Descripción
              </label>
              <textarea
                rows={2}
                value={editProduct.description}
                onChange={(e) => setEditProduct({ ...editProduct, description: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditProduct(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-colors cursor-pointer"
              >
                {isSubmitting ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Categories Management & Many-to-Many Product Assignment Modal */}
      {showCategoriesModal && (
        <Modal
          isOpen={showCategoriesModal}
          onClose={() => setShowCategoriesModal(false)}
          title="Gestión de Categorías y Productos (Muchos a Muchos)"
          subtitle="Creá, renombrá o eliminá categorías y asigná productos para que compartan múltiples categorías"
          maxWidth="3xl"
        >
          <div className="space-y-4 text-xs">
            {categoryModalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{categoryModalError}</span>
              </div>
            )}

            {/* Create New Category Bar */}
            <form
              onSubmit={handleCreateCategory}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl"
            >
              <div className="flex-1">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Nombre de nueva categoría (ej: Ofertas de la Semana, Mayorista, Bebidas)..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-teal-500"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingCategory || !newCategoryName.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>Crear Categoría</span>
              </button>
            </form>

            {/* Two-column layout: Categories list on left, Products assignment on right */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Left Column: Categories List */}
              <div className="md:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2 max-h-96 overflow-y-auto">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                  Categorías ({categories.length})
                </p>
                {categories.map((cat) => {
                  const isSelected = cat.id === activeManageCategoryId;
                  const assignedCount = products.filter((p) =>
                    getProductCategoryIds(p).includes(cat.id),
                  ).length;

                  return (
                    <div
                      key={cat.id}
                      onClick={() => handleSelectManageCategory(cat)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                          : 'bg-white border-slate-200/90 text-slate-800 hover:border-indigo-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">{cat.name}</p>
                        <p
                          className={`text-[11px] ${
                            isSelected ? 'text-indigo-100' : 'text-slate-400'
                          }`}
                        >
                          {assignedCount}{' '}
                          {assignedCount === 1 ? 'producto' : 'productos'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCategory(cat);
                        }}
                        disabled={isSavingCategory}
                        title="Eliminar categoría"
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isSelected
                            ? 'text-indigo-100 hover:bg-indigo-500 hover:text-white'
                            : 'text-slate-400 hover:bg-rose-50 hover:text-rose-600'
                        }`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Right Column: Selected Category Details & Products Assignment */}
              <div className="md:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                {activeManageCategoryId ? (
                  <>
                    {/* Rename active category */}
                    <form
                      onSubmit={handleRenameCategory}
                      className="flex items-center gap-2 pb-3 border-b border-slate-100"
                    >
                      <input
                        type="text"
                        value={editCategoryName}
                        onChange={(e) => setEditCategoryName(e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                      />
                      <button
                        type="submit"
                        disabled={isSavingCategory || !editCategoryName.trim()}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Guardar Nombre
                      </button>
                    </form>

                    {/* Search products to add/remove from this category */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700">
                          Asignar / Compartir Productos en esta Categoría
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Click para agregar o quitar
                        </span>
                      </div>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={categoryProductSearch}
                          onChange={(e) =>
                            setCategoryProductSearch(e.target.value)
                          }
                          placeholder="Filtrar productos por nombre o SKU..."
                          className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    {/* Products Checklist */}
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200/80 rounded-xl">
                      {products
                        .filter((p) => {
                          if (!categoryProductSearch.trim()) return true;
                          const q = categoryProductSearch.toLowerCase();
                          return (
                            p.name.toLowerCase().includes(q) ||
                            p.sku.toLowerCase().includes(q)
                          );
                        })
                        .map((p) => {
                          const prodCats = getProductCategories(p);
                          const isAssigned = prodCats.some(
                            (c) => c.id === activeManageCategoryId,
                          );

                          return (
                            <div
                              key={p.id}
                              onClick={() =>
                                handleToggleProductInCategory(
                                  activeManageCategoryId,
                                  p,
                                  isAssigned,
                                )
                              }
                              className={`p-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                isAssigned
                                  ? 'bg-indigo-50/60 hover:bg-indigo-50'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 truncate">
                                    {p.name}
                                  </span>
                                  <span className="font-mono text-[10px] px-1.5 py-0.2 bg-slate-100 rounded text-slate-600">
                                    {p.sku}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {prodCats.map((c) => (
                                    <span
                                      key={c.id}
                                      className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                                        c.id === activeManageCategoryId
                                          ? 'bg-indigo-600 text-white'
                                          : 'bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      {c.name}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                                  isAssigned
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {isAssigned ? 'Asignado ✓' : '+ Agregar'}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-slate-400">
                    Seleccioná una categoría a la izquierda para gestionar sus productos.
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCategoriesModal(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
