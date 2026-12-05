import { useEffect, useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { DataCard, EmptyPanel, InlineNotice, LoadingText, PageFrame, PageHeading, StatCard } from '@/src/components/OwnerPage';
import { colors } from '@/src/theme/tokens';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type DashboardSummary } from '@/src/services';

const inr = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

export default function DashboardScreen() {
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

  return <PageFrame>
    <PageHeading eyebrow="WISDEN · YOUR BOUTIQUE AT A GLANCE" title="Good morning" subtitle="A clear view of today’s orders, fittings, and payments." actionLabel="＋ New order" actionHref="/owner/orders" />
    {error || businessError || (!businessLoading && authService.isConfigured && !businessId) ? <InlineNotice>{error || businessError || 'The owner workspace could not be found. Sign out and sign in again.'}</InlineNotice> : null}
    {!stats && !error && !businessError && (businessLoading || !businessId) ? <LoadingText>Loading your boutique summary…</LoadingText> : null}
    {stats ? <View style={styles.stats}>
      <StatCard label="Active orders" value={String(stats.activeOrders)} note="Orders in progress" />
      <StatCard label="Ready for fitting" value={String(stats.fittingOrders)} note="Orders at fitting stage" />
      <StatCard label="Payments due" value={inr(stats.paymentDue)} note="Order totals less payments" />
      <StatCard label="Purchase receipts" value={String(stats.receipts)} note="Dated material purchases" />
    </View> : null}
    <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Today at Wisden</Text><Text style={styles.sectionNote}>Your owner workspace · INR · Asia/Kolkata</Text></View>
    {stats && (stats.recentOrders?.length ?? 0) > 0 ? <View style={styles.recentOrders}>
      <Text style={styles.listTitle}>Recent orders</Text>
      {(stats.recentOrders ?? []).map((order) => <DataCard key={order.id} title={`Order #${order.order_number} · ${order.garment_name}`} subtitle={`${order.status} · Due ${order.due_date ?? 'Date not set'} · ${inr(Number(order.agreed_price))}`} />)}
    </View> : stats ? <EmptyPanel title="Start with a customer" body="Add a customer, then create a garment order and measurement record. The catalogue is seeded from your workbook." actionLabel="Open customers" actionHref="/owner/customers" /> : null}
    <View style={styles.note}><Text style={styles.noteTitle}>Workbook setup</Text><Text style={styles.noteBody}>The 21 price rows and measurement fields will be seeded for Wisden on first owner sign-in. The workbook contains no complete customer, order, purchase, or payment records to import.</Text></View>
  </PageFrame>;
}

const styles = StyleSheet.create({ stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, sectionHeading: { marginTop: 5 }, sectionTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 17 }, sectionNote: { color: colors.muted, fontSize: 10, marginTop: 4 }, recentOrders: { gap: 10 }, listTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' }, note: { borderRadius: 14, backgroundColor: colors.wineSoft, padding: 16 }, noteTitle: { color: colors.wine, fontSize: 11, fontWeight: '700' }, noteBody: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 5 } });
