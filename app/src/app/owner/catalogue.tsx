import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame, PageHeading } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type CatalogueItem } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

type CatalogueDraft = { name: string; design_code: string; garment_type: string; description: string; price_without_lining: string; price_with_lining: string; service_price: string; price_unit: string };
const money = (value: number | null) => value == null ? 'Not set' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const emptyDraft: CatalogueDraft = { name: '', design_code: '', garment_type: '', description: '', price_without_lining: '', price_with_lining: '', service_price: '', price_unit: '' };
const draftFromItem = (item: CatalogueItem): CatalogueDraft => ({ name: item.name, design_code: item.design_code ?? '', garment_type: item.garment_type ?? '', description: item.description ?? '', price_without_lining: item.price_without_lining == null ? '' : String(item.price_without_lining), price_with_lining: item.price_with_lining == null ? '' : String(item.price_with_lining), service_price: item.service_price == null ? '' : String(item.service_price), price_unit: item.price_unit ?? '' });
function optionalPrice(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export default function CatalogueScreen() {
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [items, setItems] = useState<CatalogueItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CatalogueDraft>(emptyDraft);

  const loadItems = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await wisdenDataService.listCatalogueItems(businessId);
    if (queryError) setError(queryError);
    else { setItems(data ?? []); setError(''); }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadItems); }, [loadItems]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => !q || `${item.name} ${item.garment_type ?? ''} ${item.description ?? ''} ${item.design_code ?? ''}`.toLowerCase().includes(q));
  }, [items, search]);

  function beginEdit(item: CatalogueItem) {
    setEditingId(item.id);
    setDraft(draftFromItem(item));
    setError('');
    setNotice('');
  }

  async function saveItem() {
    if (!authService.isConfigured || !businessId || !editingId) return;
    if (!draft.name.trim()) { setError('Enter a design or service name.'); return; }
    const withoutPrice = optionalPrice(draft.price_without_lining);
    const withPrice = optionalPrice(draft.price_with_lining);
    const servicePrice = optionalPrice(draft.service_price);
    if (withoutPrice === undefined || withPrice === undefined || servicePrice === undefined) { setError('Enter prices as zero or a positive number.'); return; }
    const item = items.find((row) => row.id === editingId);
    if (!item) return;
    if (item.pricing_type === 'extra_work' && (servicePrice === null || !draft.price_unit.trim())) { setError('Extra-work rates need a price and a unit.'); return; }

    setSaving(true); setError(''); setNotice('');
    const payload = {
      name: draft.name.trim(),
      design_code: draft.design_code.trim() || null,
      garment_type: draft.garment_type.trim() || null,
      description: draft.description.trim() || null,
      ...(item.pricing_type === 'extra_work'
        ? { service_price: servicePrice, price_unit: draft.price_unit.trim() }
        : { price_without_lining: withoutPrice, price_with_lining: withPrice }),
    };
    const { error: updateError } = await wisdenDataService.updateCatalogueItem(businessId, editingId, payload);
    setSaving(false);
    if (updateError) { setError(updateError); return; }
    setItems((current) => current.map((row) => row.id === editingId ? { ...row, ...payload } : row));
    setEditingId(null);
    setNotice('Catalogue item updated.');
  }

  return <PageFrame>
    <PageHeading title="Price catalogue" subtitle="Manage garment prices with lining rates shown separately, plus extra-work charges." />
    <TextInput value={search} onChangeText={setSearch} style={styles.search} placeholder="Search designs, codes, or categories" placeholderTextColor={colors.muted} />
    {error ? <InlineNotice>{error}</InlineNotice> : null}
    {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
    {loading ? <LoadingText /> : visible.length === 0 ? <EmptyPanel title="No catalogue items found" body={search ? 'Try a different search term.' : 'The workbook has no catalogue items yet.'} /> : <View style={styles.list}>{visible.map((item) => {
      const isEditing = editingId === item.id;
      return <View key={item.id} style={[styles.itemCard, isEditing && styles.itemCardEditing]}>
        <View style={styles.itemTop}>
          <View style={styles.copy}>
            {item.garment_type ? <Text style={styles.category}>{item.garment_type}</Text> : null}
            <Text style={styles.name}>{item.name}</Text>
            {item.design_code ? <Text style={styles.designCode}>Design code: {item.design_code}</Text> : null}
            {item.description ? <Text style={styles.description}>{item.description}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" onPress={() => isEditing ? setEditingId(null) : beginEdit(item)} style={styles.editButton}><Text style={styles.editButtonText}>{isEditing ? 'Close' : 'Edit'}</Text></Pressable>
        </View>
        {isEditing ? <View style={styles.editForm}>
          <View style={styles.formRow}>
            <View style={styles.inputGroup}><Text style={styles.label}>Design / service name</Text><TextInput value={draft.name} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} style={styles.input} /></View>
            <View style={styles.inputGroup}><Text style={styles.label}>Category</Text><TextInput value={draft.garment_type} onChangeText={(garment_type) => setDraft((current) => ({ ...current, garment_type }))} style={styles.input} /></View>
            <View style={styles.inputGroup}><Text style={styles.label}>Design code</Text><TextInput value={draft.design_code} onChangeText={(design_code) => setDraft((current) => ({ ...current, design_code }))} style={styles.input} /></View>
          </View>
          <View style={styles.inputGroup}><Text style={styles.label}>Description</Text><TextInput value={draft.description} onChangeText={(description) => setDraft((current) => ({ ...current, description }))} multiline style={[styles.input, styles.descriptionInput]} /></View>
          {item.pricing_type === 'extra_work' ? <View style={styles.formRow}>
            <View style={styles.inputGroup}><Text style={styles.label}>Service price (₹)</Text><TextInput value={draft.service_price} onChangeText={(service_price) => setDraft((current) => ({ ...current, service_price }))} keyboardType="decimal-pad" style={styles.input} placeholder="0" /></View>
            <View style={styles.inputGroup}><Text style={styles.label}>Unit</Text><TextInput value={draft.price_unit} onChangeText={(price_unit) => setDraft((current) => ({ ...current, price_unit }))} style={styles.input} placeholder="per garment" /></View>
          </View> : <View style={styles.formRow}>
            <View style={styles.inputGroup}><Text style={styles.label}>Without lining (₹)</Text><TextInput value={draft.price_without_lining} onChangeText={(price_without_lining) => setDraft((current) => ({ ...current, price_without_lining }))} keyboardType="decimal-pad" style={styles.input} placeholder="Leave blank if not applicable" /></View>
            <View style={styles.inputGroup}><Text style={styles.label}>With lining (₹)</Text><TextInput value={draft.price_with_lining} onChangeText={(price_with_lining) => setDraft((current) => ({ ...current, price_with_lining }))} keyboardType="decimal-pad" style={styles.input} placeholder="Leave blank if not applicable" /></View>
          </View>}
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveItem()} style={[styles.button, styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Save changes'}</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => setEditingId(null)} style={styles.button}><Text style={styles.cancelText}>Cancel</Text></Pressable>
          </View>
        </View> : item.pricing_type === 'extra_work' ? <View style={styles.servicePrice}>
          <Text style={styles.priceLabel}>Service rate</Text><Text style={styles.priceAmount}>{money(item.service_price)} <Text style={styles.priceUnit}>/ {item.price_unit?.replace(/^per\s+/i, '')}</Text></Text>
        </View> : <View style={styles.priceRow}>
          <View style={styles.priceCell}><Text style={styles.priceLabel}>Without lining</Text><Text style={styles.priceAmount}>{money(item.price_without_lining)}</Text></View>
          <View style={styles.priceDivider} />
          <View style={styles.priceCell}><Text style={styles.priceLabel}>With lining</Text><Text style={styles.priceAmount}>{money(item.price_with_lining)}</Text></View>
        </View>}
      </View>;
    })}</View>}
  </PageFrame>;
}

const styles = StyleSheet.create({
  list: { gap: 14 },
  search: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 14, backgroundColor: colors.surface, color: colors.ink, fontSize: 14 },
  itemCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 18, gap: 16 },
  itemCardEditing: { borderColor: '#C9A1A3' }, itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 }, copy: { flex: 1, gap: 5 },
  category: { color: colors.wine, fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  name: { color: colors.ink, fontFamily: 'Georgia', fontSize: 20 }, designCode: { color: colors.muted, fontSize: 12, fontWeight: '600' }, description: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  editButton: { minWidth: 72, minHeight: 42, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 14, backgroundColor: colors.surfaceSoft }, editButtonText: { color: colors.wine, fontSize: 13, fontWeight: '700' },
  priceRow: { flexDirection: 'row', alignItems: 'stretch', gap: 14, flexWrap: 'wrap' }, priceCell: { flex: 1, minWidth: 135, gap: 5, borderRadius: radius.control, padding: 12, backgroundColor: colors.surfaceSoft }, priceDivider: { width: 1, backgroundColor: colors.line },
  priceLabel: { color: colors.muted, fontSize: 12 }, priceAmount: { color: colors.ink, fontSize: 17, fontWeight: '700' }, priceUnit: { color: colors.muted, fontSize: 13, fontWeight: '500' }, servicePrice: { alignSelf: 'flex-start', minWidth: 190, gap: 5, borderRadius: radius.control, padding: 12, backgroundColor: colors.surfaceSoft },
  editForm: { gap: 13, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 15 }, formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, inputGroup: { flex: 1, flexBasis: 190, minWidth: 165, gap: 6 }, label: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', color: colors.ink, fontSize: 14 }, descriptionInput: { minHeight: 76, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 }, button: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 15, backgroundColor: colors.surface },
  saveButton: { backgroundColor: colors.wine, borderColor: colors.wine }, saveText: { color: '#fff', fontSize: 13, fontWeight: '700' }, cancelText: { color: colors.wine, fontSize: 13, fontWeight: '600' }, disabled: { opacity: 0.55 },
});
