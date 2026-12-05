import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { DataCard, EmptyPanel, InlineNotice, LoadingText, PageFrame, PageHeading } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type ModuleKey, type ModuleRecord } from '@/src/services';

type ModuleConfig = { title: string; subtitle: string; emptyTitle: string; emptyBody: string };
const modules: Record<ModuleKey, ModuleConfig> = {
  orders: { title: 'Orders', subtitle: 'One order per garment, with fitting and delivery progress.', emptyTitle: 'No orders yet', emptyBody: 'Orders will appear after you add a customer and create a garment order.' },
  materials: { title: 'Materials', subtitle: 'Review dated purchase receipts while preserving each purchase rate.', emptyTitle: 'No purchase receipts yet', emptyBody: 'The workbook purchase sheet contains column headings and formulas, but no entered purchase records.' },
  payments: { title: 'Payments', subtitle: 'Review advances, part-payments, and final payments by order.', emptyTitle: 'No payments yet', emptyBody: 'Payments will appear as separate transactions when they are recorded against orders.' },
  reports: { title: 'Reports', subtitle: 'Operational view of current order activity.', emptyTitle: 'No report data yet', emptyBody: 'Order summaries will appear here as real orders are added. Profit reporting remains deferred while material cost allocation is undecided.' },
  notifications: { title: 'Notifications', subtitle: 'Owner reminders and important updates inside Wisden.', emptyTitle: 'You’re all caught up', emptyBody: 'Fitting, due-date, and payment reminders will appear here.' },
  settings: { title: 'Settings', subtitle: 'Current owner workspace details.', emptyTitle: 'Workspace setup needed', emptyBody: 'The Wisden workspace is created automatically after the first owner sign-in.' },
};

function titleFor(module: ModuleKey, row: ModuleRecord) {
  if (module === 'orders') return `Order #${row.order_number ?? '—'} · ${row.garment_name ?? 'Garment'}`;
  if (module === 'materials') return `Purchase · ${row.purchased_at ?? 'Date not set'}`;
  if (module === 'payments') return `Payment · ₹${row.amount ?? '—'}`;
  if (module === 'notifications') return String(row.title ?? 'Notification');
  if (module === 'settings') return String(row.name ?? 'Wisden');
  return `Order activity · ${row.status ?? 'New'}`;
}

function subtitleFor(module: ModuleKey, row: ModuleRecord) {
  if (module === 'orders') return [row.status, row.due_date ? `Due ${row.due_date}` : null, row.agreed_price ? `₹${row.agreed_price}` : null].filter(Boolean).join(' · ');
  if (module === 'materials') {
    const lines = Array.isArray(row.purchase_lines) ? row.purchase_lines as ModuleRecord[] : [];
    const materials = lines.map((line) => {
      const material = line.materials as ModuleRecord | null;
      const name = material?.name ?? 'Material';
      return `${name}: ${line.quantity} ${line.unit} @ ₹${line.unit_rate}`;
    });
    return [...materials, row.supplier_name, row.receipt_reference, row.notes].filter(Boolean).join(' · ') || 'Purchase receipt';
  }
  if (module === 'payments') return [row.paid_at, row.method, row.reference].filter(Boolean).join(' · ');
  if (module === 'notifications') return [row.body, row.read_at ? 'Read' : 'Unread'].filter(Boolean).join(' · ');
  if (module === 'settings') return [`Currency ${row.currency_code ?? 'INR'}`, `Timezone ${row.timezone ?? 'Asia/Kolkata'}`].join(' · ');
  return [row.status, row.garment_name].filter(Boolean).join(' · ');
}

export function ModuleScreen({ module }: { module: ModuleKey }) {
  const config = modules[module];
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [rows, setRows] = useState<ModuleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadRows = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (module !== 'settings' && !businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await wisdenDataService.listModuleRecords(module, businessId);
    if (queryError) setError(queryError);
    else setRows(data ?? []);
    setLoading(false);
  }, [businessError, businessId, businessLoading, module]);
  useEffect(() => { void Promise.resolve().then(loadRows); }, [loadRows]);

  return <PageFrame>
    <PageHeading title={config.title} subtitle={config.subtitle} />
    {error ? <InlineNotice>{error}</InlineNotice> : null}
    {loading ? <LoadingText /> : rows.length === 0 ? <EmptyPanel title={config.emptyTitle} body={config.emptyBody} /> : <View style={{ gap: 9 }}>{rows.map((row) => <DataCard key={String(row.id)} title={titleFor(module, row)} subtitle={subtitleFor(module, row)} />)}</View>}
  </PageFrame>;
}
