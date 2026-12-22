import { apiRequest, authFetch, buildApiUrl } from '@/api/http';
import { getDefaultApiBaseUrl } from '@/config';
import { generateIdempotencyKey } from '@/lib/crypto';
import type {
  AccountingFilterQuery,
  AssignTripPayload,
  BulkProductAction,
  BulkProductActionResponse,
  Category,
  Commerce,
  CreateBulkStockPurchasePayload,
  CreateOrderAdminInput,
  CreateTripPayload,
  CurrentAccountList,
  CurrentAccountMovement,
  CurrentAccountMovementPage,
  CurrentAccountSummary,
  AccountMovementKind,
  DeleteDriverResult,
  DeleteProductResponse,
  DeliveryTripDetail,
  DeliveryTripPage,
  DeliveryTripStatus,
  DeliveryTripSummary,
  DriverCredentials,
  DriverUser,
  FinancialSummary,
  MovementItem,
  Order,
  OrderStatus,
  PaginatedProductsResponse,
  PaymentMethod,
  Product,
  ProductExcelImportSummary,
  ProductStockStatusFilter,
  ProductVisibilityFilter,
  RouteManifest,
  StockInTransitSummary,
  StockPurchase,
  StockPurchaseBatch,
  UpdateOrderAdminInput,
  Vehicle,
  VehicleStatus,
} from '@/types';

/**
 * Convierte un importe en pesos (ej. "12350", "12350.5" o "12350,50") a centavos enteros,
 * que es como la API guarda precios y costos.
 */
function pesosToCents(value: string | number): number {
  const raw = String(value).trim().replace(/\s/g, '');
  const normalized =
    raw.includes(',') && !raw.includes('.') ? raw.replace(',', '.') : raw.replace(/,/g, '');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Importe inválido: ${value}`);
  }
  return Math.round(parsed * 100);
}

function buildAccountingSearchParams(query?: AccountingFilterQuery): string {
  const params = new URLSearchParams();
  if (query?.date) params.set('date', query.date);
  if (query?.month) params.set('month', query.month);
  if (query?.from) params.set('from', query.from);
  if (query?.to) params.set('to', query.to);
  if (query?.period) params.set('period', query.period);
  if (query?.groupBy) params.set('groupBy', query.groupBy);
  if (query?.type && query.type !== 'ALL') params.set('type', query.type);
  const str = params.toString();
  return str ? `?${str}` : '';
}

function extractAmount(moneyObj: any, fallback = '0.00'): string {
  if (!moneyObj) return fallback;
  if (typeof moneyObj === 'object' && 'amount' in moneyObj) {
    return String(moneyObj.amount);
  }
  if (typeof moneyObj === 'string') return moneyObj;
  if (typeof moneyObj === 'number') return moneyObj.toFixed(2);
  return fallback;
}

function mapApiProduct(p: any): Product {
  const categoryIds =
    Array.isArray(p.categoryIds) && p.categoryIds.length > 0
      ? p.categoryIds
      : Array.isArray(p.categories) && p.categories.length > 0
        ? p.categories.map((c: any) => c.id)
        : p.categoryId
          ? [p.categoryId]
          : [];

  const isVisible =
    typeof p.isVisible === 'boolean' ? p.isVisible : Boolean(p.active);

  return {
    id: p.id,
    sku: p.sku || '',
    name: p.name || '',
    description: p.description || '',
    categoryId: p.categoryId || categoryIds[0] || '',
    categoryIds,
    categories: Array.isArray(p.categories) ? p.categories : undefined,
    brand: p.brand || '',
    unit: p.unit || 'UNIT',
    presentation: p.presentation || '',
    price: extractAmount(p.price, '0.00'),
    costPrice: p.costPrice ? extractAmount(p.costPrice, '0.00') : undefined,
    availableStock: Number(p.availableStock ?? 0),
    minStock: p.minStock ? Number(p.minStock) : undefined,
    imageUrl: p.imageUrl || undefined,
    imageColor: '#0ea5e9',
    active: isVisible,
    isVisible,
  };
}

function mapApiCommerce(c: any): Commerce {
  return {
    id: c.id,
    businessName: c.businessName || '',
    tradeName: c.tradeName || '',
    taxId: c.taxId || '',
    status: c.status || 'ACTIVE',
    email: c.email || '',
    phone: c.phone || '',
    address: c.address || '',
    city: c.city || '',
    tags: Array.isArray(c.tags) ? c.tags : [],
    creditLimit: extractAmount(c.creditLimit, '0.00'),
    balance: extractAmount(c.balance, '0.00'),
    balanceAvailable: c.balanceAvailable ?? false,
    branches: Array.isArray(c.branches) ? c.branches : [],
  };
}

function mapApiAccountSummary(a: any): CurrentAccountSummary {
  return {
    commerceId: a.commerceId,
    tradeName: a.tradeName || '',
    businessName: a.businessName || '',
    commerceStatus: a.commerceStatus || 'ACTIVE',
    balance: extractAmount(a.balance, '0.00'),
    creditLimit: extractAmount(a.creditLimit, '0.00'),
    availableCredit: a.availableCredit ? extractAmount(a.availableCredit, '0.00') : null,
    status: a.status || 'CLEAR',
    overLimit: Boolean(a.overLimit),
    lastMovementAt: a.lastMovementAt || null,
  };
}

function mapApiAccountMovement(m: any): CurrentAccountMovement {
  return {
    id: m.id,
    commerceId: m.commerceId,
    date: m.date,
    kind: m.kind,
    type: m.type,
    amount: extractAmount(m.amount, '0.00'),
    balanceAfter: extractAmount(m.balanceAfter, '0.00'),
    description: m.description || '',
    notes: m.notes || null,
    orderId: m.orderId || null,
    orderNumber: m.orderNumber || null,
    method: m.method || null,
    createdByName: m.createdBy?.displayName || '',
  };
}

/** Normaliza un importe en pesos al formato que acepta la API ("12350.50"). */
function toApiAmount(value: string): string {
  return (pesosToCents(value) / 100).toFixed(2);
}

function mapApiOrder(o: any): Order {
  return {
    id: o.id,
    orderNumber:
      o.number ||
      o.orderNumber ||
      (typeof o.id === 'string' && !o.id.startsWith('c') ? o.id : undefined),
    commerceId: o.commerceId || '',
    commerceName: o.commerceName || (o.commerce?.tradeName ?? 'Comercio'),
    status: o.status || 'PENDING',
    createdAt: o.createdAt || new Date().toISOString(),
    total: extractAmount(o.total, '0.00'),
    paidAmount: extractAmount(o.paidAmount, '0.00'),
    paymentMethod: o.paymentMethod || null,
    observations: o.observations || o.notes || null,
    delivery: o.delivery
      ? {
          ...o.delivery,
          latitude: o.delivery.latitude ?? o.commerce?.latitude ?? null,
          longitude: o.delivery.longitude ?? o.commerce?.longitude ?? null,
        }
      : { mode: 'PICKUP', latitude: null, longitude: null },
    shippingCost: extractAmount(o.shippingCost, undefined),
    activeTrip: o.activeTrip ?? null,
    history: Array.isArray(o.history) ? o.history : [],
    items: Array.isArray(o.items)
      ? o.items.map((i: any) => ({
          productId: i.productId,
          sku: i.sku || '',
          name: i.name || '',
          unit: i.unit || 'UNIT',
          unitPrice: extractAmount(i.unitPrice, '0.00'),
          quantity: Number(i.quantity ?? 1),
          lineTotal: extractAmount(i.lineTotal, '0.00'),
        }))
      : [],
  };
}

function mapApiStockPurchase(sp: any): StockPurchase {
  return {
    id: sp.id,
    batchId: sp.batchId || null,
    productId: sp.productId,
    productName: sp.productName,
    productSku: sp.productSku,
    quantity: sp.quantity,
    unitCost: extractAmount(sp.unitCost, '0.00'),
    totalCost: extractAmount(sp.totalCost, '0.00'),
    supplierName: sp.supplierName || 'Proveedor',
    notes: sp.notes || null,
    createdAt: sp.createdAt || new Date().toISOString(),
  };
}

function mapApiStockPurchaseBatch(b: any): StockPurchaseBatch {
  return {
    id: b.id,
    number: Number(b.number ?? 0),
    supplierName: b.supplierName || 'Proveedor',
    invoiceNumber: b.invoiceNumber || null,
    notes: b.notes || null,
    totalCost: extractAmount(b.totalCost, '0.00'),
    createdAt: b.createdAt || new Date().toISOString(),
    items: Array.isArray(b.items) ? b.items.map(mapApiStockPurchase) : [],
  };
}

function mapApiTripSummary(t: any): DeliveryTripSummary {
  return {
    id: t.id,
    number: t.number,
    status: t.status,
    vehicle: t.vehicle ?? null,
    vehicleLabel: t.vehicleLabel ?? null,
    driver: t.driver ?? null,
    driverName: t.driverName ?? null,
    notes: t.notes ?? null,
    dispatchedAt: t.dispatchedAt ?? null,
    completedAt: t.completedAt ?? null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    counts: t.counts,
    totals: {
      totalAmount: extractAmount(t.totals?.totalAmount, '0.00'),
      totalToCollect: extractAmount(t.totals?.totalToCollect, '0.00'),
      collectedDuringTrip: extractAmount(t.totals?.collectedDuringTrip, '0.00'),
      collectedByMethod: {
        CASH: extractAmount(t.totals?.collectedByMethod?.CASH, '0.00'),
        TRANSFER: extractAmount(t.totals?.collectedByMethod?.TRANSFER, '0.00'),
        CARD: extractAmount(t.totals?.collectedByMethod?.CARD, '0.00'),
        CURRENT_ACCOUNT: extractAmount(
          t.totals?.collectedByMethod?.CURRENT_ACCOUNT,
          '0.00',
        ),
      },
    },
  };
}

function mapApiTripDetail(t: any): DeliveryTripDetail {
  return {
    ...mapApiTripSummary(t),
    loadItems: Array.isArray(t.loadItems) ? t.loadItems : [],
    stops: Array.isArray(t.stops)
      ? t.stops.map((s: any) => ({
          ...s,
          total: extractAmount(s.total, '0.00'),
          paidAmount: extractAmount(s.paidAmount, '0.00'),
          toCollect: extractAmount(s.toCollect, '0.00'),
        }))
      : [],
  };
}

export const services = {
  // Categories
  async listCategories(): Promise<Category[]> {
    const data = await apiRequest<Category[]>('/categories');
    return Array.isArray(data) ? data : [];
  },

  async createCategory(
    name: string,
    productIds?: string[],
  ): Promise<Category> {
    const res = await apiRequest<Category>('/categories', {
      method: 'POST',
      body: {
        name: name.trim(),
        ...(productIds && productIds.length > 0 ? { productIds } : {}),
      },
    });
    return res;
  },

  async updateCategory(
    id: string,
    data: { name?: string; productIds?: string[] },
  ): Promise<Category> {
    const res = await apiRequest<Category>(`/categories/${id}`, {
      method: 'PATCH',
      body: data,
    });
    return res;
  },

  async addProductsToCategory(
    categoryId: string,
    productIds: string[],
  ): Promise<Category> {
    const res = await apiRequest<Category>(
      `/categories/${categoryId}/products`,
      {
        method: 'POST',
        body: { productIds },
      },
    );
    return res;
  },

  async removeProductFromCategory(
    categoryId: string,
    productId: string,
  ): Promise<Category> {
    const res = await apiRequest<Category>(
      `/categories/${categoryId}/products/${productId}`,
      {
        method: 'DELETE',
      },
    );
    return res;
  },

  async deleteCategory(id: string): Promise<void> {
    await apiRequest(`/categories/${id}`, {
      method: 'DELETE',
    });
  },

  // Products
  async listProducts(categoryId?: string, includeInactive = true): Promise<Product[]> {
    const allItems: Product[] = [];
    const seenIds = new Set<string>();
    const MAX_PAGES = 50;
    let page = 1;

    for (;;) {
      const params = new URLSearchParams();
      if (categoryId && categoryId !== 'ALL') params.set('categoryId', categoryId);
      params.set('visibility', includeInactive ? 'all' : 'visible');
      params.set('page', String(page));
      params.set('limit', '100');

      const res = await apiRequest<any>(`/products?${params.toString()}`);
      const rawItems: any[] = Array.isArray(res) ? res : res?.data ?? res?.items ?? [];

      for (const raw of rawItems) {
        const mapped = mapApiProduct(raw);
        if (!seenIds.has(mapped.id)) {
          seenIds.add(mapped.id);
          allItems.push(mapped);
        }
      }

      if (Array.isArray(res) || rawItems.length === 0) {
        break;
      }

      const totalPages =
        typeof res?.meta?.totalPages === 'number'
          ? res.meta.totalPages
          : typeof res?.totalPages === 'number'
            ? res.totalPages
            : 1;

      if (page >= totalPages || page >= MAX_PAGES) {
        break;
      }
      page += 1;
    }

    return allItems;
  },

  async listProductsPaginated(filters?: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    visibility?: ProductVisibilityFilter;
    stockStatus?: ProductStockStatusFilter;
  }): Promise<PaginatedProductsResponse> {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 20;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (filters?.search?.trim()) {
      params.set('search', filters.search.trim());
    }
    if (filters?.categoryId && filters.categoryId !== 'ALL') {
      params.set('categoryId', filters.categoryId);
    }
    if (filters?.visibility) {
      params.set('visibility', filters.visibility);
    }
    if (filters?.stockStatus && filters.stockStatus !== 'all') {
      params.set('stockStatus', filters.stockStatus);
    }

    const res = await apiRequest<any>(`/products?${params.toString()}`);
    const rawItems = Array.isArray(res) ? res : res?.data ?? res?.items ?? [];
    const data = rawItems.map(mapApiProduct);
    const total =
      typeof res?.meta?.total === 'number'
        ? res.meta.total
        : typeof res?.totalItems === 'number'
          ? res.totalItems
          : data.length;
    const resolvedLimit =
      typeof res?.meta?.limit === 'number'
        ? res.meta.limit
        : typeof res?.size === 'number'
          ? res.size
          : limit;
    const totalPages =
      typeof res?.meta?.totalPages === 'number'
        ? res.meta.totalPages
        : typeof res?.totalPages === 'number'
          ? res.totalPages
          : total === 0
            ? 0
            : Math.ceil(total / resolvedLimit);

    return {
      data,
      meta: {
        total,
        page: typeof res?.meta?.page === 'number' ? res.meta.page : page,
        limit: resolvedLimit,
        totalPages,
        ...(res?.meta?.counts ? { counts: res.meta.counts } : {}),
      },
    };
  },

  async updateProductVisibility(id: string, isVisible: boolean): Promise<Product> {
    const res = await apiRequest<any>(`/products/${encodeURIComponent(id)}/visibility`, {
      method: 'PATCH',
      body: { isVisible },
    });
    return mapApiProduct(res);
  },

  async deleteProduct(id: string): Promise<DeleteProductResponse> {
    return apiRequest<DeleteProductResponse>(`/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async bulkProductAction(
    ids: string[],
    action: BulkProductAction,
  ): Promise<BulkProductActionResponse> {
    return apiRequest<BulkProductActionResponse>('/products/bulk-action', {
      method: 'POST',
      body: { ids, action },
    });
  },

  async getProduct(id: string): Promise<Product | null> {
    const res = await apiRequest<any>(`/products/${id}`);
    return res ? mapApiProduct(res) : null;
  },

  async createProduct(data: {
    sku: string;
    name: string;
    description: string;
    categoryId: string;
    categoryIds?: string[];
    brand: string;
    unit: Product['unit'];
    presentation: string;
    price: string;
    costPrice?: string;
    availableStock: number;
    imageUrl?: string;
    active?: boolean;
  }): Promise<Product> {
    const categoryIds =
      data.categoryIds && data.categoryIds.length > 0
        ? data.categoryIds
        : [data.categoryId];
    const res = await apiRequest<any>('/products', {
      method: 'POST',
      body: {
        sku: data.sku,
        name: data.name,
        description: data.description,
        categoryId: categoryIds[0] || data.categoryId,
        categoryIds,
        brand: data.brand,
        unit: data.unit,
        presentation: data.presentation,
        // La API guarda los importes como enteros en centavos (priceCents / costPriceCents).
        priceCents: pesosToCents(data.price),
        costPriceCents: data.costPrice ? pesosToCents(data.costPrice) : undefined,
        availableStock: data.availableStock,
        imageUrl: data.imageUrl || undefined,
        // `active` no se envía al crear: la API lo pone en true por defecto.
      },
    });
    return mapApiProduct(res);
  },

  async updateProduct(id: string, data: Partial<Product>): Promise<Product> {
    const { price, costPrice, ...rest } = data;
    const body: Record<string, unknown> = { ...rest };
    if (price !== undefined && price !== '') {
      body.priceCents = pesosToCents(price);
    }
    if (costPrice !== undefined && costPrice !== '') {
      body.costPriceCents = pesosToCents(costPrice);
    }
    const res = await apiRequest<any>(`/products/${id}`, {
      method: 'PATCH',
      body,
    });
    return mapApiProduct(res);
  },

  async updateProductStock(
    id: string,
    newStock: number,
    costPrice?: string,
  ): Promise<Product> {
    const body: Record<string, unknown> = { availableStock: newStock };
    if (costPrice !== undefined && costPrice.trim()) {
      body.costPrice = costPrice.trim();
    }
    const res = await apiRequest<any>(`/products/${id}/stock`, {
      method: 'PATCH',
      body,
    });
    return mapApiProduct(res);
  },

  async importProductsExcel(file: File): Promise<ProductExcelImportSummary> {
    const baseUrl = getDefaultApiBaseUrl().replace(/\/+$/, '');
    const formData = new FormData();
    formData.append('file', file);

    const res = await authFetch(`${baseUrl}/products/excel/import`, {
      method: 'POST',
      body: formData,
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        data?.message ||
        (Array.isArray(data?.errors) ? data.errors.join(', ') : null) ||
        `Error al importar archivo Excel (HTTP ${res.status})`;
      throw new Error(msg);
    }

    return data as ProductExcelImportSummary;
  },

  async exportProductsExcel(): Promise<void> {
    const baseUrl = getDefaultApiBaseUrl().replace(/\/+$/, '');

    const res = await authFetch(`${baseUrl}/products/excel/export`, {
      method: 'GET',
    });

    if (!res.ok) {
      throw new Error(`Error al exportar catálogo en Excel (HTTP ${res.status})`);
    }

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `productos-distrisoft-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },

  async downloadProductsExcelTemplate(): Promise<void> {
    const baseUrl = getDefaultApiBaseUrl().replace(/\/+$/, '');

    const res = await authFetch(`${baseUrl}/products/excel/template`, {
      method: 'GET',
    });

    if (!res.ok) {
      throw new Error(`Error al descargar plantilla Excel (HTTP ${res.status})`);
    }

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = 'plantilla-productos-distrisoft.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },

  // Commerces
  async listCommerces(search?: string): Promise<Commerce[]> {
    const allItems: Commerce[] = [];
    const seenIds = new Set<string>();
    const MAX_PAGES = 50;
    let page = 0;

    for (;;) {
      const params = new URLSearchParams({
        page: String(page),
        size: '100',
      });
      if (search?.trim()) {
        params.set('search', search.trim());
      }

      const res = await apiRequest<any>(`/commerces?${params.toString()}`);
      const rawItems: any[] = Array.isArray(res) ? res : res?.items || [];

      for (const raw of rawItems) {
        const mapped = mapApiCommerce(raw);
        if (!seenIds.has(mapped.id)) {
          seenIds.add(mapped.id);
          allItems.push(mapped);
        }
      }

      if (Array.isArray(res) || rawItems.length === 0) {
        break;
      }

      const totalPages =
        typeof res?.totalPages === 'number' ? res.totalPages : 1;

      page += 1;
      if (page >= totalPages || page >= MAX_PAGES) {
        break;
      }
    }

    return allItems;
  },

  async getCommerce(id: string): Promise<Commerce | null> {
    const res = await apiRequest<any>(`/commerces/${id}`);
    return res ? mapApiCommerce(res) : null;
  },

  async createCommerce(data: {
    tradeName: string;
    businessName?: string;
    taxId: string;
    address: string;
    city: string;
    phone?: string;
    email?: string;
    tags?: string[];
    creditLimit?: string;
    branchName?: string;
  }): Promise<Commerce> {
    const res = await apiRequest<any>('/commerces', {
      method: 'POST',
      body: data,
    });
    return mapApiCommerce(res);
  },

  async updateCommerce(id: string, data: Partial<Commerce>): Promise<Commerce> {
    const res = await apiRequest<any>(`/commerces/${id}`, {
      method: 'PATCH',
      body: data,
    });
    return mapApiCommerce(res);
  },

  // Orders
  async listOrdersPaginated(filters?: {
    status?: OrderStatus | string;
    commerceId?: string;
    search?: string;
    page?: number;
    size?: number;
  }): Promise<{ items: Order[]; totalItems: number; totalPages: number; page: number }> {
    const page = filters?.page ?? 0;
    const size = filters?.size ?? 10;
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (filters?.status && filters.status !== 'ALL') {
      params.set('status', filters.status);
    }
    if (filters?.commerceId) {
      params.set('commerceId', filters.commerceId);
    }
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<any>(`/orders${q}`);
    const items = Array.isArray(res) ? res : res?.items || [];
    const mapped = items.map(mapApiOrder);
    const totalItems = typeof res?.totalItems === 'number' ? res.totalItems : mapped.length;
    const totalPages = typeof res?.totalPages === 'number' ? res.totalPages : Math.ceil(totalItems / size) || 1;
    return {
      items: mapped,
      page: Number(res?.page ?? page),
      totalItems,
      totalPages,
    };
  },

  async listOrders(filters?: {
    status?: OrderStatus | string;
    paymentStatus?: string;
    commerceId?: string;
    search?: string;
  }): Promise<Order[]> {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'ALL') {
      params.set('status', filters.status);
    }
    if (filters?.commerceId) {
      params.set('commerceId', filters.commerceId);
    }
    params.set('size', '100');
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<any>(`/orders${q}`);
    const items = Array.isArray(res) ? res : res?.items || [];
    return items.map(mapApiOrder);
  },

  async getOrder(id: string): Promise<Order | null> {
    const res = await apiRequest<any>(`/orders/${id}`);
    return res ? mapApiOrder(res) : null;
  },

  async createOrder(data: {
    commerceId?: string;
    paymentMethod: string;
    delivery: {
      mode: 'PICKUP' | 'DELIVERY';
      recipient?: string;
      phone?: string;
      address?: string;
      city?: string;
      notes?: string;
    };
    items: { productId: string; quantity: number }[];
    notes?: string;
  }): Promise<Order> {
    const key = generateIdempotencyKey();
    const res = await apiRequest<any>('/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: data,
    });
    return mapApiOrder(res);
  },

  async createOrderAsAdmin(data: CreateOrderAdminInput): Promise<Order> {
    return this.createOrder(data);
  },

  async createAdminOrder(data: CreateOrderAdminInput): Promise<Order> {
    return this.createOrderAsAdmin(data);
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
    const res = await apiRequest<any>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
    return mapApiOrder(res);
  },

  async updateOrder(id: string, data: UpdateOrderAdminInput): Promise<Order> {
    const body: Record<string, unknown> = {};
    if (data.items !== undefined) body.items = data.items;
    if (data.paymentMethod !== undefined) body.paymentMethod = data.paymentMethod;
    if (data.delivery !== undefined) {
      body.delivery =
        data.delivery.mode === 'PICKUP'
          ? { mode: 'PICKUP' }
          : {
              mode: 'DELIVERY',
              recipient: data.delivery.recipient?.trim() || '',
              phone: data.delivery.phone?.trim() || '',
              address: data.delivery.address?.trim() || '',
              city: data.delivery.city?.trim() || '',
              ...(data.delivery.references?.trim()
                ? { references: data.delivery.references.trim() }
                : {}),
            };
    }
    if (data.notes !== undefined) {
      body.notes = data.notes === null ? null : data.notes.trim();
    }
    if (data.reason?.trim()) {
      body.reason = data.reason.trim();
    }
    const res = await apiRequest<any>(`/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
    return mapApiOrder(res);
  },

  async downloadOrderPdf(
    id: string,
    orderNumber?: string,
    mode: 'download' | 'open' = 'download',
  ): Promise<void> {
    const url = buildApiUrl(`/orders/${encodeURIComponent(id)}/pdf`);
    const res = await authFetch(url, { method: 'GET' });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new Error(
        errData?.message || `Error al generar PDF del pedido (HTTP ${res.status})`,
      );
    }

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const safeName = (orderNumber || id).replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `pedido-${safeName}.pdf`;

    if (mode === 'open') {
      const popup = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!popup) {
        // Fallback a descarga directa si el navegador bloqueó el popup
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
      return;
    }

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },

  async downloadDailyOrdersPdf(params: {
    date: string;
    status?: 'ACTIVE' | 'ALL' | OrderStatus;
    mode?: 'receipts' | 'summary';
    openMode?: 'download' | 'open';
  }): Promise<void> {
    const query = new URLSearchParams();
    if (params.date) query.set('date', params.date);
    if (params.status) query.set('status', params.status);
    if (params.mode) query.set('mode', params.mode);
    query.set('tzOffset', String(new Date().getTimezoneOffset()));

    const url = buildApiUrl(`/orders/daily/pdf?${query.toString()}`);
    const res = await authFetch(url, { method: 'GET' });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new Error(
        errData?.message ||
          `Error al generar PDF de pedidos del día (HTTP ${res.status})`,
      );
    }

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const suffix = params.mode === 'summary' ? '-resumen' : '';
    const filename = `pedidos-${params.date || new Date().toISOString().slice(0, 10)}${suffix}.pdf`;

    if ((params.openMode ?? 'open') === 'open') {
      const popup = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!popup) {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
      return;
    }

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },

  async registerOrderPayment(
    orderId: string,
    amount: string,
    method: 'CASH' | 'TRANSFER' | 'CARD' = 'CASH',
  ): Promise<Order> {
    const key = generateIdempotencyKey();
    await apiRequest(`/orders/${encodeURIComponent(orderId)}/payments`, {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: { amount, method },
    });
    const updated = await this.getOrder(orderId);
    if (!updated) throw new Error('No se pudo recuperar el pedido actualizado');
    return updated;
  },

  async registerCashPayment(orderId: string, amount: string): Promise<Order> {
    return this.registerOrderPayment(orderId, amount, 'CASH');
  },

  async completeDelivery(
    orderId: string,
    paymentAmount?: string,
    method: PaymentMethod = 'CASH',
  ): Promise<Order> {
    const key = generateIdempotencyKey();
    const body: any = {};
    if (paymentAmount && Number(paymentAmount) > 0) {
      body.payment = {
        amount: toApiAmount(paymentAmount),
        method,
      };
    }
    await apiRequest(`/delivery/orders/${encodeURIComponent(orderId)}/complete`, {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body,
    });
    const updated = await this.getOrder(orderId);
    if (!updated) throw new Error('No se pudo recuperar el pedido actualizado');
    return updated;
  },

  async getDeliveryPool(page = 0, size = 100): Promise<{ items: Order[]; totalItems: number; totalPages: number }> {
    const res = await apiRequest<any>(`/delivery/pool?page=${page}&size=${size}`);
    return {
      items: Array.isArray(res?.items) ? res.items.map(mapApiOrder) : [],
      totalItems: Number(res?.totalItems ?? 0),
      totalPages: Number(res?.totalPages ?? 0),
    };
  },

  async generateRouteManifest(orderIds: string[]): Promise<RouteManifest> {
    const res = await apiRequest<RouteManifest>('/delivery/routes/manifest', {
      method: 'POST',
      body: { orderIds },
    });
    return res;
  },

  // --- Vehículos ---
  async listVehicles(filters?: {
    status?: VehicleStatus;
    includeInactive?: boolean;
  }): Promise<Vehicle[]> {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.includeInactive) params.set('includeInactive', 'true');
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<Vehicle[]>(`/delivery/vehicles${q}`);
    return Array.isArray(res) ? res : [];
  },

  async createVehicle(data: {
    name: string;
    plate?: string;
    notes?: string;
  }): Promise<Vehicle> {
    return apiRequest<Vehicle>('/delivery/vehicles', {
      method: 'POST',
      body: data,
    });
  },

  async updateVehicle(
    id: string,
    data: {
      name?: string;
      plate?: string | null;
      notes?: string | null;
      status?: VehicleStatus;
      active?: boolean;
    },
  ): Promise<Vehicle> {
    return apiRequest<Vehicle>(`/delivery/vehicles/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: data,
    });
  },

  // --- Repartidores (DRIVER) ---
  async listDrivers(): Promise<DriverUser[]> {
    const res = await apiRequest<DriverUser[]>('/delivery/drivers');
    return Array.isArray(res) ? res : [];
  },

  async createDriver(data: {
    displayName: string;
    email: string;
    password?: string;
  }): Promise<{ driver: DriverUser; credentials: DriverCredentials }> {
    return apiRequest<{ driver: DriverUser; credentials: DriverCredentials }>(
      '/delivery/drivers',
      {
        method: 'POST',
        body: data,
      },
    );
  },

  async updateDriver(
    driverId: string,
    data: { displayName?: string; email?: string; password?: string },
  ): Promise<DriverUser> {
    return apiRequest<DriverUser>(
      `/delivery/drivers/${encodeURIComponent(driverId)}`,
      {
        method: 'PATCH',
        body: data,
      },
    );
  },

  async deleteDriver(driverId: string): Promise<DeleteDriverResult> {
    return apiRequest<DeleteDriverResult>(
      `/delivery/drivers/${encodeURIComponent(driverId)}`,
      {
        method: 'DELETE',
      },
    );
  },

  async issueDriverCredentials(
    driverId: string,
    data: { displayName?: string; email?: string; password?: string } = {},
  ): Promise<DriverCredentials> {
    return apiRequest<DriverCredentials>(
      `/delivery/drivers/${encodeURIComponent(driverId)}/credentials`,
      {
        method: 'POST',
        body: data,
      },
    );
  },

  // --- Viajes y Stock en Transporte ---
  async listTrips(filters?: {
    page?: number;
    size?: number;
    status?: DeliveryTripStatus | 'ALL';
    driverId?: string;
    vehicleId?: string;
  }): Promise<DeliveryTripPage> {
    const params = new URLSearchParams({
      page: String(filters?.page ?? 0),
      size: String(filters?.size ?? 30),
    });
    if (filters?.status && filters.status !== 'ALL') {
      params.set('status', filters.status);
    }
    if (filters?.driverId) params.set('driverId', filters.driverId);
    if (filters?.vehicleId) params.set('vehicleId', filters.vehicleId);
    const res = await apiRequest<any>(`/delivery/trips?${params.toString()}`);
    return {
      items: Array.isArray(res?.items) ? res.items.map(mapApiTripSummary) : [],
      page: Number(res?.page ?? 0),
      size: Number(res?.size ?? 30),
      totalItems: Number(res?.totalItems ?? 0),
      totalPages: Number(res?.totalPages ?? 0),
    };
  },

  async getTrip(id: string): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(`/delivery/trips/${encodeURIComponent(id)}`);
    return mapApiTripDetail(res);
  },

  async createTrip(payload: CreateTripPayload): Promise<DeliveryTripDetail> {
    const key = generateIdempotencyKey();
    const res = await apiRequest<any>('/delivery/trips', {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: payload,
    });
    return mapApiTripDetail(res);
  },

  async addOrdersToTrip(tripId: string, orderIds: string[]): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/orders`,
      {
        method: 'POST',
        body: { orderIds },
      },
    );
    return mapApiTripDetail(res);
  },

  async removeOrderFromTrip(tripId: string, orderId: string): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/orders/${encodeURIComponent(orderId)}`,
      {
        method: 'DELETE',
      },
    );
    return mapApiTripDetail(res);
  },

  async assignTrip(tripId: string, payload: AssignTripPayload): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/assign`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
    return mapApiTripDetail(res);
  },

  async updateTripLoadCheck(
    tripId: string,
    items: { productId: string; checked: boolean }[],
  ): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/load-check`,
      {
        method: 'PATCH',
        body: { items },
      },
    );
    return mapApiTripDetail(res);
  },

  async departTrip(tripId: string): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/depart`,
      { method: 'PATCH' },
    );
    return mapApiTripDetail(res);
  },

  async failTripStop(
    tripId: string,
    orderId: string,
    reason: string,
  ): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/stops/${encodeURIComponent(orderId)}/fail`,
      {
        method: 'POST',
        body: { reason },
      },
    );
    return mapApiTripDetail(res);
  },

  async completeTrip(tripId: string): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/complete`,
      { method: 'PATCH' },
    );
    return mapApiTripDetail(res);
  },

  async cancelTrip(tripId: string): Promise<DeliveryTripDetail> {
    const res = await apiRequest<any>(
      `/delivery/trips/${encodeURIComponent(tripId)}/cancel`,
      { method: 'PATCH' },
    );
    return mapApiTripDetail(res);
  },

  async getStockInTransit(): Promise<StockInTransitSummary> {
    return apiRequest<StockInTransitSummary>('/delivery/stock-in-transit');
  },

  async updateCommerceLocation(commerceId: string, coords: { latitude: number; longitude: number }): Promise<void> {
    await apiRequest(`/commerces/${encodeURIComponent(commerceId)}/location`, {
      method: 'PATCH',
      body: coords,
    });
  },

  // Cuenta corriente
  async listCurrentAccounts(filters?: {
    search?: string;
    withDebt?: boolean;
  }): Promise<CurrentAccountList> {
    const buildParams = (page: number) => {
      const params = new URLSearchParams({ size: '100', page: String(page) });
      if (filters?.search?.trim()) params.set('search', filters.search.trim());
      if (filters?.withDebt) params.set('withDebt', 'true');
      return params.toString();
    };
    const res = await apiRequest<any>(`/current-accounts?${buildParams(0)}`);
    const items: CurrentAccountSummary[] = Array.isArray(res?.items)
      ? res.items.map(mapApiAccountSummary)
      : [];
    const totalPages = Number(res?.totalPages ?? 0);
    if (totalPages > 1) {
      const extraPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, idx) =>
          apiRequest<any>(`/current-accounts?${buildParams(idx + 1)}`),
        ),
      );
      for (const pageRes of extraPages) {
        if (Array.isArray(pageRes?.items)) {
          items.push(...pageRes.items.map(mapApiAccountSummary));
        }
      }
    }
    return {
      items,
      totalItems: Number(res?.totalItems ?? items.length),
      totalPages,
      totalDebt: extractAmount(res?.totalDebt, '0.00'),
    };
  },

  async getCurrentAccount(commerceId: string): Promise<CurrentAccountSummary> {
    const res = await apiRequest<any>(`/current-accounts/${encodeURIComponent(commerceId)}`);
    return mapApiAccountSummary(res);
  },

  async listAccountMovements(
    commerceId: string,
    query: { page?: number; size?: number; kind?: AccountMovementKind; from?: string; to?: string } = {},
  ): Promise<CurrentAccountMovementPage> {
    const page = query.page ?? 0;
    const size = query.size ?? 20;
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (query.kind) params.set('type', query.kind);
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
    const res = await apiRequest<any>(
      `/current-accounts/${encodeURIComponent(commerceId)}/movements?${params.toString()}`,
    );
    return {
      items: Array.isArray(res?.items) ? res.items.map(mapApiAccountMovement) : [],
      page: Number(res?.page ?? page),
      totalItems: Number(res?.totalItems ?? 0),
      totalPages: Number(res?.totalPages ?? 0),
    };
  },

  /** Pago a cuenta: descuenta deuda sin imputarlo a un pedido puntual. */
  async registerAccountPayment(
    commerceId: string,
    data: { amount: string; method: 'CASH' | 'TRANSFER' | 'CARD'; notes?: string },
  ): Promise<{ movement: CurrentAccountMovement; account: CurrentAccountSummary }> {
    const res = await apiRequest<any>(
      `/current-accounts/${encodeURIComponent(commerceId)}/payments`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': generateIdempotencyKey() },
        body: {
          amount: toApiAmount(data.amount),
          method: data.method,
          ...(data.notes?.trim() ? { notes: data.notes.trim() } : {}),
        },
      },
    );
    return {
      movement: mapApiAccountMovement(res.movement),
      account: mapApiAccountSummary(res.account),
    };
  },

  /** Nota de débito (suma deuda) o de crédito (resta deuda). */
  async registerAccountAdjustment(
    commerceId: string,
    data: { amount: string; direction: 'DEBIT' | 'CREDIT'; reason: string },
  ): Promise<{ movement: CurrentAccountMovement; account: CurrentAccountSummary }> {
    const res = await apiRequest<any>(
      `/current-accounts/${encodeURIComponent(commerceId)}/adjustments`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': generateIdempotencyKey() },
        body: {
          amount: toApiAmount(data.amount),
          direction: data.direction,
          reason: data.reason.trim(),
        },
      },
    );
    return {
      movement: mapApiAccountMovement(res.movement),
      account: mapApiAccountSummary(res.account),
    };
  },

  // Accounting & Financial
  async getAccountingSummary(
    query?: AccountingFilterQuery,
  ): Promise<FinancialSummary> {

    const q = buildAccountingSearchParams(query);
    const res = await apiRequest<any>(`/accounting/summary${q}`);

    return {
      period: {
        from: res.period?.from ?? null,
        to: res.period?.to ?? null,
        label: res.period?.label,
      },
      totalIncomes: extractAmount(res.totalIncomes, '0.00'),
      incomesCount: res.incomesCount || 0,
      incomesByMethod: res.incomesByMethod
        ? {
            CASH: extractAmount(res.incomesByMethod.CASH, '0.00'),
            TRANSFER: extractAmount(res.incomesByMethod.TRANSFER, '0.00'),
            CARD: extractAmount(res.incomesByMethod.CARD, '0.00'),
          }
        : undefined,
      totalExpenses: extractAmount(res.totalExpenses, '0.00'),
      expensesCount: res.expensesCount || 0,
      netBalance: extractAmount(res.netBalance, '0.00'),
      outstandingReceivables: extractAmount(res.outstandingReceivables, '0.00'),
      breakdown: Array.isArray(res.breakdown)
        ? res.breakdown.map((b: any) => ({
            periodKey: b.periodKey,
            totalIncomes: extractAmount(b.totalIncomes, '0.00'),
            incomesCount: Number(b.incomesCount ?? 0),
            totalExpenses: extractAmount(b.totalExpenses, '0.00'),
            expensesCount: Number(b.expensesCount ?? 0),
            netBalance: extractAmount(b.netBalance, '0.00'),
          }))
        : [],
    };
  },

  async getAccountingMovements(
    query?: AccountingFilterQuery,
  ): Promise<MovementItem[]> {

    const q = buildAccountingSearchParams(query);
    const res = await apiRequest<any[]>(`/accounting/movements${q}`);

    return (Array.isArray(res) ? res : []).map((m: any) => ({
      id: m.id,
      type: m.type,
      concept: m.concept,
      amount: extractAmount(m.amount, '0.00'),
      referenceId: m.referenceId,
      entityName: m.entityName,
      method: m.method,
      createdAt: m.createdAt,
    }));
  },

  async getStockPurchases(
    query?: AccountingFilterQuery,
  ): Promise<StockPurchase[]> {

    const q = buildAccountingSearchParams(query);
    const res = await apiRequest<any[]>(`/accounting/stock-purchases${q}`);

    return (Array.isArray(res) ? res : []).map(mapApiStockPurchase);
  },

  async getStockPurchaseBatches(
    query?: AccountingFilterQuery,
  ): Promise<StockPurchaseBatch[]> {

    const q = buildAccountingSearchParams(query);
    const res = await apiRequest<any[]>(`/accounting/stock-purchases/batches${q}`);

    return (Array.isArray(res) ? res : []).map(mapApiStockPurchaseBatch);
  },

  async createStockPurchase(data: {
    productId: string;
    quantity: number;
    unitCost: string;
    supplierName?: string;
    notes?: string;
  }): Promise<StockPurchase> {

    const res = await apiRequest<any>('/accounting/stock-purchases', {
      method: 'POST',
      body: data,
    });
    return mapApiStockPurchase(res);
  },

  async createBulkStockPurchase(
    payload: CreateBulkStockPurchasePayload,
  ): Promise<StockPurchaseBatch> {

    const res = await apiRequest<any>('/accounting/stock-purchases/bulk', {
      method: 'POST',
      body: payload,
    });
    return mapApiStockPurchaseBatch(res);
  },

  async downloadBillingPdf(query?: AccountingFilterQuery): Promise<void> {

    const q = buildAccountingSearchParams(query);
    const baseUrl = getDefaultApiBaseUrl().replace(/\/+$/, '');

    const res = await authFetch(`${baseUrl}/accounting/report/pdf${q}`, {
      method: 'GET',
    });

    if (!res.ok) {
      throw new Error(`Error al descargar PDF (HTTP ${res.status})`);
    }

    const suffix =
      query?.date ||
      query?.month ||
      (query?.from && query?.to ? `${query.from}_${query.to}` : null) ||
      query?.period?.toLowerCase() ||
      new Date().toISOString().slice(0, 7);

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `facturacion-distrisoft-${suffix}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },

  async downloadBillingExcel(query?: AccountingFilterQuery): Promise<void> {
    const q = buildAccountingSearchParams(query);
    const baseUrl = getDefaultApiBaseUrl().replace(/\/+$/, '');

    const res = await authFetch(`${baseUrl}/accounting/report/excel${q}`, {
      method: 'GET',
    });

    if (!res.ok) {
      throw new Error(`Error al descargar Excel de facturación (HTTP ${res.status})`);
    }

    const suffix =
      query?.date ||
      query?.month ||
      (query?.from && query?.to ? `${query.from}_${query.to}` : null) ||
      query?.period?.toLowerCase() ||
      new Date().toISOString().slice(0, 7);

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `facturacion-distrisoft-${suffix}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },

  // Company Settings (Distribuidora propia)
  async getCompanySettings(): Promise<import('@/types').CompanySettings> {
    return apiRequest<import('@/types').CompanySettings>('/company');
  },

  async updateCompanySettings(
    payload: import('@/types').UpdateCompanySettingsPayload,
  ): Promise<import('@/types').CompanySettings> {
    return apiRequest<import('@/types').CompanySettings>('/company', {
      method: 'PATCH',
      body: payload,
    });
  },
};
