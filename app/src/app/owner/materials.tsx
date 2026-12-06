import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { EmptyPanel, InlineNotice, LoadingText, PageFrame } from '@/src/components/OwnerPage';
import { useBusinessId } from '@/src/hooks/useBusinessId';
import { authService, wisdenDataService, type MaterialReceipt, type MaterialStockRow, type NewMaterialReceipt, type OwnerOrder } from '@/src/services';
import { colors, radius } from '@/src/theme/tokens';

type PageTab = 'availability' | 'receipts';
type Ownership = 'boutique' | 'customer';
type ReceiptLineDraft = { name: string; variant: string; quantity: string; unit: string; unit_rate: string; ownership: Ownership; order_id: string | null };
const today = () => new Date().toISOString().slice(0, 10);
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const quantity = (value: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 }).format(value);
const dateLabel = (value: string) => new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
const orderCode = (number: number) => `WSD-${String(number).padStart(4, '0')}`;
const emptyLine = (): ReceiptLineDraft => ({ name: '', variant: '', quantity: '', unit: 'm', unit_rate: '', ownership: 'boutique', order_id: null });

export default function MaterialsScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 960;
  const { businessId, loading: businessLoading, error: businessError } = useBusinessId();
  const [stock, setStock] = useState<MaterialStockRow[]>([]);
  const [receipts, setReceipts] = useState<MaterialReceipt[]>([]);
  const [orders, setOrders] = useState<OwnerOrder[]>([]);
  const [ownerName, setOwnerName] = useState('');
  const [tab, setTab] = useState<PageTab>('availability');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [purchasedAt, setPurchasedAt] = useState(today());
  const [supplier, setSupplier] = useState('');
  const [reference, setReference] = useState('');
  const [receiptNotes, setReceiptNotes] = useState('');
  const [receiptLines, setReceiptLines] = useState<ReceiptLineDraft[]>([emptyLine()]);
  const [usageMaterial, setUsageMaterial] = useState<MaterialStockRow | null>(null);
  const [usageAmount, setUsageAmount] = useState('');
  const [usageOrderId, setUsageOrderId] = useState<string | null>(null);
  const [usageNotes, setUsageNotes] = useState('');

  const loadData = useCallback(async () => {
    if (!authService.isConfigured) { setLoading(false); return; }
    if (businessLoading) return;
    if (!businessId) { setError(businessError || 'The owner workspace could not be found. Sign out and sign in again.'); setLoading(false); return; }
    setLoading(true);
    const [stockResult, receiptResult, orderResult] = await Promise.all([
      wisdenDataService.listMaterialStock(businessId),
      wisdenDataService.listMaterialReceipts(businessId),
      wisdenDataService.listOrders(businessId),
    ]);
    const queryError = stockResult.error ?? receiptResult.error ?? orderResult.error;
    if (queryError) setError(queryError);
    else {
      setStock(stockResult.data ?? []);
      setReceipts(receiptResult.data ?? []);
      setOrders(orderResult.data ?? []);
      setError('');
    }
    setLoading(false);
  }, [businessError, businessId, businessLoading]);

  useEffect(() => { void Promise.resolve().then(loadData); }, [loadData]);
  useEffect(() => { void authService.getSession().then(({ displayName }) => setOwnerName(displayName ?? '')); }, []);
  const filteredStock = useMemo(() => {
    const term = search.trim().toLowerCase();
    return stock.filter((row) => !term || `${row.name} ${row.variant} ${row.unit} ${row.order_number ? orderCode(row.order_number) : ''}`.toLowerCase().includes(term));
  }, [search, stock]);
  const filteredReceipts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return receipts.filter((receipt) => !term || `${receipt.supplier_name ?? ''} ${receipt.receipt_reference ?? ''} ${receipt.notes ?? ''} ${receipt.lines.map((line) => `${line.name} ${line.variant} ${line.order_number ? orderCode(line.order_number) : ''}`).join(' ')}`.toLowerCase().includes(term));
  }, [receipts, search]);

  async function saveReceipt() {
    if (!businessId) return;
    if (!purchasedAt.trim()) { setError('Enter the purchase date.'); return; }
    const lines = [] as NewMaterialReceipt['lines'];
    for (const line of receiptLines) {
      const itemName = line.name.trim();
      const count = Number(line.quantity);
      const rate = Number(line.unit_rate);
      if (!itemName || !line.unit.trim() || !Number.isFinite(count) || count <= 0 || !Number.isFinite(rate) || rate < 0) {
        setError('Each material needs a name, unit, positive quantity, and a valid rate.'); return;
      }
      if (line.ownership === 'customer' && !line.order_id) { setError('Choose the order linked to each customer-supplied material.'); return; }
      lines.push({ name: itemName, variant: line.variant.trim(), quantity: count, unit: line.unit.trim(), unit_rate: rate, customer_supplied: line.ownership === 'customer', order_id: line.ownership === 'customer' ? line.order_id : null });
    }
    setSaving(true); setError(''); setNotice('');
    const payload: NewMaterialReceipt = { purchased_at: purchasedAt, supplier_name: supplier.trim() || null, receipt_reference: reference.trim() || null, notes: receiptNotes.trim() || null, lines };
    const result = await wisdenDataService.recordMaterialReceipt(businessId, payload);
    setSaving(false);
    if (result.error) { setError(result.error); return; }
    setReceiptOpen(false); setPurchasedAt(today()); setSupplier(''); setReference(''); setReceiptNotes(''); setReceiptLines([emptyLine()]);
    setTab('receipts'); setNotice('Purchase receipt recorded and stock updated.'); await loadData();
  }

  async function saveUsage() {
    if (!businessId || !usageMaterial) { setError('Choose the material being used.'); return; }
    const amount = Number(usageAmount);
    if (!Number.isFinite(amount) || amount <= 0) { setError('Enter a quantity greater than zero.'); return; }
    if (usageMaterial.customer_supplied && !usageMaterial.order_id) { setError('The selected customer-supplied material is not linked to an order.'); return; }
    setSaving(true); setError(''); setNotice('');
    const result = await wisdenDataService.recordMaterialUsage(businessId, { material_id: usageMaterial.material_id, unit: usageMaterial.unit, quantity: amount, order_id: usageMaterial.customer_supplied ? usageMaterial.order_id : usageOrderId, notes: usageNotes.trim() || null });
    setSaving(false);
    if (result.error) { setError(result.error); return; }
    setUsageOpen(false); setUsageMaterial(null); setUsageAmount(''); setUsageOrderId(null); setUsageNotes(''); setNotice('Material usage recorded. Available stock updated.'); await loadData();
  }

  const closeForms = () => { setReceiptOpen(false); setUsageOpen(false); setError(''); };
  return <PageFrame>
    <View style={styles.heading}><View style={styles.headingCopy}><Text style={styles.eyebrow}>{ownerName ? `Good evening, ${ownerName}` : 'Good evening'}</Text><Text style={styles.title}>Materials</Text><Text style={styles.subtitle}>Available stock grouped by exact material, variant, and unit, kept separate from dated purchase receipts.</Text></View>
      <View style={styles.headingActions}><Pressable onPress={() => { closeForms(); setUsageOpen(true); setNotice(''); }} style={styles.secondaryButton}><Text style={styles.actionIcon}>✂</Text><Text style={styles.secondaryButtonText}>{desktop ? 'Record usage' : 'Use stock'}</Text></Pressable><Pressable onPress={() => { closeForms(); setReceiptOpen(true); setNotice(''); }} style={styles.primaryButton}><Text style={styles.actionIconLight}>▤</Text><Text style={styles.primaryButtonText}>{desktop ? 'Add purchase receipt' : 'Add receipt'}</Text></Pressable></View>
    </View>
    {receiptOpen ? <ReceiptForm orders={orders} lines={receiptLines} setLines={setReceiptLines} purchasedAt={purchasedAt} setPurchasedAt={setPurchasedAt} supplier={supplier} setSupplier={setSupplier} reference={reference} setReference={setReference} notes={receiptNotes} setNotes={setReceiptNotes} saving={saving} onSave={() => void saveReceipt()} onCancel={() => setReceiptOpen(false)} /> : null}
    {usageOpen ? <UsageForm stock={stock.filter((row) => row.available > 0)} orders={orders} selected={usageMaterial} setSelected={(row) => { setUsageMaterial(row); setUsageOrderId(null); }} amount={usageAmount} setAmount={setUsageAmount} orderId={usageOrderId} setOrderId={setUsageOrderId} notes={usageNotes} setNotes={setUsageNotes} saving={saving} onSave={() => void saveUsage()} onCancel={() => setUsageOpen(false)} /> : null}
    {error ? <InlineNotice>{error}</InlineNotice> : null}{notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
    <View style={styles.toolbar}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}><TabButton label={desktop ? 'Availability overview' : 'Availability'} active={tab === 'availability'} onPress={() => setTab('availability')} /><TabButton label={desktop ? 'Purchase receipts history' : 'Receipts'} active={tab === 'receipts'} onPress={() => setTab('receipts')} /></ScrollView><View style={styles.searchBox}><Text style={styles.searchIcon}>⌕</Text><TextInput value={search} onChangeText={setSearch} style={styles.searchInput} placeholder="Search material or colour…" placeholderTextColor={colors.muted} accessibilityLabel="Search materials" /></View></View>
    {loading ? <LoadingText /> : tab === 'availability' ? <Availability stock={filteredStock} desktop={desktop} /> : <ReceiptHistory receipts={filteredReceipts} desktop={desktop} />}
  </PageFrame>;
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.tab, active && styles.tabActive]}><Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text></Pressable>;
}

function OwnershipPill({ customer }: { customer: boolean }) {
  return <View style={[styles.ownershipPill, customer && styles.customerPill]}><Text style={[styles.ownershipText, customer && styles.customerText]}>{customer ? 'Customer-supplied' : 'Boutique-owned'}</Text></View>;
}

function Availability({ stock, desktop }: { stock: MaterialStockRow[]; desktop: boolean }) {
  if (!stock.length) return <EmptyPanel title="No material stock found" body="Record a purchase receipt to add stock to the availability overview." />;
  if (desktop) return <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.table}><View style={[styles.tableRow, styles.tableHeader]}><Text style={[styles.tableCell, styles.materialColumn, styles.tableHeading]}>Material & variant</Text><Text style={[styles.tableCell, styles.ownershipColumn, styles.tableHeading]}>Ownership</Text><Text style={[styles.tableCell, styles.numberColumn, styles.tableHeading]}>Received</Text><Text style={[styles.tableCell, styles.numberColumn, styles.tableHeading]}>Used</Text><Text style={[styles.tableCell, styles.numberColumn, styles.tableHeading]}>Available</Text></View>{stock.map((row) => <View key={row.key} style={styles.tableRow}><View style={[styles.tableCell, styles.materialColumn, styles.materialCopy]}><Text style={styles.materialName}>{row.name}</Text><Text style={styles.materialSub}>{row.variant ? `${row.variant} · ` : ''}{row.order_number ? `Order ${orderCode(row.order_number)} · ` : ''}Unit: {row.unit}</Text></View><View style={[styles.tableCell, styles.ownershipColumn]}><OwnershipPill customer={row.customer_supplied} /></View><Text style={[styles.tableCell, styles.numberColumn, styles.qtyText]}>{quantity(row.received)} {row.unit}</Text><Text style={[styles.tableCell, styles.numberColumn, styles.qtyMuted]}>{quantity(row.used)} {row.unit}</Text><Text style={[styles.tableCell, styles.numberColumn, styles.qtyAvailable, row.available <= 3 && styles.qtyLow]}>{quantity(row.available)} {row.unit}</Text></View>)}</View></ScrollView>;
  return <View style={styles.mobileList}>{stock.map((row) => <View key={row.key} style={styles.stockCard}><View style={styles.stockHead}><View style={styles.stockCopy}><Text style={styles.materialName}>{row.name}</Text><Text style={styles.materialSub}>{row.variant ? `${row.variant} · ` : ''}{row.order_number ? `${orderCode(row.order_number)} · ` : ''}Unit: {row.unit}</Text></View><OwnershipPill customer={row.customer_supplied} /></View><View style={styles.mobileMetrics}><Metric label="Received" value={`${quantity(row.received)} ${row.unit}`} /><Metric label="Used" value={`${quantity(row.used)} ${row.unit}`} /><Metric label="Available" value={`${quantity(row.available)} ${row.unit}`} tone={row.available <= 3 ? 'low' : 'normal'} /></View></View>)}</View>;
}

function Metric({ label, value, tone = 'normal' }: { label: string; value: string; tone?: 'low' | 'normal' }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={[styles.metricValue, tone === 'low' && styles.qtyLow]}>{value}</Text></View>;
}

function ReceiptHistory({ receipts, desktop }: { receipts: MaterialReceipt[]; desktop: boolean }) {
  if (!receipts.length) return <EmptyPanel title="No purchase receipts yet" body="Each receipt stays dated and itemized here, including separate purchases of the same material." />;
  return <View style={styles.receiptList}>{receipts.map((receipt) => <View key={receipt.id} style={styles.receiptCard}><View style={styles.receiptHeader}><View style={styles.receiptHeaderCopy}><Text style={styles.receiptDate}>{dateLabel(receipt.purchased_at)}</Text><Text style={styles.receiptMeta}>{[receipt.supplier_name, receipt.receipt_reference].filter(Boolean).join(' · ') || 'Purchase receipt'}</Text></View><Text style={styles.receiptTotal}>{money(receipt.total)}</Text></View>{receipt.notes ? <Text style={styles.receiptNotes}>{receipt.notes}</Text>:null}<View style={styles.receiptLines}>{receipt.lines.map((line) => <View key={line.id} style={styles.receiptLine}><View style={styles.receiptLineCopy}><Text style={styles.receiptLineName}>{line.name}{line.variant ? ` · ${line.variant}` : ''}</Text><Text style={styles.receiptLineDetail}>{quantity(line.quantity)} {line.unit} × {money(line.unit_rate)}{line.order_number ? ` · ${orderCode(line.order_number)}` : ''}</Text></View><Text style={styles.receiptLineTotal}>{money(line.line_total)}</Text></View>)}</View>{desktop ? <View style={styles.receiptFoot}><OwnershipPill customer={receipt.lines.some((line) => line.customer_supplied)} /><Text style={styles.receiptCount}>{receipt.lines.length} {receipt.lines.length === 1 ? 'item' : 'items'}</Text></View> : null}</View>)}</View>;
}

function ReceiptForm({ orders, lines, setLines, purchasedAt, setPurchasedAt, supplier, setSupplier, reference, setReference, notes, setNotes, saving, onSave, onCancel }: { orders: OwnerOrder[]; lines: ReceiptLineDraft[]; setLines: (lines: ReceiptLineDraft[]) => void; purchasedAt: string; setPurchasedAt: (value: string) => void; supplier: string; setSupplier: (value: string) => void; reference: string; setReference: (value: string) => void; notes: string; setNotes: (value: string) => void; saving: boolean; onSave: () => void; onCancel: () => void }) {
  const updateLine = (index: number, patch: Partial<ReceiptLineDraft>) => setLines(lines.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line));
  return <View style={styles.formCard}><View style={styles.formHeading}><View><Text style={styles.formTitle}>Add purchase receipt</Text><Text style={styles.formSubtitle}>Save each purchase by date and line item.</Text></View><Pressable onPress={onCancel}><Text style={styles.closeText}>Close</Text></Pressable></View>
    <View style={styles.formGrid}><Field label="Purchase date"><TextInput value={purchasedAt} onChangeText={setPurchasedAt} style={styles.input} placeholder="YYYY-MM-DD" /></Field><Field label="Supplier"><TextInput value={supplier} onChangeText={setSupplier} style={styles.input} placeholder="Optional supplier name" /></Field><Field label="Receipt reference"><TextInput value={reference} onChangeText={setReference} style={styles.input} placeholder="Invoice or receipt no." /></Field></View>
    {lines.map((line, index) => <View key={index} style={styles.receiptDraftLine}><View style={styles.formGrid}><Field label="Material"><TextInput value={line.name} onChangeText={(name) => updateLine(index, { name })} style={styles.input} placeholder="e.g. Silk lining" /></Field><Field label="Variant / colour"><TextInput value={line.variant} onChangeText={(variant) => updateLine(index, { variant })} style={styles.input} placeholder="e.g. Ivory" /></Field><Field label="Quantity"><TextInput value={line.quantity} onChangeText={(value) => updateLine(index, { quantity: value })} keyboardType="decimal-pad" style={styles.input} placeholder="0" /></Field><Field label="Unit"><TextInput value={line.unit} onChangeText={(unit) => updateLine(index, { unit })} style={styles.input} placeholder="m, pcs, spool" /></Field><Field label="Rate per unit (₹)"><TextInput value={line.unit_rate} onChangeText={(value) => updateLine(index, { unit_rate: value })} keyboardType="decimal-pad" style={styles.input} placeholder="0" /></Field></View>
      <View style={styles.pickerRow}><Text style={styles.pickerLabel}>Stock owner</Text><Pressable onPress={() => updateLine(index, { ownership: 'boutique', order_id: null })} style={[styles.choiceChip, line.ownership === 'boutique' && styles.choiceChipActive]}><Text style={[styles.choiceText, line.ownership === 'boutique' && styles.choiceTextActive]}>Boutique-owned</Text></Pressable><Pressable onPress={() => updateLine(index, { ownership: 'customer' })} style={[styles.choiceChip, line.ownership === 'customer' && styles.choiceChipActive]}><Text style={[styles.choiceText, line.ownership === 'customer' && styles.choiceTextActive]}>Customer-supplied</Text></Pressable>{lines.length > 1 ? <Pressable onPress={() => setLines(lines.filter((_, lineIndex) => lineIndex !== index))} style={styles.removeChip}><Text style={styles.removeText}>Remove item</Text></Pressable> : null}</View>
      {line.ownership === 'customer' ? <View style={styles.pickerRow}><Text style={styles.pickerLabel}>Order</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceScroll}>{orders.map((order) => <Pressable key={order.id} onPress={() => updateLine(index, { order_id: order.id })} style={[styles.choiceChip, line.order_id === order.id && styles.choiceChipActive]}><Text style={[styles.choiceText, line.order_id === order.id && styles.choiceTextActive]}>{orderCode(order.order_number)} · {order.customer_name}</Text></Pressable>)}</ScrollView></View> : null}
    </View>)}
    <Pressable onPress={() => setLines([...lines, emptyLine()])} style={styles.addLine}><Text style={styles.addLineText}>＋ Add another item</Text></Pressable>
    <Field label="Receipt notes"><TextInput value={notes} onChangeText={setNotes} style={[styles.input, styles.notesInput]} multiline placeholder="Optional notes for this purchase" /></Field>
    <FormActions saving={saving} saveLabel="Save receipt" onSave={onSave} onCancel={onCancel} />
  </View>;
}

function UsageForm({ stock, orders, selected, setSelected, amount, setAmount, orderId, setOrderId, notes, setNotes, saving, onSave, onCancel }: { stock: MaterialStockRow[]; orders: OwnerOrder[]; selected: MaterialStockRow | null; setSelected: (row: MaterialStockRow) => void; amount: string; setAmount: (value: string) => void; orderId: string | null; setOrderId: (id: string | null) => void; notes: string; setNotes: (value: string) => void; saving: boolean; onSave: () => void; onCancel: () => void }) {
  return <View style={styles.formCard}><View style={styles.formHeading}><View><Text style={styles.formTitle}>Record material usage</Text><Text style={styles.formSubtitle}>Stock decreases by the quantity used.</Text></View><Pressable onPress={onCancel}><Text style={styles.closeText}>Close</Text></Pressable></View>
    {stock.length ? <View style={styles.selectorList}>{stock.map((row) => <Pressable key={row.key} onPress={() => setSelected(row)} style={[styles.selectorItem, selected?.key === row.key && styles.selectorItemActive]}><View style={styles.selectorCopy}><Text style={styles.selectorName}>{row.name}{row.variant ? ` · ${row.variant}` : ''}</Text><Text style={styles.selectorMeta}>{row.customer_supplied ? `${orderCode(row.order_number ?? 0)} · Customer-supplied` : 'Boutique-owned'} · {quantity(row.available)} {row.unit} available</Text></View><View style={[styles.radio, selected?.key === row.key && styles.radioActive]} /></Pressable>)}</View> : <Text style={styles.formSubtitle}>No available stock to use.</Text>}
    {selected ? <><View style={styles.formGrid}><Field label={`Quantity used (${selected.unit})`}><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} placeholder="0" /></Field>{!selected.customer_supplied ? <Field label="Link to order (optional)"><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceScroll}>{orders.map((order) => <Pressable key={order.id} onPress={() => setOrderId(orderId === order.id ? null : order.id)} style={[styles.choiceChip, orderId === order.id && styles.choiceChipActive]}><Text style={[styles.choiceText, orderId === order.id && styles.choiceTextActive]}>{orderCode(order.order_number)}</Text></Pressable>)}</ScrollView></Field> : null}</View><Field label="Usage notes"><TextInput value={notes} onChangeText={setNotes} style={styles.input} placeholder="Optional" /></Field></> : null}
    <FormActions saving={saving} saveLabel="Record usage" onSave={onSave} onCancel={onCancel} />
  </View>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text>{children}</View>;
}

function FormActions({ saving, saveLabel, onSave, onCancel }: { saving: boolean; saveLabel: string; onSave: () => void; onCancel: () => void }) {
  return <View style={styles.formActions}><Pressable disabled={saving} onPress={onSave} style={[styles.primaryButton, saving && styles.dimmed]}><Text style={styles.primaryButtonText}>{saving ? 'Saving…' : saveLabel}</Text></Pressable><Pressable disabled={saving} onPress={onCancel} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Cancel</Text></Pressable></View>;
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14 }, headingCopy: { flex: 1, minWidth: 240 }, eyebrow: { color: colors.wine, fontSize: 12, fontWeight: '500', marginBottom: 5 }, title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 28 }, subtitle: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6, maxWidth: 820 }, headingActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, actionIcon: { color: colors.muted, fontSize: 18 }, actionIconLight: { color: '#fff', fontSize: 17 }, primaryButton: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 15, borderRadius: radius.control, backgroundColor: colors.wine }, primaryButtonText: { color: '#fff', fontSize: 13, fontWeight: '600' }, secondaryButton: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }, secondaryButtonText: { color: colors.ink, fontSize: 13, fontWeight: '500' }, dimmed: { opacity: 0.6 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, tabs: { flexDirection: 'row', gap: 5, padding: 5, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, tab: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 10 }, tabActive: { backgroundColor: colors.wineSoft }, tabText: { color: colors.muted, fontSize: 13, fontWeight: '500' }, tabTextActive: { color: colors.wine, fontWeight: '600' }, searchBox: { flex: 1, minWidth: 220, maxWidth: 390, height: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.surface }, searchIcon: { color: colors.muted, fontSize: 22 }, searchInput: { flex: 1, minWidth: 0, height: 42, color: colors.ink, fontSize: 13 },
  table: { minWidth: 740, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, tableHeader: { backgroundColor: colors.surfaceSoft }, tableRow: { minHeight: 70, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.line, paddingHorizontal: 16 }, tableCell: { justifyContent: 'center' }, materialColumn: { flex: 2.2, minWidth: 230 }, ownershipColumn: { flex: 1.4, minWidth: 145 }, numberColumn: { flex: 1, minWidth: 100, textAlign: 'right' }, tableHeading: { color: colors.muted, fontSize: 12, fontWeight: '600' }, materialCopy: { gap: 3 }, materialName: { color: colors.ink, fontSize: 14, fontWeight: '500' }, materialSub: { color: colors.muted, fontSize: 12 }, qtyText: { color: colors.ink, fontSize: 13, fontWeight: '600' }, qtyMuted: { color: colors.muted, fontSize: 13, fontWeight: '500' }, qtyAvailable: { color: '#9C631C', fontSize: 13, fontWeight: '700' }, qtyLow: { color: colors.red }, ownershipPill: { alignSelf: 'flex-start', borderRadius: 18, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.wineSoft }, ownershipText: { color: colors.wine, fontSize: 11, fontWeight: '500' }, customerPill: { backgroundColor: '#EAF1F5' }, customerText: { color: '#3F5D72' },
  mobileList: { gap: 12 }, stockCard: { gap: 12, padding: 15, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, stockHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }, stockCopy: { flex: 1, gap: 4 }, mobileMetrics: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 11 }, metric: { flex: 1, gap: 4 }, metricLabel: { color: colors.muted, fontSize: 11 }, metricValue: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  receiptList: { gap: 10 }, receiptCard: { gap: 10, padding: 15, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, receiptHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 }, receiptHeaderCopy: { flex: 1, gap: 3 }, receiptDate: { color: colors.ink, fontSize: 14, fontWeight: '600' }, receiptMeta: { color: colors.muted, fontSize: 12 }, receiptTotal: { color: colors.wine, fontSize: 14, fontWeight: '700' }, receiptNotes: { color: colors.muted, fontSize: 12 }, receiptLines: { borderTopWidth: 1, borderTopColor: colors.line }, receiptLine: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 8 }, receiptLineCopy: { flex: 1, gap: 3 }, receiptLineName: { color: colors.ink, fontSize: 13, fontWeight: '500' }, receiptLineDetail: { color: colors.muted, fontSize: 11 }, receiptLineTotal: { color: colors.ink, fontSize: 12, fontWeight: '600' }, receiptFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, receiptCount: { color: colors.muted, fontSize: 11 },
  formCard: { gap: 12, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: radius.section, backgroundColor: colors.surface }, formHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, formTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 19 }, formSubtitle: { color: colors.muted, fontSize: 12, marginTop: 4 }, closeText: { color: colors.wine, fontSize: 12, fontWeight: '600' }, formGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, field: { flex: 1, minWidth: 160, gap: 5 }, fieldLabel: { color: colors.ink, fontSize: 11, fontWeight: '600' }, input: { minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: colors.surfaceSoft, color: colors.ink, fontSize: 13 }, notesInput: { minHeight: 64, textAlignVertical: 'top' }, receiptDraftLine: { gap: 10, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surfaceSoft }, pickerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 }, pickerLabel: { color: colors.muted, fontSize: 11, fontWeight: '600', marginRight: 3 }, choiceScroll: { flexDirection: 'row', gap: 6 }, choiceChip: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }, choiceChipActive: { borderColor: colors.wine, backgroundColor: colors.wineSoft }, choiceText: { color: colors.ink, fontSize: 11 }, choiceTextActive: { color: colors.wine, fontWeight: '600' }, removeChip: { marginLeft: 'auto', paddingHorizontal: 8, paddingVertical: 7 }, removeText: { color: colors.red, fontSize: 11 }, addLine: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 10 }, addLineText: { color: colors.wine, fontSize: 12, fontWeight: '600' }, formActions: { flexDirection: 'row', gap: 8 },
  selectorList: { gap: 6 }, selectorItem: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 10 }, selectorItemActive: { borderColor: colors.wine, backgroundColor: colors.wineSoft }, selectorCopy: { flex: 1, gap: 3 }, selectorName: { color: colors.ink, fontSize: 12, fontWeight: '600' }, selectorMeta: { color: colors.muted, fontSize: 11 }, radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.line }, radioActive: { borderWidth: 5, borderColor: colors.wine },
});
