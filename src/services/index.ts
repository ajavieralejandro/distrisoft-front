import { apiRequest, authFetch } from '@/api/http';
import { getDefaultApiBaseUrl, getDataSourceMode } from '@/config';
import { generateIdempotencyKey } from '@/lib/crypto';
import { mockCurrentAccounts } from '@/services/mock-current-account';
import { mockStore } from '@/services/mock-store';
import type {
  AccountingFilterQuery,
  Category,
  Commerce,
  CreateBulkStockPurchasePayload,
  CreateOrderAdminInput,
  CurrentAccountList,
  CurrentAccountMovement,
  CurrentAccountMovementPage,
  CurrentAccountSummary,
  AccountMovementKind,
  FinancialSummary,
  MovementItem,
  Order,
  OrderStatus,
  Product,
  ProductExcelImportSummary,
  StockPurchase,
  StockPurchaseBatch,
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
    active: Boolean(p.active),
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
    delivery: o.delivery || { mode: 'PICKUP' },
    shippingCost: extractAmount(o.shippingCost, undefined),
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

export const services = {
  // Categories
  async listCategories(): Promise<Category[]> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.getCategories();
    }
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
    if (getDataSourceMode() === 'demo') {
      const list = mockStore.getProducts();
      const filtered = categoryId ? list.filter((p) => p.categoryId === categoryId) : list;
      return includeInactive ? filtered : filtered.filter((p) => p.active);
    }
    const params = new URLSearchParams();
    if (categoryId) params.set('categoryId', categoryId);
    if (includeInactive) params.set('includeInactive', 'true');
    params.set('size', '100');
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<any>(`/products${q}`);
    const items = Array.isArray(res) ? res : res?.items || [];
    return items.map(mapApiProduct);
  },

  async getProduct(id: string): Promise<Product | null> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.getProduct(id) || null;
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockStore.addProduct({
        ...data,
        active: data.active ?? true,
        imageColor: '#0ea5e9',
      });
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockStore.updateProduct(id, data);
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockStore.updateProduct(id, {
        availableStock: newStock,
        ...(costPrice ? { costPrice } : {}),
      });
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockStore.getCommerces(search);
    }
    const params = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    const res = await apiRequest<any>(`/commerces${params}`);
    const items = Array.isArray(res) ? res : res?.items || [];
    return items.map(mapApiCommerce);
  },

  async getCommerce(id: string): Promise<Commerce | null> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.getCommerce(id) || null;
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockStore.addCommerce({
        tradeName: data.tradeName,
        businessName: data.businessName || data.tradeName,
        taxId: data.taxId,
        address: data.address,
        city: data.city,
        phone: data.phone || '',
        email: data.email || '',
        tags: data.tags || [],
        creditLimit: data.creditLimit || '0.00',
        branchName: data.branchName,
      });
    }
    const res = await apiRequest<any>('/commerces', {
      method: 'POST',
      body: data,
    });
    return mapApiCommerce(res);
  },

  async updateCommerce(id: string, data: Partial<Commerce>): Promise<Commerce> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.updateCommerce(id, data);
    }
    const res = await apiRequest<any>(`/commerces/${id}`, {
      method: 'PATCH',
      body: data,
    });
    return mapApiCommerce(res);
  },

  // Orders
  async listOrders(filters?: {
    status?: OrderStatus | string;
    paymentStatus?: string;
    commerceId?: string;
    search?: string;
  }): Promise<Order[]> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.getOrders(filters as any);
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockStore.getOrder(id) || null;
    }
    const res = await apiRequest<any>(`/orders/${id}`);
    return res ? mapApiOrder(res) : null;
  },

  async createOrderAsAdmin(data: CreateOrderAdminInput): Promise<Order> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.createOrder(data);
    }
    const key = generateIdempotencyKey();
    const res = await apiRequest<any>('/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: {
        commerceId: data.commerceId,
        paymentMethod: data.paymentMethod,
        delivery: data.delivery,
        items: data.items,
        notes: data.notes || undefined,
      },
    });
    return mapApiOrder(res);
  },

  async createAdminOrder(data: CreateOrderAdminInput): Promise<Order> {
    return this.createOrderAsAdmin(data);
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.updateOrderStatus(id, status);
    }
    const res = await apiRequest<any>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
    return mapApiOrder(res);
  },

  async registerCashPayment(orderId: string, amount: string): Promise<Order> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.registerOrderPayment(orderId, amount);
    }
    const key = generateIdempotencyKey();
    await apiRequest(`/orders/${encodeURIComponent(orderId)}/payments`, {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: { amount, method: 'CASH' },
    });
    const updated = await this.getOrder(orderId);
    if (!updated) throw new Error('No se pudo recuperar el pedido actualizado');
    return updated;
  },

  async completeDelivery(
    orderId: string,
    paymentAmount?: string,
  ): Promise<Order> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.completeDelivery(orderId, paymentAmount);
    }
    const key = generateIdempotencyKey();
    const body: any = {};
    if (paymentAmount && Number(paymentAmount) > 0) {
      body.payment = {
        amount: paymentAmount,
        method: 'CASH',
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

  // Cuenta corriente
  async listCurrentAccounts(filters?: {
    search?: string;
    withDebt?: boolean;
  }): Promise<CurrentAccountList> {
    if (getDataSourceMode() === 'demo') {
      return mockCurrentAccounts.list(filters?.search, filters?.withDebt);
    }
    const params = new URLSearchParams({ size: '100' });
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.withDebt) params.set('withDebt', 'true');
    const res = await apiRequest<any>(`/current-accounts?${params.toString()}`);
    return {
      items: Array.isArray(res?.items) ? res.items.map(mapApiAccountSummary) : [],
      totalItems: Number(res?.totalItems ?? 0),
      totalPages: Number(res?.totalPages ?? 0),
      totalDebt: extractAmount(res?.totalDebt, '0.00'),
    };
  },

  async getCurrentAccount(commerceId: string): Promise<CurrentAccountSummary> {
    if (getDataSourceMode() === 'demo') {
      return mockCurrentAccounts.get(commerceId);
    }
    const res = await apiRequest<any>(`/current-accounts/${encodeURIComponent(commerceId)}`);
    return mapApiAccountSummary(res);
  },

  async listAccountMovements(
    commerceId: string,
    query: { page?: number; size?: number; kind?: AccountMovementKind; from?: string; to?: string } = {},
  ): Promise<CurrentAccountMovementPage> {
    const page = query.page ?? 0;
    const size = query.size ?? 20;
    if (getDataSourceMode() === 'demo') {
      return mockCurrentAccounts.movements(commerceId, page, size, query.kind);
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockCurrentAccounts.payment(commerceId, data.amount, data.method, data.notes);
    }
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
    if (getDataSourceMode() === 'demo') {
      return mockCurrentAccounts.adjustment(commerceId, data.amount, data.direction, data.reason);
    }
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
    if (getDataSourceMode() === 'demo') {
      const from = query?.from ? new Date(query.from) : undefined;
      const to = query?.to ? new Date(query.to) : undefined;
      return mockStore.getAccountingSummary(from || to ? { from, to } : undefined);
    }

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
    if (getDataSourceMode() === 'demo') {
      const from = query?.from ? new Date(query.from) : undefined;
      const to = query?.to ? new Date(query.to) : undefined;
      return mockStore.getAccountingMovements(from || to ? { from, to } : undefined);
    }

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
    if (getDataSourceMode() === 'demo') {
      const from = query?.from ? new Date(query.from) : undefined;
      const to = query?.to ? new Date(query.to) : undefined;
      return mockStore.getStockPurchases(from || to ? { from, to } : undefined);
    }

    const q = buildAccountingSearchParams(query);
    const res = await apiRequest<any[]>(`/accounting/stock-purchases${q}`);

    return (Array.isArray(res) ? res : []).map(mapApiStockPurchase);
  },

  async getStockPurchaseBatches(
    query?: AccountingFilterQuery,
  ): Promise<StockPurchaseBatch[]> {
    if (getDataSourceMode() === 'demo') {
      const from = query?.from ? new Date(query.from) : undefined;
      const to = query?.to ? new Date(query.to) : undefined;
      return mockStore.getStockPurchaseBatches(from || to ? { from, to } : undefined);
    }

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
    if (getDataSourceMode() === 'demo') {
      return mockStore.addStockPurchase(data);
    }

    const res = await apiRequest<any>('/accounting/stock-purchases', {
      method: 'POST',
      body: data,
    });
    return mapApiStockPurchase(res);
  },

  async createBulkStockPurchase(
    payload: CreateBulkStockPurchasePayload,
  ): Promise<StockPurchaseBatch> {
    if (getDataSourceMode() === 'demo') {
      return mockStore.createBulkStockPurchase(payload);
    }

    const res = await apiRequest<any>('/accounting/stock-purchases/bulk', {
      method: 'POST',
      body: payload,
    });
    return mapApiStockPurchaseBatch(res);
  },

  async downloadBillingPdf(query?: AccountingFilterQuery): Promise<void> {
    if (getDataSourceMode() === 'demo') {
      window.print();
      return;
    }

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
};
