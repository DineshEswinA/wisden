import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

export default function SettingsScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 760;
  const router = useRouter();
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found.'); setLoading(false); return; }
    const [preferences, session] = await Promise.all([wisdenDataService.getBusinessPreferences(businessId), authService.getSession()]);
    if (preferences.error) setError(preferences.error);
    else if (preferences.data) {
      setBusinessName(preferences.data.name);
      setCurrency(preferences.data.currency_code);
      setTimezone(preferences.data.timezone);
    }
    if (session.error) setError((current) => current || session.error || '');
    setOwnerName(session.displayName ?? '');
    setEmail(session.email ?? '');
    setLoading(false);
  }, [businessError, businessId, businessLoading]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  async function savePreferences() {
    if (!businessId) return;
    if (!businessName.trim() || !ownerName.trim()) { setError('Enter both the boutique name and owner name.'); return; }
    if (!/^[A-Z]{3}$/.test(currency.trim().toUpperCase())) { setError('Currency must be a three-letter code such as INR.'); return; }
    setSaving(true); setError(''); setNotice('');
    const businessResult = await wisdenDataService.updateBusinessPreferences(businessId, { name: businessName.trim(), currency_code: currency.trim().toUpperCase(), timezone: timezone.trim() || 'Asia/Kolkata' });
    if (businessResult.error) { setSaving(false); setError(businessResult.error); return; }
    const ownerResult = await authService.updateDisplayName(ownerName.trim());
    setSaving(false);
    if (ownerResult.error) { setError(`Boutique preferences were saved, but the owner name could not be saved: ${ownerResult.error}`); return; }
    setNotice('Boutique preferences saved.');
  }

  async function signOut() {
    await authService.signOut();
    router.replace('/');
  }

  return <PageFrame>
    <View style={styles.heading}><Text style={styles.eyebrow}>Good evening{ownerName ? `, ${ownerName}` : ''}</Text><Text style={styles.title}>Settings</Text><Text style={styles.subtitle}>Boutique profile, display preferences, and owner account access.</Text></View>
    {error ? <InlineNotice>{error}</InlineNotice> : null}{notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
    {loading ? <LoadingText /> : <>
      <View style={styles.card}><Text style={styles.cardTitle}>Boutique profile</Text><View style={[styles.fields, desktop && styles.fieldsDesktop]}><Field label="Boutique name" value={businessName} onChange={setBusinessName} /><Field label="Owner name" value={ownerName} onChange={setOwnerName} /><Field label="Currency" value={currency} onChange={setCurrency} hint="Three-letter currency code" /><Field label="Timezone" value={timezone} onChange={setTimezone} hint="Example: Asia/Kolkata" /></View><View style={styles.actions}><Pressable disabled={saving} onPress={() => void savePreferences()} style={[styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Save preferences'}</Text></Pressable></View></View>
      <View style={styles.session}><View style={styles.sessionCopy}><Text style={styles.cardTitle}>Owner session</Text><Text style={styles.sessionText}>Signed in as {email || 'owner account'} (Owner-only release).</Text></View><Pressable onPress={() => void signOut()} style={styles.signOutButton}><Text style={styles.signOutText}>Sign out</Text></Pressable></View>
    </>}
  </PageFrame>;
}

function Field({ label, value, onChange, hint }: { label: string; value: string; onChange: (value: string) => void; hint?: string }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChange} style={styles.input} placeholder={hint ?? label} placeholderTextColor={colors.muted} accessibilityLabel={label} /></View>;
}

const styles = StyleSheet.create({
  heading: { gap: 7 }, eyebrow: { color: colors.wine, fontSize: 13, fontWeight: '600' }, title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 32, fontWeight: '700' }, subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 24, gap: 20, maxWidth: 940, width: '100%' }, cardTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 21, fontWeight: '700' }, fields: { gap: 16 }, fieldsDesktop: { flexDirection: 'row', flexWrap: 'wrap' }, field: { flex: 1, flexBasis: 280, gap: 7 }, label: { color: colors.ink, fontSize: 14, fontWeight: '600' }, input: { minHeight: 46, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 14, color: colors.ink, fontSize: 15 }, actions: { borderTopWidth: 1, borderColor: colors.line, paddingTop: 16, alignItems: 'flex-end' }, saveButton: { minHeight: 46, minWidth: 160, paddingHorizontal: 20, backgroundColor: colors.wine, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' }, saveText: { color: '#fff', fontSize: 14, fontWeight: '600' }, disabled: { opacity: 0.55 },
  session: { maxWidth: 940, width: '100%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }, sessionCopy: { flex: 1, minWidth: 230, gap: 8 }, sessionText: { color: colors.muted, fontSize: 14, lineHeight: 20 }, signOutButton: { minHeight: 46, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center' }, signOutText: { color: colors.red, fontSize: 14, fontWeight: '600' },
});
