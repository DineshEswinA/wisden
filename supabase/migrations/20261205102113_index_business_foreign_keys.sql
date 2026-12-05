-- Add leading-column indexes for the business and relation foreign keys.
-- These support joins, deletes, and owner-scoped row-level security filters.

create index businesses_owner_user_id_idx on public.businesses (owner_user_id);
create index catalogue_media_business_id_idx on public.catalogue_media (business_id);
create index inventory_movements_material_id_idx on public.inventory_movements (material_id);
create index inventory_movements_order_id_idx on public.inventory_movements (order_id);
create index inventory_movements_purchase_line_id_idx on public.inventory_movements (purchase_line_id);
create index measurement_profile_fields_business_id_idx on public.measurement_profile_fields (business_id);
create index measurement_records_customer_id_idx on public.measurement_records (customer_id);
create index measurement_records_profile_id_idx on public.measurement_records (profile_id);
create index measurement_values_business_id_idx on public.measurement_values (business_id);
create index measurement_values_field_id_idx on public.measurement_values (field_id);
create index order_media_business_id_idx on public.order_media (business_id);
create index order_media_order_id_idx on public.order_media (order_id);
create index order_status_history_business_id_idx on public.order_status_history (business_id);
create index order_status_history_order_id_idx on public.order_status_history (order_id);
create index orders_catalogue_item_id_idx on public.orders (catalogue_item_id);
create index orders_customer_id_idx on public.orders (customer_id);
create index orders_measurement_record_id_idx on public.orders (measurement_record_id);
create index owner_notifications_related_order_id_idx on public.owner_notifications (related_order_id);
create index payments_order_id_idx on public.payments (order_id);
create index purchase_lines_material_id_idx on public.purchase_lines (material_id);
create index purchase_lines_receipt_id_idx on public.purchase_lines (receipt_id);
