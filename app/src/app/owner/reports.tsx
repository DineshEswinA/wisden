import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type ReportPeriod, type ReportsSummary } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()));
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};
const inr = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

const statusTone = {
  delivered: { bar: colors.sage, track: '#F8F7F6' },
  in_progress: { bar: colors.blue, track: '#F8F7F6' },
  ready: { bar: colors.wine, track: '#F8F7F6' },
  fitting: { bar: colors.amber, track: '#F8F7F6' },
} as const;

function PeriodControl({ value, onChange }: { value: ReportPeriod; onChange: (period: ReportPeriod) => void }) {
  return <View style={styles.periodControl} accessibilityRole="tablist">
    {([
      ['last_30_days', 'Last 30 days'],
      ['this_quarter', 'This quarter'],
    ] as const).map(([period, label]) => <Pressable key={period} accessibilityRole="tab" accessibilityState={{ selected: value === period }} onPress={() => onChange(period)} style={[styles.periodButton, value === period && styles.periodButtonSelected]}>
      <Text style={[styles.periodText, value === period && styles.periodTextSelected]}>{label}</Text>
    </Pressable>)}
  </View>;
}

function StatusCard({ data }: { data: ReportsSummary }) {
  const total = Math.max(1, data.orderStatuses.reduce((sum, row) => sum + row.count, 0));
  return <View style={[styles.panel, styles.statusPanel]}>
    <Text style={styles.panelTitle}>Orders by status</Text>
    <View style={styles.statusList}>{data.orderStatuses.map((row) => {
      const tone = statusTone[row.key];
      const width = row.count === 0 ? '0%' : `${Math.max(4, row.count / total * 100)}%` as `${number}%`;
      return <View key={row.key} style={styles.statusRow}>
        <View style={styles.statusCopy}><Text style={styles.statusLabel}>{row.label}</Text><Text style={styles.statusCount}>{row.count}</Text></View>
        <View style={[styles.statusTrack, { backgroundColor: tone.track }]}><View style={[styles.statusBar, { width, backgroundColor: tone.bar }]} /></View>
      </View>;
    })}</View>
  </View>;
}

function PaymentsCard({ data, period }: { data: ReportsSummary; period: ReportPeriod }) {
  return <View style={[styles.panel, styles.paymentsPanel]}>
    <Text style={styles.panelTitle}>Payments overview</Text>
    <View style={styles.paymentStats}>
      <View style={[styles.paymentStat, styles.collectedStat]}><Text style={[styles.paymentLabel, styles.collectedText]}>Collected</Text><Text style={[styles.paymentValue, styles.collectedText]}>{inr(data.collectedAmount)}</Text></View>
      <View style={[styles.paymentStat, styles.outstandingStat]}><Text style={[styles.paymentLabel, styles.outstandingText]}>Outstanding</Text><Text style={[styles.paymentValue, styles.outstandingText]}>{inr(data.outstandingBalance)}</Text></View>
    </View>
    <Text style={styles.receiptNote}>{data.materialReceiptsCount} dated material purchase {data.materialReceiptsCount === 1 ? 'receipt' : 'receipts'} logged {period === 'last_30_days' ? 'in the last 30 days.' : 'this quarter.'}</Text>
  </View>;
}

export default function ReportsScreen() {
  const { width } = useWindowDimensions();
  const twoColumns = width >= 920;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [period, setPeriod] = useState<ReportPeriod>('last_30_days');
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found.'); setLoading(false); return; }
    setLoading(true);
    const [{ data, error: queryError }, session] = await Promise.all([
      wisdenDataService.getReportsSummary(businessId, period),
      authService.getSession(),
    ]);
    setDisplayName(session.displayName ?? '');
    if (queryError) setError(queryError);
    else { setError(''); setSummary(data); }
    setLoading(false);
  }, [businessError, businessId, businessLoading, period]);

  useEffect(() => { void Promise.resolve().then(loadReport); }, [loadReport]);

  return <PageFrame>
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={styles.eyebrow}>{greeting()}{displayName ? `, ${displayName}` : ''}</Text>
        <Text style={styles.title}>Reports</Text>
        <Text style={styles.subtitle}>Operational summary of orders, payments, and material receipts.</Text>
      </View>
      <PeriodControl value={period} onChange={setPeriod} />
    </View>

    <View style={styles.infoNotice}>
      <Text style={styles.infoIcon}>ⓘ</Text>
      <Text style={styles.infoText}>Profit is not estimated here because material cost-allocation rules across purchase receipts are undecided.</Text>
    </View>

    {error ? <InlineNotice>{error}</InlineNotice> : null}
    {loading || !summary ? <LoadingText /> : <View style={[styles.panels, twoColumns && styles.panelsWide]}>
      <StatusCard data={summary} />
      <PaymentsCard data={summary} period={period} />
    </View>}
  </PageFrame>;
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' },
  headingCopy: { flex: 1, minWidth: 230 },
  eyebrow: { color: colors.wine, fontSize: 14, fontWeight: '600' },
  title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 34, fontWeight: '700', marginTop: 12 },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 8 },
  periodControl: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, padding: 5, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  periodButton: { minHeight: 42, paddingHorizontal: 15, justifyContent: 'center', borderRadius: 9 },
  periodButtonSelected: { backgroundColor: colors.wineSoft },
  periodText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  periodTextSelected: { color: colors.wineDark },
  infoNotice: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 13, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  infoIcon: { color: colors.blue, fontSize: 20, fontWeight: '700' },
  infoText: { flex: 1, color: colors.muted, fontSize: 15, lineHeight: 22 },
  panels: { flexDirection: 'column', gap: 20 },
  panelsWide: { flexDirection: 'row', alignItems: 'stretch' },
  panel: { flex: 1, minWidth: 0, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 24, gap: 22, shadowColor: '#2A1E20', shadowOpacity: 0.035, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  statusPanel: { flexBasis: '46%' },
  paymentsPanel: { flexBasis: '54%' },
  panelTitle: { color: colors.ink, fontFamily: 'Georgia', fontWeight: '700', fontSize: 25 },
  statusList: { gap: 17 },
  statusRow: { gap: 7 },
  statusCopy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  statusLabel: { color: colors.ink, fontSize: 15 },
  statusCount: { color: colors.ink, fontSize: 15 },
  statusTrack: { width: '100%', height: 11, borderRadius: radius.pill, overflow: 'hidden' },
  statusBar: { height: '100%', borderRadius: radius.pill },
  paymentStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  paymentStat: { flex: 1, flexBasis: 180, minHeight: 122, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 17, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, gap: 12 },
  collectedStat: { backgroundColor: '#F4F8F5' },
  outstandingStat: { backgroundColor: '#FCF8F2' },
  paymentLabel: { fontSize: 14, fontWeight: '600' },
  paymentValue: { fontFamily: 'Georgia', fontSize: 30, fontWeight: '700' },
  collectedText: { color: '#244E3D' },
  outstandingText: { color: '#684018' },
  receiptNote: { color: colors.muted, fontSize: 15, lineHeight: 22 },
});
