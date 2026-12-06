export type ServiceResult<T> = {
  data: T | null;
  error: string | null;
};

export type Customer = {
  id: string;
  full_name: string;
  mobile: string | null;
  email: string | null;
  notes: string | null;
  created_at: string;
};

export type CustomerOrderSummary = {
  id: string;
  order_number: number;
  garment_name: string;
  with_lining: boolean | null;
  status: string;
  due_date: string | null;
  order_date: string;
  agreed_price: number;
  paid_amount: number;
  balance_due: number;
};

export type CustomerPaymentSummary = {
  id: string;
  order_number: number;
  amount: number;
  method: string | null;
  paid_at: string;
  notes: string | null;
};

export type CustomerDirectoryProfile = Customer & {
  orders: CustomerOrderSummary[];
  payments: CustomerPaymentSummary[];
  outstanding_balance: number;
};

export type MaterialStockRow = {
  key: string;
  material_id: string;
  name: string;
  variant: string;
  unit: string;
  customer_supplied: boolean;
  order_id: string | null;
  order_number: number | null;
  received: number;
  used: number;
  available: number;
};

export type MaterialReceiptLine = {
  id: string;
  name: string;
  variant: string;
  quantity: number;
  unit: string;
  unit_rate: number;
  line_total: number;
  customer_supplied: boolean;
  order_number: number | null;
};

export type MaterialReceipt = {
  id: string;
  purchased_at: string;
  supplier_name: string | null;
  receipt_reference: string | null;
  notes: string | null;
  total: number;
  lines: MaterialReceiptLine[];
};

export type NewMaterialReceipt = {
  purchased_at: string;
  supplier_name: string | null;
  receipt_reference: string | null;
  notes: string | null;
  lines: {
    name: string;
    variant: string;
    quantity: number;
    unit: string;
    unit_rate: number;
    customer_supplied: boolean;
    order_id: string | null;
  }[];
};

export type NewMaterialUsage = {
  material_id: string;
  unit: string;
  quantity: number;
  order_id: string | null;
  notes: string | null;
};

export type NewCustomer = {
  full_name: string;
  mobile: string | null;
  email: string | null;
  notes: string | null;
};

export type CatalogueItem = {
  id: string;
  name: string;
  design_code: string | null;
  garment_type: string | null;
  description: string | null;
  price_without_lining: number | null;
  price_with_lining: number | null;
  pricing_type: string;
  service_price: number | null;
  price_unit: string | null;
};

export type CatalogueItemUpdate = Partial<Omit<CatalogueItem, 'id'>>;
export type NewCatalogueItem = Omit<CatalogueItem, 'id'>;
export type CatalogueMedia = {
  id: string;
  catalogue_item_id: string;
  storage_path: string;
  url: string;
  alt_text: string | null;
  sort_order: number;
  is_cover: boolean;
};
export type CataloguePhotoUpload = { uri: string; file_name: string; mime_type: string; size: number | null };

export type MeasurementProfile = {
  id: string;
  name: string;
  garment_type: string;
};

export type MeasurementField = {
  id: string;
  profile_id: string;
  field_key: string;
  label: string;
  unit: string;
  sort_order: number;
};

export type NewMeasurementProfile = {
  name: string;
  garment_type: string;
  fields: { field_key: string; label: string; unit: string; sort_order: number }[];
};

export type NewMeasurementRecord = {
  customer_id: string;
  profile_id: string;
  recorded_at: string;
  notes: string | null;
  values: { field_id: string; value: number }[];
};

export type DashboardOrder = {
  id: string;
  order_number: number;
  customer_name: string;
  garment_name: string;
  with_lining: boolean | null;
  status: string;
  due_date: string | null;
  agreed_price: number;
  balance_due: number;
};

export type DashboardMaterial = {
  id: string;
  name: string;
  variant: string;
  unit: string;
  available: number;
  latest_rate: number | null;
};

export type DashboardSummary = {
  activeOrders: number;
  dueThisWeek: number;
  readyForPickup: number;
  stitchingOrders: number;
  fittingsDueToday: number;
  paymentDue: number;
  openBalanceOrders: number;
  recentOrders: DashboardOrder[];
  materialStock: DashboardMaterial[];
};

export type OrderStatus = 'new' | 'measuring' | 'cutting' | 'stitching' | 'fitting' | 'ready' | 'delivered' | 'cancelled';

export type OwnerOrder = {
  id: string;
  order_number: number;
  customer_name: string;
  garment_name: string;
  with_lining: boolean | null;
  status: OrderStatus;
  order_date: string;
  due_date: string | null;
  agreed_price: number;
  paid_amount: number;
  balance_due: number;
  measurement_record_id: string | null;
};

export type PaymentEntry = {
  id: string;
  order_id: string;
  order_number: number;
  customer_name: string;
  amount: number;
  method: string | null;
  reference: string | null;
  notes: string | null;
  paid_at: string;
  agreed_price: number;
  balance_due: number;
};

export type PaymentOverview = {
  entries: PaymentEntry[];
  orders: OwnerOrder[];
  collected_30_days: number;
  payment_count_30_days: number;
  outstanding_balance: number;
  open_order_count: number;
  overdue_balance: number;
  overdue_order_count: number;
};

export type ReportPeriod = 'last_30_days' | 'this_quarter';
export type ReportStatusCount = { key: 'delivered' | 'in_progress' | 'ready' | 'fitting'; label: string; count: number };
export type ReportsSummary = {
  orderStatuses: ReportStatusCount[];
  collectedAmount: number;
  outstandingBalance: number;
  materialReceiptsCount: number;
};

export type BusinessPreferences = {
  id: string;
  name: string;
  currency_code: string;
  timezone: string;
};

export type BusinessPreferencesUpdate = Pick<BusinessPreferences, 'name' | 'currency_code' | 'timezone'>;

export type ModuleKey = 'orders' | 'materials' | 'payments' | 'reports' | 'notifications' | 'settings';
export type ModuleRecord = Record<string, unknown>;

export interface AuthService {
  readonly isConfigured: boolean;
  getSession(): Promise<{ signedIn: boolean; displayName: string | null; email: string | null; error: string | null }>;
  onSessionChange(listener: (signedIn: boolean) => void): () => void;
  signIn(email: string, password: string): Promise<{ error: string | null }>;
  signUp(email: string, password: string): Promise<{ hasSession: boolean; error: string | null }>;
  updateDisplayName(name: string): Promise<{ error: string | null }>;
  signOut(): Promise<void>;
}

export interface WisdenDataService {
  getCurrentBusinessId(): Promise<ServiceResult<string>>;
  bootstrapOwnerWorkspace(name: string): Promise<{ error: string | null }>;
  getDashboardSummary(businessId: string): Promise<ServiceResult<DashboardSummary>>;
  listOrders(businessId: string): Promise<ServiceResult<OwnerOrder[]>>;
  getPaymentOverview(businessId: string): Promise<ServiceResult<PaymentOverview>>;
  getReportsSummary(businessId: string, period: ReportPeriod): Promise<ServiceResult<ReportsSummary>>;
  recordPayment(businessId: string, payment: { order_id: string; amount: number; method: string; reference: string | null; notes: string | null; paid_at: string }): Promise<{ error: string | null }>;
  getBusinessPreferences(businessId: string): Promise<ServiceResult<BusinessPreferences>>;
  updateBusinessPreferences(businessId: string, preferences: BusinessPreferencesUpdate): Promise<{ error: string | null }>;
  updateOrderStatus(businessId: string, order: OwnerOrder, status: OrderStatus): Promise<{ updated: boolean; error: string | null }>;
  listCustomers(businessId: string): Promise<ServiceResult<Customer[]>>;
  listCustomerProfiles(businessId: string): Promise<ServiceResult<CustomerDirectoryProfile[]>>;
  createCustomer(businessId: string, customer: NewCustomer): Promise<{ error: string | null }>;
  listCatalogueItems(businessId: string): Promise<ServiceResult<CatalogueItem[]>>;
  createCatalogueItem(businessId: string, item: NewCatalogueItem): Promise<{ error: string | null }>;
  updateCatalogueItem(businessId: string, itemId: string, changes: CatalogueItemUpdate): Promise<{ error: string | null }>;
  listCatalogueMedia(businessId: string, itemIds: string[]): Promise<ServiceResult<CatalogueMedia[]>>;
  uploadCataloguePhoto(businessId: string, itemId: string, photo: CataloguePhotoUpload): Promise<ServiceResult<CatalogueMedia>>;
  setCataloguePhotoCover(businessId: string, mediaId: string): Promise<{ error: string | null }>;
  deleteCataloguePhoto(businessId: string, mediaId: string): Promise<{ error: string | null }>;
  listMaterialStock(businessId: string): Promise<ServiceResult<MaterialStockRow[]>>;
  listMaterialReceipts(businessId: string): Promise<ServiceResult<MaterialReceipt[]>>;
  recordMaterialReceipt(businessId: string, receipt: NewMaterialReceipt): Promise<{ error: string | null }>;
  recordMaterialUsage(businessId: string, usage: NewMaterialUsage): Promise<{ error: string | null }>;
  listMeasurementProfiles(businessId: string): Promise<ServiceResult<MeasurementProfile[]>>;
  listMeasurementFields(businessId: string, profileIds: string[]): Promise<ServiceResult<MeasurementField[]>>;
  updateMeasurementField(businessId: string, fieldId: string, label: string, unit: string): Promise<{ error: string | null }>;
  ensureStarterMeasurementProfiles(businessId: string): Promise<{ error: string | null }>;
  createMeasurementProfile(businessId: string, profile: NewMeasurementProfile): Promise<ServiceResult<MeasurementProfile>>;
  recordMeasurements(businessId: string, record: NewMeasurementRecord): Promise<{ error: string | null }>;
  listModuleRecords(module: ModuleKey, businessId: string | null): Promise<ServiceResult<ModuleRecord[]>>;
}
