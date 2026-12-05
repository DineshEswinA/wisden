-- Add a one-workspace-per-owner bootstrap that seeds reviewed workbook data.
-- Customer/order/purchase sheets contained no usable records, so only the
-- populated price catalogue and measurement field definitions are seeded.

create unique index businesses_owner_user_id_uidx on public.businesses (owner_user_id);

alter table public.catalogue_items
  add column pricing_type text not null default 'garment'
    check (pricing_type in ('garment', 'extra_work')),
  add column service_price numeric(12,2)
    check (service_price is null or service_price >= 0),
  add column price_unit text,
  add constraint catalogue_items_pricing_shape_check check (
    (pricing_type = 'garment' and service_price is null and price_unit is null)
    or
    (pricing_type = 'extra_work' and service_price is not null and price_unit is not null)
  );

create or replace function public.bootstrap_owner_workspace(p_business_name text default 'Wisden')
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_business_id uuid;
  v_profile_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in is required to set up a Wisden workspace';
  end if;

  insert into public.businesses (owner_user_id, name)
  values (v_user_id, coalesce(nullif(trim(p_business_name), ''), 'Wisden'))
  on conflict (owner_user_id) do nothing
  returning id into v_business_id;

  if v_business_id is null then
    select b.id into v_business_id
    from public.businesses as b
    where b.owner_user_id = v_user_id;
  end if;

  insert into public.measurement_profiles (business_id, name, garment_type)
  values (v_business_id, 'Workbook measurement register', 'workbook_default')
  on conflict (business_id, garment_type) do nothing
  returning id into v_profile_id;

  if v_profile_id is null then
    select p.id into v_profile_id
    from public.measurement_profiles as p
    where p.business_id = v_business_id
      and p.garment_type = 'workbook_default';
  end if;

  insert into public.measurement_profile_fields
    (business_id, profile_id, field_key, label, unit, sort_order, is_required)
  select v_business_id, v_profile_id, f.field_key, f.label, 'in', f.sort_order, false
  from (values
    ('shoulder', 'Shoulder', 10),
    ('bust_chest', 'Bust / chest', 20),
    ('under_bust', 'Under bust', 30),
    ('waist', 'Waist', 40),
    ('hip', 'Hip', 50),
    ('armhole', 'Armhole', 60),
    ('sleeve_length', 'Sleeve length', 70),
    ('sleeve_round_upper_arm', 'Sleeve round / upper arm', 80),
    ('top_blouse_length', 'Top / blouse length', 90),
    ('front_neck_depth', 'Front neck depth', 100),
    ('back_neck_depth', 'Back neck depth', 110),
    ('pant_waist', 'Pant waist', 120),
    ('pant_hip', 'Pant hip', 130),
    ('pant_length', 'Pant length', 140),
    ('inseam', 'Inseam', 150)
  ) as f(field_key, label, sort_order)
  on conflict (profile_id, field_key) do nothing;

  insert into public.catalogue_items
    (business_id, name, design_code, garment_type, description,
     price_without_lining, price_with_lining, pricing_type, service_price, price_unit)
  select v_business_id, s.name, s.design_code, s.garment_type, s.description,
         s.price_without_lining, s.price_with_lining, s.pricing_type, s.service_price, s.price_unit
  from (values
    ('Peplum top', 'WIS-001', 'Top / Kurta', 'Gathered peplum; confirm fabric and finishing', 315.00::numeric, 415.00::numeric, 'garment', null::numeric, null::text),
    ('Side-knot top', 'WIS-002', 'Top / Kurta', 'Wrap / side-knot style', 350.00::numeric, 450.00::numeric, 'garment', null::numeric, null::text),
    ('Short top with piping', 'WIS-003', 'Top / Kurta', 'Piping design', 300.00::numeric, 400.00::numeric, 'garment', null::numeric, null::text),
    ('Short kurta', 'WIS-004', 'Top / Kurta', 'Basic cotton short kurta; no lace or embroidery', 275.00::numeric, 375.00::numeric, 'garment', null::numeric, null::text),
    ('Princess-cut blouse', 'WIS-005', 'Blouse', 'Boutique finish', 450.00::numeric, 550.00::numeric, 'garment', null::numeric, null::text),
    ('Normal blouse', 'WIS-006', 'Blouse', 'Basic blouse', 350.00::numeric, 450.00::numeric, 'garment', null::numeric, null::text),
    ('Sharara set – short top', 'WIS-007', 'Sharara', 'Top component', null::numeric, 650.00::numeric, 'garment', null::numeric, null::text),
    ('Sharara pant', 'WIS-008', 'Sharara', 'Elastic waist and bottom finish as discussed', 300.00::numeric, 400.00::numeric, 'garment', null::numeric, null::text),
    ('Sharara shawl', 'WIS-009', 'Sharara', 'Four-colour detailing; lining generally not applicable', 150.00::numeric, 150.00::numeric, 'garment', null::numeric, null::text),
    ('Normal-cut full frock', 'WIS-010', 'Full Frock', 'Bottom rolled-hem finishing included as discussed', 700.00::numeric, 850.00::numeric, 'garment', null::numeric, null::text),
    ('Princess-cut full frock', 'WIS-011', 'Full Frock', 'Bottom rolled-hem finishing included as discussed', 850.00::numeric, 1000.00::numeric, 'garment', null::numeric, null::text),
    ('Handmade party-wear frock', 'WIS-012', 'Kidswear', 'Indicative making charge; materials extra and handwork affects price', null::numeric, 1500.00::numeric, 'garment', null::numeric, null::text),
    ('Back knot', 'WIS-013', 'Extra Work', 'Per garment', null::numeric, null::numeric, 'extra_work', 30.00::numeric, 'per garment'),
    ('Piping making and attachment', 'WIS-014', 'Extra Work', 'Per garment', null::numeric, null::numeric, 'extra_work', 20.00::numeric, 'per garment'),
    ('Lace attachment', 'WIS-015', 'Extra Work', 'Per metre; lace material extra', null::numeric, null::numeric, 'extra_work', 10.00::numeric, 'per metre'),
    ('Machine embroidery – small', 'WIS-016', 'Extra Work', 'Per design; material / time may change price', null::numeric, null::numeric, 'extra_work', 75.00::numeric, 'per design'),
    ('Machine embroidery – medium', 'WIS-017', 'Extra Work', 'Per design; material / time may change price', null::numeric, null::numeric, 'extra_work', 125.00::numeric, 'per design'),
    ('Elastic attachment', 'WIS-018', 'Extra Work', 'Per garment', null::numeric, null::numeric, 'extra_work', 40.00::numeric, 'per garment'),
    ('Zip attachment', 'WIS-019', 'Extra Work', 'Per zip', null::numeric, null::numeric, 'extra_work', 40.00::numeric, 'per zip'),
    ('Bottom rolled hem', 'WIS-020', 'Extra Work', 'Per metre', null::numeric, null::numeric, 'extra_work', 20.00::numeric, 'per metre'),
    ('Back zigzag lace-up design', 'WIS-021', 'Extra Work', 'Per garment; charge more for complex work', null::numeric, null::numeric, 'extra_work', 100.00::numeric, 'per garment')
  ) as s(name, design_code, garment_type, description, price_without_lining,
         price_with_lining, pricing_type, service_price, price_unit)
  where not exists (
    select 1 from public.catalogue_items as existing
    where existing.business_id = v_business_id
      and existing.design_code = s.design_code
  )
  on conflict do nothing;

  return v_business_id;
end;
$$;

revoke all on function public.bootstrap_owner_workspace(text) from public;
revoke all on function public.bootstrap_owner_workspace(text) from anon;
grant execute on function public.bootstrap_owner_workspace(text) to authenticated;
