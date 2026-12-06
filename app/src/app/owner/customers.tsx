import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { authService, wisdenDataService, type CustomerDirectoryProfile } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';
import { useBusinessId } from '@/src/hooks/useBusinessId';

type HistorySection = 'orders' | 'payments';
const currency = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const shortDate = (value: string | null) => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T00:00:00`)) : 'Date not set';
const statusName = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const garmentOption = (withLining: boolean | null) => withLining === null ? '' : withLining ? 'With lining' : 'Without lining';
const orderCode = (number: number) => `WSD-${String(number).padStart(4, '0')}`;
const paymentMethod = (value: string | null) => value ? value.replaceAll('_', ' ').toUpperCase() : 'Payment';

export default function CustomersScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 1050;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [customers, setCustomers] = useState<CustomerDirectoryProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [expandedHistory, setExpandedHistory] = useState<{ customerId: string; section: HistorySection } | null>(null);

  const loadCustomers = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await wisdenDataService.listCustomerProfiles(businessId);
    if (queryError) setError(queryError);
    else {
      const rows = data ?? [];
      setCustomers(rows);
      setSelectedId((current) => current && rows.some((customer) => customer.id === current) ? current : rows[0]?.id ?? null);
      setError('');
    }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadCustomers); }, [loadCustomers]);
  useEffect(() => { void authService.getSession().then(({ displayName }) => setOwnerName(displayName ?? '')); }, []);

  const visibleCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((customer) => `${customer.full_name} ${customer.mobile ?? ''} ${customer.email ?? ''} ${customer.notes ?? ''}`.toLowerCase().includes(q));
  }, [customers, search]);
  const selected = visibleCustomers.find((customer) => customer.id === selectedId) ?? visibleCustomers[0] ?? null;
  const activeCount = customers.length;

  async function addCustomer() {
    if (!authService.isConfigured || !businessId) return;
    const cleanName = name.trim();
    if (!cleanName) { setError('Enter the customer’s name.'); return; }
    setSaving(true); setError('');
    const { error: insertError } = await wisdenDataService.createCustomer(businessId, { full_name: cleanName, mobile: mobile.trim() || null, email: email.trim() || null, notes: notes.trim() || null });
    setSaving(false);
    if (insertError) { setError(insertError); return; }
    setName(''); setMobile(''); setEmail(''); setNotes(''); setShowForm(false);
    await loadCustomers();
  }

  function toggleHistory(customerId: string, section: HistorySection) {
    setExpandedHistory((current) => current?.customerId === customerId && current.section === section ? null : { customerId, section });
  }

  const searchBar = <View style={styles.searchBar}><Text style={styles.searchIcon}>⌕</Text><TextInput value={search} onChangeText={setSearch} accessibilityLabel="Search customers" style={styles.searchInput} placeholder={width < 600 ? 'Search name, mobile, or note…' : 'Search by customer name, mobile, or note…'} placeholderTextColor={colors.muted} />{width >= 600 ? <Text style={styles.customerCount}>{activeCount} active boutique {activeCount === 1 ? 'customer' : 'customers'}</Text> : null}</View>;

  return <PageFrame>
    <View style={styles.headingRow}>
      <View style={styles.headingCopy}><Text style={styles.eyebrow}>Good evening{ownerName ? `, ${ownerName}` : ''}</Text><Text style={styles.title}>Customers</Text><Text style={styles.subtitle}>Owner-managed customer directory, dated orders, and payment history.</Text></View>
      <Pressable accessibilityRole="button" onPress={() => { setError(''); setShowForm((current) => !current); }} style={styles.addButton}><Text style={styles.addIcon}>＋</Text><Text style={styles.addText}>{showForm ? 'Cancel' : width < 600 ? 'Add' : 'Add customer'}</Text></Pressable>
    </View>
    {searchBar}
    {error ? <InlineNotice>{error}</InlineNotice> : null}
    {showForm ? <View style={styles.formCard}>
      <Text style={styles.formTitle}>New customer</Text>
      <View style={styles.formRow}><View style={styles.inputGroup}><Text style={styles.label}>Full name *</Text><TextInput value={name} onChangeText={setName} autoCapitalize="words" style={styles.input} placeholder="Customer name" placeholderTextColor={colors.muted} /></View><View style={styles.inputGroup}><Text style={styles.label}>Mobile number</Text><TextInput value={mobile} onChangeText={setMobile} keyboardType="phone-pad" style={styles.input} placeholder="Optional" placeholderTextColor={colors.muted} /></View><View style={styles.inputGroup}><Text style={styles.label}>Email</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={styles.input} placeholder="Optional" placeholderTextColor={colors.muted} /></View></View>
      <Text style={styles.label}>Owner notes</Text><TextInput value={notes} onChangeText={setNotes} multiline style={[styles.input, styles.notesInput]} placeholder="Preferences or fitting notes" placeholderTextColor={colors.muted} />
      <View style={styles.actions}><Pressable disabled={saving || !name.trim()} onPress={() => void addCustomer()} style={[styles.primaryButton, (saving || !name.trim()) && styles.dimmed]}><Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save customer'}</Text></Pressable><Pressable onPress={() => setShowForm(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable></View>
    </View> : null}
    {loading ? <LoadingText /> : visibleCustomers.length === 0 ? <EmptyPanel title={search ? 'No customers match this search' : 'No customers yet'} body={search ? 'Try another name, mobile number, or note.' : 'Add a customer to begin keeping their boutique orders and payment history together.'} /> : desktop ? <View style={styles.desktopLayout}>
      <View style={styles.directoryList}>{visibleCustomers.map((customer) => {
        const isSelected = selected?.id === customer.id;
        const latestOrder = customer.orders[0];
        const preview = customer.notes || (latestOrder ? `${latestOrder.garment_name} · ${latestOrder.due_date ? `Due ${shortDate(latestOrder.due_date)}` : statusName(latestOrder.status)}` : 'No orders recorded yet');
        return <Pressable key={customer.id} onPress={() => setSelectedId(customer.id)} style={[styles.directoryItem, isSelected && styles.directoryItemSelected]}>
          <View style={styles.directoryCopy}><Text numberOfLines={1} style={styles.directoryName}>{customer.full_name}</Text><Text numberOfLines={1} style={styles.directoryContact}>{[customer.mobile, customer.email].filter(Boolean).join(' · ') || 'No contact details'}</Text><Text numberOfLines={1} style={[styles.directoryPreview, isSelected && styles.selectedPreview]}>{preview}</Text></View><Text style={styles.chevron}>›</Text>
        </Pressable>;
      })}</View>
      {selected ? <CustomerProfile customer={selected} /> : null}
    </View> : <View style={styles.mobileList}>{visibleCustomers.map((customer) => {
      const openCount = customer.orders.filter((order) => order.balance_due > 0 && !['delivered', 'cancelled'].includes(order.status)).length;
      const latestOrder = customer.orders[0];
      const preview = customer.notes || (latestOrder ? `${latestOrder.garment_name}${latestOrder.due_date ? ` · Due ${shortDate(latestOrder.due_date)}` : ` · ${statusName(latestOrder.status)}`}` : 'No orders recorded yet');
      const isActiveExpansion = expandedHistory?.customerId === customer.id;
      return <View key={customer.id} style={styles.mobileCard}>
        <View style={styles.mobileCardHead}><Text style={styles.mobileName}>{customer.full_name}</Text><View style={styles.countPill}><Text style={styles.countPillText}>{openCount > 0 ? `${openCount} open` : `${customer.orders.length} ${customer.orders.length === 1 ? 'order' : 'orders'}`}</Text></View></View>
        <Text style={styles.mobileContact}>{customer.mobile || customer.email || 'No contact details'}</Text>
        <Text numberOfLines={2} style={styles.mobilePreview}>{preview}</Text>
        <View style={styles.mobileActions}><Pressable onPress={() => toggleHistory(customer.id, 'orders')} style={[styles.mobileAction, isActiveExpansion && expandedHistory?.section === 'orders' && styles.mobileActionActive]}><Text style={[styles.mobileActionText, isActiveExpansion && expandedHistory?.section === 'orders' && styles.mobileActionTextActive]}>Orders</Text></Pressable><Pressable onPress={() => toggleHistory(customer.id, 'payments')} style={[styles.mobileAction, isActiveExpansion && expandedHistory?.section === 'payments' && styles.mobileActionActive]}><Text style={[styles.mobileActionText, isActiveExpansion && expandedHistory?.section === 'payments' && styles.mobileActionTextActive]}>Payments</Text></Pressable></View>
        {isActiveExpansion ? <View style={styles.mobileHistory}>{expandedHistory.section === 'orders' ? <OrderHistory orders={customer.orders} compact /> : <PaymentHistory customer={customer} compact />}</View> : null}
      </View>;
    })}</View>}
  </PageFrame>;
}

function CustomerProfile({ customer }: { customer: CustomerDirectoryProfile }) {
  return <View style={styles.profilePanel}>
    <Text style={styles.profileEyebrow}>OWNER-ONLY PROFILE</Text>
    <Text style={styles.profileName}>{customer.full_name}</Text>
    <Text style={styles.profileContact}>{[customer.mobile, customer.email].filter(Boolean).join(' · ') || 'No contact details added'}</Text>
    <View style={styles.profileActions}><Link href="/owner/orders" asChild><Pressable style={styles.primaryLink}><Text style={styles.primaryLinkText}>＋　New order</Text></Pressable></Link></View>
    {customer.notes ? <View style={styles.notesCard}><Text style={styles.sectionKicker}>Owner notes</Text><Text style={styles.notesText}>{customer.notes}</Text></View> : null}
    <OrderHistory orders={customer.orders} />
    <PaymentHistory customer={customer} />
  </View>;
}

function OrderHistory({ orders, compact = false }: { orders: CustomerDirectoryProfile['orders']; compact?: boolean }) {
  return <View style={[styles.historySection, compact && styles.historySectionCompact]}>
    <Text style={styles.historyTitle}>Orders</Text>
    {orders.length === 0 ? <Text style={styles.emptyHistory}>No orders recorded yet.</Text> : <View style={styles.historyList}>{orders.slice(0, compact ? 3 : 8).map((order) => <View key={order.id} style={styles.orderRow}>
      <View style={styles.historyCopy}><Text style={styles.orderCode}>{orderCode(order.order_number)}</Text><Text numberOfLines={1} style={styles.orderGarment}>{order.garment_name}{garmentOption(order.with_lining) ? ` · ${garmentOption(order.with_lining)}` : ''}</Text></View><View style={styles.historyTrailing}><View style={[styles.statusPill, statusTone(order.status)]}><Text style={[styles.statusPillText, statusToneText(order.status)]}>{statusName(order.status)}</Text></View><Text style={styles.historyDate}>{order.due_date ? `Due ${shortDate(order.due_date)}` : shortDate(order.order_date)}</Text></View>
    </View>)}</View>}
  </View>;
}

function PaymentHistory({ customer, compact = false }: { customer: CustomerDirectoryProfile; compact?: boolean }) {
  return <View style={[styles.historySection, compact && styles.historySectionCompact]}>
    <View style={styles.paymentHeading}><Text style={styles.historyTitle}>Payments</Text><Text style={styles.outstanding}>Outstanding: {currency(customer.outstanding_balance)}</Text></View>
    {customer.payments.length === 0 ? <Text style={styles.emptyHistory}>No payments recorded yet.</Text> : <View style={styles.historyList}>{customer.payments.slice(0, compact ? 3 : 6).map((payment) => <View key={payment.id} style={styles.paymentRow}>
      <View style={styles.historyCopy}><Text style={styles.paymentTitle}>{payment.notes || `Payment for ${orderCode(payment.order_number)} · ${paymentMethod(payment.method)}`}</Text><Text style={styles.historyDate}>{shortDate(payment.paid_at)} · {paymentMethod(payment.method)}</Text></View><Text style={styles.paymentAmount}>{currency(payment.amount)}</Text>
    </View>)}</View>}
  </View>;
}

const statusTone = (status: string) => status === 'ready' || status === 'delivered' ? styles.statusGreen : status === 'fitting' ? styles.statusGold : status === 'cancelled' ? styles.statusRose : styles.statusBlue;
const statusToneText = (status: string) => status === 'ready' || status === 'delivered' ? styles.statusGreenText : status === 'fitting' ? styles.statusGoldText : status === 'cancelled' ? styles.statusRoseText : styles.statusBlueText;

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }, headingCopy: { flex: 1, minWidth: 210 }, eyebrow: { color: colors.wine, fontSize: 12, fontWeight: '500', marginBottom: 5 }, title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 27 }, subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  addButton: { minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: colors.wine, borderRadius: radius.control, paddingHorizontal: 18 }, addIcon: { color: '#fff', fontSize: 17 }, addText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  searchBar: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: colors.surface }, searchIcon: { color: colors.muted, fontSize: 23 }, searchInput: { flex: 1, minWidth: 0, height: 42, color: colors.ink, fontSize: 14 }, customerCount: { color: colors.muted, fontSize: 12, marginLeft: 8 },
  formCard: { gap: 10, padding: 17, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 18 }, formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, inputGroup: { flex: 1, flexBasis: 180, minWidth: 150, gap: 5 }, label: { color: colors.muted, fontSize: 11, fontWeight: '600' }, input: { minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 11, paddingVertical: 9, color: colors.ink, backgroundColor: colors.surfaceSoft, fontSize: 13 }, notesInput: { minHeight: 65, textAlignVertical: 'top' }, actions: { flexDirection: 'row', gap: 8 }, primaryButton: { minHeight: 40, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, backgroundColor: colors.wine, paddingHorizontal: 15 }, primaryText: { color: '#fff', fontWeight: '600', fontSize: 12 }, cancelButton: { minHeight: 40, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 15 }, cancelText: { color: colors.wine, fontSize: 12, fontWeight: '500' }, dimmed: { opacity: 0.55 },
  desktopLayout: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 }, directoryList: { width: '38%', minWidth: 280, overflow: 'hidden', borderRadius: radius.section, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }, directoryItem: { minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line }, directoryItemSelected: { backgroundColor: '#FBF6F5' }, directoryCopy: { flex: 1, minWidth: 0, gap: 4 }, directoryName: { color: colors.ink, fontSize: 14, fontWeight: '600' }, directoryContact: { color: colors.muted, fontSize: 12 }, directoryPreview: { color: colors.muted, fontSize: 12, marginTop: 2 }, selectedPreview: { color: colors.wine }, chevron: { color: colors.wine, fontSize: 25 },
  profilePanel: { flex: 1, minWidth: 0, gap: 15, padding: 20, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, profileEyebrow: { color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 0.6 }, profileName: { color: colors.ink, fontFamily: 'Georgia', fontSize: 27, marginTop: -8 }, profileContact: { color: colors.muted, fontSize: 13, marginTop: -9 }, profileActions: { flexDirection: 'row', gap: 8 }, primaryLink: { minHeight: 40, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, backgroundColor: colors.wine, paddingHorizontal: 14 }, primaryLinkText: { color: '#fff', fontSize: 12, fontWeight: '600' }, notesCard: { gap: 5, padding: 12, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.line, borderRadius: 13 }, sectionKicker: { color: colors.muted, fontSize: 11 }, notesText: { color: colors.ink, fontSize: 13, lineHeight: 19 }, historySection: { gap: 9 }, historySectionCompact: { gap: 8 }, historyTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 18 }, historyList: { overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
  orderRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 13, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }, historyCopy: { flex: 1, minWidth: 0, gap: 3 }, orderCode: { color: colors.wine, fontSize: 12, fontWeight: '600' }, orderGarment: { color: colors.ink, fontSize: 13 }, historyTrailing: { alignItems: 'flex-end', gap: 4 }, statusPill: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 }, statusPillText: { fontSize: 10, fontWeight: '600' }, statusGold: { backgroundColor: '#FBF2E2' }, statusGoldText: { color: '#81541C' }, statusBlue: { backgroundColor: '#EAF1F5' }, statusBlueText: { color: '#3E6077' }, statusGreen: { backgroundColor: '#EAF3EE' }, statusGreenText: { color: '#315A48' }, statusRose: { backgroundColor: '#F8ECEC' }, statusRoseText: { color: '#8A3337' }, historyDate: { color: colors.muted, fontSize: 11 },
  paymentHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, outstanding: { color: colors.wine, fontSize: 12, fontWeight: '500' }, paymentRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 13, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }, paymentTitle: { color: colors.ink, fontSize: 12 }, paymentAmount: { color: colors.sage, fontSize: 13, fontWeight: '700' }, emptyHistory: { color: colors.muted, fontSize: 12, paddingVertical: 8 },
  mobileList: { gap: 12 }, mobileCard: { gap: 9, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, mobileCardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, mobileName: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: '600' }, countPill: { borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: colors.wineSoft }, countPillText: { color: colors.wine, fontSize: 11, fontWeight: '600' }, mobileContact: { color: colors.muted, fontSize: 13 }, mobilePreview: { color: colors.muted, fontSize: 13, lineHeight: 19 }, mobileActions: { flexDirection: 'row', gap: 8, paddingTop: 2, borderTopWidth: 1, borderTopColor: colors.line }, mobileAction: { flex: 1, minHeight: 40, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 11, backgroundColor: colors.surface }, mobileActionActive: { backgroundColor: colors.surfaceSoft, borderColor: colors.wine }, mobileActionText: { color: colors.ink, fontSize: 12, fontWeight: '500' }, mobileActionTextActive: { color: colors.wine }, mobileHistory: { paddingTop: 4 },
});
