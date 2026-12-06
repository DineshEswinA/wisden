import type {
  AuthService,
  BusinessPreferences,
  BusinessPreferencesUpdate,
  CatalogueItem,
  CatalogueItemUpdate,
  CatalogueMedia,
  CataloguePhotoUpload,
  NewCatalogueItem,
  Customer,
  CustomerDirectoryProfile,
  DashboardSummary,
  MeasurementField,
  MeasurementProfile,
  NewMeasurementProfile,
  NewMeasurementRecord,
  MaterialReceipt,
  MaterialStockRow,
  NewMaterialReceipt,
  NewMaterialUsage,
  ModuleKey,
  ModuleRecord,
  NewCustomer,
  OrderStatus,
  OwnerOrder,
  PaymentEntry,
  ReportPeriod,
  ReportsSummary,
  ServiceResult,
  WisdenDataService,
} from '../../contracts';
import { supabaseClient, supabaseIsConfigured } from './client';

const unavailable = 'The Wisden data service is not configured.';
const cataloguePhotoBucket = 'wisden';
const cataloguePhotoMaxBytes = 8 * 1024 * 1024;
const messageOf = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';
const failed = <T,>(error: string): ServiceResult<T> => ({ data: null, error });
const nameFromEmail = (email: string | undefined) => email?.split('@')[0].split(/[._-]+/).filter(Boolean).map((part) => `${part[0].toUpperCase()}${part.slice(1)}`).join(' ') ?? null;

export const supabaseAuthService: AuthService = {
  isConfigured: supabaseIsConfigured,

  async getSession() {
    if (!supabaseClient) return { signedIn: false, displayName: null, email: null, error: unavailable };
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      const user = data.session?.user;
      const metadata = user?.user_metadata as Record<string, unknown> | undefined;
      const metadataName = [metadata?.full_name, metadata?.name, metadata?.display_name].find((value): value is string => typeof value === 'string' && value.trim().length > 0);
      return { signedIn: Boolean(user), displayName: metadataName?.trim() ?? nameFromEmail(user?.email), email: user?.email ?? null, error: error?.message ?? null };
    } catch (error) {
      return { signedIn: false, displayName: null, email: null, error: messageOf(error) };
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

  async updateDisplayName(name) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { error } = await supabaseClient.auth.updateUser({ data: { full_name: name.trim() } });
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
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

  async getPaymentOverview(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const [ordersResult, paymentsResult, customersResult] = await Promise.all([
        supabaseClient.from('orders').select('id,order_number,customer_id,garment_name,with_lining,status,order_date,due_date,agreed_price,measurement_record_id').eq('business_id', businessId).order('created_at', { ascending: false }).limit(200),
        supabaseClient.from('payments').select('id,order_id,amount,method,reference,notes,paid_at').eq('business_id', businessId).order('paid_at', { ascending: false }).limit(500),
        supabaseClient.from('customers').select('id,full_name').eq('business_id', businessId),
      ]);
      const queryError = ordersResult.error ?? paymentsResult.error ?? customersResult.error;
      if (queryError) return failed(queryError.message);
      const customerNames = new Map((customersResult.data ?? []).map((customer) => [customer.id, customer.full_name]));
      const paidByOrder = new Map<string, number>();
      for (const payment of paymentsResult.data ?? []) paidByOrder.set(payment.order_id, (paidByOrder.get(payment.order_id) ?? 0) + Number(payment.amount));
      const validStatuses: OrderStatus[] = ['new', 'measuring', 'cutting', 'stitching', 'fitting', 'ready', 'delivered', 'cancelled'];
      const orders: OwnerOrder[] = (ordersResult.data ?? []).map((order) => {
        const agreedPrice = Number(order.agreed_price);
        const paidAmount = paidByOrder.get(order.id) ?? 0;
        return { id: order.id, order_number: order.order_number, customer_name: customerNames.get(order.customer_id) ?? 'Customer', garment_name: order.garment_name, with_lining: order.with_lining, status: validStatuses.includes(order.status as OrderStatus) ? order.status as OrderStatus : 'new', order_date: order.order_date, due_date: order.due_date, agreed_price: agreedPrice, paid_amount: paidAmount, balance_due: Math.max(0, agreedPrice - paidAmount), measurement_record_id: order.measurement_record_id };
      });
      const orderById = new Map(orders.map((order) => [order.id, order]));
      const entries: PaymentEntry[] = (paymentsResult.data ?? []).flatMap((payment) => {
        const order = orderById.get(payment.order_id);
        return order ? [{ id: payment.id, order_id: order.id, order_number: order.order_number, customer_name: order.customer_name, amount: Number(payment.amount), method: payment.method, reference: payment.reference, notes: payment.notes, paid_at: payment.paid_at, agreed_price: order.agreed_price, balance_due: order.balance_due }] : [];
      });
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      const since = new Date(); since.setDate(since.getDate() - 30);
      const recent = entries.filter((entry) => new Date(entry.paid_at) >= since);
      const openOrders = orders.filter((order) => order.balance_due > 0 && order.status !== 'cancelled');
      const overdue = openOrders.filter((order) => order.due_date && order.due_date < today);
      return { data: { entries, orders, collected_30_days: recent.reduce((sum, entry) => sum + entry.amount, 0), payment_count_30_days: recent.length, outstanding_balance: openOrders.reduce((sum, order) => sum + order.balance_due, 0), open_order_count: openOrders.length, overdue_balance: overdue.reduce((sum, order) => sum + order.balance_due, 0), overdue_order_count: overdue.length }, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async getReportsSummary(businessId: string, period: ReportPeriod) {
    if (!supabaseClient) return failed<ReportsSummary>(unavailable);
    try {
      const now = new Date();
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      if (period === 'last_30_days') start.setDate(start.getDate() - 29);
      else {
        start.setMonth(Math.floor(start.getMonth() / 3) * 3, 1);
      }
      const startDate = start.toISOString();
      const startDay = startDate.slice(0, 10);
      const [ordersResult, paymentsResult, receiptsResult] = await Promise.all([
        supabaseClient.from('orders').select('id,status,agreed_price').eq('business_id', businessId),
        supabaseClient.from('payments').select('order_id,amount,paid_at').eq('business_id', businessId),
        supabaseClient.from('purchase_receipts').select('id', { count: 'exact', head: true }).eq('business_id', businessId).gte('purchased_at', startDay),
      ]);
      const queryError = ordersResult.error ?? paymentsResult.error ?? receiptsResult.error;
      if (queryError) return failed<ReportsSummary>(queryError.message);

      const orders = ordersResult.data ?? [];
      const payments = paymentsResult.data ?? [];
      const paidByOrder = new Map<string, number>();
      for (const payment of payments) paidByOrder.set(payment.order_id, (paidByOrder.get(payment.order_id) ?? 0) + Number(payment.amount));
      const activeOrders = orders.filter((order) => order.status !== 'cancelled');
      const count = (statuses: string[]) => activeOrders.filter((order) => statuses.includes(order.status)).length;
      const orderStatuses: ReportsSummary['orderStatuses'] = [
        { key: 'delivered', label: 'Delivered', count: count(['delivered']) },
        { key: 'in_progress', label: 'In progress', count: count(['measuring', 'cutting', 'stitching']) },
        { key: 'ready', label: 'Ready for pickup', count: count(['ready']) },
        { key: 'fitting', label: 'Ready for fitting', count: count(['fitting']) },
      ];
      const collectedAmount = payments.reduce((total, payment) => new Date(payment.paid_at) >= start ? total + Number(payment.amount) : total, 0);
      const outstandingBalance = activeOrders.reduce((total, order) => total + Math.max(Number(order.agreed_price) - (paidByOrder.get(order.id) ?? 0), 0), 0);
      return { data: { orderStatuses, collectedAmount, outstandingBalance, materialReceiptsCount: receiptsResult.count ?? 0 }, error: null };
    } catch (error) {
      return failed<ReportsSummary>(messageOf(error));
    }
  },

  async recordPayment(businessId, payment) {
    if (!supabaseClient) return { error: unavailable };
    if (!Number.isFinite(payment.amount) || payment.amount <= 0) return { error: 'Enter a payment amount greater than zero.' };
    try {
      const [orderResult, paymentsResult] = await Promise.all([
        supabaseClient.from('orders').select('id,agreed_price,status').eq('business_id', businessId).eq('id', payment.order_id).maybeSingle(),
        supabaseClient.from('payments').select('amount').eq('business_id', businessId).eq('order_id', payment.order_id),
      ]);
      if (orderResult.error || paymentsResult.error) return { error: orderResult.error?.message ?? paymentsResult.error?.message ?? 'The order could not be checked.' };
      if (!orderResult.data) return { error: 'Choose an order from this workspace.' };
      if (orderResult.data.status === 'cancelled') return { error: 'Payments cannot be added to a cancelled order.' };
      const paid = (paymentsResult.data ?? []).reduce((sum, row) => sum + Number(row.amount), 0);
      const due = Math.max(0, Number(orderResult.data.agreed_price) - paid);
      if (payment.amount > due) return { error: `The payment is greater than the balance due (₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(due)}).` };
      const { error } = await supabaseClient.from('payments').insert({ business_id: businessId, ...payment });
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async getBusinessPreferences(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const { data, error } = await supabaseClient.from('businesses').select('id,name,currency_code,timezone').eq('id', businessId).maybeSingle();
      return error ? failed(error.message) : { data: data as BusinessPreferences | null, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async updateBusinessPreferences(businessId: string, preferences: BusinessPreferencesUpdate) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { data, error } = await supabaseClient.from('businesses').update(preferences).eq('id', businessId).select('id').maybeSingle();
      return { error: error?.message ?? (!data ? 'The workspace could not be updated.' : null) };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async getDashboardSummary(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const [ordersResult, paymentsResult, customersResult, materialsResult, movementsResult, purchaseLinesResult] = await Promise.all([
        supabaseClient.from('orders').select('id,order_number,customer_id,garment_name,with_lining,status,due_date,agreed_price').eq('business_id', businessId).order('created_at', { ascending: false }),
        supabaseClient.from('payments').select('order_id,amount').eq('business_id', businessId),
        supabaseClient.from('customers').select('id,full_name').eq('business_id', businessId),
        supabaseClient.from('materials').select('id,name,variant,default_unit').eq('business_id', businessId).eq('is_active', true),
        supabaseClient.from('inventory_movements').select('material_id,unit,quantity_delta').eq('business_id', businessId),
        supabaseClient.from('purchase_lines').select('material_id,unit,unit_rate,created_at').eq('business_id', businessId).order('created_at', { ascending: false }),
      ]);
      const error = ordersResult.error ?? paymentsResult.error ?? customersResult.error ?? materialsResult.error ?? movementsResult.error ?? purchaseLinesResult.error;
      if (error) return failed(error.message);

      const orders = ordersResult.data ?? [];
      const paidByOrder = new Map<string, number>();
      for (const payment of paymentsResult.data ?? []) {
        paidByOrder.set(payment.order_id, (paidByOrder.get(payment.order_id) ?? 0) + Number(payment.amount));
      }
      const customerNames = new Map((customersResult.data ?? []).map((customer) => [customer.id, customer.full_name]));
      const activeOrders = orders.filter((order) => !['delivered', 'cancelled'].includes(order.status));
      const orderRows = activeOrders.map((order) => ({
        ...order,
        customer_name: customerNames.get(order.customer_id) ?? 'Customer',
        balance_due: Math.max(Number(order.agreed_price) - (paidByOrder.get(order.id) ?? 0), 0),
      }));
      const paymentDue = orderRows.reduce((total, order) => total + order.balance_due, 0);
      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(new Date());
      const weekEndDate = new Date(`${today}T00:00:00.000Z`);
      weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 7);
      const weekEnd = weekEndDate.toISOString().slice(0, 10);
      const dueThisWeek = activeOrders.filter((order) => order.due_date && order.due_date >= today && order.due_date <= weekEnd).length;
      const inventory = new Map<string, number>();
      for (const movement of movementsResult.data ?? []) {
        const key = `${movement.material_id}:${movement.unit}`;
        inventory.set(key, (inventory.get(key) ?? 0) + Number(movement.quantity_delta));
      }
      const latestRate = new Map<string, number>();
      for (const line of purchaseLinesResult.data ?? []) {
        const key = `${line.material_id}:${line.unit}`;
        if (!latestRate.has(key)) latestRate.set(key, Number(line.unit_rate));
      }
      const materialStock = (materialsResult.data ?? []).flatMap((material) => {
        const matchingUnits = new Set((movementsResult.data ?? []).filter((row) => row.material_id === material.id).map((row) => row.unit));
        return [...matchingUnits].flatMap((unit) => {
          const key = `${material.id}:${unit}`;
          const available = inventory.get(key) ?? 0;
          return available > 0 ? [{
            id: `${material.id}:${unit}`,
            name: material.name,
            variant: material.variant,
            unit,
            available,
            latest_rate: latestRate.get(key) ?? null,
          }] : [];
        });
      }).sort((left, right) => left.name.localeCompare(right.name)).slice(0, 4);
      const data: DashboardSummary = {
        activeOrders: activeOrders.length,
        dueThisWeek,
        readyForPickup: activeOrders.filter((order) => order.status === 'ready').length,
        stitchingOrders: activeOrders.filter((order) => order.status === 'stitching').length,
        fittingsDueToday: activeOrders.filter((order) => order.status === 'fitting' && order.due_date === today).length,
        paymentDue,
        openBalanceOrders: orderRows.filter((order) => order.balance_due > 0).length,
        recentOrders: orderRows.sort((left, right) => (left.due_date ?? '9999-12-31').localeCompare(right.due_date ?? '9999-12-31')).slice(0, 5),
        materialStock,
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

  async listCustomerProfiles(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const [customersResult, ordersResult, paymentsResult] = await Promise.all([
        supabaseClient.from('customers').select('id,full_name,mobile,email,notes,created_at').eq('business_id', businessId).is('archived_at', null).order('full_name'),
        supabaseClient.from('orders').select('id,order_number,customer_id,garment_name,with_lining,status,due_date,order_date,agreed_price').eq('business_id', businessId).order('created_at', { ascending: false }),
        supabaseClient.from('payments').select('id,order_id,amount,method,paid_at,notes').eq('business_id', businessId).order('paid_at', { ascending: false }),
      ]);
      const queryError = customersResult.error ?? ordersResult.error ?? paymentsResult.error;
      if (queryError) return failed(queryError.message);
      const paymentsByOrder = new Map<string, { id: string; amount: number; method: string | null; paid_at: string; notes: string | null }[]>();
      for (const payment of paymentsResult.data ?? []) {
        const current = paymentsByOrder.get(payment.order_id) ?? [];
        current.push({ id: payment.id, amount: Number(payment.amount), method: payment.method, paid_at: payment.paid_at, notes: payment.notes });
        paymentsByOrder.set(payment.order_id, current);
      }
      const ordersByCustomer = new Map<string, CustomerDirectoryProfile['orders']>();
      const paymentsByCustomer = new Map<string, CustomerDirectoryProfile['payments']>();
      const outstandingByCustomer = new Map<string, number>();
      for (const order of ordersResult.data ?? []) {
        const orderPayments = paymentsByOrder.get(order.id) ?? [];
        const paidAmount = orderPayments.reduce((total, payment) => total + payment.amount, 0);
        const customerOrders = ordersByCustomer.get(order.customer_id) ?? [];
        customerOrders.push({
          id: order.id, order_number: order.order_number, garment_name: order.garment_name,
          with_lining: order.with_lining, status: order.status, due_date: order.due_date,
          order_date: order.order_date, agreed_price: Number(order.agreed_price), paid_amount: paidAmount,
          balance_due: Math.max(0, Number(order.agreed_price) - paidAmount),
        });
        ordersByCustomer.set(order.customer_id, customerOrders);
        outstandingByCustomer.set(order.customer_id, (outstandingByCustomer.get(order.customer_id) ?? 0) + Math.max(0, Number(order.agreed_price) - paidAmount));
        const customerPayments = paymentsByCustomer.get(order.customer_id) ?? [];
        for (const payment of orderPayments) customerPayments.push({ ...payment, order_number: order.order_number });
        paymentsByCustomer.set(order.customer_id, customerPayments);
      }
      const profiles: CustomerDirectoryProfile[] = (customersResult.data ?? []).map((customer) => ({
        ...customer,
        orders: ordersByCustomer.get(customer.id) ?? [],
        payments: (paymentsByCustomer.get(customer.id) ?? []).sort((left, right) => right.paid_at.localeCompare(left.paid_at)),
        outstanding_balance: outstandingByCustomer.get(customer.id) ?? 0,
      }));
      return { data: profiles, error: null };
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

  async createCatalogueItem(businessId, item: NewCatalogueItem) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { error } = await supabaseClient.from('catalogue_items').insert({ business_id: businessId, ...item });
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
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

  async listCatalogueMedia(businessId, itemIds) {
    if (!supabaseClient) return failed<CatalogueMedia[]>(unavailable);
    if (!itemIds.length) return { data: [], error: null };
    try {
      const { data, error } = await supabaseClient.from('catalogue_media').select('id,catalogue_item_id,storage_path,alt_text,sort_order,is_cover').eq('business_id', businessId).in('catalogue_item_id', itemIds).order('sort_order');
      if (error) return failed(error.message);
      const media = await Promise.all((data ?? []).map(async (row) => {
        const { data: signed, error: signedError } = await supabaseClient!.storage.from(cataloguePhotoBucket).createSignedUrl(row.storage_path, 60 * 60);
        if (signedError || !signed) throw new Error(signedError?.message ?? 'A catalogue photo could not be opened.');
        return { ...row, url: signed.signedUrl } as CatalogueMedia;
      }));
      return { data: media, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async uploadCataloguePhoto(businessId, itemId, photo: CataloguePhotoUpload) {
    if (!supabaseClient) return failed<CatalogueMedia>(unavailable);
    const allowedTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    const extension = allowedTypes[photo.mime_type.toLowerCase()];
    if (!extension) return failed('Choose a JPEG, PNG, or WebP image.');
    if (photo.size != null && photo.size > cataloguePhotoMaxBytes) return failed('Each catalogue image must be 8 MB or smaller.');
    try {
      const response = await fetch(photo.uri);
      if (!response.ok) return failed('The selected image could not be read from this device.');
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > cataloguePhotoMaxBytes) return failed('Each catalogue image must be 8 MB or smaller.');
      const fileName = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
      const storagePath = `${businessId}/${itemId}/${fileName}`;
      const { error: uploadError } = await supabaseClient.storage.from(cataloguePhotoBucket).upload(storagePath, bytes, { contentType: photo.mime_type, cacheControl: '3600', upsert: false });
      if (uploadError) return failed(uploadError.message);
      const { data: existing, error: existingError } = await supabaseClient.from('catalogue_media').select('id,sort_order').eq('business_id', businessId).eq('catalogue_item_id', itemId).order('sort_order', { ascending: false }).limit(1);
      if (existingError) {
        await supabaseClient.storage.from(cataloguePhotoBucket).remove([storagePath]);
        return failed(existingError.message);
      }
      const { data, error } = await supabaseClient.from('catalogue_media').insert({
        business_id: businessId, catalogue_item_id: itemId, storage_path: storagePath,
        alt_text: photo.file_name.replace(/\.[^.]+$/, '').slice(0, 250),
        sort_order: (existing?.[0]?.sort_order ?? -1) + 1, is_cover: !existing?.length,
      }).select('id,catalogue_item_id,storage_path,alt_text,sort_order,is_cover').single();
      if (error || !data) {
        await supabaseClient.storage.from(cataloguePhotoBucket).remove([storagePath]);
        return failed(error?.message ?? 'The image could not be added to the catalogue.');
      }
      const { data: signed, error: signedError } = await supabaseClient.storage.from(cataloguePhotoBucket).createSignedUrl(storagePath, 60 * 60);
      if (signedError || !signed) return failed(signedError?.message ?? 'The uploaded image could not be opened.');
      return { data: { ...data, url: signed.signedUrl } as CatalogueMedia, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async setCataloguePhotoCover(businessId, mediaId) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { data: media, error: lookupError } = await supabaseClient.from('catalogue_media').select('catalogue_item_id').eq('business_id', businessId).eq('id', mediaId).maybeSingle();
      if (lookupError || !media) return { error: lookupError?.message ?? 'The catalogue photo could not be found.' };
      const { error: clearError } = await supabaseClient.from('catalogue_media').update({ is_cover: false }).eq('business_id', businessId).eq('catalogue_item_id', media.catalogue_item_id);
      if (clearError) return { error: clearError.message };
      const { error } = await supabaseClient.from('catalogue_media').update({ is_cover: true }).eq('business_id', businessId).eq('id', mediaId);
      return { error: error?.message ?? null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async deleteCataloguePhoto(businessId, mediaId) {
    if (!supabaseClient) return { error: unavailable };
    try {
      const { data: media, error: lookupError } = await supabaseClient.from('catalogue_media').select('id,catalogue_item_id,storage_path,is_cover').eq('business_id', businessId).eq('id', mediaId).maybeSingle();
      if (lookupError || !media) return { error: lookupError?.message ?? 'The catalogue photo could not be found.' };
      const { error: storageError } = await supabaseClient.storage.from(cataloguePhotoBucket).remove([media.storage_path]);
      if (storageError) return { error: storageError.message };
      const { error } = await supabaseClient.from('catalogue_media').delete().eq('business_id', businessId).eq('id', mediaId);
      if (error) return { error: error.message };
      if (media.is_cover) {
        const { data: next } = await supabaseClient.from('catalogue_media').select('id').eq('business_id', businessId).eq('catalogue_item_id', media.catalogue_item_id).order('sort_order').limit(1).maybeSingle();
        if (next) await supabaseClient.from('catalogue_media').update({ is_cover: true }).eq('business_id', businessId).eq('id', next.id);
      }
      return { error: null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async listMaterialStock(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const [materialsResult, movementsResult, ordersResult] = await Promise.all([
        supabaseClient.from('materials').select('id,name,variant,default_unit,is_customer_supplied').eq('business_id', businessId).eq('is_active', true).order('name'),
        supabaseClient.from('inventory_movements').select('material_id,unit,quantity_delta,reason,order_id').eq('business_id', businessId),
        supabaseClient.from('orders').select('id,order_number').eq('business_id', businessId),
      ]);
      const queryError = materialsResult.error ?? movementsResult.error ?? ordersResult.error;
      if (queryError) return failed(queryError.message);
      const orderNumbers = new Map((ordersResult.data ?? []).map((order) => [order.id, order.order_number]));
      const materials = new Map((materialsResult.data ?? []).map((material) => [material.id, material]));
      const rows = new Map<string, MaterialStockRow>();
      for (const movement of movementsResult.data ?? []) {
        const material = materials.get(movement.material_id);
        if (!material) continue;
        const orderId = material.is_customer_supplied ? movement.order_id : null;
        const key = `${material.id}:${movement.unit}:${orderId ?? 'owner'}`;
        const row = rows.get(key) ?? {
          key, material_id: material.id, name: material.name, variant: material.variant, unit: movement.unit,
          customer_supplied: material.is_customer_supplied, order_id: orderId,
          order_number: orderId ? orderNumbers.get(orderId) ?? null : null,
          received: 0, used: 0, available: 0,
        };
        const quantity = Number(movement.quantity_delta);
        if (['purchase', 'return'].includes(movement.reason) && quantity > 0) row.received += quantity;
        if (movement.reason === 'order_use' && quantity < 0) row.used += Math.abs(quantity);
        row.available += quantity;
        rows.set(key, row);
      }
      return { data: [...rows.values()].sort((left, right) => left.name.localeCompare(right.name) || left.variant.localeCompare(right.variant) || left.unit.localeCompare(right.unit)), error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async listMaterialReceipts(businessId) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const [receiptsResult, linesResult, movementsResult, ordersResult] = await Promise.all([
        supabaseClient.from('purchase_receipts').select('id,purchased_at,supplier_name,receipt_reference,notes').eq('business_id', businessId).order('purchased_at', { ascending: false }).limit(100),
        supabaseClient.from('purchase_lines').select('id,receipt_id,material_id,quantity,unit,unit_rate,line_total,materials(name,variant,is_customer_supplied)').eq('business_id', businessId),
        supabaseClient.from('inventory_movements').select('purchase_line_id,order_id').eq('business_id', businessId).not('purchase_line_id', 'is', null),
        supabaseClient.from('orders').select('id,order_number').eq('business_id', businessId),
      ]);
      const queryError = receiptsResult.error ?? linesResult.error ?? movementsResult.error ?? ordersResult.error;
      if (queryError) return failed(queryError.message);
      const orderByLine = new Map((movementsResult.data ?? []).filter((movement) => movement.purchase_line_id).map((movement) => [movement.purchase_line_id!, movement.order_id]));
      const orderNumbers = new Map((ordersResult.data ?? []).map((order) => [order.id, order.order_number]));
      const linesByReceipt = new Map<string, MaterialReceipt['lines']>();
      for (const line of linesResult.data ?? []) {
        const material = Array.isArray(line.materials) ? line.materials[0] : line.materials;
        const rows = linesByReceipt.get(line.receipt_id) ?? [];
        const orderId = orderByLine.get(line.id) ?? null;
        rows.push({
          id: line.id, name: material?.name ?? 'Material', variant: material?.variant ?? '',
          quantity: Number(line.quantity), unit: line.unit, unit_rate: Number(line.unit_rate),
          line_total: Number(line.line_total ?? Number(line.quantity) * Number(line.unit_rate)),
          customer_supplied: Boolean(material?.is_customer_supplied),
          order_number: orderId ? orderNumbers.get(orderId) ?? null : null,
        });
        linesByReceipt.set(line.receipt_id, rows);
      }
      const receipts: MaterialReceipt[] = (receiptsResult.data ?? []).map((receipt) => {
        const lines = linesByReceipt.get(receipt.id) ?? [];
        return { ...receipt, lines, total: lines.reduce((sum, line) => sum + line.line_total, 0) };
      });
      return { data: receipts, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async recordMaterialReceipt(businessId, receipt: NewMaterialReceipt) {
    if (!supabaseClient) return { error: unavailable };
    if (receipt.lines.length === 0) return { error: 'Add at least one material line to the receipt.' };
    try {
      const { data: receiptRow, error: receiptError } = await supabaseClient.from('purchase_receipts').insert({
        business_id: businessId, purchased_at: receipt.purchased_at,
        supplier_name: receipt.supplier_name, receipt_reference: receipt.receipt_reference, notes: receipt.notes,
      }).select('id').single();
      if (receiptError || !receiptRow) return { error: receiptError?.message ?? 'The receipt could not be created.' };
      const createdLineIds: string[] = [];
      const rollbackReceipt = async () => {
        if (createdLineIds.length) {
          await supabaseClient!.from('inventory_movements').delete().eq('business_id', businessId).in('purchase_line_id', createdLineIds);
          await supabaseClient!.from('purchase_lines').delete().eq('business_id', businessId).in('id', createdLineIds);
        }
        await supabaseClient!.from('purchase_receipts').delete().eq('business_id', businessId).eq('id', receiptRow.id);
      };
      const materialIds: string[] = [];
      for (const line of receipt.lines) {
        const materialValues = {
          business_id: businessId, name: line.name.trim(), variant: line.variant.trim(),
          default_unit: line.unit.trim(), is_customer_supplied: line.customer_supplied,
        };
        const { data, error } = await supabaseClient.from('materials').upsert(materialValues, {
          onConflict: 'business_id,name,variant,default_unit,is_customer_supplied',
        }).select('id').single();
        if (error || !data) { await rollbackReceipt(); return { error: error?.message ?? 'A material could not be added.' }; }
        materialIds.push(data.id);
      }
      for (let index = 0; index < receipt.lines.length; index += 1) {
        const line = receipt.lines[index];
        const { data: savedLine, error: lineError } = await supabaseClient.from('purchase_lines').insert({
          business_id: businessId, receipt_id: receiptRow.id, material_id: materialIds[index],
          quantity: line.quantity, unit: line.unit.trim(), unit_rate: line.unit_rate,
        }).select('id,material_id,quantity,unit').single();
        if (lineError || !savedLine) {
          await rollbackReceipt();
          return { error: lineError?.message ?? 'Receipt lines could not be saved.' };
        }
        createdLineIds.push(savedLine.id);
        const { error: movementError } = await supabaseClient.from('inventory_movements').insert({
          business_id: businessId, material_id: savedLine.material_id, purchase_line_id: savedLine.id,
          order_id: line.order_id, quantity_delta: savedLine.quantity, unit: savedLine.unit, reason: 'purchase',
        });
        if (movementError) {
          await rollbackReceipt();
          return { error: `Stock could not be updated, so the receipt was rolled back: ${movementError.message}` };
        }
      }
      return { error: null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async recordMaterialUsage(businessId, usage: NewMaterialUsage) {
    if (!supabaseClient) return { error: unavailable };
    if (!Number.isFinite(usage.quantity) || usage.quantity <= 0) return { error: 'Enter a quantity greater than zero.' };
    try {
      const stockResult = await this.listMaterialStock(businessId);
      if (stockResult.error) return { error: stockResult.error };
      const stock = stockResult.data?.find((row) => row.material_id === usage.material_id && row.unit === usage.unit && (!row.customer_supplied || row.order_id === usage.order_id));
      if (!stock) return { error: 'No available stock was found for this material and unit.' };
      if (usage.quantity > stock.available) return { error: `Only ${stock.available} ${stock.unit} is available.` };
      const { error } = await supabaseClient.from('inventory_movements').insert({
        business_id: businessId, material_id: usage.material_id, unit: usage.unit,
        quantity_delta: -usage.quantity, reason: 'order_use', order_id: usage.order_id, notes: usage.notes,
      });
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

  async ensureStarterMeasurementProfiles(businessId) {
    if (!supabaseClient) return { error: unavailable };
    const templates = [
      { name: 'Workbook starter', garment_type: 'workbook_default', labels: ['Shoulder', 'Bust / Chest', 'Under bust', 'Waist', 'Hip', 'Armhole', 'Sleeve length', 'Sleeve round / Upper arm', 'Top / Blouse length', 'Front neck depth', 'Back neck depth', 'Pant waist', 'Pant hip', 'Pant length', 'Inseam'] },
      { name: 'Blouse', garment_type: 'blouse', labels: ['Shoulder', 'Bust / Chest', 'Under bust', 'Waist', 'Armhole', 'Sleeve length', 'Sleeve round / Upper arm', 'Blouse length', 'Front neck depth', 'Back neck depth'] },
      { name: 'Top / Kurta', garment_type: 'top_kurta', labels: ['Shoulder', 'Bust / Chest', 'Waist', 'Hip', 'Armhole', 'Sleeve length', 'Sleeve round / Upper arm', 'Top length', 'Neck depth'] },
      { name: 'Pant / Sharara', garment_type: 'pant_sharara', labels: ['Waist', 'Hip', 'Thigh', 'Pant length', 'Inseam'] },
    ];
    try {
      for (const template of templates) {
        const { data: profile, error: profileError } = await supabaseClient.from('measurement_profiles').upsert({ business_id: businessId, name: template.name, garment_type: template.garment_type }, { onConflict: 'business_id,garment_type' }).select('id').single();
        if (profileError || !profile) return { error: profileError?.message ?? `Could not prepare the ${template.name} profile.` };
        const rows = template.labels.map((label, index) => ({ business_id: businessId, profile_id: profile.id, field_key: label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''), label, unit: 'in', sort_order: (index + 1) * 10, is_required: false }));
        const { error } = await supabaseClient.from('measurement_profile_fields').upsert(rows, { onConflict: 'profile_id,field_key', ignoreDuplicates: true });
        if (error) return { error: error.message };
      }
      return { error: null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async createMeasurementProfile(businessId, profile: NewMeasurementProfile) {
    if (!supabaseClient) return failed<MeasurementProfile>(unavailable);
    try {
      const { data, error } = await supabaseClient.from('measurement_profiles').insert({ business_id: businessId, name: profile.name.trim(), garment_type: profile.garment_type.trim() }).select('id,name,garment_type').single();
      if (error || !data) return failed(error?.message ?? 'The profile could not be created.');
      if (profile.fields.length) {
        const { error: fieldsError } = await supabaseClient.from('measurement_profile_fields').insert(profile.fields.map((field) => ({ ...field, business_id: businessId, profile_id: data.id })));
        if (fieldsError) {
          await supabaseClient.from('measurement_profiles').delete().eq('business_id', businessId).eq('id', data.id);
          return failed(fieldsError.message);
        }
      }
      return { data: data as MeasurementProfile, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async recordMeasurements(businessId, record: NewMeasurementRecord) {
    if (!supabaseClient) return { error: unavailable };
    if (!record.values.length || record.values.some((entry) => !Number.isFinite(entry.value) || entry.value < 0)) return { error: 'Add at least one valid measurement value.' };
    try {
      const { data, error } = await supabaseClient.from('measurement_records').insert({ business_id: businessId, customer_id: record.customer_id, profile_id: record.profile_id, recorded_at: record.recorded_at, notes: record.notes }).select('id').single();
      if (error || !data) return { error: error?.message ?? 'The measurement record could not be saved.' };
      const { error: valuesError } = await supabaseClient.from('measurement_values').insert(record.values.map((entry) => ({ business_id: businessId, record_id: data.id, field_id: entry.field_id, value: entry.value })));
      if (valuesError) {
        await supabaseClient.from('measurement_records').delete().eq('business_id', businessId).eq('id', data.id);
        return { error: valuesError.message };
      }
      return { error: null };
    } catch (error) {
      return { error: messageOf(error) };
    }
  },

  async listOrders(businessId: string) {
    if (!supabaseClient) return failed(unavailable);
    try {
      const [ordersResult, customersResult, paymentsResult] = await Promise.all([
        supabaseClient.from('orders').select('id,order_number,customer_id,garment_name,with_lining,status,order_date,due_date,agreed_price,measurement_record_id').eq('business_id', businessId).order('created_at', { ascending: false }).limit(200),
        supabaseClient.from('customers').select('id,full_name').eq('business_id', businessId),
        supabaseClient.from('payments').select('order_id,amount').eq('business_id', businessId),
      ]);
      const queryError = ordersResult.error ?? customersResult.error ?? paymentsResult.error;
      if (queryError) return failed(queryError.message);
      const customerNames = new Map((customersResult.data ?? []).map((customer) => [customer.id, customer.full_name]));
      const paidByOrder = new Map<string, number>();
      (paymentsResult.data ?? []).forEach((payment) => paidByOrder.set(payment.order_id, (paidByOrder.get(payment.order_id) ?? 0) + Number(payment.amount)));
      const validStatuses: OrderStatus[] = ['new', 'measuring', 'cutting', 'stitching', 'fitting', 'ready', 'delivered', 'cancelled'];
      const rows: OwnerOrder[] = (ordersResult.data ?? []).map((order) => {
        const agreedPrice = Number(order.agreed_price);
        const paidAmount = paidByOrder.get(order.id) ?? 0;
        return {
          id: order.id,
          order_number: order.order_number,
          customer_name: customerNames.get(order.customer_id) ?? 'Customer',
          garment_name: order.garment_name,
          with_lining: order.with_lining,
          status: validStatuses.includes(order.status as OrderStatus) ? order.status as OrderStatus : 'new',
          order_date: order.order_date,
          due_date: order.due_date,
          agreed_price: agreedPrice,
          paid_amount: paidAmount,
          balance_due: Math.max(0, agreedPrice - paidAmount),
          measurement_record_id: order.measurement_record_id,
        };
      });
      return { data: rows, error: null };
    } catch (error) {
      return failed(messageOf(error));
    }
  },

  async updateOrderStatus(businessId, order, status) {
    if (!supabaseClient) return { updated: false, error: unavailable };
    try {
      const { data, error } = await supabaseClient.from('orders').update({ status }).eq('business_id', businessId).eq('id', order.id).select('id').maybeSingle();
      if (error) return { updated: false, error: error.message };
      if (!data) return { updated: false, error: 'The order could not be found in this workspace.' };
      const { error: historyError } = await supabaseClient.from('order_status_history').insert({ business_id: businessId, order_id: order.id, status });
      return { updated: true, error: historyError ? `The stage was updated, but the history entry could not be saved: ${historyError.message}` : null };
    } catch (error) {
      return { updated: false, error: messageOf(error) };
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
