export type AppProfile = 'ADMIN' | 'COMMERCE';

export type ProductUnit = 'UNIT' | 'PACK' | 'BOX';

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD';

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export type DeliveryMode = 'PICKUP' | 'DELIVERY';

export type CommerceStatus = 'ACTIVE' | 'INACTIVE';

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'DELIVERED'
  | 'CANCELLED';

export type Category = {
  id: string;
  name: string;
  productIds?: string[];
  productCount?: number;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  categoryIds?: string[];
  categories?: { id: string; name: string }[];
  brand: string;
  unit: ProductUnit;
  presentation: string;
  price: string;
  costPrice?: string;
  availableStock: number;
  minStock?: number;
  imageUrl?: string;
  imageColor: string;
  active: boolean;
  isVisible: boolean;
};

export type ProductVisibilityFilter = 'all' | 'visible' | 'hidden';
export type ProductStockStatusFilter =
  | 'all'
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock';

export type ProductsPageMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  counts?: {
    all: number;
    visible: number;
    hidden: number;
  };
};

export type PaginatedProductsResponse = {
  data: Product[];
  meta: ProductsPageMeta;
};

export type DeleteProductResponse = {
  id: string;
  sku: string;
  name: string;
  mode: 'HARD_DELETE' | 'SOFT_DELETE';
  deleted: boolean;
  archived: boolean;
  message: string;
};

export type BulkProductAction = 'HIDE' | 'SHOW' | 'DELETE';

export type BulkProductActionResponse = {
  action: BulkProductAction;
  requestedCount: number;
  affectedCount: number;
  hardDeletedCount: number;
  softDeletedCount: number;
  hardDeletedIds: string[];
  softDeletedIds: string[];
  notFoundIds: string[];
  message: string;
};

export type CommerceBranch = {
  id: string;
  commerceId: string;
  name: string;
  address: string;
  phone: string;
};

export type Commerce = {
  id: string;
  businessName: string;
  tradeName: string;
  taxId: string;
  status: CommerceStatus;
  email: string;
  phone: string;
  address: string;
  city: string;
  tags: string[];
  creditLimit: string;
  balance?: string;
  balanceAvailable?: boolean;
  branches?: CommerceBranch[];
};

export type OrderItem = {
  productId: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
};

export type DeliverySnapshot = {
  mode: DeliveryMode;
  recipient?: string;
  phone?: string;
  address?: string;
  city?: string;
  references?: string;
  latitude?: number | null;
  longitude?: number | null;
};

export type Order = {
  id: string;
  orderNumber?: string;
  commerceId: string;
  commerceName: string;
  status: OrderStatus;
  createdAt: string;
  items: OrderItem[];
  total: string;
  paidAmount: string;
  paymentMethod?: PaymentMethod | null;
  observations?: string | null;
  delivery: DeliverySnapshot;
  shippingCost?: string;
};

export type LoadItem = {
  productId: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  totalQuantity: number;
  ordersCount: number;
};

export type DeliveryStop = {
  stopNumber: number;
  orderId: string;
  orderNumber: string;
  commerceId: string;
  commerceName: string;
  address: string | null;
  city: string | null;
  references: string | null;
  phone: string | null;
  recipient: string | null;
  latitude: number | null;
  longitude: number | null;
  total: { amount: string; formatted: string };
  toCollect: { amount: string; formatted: string };
  paymentMethod: PaymentMethod | null;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  itemsCount: number;
};

export type RouteManifest = {
  summary: {
    totalOrders: number;
    totalUnits: number;
    totalAmount: { amount: string; formatted: string };
    totalToCollect: { amount: string; formatted: string };
  };
  loadItems: LoadItem[];
  stops: DeliveryStop[];
};

export type StockPurchase = {
  id: string;
  batchId?: string | null;
  productId: string;
  productName: string;
  productSku: string;
  quantity: number;
  unitCost: string;
  totalCost: string;
  supplierName?: string | null;
  notes?: string | null;
  createdAt: string;
};

export type StockPurchaseBatch = {
  id: string;
  number: number;
  supplierName?: string | null;
  invoiceNumber?: string | null;
  notes?: string | null;
  totalCost: string;
  createdAt: string;
  items: StockPurchase[];
};

export type InlineNewProductInput = {
  name: string;
  sku?: string;
  categoryId: string;
  brand: string;
  unit: ProductUnit;
  presentation: string;
  price: string;
  active?: boolean;
};

export type BulkPurchaseItemInput = {
  productId?: string;
  newProduct?: InlineNewProductInput;
  quantity: number;
  unitCost: string;
};

export type CreateBulkStockPurchasePayload = {
  supplierName?: string;
  invoiceNumber?: string;
  notes?: string;
  items: BulkPurchaseItemInput[];
};

export type CashflowBreakdownItem = {
  periodKey: string;
  totalIncomes: string;
  incomesCount: number;
  totalExpenses: string;
  expensesCount: number;
  netBalance: string;
};

export type IncomesByMethod = {
  CASH: string;
  TRANSFER: string;
  CARD: string;
};

export type FinancialSummary = {
  period: { from: string | null; to: string | null; label?: string };
  totalIncomes: string;
  incomesCount: number;
  incomesByMethod?: IncomesByMethod;
  totalExpenses: string;
  expensesCount: number;
  netBalance: string;
  outstandingReceivables: string;
  breakdown?: CashflowBreakdownItem[];
};

export type AccountingFilterQuery = {
  date?: string;
  month?: string;
  from?: string;
  to?: string;
  period?: string;
  groupBy?: 'DAY' | 'MONTH';
  type?: 'INCOME' | 'EXPENSE' | 'ALL';
};

export type ProductExcelRowError = {
  rowNumber: number;
  sku?: string;
  message: string;
};

export type ProductExcelImportSummary = {
  totalProcessed: number;
  createdCount: number;
  updatedCount: number;
  categoriesCreated: number;
  errors: ProductExcelRowError[];
};

export type MovementItem = {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  concept: string;
  amount: string;
  referenceId: string;
  entityName: string;
  method?: string;
  createdAt: string;
};

export type CreateOrderAdminInput = {
  commerceId: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  delivery: DeliverySnapshot;
  items: { productId: string; quantity: number }[];
};

export type SessionUser = {
  userId: string;
  email: string;
  displayName: string;
  profile: AppProfile;
  commerceId?: string | null;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

// Cuenta corriente
export type AccountMovementKind = 'SALE' | 'PAYMENT' | 'ADJUSTMENT';

export type AccountStatus = 'DEBT' | 'CLEAR' | 'CREDIT_BALANCE';

export type CurrentAccountSummary = {
  commerceId: string;
  tradeName: string;
  businessName: string;
  commerceStatus: CommerceStatus;
  /** > 0 el comercio debe; < 0 saldo a favor. */
  balance: string;
  creditLimit: string;
  /** null cuando el comercio no tiene límite configurado. */
  availableCredit: string | null;
  status: AccountStatus;
  overLimit: boolean;
  lastMovementAt: string | null;
};

export type CurrentAccountList = {
  items: CurrentAccountSummary[];
  totalItems: number;
  totalPages: number;
  totalDebt: string;
};

export type CurrentAccountMovement = {
  id: string;
  commerceId: string;
  date: string;
  kind: AccountMovementKind;
  type: 'DEBIT' | 'CREDIT';
  /** Importe siempre positivo; el signo lo da type. */
  amount: string;
  balanceAfter: string;
  description: string;
  notes: string | null;
  orderId: string | null;
  orderNumber: string | null;
  method: PaymentMethod | null;
  createdByName: string;
};

export type CurrentAccountMovementPage = {
  items: CurrentAccountMovement[];
  page: number;
  totalItems: number;
  totalPages: number;
};
