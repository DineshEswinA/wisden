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

export type DashboardOrder = {
  id: string;
  order_number: number;
  garment_name: string;
  status: string;
  due_date: string | null;
  agreed_price: number;
};

export type DashboardSummary = {
  activeOrders: number;
  fittingOrders: number;
  paymentDue: number;
  receipts: number;
  recentOrders: DashboardOrder[];
};

export type ModuleKey = 'orders' | 'materials' | 'payments' | 'reports' | 'notifications' | 'settings';
export type ModuleRecord = Record<string, unknown>;

export interface AuthService {
  readonly isConfigured: boolean;
  getSession(): Promise<{ signedIn: boolean; error: string | null }>;
  onSessionChange(listener: (signedIn: boolean) => void): () => void;
  signIn(email: string, password: string): Promise<{ error: string | null }>;
  signUp(email: string, password: string): Promise<{ hasSession: boolean; error: string | null }>;
  signOut(): Promise<void>;
}

export interface WisdenDataService {
  getCurrentBusinessId(): Promise<ServiceResult<string>>;
  bootstrapOwnerWorkspace(name: string): Promise<{ error: string | null }>;
  getDashboardSummary(businessId: string): Promise<ServiceResult<DashboardSummary>>;
  listCustomers(businessId: string): Promise<ServiceResult<Customer[]>>;
  createCustomer(businessId: string, customer: NewCustomer): Promise<{ error: string | null }>;
  listCatalogueItems(businessId: string): Promise<ServiceResult<CatalogueItem[]>>;
  updateCatalogueItem(businessId: string, itemId: string, changes: CatalogueItemUpdate): Promise<{ error: string | null }>;
  listMeasurementProfiles(businessId: string): Promise<ServiceResult<MeasurementProfile[]>>;
  listMeasurementFields(businessId: string, profileIds: string[]): Promise<ServiceResult<MeasurementField[]>>;
  updateMeasurementField(businessId: string, fieldId: string, label: string, unit: string): Promise<{ error: string | null }>;
  listModuleRecords(module: ModuleKey, businessId: string | null): Promise<ServiceResult<ModuleRecord[]>>;
}
