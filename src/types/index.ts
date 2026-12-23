export type AppProfile = 'ADMIN' | 'COMMERCE' | 'DRIVER';

export type AppWorkspace = 'ADMIN' | 'SALES' | 'COMMERCE' | 'DRIVER';

export type ProductUnit = 'UNIT' | 'PACK' | 'BOX';

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD';

export type OrderPaymentMethod = PaymentMethod | 'CURRENT_ACCOUNT';

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export type DeliveryMode = 'PICKUP' | 'DELIVERY';

export type CommerceStatus = 'ACTIVE' | 'INACTIVE';

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';

export type VehicleStatus = 'AVAILABLE' | 'IN_DELIVERY';

export type DeliveryTripStatus =
  | 'LOADING'
  | 'IN_TRANSIT'
  | 'COMPLETED'
  | 'CANCELLED';

export type DeliveryTripStopStatus = 'PENDING' | 'DELIVERED' | 'FAILED';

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

export type OrderActiveTripRef = {
  id: string;
  number: string;
  status: DeliveryTripStatus;
  vehicleId: string | null;
  vehicleName: string | null;
  driverId: string | null;
  driverName: string | null;
};

export type OrderHistoryEvent = {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  userId: string;
  note: string | null;
  createdAt: string;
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
  paymentMethod?: OrderPaymentMethod | null;
  observations?: string | null;
  delivery: DeliverySnapshot;
  shippingCost?: string;
  activeTrip?: OrderActiveTripRef | null;
  history?: OrderHistoryEvent[];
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
  paymentMethod: OrderPaymentMethod;
  delivery: DeliverySnapshot;
  items: { productId: string; quantity: number }[];
};

export type UpdateOrderAdminInput = {
  items?: { productId: string; quantity: number }[];
  paymentMethod?: OrderPaymentMethod;
  delivery?: DeliverySnapshot;
  notes?: string | null;
  reason?: string;
};

export type SessionProfileMeta = {
  id: string;
  code: string;
  name: string;
  baseRole: AppProfile;
  isSystem: boolean;
  version: number;
};

export type SessionUser = {
  userId: string;
  email: string;
  displayName: string;
  profile: AppProfile;
  commerceId?: string | null;
  profileMeta?: SessionProfileMeta;
  actions?: string[];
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

// Vehículos, Repartidores, Viajes y Stock en Transporte
export type Vehicle = {
  id: string;
  name: string;
  plate: string | null;
  notes: string | null;
  status: VehicleStatus;
  active: boolean;
  activeTrip: {
    id: string;
    number: string;
    status: string;
  } | null;
  createdAt: string;
  updatedAt: string;
};

export type DriverUser = {
  id: string;
  displayName: string;
  email: string;
  activeTrip: {
    id: string;
    number: string;
    status: string;
  } | null;
  createdAt: string;
};

export type DriverCredentials = {
  email: string;
  password: string;
  displayName: string;
  created: boolean;
};

export type DeleteDriverResult = {
  id: string;
  displayName: string;
  email: string;
  mode: 'HARD_DELETE' | 'SOFT_DELETE';
  deleted: boolean;
  archived: boolean;
  message: string;
};

export type TripLoadStockItem = {
  productId: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  loadedQuantity: number;
  deliveredQuantity: number;
  onVehicleQuantity: number;
  returnedQuantity: number;
  ordersCount: number;
  checked: boolean;
  checkedAt: string | null;
};

export type TripStop = {
  id: string;
  stopNumber: number;
  status: DeliveryTripStopStatus;
  failureReason: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  commerceId: string;
  commerceName: string;
  address: string | null;
  city: string | null;
  references: string | null;
  phone: string | null;
  recipient: string | null;
  latitude: number | null;
  longitude: number | null;
  total: string;
  paidAmount: string;
  toCollect: string;
  paymentMethod: PaymentMethod | 'CURRENT_ACCOUNT' | null;
  paymentStatus: PaymentStatus;
  itemsCount: number;
};

export type DeliveryTripSummary = {
  id: string;
  number: string;
  status: DeliveryTripStatus;
  vehicle: {
    id: string;
    name: string;
    plate: string | null;
    status: VehicleStatus;
  } | null;
  vehicleLabel: string | null;
  driver: {
    id: string;
    displayName: string;
    email: string;
  } | null;
  driverName: string | null;
  notes: string | null;
  dispatchedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  counts: {
    totalStops: number;
    pendingStops: number;
    deliveredStops: number;
    failedStops: number;
    totalUnitsLoaded: number;
    unitsOnVehicle: number;
    unitsDelivered: number;
    unitsReturned: number;
  };
  totals: {
    totalAmount: string;
    totalToCollect: string;
    collectedDuringTrip: string;
    collectedByMethod: {
      CASH: string;
      TRANSFER: string;
      CARD: string;
      CURRENT_ACCOUNT: string;
    };
  };
};

export type DeliveryTripDetail = DeliveryTripSummary & {
  loadItems: TripLoadStockItem[];
  stops: TripStop[];
};

export type DeliveryTripPage = {
  items: DeliveryTripSummary[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export type StockInTransitSummary = {
  activeTripsCount: number;
  totalUnitsOnVehicles: number;
  totalUnitsReturning: number;
  byTransport: {
    tripId: string;
    tripNumber: string;
    status: DeliveryTripStatus;
    vehicleId: string | null;
    vehicleName: string | null;
    vehiclePlate: string | null;
    driverId: string | null;
    driverName: string | null;
    pendingStops: number;
    failedStops: number;
    unitsOnVehicle: number;
    unitsReturning: number;
    products: {
      productId: string;
      sku: string;
      name: string;
      unit: ProductUnit;
      onVehicleQuantity: number;
      returnedQuantity: number;
    }[];
  }[];
  byProduct: {
    productId: string;
    sku: string;
    name: string;
    unit: ProductUnit;
    warehouseStock: number;
    totalOnVehicles: number;
    totalReturning: number;
    trips: {
      tripId: string;
      tripNumber: string;
      vehicleName: string | null;
      driverName: string | null;
      onVehicleQuantity: number;
      returnedQuantity: number;
    }[];
  }[];
};

export type CreateTripPayload = {
  orderIds: string[];
  vehicleId?: string;
  vehicleLabel?: string;
  driverId?: string;
  driverName?: string;
  notes?: string;
  departImmediately?: boolean;
};

export type AssignTripPayload = {
  vehicleId?: string | null;
  vehicleLabel?: string | null;
  driverId?: string | null;
  driverName?: string | null;
};

// --- Perfiles flexibles, acciones y usuarios (Access Control) ---

export type ActionGroup =
  | 'PRODUCTS'
  | 'CATEGORIES'
  | 'COMMERCES'
  | 'ORDERS'
  | 'PAYMENTS'
  | 'CURRENT_ACCOUNT'
  | 'DELIVERY'
  | 'ACCOUNTING'
  | 'ACCESS_CONTROL';

export type ActionDefinition = {
  code: string;
  group: ActionGroup;
  groupLabel: string;
  label: string;
  description: string;
  allowedBaseRoles: AppProfile[];
  requires: string[];
  sensitive: boolean;
};

export type ActionGroupCatalog = {
  group: ActionGroup;
  label: string;
  actions: ActionDefinition[];
};

export type ActionsCatalogResponse = {
  total: number;
  groups: ActionGroupCatalog[];
  actions: ActionDefinition[];
};

export type AccessProfileView = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  baseRole: AppProfile;
  isSystem: boolean;
  active: boolean;
  version: number;
  actions: string[];
  usersCount: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateProfilePayload = {
  name: string;
  description?: string;
  baseRole: AppProfile;
  actions: string[];
};

export type UpdateProfilePayload = {
  name?: string;
  description?: string | null;
  active?: boolean;
  actions?: string[];
};

export type CloneProfilePayload = {
  name: string;
  description?: string;
};

export type PermissionOverrideEffect = 'GRANT' | 'DENY';

export type UserActionOverride = {
  actionCode: string;
  effect: PermissionOverrideEffect;
};

export type ManagedUser = {
  id: string;
  email: string;
  displayName: string;
  role: AppProfile;
  active: boolean;
  deletedAt: string | null;
  commerceId: string | null;
  commerceName: string | null;
  profile: {
    id: string;
    code: string;
    name: string;
    baseRole: AppProfile;
    isSystem: boolean;
    active: boolean;
    version: number;
  } | null;
  actionOverrides: UserActionOverride[];
  effectiveActions: string[];
  createdAt: string;
  updatedAt: string;
};

export type ManagedUserPage = {
  items: ManagedUser[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export type CreateUserPayload = {
  displayName: string;
  email: string;
  password?: string;
  profileId: string;
  commerceId?: string | null;
  active?: boolean;
  actionOverrides?: UserActionOverride[];
};

export type UpdateUserPayload = {
  displayName?: string;
  email?: string;
  password?: string;
  profileId?: string;
  commerceId?: string | null;
  active?: boolean;
  actionOverrides?: UserActionOverride[];
};

export type IssuedUserCredentials = {
  email: string;
  password: string;
  displayName: string;
  created: boolean;
};

export type DeleteUserResult = {
  id: string;
  displayName: string;
  email: string;
  mode: 'HARD_DELETE' | 'SOFT_DELETE';
  deleted: boolean;
  archived: boolean;
  message: string;
};

export type SecurityAuditEntry = {
  id: string;
  eventType: string;
  targetType: string;
  targetId: string;
  payload: unknown;
  createdAt: string;
  actor: {
    id: string;
    displayName: string;
    email: string;
  };
};

export type SecurityAuditPage = {
  items: SecurityAuditEntry[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

// ==========================================
// Configuración de la Distribuidora Propia
// ==========================================
export type CompanySettings = {
  tradeName: string;
  businessName: string;
  tagline: string;
  taxId: string;
  taxCondition: string;
  grossIncomeTax: string;
  activityStartDate: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  businessHours: string;
  receiptTitle: string;
  receiptFooterNote: string;
  bankName: string;
  bankAccountHolder: string;
  bankCbuCvu: string;
  bankAlias: string;
  updatedAt: string | null;
};

export type UpdateCompanySettingsPayload = Partial<Omit<CompanySettings, 'updatedAt'>>;
