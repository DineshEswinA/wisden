import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type OrderStatus, type OwnerOrder } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

type FilterKey = 'all' | 'in_progress' | 'fitting' | 'ready';
const filters: { key: FilterKey; label: string; mobileLabel?: string }[] = [
  { key: 'all', label: 'All orders' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'fitting', label: 'Ready for fitting', mobileLabel: 'Fitting due' },
  { key: 'ready', label: 'Ready for pickup' },
];
const stages: { status: OrderStatus; label: string }[] = [
  { status: 'new', label: 'New' },
  { status: 'stitching', label: 'In progress' },
  { status: 'fitting', label: 'Ready for fitting' },
  { status: 'ready', label: 'Ready for pickup' },
  { status: 'delivered', label: 'Delivered' },
];

const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const orderCode = (order: OwnerOrder) => `WSD-${String(order.order_number).padStart(4, '0')}`;
const formatDate = (date: string | null) => date ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(`${date}T00:00:00+05:30`)) : 'Not scheduled';
const garmentOption = (order: OwnerOrder) => order.with_lining == null ? '' : order.with_lining ? 'With lining' : 'Without lining';
const statusLabel = (status: OrderStatus) => ({ new: 'New', measuring: 'In progress', cutting: 'In progress', stitching: 'In progress', fitting: 'Ready for fitting', ready: 'Ready for pickup', delivered: 'Delivered', cancelled: 'Cancelled' })[status];
const statusTone = (status: OrderStatus) => status === 'fitting' ? styles.badgeAmber : status === 'ready' || status === 'delivered' ? styles.badgeSage : status === 'stitching' || status === 'cutting' || status === 'measuring' ? styles.badgeBlue : status === 'cancelled' ? styles.badgeRed : styles.badgeWine;
const matchesFilter = (order: OwnerOrder, filter: FilterKey) => filter === 'all'
  || (filter === 'in_progress' && ['measuring', 'cutting', 'stitching'].includes(order.status))
  || (filter === 'fitting' && order.status === 'fitting')
  || (filter === 'ready' && order.status === 'ready');
const selectedStage = (status: OrderStatus) => status === 'measuring' || status === 'cutting' ? 'stitching' : status;

function StatusBadge({ status }: { status: OrderStatus }) {
  return <Text style={[styles.statusBadge, statusTone(status)]}>{statusLabel(status)}</Text>;
}

function OrderMobileCard({ order, active, onPress }: { order: OwnerOrder; active: boolean; onPress: () => void }) {
  const option = garmentOption(order);
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.mobileOrderCard, active && styles.selectedOrderCard]}>
    <View style={styles.cardTop}><Text style={styles.orderCode}>{orderCode(order)}</Text><StatusBadge status={order.status} /></View>
    <Text style={styles.customerName}>{order.customer_name}</Text>
    <Text style={styles.garmentName}>{order.garment_name}{option ? ` · ${option}` : ''}</Text>
    <View style={styles.cardDivider} />
    <View style={styles.cardBottom}><Text style={styles.dueDate}>Due {formatDate(order.due_date)}</Text><Text style={[styles.balance, order.balance_due === 0 && styles.paid]}>{order.balance_due > 0 ? `${money(order.balance_due)} due` : 'Paid'}</Text></View>
  </Pressable>;
}

function StageChoice({ label, active, disabled, onPress }: { label: string; active: boolean; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active, disabled }} disabled={disabled || active} onPress={onPress} style={[styles.stageChoice, active && styles.stageChoiceActive, disabled && styles.disabled]}><Text style={[styles.stageChoiceText, active && styles.stageChoiceTextActive]}>{label}</Text></Pressable>;
}

export default function OrdersScreen() {
  const { width } = useWindowDimensions();
  const splitLayout = width >= 1280;
  const compactLayout = width < 960;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [orders, setOrders] = useState<OwnerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!authService.isConfigured || businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await wisdenDataService.listOrders(businessId);
    if (queryError) setError(queryError);
    else { setOrders(data ?? []); setError(''); }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadOrders); }, [loadOrders]);

  const visibleOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => matchesFilter(order, filter) && (!term || [orderCode(order), order.customer_name, order.garment_name].some((value) => value.toLowerCase().includes(term))));
  }, [filter, orders, search]);
  const selectedOrder = visibleOrders.find((order) => order.id === selectedId) ?? visibleOrders[0] ?? null;

  async function changeStage(status: OrderStatus) {
    if (!businessId || !selectedOrder || selectedOrder.status === status || updatingId) return;
    setUpdatingId(selectedOrder.id); setError(''); setNotice('');
    const result = await wisdenDataService.updateOrderStatus(businessId, selectedOrder, status);
    if (result.updated) {
      setOrders((current) => current.map((order) => order.id === selectedOrder.id ? { ...order, status } : order));
      setNotice(result.error ?? 'Order stage updated.');
    } else setError(result.error ?? 'The order stage could not be updated.');
    setUpdatingId(null);
  }

  const filterTabs = <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterTabs}>
    {filters.map((item) => {
      const count = orders.filter((order) => matchesFilter(order, item.key)).length;
      const active = filter === item.key;
      return <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setFilter(item.key)} style={[styles.filterTab, active && styles.filterTabActive]}>
        <Text style={[styles.filterText, active && styles.filterTextActive]}>{compactLayout ? item.mobileLabel ?? item.label : item.label} ({count})</Text>
      </Pressable>;
    })}
  </ScrollView>;

  return <PageFrame>
    <View style={styles.pageHeader}>
      <View style={styles.headingCopy}><Text style={styles.pageTitle}>Orders</Text><Text style={styles.subtitle}>Track garment stitching stages, trial fittings, agreed prices, and payment balances.</Text></View>
      <Pressable accessibilityRole="button" onPress={() => setNotice('Order creation will be added as the next workflow step.')} style={styles.newOrderButton}><Text style={styles.plus}>＋</Text><Text style={styles.newOrderText}>New order</Text></Pressable>
    </View>

    {error || businessError ? <InlineNotice>{error || businessError || ''}</InlineNotice> : null}
    {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

    <View style={[styles.toolbar, compactLayout && styles.toolbarCompact]}>
      <View style={[styles.searchBox, compactLayout && styles.searchBoxCompact]}><Text style={styles.searchIcon}>⌕</Text><TextInput accessibilityLabel="Search orders" value={search} onChangeText={setSearch} placeholder="Search order ID, customer, or garment…" placeholderTextColor={colors.muted} style={styles.searchInput} /></View>
      {!compactLayout ? <View style={styles.desktopFilters}>{filterTabs}</View> : null}
      {compactLayout ? <View style={styles.mobileFilters}>{filterTabs}</View> : null}
    </View>

    {loading ? <LoadingText /> : orders.length === 0 ? <EmptyPanel title="No orders yet" body="Orders will appear here after you add a customer and create a garment order." actionLabel="View customers" actionHref="/owner/customers" /> : visibleOrders.length === 0 ? <EmptyPanel title="No matching orders" body="Try a different search or choose another order stage." /> : <View style={[styles.ordersLayout, splitLayout && styles.ordersLayoutSplit]}>
      <View style={styles.listSection}>
        {splitLayout ? <View style={styles.tableCard}>
          <View style={styles.tableHeader}><Text style={styles.orderColumn}>Order</Text><Text style={styles.customerColumn}>Customer & garment</Text><Text style={styles.dueColumn}>Due</Text><Text style={styles.statusColumn}>Status</Text><Text style={styles.balanceColumn}>Balance</Text></View>
          {visibleOrders.map((order) => {
            const active = selectedOrder?.id === order.id;
            const option = garmentOption(order);
            return <Pressable key={order.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setSelectedId(order.id)} style={[styles.tableRow, active && styles.tableRowActive]}>
              <Text style={styles.orderNumberCell}>{orderCode(order)}</Text>
              <View style={styles.customerCell}><Text numberOfLines={1} style={styles.customerName}>{order.customer_name}</Text><Text numberOfLines={2} style={styles.garmentName}>{order.garment_name}{option ? ` · ${option}` : ''}</Text></View>
              <Text style={styles.dueCell}>{formatDate(order.due_date)}</Text>
              <View style={styles.statusCell}><StatusBadge status={order.status} /></View>
              <Text style={[styles.balanceCell, order.balance_due === 0 && styles.paid]}>{order.balance_due > 0 ? money(order.balance_due) : 'Paid'}</Text>
            </Pressable>;
          })}
        </View> : <View style={styles.mobileOrderList}>{visibleOrders.map((order) => <OrderMobileCard key={order.id} order={order} active={selectedOrder?.id === order.id} onPress={() => setSelectedId(order.id)} />)}</View>}
      </View>

      {selectedOrder ? <View style={styles.detailCard}>
        <View style={styles.detailTop}><Text style={styles.orderCode}>{orderCode(selectedOrder)}</Text><StatusBadge status={selectedOrder.status} /></View>
        <Text style={styles.detailName}>{selectedOrder.customer_name}</Text>
        <Text style={styles.detailMeta}>Ordered {formatDate(selectedOrder.order_date)} · Due {formatDate(selectedOrder.due_date)} (IST)</Text>
        <View style={styles.detailDivider} />

        <Text style={styles.detailSectionTitle}>Update order stage</Text>
        <View style={styles.stageChoices}>{stages.map((stage) => <StageChoice key={stage.status} label={stage.label} active={selectedStage(selectedOrder.status) === stage.status} disabled={Boolean(updatingId)} onPress={() => void changeStage(stage.status)} />)}</View>

        <View style={styles.priceCard}>
          <View style={styles.priceTop}><View style={styles.priceCopy}><Text style={styles.priceTitle}>{selectedOrder.garment_name}</Text><Text style={styles.priceMeta}>Option: {garmentOption(selectedOrder) || 'Not specified'}</Text></View><Text style={styles.priceAmount}>{money(selectedOrder.agreed_price)}</Text></View>
          <View style={styles.priceDivider} />
          <View style={styles.amountLine}><Text style={styles.amountLabel}>Paid so far</Text><Text style={styles.amountValue}>{money(selectedOrder.paid_amount)}</Text></View>
          <View style={styles.amountLine}><Text style={styles.amountDueLabel}>Balance due</Text><Text style={styles.amountDue}>{money(selectedOrder.balance_due)}</Text></View>
        </View>

        <View style={styles.detailActions}>
          <Link href="/owner/measurements" asChild><Pressable style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>▤　Measurements</Text></Pressable></Link>
          <Link href="/owner/payments" asChild><Pressable style={styles.primaryButton}><Text style={styles.primaryButtonText}>▣　Record payment</Text></Pressable></Link>
        </View>
      </View> : null}
    </View>}
  </PageFrame>;
}

const styles = StyleSheet.create({
  pageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 },
  headingCopy: { flex: 1, minWidth: 230, gap: 5 }, pageTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 28, fontWeight: '600' }, subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, maxWidth: 700 },
  newOrderButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, borderRadius: radius.control, backgroundColor: colors.wine }, plus: { color: '#fff', fontSize: 19 }, newOrderText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  toolbar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 14, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, toolbarCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  searchBox: { height: 46, flex: 1, flexBasis: 250, minWidth: 220, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surfaceSoft }, searchBoxCompact: { width: '100%', flexGrow: 0, flexBasis: 'auto', minWidth: 0 }, searchIcon: { color: colors.muted, fontSize: 25, lineHeight: 28 }, searchInput: { flex: 1, minWidth: 0, padding: 0, color: colors.ink, fontSize: 14, outlineStyle: 'none' } as any,
  desktopFilters: { flex: 2, minWidth: 420 }, mobileFilters: { width: '100%', minWidth: 0 }, filterScroll: { flexGrow: 0, minWidth: 0 }, filterTabs: { flexDirection: 'row', gap: 8 }, filterTab: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surface }, filterTabActive: { borderColor: colors.wine, backgroundColor: colors.wineSoft }, filterText: { color: colors.ink, fontSize: 12, fontWeight: '500' }, filterTextActive: { color: colors.wine, fontWeight: '600' },
  ordersLayout: { gap: 18 }, ordersLayoutSplit: { flexDirection: 'row', alignItems: 'flex-start' }, listSection: { flex: 1, minWidth: 0 }, tableCard: { width: '100%', overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface },
  tableHeader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.surfaceSoft }, tableHeaderText: { color: colors.muted, fontSize: 12, fontWeight: '500' }, orderColumn: { width: 76, color: colors.muted, fontSize: 12 }, customerColumn: { flex: 1, minWidth: 130, color: colors.muted, fontSize: 12 }, dueColumn: { width: 74, color: colors.muted, fontSize: 12 }, statusColumn: { width: 116, color: colors.muted, fontSize: 12 }, balanceColumn: { width: 72, color: colors.muted, fontSize: 12, textAlign: 'right' },
  tableRow: { minHeight: 86, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.line }, tableRowActive: { backgroundColor: colors.surfaceSoft }, orderNumberCell: { width: 76, color: colors.wine, fontSize: 12, lineHeight: 18 }, customerCell: { flex: 1, minWidth: 130, gap: 3 }, customerName: { color: colors.ink, fontSize: 13, fontWeight: '500' }, garmentName: { color: colors.muted, fontSize: 12, lineHeight: 17 }, dueCell: { width: 74, color: colors.muted, fontSize: 12, lineHeight: 17 }, statusCell: { width: 116, alignItems: 'flex-start' }, balanceCell: { width: 72, color: colors.ink, fontSize: 12, fontWeight: '600', textAlign: 'right' },
  statusBadge: { alignSelf: 'flex-start', overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.pill, fontSize: 11, fontWeight: '500' }, badgeWine: { color: colors.wine, backgroundColor: colors.wineSoft }, badgeBlue: { color: colors.blue, backgroundColor: colors.blueSoft }, badgeAmber: { color: colors.amber, backgroundColor: colors.amberSoft }, badgeSage: { color: colors.sage, backgroundColor: colors.sageSoft }, badgeRed: { color: colors.red, backgroundColor: colors.redSoft }, paid: { color: colors.sage },
  mobileOrderList: { gap: 12 }, mobileOrderCard: { gap: 8, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, selectedOrderCard: { borderColor: '#C9A1A3', backgroundColor: '#FFFEFD' }, cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, orderCode: { color: colors.wine, fontSize: 13, fontWeight: '500' }, cardDivider: { height: 1, backgroundColor: colors.line, marginTop: 2 }, cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, dueDate: { color: colors.muted, fontSize: 12 }, balance: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  detailCard: { width: 380, flexShrink: 0, gap: 12, padding: 22, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, detailTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, detailName: { color: colors.ink, fontFamily: 'Georgia', fontSize: 20, fontWeight: '600' }, detailMeta: { color: colors.muted, fontSize: 12, lineHeight: 18 }, detailDivider: { height: 1, backgroundColor: colors.line, marginVertical: 3 }, detailSectionTitle: { color: colors.ink, fontSize: 13, fontWeight: '500' }, stageChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, stageChoice: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 11, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surface }, stageChoiceActive: { borderColor: colors.wine, backgroundColor: colors.wineSoft }, stageChoiceText: { color: colors.ink, fontSize: 11 }, stageChoiceTextActive: { color: colors.wine, fontWeight: '600' }, disabled: { opacity: 0.55 },
  priceCard: { gap: 10, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.surfaceSoft }, priceTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }, priceCopy: { flex: 1, gap: 4 }, priceTitle: { color: colors.ink, fontSize: 13, fontWeight: '500' }, priceMeta: { color: colors.muted, fontSize: 12, lineHeight: 17 }, priceAmount: { color: colors.ink, fontSize: 13, fontWeight: '600' }, priceDivider: { height: 1, backgroundColor: colors.line }, amountLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, amountLabel: { color: colors.muted, fontSize: 12 }, amountValue: { color: colors.ink, fontSize: 12 }, amountDueLabel: { color: colors.ink, fontSize: 13, fontWeight: '500' }, amountDue: { color: colors.wine, fontSize: 13, fontWeight: '600' },
  detailActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 3 }, secondaryButton: { minHeight: 42, flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surface }, secondaryButtonText: { color: colors.ink, fontSize: 12, fontWeight: '500' }, primaryButton: { minHeight: 42, flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10, borderRadius: radius.control, backgroundColor: colors.wine }, primaryButtonText: { color: '#fff', fontSize: 12, fontWeight: '500' },
});
