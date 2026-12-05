import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DataCard, EmptyPanel, InlineNotice, LoadingText, PageFrame, PageHeading } from '@/src/components/OwnerPage';
import { authService, wisdenDataService, type Customer } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';
import { useBusinessId } from '@/src/hooks/useBusinessId';

export default function CustomersScreen() {
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const loadCustomers = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await wisdenDataService.listCustomers(businessId);
    if (queryError) setError(queryError);
    else setCustomers(data ?? []);
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadCustomers); }, [loadCustomers]);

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

  return <PageFrame>
    <PageHeading title="Customers" subtitle="Keep each customer’s contact details and boutique history together." actionLabel={showForm ? 'Cancel' : '＋ Add customer'} actionOnPress={() => { setError(''); setShowForm(!showForm); }} />
    {error ? <InlineNotice>{error}</InlineNotice> : null}
    {showForm ? <View style={styles.formCard}>
      <Text style={styles.formTitle}>New customer</Text>
      <Text style={styles.label}>Full name *</Text><TextInput value={name} onChangeText={setName} autoCapitalize="words" style={styles.input} placeholder="Customer name" placeholderTextColor={colors.muted} />
      <Text style={styles.label}>Mobile number</Text><TextInput value={mobile} onChangeText={setMobile} keyboardType="phone-pad" style={styles.input} placeholder="Optional" placeholderTextColor={colors.muted} />
      <Text style={styles.label}>Email</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={styles.input} placeholder="Optional" placeholderTextColor={colors.muted} />
      <Text style={styles.label}>Preferences or notes</Text><TextInput value={notes} onChangeText={setNotes} multiline style={[styles.input, styles.notes]} placeholder="Optional" placeholderTextColor={colors.muted} />
      <Pressable disabled={saving || !name.trim()} onPress={addCustomer} style={({ pressed }) => [styles.primaryButton, (pressed || saving || !name.trim()) && styles.dimmed]}><Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save customer'}</Text></Pressable>
    </View> : null}
    {loading ? <LoadingText /> : customers.length === 0 ? <EmptyPanel title="No customers yet" body="The workbook contains customer headings but no complete customer records. Add a customer to start recording orders and measurements." /> : <View style={styles.list}>{customers.map((customer) => <DataCard key={customer.id} title={customer.full_name} subtitle={[customer.mobile, customer.email, customer.notes].filter(Boolean).join(' · ') || 'No contact details yet'} />)}</View>}
  </PageFrame>;
}

const styles = StyleSheet.create({ list: { gap: 9 }, formCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 17, gap: 8 }, formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 17, marginBottom: 3 }, label: { color: colors.ink, fontSize: 11, fontWeight: '600', marginTop: 3 }, input: { minHeight: 40, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 11, paddingVertical: 9, color: colors.ink, backgroundColor: colors.surfaceSoft, fontSize: 12 }, notes: { minHeight: 70, textAlignVertical: 'top' }, primaryButton: { minHeight: 42, borderRadius: radius.control, backgroundColor: colors.wine, alignItems: 'center', justifyContent: 'center', marginTop: 6 }, primaryText: { color: '#fff', fontWeight: '700', fontSize: 12 }, dimmed: { opacity: 0.55 } });
