import { supabaseAuthService, supabaseWisdenDataService } from './providers/supabase/adapter';

// Screens and hooks depend on these provider-neutral contracts. A future backend
// can replace this binding without moving query logic into UI code.
export const authService = supabaseAuthService;
export const wisdenDataService = supabaseWisdenDataService;

export type {
  CatalogueItem,
  CatalogueMedia,
  CataloguePhotoUpload,
  CatalogueItemUpdate,
  BusinessPreferences,
  BusinessPreferencesUpdate,
  NewCatalogueItem,
  Customer,
  CustomerDirectoryProfile,
  CustomerOrderSummary,
  CustomerPaymentSummary,
  DashboardMaterial,
  DashboardOrder,
  DashboardSummary,
  MeasurementField,
  MeasurementProfile,
  NewMeasurementProfile,
  NewMeasurementRecord,
  MaterialReceipt,
  MaterialReceiptLine,
  MaterialStockRow,
  ModuleKey,
  ModuleRecord,
  NewMaterialReceipt,
  NewMaterialUsage,
  NewCustomer,
  OrderStatus,
  OwnerOrder,
  PaymentEntry,
  PaymentOverview,
  ReportPeriod,
  ReportStatusCount,
  ReportsSummary,
  ServiceResult,
} from './contracts';
