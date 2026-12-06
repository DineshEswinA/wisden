import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type CatalogueItem, type CatalogueMedia } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

type CatalogueDraft = { name: string; design_code: string; garment_type: string; description: string; price_without_lining: string; price_with_lining: string; service_price: string; price_unit: string };
type Filter = 'all' | 'garment' | 'extra_work';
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
  const { width } = useWindowDimensions();
  const twoColumns = width >= 1050;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [items, setItems] = useState<CatalogueItem[]>([]);
  const [photos, setPhotos] = useState<CatalogueMedia[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CatalogueDraft>(emptyDraft);
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);

  useEffect(() => { void authService.getSession().then(({ displayName }) => setOwnerName(displayName ?? '')); }, []);

  const loadItems = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const { data, error: queryError } = await wisdenDataService.listCatalogueItems(businessId);
    if (queryError) setError(queryError);
    else {
      const rows = data ?? [];
      const photoResult = await wisdenDataService.listCatalogueMedia(businessId, rows.map((item) => item.id));
      if (photoResult.error) setError(photoResult.error);
      else { setItems(rows); setPhotos(photoResult.data ?? []); setError(''); }
    }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadItems); }, [loadItems]);
  const garmentItems = useMemo(() => items.filter((item) => item.pricing_type !== 'extra_work'), [items]);
  const extraItems = useMemo(() => items.filter((item) => item.pricing_type === 'extra_work'), [items]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => (filter === 'all' || item.pricing_type === filter)
      && (!q || `${item.name} ${item.garment_type ?? ''} ${item.description ?? ''} ${item.design_code ?? ''}`.toLowerCase().includes(q)));
  }, [filter, items, search]);
  const filteredGarments = filteredItems.filter((item) => item.pricing_type !== 'extra_work');
  const filteredExtra = filteredItems.filter((item) => item.pricing_type === 'extra_work');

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
    const isNew = editingId === 'new';
    const item = items.find((row) => row.id === editingId);
    if (!isNew && !item) return;
    if (item?.pricing_type === 'extra_work' && (servicePrice === null || !draft.price_unit.trim())) { setError('Extra-work rates need a price and a unit.'); return; }
    setSaving(true); setError(''); setNotice('');
    const payload = {
      name: draft.name.trim(), design_code: draft.design_code.trim() || null,
      garment_type: draft.garment_type.trim() || null, description: draft.description.trim() || null,
      ...(item?.pricing_type === 'extra_work' ? { service_price: servicePrice, price_unit: draft.price_unit.trim() } : { price_without_lining: withoutPrice, price_with_lining: withPrice }),
    };
    const { error: updateError } = isNew
      ? await wisdenDataService.createCatalogueItem(businessId, { ...payload, pricing_type: 'garment', service_price: null, price_unit: null, price_without_lining: withoutPrice, price_with_lining: withPrice })
      : await wisdenDataService.updateCatalogueItem(businessId, editingId, payload);
    setSaving(false);
    if (updateError) { setError(updateError); return; }
    if (isNew) { setEditingId(null); setDraft(emptyDraft); await loadItems(); }
    else setItems((current) => current.map((row) => row.id === editingId ? { ...row, ...payload } : row));
    setEditingId(null);
    setNotice(isNew ? 'Design added to the catalogue.' : 'Catalogue item updated.');
  }

  async function addPhotos(item: CatalogueItem) {
    if (!businessId) return;
    setError(''); setNotice('');
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 8, quality: 0.85, exif: false });
      if (selection.canceled || !selection.assets.length) return;
      setUploadingItemId(item.id);
      let uploaded = 0;
      for (const asset of selection.assets) {
        const inferredMime = asset.mimeType ?? (asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png' : asset.fileName?.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg');
        const result = await wisdenDataService.uploadCataloguePhoto(businessId, item.id, { uri: asset.uri, file_name: asset.fileName ?? 'catalogue-photo', mime_type: inferredMime, size: asset.fileSize ?? null });
        if (result.error || !result.data) { setError(result.error ?? 'The image could not be uploaded.'); break; }
        setPhotos((current) => [...current, result.data!]);
        uploaded += 1;
      }
      if (uploaded) setNotice(`${uploaded} ${uploaded === 1 ? 'photo' : 'photos'} added to ${item.name}.`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The image selection could not be opened.');
    } finally {
      setUploadingItemId(null);
    }
  }

  async function setCoverPhoto(photo: CatalogueMedia) {
    if (!businessId || photo.is_cover) return;
    setError(''); setNotice('');
    const result = await wisdenDataService.setCataloguePhotoCover(businessId, photo.id);
    if (result.error) { setError(result.error); return; }
    setPhotos((current) => current.map((row) => row.catalogue_item_id === photo.catalogue_item_id ? { ...row, is_cover: row.id === photo.id } : row));
    setNotice('Cover photo updated.');
  }

  const searchToolbar = <View style={styles.toolbar}>
    <View style={styles.searchWrap}><Text style={styles.searchIcon}>⌕</Text><TextInput value={search} onChangeText={setSearch} style={styles.search} placeholder="Search design name, code, or category…" placeholderTextColor={colors.muted} accessibilityLabel="Search price catalogue" /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
      {([
        ['all', `All (${items.length})`], ['garment', `Garment designs (${garmentItems.length})`], ['extra_work', `Extra-work rates (${extraItems.length})`],
      ] as [Filter, string][]).map(([key, label]) => <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: filter === key }} onPress={() => setFilter(key)} style={[styles.filterChip, filter === key && styles.filterChipActive]}><Text style={[styles.filterText, filter === key && styles.filterTextActive]}>{label}</Text></Pressable>)}
    </ScrollView>
  </View>;

  return <PageFrame>
    <View style={styles.headingRow}>
      <View style={styles.headingCopy}><Text style={styles.eyebrow}>{ownerName ? `Good evening, ${ownerName}` : 'Good evening'}</Text><Text style={styles.title}>Price catalogue</Text><Text style={styles.subtitle}>{items.length} starter items · Separate lining prices · Missing prices show as Not set</Text></View>
      <Pressable accessibilityRole="button" onPress={() => { setEditingId('new'); setDraft(emptyDraft); setError(''); setNotice(''); }} style={styles.addButton}><Text style={styles.addIcon}>＋</Text><Text style={styles.addText}>{width < 600 ? 'Add' : 'Add design'}</Text></Pressable>
    </View>
    {searchToolbar}
    {editingId === 'new' ? <View style={styles.createPanel}><Text style={styles.sectionTitle}>New garment design</Text><View style={styles.formRow}><View style={styles.inputGroup}><Text style={styles.label}>Design name</Text><TextInput value={draft.name} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} style={styles.input} placeholder="e.g. Bridal blouse" /></View><View style={styles.inputGroup}><Text style={styles.label}>Category</Text><TextInput value={draft.garment_type} onChangeText={(garment_type) => setDraft((current) => ({ ...current, garment_type }))} style={styles.input} placeholder="Blouses" /></View><View style={styles.inputGroup}><Text style={styles.label}>Design code</Text><TextInput value={draft.design_code} onChangeText={(design_code) => setDraft((current) => ({ ...current, design_code }))} style={styles.input} placeholder="BL-01" /></View></View><View style={styles.inputGroup}><Text style={styles.label}>Description</Text><TextInput value={draft.description} onChangeText={(description) => setDraft((current) => ({ ...current, description }))} multiline style={[styles.input, styles.descriptionInput]} /></View><View style={styles.formRow}><View style={styles.inputGroup}><Text style={styles.label}>Without lining (₹)</Text><TextInput value={draft.price_without_lining} onChangeText={(price_without_lining) => setDraft((current) => ({ ...current, price_without_lining }))} keyboardType="decimal-pad" style={styles.input} placeholder="Optional" /></View><View style={styles.inputGroup}><Text style={styles.label}>With lining (₹)</Text><TextInput value={draft.price_with_lining} onChangeText={(price_with_lining) => setDraft((current) => ({ ...current, price_with_lining }))} keyboardType="decimal-pad" style={styles.input} placeholder="Optional" /></View></View><View style={styles.actions}><Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveItem()} style={[styles.button, styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Add design'}</Text></Pressable><Pressable onPress={() => setEditingId(null)} style={styles.button}><Text style={styles.cancelText}>Cancel</Text></Pressable></View></View> : null}
    {error ? <InlineNotice>{error}</InlineNotice> : null}
    {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
    {loading ? <LoadingText /> : filteredItems.length === 0 ? <EmptyPanel title="No catalogue items found" body={search ? 'Try a different search term.' : 'The workbook has no catalogue items yet.'} /> : <>
      {filteredGarments.length > 0 ? <View style={styles.section}><Text style={styles.sectionTitle}>Garment designs</Text><View style={[styles.grid, twoColumns && styles.gridWide]}>{filteredGarments.map((item) => {
        const isEditing = editingId === item.id;
        const itemPhotos = photos.filter((photo) => photo.catalogue_item_id === item.id).sort((a, b) => a.sort_order - b.sort_order);
        const coverPhoto = itemPhotos.find((photo) => photo.is_cover) ?? itemPhotos[0];
        const uploading = uploadingItemId === item.id;
        return <View key={item.id} style={[styles.itemCard, twoColumns && styles.itemCardWide, isEditing && styles.itemCardEditing]}>
          <View style={styles.photoFrame}>{coverPhoto ? <Image source={{ uri: coverPhoto.url }} resizeMode="cover" style={styles.coverImage} accessibilityLabel={`${item.name} catalogue photo`} /> : <View style={styles.photoPlaceholder}><View style={styles.photoIcon}><Text style={styles.photoGlyph}>✦</Text></View><Text style={styles.photoTitle}>No design photos yet</Text><Text style={styles.photoHint}>Add multiple views of this design</Text></View>}<View style={styles.photoBadge}><Text style={styles.photoBadgeText}>{coverPhoto ? 'Cover' : 'No cover'} · {itemPhotos.length} {itemPhotos.length === 1 ? 'photo' : 'photos'}</Text></View><Pressable accessibilityRole="button" disabled={uploading} onPress={() => void addPhotos(item)} style={[styles.photoAddButton, uploading && styles.disabled]}><Text style={styles.photoAddText}>{uploading ? 'Uploading…' : itemPhotos.length ? '＋ Add photos' : '＋ Upload photos'}</Text></Pressable></View>
          <View style={styles.cardBody}>
            {itemPhotos.length > 1 ? <View style={styles.photoGallery}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoThumbs}>{itemPhotos.map((photo, index) => <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={photo.is_cover ? `Cover photo ${index + 1}` : `Set photo ${index + 1} as cover`} onPress={() => void setCoverPhoto(photo)} style={[styles.photoThumb, photo.is_cover && styles.photoThumbActive]}><Image source={{ uri: photo.url }} resizeMode="cover" style={styles.photoThumbImage} /></Pressable>)}</ScrollView><Text style={styles.photoHint}>Select a photo to make it the cover</Text></View> : null}
            <View style={styles.itemMeta}><Text numberOfLines={1} style={styles.category}>{item.garment_type || 'Garment'}</Text><Text style={styles.designCode}>{item.design_code || '—'}</Text></View>
            <Text style={styles.name}>{item.name}</Text>
            {item.description ? <Text numberOfLines={2} style={styles.description}>{item.description}</Text> : <Text style={styles.description}>Made to measure · Tailoring service</Text>}
            <View style={styles.priceRow}><View style={styles.priceCell}><Text style={styles.priceLabel}>Without lining</Text><Text style={styles.priceAmount}>{money(item.price_without_lining)}</Text></View><View style={styles.priceDivider} /><View style={styles.priceCell}><Text style={styles.priceLabel}>With lining</Text><Text style={styles.priceAmount}>{money(item.price_with_lining)}</Text></View></View>
            <Pressable accessibilityRole="button" onPress={() => isEditing ? setEditingId(null) : beginEdit(item)} style={styles.editButton}><Text style={styles.editGlyph}>✎</Text><Text style={styles.editButtonText}>{isEditing ? 'Close editor' : 'Edit design'}</Text></Pressable>
            {isEditing ? <View style={styles.editForm}>
              <View style={styles.formRow}><View style={styles.inputGroup}><Text style={styles.label}>Design name</Text><TextInput value={draft.name} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} style={styles.input} /></View><View style={styles.inputGroup}><Text style={styles.label}>Category</Text><TextInput value={draft.garment_type} onChangeText={(garment_type) => setDraft((current) => ({ ...current, garment_type }))} style={styles.input} /></View><View style={styles.inputGroup}><Text style={styles.label}>Design code</Text><TextInput value={draft.design_code} onChangeText={(design_code) => setDraft((current) => ({ ...current, design_code }))} style={styles.input} /></View></View>
              <View style={styles.inputGroup}><Text style={styles.label}>Description</Text><TextInput value={draft.description} onChangeText={(description) => setDraft((current) => ({ ...current, description }))} multiline style={[styles.input, styles.descriptionInput]} /></View>
              <View style={styles.formRow}><View style={styles.inputGroup}><Text style={styles.label}>Without lining (₹)</Text><TextInput value={draft.price_without_lining} onChangeText={(price_without_lining) => setDraft((current) => ({ ...current, price_without_lining }))} keyboardType="decimal-pad" style={styles.input} placeholder="Leave blank if not applicable" /></View><View style={styles.inputGroup}><Text style={styles.label}>With lining (₹)</Text><TextInput value={draft.price_with_lining} onChangeText={(price_with_lining) => setDraft((current) => ({ ...current, price_with_lining }))} keyboardType="decimal-pad" style={styles.input} placeholder="Leave blank if not applicable" /></View></View>
              <View style={styles.actions}><Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveItem()} style={[styles.button, styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Save changes'}</Text></Pressable><Pressable accessibilityRole="button" disabled={saving} onPress={() => setEditingId(null)} style={styles.button}><Text style={styles.cancelText}>Cancel</Text></Pressable></View>
            </View> : null}
          </View>
        </View>;
      })}</View></View> : null}
      {filteredExtra.length > 0 ? <View style={styles.section}><Text style={styles.sectionTitle}>Extra-work & finishing rates</Text><View style={styles.extraList}>{filteredExtra.map((item) => <View key={item.id} style={styles.extraRow}>
        <View style={styles.extraCopy}><Text style={styles.extraName}>{item.name}</Text><Text style={styles.extraSubtitle}>{item.design_code ? `${item.design_code} · ` : ''}{item.description || item.price_unit || 'Finishing service'}</Text></View>
        <Text style={styles.extraAmount}>{money(item.service_price)}<Text style={styles.extraUnit}> / {item.price_unit?.replace(/^per\s+/i, '')}</Text></Text>
        <Pressable accessibilityRole="button" onPress={() => beginEdit(item)} style={styles.extraEdit}><Text style={styles.extraEditText}>Edit</Text></Pressable>
        {editingId === item.id ? <View style={styles.extraEditor}><View style={styles.formRow}><View style={styles.inputGroup}><Text style={styles.label}>Rate (₹)</Text><TextInput value={draft.service_price} onChangeText={(service_price) => setDraft((current) => ({ ...current, service_price }))} keyboardType="decimal-pad" style={styles.input} /></View><View style={styles.inputGroup}><Text style={styles.label}>Unit</Text><TextInput value={draft.price_unit} onChangeText={(price_unit) => setDraft((current) => ({ ...current, price_unit }))} style={styles.input} /></View></View><View style={styles.actions}><Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveItem()} style={[styles.button, styles.saveButton, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? 'Saving…' : 'Save changes'}</Text></Pressable><Pressable onPress={() => setEditingId(null)} style={styles.button}><Text style={styles.cancelText}>Cancel</Text></Pressable></View></View> : null}
      </View>)}</View></View> : null}
    </>}
  </PageFrame>;
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }, headingCopy: { flex: 1, minWidth: 220 }, eyebrow: { color: colors.wine, fontSize: 12, fontWeight: '500', marginBottom: 5 }, title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 27 }, subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  addButton: { minHeight: 42, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: colors.wine, borderRadius: radius.control, paddingHorizontal: 16 }, addIcon: { color: '#fff', fontSize: 19, lineHeight: 20 }, addText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  toolbar: { minHeight: 64, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, padding: 12 }, searchWrap: { flex: 1, flexBasis: 280, minWidth: 210, height: 42, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 12, backgroundColor: colors.surfaceSoft }, searchIcon: { color: colors.muted, fontSize: 21 }, search: { flex: 1, minWidth: 0, height: 42, color: colors.ink, fontSize: 13 }, filters: { flexDirection: 'row', gap: 7 }, filterChip: { minHeight: 36, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, backgroundColor: colors.surface }, filterChipActive: { borderColor: colors.wine, backgroundColor: colors.wineSoft }, filterText: { color: colors.ink, fontSize: 12, fontWeight: '500' }, filterTextActive: { color: colors.wine, fontWeight: '600' },
  section: { gap: 10 }, sectionTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 18 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 }, gridWide: { gap: 16 }, itemCard: { width: '100%', overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section }, itemCardWide: { width: '48%', flexGrow: 1 }, itemCardEditing: { borderColor: '#C9A1A3' },
  photoFrame: { height: 172, position: 'relative', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#E9E2DA', borderBottomWidth: 1, borderColor: colors.line }, coverImage: { width: '100%', height: '100%' }, photoPlaceholder: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', gap: 6 }, photoBadge: { position: 'absolute', top: 10, left: 10, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.94)' }, photoBadgeText: { color: colors.ink, fontSize: 10, fontWeight: '600' }, photoAddButton: { position: 'absolute', right: 10, bottom: 10, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.96)', borderWidth: 1, borderColor: colors.line }, photoAddText: { color: colors.wine, fontSize: 11, fontWeight: '600' }, photoGallery: { gap: 5 }, photoThumbs: { flexDirection: 'row', gap: 7 }, photoThumb: { width: 52, height: 52, overflow: 'hidden', borderRadius: 8, borderWidth: 1, borderColor: colors.line }, photoThumbActive: { borderColor: colors.wine, borderWidth: 2 }, photoThumbImage: { width: '100%', height: '100%' }, photoIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: '#F8F5F2' }, photoGlyph: { color: colors.wine, fontSize: 17 }, photoTitle: { color: colors.ink, fontSize: 13, fontWeight: '600' }, photoHint: { color: colors.muted, fontSize: 11 }, cardBody: { padding: 16, gap: 10 }, itemMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, category: { color: colors.wine, fontSize: 11, fontWeight: '600' }, designCode: { color: colors.muted, fontSize: 12 }, name: { color: colors.ink, fontFamily: 'Georgia', fontSize: 18 }, description: { minHeight: 34, color: colors.muted, fontSize: 12, lineHeight: 17 },
  priceRow: { minHeight: 56, flexDirection: 'row', alignItems: 'stretch', borderRadius: 10, borderWidth: 1, borderColor: colors.line, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: colors.surfaceSoft }, priceCell: { flex: 1, justifyContent: 'center', gap: 4 }, priceDivider: { width: 1, backgroundColor: colors.line, marginHorizontal: 10 }, priceLabel: { color: colors.muted, fontSize: 10.5 }, priceAmount: { color: colors.ink, fontSize: 14, fontWeight: '600' }, editButton: { minHeight: 39, alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 13 }, editGlyph: { color: colors.muted, fontSize: 14 }, editButtonText: { color: colors.ink, fontSize: 12, fontWeight: '500' },
  extraList: { overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section }, extraRow: { minHeight: 58, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }, extraCopy: { flex: 1, minWidth: 180, gap: 3 }, extraName: { color: colors.ink, fontSize: 13, fontWeight: '500' }, extraSubtitle: { color: colors.muted, fontSize: 11 }, extraAmount: { color: colors.ink, fontSize: 13, fontWeight: '600' }, extraUnit: { color: colors.muted, fontWeight: '400', fontSize: 11 }, extraEdit: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 }, extraEditText: { color: colors.wine, fontSize: 11, fontWeight: '600' }, extraEditor: { width: '100%', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  createPanel: { gap: 12, padding: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section }, editForm: { gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 13 }, formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, inputGroup: { flex: 1, flexBasis: 160, minWidth: 140, gap: 5 }, label: { color: colors.ink, fontSize: 11, fontWeight: '600' }, input: { minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: '#fff', color: colors.ink, fontSize: 13 }, descriptionInput: { minHeight: 68, textAlignVertical: 'top' }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, button: { minHeight: 40, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 13, backgroundColor: colors.surface }, saveButton: { backgroundColor: colors.wine, borderColor: colors.wine }, saveText: { color: '#fff', fontSize: 12, fontWeight: '600' }, cancelText: { color: colors.wine, fontSize: 12, fontWeight: '600' }, disabled: { opacity: 0.55 },
});
