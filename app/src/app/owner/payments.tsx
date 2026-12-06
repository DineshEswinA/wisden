import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { wisdenDataService, type OwnerOrder, type PaymentEntry, type PaymentOverview } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

const money = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
const orderCode = (number: number) => `WSD-${String(number).padStart(4, '0')}`;
const dateLabel = (value: string) => new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(value));

export default function PaymentsScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 960;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [overview, setOverview] = useState<PaymentOverview | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('upi');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found.'); setLoading(false); return; }
    setLoading(true);
    const result = await wisdenDataService.getPaymentOverview(businessId);
    if (result.error) setError(result.error);
    else { setOverview(result.data); setError(''); setSelectedOrderId((current) => current ?? result.data?.orders.find((row) => row.balance_due > 0)?.id ?? null); }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);
  useEffect(() => { void Promise.resolve().then(loadData); }, [loadData]);

  const selectedOrder = overview?.orders.find((order) => order.id === selectedOrderId) ?? null;
  const selectedPayments = useMemo(() => overview?.entries.filter((entry) => entry.order_id === selectedOrderId) ?? [], [overview, selectedOrderId]);

  async function savePayment() {
    if (!businessId) return;
    const value = Number(amount);
    if (!orderId) { setError('Choose an order for this payment.'); return; }
    if (!Number.isFinite(value) || value <= 0) { setError('Enter an amount greater than zero.'); return; }
    setSaving(true); setError(''); setNotice('');
    const result = await wisdenDataService.recordPayment(businessId, { order_id: orderId, amount: value, method, reference: reference.trim() || null, notes: notes.trim() || null, paid_at: new Date().toISOString() });
    setSaving(false);
    if (result.error) { setError(result.error); return; }
    setFormOpen(false); setOrderId(''); setAmount(''); setReference(''); setNotes('');
    setNotice('Payment recorded. Order balance updated.'); await loadData();
  }

  const openForm = () => { setError(''); setNotice(''); setOrderId(overview?.orders.find((row) => row.balance_due > 0 && row.status !== 'cancelled')?.id ?? ''); setFormOpen(true); };
  return <PageFrame>
    <View style={styles.heading}><View style={styles.headingCopy}><Text style={styles.eyebrow}>Good evening</Text><Text style={styles.title}>Payments</Text><Text style={styles.subtitle}>Record customer payments manually and review order-level invoice balances.</Text></View><Pressable style={styles.primaryButton} onPress={openForm}><Text style={styles.primaryText}>＋  {desktop ? 'Record payment' : 'Record'}</Text></Pressable></View>
    {error ? <InlineNotice>{error}</InlineNotice> : null}{notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
    {formOpen ? <PaymentForm orders={overview?.orders ?? []} orderId={orderId} setOrderId={setOrderId} amount={amount} setAmount={setAmount} method={method} setMethod={setMethod} reference={reference} setReference={setReference} notes={notes} setNotes={setNotes} saving={saving} onSave={() => void savePayment()} onCancel={() => setFormOpen(false)} /> : null}
    {loading ? <LoadingText /> : overview ? <>
      <View style={styles.stats}>
        <PaymentStat label={desktop ? 'Collected (Last 30 days)' : 'Collected (30d)'} value={money(overview.collected_30_days)} note={desktop ? `Across ${overview.payment_count_30_days} recorded payments` : undefined} tone="green" />
        <PaymentStat label={desktop ? 'Outstanding balance' : 'Outstanding'} value={money(overview.outstanding_balance)} note={desktop ? `Across ${overview.open_order_count} open orders` : undefined} tone="wine" />
        {desktop ? <PaymentStat label="Overdue balances" value={money(overview.overdue_balance)} note={`${overview.overdue_order_count} ${overview.overdue_order_count === 1 ? 'order' : 'orders'} past promised date`} tone="red" /> : null}
      </View>
      <View style={[styles.contentGrid, !desktop && styles.contentMobile]}>
        <View style={styles.entriesPanel}>
          {overview.entries.length === 0 ? <EmptyPanel title="No payments recorded" body="Record an advance or part-payment against an order to see it here." /> : desktop ? <View style={styles.table}>
            <View style={[styles.row, styles.headerRow]}><Text style={[styles.cell, styles.dateCol, styles.columnTitle]}>Date (IST)</Text><Text style={[styles.cell, styles.orderCol, styles.columnTitle]}>Order & customer</Text><Text style={[styles.cell, styles.methodCol, styles.columnTitle]}>Method</Text><Text style={[styles.cell, styles.amountCol, styles.columnTitle]}>Amount</Text></View>
            {overview.entries.map((entry) => <Pressable key={entry.id} onPress={() => setSelectedOrderId(entry.order_id)} style={[styles.row, styles.entryRow, selectedOrderId === entry.order_id && styles.selectedRow]}><Text style={[styles.cell, styles.dateCol, styles.dateText]}>{dateLabel(entry.paid_at)}</Text><View style={[styles.cell, styles.orderCol]}><Text style={styles.customerName}>{entry.customer_name}</Text><Text style={styles.orderNumber}>{orderCode(entry.order_number)}</Text></View><Text style={[styles.cell, styles.methodCol, styles.methodText]}>{[entry.method?.toUpperCase().replace('_', ' '), entry.reference].filter(Boolean).join(' · ') || 'Manual payment'}</Text><Text style={[styles.cell, styles.amountCol, styles.amountText]}>{money(entry.amount)}</Text></Pressable>)}
          </View> : <View style={styles.mobileEntries}>{overview.entries.map((entry) => <Pressable key={entry.id} onPress={() => setSelectedOrderId(entry.order_id)} style={styles.mobileEntry}><View style={styles.mobileEntryCopy}><Text style={styles.customerName}>{entry.customer_name} · {orderCode(entry.order_number)}</Text><Text style={styles.dateText}>{dateLabel(entry.paid_at)} · {[entry.method?.toUpperCase().replace('_', ' '), entry.reference].filter(Boolean).join(' ') || 'Payment'}</Text></View><Text style={styles.amountText}>{money(entry.amount)}</Text></Pressable>)}</View>}
        </View>
        {desktop ? <InvoiceSummary order={selectedOrder} entries={selectedPayments} onRecord={() => { if (selectedOrder) { setOrderId(selectedOrder.id); setError(''); setNotice(''); setFormOpen(true); } }} /> : null}
      </View>
    </> : null}
  </PageFrame>;
}

function PaymentStat({ label, value, note, tone }: { label: string; value: string; note?: string; tone: 'green' | 'wine' | 'red' }) {
  return <View style={styles.stat}><Text style={styles.statLabel}>{label}</Text><Text style={[styles.statValue, tone === 'green' ? styles.green : tone === 'red' ? styles.red : null]}>{value}</Text>{note ? <Text style={styles.statNote}>{note}</Text> : null}</View>;
}

function InvoiceSummary({ order, entries, onRecord }: { order: OwnerOrder | null; entries: PaymentEntry[]; onRecord: () => void }) {
  if (!order) return <View style={styles.invoice}><Text style={styles.panelTitle}>Order invoice summary</Text><Text style={styles.muted}>Select an order payment to review its balance.</Text></View>;
  return <View style={styles.invoice}><Text style={styles.muted}>Owner invoice summary (customer access deferred)</Text><Text style={styles.invoiceTitle}>Order {orderCode(order.order_number)} · {order.customer_name}</Text><View style={styles.divider} /><SummaryLine label="Agreed order total" value={money(order.agreed_price)} /><SummaryLine label="Payments received" value={money(order.paid_amount)} positive /><View style={styles.divider} /><SummaryLine label="Balance due" value={money(order.balance_due)} strong /><View style={styles.paymentHistory}>{entries.slice(0, 3).map((entry) => <Text key={entry.id} style={styles.historyText}>{dateLabel(entry.paid_at)} · {money(entry.amount)}</Text>)}</View><Pressable disabled={order.balance_due <= 0} onPress={onRecord} style={[styles.recordBalance, order.balance_due <= 0 && styles.disabled]}><Text style={styles.primaryText}>Record balance payment</Text></Pressable></View>;
}

function SummaryLine({ label, value, positive, strong }: { label: string; value: string; positive?: boolean; strong?: boolean }) {
  return <View style={styles.summaryLine}><Text style={[styles.summaryLabel, strong && styles.strong]}>{label}</Text><Text style={[styles.summaryValue, positive && styles.green, strong && styles.wineText]}>{value}</Text></View>;
}

function PaymentForm({ orders, orderId, setOrderId, amount, setAmount, method, setMethod, reference, setReference, notes, setNotes, saving, onSave, onCancel }: { orders: OwnerOrder[]; orderId: string; setOrderId: (value: string) => void; amount: string; setAmount: (value: string) => void; method: string; setMethod: (value: string) => void; reference: string; setReference: (value: string) => void; notes: string; setNotes: (value: string) => void; saving: boolean; onSave: () => void; onCancel: () => void }) {
  const openOrders = orders.filter((order) => order.balance_due > 0 && order.status !== 'cancelled');
  const chosen = openOrders.find((order) => order.id === orderId);
  return <View style={styles.form}><Text style={styles.formTitle}>Record payment</Text><Text style={styles.fieldLabel}>Order</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.orderOptions}>{openOrders.map((order) => <Pressable key={order.id} onPress={() => setOrderId(order.id)} style={[styles.choice, order.id === orderId && styles.choiceActive]}><Text style={[styles.choiceText, order.id === orderId && styles.choiceTextActive]}>{order.customer_name} · {orderCode(order.order_number)} · Due {money(order.balance_due)}</Text></Pressable>)}</ScrollView>{!openOrders.length ? <Text style={styles.muted}>There are no unpaid orders.</Text> : null}{chosen ? <Text style={styles.balanceHint}>Balance due: {money(chosen.balance_due)}</Text> : null}<Text style={styles.fieldLabel}>Amount (₹)</Text><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} placeholder="Enter amount" placeholderTextColor={colors.muted} /><Text style={styles.fieldLabel}>Payment method</Text><View style={styles.methodChoices}>{[['upi', 'UPI'], ['cash', 'Cash'], ['card', 'Card'], ['bank_transfer', 'Bank transfer'], ['other', 'Other']].map(([key, label]) => <Pressable key={key} onPress={() => setMethod(key)} style={[styles.choice, method === key && styles.choiceActive]}><Text style={[styles.choiceText, method === key && styles.choiceTextActive]}>{label}</Text></Pressable>)}</View><Text style={styles.fieldLabel}>Reference (optional)</Text><TextInput value={reference} onChangeText={setReference} style={styles.input} placeholder="UPI transaction ID" placeholderTextColor={colors.muted} /><Text style={styles.fieldLabel}>Notes (optional)</Text><TextInput value={notes} onChangeText={setNotes} style={[styles.input, styles.multiline]} multiline placeholder="Add a note" placeholderTextColor={colors.muted} /><View style={styles.formActions}><Pressable onPress={onCancel} style={styles.secondaryButton}><Text style={styles.secondaryText}>Cancel</Text></Pressable><Pressable disabled={saving || !openOrders.length} onPress={onSave} style={[styles.primaryButton, (saving || !openOrders.length) && styles.disabled]}><Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save payment'}</Text></Pressable></View></View>;
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }, headingCopy: { flex: 1, minWidth: 220 }, eyebrow: { color: colors.wine, fontSize: 13, fontWeight: '600', marginBottom: 8 }, title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 32, fontWeight: '700' }, subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 8 },
  primaryButton: { minHeight: 46, backgroundColor: colors.wine, paddingHorizontal: 18, borderRadius: radius.control, justifyContent: 'center', alignItems: 'center' }, primaryText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  stats: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' }, stat: { flex: 1, flexBasis: 190, minWidth: 140, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 20, gap: 7 }, statLabel: { color: colors.muted, fontSize: 14 }, statValue: { color: colors.wine, fontFamily: 'Georgia', fontSize: 29, fontWeight: '700' }, statNote: { color: colors.muted, fontSize: 13 }, green: { color: colors.sage }, red: { color: colors.red },
  contentGrid: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 }, contentMobile: { flexDirection: 'column' }, entriesPanel: { flex: 1.35, minWidth: 0 }, table: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, overflow: 'hidden' }, row: { flexDirection: 'row', alignItems: 'center' }, headerRow: { minHeight: 46, backgroundColor: colors.surfaceSoft, borderBottomWidth: 1, borderColor: colors.line }, entryRow: { minHeight: 82, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 10 }, selectedRow: { backgroundColor: colors.surfaceSoft }, cell: { paddingHorizontal: 14 }, columnTitle: { color: colors.muted, fontSize: 13, fontWeight: '600' }, dateCol: { flex: 1.1 }, orderCol: { flex: 1.2 }, methodCol: { flex: 1.1 }, amountCol: { flex: 0.6, textAlign: 'right' }, dateText: { color: colors.muted, fontSize: 13 }, customerName: { color: colors.ink, fontSize: 14, fontWeight: '600' }, orderNumber: { color: colors.wine, fontSize: 13, marginTop: 3 }, methodText: { color: colors.ink, fontSize: 13 }, amountText: { color: colors.sage, fontSize: 15, fontWeight: '700' },
  invoice: { flex: 0.9, minWidth: 290, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 22, gap: 14 }, panelTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 18, fontWeight: '700' }, muted: { color: colors.muted, fontSize: 13 }, invoiceTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 21, fontWeight: '700' }, divider: { height: 1, backgroundColor: colors.line, marginVertical: 2 }, summaryLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 }, summaryLabel: { color: colors.muted, fontSize: 14 }, summaryValue: { color: colors.ink, fontSize: 14, fontWeight: '600' }, strong: { color: colors.ink, fontWeight: '700' }, wineText: { color: colors.wine, fontSize: 17 }, paymentHistory: { gap: 5 }, historyText: { color: colors.muted, fontSize: 12 }, recordBalance: { minHeight: 44, borderRadius: radius.control, backgroundColor: colors.wine, alignItems: 'center', justifyContent: 'center', marginTop: 2 }, disabled: { opacity: 0.45 }, mobileEntries: { gap: 12, width: '100%' }, mobileEntry: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 16 }, mobileEntryCopy: { flex: 1, gap: 5 },
  form: { width: '100%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 20, gap: 10 }, formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 22, fontWeight: '700', marginBottom: 6 }, fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: '600', marginTop: 5 }, input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surfaceSoft, minHeight: 44, paddingHorizontal: 12, color: colors.ink, fontSize: 14 }, multiline: { minHeight: 76, paddingTop: 10, textAlignVertical: 'top' }, orderOptions: { gap: 8, paddingVertical: 2 }, methodChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: colors.surface }, choiceActive: { borderColor: colors.wine, backgroundColor: colors.wineSoft }, choiceText: { color: colors.ink, fontSize: 12 }, choiceTextActive: { color: colors.wine, fontWeight: '700' }, balanceHint: { color: colors.sage, fontSize: 13, fontWeight: '600' }, formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 }, secondaryButton: { minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 18, justifyContent: 'center', alignItems: 'center' }, secondaryText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
});
