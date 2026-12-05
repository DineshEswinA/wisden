import { supabaseAuthService, supabaseWisdenDataService } from './providers/supabase/adapter';

// Screens and hooks depend on these provider-neutral contracts. A future backend
// can replace this binding without moving query logic into UI code.
export const authService = supabaseAuthService;
export const wisdenDataService = supabaseWisdenDataService;

export type {
  CatalogueItem,
  CatalogueItemUpdate,
  Customer,
  DashboardSummary,
  MeasurementField,
  MeasurementProfile,
  ModuleKey,
  ModuleRecord,
  NewCustomer,
  ServiceResult,
} from './contracts';
