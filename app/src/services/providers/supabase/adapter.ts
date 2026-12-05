import type {
  AuthService,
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
  WisdenDataService,
} from '../../contracts';
import { supabaseClient, supabaseIsConfigured } from './client';

const unavailable = 'The Wisden data service is not configured.';
const messageOf = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';
const failed = <T,>(error: string): ServiceResult<T> => ({ data: null, error });

export const supabaseAuthService: AuthService = {
  isConfigured: supabaseIsConfigured,

  async getSession() {
    if (!supabaseClient) return { signedIn: false, error: unavailable };
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      return { signedIn: Boolean(data.session), error: error?.message ?? null };
    } catch (error) {
      return { signedIn: false, error: messageOf(error) };
    }
  },

  onSessionChange(listener) {
    if (!supabaseClient) return () => undefined;
    const { data } = supabaseClient.auth.onAuthStateChange((_event, session) => listener(Boolean(session)));
    return () => data.subscription.unsubscribe();
  },

  async signIn(email, password) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async signUp(email, password) {
    if (!supabaseClient) return { hasSession: false, error: unavailable };
    try {
      const { data, error } = await supabaseClient.auth.signUp({ email, password });
      return { hasSession: Boolean(data.session), error: error?.message ?? null };
    } catch (error) {
      return { hasSession: false, error: messageOf(error) };
    }
  },

  async signOut() {
    if (!supabaseClient) return;
    try {
      await supabaseClient.auth.signOut();
    } catch {
      // Navigation remains usable when the provider is temporarily unreachable.
    }
  },
};

export const supabaseWisdenDataService: WisdenDataService = {
  async getCurrentBusinessId() {
    if (!supabaseClient) return failed(unavailable);
    try {
      const { data, error } = await supabaseClient.from('businesses').select('id').maybeSingle();
      return error ? failed(error.message) : { data: data?.id ?? null, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async bootstrapOwnerWorkspace(name) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { error } = await supabaseClient.rpc('bootstrap_owner_workspace', { p_business_name: name });
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async getDashboardSummary(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const [ordersResult, paymentsResult, receiptsResult] = await Promise.all([
        supabaseClient.from('orders').select('id,order_number,garment_name,status,due_date,agreed_price').eq('business_id', businessId).order('created_at', { ascending: false }),
        supabaseClient.from('payments').select('order_id,amount').eq('business_id', businessId),
        supabaseClient.from('purchase_receipts').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
      ]);
      const error = ordersResult.error ?? paymentsResult.error ?? receiptsResult.error;
      if (error) return failed(error.message);

      const orders = ordersResult.data ?? [];
      const paidByOrder = new Map<string, number>();
      for (const payment of paymentsResult.data ?? []) {
        paidByOrder.set(payment.order_id, (paidByOrder.get(payment.order_id) ?? 0) + Number(payment.amount));
      }
      const paymentDue = orders.reduce(
        (total, order) => total + Math.max(Number(order.agreed_price) - (paidByOrder.get(order.id) ?? 0), 0),
        0,
      );
      const data: DashboardSummary = {
        activeOrders: orders.filter((order) => !['delivered', 'cancelled'].includes(order.status)).length,
        fittingOrders: orders.filter((order) => order.status === 'fitting').length,
        paymentDue,
        receipts: receiptsResult.count ?? 0,
        recentOrders: orders.slice(0, 4),
      };
      return { data, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async listCustomers(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const { data, error } = await supabaseClient.from('customers')
        .select('id,full_name,mobile,email,notes,created_at')
        .eq('business_id', businessId).is('archived_at', null).order('full_name');
      return error ? failed(error.message) : { data: (data ?? []) as Customer[], error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async createCustomer(businessId, customer: NewCustomer) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { error } = await supabaseClient.from('customers').insert({ business_id: businessId, ...customer });
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async listCatalogueItems(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const { data, error } = await supabaseClient.from('catalogue_items')
        .select('id,name,design_code,garment_type,description,price_without_lining,price_with_lining,pricing_type,service_price,price_unit')
        .eq('business_id', businessId).eq('is_active', true).order('garment_type').order('name');
      return error ? failed(error.message) : { data: (data ?? []) as CatalogueItem[], error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async updateCatalogueItem(businessId, itemId, changes: CatalogueItemUpdate) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { error } = await supabaseClient.from('catalogue_items').update(changes)
        .eq('business_id', businessId).eq('id', itemId);
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async listMeasurementProfiles(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const { data, error } = await supabaseClient.from('measurement_profiles')
        .select('id,name,garment_type').eq('business_id', businessId).eq('is_active', true).order('name');
      return error ? failed(error.message) : { data: (data ?? []) as MeasurementProfile[], error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async listMeasurementFields(businessId, profileIds) {
    if (!supabaseClient) return failed(unavailable);
    if (profileIds.length === 0) return { data: [], error: null };
    try {
      const { data, error } = await supabaseClient.from('measurement_profile_fields')
        .select('id,profile_id,field_key,label,unit,sort_order').eq('business_id', businessId)
        .in('profile_id', profileIds).order('sort_order');
      return error ? failed(error.message) : { data: (data ?? []) as MeasurementField[], error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async updateMeasurementField(businessId, fieldId, label, unit) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { error } = await supabaseClient.from('measurement_profile_fields').update({ label, unit })
        .eq('business_id', businessId).eq('id', fieldId);
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async listModuleRecords(module: ModuleKey, businessId: string | null) {
    if (!supabaseClient) return failed(unavailable);
    if (module !== 'settings' && !businessId) return failed('The owner workspace could not be found.');
    try {
      const result = module === 'settings'
        ? await supabaseClient.from('businesses').select('*').order('created_at', { ascending: false }).limit(100)
        : module === 'materials'
          ? await supabaseClient.from('purchase_receipts')
            .select('id,purchased_at,supplier_name,receipt_reference,notes,purchase_lines(id,quantity,unit,unit_rate,line_total,materials(name,variant))')
            .eq('business_id', businessId!).order('purchased_at', { ascending: false }).limit(100)
          : module === 'payments'
            ? await supabaseClient.from('payments').select('*').eq('business_id', businessId!).order('created_at', { ascending: false }).limit(100)
            : module === 'notifications'
              ? await supabaseClient.from('owner_notifications').select('*').eq('business_id', businessId!).order('created_at', { ascending: false }).limit(100)
              : await supabaseClient.from('orders').select('*').eq('business_id', businessId!).order('created_at', { ascending: false }).limit(100);
      return result.error
        ? failed(result.error.message)
        : { data: (result.data ?? []) as unknown as ModuleRecord[], error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },
};
