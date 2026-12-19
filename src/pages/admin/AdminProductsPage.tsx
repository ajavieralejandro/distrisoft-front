import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Filter,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { StockBadge } from '@/components/Badge';
import { Modal } from '@/components/Modal';
import { useAuth } from '@/context/AuthContext';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type {
  BulkProductAction,
  Category,
  Product,
  ProductExcelImportSummary,
  ProductStockStatusFilter,
  ProductsPageMeta,
  ProductUnit,
  ProductVisibilityFilter,
} from '@/types';

const PRODUCT_UNIT_LABELS: Record<ProductUnit, string> = {
  UNIT: 'Unidad',
  PACK: 'Pack',
  BOX: 'Caja',
};

function formatProductUnit(unit: ProductUnit): string {
  return PRODUCT_UNIT_LABELS[unit] ?? unit;
}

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

function getDistinctDescription(name: string, description?: string): string | null {
  const trimmedDesc = (description ?? '').trim();
  if (!trimmedDesc) return null;
  if (trimmedDesc.toLowerCase() === name.trim().toLowerCase()) {
    return null;
  }
  return trimmedDesc;
}

function buildPaginationSlots(
  currentPage: number,
  totalPages: number,
): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const slots: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    slots.push('ellipsis');
  }
  for (let p = start; p <= end; p++) {
    slots.push(p);
  }
  if (end < totalPages - 1) {
    slots.push('ellipsis');
  }
  slots.push(totalPages);
  return slots;
}

export const AdminProductsPage: React.FC = () => {
  const { can, canAny } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(() => new Set());

  // Server-side Pagination & Filters
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<10 | 20 | 50>(20);
  const [meta, setMeta] = useState<ProductsPageMeta>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 0,
    counts: { all: 0, visible: 0, hidden: 0 },
  });
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [stockFilter, setStockFilter] = useState<ProductStockStatusFilter>('all');
  const [visibilityFilter, setVisibilityFilter] =
    useState<ProductVisibilityFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [togglingVisibilityIds, setTogglingVisibilityIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [isDeletingSingle, setIsDeletingSingle] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const selectAllRef = useRef<HTMLInputElement | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [editProduct, setEditProduct] = useState<Product | null>(null);

  // Category Management Modal (M:N)
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [categoryModalProducts, setCategoryModalProducts] = useState<Product[]>([]);
  const [loadingCategoryProducts, setLoadingCategoryProducts] = useState(false);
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

  // Notice toast/banner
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

  const showNotice = useCallback((msg: string) => {
    setSuccessBanner(msg);
    setTimeout(() => {
      setSuccessBanner((cur) => (cur === msg ? null : cur));
    }, 5000);
  }, []);

  // Debounce search input (300ms) and reset page to 1 in the same render batch
  useEffect(() => {
    const next = searchTerm.trim();
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== next) {
          setPage(1);
          setSelectedIds(new Set());
        }
        return next;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const loadCategories = useCallback(async () => {
    if (!can('categories:read')) {
      setCategories([]);
      return;
    }
    try {
      const cats = await services.listCategories();
      setCategories(cats);
      if (cats.length > 0) {
        setAddForm((prev) =>
          prev.categoryId
            ? prev
            : {
                ...prev,
                categoryId: cats[0].id,
                categoryIds: [cats[0].id],
              },
        );
        setActiveManageCategoryId((prev) => {
          if (prev) return prev;
          setEditCategoryName(cats[0].name);
          return cats[0].id;
        });
      }
    } catch {
      // Errors on catalog fetch will surface in main banner
    }
  }, []);

  const loadProducts = useCallback(
    async (overridePage?: number) => {
      const targetPage = overridePage ?? page;
      setLoading(true);
      setError(null);
      try {
        const res = await services.listProductsPaginated({
          page: targetPage,
          limit,
          search: debouncedSearch || undefined,
          categoryId: selectedCategory !== 'ALL' ? selectedCategory : undefined,
          visibility: visibilityFilter,
          stockStatus: stockFilter,
        });

        // If current page became empty after deletions/hiding, step back automatically
        if (res.data.length === 0 && targetPage > 1 && res.meta.totalPages > 0) {
          const fallbackPage = Math.min(targetPage - 1, res.meta.totalPages);
          setPage(fallbackPage);
          return;
        }

        setProducts(res.data);
        setMeta(res.meta);
        setSelectedIds(new Set());
      } catch (err: any) {
        setError(err?.message || 'Error al cargar inventario de productos');
      } finally {
        setLoading(false);
      }
    },
    [page, limit, debouncedSearch, selectedCategory, visibilityFilter, stockFilter],
  );

  const loadAll = useCallback(async () => {
    await Promise.all([loadCategories(), loadProducts()]);
  }, [loadCategories, loadProducts]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    setPage(1);
    setSelectedIds(new Set());
  };

  const handleSelectVisibility = (next: ProductVisibilityFilter) => {
    setVisibilityFilter(next);
    setPage(1);
    setSelectedIds(new Set());
  };

  const handleSelectStockFilter = (next: ProductStockStatusFilter) => {
    setStockFilter(next);
    setPage(1);
    setSelectedIds(new Set());
  };

  const handleSelectLimit = (next: 10 | 20 | 50) => {
    setLimit(next);
    setPage(1);
    setSelectedIds(new Set());
  };

  // Header checkbox indeterminate state
  const allCurrentPageSelected =
    products.length > 0 && products.every((p) => selectedIds.has(p.id));
  const someCurrentPageSelected =
    products.some((p) => selectedIds.has(p.id)) && !allCurrentPageSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someCurrentPageSelected;
    }
  }, [someCurrentPageSelected]);

  const toggleSelectAllCurrentPage = () => {
    if (allCurrentPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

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

  const handleToggleVisibility = async (p: Product) => {
    const nextVisible = !p.isVisible;
    setTogglingVisibilityIds((prev) => new Set(prev).add(p.id));

    // Optimistic update on current row
    setProducts((prev) =>
      prev.map((item) =>
        item.id === p.id
          ? { ...item, active: nextVisible, isVisible: nextVisible }
          : item,
      ),
    );

    try {
      const updated = await services.updateProductVisibility(p.id, nextVisible);
      showNotice(
        updated.isVisible
          ? `Producto "${updated.name}" publicado en catálogo`
          : `Producto "${updated.name}" ocultado del catálogo`,
      );
      await loadProducts();
    } catch (err: any) {
      // Revert on failure
      setProducts((prev) =>
        prev.map((item) =>
          item.id === p.id
            ? { ...item, active: p.active, isVisible: p.isVisible }
            : item,
        ),
      );
      setError(err?.message || 'No se pudo cambiar la visibilidad del producto');
    } finally {
      setTogglingVisibilityIds((prev) => {
        const next = new Set(prev);
        next.delete(p.id);
        return next;
      });
    }
  };

  const handleConfirmDeleteSingle = async () => {
    if (!deleteTarget) return;
    setIsDeletingSingle(true);
    try {
      const res = await services.deleteProduct(deleteTarget.id);
      setDeleteTarget(null);
      showNotice(res.message);
      await Promise.all([loadProducts(), loadCategories()]);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el producto');
      setDeleteTarget(null);
    } finally {
      setIsDeletingSingle(false);
    }
  };

  const handleBulkAction = async (action: BulkProductAction) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setIsBulkRunning(true);
    setError(null);
    try {
      const res = await services.bulkProductAction(ids, action);
      setShowBulkDeleteModal(false);
      setSelectedIds(new Set());
      showNotice(res.message);
      await Promise.all([loadProducts(), loadCategories()]);
    } catch (err: any) {
      setError(err?.message || 'Error al ejecutar acción masiva');
      setShowBulkDeleteModal(false);
    } finally {
      setIsBulkRunning(false);
    }
  };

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
      setStockModalProduct(null);
      showNotice(`Stock actualizado para ${updated.name}`);
      await loadProducts();
    } catch (err: any) {
      alert(err?.message || 'Error al actualizar stock');
    } finally {
      setIsStockSubmitting(false);
    }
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
      await loadAll();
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
      await loadAll();
      setEditProduct(null);
      showNotice(`Cambios guardados en "${updated.name}"`);
    } catch (err: any) {
      setFormError(err?.message || 'Error al actualizar producto');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Category Management (M:N) Handlers
  const loadCategoryModalCatalog = useCallback(async () => {
    setLoadingCategoryProducts(true);
    try {
      const allProds = await services.listProducts(undefined, true);
      setCategoryModalProducts(allProds);
    } catch {
      setCategoryModalProducts(products);
    } finally {
      setLoadingCategoryProducts(false);
    }
  }, [products]);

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
    void loadCategoryModalCatalog();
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
      await Promise.all([loadAll(), loadCategoryModalCatalog()]);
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
      await loadAll();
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
      await Promise.all([loadAll(), loadCategoryModalCatalog()]);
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
      await Promise.all([loadAll(), loadCategoryModalCatalog()]);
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
      setPage(1);
      await Promise.all([loadCategories(), loadProducts(1)]);
      showNotice(
        `Excel procesado: ${result.createdCount} productos nuevos y ${result.updatedCount} actualizados.`,
      );
    } catch (err: any) {
      setExcelError(err?.message || 'Error al procesar archivo Excel');
    } finally {
      setIsImportingExcel(false);
    }
  };

  const counts = meta.counts ?? {
    all: meta.total,
    visible: visibilityFilter === 'visible' ? meta.total : 0,
    hidden: visibilityFilter === 'hidden' ? meta.total : 0,
  };

  const rangeStart = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const rangeEnd = Math.min(meta.total, meta.page * meta.limit);
  const paginationSlots = useMemo(
    () => buildPaginationSlots(meta.page, meta.totalPages),
    [meta.page, meta.totalPages],
  );

  const selectedCount = selectedIds.size;

  return (
    <div className="space-y-5">
      {/* Page Title & Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Supervisión de Catálogo y Stock
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Gestión de precios mayoristas, costos, stock, visibilidad, importación Excel y limpieza de lotes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            onClick={loadAll}
            className="p-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200/90 shadow-xs cursor-pointer"
            title="Actualizar catálogo"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {canAny(['categories:create', 'categories:update', 'categories:delete']) && (
            <button
              onClick={handleOpenCategoriesModal}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold rounded-xl transition-all cursor-pointer"
              title="Gestionar categorías y asignar productos (relación muchos a muchos)"
            >
              <Tag className="w-4 h-4 text-indigo-700" />
              <span>Categorías</span>
            </button>
          )}

          {can('products:excel_export') && (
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
          )}

          {can('products:excel_import') && (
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
          )}

          {can('products:create') && (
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
          )}
        </div>
      </div>

      {successBanner && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-2 text-emerald-800 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
            aria-label="Cerrar notificación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3.5">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => handleSelectCategory('ALL')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Todas las Categorías
          </button>
          {categories.map((cat) => {
            const count =
              typeof cat.productCount === 'number'
                ? cat.productCount
                : (cat.productIds?.length ?? 0);
            return (
              <button
                key={cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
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

        {/* Visibility Tabs, Stock Filter & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
          {/* Quick Visibility Tabs */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start text-xs">
            <button
              type="button"
              onClick={() => handleSelectVisibility('all')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                visibilityFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Todos</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-slate-200/80 text-slate-700 tabular-nums">
                {counts.all}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectVisibility('visible')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                visibilityFilter === 'visible'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Publicados</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  visibilityFilter === 'visible'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {counts.visible}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectVisibility('hidden')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                visibilityFilter === 'hidden'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Ocultos</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  visibilityFilter === 'hidden'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {counts.hidden}
              </span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:justify-end">
            {/* Search input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por nombre, código o marca..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Stock filter */}
            <div className="flex items-center gap-2 shrink-0">
              <Filter className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                aria-label="Filtrar por stock"
                value={stockFilter}
                onChange={(e) =>
                  handleSelectStockFilter(e.target.value as ProductStockStatusFilter)
                }
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-teal-500 cursor-pointer"
              >
                <option value="all">Stock: Todos</option>
                <option value="in_stock">En stock (&gt; 0)</option>
                <option value="low_stock">Stock bajo (1–10)</option>
                <option value="out_of_stock">Sin stock (0)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between gap-2 text-rose-800 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-600 hover:text-rose-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Contextual Bulk Actions Bar */}
      {selectedCount > 0 && (
        <div className="sticky top-2 z-20 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-lg border border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full bg-teal-500 text-slate-950 font-black tabular-nums">
              {selectedCount}
            </span>
            <span className="font-bold">
              {selectedCount === 1
                ? '1 producto seleccionado'
                : `${selectedCount} productos seleccionados`}
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-slate-300 hover:text-white underline text-[11px] cursor-pointer"
            >
              Limpiar selección
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBulkRunning}
              onClick={() => handleBulkAction('SHOW')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {isBulkRunning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>Publicar seleccionados</span>
            </button>

            <button
              type="button"
              disabled={isBulkRunning}
              onClick={() => handleBulkAction('HIDE')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {isBulkRunning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span>Ocultar seleccionados</span>
            </button>

            <button
              type="button"
              disabled={isBulkRunning}
              onClick={() => setShowBulkDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Eliminar seleccionados</span>
            </button>
          </div>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading && products.length === 0 ? (
          <div className="py-20 text-center">
            <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-500">Cargando catálogo...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="py-20 text-center px-4">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">
              No se encontraron productos
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Modificá los filtros de búsqueda o agregá nuevos productos al catálogo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto relative">
            {loading && (
              <div className="absolute inset-0 bg-white/55 backdrop-blur-[1px] z-10 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
              </div>
            )}
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={allCurrentPageSelected}
                      onChange={toggleSelectAllCurrentPage}
                      aria-label="Seleccionar todos los productos de esta página"
                      className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer align-middle"
                    />
                  </th>
                  <th className="py-3 px-3">Producto</th>
                  <th className="py-3 px-3">Categoría</th>
                  <th className="py-3 px-3">Presentación</th>
                  <th className="py-3 px-3 text-right">Precio / Costo / Margen</th>
                  <th className="py-3 px-3">Stock</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 pl-3 pr-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {products.map((p) => {
                  const marginData = calculateMargin(p.price, p.costPrice);
                  const isSelected = selectedIds.has(p.id);
                  const isHidden = !p.isVisible;
                  const isToggling = togglingVisibilityIds.has(p.id);
                  const distinctDesc = getDistinctDescription(p.name, p.description);
                  const showImage = Boolean(p.imageUrl) && !failedImageIds.has(p.id);
                  const prodCats = getProductCategories(p);

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-teal-50/60 hover:bg-teal-50/80'
                          : isHidden
                            ? 'bg-slate-50/75 hover:bg-slate-100/70'
                            : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 pl-4 pr-2 align-middle">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(p.id)}
                          aria-label={`Seleccionar ${p.name}`}
                          className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer align-middle"
                        />
                      </td>

                      {/* Producto: nombre en negrita una sola vez + código/marca + descripción truncada 1 línea */}
                      <td
                        className={`py-3 px-3 align-middle max-w-[320px] ${
                          isHidden ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {showImage ? (
                            <img
                              src={p.imageUrl}
                              alt=""
                              loading="lazy"
                              onError={() =>
                                setFailedImageIds((prev) => new Set(prev).add(p.id))
                              }
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                            />
                          ) : (
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 font-bold text-xs shadow-xs"
                              style={{ backgroundColor: p.imageColor || '#0f766e' }}
                              aria-hidden="true"
                            >
                              <Package className="w-5 h-5 opacity-90" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div
                              className="font-bold text-slate-900 text-sm leading-tight truncate"
                              title={p.name}
                            >
                              {p.name}
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono bg-slate-100 text-slate-700 border border-slate-200/80 px-1.5 py-0.2 rounded text-[10px] font-bold">
                                {p.sku}
                              </span>
                              {p.brand && (
                                <span className="text-[11px] text-slate-500 font-medium truncate">
                                  {p.brand}
                                </span>
                              )}
                            </div>

                            {distinctDesc && (
                              <p
                                className="text-[11px] text-slate-400 line-clamp-1"
                                title={distinctDesc}
                              >
                                {distinctDesc}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Categoría */}
                      <td
                        className={`py-3 px-3 align-middle ${
                          isHidden ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex flex-wrap gap-1 max-w-[180px]">
                          {prodCats.length > 0 ? (
                            prodCats.map((cat) => (
                              <span
                                key={cat.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200/70 text-[11px] font-semibold whitespace-nowrap"
                              >
                                {cat.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </div>
                      </td>

                      {/* Presentación + Unidad traducida */}
                      <td
                        className={`py-3 px-3 align-middle whitespace-nowrap ${
                          isHidden ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="text-slate-700 font-medium">
                          {p.presentation || '—'}
                        </div>
                        <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-[10px] font-bold">
                          {formatProductUnit(p.unit)}
                        </span>
                      </td>

                      {/* Precio / Costo / Margen (alineado a la derecha con tabular-nums) */}
                      <td
                        className={`py-3 px-3 align-middle text-right whitespace-nowrap tabular-nums ${
                          isHidden ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="font-black text-slate-900 text-sm">
                          {formatMoney(p.price)}
                        </div>
                        <div className="inline-flex items-center justify-end gap-1.5 mt-0.5">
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

                      {/* Stock */}
                      <td
                        className={`py-3 px-3 align-middle whitespace-nowrap ${
                          isHidden ? 'opacity-65' : ''
                        }`}
                      >
                        <StockBadge stock={p.availableStock} minStock={p.minStock} />
                      </td>

                      {/* Estado (Publicado vs Oculto) */}
                      <td className="py-3 px-3 align-middle whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleVisibility(p)}
                          title={
                            isHidden
                              ? 'Click para publicar en el catálogo activo'
                              : 'Click para ocultar del catálogo activo'
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                            isHidden
                              ? 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-slate-100 hover:border-slate-300 hover:text-slate-700'
                          }`}
                        >
                          {isToggling ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isHidden ? 'bg-slate-400' : 'bg-emerald-500'
                              }`}
                            />
                          )}
                          <span>{isHidden ? 'Oculto' : 'Publicado'}</span>
                        </button>
                      </td>

                      {/* Acciones */}
                      <td className="py-3 pl-3 pr-4 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleToggleVisibility(p)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                              isHidden
                                ? 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50'
                                : 'text-slate-500 hover:text-amber-700 hover:bg-amber-50'
                            }`}
                            title={
                              isHidden
                                ? 'Publicar producto en catálogo'
                                : 'Ocultar producto del catálogo'
                            }
                            aria-label={
                              isHidden
                                ? `Publicar ${p.name}`
                                : `Ocultar ${p.name}`
                            }
                          >
                            {isHidden ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenStockModal(p)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-700 font-bold rounded-lg transition-colors cursor-pointer text-[11px]"
                            title="Actualizar Stock y Costo"
                          >
                            Stock
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditProduct({
                                ...p,
                                categoryIds: getProductCategoryIds(p),
                              });
                              setFormError(null);
                            }}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Editar producto"
                            aria-label={`Editar ${p.name}`}
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Eliminar producto"
                            aria-label={`Eliminar ${p.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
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

        {/* Footer Pagination Controls */}
        {meta.total > 0 && (
          <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-600">
              <span className="font-medium tabular-nums">
                Mostrando{' '}
                <strong className="text-slate-900">
                  {rangeStart}–{rangeEnd}
                </strong>{' '}
                de <strong className="text-slate-900">{meta.total}</strong>{' '}
                {meta.total === 1 ? 'producto' : 'productos'}
              </span>

              <div className="flex items-center gap-1.5">
                <label htmlFor="products-page-size" className="text-slate-500">
                  Mostrar:
                </label>
                <select
                  id="products-page-size"
                  value={limit}
                  onChange={(e) =>
                    handleSelectLimit(Number(e.target.value) as 10 | 20 | 50)
                  }
                  className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-700 focus:outline-none focus:border-teal-500 cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            {meta.totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={meta.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-bold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>

                {paginationSlots.map((slot, idx) =>
                  slot === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-2 py-1 text-slate-400 select-none"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={slot}
                      type="button"
                      disabled={loading}
                      onClick={() => setPage(slot)}
                      className={`min-w-8 px-2.5 py-1.5 rounded-lg font-bold tabular-nums transition-colors cursor-pointer ${
                        slot === meta.page
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {slot}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages || loading}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-bold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Single Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          isOpen={Boolean(deleteTarget)}
          onClose={() => !isDeletingSingle && setDeleteTarget(null)}
          title="Eliminar Producto"
          subtitle={`SKU: ${deleteTarget.sku}`}
          maxWidth="sm"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-900">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-sm">
                  ¿Eliminar "{deleteTarget.name}"?
                </p>
                <p className="text-rose-800/90 leading-relaxed">
                  Si el producto no tiene pedidos ni compras de stock asociadas, se
                  eliminará definitivamente y su código quedará libre. Si posee
                  historial comercial, se archivará de forma segura sin afectar tus
                  registros.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeletingSingle}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingSingle}
                onClick={handleConfirmDeleteSingle}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeletingSingle ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirmar eliminación</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {showBulkDeleteModal && (
        <Modal
          isOpen={showBulkDeleteModal}
          onClose={() => !isBulkRunning && setShowBulkDeleteModal(false)}
          title="Eliminar Productos Seleccionados"
          subtitle={`${selectedCount} ${selectedCount === 1 ? 'producto seleccionado' : 'productos seleccionados'}`}
          maxWidth="sm"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-900">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-sm">
                  ¿Eliminar {selectedCount}{' '}
                  {selectedCount === 1 ? 'producto' : 'productos'}?
                </p>
                <p className="text-rose-800/90 leading-relaxed">
                  Los artículos sin historial (como lotes de prueba importados por
                  Excel) se borrarán definitivamente de la base de datos. Los que
                  tengan pedidos o compras de stock se archivarán automáticamente.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isBulkRunning}
                onClick={() => setShowBulkDeleteModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isBulkRunning}
                onClick={() => handleBulkAction('DELETE')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {isBulkRunning ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Procesando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar ({selectedCount})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Stock Adjustment Modal */}
      {stockModalProduct && (
        <Modal
          isOpen={Boolean(stockModalProduct)}
          onClose={() => setStockModalProduct(null)}
          title={`Actualizar Stock: ${stockModalProduct.name}`}
          subtitle={`SKU: ${stockModalProduct.sku} · Unidad: ${formatProductUnit(stockModalProduct.unit)}`}
          maxWidth="sm"
        >
          <form onSubmit={handleStockSubmit} className="space-y-4 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
              <span className="text-slate-500 block mb-1">Stock disponible actual</span>
              <span className="text-2xl font-black text-slate-900 tabular-nums">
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
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold cursor-pointer"
                >
                  -10
                </button>
                <button
                  type="button"
                  onClick={() => setNewStockValue((prev) => Math.max(0, prev - 1))}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold cursor-pointer"
                >
                  -1
                </button>
                <input
                  type="number"
                  min="0"
                  value={newStockValue}
                  onChange={(e) => setNewStockValue(Number(e.target.value))}
                  required
                  className="w-full text-center px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold focus:outline-none focus:border-teal-500 focus:bg-white tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setNewStockValue((prev) => prev + 1)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold cursor-pointer"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => setNewStockValue((prev) => prev + 10)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold cursor-pointer"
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
                className="px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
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
                    Categorías (podés elegir una o varias) *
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
                    const selectedCatIds =
                      addForm.categoryIds.length > 0
                        ? addForm.categoryIds
                        : addForm.categoryId
                          ? [addForm.categoryId]
                          : [];
                    const isChecked = selectedCatIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const next = isChecked
                            ? selectedCatIds.filter((id) => id !== c.id)
                            : [...selectedCatIds, c.id];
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
                  onChange={(e) =>
                    setAddForm({ ...addForm, unit: e.target.value as ProductUnit })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                >
                  <option value="UNIT">Unidad</option>
                  <option value="PACK">Pack</option>
                  <option value="BOX">Caja</option>
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Presentación
                </label>
                <input
                  type="text"
                  value={addForm.presentation}
                  onChange={(e) =>
                    setAddForm({ ...addForm, presentation: e.target.value })
                  }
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
                  onChange={(e) =>
                    setAddForm({ ...addForm, costPrice: e.target.value })
                  }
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
                  onChange={(e) =>
                    setAddForm({
                      ...addForm,
                      availableStock: Number(e.target.value),
                    })
                  }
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
                onChange={(e) =>
                  setAddForm({ ...addForm, description: e.target.value })
                }
                placeholder="Descripción para el catálogo mayorista..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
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
                    <span className="text-lg font-black text-slate-900 tabular-nums">
                      {excelSummary.totalProcessed}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Productos nuevos</span>
                    <span className="text-lg font-black text-emerald-700 tabular-nums">
                      {excelSummary.createdCount}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Actualizados (SKU)</span>
                    <span className="text-lg font-black text-indigo-700 tabular-nums">
                      {excelSummary.updatedCount}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Categorías creadas</span>
                    <span className="text-lg font-black text-teal-700 tabular-nums">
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
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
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
                  onChange={(e) =>
                    setEditProduct({ ...editProduct, name: e.target.value })
                  }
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
                  onChange={(e) =>
                    setEditProduct({ ...editProduct, brand: e.target.value })
                  }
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
                  onChange={(e) =>
                    setEditProduct({ ...editProduct, price: e.target.value })
                  }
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
                  onChange={(e) =>
                    setEditProduct({ ...editProduct, costPrice: e.target.value })
                  }
                  placeholder="850.00"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Unidad de Venta
                </label>
                <select
                  value={editProduct.unit}
                  onChange={(e) =>
                    setEditProduct({
                      ...editProduct,
                      unit: e.target.value as ProductUnit,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                >
                  <option value="UNIT">Unidad</option>
                  <option value="PACK">Pack</option>
                  <option value="BOX">Caja</option>
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Presentación
                </label>
                <input
                  type="text"
                  value={editProduct.presentation}
                  onChange={(e) =>
                    setEditProduct({
                      ...editProduct,
                      presentation: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Categorías del Producto *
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
                  onChange={(e) =>
                    setEditProduct({ ...editProduct, imageUrl: e.target.value })
                  }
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
                onChange={(e) =>
                  setEditProduct({ ...editProduct, description: e.target.value })
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditProduct(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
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
          title="Gestión de Categorías y Productos"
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
                  const assignedCount =
                    typeof cat.productCount === 'number'
                      ? cat.productCount
                      : (cat.productIds?.length ?? 0);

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
                      {loadingCategoryProducts ? (
                        <div className="py-10 text-center text-slate-400">
                          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-indigo-500" />
                          Cargando productos...
                        </div>
                      ) : (
                        categoryModalProducts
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
                          })
                      )}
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
