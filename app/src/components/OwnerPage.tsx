import type { Href } from 'expo-router';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/src/theme/tokens';

export function PageFrame({ children }: { children: React.ReactNode }) {
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>{children}</ScrollView>;
}

export function PageHeading({ eyebrow = 'WISDEN · OWNER WORKSPACE', title, subtitle, actionLabel, actionHref, actionOnPress }: { eyebrow?: string; title: string; subtitle: string; actionLabel?: string; actionHref?: Href; actionOnPress?: () => void }) {
  const action = actionLabel ? <Pressable onPress={actionOnPress} style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.85 }]}><Text style={styles.primaryButtonText}>{actionLabel}</Text></Pressable> : null;
  return <View style={styles.headingRow}><View style={styles.headingCopy}><Text style={styles.eyebrow}>{eyebrow}</Text><Text style={styles.pageTitle}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text></View>{action && (actionOnPress ? action : actionHref ? <Link href={actionHref} asChild>{action}</Link> : null)}</View>;
}

export function StatCard({ label, value, note }: { label: string; value: string; note: string }) {
  return <View style={styles.stat}><Text style={styles.statLabel}>{label}</Text><Text style={styles.statValue}>{value}</Text><Text style={styles.statNote}>{note}</Text></View>;
}

export function EmptyPanel({ title, body, actionLabel, actionHref }: { title: string; body: string; actionLabel?: string; actionHref?: Href }) {
  return <View style={styles.empty}><View style={styles.emptyGlyph}><Text style={styles.emptyGlyphText}>✦</Text></View><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyBody}>{body}</Text>{actionLabel && actionHref && <Link href={actionHref} asChild><Pressable style={styles.secondaryButton}><Text style={styles.secondaryText}>{actionLabel}</Text></Pressable></Link>}</View>;
}

export function DataCard({ title, subtitle, trailing }: { title: string; subtitle?: string; trailing?: React.ReactNode }) {
  return <View style={styles.dataCard}><View style={styles.dataCopy}><Text style={styles.dataTitle}>{title}</Text>{subtitle ? <Text style={styles.dataSubtitle}>{subtitle}</Text> : null}</View>{trailing}</View>;
}

export function InlineNotice({ children, tone = 'error' }: { children: string; tone?: 'error' | 'success' }) {
  return <View style={[styles.notice, tone === 'success' ? styles.noticeSuccess : null]}><Text style={[styles.noticeText, tone === 'success' ? styles.noticeSuccessText : null]}>{children}</Text></View>;
}

export function LoadingText({ children = 'Loading…' }: { children?: string }) {
  return <Text style={styles.loadingText}>{children}</Text>;
}

export function ModulePage({ title, subtitle, body, actionLabel }: { title: string; subtitle: string; body: string; actionLabel?: string }) {
  return <PageFrame><PageHeading title={title} subtitle={subtitle} actionLabel={actionLabel} actionHref={'/owner' as Href} /><EmptyPanel title="Ready to connect" body={body} /></PageFrame>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 28, paddingBottom: 44, gap: 20 },
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' },
  headingCopy: { flex: 1, minWidth: 230 },
  eyebrow: { color: colors.wine, fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 7 },
  pageTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 30 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 7, maxWidth: 720 },
  primaryButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.wine, borderRadius: radius.control, paddingHorizontal: 16, paddingVertical: 10 },
  primaryButtonText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  stat: { flexGrow: 1, flexBasis: 180, minWidth: 155, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 15 },
  statLabel: { color: colors.muted, fontSize: 12 },
  statValue: { color: colors.ink, fontFamily: 'Georgia', fontSize: 24, marginTop: 10 },
  statNote: { color: colors.muted, fontSize: 11, marginTop: 4 },
  empty: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 24, alignItems: 'center', minHeight: 220, justifyContent: 'center' },
  emptyGlyph: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wineSoft, marginBottom: 10 },
  emptyGlyphText: { color: colors.wine, fontSize: 18 },
  emptyTitle: { color: colors.ink, fontWeight: '700', fontSize: 15 },
  emptyBody: { color: colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 20, maxWidth: 500, marginTop: 6 },
  secondaryButton: { paddingVertical: 11, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, marginTop: 14 },
  secondaryText: { color: colors.wine, fontSize: 12, fontWeight: '700' },
  dataCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, padding: 16 },
  dataCopy: { flex: 1, gap: 5 }, dataTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' }, dataSubtitle: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  notice: { backgroundColor: colors.redSoft, borderRadius: radius.card, padding: 14 }, noticeText: { color: colors.red, fontSize: 13, lineHeight: 19 }, noticeSuccess: { backgroundColor: colors.sageSoft }, noticeSuccessText: { color: colors.sage }, loadingText: { color: colors.muted, fontSize: 13, paddingVertical: 16 },
});
