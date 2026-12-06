import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type Customer, type MeasurementField, type MeasurementProfile } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

type PageTab = 'profiles' | 'record';
const profileOrder = ['workbook_default', 'blouse', 'top_kurta', 'pant_sharara'];
const dateToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const parseDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
};
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const displayDate = (value: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(parseDate(value));
const unitLabel = (unit: string) => ['in', 'inch', 'inches'].includes(unit.toLowerCase()) ? 'inches' : unit;

export default function MeasurementsScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [profiles, setProfiles] = useState<MeasurementProfile[]>([]);
  const [fields, setFields] = useState<MeasurementField[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [tab, setTab] = useState<PageTab>('profiles');
  const [ownerName, setOwnerName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileFields, setNewProfileFields] = useState('');
  const [recordValues, setRecordValues] = useState<Record<string, string>>({});
  const [recordDate, setRecordDate] = useState(dateToday());
  const [recordNotes, setRecordNotes] = useState('');

  const loadData = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const [templateResult, customerResult] = await Promise.all([
      wisdenDataService.ensureStarterMeasurementProfiles(businessId),
      wisdenDataService.listCustomers(businessId),
    ]);
    if (templateResult.error) { setError(templateResult.error); setLoading(false); return; }
    const profileResult = await wisdenDataService.listMeasurementProfiles(businessId);
    if (profileResult.error) { setError(profileResult.error); setLoading(false); return; }
    const profileRows = profileResult.data ?? [];
    const fieldResult = await wisdenDataService.listMeasurementFields(businessId, profileRows.map((profile) => profile.id));
    if (fieldResult.error || customerResult.error) setError(fieldResult.error ?? customerResult.error ?? 'Measurement data could not be loaded.');
    else {
      setProfiles(profileRows);
      setFields(fieldResult.data ?? []);
      setCustomers(customerResult.data ?? []);
      setSelectedProfileId((current) => profileRows.some((profile) => profile.id === current) ? current : profileRows.find((profile) => profile.garment_type === 'workbook_default')?.id ?? profileRows[0]?.id ?? '');
      setError('');
    }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadData); }, [loadData]);
  useEffect(() => { void authService.getSession().then(({ displayName }) => setOwnerName(displayName ?? '')); }, []);

  const orderedProfiles = useMemo(() => [...profiles].sort((a, b) => {
    const aIndex = profileOrder.indexOf(a.garment_type); const bIndex = profileOrder.indexOf(b.garment_type);
    return (aIndex < 0 ? 99 : aIndex) - (bIndex < 0 ? 99 : bIndex) || a.name.localeCompare(b.name);
  }), [profiles]);
  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) ?? null;
  const currentFields = fields.filter((field) => field.profile_id === selectedProfileId).sort((a, b) => a.sort_order - b.sort_order);
  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLocaleLowerCase();
    if (!query) return customers.slice(0, 10);
    return customers.filter((customer) => [customer.full_name, customer.mobile, customer.email].some((value) => value?.toLocaleLowerCase().includes(query))).slice(0, 10);
  }, [customerSearch, customers]);

  function selectCustomer(customer: Customer) {
    setSelectedCustomerId(customer.id);
    setCustomerSearch('');
    setCustomerDropdownOpen(false);
  }

  function changeCustomerSearch(value: string) {
    setCustomerSearch(value);
    if (customers.find((customer) => customer.id === selectedCustomerId)?.full_name !== value) setSelectedCustomerId('');
  }

  function beginEdit(field: MeasurementField) {
    setEditingFieldId(field.id); setEditLabel(field.label); setEditUnit(field.unit); setError(''); setNotice('');
  }

  async function saveField() {
    if (!businessId || !editingFieldId) return;
    if (!editLabel.trim() || !editUnit.trim()) { setError('Enter both a measurement name and its unit.'); return; }
    setSaving(true); setError(''); setNotice('');
    const result = await wisdenDataService.updateMeasurementField(businessId, editingFieldId, editLabel.trim(), editUnit.trim());
    setSaving(false);
    if (result.error) { setError(result.error); return; }
    setFields((current) => current.map((field) => field.id === editingFieldId ? { ...field, label: editLabel.trim(), unit: editUnit.trim() } : field));
    setEditingFieldId(null); setNotice('Measurement field updated.');
  }

  async function createProfile() {
    if (!businessId) return;
    const name = newProfileName.trim();
    const labels = newProfileFields.split(/[\n,]/).map((value) => value.trim()).filter(Boolean);
    if (!name || !labels.length) { setError('Enter a profile name and at least one measurement field.'); return; }
    const garmentType = `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}_${Date.now().toString(36)}`;
    const seen = new Set<string>();
    const profileFields = labels.filter((label) => {
      const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      if (!key || seen.has(key)) return false;
      seen.add(key); return true;
    }).map((label, index) => ({ field_key: label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''), label, unit: 'in', sort_order: (index + 1) * 10 }));
    setSaving(true); setError(''); setNotice('');
    const result = await wisdenDataService.createMeasurementProfile(businessId, { name, garment_type: garmentType, fields: profileFields });
    setSaving(false);
    if (result.error) { setError(result.error); return; }
    setNewProfileName(''); setNewProfileFields(''); setShowCreate(false); setNotice('Custom profile created.');
    await loadData();
    if (result.data) setSelectedProfileId(result.data.id);
  }

  async function saveRecord() {
    if (!businessId || !selectedProfileId || !selectedCustomerId) { setError('Choose a customer and measurement profile.'); return; }
    const values = currentFields.flatMap((field) => {
      const raw = recordValues[field.id]?.trim();
      if (!raw) return [];
      const value = Number(raw);
      return Number.isFinite(value) && value >= 0 ? [{ field_id: field.id, value }] : [{ field_id: field.id, value: Number.NaN }];
    });
    if (!values.length) { setError('Enter at least one measurement value.'); return; }
    if (values.some((entry) => !Number.isFinite(entry.value))) { setError('Measurement values must be valid numbers.'); return; }
    setSaving(true); setError(''); setNotice('');
    const result = await wisdenDataService.recordMeasurements(businessId, { customer_id: selectedCustomerId, profile_id: selectedProfileId, recorded_at: `${recordDate || dateToday()}T12:00:00+05:30`, notes: recordNotes.trim() || null, values });
    setSaving(false);
    if (result.error) { setError(result.error); return; }
    setRecordValues({}); setRecordNotes(''); setRecordDate(dateToday()); setNotice('Customer measurements recorded.');
  }

  return <PageFrame>
    <View style={[styles.header, desktop && styles.headerDesktop]}><View style={styles.headingCopy}><Text style={styles.eyebrow}>Good afternoon{ownerName ? `, ${ownerName}` : ''}</Text><Text style={styles.title}>Measurements</Text><Text style={styles.subtitle}>Garment-specific measurement profiles and dated customer measurement records.</Text></View><View style={styles.pageTabs}><HeaderTab label="Profiles & fields" active={tab === 'profiles'} onPress={() => { setTab('profiles'); setError(''); setNotice(''); }} /><HeaderTab label="Record for customer" active={tab === 'record'} onPress={() => { setTab('record'); setError(''); setNotice(''); }} /></View></View>
    {error ? <InlineNotice>{error}</InlineNotice> : null}{notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
    {loading ? <LoadingText /> : tab === 'profiles' ? <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.profileTabs}>{orderedProfiles.map((profile) => <Tab key={profile.id} label={`${profile.name} (${fields.filter((field) => field.profile_id === profile.id).length} fields)`} active={profile.id === selectedProfileId} onPress={() => { setSelectedProfileId(profile.id); setEditingFieldId(null); setError(''); }} />)}<Pressable onPress={() => { setShowCreate((open) => !open); setError(''); setNotice(''); }} style={[styles.profileTab, showCreate && styles.profileTabActive]}><Text style={[styles.profileTabText, showCreate && styles.profileTabTextActive]}>{showCreate ? 'Close custom profile' : 'Custom profile'}</Text></Pressable></ScrollView>
      {showCreate ? <View style={styles.createForm}><Text style={styles.formTitle}>Create a measurement profile</Text><TextInput value={newProfileName} onChangeText={setNewProfileName} style={styles.input} placeholder="Profile name, e.g. Lehenga" placeholderTextColor={colors.muted} /><TextInput value={newProfileFields} onChangeText={setNewProfileFields} style={[styles.input, styles.multiline]} multiline placeholder="Enter measurement fields separated by commas or new lines" placeholderTextColor={colors.muted} /><View style={styles.formActions}><Pressable onPress={() => setShowCreate(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable><Pressable disabled={saving} onPress={() => void createProfile()} style={[styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Creating…' : 'Create profile'}</Text></Pressable></View></View> : null}
      {!showCreate && selectedProfile ? <View style={styles.fieldsGrid}>{currentFields.map((field) => {
        const isEditing = field.id === editingFieldId;
        return <View key={field.id} style={[styles.fieldCard, desktop && styles.fieldCardDesktop, isEditing && styles.editingCard]}>{isEditing ? <View style={styles.editForm}><View style={styles.editInputs}><View style={styles.inputGroup}><Text style={styles.label}>Measurement name</Text><TextInput value={editLabel} onChangeText={setEditLabel} style={styles.input} placeholder="Measurement name" placeholderTextColor={colors.muted} /></View><View style={[styles.inputGroup, styles.unitInput]}><Text style={styles.label}>Unit</Text><TextInput value={editUnit} onChangeText={setEditUnit} style={styles.input} placeholder="inches" placeholderTextColor={colors.muted} /></View></View><View style={styles.formActions}><Pressable disabled={saving} onPress={() => void saveField()} style={[styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text></Pressable><Pressable disabled={saving} onPress={() => setEditingFieldId(null)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable></View></View> : <><View style={styles.fieldCopy}><Text style={styles.fieldName}>{field.label}</Text><Text style={styles.fieldUnit}>Unit: {unitLabel(field.unit)}</Text></View><Pressable onPress={() => beginEdit(field)} style={styles.editButton}><Text style={styles.editText}>Edit</Text></Pressable></>}</View>;
      })}</View> : null}
      {!showCreate && !selectedProfile ? <EmptyPanel title="No measurement profiles" body="Create a custom profile to start organizing garment measurements." /> : null}
    </> : <View style={styles.recordPanel}>
      <Text style={styles.formTitle}>Record measurements for a customer</Text>
      <Text style={styles.label}>Customer</Text>
      <View style={styles.customerPicker}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: customerDropdownOpen, selected: Boolean(selectedCustomerId) }} onPress={() => { setCustomerSearch(''); setCustomerDropdownOpen((open) => !open); }} style={styles.customerSelect}>
          <View style={styles.customerSelectCopy}><Text style={[styles.customerSelectValue, !selectedCustomerId && styles.customerSelectPlaceholder]} numberOfLines={1}>{selectedCustomerId ? customers.find((customer) => customer.id === selectedCustomerId)?.full_name ?? 'Selected customer' : 'Select a customer'}</Text><Text style={styles.customerSelectMeta}>{selectedCustomerId ? 'Customer selected' : 'Search by name, mobile, or email'}</Text></View>
          <Text style={styles.customerSelectChevron}>{customerDropdownOpen ? '⌃' : '⌄'}</Text>
        </Pressable>
        {customerDropdownOpen ? <View style={styles.suggestionsPanel}>
          <View style={styles.customerSearchBox}><Text style={styles.customerSearchIcon}>⌕</Text><TextInput value={customerSearch} onChangeText={changeCustomerSearch} accessibilityLabel="Search customers" style={styles.customerSearchInput} placeholder="Search customers…" placeholderTextColor={colors.muted} autoCorrect={false} autoFocus /></View>
          {filteredCustomers.length ? <><Text style={styles.suggestionCaption}>{customerSearch.trim() ? 'Matching customers' : 'First 10 customers'}</Text><ScrollView style={styles.suggestionsList} nestedScrollEnabled keyboardShouldPersistTaps="handled">{filteredCustomers.map((customer) => <Pressable key={customer.id} accessibilityRole="button" accessibilityState={{ selected: customer.id === selectedCustomerId }} onPress={() => selectCustomer(customer)} style={[styles.customerSuggestion, customer.id === selectedCustomerId && styles.customerSuggestionSelected]}>
            <View style={styles.suggestionCopy}><Text style={styles.suggestionName}>{customer.full_name}</Text><Text style={styles.suggestionMeta}>{[customer.mobile, customer.email].filter(Boolean).join(' · ') || 'No contact details'}</Text></View>
            <Text style={styles.suggestionMark}>{customer.id === selectedCustomerId ? '✓' : '›'}</Text>
          </Pressable>)}</ScrollView></> : customerSearch.trim() ? <Text style={styles.noCustomerMatches}>No customers match “{customerSearch.trim()}”.</Text> : <Text style={styles.noCustomerMatches}>No customers are available yet.</Text>}
        </View> : null}
        {!selectedCustomerId ? <Text style={styles.selectedCustomerHint}>Choose a customer before entering a measurement record.</Text> : null}
        {!customers.length ? <Text style={styles.helper}>Add a customer before recording measurements.</Text> : null}
      </View>
      <Text style={styles.label}>Garment profile</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recordChoices}>{orderedProfiles.map((profile) => <Tab key={profile.id} label={profile.name} active={profile.id === selectedProfileId} onPress={() => { setSelectedProfileId(profile.id); setRecordValues({}); }} />)}</ScrollView>
      <View style={[styles.recordFields, desktop && styles.recordFieldsDesktop]}>{currentFields.map((field) => <View key={field.id} style={styles.recordField}><Text style={styles.label}>{field.label} <Text style={styles.fieldUnit}>({unitLabel(field.unit)})</Text></Text><TextInput value={recordValues[field.id] ?? ''} onChangeText={(value) => setRecordValues((current) => ({ ...current, [field.id]: value }))} keyboardType="decimal-pad" style={styles.input} placeholder="Enter value" placeholderTextColor={colors.muted} /></View>)}</View>
      <View style={[styles.recordMeta, desktop && styles.recordFieldsDesktop]}><View style={styles.recordField}><Text style={styles.label}>Measurement date</Text><DateSelector value={recordDate} onChange={setRecordDate} /></View><View style={[styles.recordField, styles.notesField]}><Text style={styles.label}>Notes (optional)</Text><TextInput value={recordNotes} onChangeText={setRecordNotes} style={styles.input} placeholder="Fit preferences or notes" placeholderTextColor={colors.muted} /></View></View>
      <View style={styles.formActions}><Pressable disabled={saving || !selectedCustomerId} onPress={() => void saveRecord()} style={[styles.saveButton, (saving || !selectedCustomerId) && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Save measurement record'}</Text></Pressable></View>
    </View>}
  </PageFrame>;
}

function Tab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.profileTab, active && styles.profileTabActive]}><Text style={[styles.profileTabText, active && styles.profileTabTextActive]}>{label}</Text></Pressable>;
}

function HeaderTab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.pageTab, active && styles.pageTabActive]}><Text style={[styles.pageTabText, active && styles.pageTabTextActive]}>{label}</Text></Pressable>;
}

function DateSelector({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const [open, setOpen] = useState(false);
  const selected = parseDate(value);
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - firstDay.getDay());
  const days = Array.from({ length: 42 }, (_, index) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index));
  const weeks = Array.from({ length: 6 }, (_, index) => days.slice(index * 7, index * 7 + 7));
  const title = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(month);

  function showCalendar() {
    setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
    setOpen(true);
  }

  function chooseDate(date: Date) {
    onChange(dateKey(date));
    setOpen(false);
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Choose measurement date, selected ${displayDate(value)}`} accessibilityState={{ expanded: open }} onPress={showCalendar} style={styles.dateSelectButton}>
      <Text style={styles.dateSelectIcon}>▦</Text><Text style={styles.dateSelectValue}>{displayDate(value)}</Text><Text style={styles.dateSelectChevron}>⌄</Text>
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={styles.dateModalOverlay}>
        <Pressable accessibilityLabel="Close date selector" onPress={() => setOpen(false)} style={StyleSheet.absoluteFill} />
        <View style={styles.dateModal}>
          <View style={styles.dateModalHeader}><View><Text style={styles.dateModalTitle}>Measurement date</Text><Text style={styles.dateModalSubtitle}>{displayDate(value)}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close date selector" onPress={() => setOpen(false)} style={styles.dateCloseButton}><Text style={styles.dateCloseText}>×</Text></Pressable></View>
          <View style={styles.calendarMonthRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))} style={styles.monthNav}><Text style={styles.monthNavText}>‹</Text></Pressable>
            <Text style={styles.calendarMonthTitle}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))} style={styles.monthNav}><Text style={styles.monthNavText}>›</Text></Pressable>
          </View>
          <View style={styles.calendarGrid}>
            <View style={styles.calendarWeek}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <Text key={day} style={styles.calendarWeekday}>{day}</Text>)}</View>
            {weeks.map((week, weekIndex) => <View key={weekIndex} style={styles.calendarWeek}>{week.map((day) => {
              const key = dateKey(day);
              const isSelected = key === value;
              const isCurrentMonth = day.getMonth() === month.getMonth();
              return <Pressable key={key} accessibilityRole="button" accessibilityLabel={new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(day)} accessibilityState={{ selected: isSelected }} onPress={() => chooseDate(day)} style={[styles.calendarDay, isSelected && styles.calendarDaySelected]}><Text style={[styles.calendarDayText, !isCurrentMonth && styles.calendarDayOutside, isSelected && styles.calendarDayTextSelected]}>{day.getDate()}</Text></Pressable>;
            })}</View>)}
          </View>
          <View style={styles.dateModalFooter}><Pressable onPress={() => chooseDate(parseDate(dateToday()))} style={styles.todayButton}><Text style={styles.todayText}>Today</Text></Pressable><Pressable onPress={() => setOpen(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable></View>
        </View>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  header: { gap: 18 }, headerDesktop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headingCopy: { flex: 1, minWidth: 260 }, eyebrow: { color: colors.wine, fontSize: 13, fontWeight: '600', marginBottom: 7 }, title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 29, fontWeight: '700' }, subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 6 },
  pageTabs: { flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 4, gap: 4, alignSelf: 'flex-start' }, pageTab: { minHeight: 34, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: 9 }, pageTabActive: { backgroundColor: colors.wineSoft }, pageTabText: { color: colors.muted, fontSize: 12, fontWeight: '500' }, pageTabTextActive: { color: colors.wine, fontWeight: '600' }, profileTabs: { flexDirection: 'row', gap: 9, paddingVertical: 1 }, profileTab: { minHeight: 42, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 10 }, profileTabActive: { backgroundColor: colors.wine, borderColor: colors.wine }, profileTabText: { color: colors.ink, fontSize: 13, fontWeight: '500' }, profileTabTextActive: { color: '#fff', fontWeight: '600' },
  fieldsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 }, fieldCard: { flexGrow: 1, flexBasis: '100%', minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, paddingHorizontal: 17, paddingVertical: 13 }, fieldCardDesktop: { flexBasis: 260, minWidth: 200 }, editingCard: { alignItems: 'stretch', flexBasis: 320, backgroundColor: colors.surfaceSoft, borderColor: '#C9A1A3' }, fieldCopy: { flex: 1, gap: 3 }, fieldName: { color: colors.ink, fontSize: 14, fontWeight: '600' }, fieldUnit: { color: colors.muted, fontSize: 12 }, editButton: { minWidth: 56, minHeight: 38, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 9, backgroundColor: colors.surface, paddingHorizontal: 12 }, editText: { color: colors.ink, fontSize: 12, fontWeight: '500' },
  editForm: { width: '100%', gap: 12 }, editInputs: { flexDirection: 'row', gap: 10 }, inputGroup: { flex: 1, gap: 6 }, unitInput: { maxWidth: 110 }, label: { color: colors.ink, fontSize: 13, fontWeight: '600' }, input: { minHeight: 43, borderWidth: 1, borderColor: colors.line, borderRadius: 9, backgroundColor: '#fff', paddingHorizontal: 12, color: colors.ink, fontSize: 14 }, formActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 4 }, saveButton: { minHeight: 41, justifyContent: 'center', alignItems: 'center', borderRadius: 9, backgroundColor: colors.wine, paddingHorizontal: 15 }, saveText: { color: '#fff', fontSize: 13, fontWeight: '600' }, cancelButton: { minHeight: 41, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 15 }, cancelText: { color: colors.wine, fontSize: 13, fontWeight: '600' }, disabled: { opacity: 0.55 },
  createForm: { width: '100%', gap: 11, padding: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card }, formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 21, fontWeight: '700' }, multiline: { minHeight: 86, textAlignVertical: 'top', paddingTop: 11 },
  recordPanel: { gap: 14, padding: 20, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, recordChoices: { gap: 8, paddingVertical: 1 }, helper: { color: colors.muted, fontSize: 13 }, recordFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, recordFieldsDesktop: { flexDirection: 'row' }, recordField: { flex: 1, flexBasis: 180, gap: 6 }, notesField: { flexBasis: 300 }, recordMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  customerPicker: { gap: 7, zIndex: 2 }, customerSelect: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.surfaceSoft, paddingHorizontal: 14, paddingVertical: 8 }, customerSelectCopy: { flex: 1, gap: 3 }, customerSelectValue: { color: colors.ink, fontSize: 14, fontWeight: '600' }, customerSelectPlaceholder: { color: colors.muted, fontWeight: '400' }, customerSelectMeta: { color: colors.muted, fontSize: 11 }, customerSelectChevron: { color: colors.muted, fontSize: 19 }, customerSearchBox: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, margin: 9, marginBottom: 2, borderWidth: 1, borderColor: colors.line, borderRadius: 9, backgroundColor: colors.surfaceSoft, paddingHorizontal: 10 }, customerSearchIcon: { color: colors.muted, fontSize: 22 }, customerSearchInput: { flex: 1, minWidth: 0, minHeight: 42, color: colors.ink, fontSize: 14, outlineStyle: 'none' as never }, suggestionsPanel: { borderWidth: 1, borderColor: colors.line, borderRadius: 11, backgroundColor: colors.surface, overflow: 'hidden', shadowColor: '#2A1E20', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 }, suggestionCaption: { color: colors.muted, fontSize: 11, fontWeight: '600', paddingHorizontal: 14, paddingTop: 10 }, suggestionsList: { maxHeight: 256 }, customerSuggestion: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line }, customerSuggestionSelected: { backgroundColor: colors.wineSoft }, suggestionCopy: { flex: 1, gap: 3 }, suggestionName: { color: colors.ink, fontSize: 14, fontWeight: '600' }, suggestionMeta: { color: colors.muted, fontSize: 12 }, suggestionMark: { color: colors.wine, fontSize: 18 }, noCustomerMatches: { paddingHorizontal: 14, paddingVertical: 16, color: colors.muted, fontSize: 13 }, selectedCustomerHint: { color: colors.muted, fontSize: 12 },
  dateSelectButton: { minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 9, backgroundColor: '#fff', paddingHorizontal: 12 }, dateSelectIcon: { color: colors.wine, fontSize: 16 }, dateSelectValue: { flex: 1, color: colors.ink, fontSize: 14 }, dateSelectChevron: { color: colors.muted, fontSize: 18 },
  dateModalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: 'rgba(34, 25, 27, 0.42)' }, dateModal: { width: '100%', maxWidth: 390, padding: 20, borderRadius: 18, backgroundColor: colors.surface, gap: 18, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 }, dateModalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, dateModalTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 21, fontWeight: '700' }, dateModalSubtitle: { color: colors.muted, fontSize: 13, marginTop: 4 }, dateCloseButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: colors.surfaceSoft }, dateCloseText: { color: colors.muted, fontSize: 24, lineHeight: 28 }, calendarMonthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, calendarMonthTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' }, monthNav: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 10 }, monthNavText: { color: colors.wine, fontSize: 24, lineHeight: 28 }, calendarGrid: { gap: 4 }, calendarWeek: { flexDirection: 'row', gap: 4 }, calendarWeekday: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 12, fontWeight: '600', paddingVertical: 7 }, calendarDay: { flex: 1, minWidth: 30, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10 }, calendarDaySelected: { backgroundColor: colors.wine }, calendarDayText: { color: colors.ink, fontSize: 13 }, calendarDayOutside: { color: '#B8B1B2' }, calendarDayTextSelected: { color: '#fff', fontWeight: '700' }, dateModalFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 }, todayButton: { minHeight: 41, justifyContent: 'center', paddingHorizontal: 12 }, todayText: { color: colors.wine, fontSize: 14, fontWeight: '700' },
});
