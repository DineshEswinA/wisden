import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { colors, radius } from '@/src/theme/tokens';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type DashboardMaterial, type DashboardOrder, type DashboardSummary } from '@/src/services';

const inr = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const quantity = (value: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()));
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

function shortDate(date: string | null) {
  if (!date) return 'Not scheduled';
  const parsed = new Date(`${date}T00:00:00+05:30`);
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(parsed);
}

function stageName(order: DashboardOrder) {
  if (order.status === 'fitting') return 'Trial due';
  if (order.balance_due > 0 && order.due_date && order.due_date < new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())) return 'Balance overdue';
  if (order.status === 'stitching') return 'In stitching';
  if (order.status === 'ready') return 'Ready';
  if (order.status === 'cutting') return 'Cutting';
  if (order.status === 'measuring') return 'Measuring';
  return 'New order';
}

function stageStyle(order: DashboardOrder) {
  if (order.status === 'fitting') return styles.stageTrial;
  if (order.balance_due > 0 && order.due_date && order.due_date < new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())) return styles.stageOverdue;
  if (order.status === 'ready') return styles.stageReady;
  if (order.status === 'stitching' || order.status === 'cutting') return styles.stageWork;
  return styles.stageDefault;
}

function MetricCard({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: string; tone: 'wine' | 'amber' | 'blue' | 'sage' }) {
  const iconTone = tone === 'wine' ? styles.iconWine : tone === 'amber' ? styles.iconAmber : tone === 'blue' ? styles.iconBlue : styles.iconSage;
  const iconTextTone = tone === 'wine' ? styles.iconTextWine : tone === 'amber' ? styles.iconTextAmber : tone === 'blue' ? styles.iconTextBlue : styles.iconTextSage;
  return <View style={styles.metricCard}>
    <View style={styles.metricTop}><Text style={styles.metricLabel}>{label}</Text><View style={[styles.metricIcon, iconTone]}><Text style={[styles.metricIconText, iconTextTone]}>{icon}</Text></View></View>
    <Text style={styles.metricValue}>{value}</Text>
    <Text style={styles.metricNote}>{note}</Text>
  </View>;
}

function GarmentCopy({ order }: { order: DashboardOrder }) {
  const lining = order.with_lining == null ? '' : order.with_lining ? ' · With lining' : ' · Without lining';
  return <View style={styles.garmentCopy}>
    <Text style={styles.customerName} numberOfLines={1}>{order.customer_name}</Text>
    <Text style={styles.garmentName}>{order.garment_name}{lining}</Text>
  </View>;
}

function OrderRow({ order }: { order: DashboardOrder }) {
  return <View style={styles.orderRow}>
    <Text style={styles.orderNumber}>WSD-{String(order.order_number).padStart(4, '0')}</Text>
    <View style={styles.orderCustomer}><GarmentCopy order={order} /></View>
    <Text style={styles.orderDue}>{shortDate(order.due_date)}</Text>
    <View style={styles.orderStage}><Text style={[styles.stageBadge, stageStyle(order)]}>{stageName(order)}</Text></View>
    <Text style={[styles.orderBalance, order.balance_due === 0 && styles.paidText]}>{order.balance_due > 0 ? inr(order.balance_due) : 'Paid'}</Text>
  </View>;
}

function MobileOrderCard({ order }: { order: DashboardOrder }) {
  return <View style={styles.mobileOrderCard}>
    <View style={styles.mobileOrderTop}><Text style={styles.orderNumber}>WSD-{String(order.order_number).padStart(4, '0')}</Text><Text style={[styles.stageBadge, stageStyle(order)]}>{stageName(order)}</Text></View>
    <GarmentCopy order={order} />
    <View style={styles.mobileOrderBottom}><Text style={styles.orderDue}>{shortDate(order.due_date)}</Text><Text style={[styles.orderBalance, order.balance_due === 0 && styles.paidText]}>{order.balance_due > 0 ? inr(order.balance_due) : 'Paid'}</Text></View>
  </View>;
}

function StockItem({ item }: { item: DashboardMaterial }) {
  const rate = item.latest_rate == null ? 'No purchase rate' : `${inr(item.latest_rate)}/${item.unit}`;
  return <View style={styles.stockItem}>
    <View style={styles.stockCopy}>
      <Text style={styles.stockName}>{item.name}</Text>
      <Text style={styles.stockMeta}>{item.variant ? `${item.variant} · Last receipt ${rate}` : `Last receipt ${rate}`}</Text>
    </View>
    <Text style={styles.stockQuantity}>{quantity(item.available)} {item.unit}</Text>
  </View>;
}

export default function DashboardScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 1120;
  const hasSidebar = width >= 960;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [stats, setStats] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authService.isConfigured || businessLoading || !businessId) return;
    let active = true;
    wisdenDataService.getDashboardSummary(businessId).then(({ data, error: queryError }) => {
      if (!active) return;
      if (queryError) { setError(queryError); return; }
      setStats(data);
    });
    return () => { active = false; };
  }, [businessError, businessId, businessLoading]);

  const frameWidth = Math.min(width - (hasSidebar ? 248 : 0), 1240) - 48;
  const metricColumns = wide ? 4 : width >= 640 ? 2 : 1;
  const metricWidth = Math.max(0, (frameWidth - 16 * (metricColumns - 1)) / metricColumns);

  return <PageFrame>
    <View style={[styles.pageHeader, { flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-end' : 'stretch' }]}>
      <View style={styles.headerCopy}>
        <Text style={styles.greeting}>{greeting()}</Text>
        <Text style={styles.pageTitle}>Overview</Text>
        <Text style={styles.subtitle}>Daily summary of active orders, upcoming trial fittings, and shop stock.</Text>
      </View>
      <View style={styles.headerActions}>
        <Link href="/owner/measurements" asChild><Pressable style={styles.secondaryAction}><Text style={styles.measureActionIcon}>▤</Text><Text style={styles.secondaryActionText}>Record measurements</Text></Pressable></Link>
        <Link href="/owner/orders" asChild><Pressable style={styles.primaryAction}><Text style={styles.plusIcon}>＋</Text><Text style={styles.primaryActionText}>New order</Text></Pressable></Link>
      </View>
    </View>

    {error || businessError || (!businessLoading && authService.isConfigured && !businessId) ? <InlineNotice>{error || businessError || 'The owner workspace could not be found. Sign out and sign in again.'}</InlineNotice> : null}
    {!stats && !error && !businessError && (businessLoading || !businessId) ? <LoadingText>Loading your boutique summary…</LoadingText> : null}

    {stats ? <>
      <View style={styles.metrics}>
        <View style={[styles.metricSlot, { width: metricWidth, flexBasis: metricWidth }]}><MetricCard label="Active orders" value={String(stats.activeOrders)} note={`${stats.stitchingOrders} in stitching · ${stats.fittingsDueToday} trial due today`} icon="▤" tone="wine" /></View>
        <View style={[styles.metricSlot, { width: metricWidth, flexBasis: metricWidth }]}><MetricCard label="Due this week" value={String(stats.dueThisWeek)} note={`${stats.fittingsDueToday} trials scheduled today`} icon="▦" tone="amber" /></View>
        <View style={[styles.metricSlot, { width: metricWidth, flexBasis: metricWidth }]}><MetricCard label="Pending balance" value={inr(stats.paymentDue)} note={`Across ${stats.openBalanceOrders} open orders`} icon="₹" tone="blue" /></View>
        <View style={[styles.metricSlot, { width: metricWidth, flexBasis: metricWidth }]}><MetricCard label="Ready for pickup" value={String(stats.readyForPickup)} note="Pressed and ready for collection" icon="✓" tone="sage" /></View>
      </View>

      <View style={[styles.lowerGrid, { flexDirection: wide ? 'row' : 'column' }]}>
        <View style={styles.prioritySection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Priority orders & fittings</Text>
            <Link href="/owner/orders" asChild><Pressable><Text style={styles.viewAll}>View all {stats.activeOrders} orders</Text></Pressable></Link>
          </View>
          {stats.recentOrders.length === 0 ? <EmptyPanel title="No active orders" body="Create an order to see its fitting, due date, and balance here." actionLabel="New order" actionHref="/owner/orders" /> : <View style={styles.tableCard}>
            {wide ? <>
              <View style={styles.tableHeader}><Text style={[styles.tableHeading, styles.orderNumberColumn]}>Order</Text><Text style={[styles.tableHeading, styles.customerColumn]}>Customer & garment</Text><Text style={[styles.tableHeading, styles.dueColumn]}>Due</Text><Text style={[styles.tableHeading, styles.stageColumn]}>Stage</Text><Text style={[styles.tableHeading, styles.balanceColumn]}>Balance</Text></View>
              {stats.recentOrders.map((order) => <OrderRow key={order.id} order={order} />)}
            </> : <View style={styles.mobileOrders}>{stats.recentOrders.map((order) => <MobileOrderCard key={order.id} order={order} />)}</View>}
          </View>}
        </View>

        <View style={[styles.stockCard, wide ? styles.stockCardWide : null]}>
          <View style={styles.stockHeader}>
            <Text style={styles.stockTitle}>Material stock</Text>
            <Link href="/owner/materials" asChild><Pressable><Text style={styles.manageLink}>Manage</Text></Pressable></Link>
          </View>
          <Text style={styles.stockSubtitle}>Grouped by exact material, colour, and unit.</Text>
          {stats.materialStock.length > 0 ? <View>{stats.materialStock.map((item) => <StockItem key={item.id} item={item} />)}</View> : <Text style={styles.stockEmpty}>No available stock has been recorded yet.</Text>}
        </View>
      </View>
    </> : null}
  </PageFrame>;
}

const styles = StyleSheet.create({
  pageHeader: { justifyContent: 'space-between', gap: 18 },
  headerCopy: { flex: 1, minWidth: 270, gap: 5 },
  greeting: { color: colors.wine, fontSize: 14, fontWeight: '500' },
  pageTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 28, fontWeight: '600' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, maxWidth: 680 },
  headerActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  secondaryAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 15, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surface },
  measureActionIcon: { color: colors.muted, fontSize: 15 }, secondaryActionText: { color: colors.ink, fontSize: 13, fontWeight: '500' },
  primaryAction: { minHeight: 44, minWidth: 132, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 15, borderRadius: radius.control, backgroundColor: colors.wine },
  plusIcon: { color: '#fff', fontSize: 18, lineHeight: 20 }, primaryActionText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 16 },
  metricSlot: { flexGrow: 0, minWidth: 0 },
  metricCard: { width: '100%', height: 154, minHeight: 154, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface, gap: 6 },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, metricLabel: { color: colors.muted, fontSize: 13, fontWeight: '400' },
  metricIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, metricIconText: { fontSize: 18, fontWeight: '500' },
  iconWine: { backgroundColor: colors.wineSoft }, iconAmber: { backgroundColor: colors.amberSoft }, iconBlue: { backgroundColor: colors.blueSoft }, iconSage: { backgroundColor: colors.sageSoft },
  iconTextWine: { color: colors.wine }, iconTextAmber: { color: colors.amber }, iconTextBlue: { color: colors.blue }, iconTextSage: { color: colors.sage },
  metricValue: { color: colors.ink, fontFamily: 'Georgia', fontSize: 25, fontWeight: '600', marginTop: 2 },
  metricNote: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 'auto' },
  lowerGrid: { alignItems: 'flex-start', gap: 24 },
  prioritySection: { flex: 1, width: '100%', minWidth: 0, gap: 13 },
  sectionHeader: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  sectionTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 20, fontWeight: '600' }, viewAll: { color: colors.wine, fontSize: 12, fontWeight: '500' },
  tableCard: { width: '100%', overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface },
  tableHeader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, backgroundColor: colors.surfaceSoft, borderBottomWidth: 1, borderBottomColor: colors.line },
  tableHeading: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  orderNumberColumn: { width: 92 }, customerColumn: { flex: 1, minWidth: 190 }, dueColumn: { width: 126 }, stageColumn: { width: 145 }, balanceColumn: { width: 90, textAlign: 'right' },
  orderRow: { minHeight: 92, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 8 },
  orderNumber: { width: 92, color: colors.wine, fontSize: 13, fontWeight: '500' }, orderCustomer: { flex: 1, minWidth: 190 },
  garmentCopy: { gap: 3 }, customerName: { color: colors.ink, fontSize: 13, fontWeight: '500' }, garmentName: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  orderDue: { width: 126, color: colors.muted, fontSize: 13, lineHeight: 19 }, orderStage: { width: 145, alignItems: 'flex-start' },
  stageBadge: { overflow: 'hidden', alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 7, fontSize: 12, fontWeight: '600', color: colors.ink, backgroundColor: colors.surfaceSoft },
  stageTrial: { color: colors.amber, backgroundColor: colors.amberSoft }, stageOverdue: { color: colors.red, backgroundColor: colors.redSoft }, stageReady: { color: colors.sage, backgroundColor: colors.sageSoft }, stageWork: { color: colors.blue, backgroundColor: colors.blueSoft }, stageDefault: { color: colors.wine, backgroundColor: colors.wineSoft },
  orderBalance: { width: 90, color: colors.ink, textAlign: 'right', fontSize: 13, fontWeight: '600' }, paidText: { color: colors.sage },
  mobileOrders: { paddingHorizontal: 12 }, mobileOrderCard: { gap: 10, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.line },
  mobileOrderTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, mobileOrderBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stockCard: { width: '100%', padding: 24, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, stockCardWide: { width: 350 },
  stockHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, stockTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 20, fontWeight: '600' }, manageLink: { color: colors.wine, fontSize: 12, fontWeight: '500' },
  stockSubtitle: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 9, marginBottom: 10 },
  stockItem: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 10 }, stockCopy: { flex: 1, gap: 3 }, stockName: { color: colors.ink, fontSize: 13, fontWeight: '500' }, stockMeta: { color: colors.muted, fontSize: 11 }, stockQuantity: { color: colors.ink, fontSize: 13, fontWeight: '600', textAlign: 'right' }, stockEmpty: { color: colors.muted, fontSize: 12, lineHeight: 19, paddingVertical: 18 },
});
