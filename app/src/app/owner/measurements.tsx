import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DataCard, EmptyPanel, InlineNotice, LoadingText, PageFrame, PageHeading } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type MeasurementField, type MeasurementProfile } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

type Profile = MeasurementProfile;
type Field = MeasurementField;

export default function MeasurementsScreen() {
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editUnit, setEditUnit] = useState('');

  const loadProfiles = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const { data: profileRows, error: profileError } = await wisdenDataService.listMeasurementProfiles(businessId);
    if (profileError) { setError(profileError); setLoading(false); return; }
    const ids = (profileRows ?? []).map((profile) => profile.id);
    const { data: fieldRows, error: fieldError } = await wisdenDataService.listMeasurementFields(businessId, ids);
    if (fieldError) setError(fieldError);
    else { setProfiles(profileRows ?? []); setFields(fieldRows ?? []); setError(''); }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadProfiles); }, [loadProfiles]);

  function beginEdit(field: Field) {
    setEditingFieldId(field.id);
    setEditLabel(field.label);
    setEditUnit(field.unit);
    setError('');
    setNotice('');
  }

  async function saveField() {
    const cleanLabel = editLabel.trim();
    const cleanUnit = editUnit.trim();
    if (!authService.isConfigured || !businessId || !editingFieldId) return;
    if (!cleanLabel || !cleanUnit) { setError('Enter both a measurement name and its unit.'); return; }
    setSaving(true); setError(''); setNotice('');
    const { error: updateError } = await wisdenDataService.updateMeasurementField(businessId, editingFieldId, cleanLabel, cleanUnit);
    setSaving(false);
    if (updateError) { setError(updateError); return; }
    setFields((current) => current.map((field) => field.id === editingFieldId ? { ...field, label: cleanLabel, unit: cleanUnit } : field));
    setEditingFieldId(null);
    setNotice('Measurement updated.');
  }

  return <PageFrame>
    <PageHeading title="Measurements" subtitle="Edit the measurement names and units used when recording each garment’s fit." />
    {error ? <InlineNotice>{error}</InlineNotice> : null}
    {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
    {loading ? <LoadingText /> : profiles.length === 0 ? <EmptyPanel title="Measurement fields are being prepared" body="The workbook’s 15 measurement fields will be added to your owner workspace on first sign-in." /> : profiles.map((profile) => {
      const profileFields = fields.filter((field) => field.profile_id === profile.id);
      return <View key={profile.id} style={styles.profileCard}>
        <DataCard title={profile.name} subtitle={`${profileFields.length} measurement fields · ${profile.garment_type === 'workbook_default' ? 'Shared workbook register' : profile.garment_type}`} />
        <View style={styles.fields}>{profileFields.map((field) => {
          const isEditing = editingFieldId === field.id;
          return <View key={field.id} style={[styles.fieldCard, isEditing && styles.fieldCardEditing]}>
            {isEditing ? <View style={styles.editForm}>
              <View style={styles.inputGroup}><Text style={styles.label}>Measurement name</Text><TextInput value={editLabel} onChangeText={setEditLabel} style={styles.input} placeholder="e.g. Sleeve length" placeholderTextColor={colors.muted} /></View>
              <View style={styles.inputGroup}><Text style={styles.label}>Unit</Text><TextInput value={editUnit} onChangeText={setEditUnit} style={styles.input} placeholder="in" placeholderTextColor={colors.muted} /></View>
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveField()} style={[styles.button, styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text></Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => setEditingFieldId(null)} style={styles.button}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              </View>
            </View> : <>
              <View style={styles.fieldCopy}><Text style={styles.fieldLabel}>{field.label}</Text><Text style={styles.unitLabel}>Unit: {field.unit}</Text></View>
              <Pressable accessibilityRole="button" onPress={() => beginEdit(field)} style={styles.editButton}><Text style={styles.editButtonText}>Edit</Text></Pressable>
            </>}
          </View>;
        })}</View>
        <Text style={styles.profileNote}>These names and units are used for this workbook measurement profile. Customer measurements are recorded separately against a garment and date.</Text>
      </View>;
    })}
  </PageFrame>;
}

const styles = StyleSheet.create({
  profileCard: { gap: 14 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fieldCard: { flexGrow: 1, flexBasis: 210, minWidth: 190, minHeight: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, paddingHorizontal: 15, paddingVertical: 12 },
  fieldCardEditing: { flexBasis: 320, alignItems: 'stretch', borderColor: '#C9A1A3', backgroundColor: colors.surfaceSoft },
  fieldCopy: { flex: 1, gap: 5 }, fieldLabel: { color: colors.ink, fontSize: 14, fontWeight: '600' }, unitLabel: { color: colors.muted, fontSize: 12 },
  editButton: { minWidth: 64, minHeight: 40, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 12, backgroundColor: colors.surface },
  editButtonText: { color: colors.wine, fontSize: 13, fontWeight: '700' },
  editForm: { gap: 10, width: '100%' }, inputGroup: { gap: 5 }, label: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#fff', color: colors.ink, fontSize: 14 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, button: { minHeight: 42, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 14, backgroundColor: colors.surface },
  saveButton: { backgroundColor: colors.wine, borderColor: colors.wine }, saveText: { color: '#fff', fontSize: 13, fontWeight: '700' }, cancelText: { color: colors.wine, fontSize: 13, fontWeight: '600' }, disabled: { opacity: 0.55 },
  profileNote: { color: colors.muted, fontSize: 12, lineHeight: 18, paddingTop: 2 },
});
