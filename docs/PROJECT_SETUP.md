# Wisden project setup and decision log

**Last updated:** 2026-12-05  
**Stage:** app foundation scaffolded; Wisden Supabase project connected and initial schema applied.

## Confirmed product decisions

| Topic | Decision |
|---|---|
| Product name and brand | Wisden, “Wear · Stitch · Shine”, using the supplied burgundy and warm-cream brand direction. |
| Design system | Provisional visual exploration only. Colors, typography, controls, and component styling remain open to revision after review. |
| Platforms | Mobile app and web app. Proposed shared client: Expo, React Native, TypeScript, Expo Router. |
| Backend | Supabase project `Wisden` in organization `Wise` (project ref `hyyidjsojaumvbgycorc`), using PostgreSQL, Auth, Storage, and Row Level Security. |
| First user | Owner/admin only during the pilot. |
| Price catalogue | Store separate editable values for with lining and without lining. Blank/unclear values need owner confirmation. |
| Catalogue media | Multiple photos per design. One cover photo plus optional additional ordered reference photos. |
| Measurement records | Dated customer records by garment-specific profile. Field sets differ by profile; old records are retained. |
| Material purchases | Keep every dated receipt and line item in history; show matching material/variant quantities combined in an available-material overview. |
| Notifications | In-app owner notifications in the first release. WhatsApp and SMS are deferred. |
| Customer access | Later release. Customers may see only their own permitted measurements, invoices/payment details, and order progress. |
| Membership | Out of scope for now; do not build membership tables or screens in the first release. |
| Workbook checklist | The owner-only boutique setup checklist is not an app workflow. |

## Open decisions to revisit before data entry and workflow implementation

These are intentionally recorded as undecided; do not make them implicit implementation rules.

| Open question | Current status / reason |
|---|---|
| How to allocate material cost when one order consumes material from purchases with different rates | **Undecided.** Options include owner-selected receipt/lot, FIFO, or weighted average. Review later with the owner. Current schema preserves each receipt line’s rate and inventory usage facts, with optional receipt-line traceability; it does not calculate allocated cost or profit. |
| Whether to support unit conversions, such as centimetres and metres | **Undecided.** Group availability by exact material, variant, and unit. Never sum different units without an approved conversion rule. |
| Exact initial garment measurement profiles and fields | **To confirm.** The UI should support separate profiles, such as blouse, kurta/top, frock/one-piece, pant/sharara bottom, and custom, but the field list needs owner review. |
| Owner sign-in method | Email/password, as implemented for the owner pilot. Supabase email confirmation may be required before the first sign-in. |
| Phase 2 customer-visible data | **To define later.** Decide which measurement values, invoice/payment fields, notes, and photos are visible to customers. |
| Staff access | **Not needed for pilot.** Keep a business membership model in the architecture so future staff roles can be added safely, but do not create staff UI in the first release. |
| Exact duplicate-customer behavior | **To confirm.** Initial recommendation is warn on a matching normalized mobile number while allowing shared family phone numbers when the owner confirms. |

## Material data behavior to preserve while costing is undecided

1. Save each purchase as a dated receipt and one or more material lines with quantity, unit, rate, supplier/shop, and optional order link.
2. Keep the receipt and line history. A later purchase of the same material does not replace the old row or rate.
3. Group only matching material, variant/colour, and unit in the availability view.
4. Show total received, recorded used/allocated, and current available quantity.
5. Record material use against the relevant order and preserve its source receipt/rate where known.
6. Do not label an estimated-profit figure as final while the cost allocation method remains undecided. Keep raw usage and receipt facts available for a later calculation rule.
7. Keep customer-supplied fabric separate from boutique-owned inventory.

## Current folder layout

```text
wisden/
  app/                         Expo app routes and platform UI
  supabase/migrations/         ordered SQL schema and policy migrations
  docs/                        product, architecture, and decision records
```

## Application data access boundary

Screens and hooks call provider-neutral functions exported from `app/src/services/index.ts`. Their contracts and application-facing data models live in `app/src/services/contracts.ts`. Database queries, Supabase Auth calls, the Supabase client configuration, and generated Supabase database types live under `app/src/services/providers/supabase/`.

The intended dependency direction is:

```text
Screens and hooks → Wisden service contracts → Supabase provider adapter → Supabase
```

UI code must not import the Supabase client, generated database types, SDK, or query APIs. To replace the backend, implement the same service contracts in another provider and change the provider binding in `app/src/services/index.ts`; screen and hook code should stay unchanged as long as the Wisden service contract remains the same.

Current planning artifacts remain at the repository root for easy review. Shared domain/data packages can be introduced as workflows become concrete.

## Implementation sequence

1. Review the provisional design language in `wisden-design-system.html` as the app screens evolve.
2. Confirm the first garment measurement profiles and fields.
3. ~~Create and connect the Wisden hosted Supabase project.~~ Completed: project is active in `Wise`; app URL and publishable key are stored in the ignored local `.env.local` file.
4. ~~Review and apply the versioned schema migration.~~ Completed. The first owner sign-in seeds the workbook catalogue and measurement field definitions into that owner’s workspace.
5. Continue the first vertical slice: create an owner account, bootstrap the Wisden business, add customers, and record garment measurements.
6. Add catalogue photo uploads, design pricing, and per-garment orders.
7. Finish dated purchase receipts, inventory summaries, payments, and reporting while keeping cost allocation undecided.
8. Add customer-facing access only as a separately reviewed phase with explicit RLS and safe data projections.

The app includes owner sign-in and sign-up screens, responsive navigation, a live dashboard, customer creation, and database-backed catalogue, measurement-profile, order, purchase, payment, notification, and settings views. Owner account onboarding bootstraps the `Wisden` business, workbook catalogue rows, and measurement field definitions. Order creation, measurement capture, purchase entry, and payment entry remain implementation work.

## Initial migration scope

`supabase/migrations/20261205101944_initial_wisden_schema.sql` defines the first owner-only tables for businesses, customers, garment-specific measurement profiles and history, catalogue items and multiple photos, garment orders and status history, payments, dated material receipts and lines, inventory movements, and in-app notifications. `supabase/migrations/20261205102113_index_business_foreign_keys.sql` adds foreign-key indexes. `supabase/migrations/20261205103501_seed_workbook_catalogue_and_workspace_bootstrap.sql` adds the owner bootstrap and workbook seeds. All three are applied to the hosted project. Row-level security scopes records to the business owner. Membership workflows and customer accounts are excluded. Receipt rates are retained without selecting a costing or unit-conversion rule.

## Workbook import mapping

The workbook has 21 populated price rows, including 12 garment designs and 9 extra-work rates. Missing lining prices stay `NULL`; extra-work prices are stored separately with per-garment, per-metre, per-design, or per-zip units. Workbook “Add photo here” cells are placeholders, not image uploads. The measurement sheet provides 15 inch-based fields; its free-form notes column maps to measurement-record notes. The customer row `C001` has no name or contact details, and the other customer/order/purchase/payment/stock sheets contain no complete data rows, so those are not seeded. Membership and owner checklist tabs remain out of scope.

## Source requirements

The SRS and workbook are source material for the product requirements. Their contents do not override the decisions recorded above when the owner has clarified or changed a requirement.
