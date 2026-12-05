# Wisden architecture and database plan

**Status:** planning draft for review  
**Product:** Wisden, “Wear · Stitch · Shine”  
**Goal:** agree the application architecture, database boundaries, and business-data flow before implementation.

## 1. Product decisions carried into this plan

- Release 1 is a private, owner-first pilot. Customer sign-in is a later release.
- React Native is the preferred app technology; the product needs iOS, Android, and web access.
- Supabase is the backend: PostgreSQL, Auth, Storage, and Row Level Security (RLS).
- Garment prices stay editable and separate for **with lining** and **without lining**. A blank price requires an owner decision.
- Measurement records are dated and garment-profile-specific. A blouse profile and a pant profile have different fields; old records remain available.
- Catalogue reference images and order-specific images are distinct. An order may have its own design/progress photos.
- A catalogue design may have multiple reference photos, with one designated cover image and optional additional images in an ordered gallery.
- The material purchase view keeps each dated receipt and also groups matching material variants into a combined available balance.
- In-app owner notifications are in scope. WhatsApp and SMS are deferred.
- Customer access is deferred. Later, a signed-in customer can see only their own permitted measurements, invoices/payment information, and order progress.
- Membership is excluded until a later planning decision.
- The workbook’s owner-only setup checklist is not an application module.

**Scope update:** the SRS describes leftover stock as a lightweight list and purchases as expense records. The requested cross-date material overview adds a lightweight on-hand inventory balance. This plan keeps the purchase ledger and inventory movement history separate, while showing both in the owner UI.

## 2. Recommended application architecture

### Client applications

Use **Expo + React Native + TypeScript + Expo Router** as the initial universal application. Expo Router supports navigation across native and web targets, and Expo supports web builds with React Native Web. This gives Wisden a shared screen and domain layer while allowing mobile-friendly and desktop-friendly layouts. See [Expo Router](https://docs.expo.dev/router/introduction/) and [Expo web](https://docs.expo.dev/workflow/web/).

- **Mobile:** iOS and Android app for the owner’s in-boutique use: quick customer lookup, measurement entry, order progress, material and payment recording, and photo capture.
- **Web:** responsive owner console for catalogue maintenance, customer history, larger order/purchase lists, and reports.
- **Shared:** TypeScript types, validation schemas, business rules, Supabase client, and data-access functions.
- **Platform-specific UI:** use platform-specific components only where desktop tables, file selection, or mobile camera/picker behavior needs a different presentation.

Expo’s current Supabase quickstart uses `@supabase/supabase-js` and a platform-appropriate persistent auth store. The exact session storage configuration should be selected when scaffolding and checked against the Expo SDK version chosen for the project. See [Supabase with Expo React Native](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native).

### Backend services

- **Supabase PostgreSQL:** the source of truth for customers, measurements, prices, orders, payments, purchases, stock movements, and notification records.
- **Supabase Auth:** owner authentication in Release 1; customer identity is added only when Phase 2 is authorized.
- **Supabase Storage:** private buckets for catalogue photos, order photos, and optional stock reference photos. Keep object paths scoped by business and protect upload/download through Storage RLS. Private buckets support authenticated access and time-limited signed URLs. See [Storage access control](https://supabase.com/docs/guides/storage/security/access-control) and [bucket fundamentals](https://supabase.com/docs/guides/storage/buckets/fundamentals).
- **RLS:** enforce business-level isolation in PostgreSQL for every client-accessible table. Do not rely on hiding screens or filtering in the UI. Supabase recommends RLS for tables exposed through the Data API. See [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).
- **Database functions (RPC):** use narrowly scoped Postgres functions for operations that must commit together, such as creating an order with its initial status history, receiving a purchase with its inventory movement, consuming stock against an order, and recording a payment. Database functions can be called by `rpc()`; default to invoker security and restrict execution. See [Database functions](https://supabase.com/docs/guides/database/functions).
- **Edge Functions:** reserve for external integrations or server-side tasks that need network calls. No WhatsApp/SMS function is needed for the initial release.
- **In-app notifications:** create database notification records for relevant events and show unread counts in the owner console/app. Scheduled reminders can be added after the event rules and delivery calendar are agreed.

### Client organization

```text
app/
  app/                       Expo Router routes: auth, owner tabs, detail screens
  src/features/              customers, measurements, catalogue, orders, materials,
                             payments, reports, notifications
  src/components/            shared UI and responsive form/table building blocks
  src/lib/supabase/           client configuration and generated database types
  src/lib/validation/         shared Zod schemas and form validation
  src/data/                   typed queries and mutation wrappers
supabase/
  migrations/                 ordered SQL migrations; reviewed and version-controlled
  seed.sql                    demo/initial catalogue data only
  functions/                  optional Edge Functions
```

The database migration files are the schema source of truth. Do not make production schema changes only through the dashboard. Use Supabase CLI migrations so local, preview, and production schemas can be reproduced. See [Local database migrations](https://supabase.com/docs/guides/local-development/database-migrations).

## 3. Release boundaries

### Release 1 — owner pilot

1. Owner sign-in and business workspace.
2. Customer register and search.
3. Garment measurement profiles and dated measurement history.
4. Editable price catalogue, including separate lining prices and reference photos.
5. One order per garment, price snapshot, order photos, status history, trial and delivery dates.
6. Dated material purchase receipts, combined available-material view, and usage against orders.
7. Separate payment transactions and calculated balances.
8. Dashboard, basic order-wise estimated-profit view, in-app owner notifications, and data export.

### Phase 2 — customer access

1. Customer account linked to one customer record.
2. Own-order and progress view.
3. Carefully selected own measurements, invoice/payment summary, and delivery details.
4. Customer-visible status notes and approved photos only.
5. Optional customer enquiries/feedback only after the owner workflow is stable.

Membership, online payment gateways, supplier portals, payroll, warehouse operations, automated social posting, and external messaging are outside the initial scope.

## 4. Database design principles

- Use UUID primary keys for joins and authorization. Use separate readable display numbers such as `CUS-0001`, `ORD-1042`, and `PAY-0205` for screens and customer communication.
- Put `business_id` on every business-owned row, even if the pilot starts with one boutique. This makes data isolation explicit and avoids redesign if Wisden supports more boutiques later.
- Store money as `numeric(12,2)` and currency as an ISO code (`INR` for the initial business). Do not store money as floating point.
- Store timestamps in UTC; store the business time zone on the business record and render local dates in the UI.
- Use foreign keys, check constraints, unique constraints, and indexes for core relationships and search columns.
- Preserve source/history facts: dated measurements, price snapshots on existing orders, status history, purchase receipts, inventory movements, and payment rows are not overwritten.
- Distinguish customer-billed material charges from the boutique’s actual material cost. They are different numbers with different purposes.
- Store only file paths/metadata in PostgreSQL; store image bytes in Supabase Storage.
- Use database views for derived balances and profit summaries, rather than manually maintained totals that can drift.

## 5. Proposed table groups

### A. Business, owner, and customer identity

| Table | Main fields and purpose |
|---|---|
| `businesses` | `id`, `owner_user_id`, `name`, `currency`, `timezone`, `measurement_unit`, `created_at`. One boutique workspace. |
| `business_members` | `business_id`, `user_id`, `role`, `created_at`. Release 1 may have only the owner; retain the table for future authorized staff roles. |
| `user_profiles` | `user_id` linked to Supabase Auth, display name and basic app profile. Keep auth secrets out of this table. |
| `customers` | `id`, `business_id`, `customer_code`, name, normalized mobile, address/area, preferred contact, first-order date, preferences/notes, archived timestamp. Warn on a matching phone; do not necessarily reject shared family phone numbers. |
| `customer_accounts` | Phase 2 only: `customer_id`, `auth_user_id`, verification/link state and consent metadata. This table is absent from owner-pilot behavior until customer login is enabled. |

Relationships: one business has many customers; one customer has many measurements, orders, payments (through orders), and notification-relevant events.

### B. Garment measurement profiles

| Table | Main fields and purpose |
|---|---|
| `measurement_profiles` | Stable profile key, display name, garment category, active flag. Seed examples: blouse, kurta/top, frock/one-piece, pant/sharara bottom, custom. |
| `measurement_profile_fields` | Profile, field key, label, input type, unit, display order, required/optional flag. Defines which fields the UI renders for each garment profile. |
| `measurement_records` | `id`, `business_id`, `customer_id`, `profile_id`, `measured_at`, fit notes, created by, created at. Each record is one dated profile for one customer. |
| `measurement_values` | `measurement_record_id`, `field_key`, numeric or text value. Allows each profile to have its own field set without a wide table full of irrelevant blanks. |

The UI loads fields from the selected profile. For a blouse it can show bust, under-bust, armhole, sleeve and neck depths; for pants it can show waist, hip, rise, inseam and leg opening. A new fitting creates a new dated record. An order stores the selected `measurement_record_id` as its reference; it does not copy a profile’s future edits onto a completed order.

### C. Catalogue and images

| Table | Main fields and purpose |
|---|---|
| `catalogue_items` | `id`, `business_id`, category, design/service name, notes/inclusions, `price_without_lining`, `price_with_lining`, active flag, created/updated timestamps. Either lining price may be null until configured. |
| `catalogue_price_history` | Item, both prior prices, changed by, changed at, reason. Retains quote configuration history. |
| `catalogue_media` | Item, storage object path, caption/alt text, sort order, primary-image flag, uploaded by/at. Supports a cover photo on the catalogue card and multiple additional design images in its gallery. |
| `catalogue_extras` | Optional extra-work item, unit of charge, current rate, active flag; e.g. lace per metre or zip per item. |

Catalogue photos are uploaded to a private bucket and displayed as thumbnails/cards in the owner catalogue. The order form may show the selected design image as a reference. Customer visibility remains off unless explicitly allowed in Phase 2.

### D. Orders and status

| Table | Main fields and purpose |
|---|---|
| `orders` | One row per garment, as required by the workbook. Includes `business_id`, order code, customer, order date, profile/measurement reference, catalogue item reference, lining choice, immutable design/price snapshot, fabric details, fabric source, required quantity, stitching charge, material charge to customer, other charges, generated order total, trial/delivery dates, current status, approval/remarks. |
| `order_status_history` | Order, previous status, new status, changed by, changed at, customer-visible note, private owner note. One row per status transition. |
| `order_media` | Order, storage path, media kind (reference, progress, final), visibility, caption, uploaded by/at. Internal is the default visibility. |
| `order_expenses` | Order, expense category, description, amount, date, optional receipt reference. Used for non-material direct costs entered for estimated-profit reporting. |

Keep the agreed catalogue values and selected lining price on the order as a snapshot. Later catalogue edits affect new quotes, not existing orders. A customer selecting multiple garments creates multiple order rows linked to the same customer.

### E. Purchases and available material

| Table | Main fields and purpose |
|---|---|
| `materials` | Canonical material/variant identity: material name, description, colour, stock unit, active flag. Different colours or incompatible units remain different material records. |
| `purchase_receipts` | `id`, `business_id`, purchase date/time, supplier/shop text, receipt reference, notes, created by. One real purchase event. |
| `purchase_lines` | Receipt, material, quantity, unit, unit rate, line total, optional linked order, notes. Each line remains dated and preserves its original rate. |
| `inventory_movements` | Material, optional purchase line, optional order, movement type (`receipt`, `consume`, `adjustment`, `return`), signed quantity delta, unit, unit-cost snapshot, note, actor, timestamp. Append-only movement history. |
| `inventory_balance_v` | Derived view grouped by business + material/variant + unit: total received, used/allocated, adjustments, available quantity, latest purchase date, and purchase value. |

**Repeat-purchase example:** buy 8 metres of ivory lace on one date and 5 metres on a later date. The two `purchase_lines` remain visible as separate dated entries. The material overview groups the same lace variant/unit and shows 13 metres received, less any recorded use or reservation. It never combines unlike colours or units. If material is used for an order, add a negative movement linked to that order and use the receipt rate (or agreed allocation method) for cost reporting.

For the pilot, avoid warehouse locations, lot expiry, reorder automation, supplier accounts, and valuation methods beyond direct consumption cost. Decide how to allocate cost if one order consumes material from more than one purchase receipt before implementing profit reports.

### F. Payments, summaries, notifications, and audit

| Table/view | Main fields and purpose |
|---|---|
| `payments` | One row per transaction: order, payment date, type (advance/part/final/refund), method, amount, reference, notes, actor. Do not replace earlier payments. Corrections are recorded as a new correcting/refund transaction with an audit link. |
| `order_balance_v` | Derived order value minus net payments (payments less refunds). |
| `order_financial_summary_v` | Order value, billed material amount, consumed material cost, other direct costs, total direct cost, estimated profit, delivery date and status. Clearly label profit as estimated. |
| `owner_notifications` | Business, target owner/user, type, title/body, related order, created at, read at. In-app channel only for Release 1. |
| `audit_events` | Business, actor, entity/table, record ID, action, timestamp and minimal change metadata for important edits. Do not copy sensitive measurement/photo contents into generic logs. |

Customer membership is intentionally absent from this schema draft. Add membership tables only after the owner confirms the plans and terms.

## 6. Main data workflows

### Owner setup and catalogue

1. Owner signs in; create or select the Wisden business workspace.
2. Import reviewed catalogue rows from the workbook into `catalogue_items` and `catalogue_extras`.
3. Confirm ambiguous or missing with/without-lining values; keep unconfirmed prices null.
4. Upload reference images to private Storage; save object paths and image order in `catalogue_media`.

### Customer, measurements, and order

1. Search by name, ID, or normalized phone; warn about possible duplicates before creating a second customer.
2. Choose a measurement profile. Render its configured fields and save a new dated `measurement_records` row plus values.
3. Start an order by selecting a customer, garment, catalogue design and lining option.
4. Show only matching measurement records for that profile; allow an explicit “no matching record” or new-measurement path.
5. Validate price availability. In one database transaction, create the order, persist the price/name snapshot, compute the order total, and write the initial status-history record.
6. Upload order/reference images and save `order_media` metadata. Use a new storage path for each upload rather than overwriting an object.

### Order progress

1. Owner changes status and enters a customer-facing note separately from the private note.
2. Write current status and append a status-history row atomically.
3. Create an in-app owner notification when a configured milestone or overdue condition occurs.
4. Phase 2 customer reads a restricted portal view and can never write owner-controlled status.

### Purchase and material use

1. Owner creates a dated receipt and one or more material lines.
2. In one transaction, create receipt/lines and positive inventory receipt movements.
3. The available-material view groups identical material/variant/unit across dates; the purchase history retains every receipt and price.
4. On use, select material and order, record quantity consumed, decrement the derived available amount through a negative movement, and store the cost basis used for that order.
5. Block negative balances by default; an owner correction/adjustment should require an explicit reason and audit event.

### Payment and reporting

1. Record each advance, part payment, final payment, or refund as a new `payments` row.
2. Derive remaining balance from the net transaction history.
3. Generate order-wise/month-wise estimates from orders, consumed material movements, and other direct expenses. Do not count a full bulk purchase as an order cost unless that quantity was actually allocated/consumed by the order.

## 7. Security model

### Release 1

- All business records are private to signed-in members of that business.
- RLS is enabled for every exposed business table; policies check `business_id` against authenticated membership.
- Storage object paths start with the business UUID and policies validate the same membership before upload, read, update, or delete.
- No Supabase service-role key is shipped in the mobile or web client. Client environment variables contain only the project URL and publishable key.
- Payment, stock movement, price changes, and status changes preserve actor/time history.

### Phase 2 customer access

- Link an Auth identity to exactly one customer record through `customer_accounts` after an owner-initiated/verified process.
- Customer RLS policies use the authenticated identity-to-customer link to scope customer-readable records.
- Do not grant customers direct reads on owner tables that include internal notes, costs, purchase information or profit data.
- Expose a deliberate customer-safe projection (for example a restricted view or RPC) containing only customer-visible order/status fields. Supabase views must be configured with `security_invoker=true` where appropriate so underlying RLS is respected. See [Supabase database views](https://supabase.com/docs/guides/database/views).
- Customer-visible measurements, invoices/payment summaries, notes, and images are individually permissioned. Default to hidden until the owner-facing setting and acceptance rules are defined.

## 8. Migration and implementation sequence

### Planning gate

- Confirm the data decisions in Section 9.
- Approve the measurement profile list and field definitions.
- Confirm the stock-balance definition and material-cost allocation rule.

### Technical foundation

1. Scaffold Expo/TypeScript/Expo Router app and a Supabase local project.
2. Create ordered SQL migrations, local seed data, RLS policies, storage buckets/policies, and generated TypeScript database types.
3. Import the price catalogue as reviewed seed data; do not import empty workbook templates or the owner setup checklist as application records.
4. Build owner authentication and responsive application shell.

### Vertical slices

1. Customers + search.
2. Measurement profiles + dated measurement histories.
3. Catalogue + photo upload + order creation and price snapshots.
4. Order status/history + order media.
5. Dated purchase receipts + grouped availability + material usage.
6. Payments + balance view.
7. Dashboard, reports, in-app notifications, export/backup workflow.
8. Customer portal design and RLS only after owner-pilot review.

## 9. Decisions to confirm before SQL migrations

1. **Material unit rules:** Should the first release support unit conversion (for example centimetres to metres), or require all receipts and usage for a material variant to use the same unit?
2. **Inventory scope:** Confirm that boutique-supplied purchases count toward the available-material overview, with the balance reduced when used/allocated. Customer-supplied fabric remains outside boutique stock.
3. **Material cost allocation:** When an order draws from multiple dated purchases at different rates, choose FIFO, manually selected receipt, or weighted-average cost. **Undecided and deferred.** Preserve each receipt’s date and rate and each usage event so a method can be selected later; do not lock a costing method into Release 1 before owner review.
4. **Catalogue photos — confirmed:** support multiple photos per design, with one cover image and optional additional ordered reference images.
5. **Measurement profiles:** Approve the initial garment profile list and exact field labels/ranges. The schema can support profile-specific fields without requiring every garment to share one form.
6. **Owner sign-in:** Choose email/password or passwordless email link for the private pilot.
7. **Customer visibility:** Later choose which measurement fields, invoice/payment details, notes, and media can be shown to customers.
8. **Business ownership:** Keep single-owner access for the pilot, while storing `business_id` and a membership relation so another authorized staff role can be added safely later.

## 10. References and source material

- Supplied product requirements: `Boutique_Management_App_Requirements_SRS.docx`.
- Supplied workbook: `Boutique_Business_Management_Final_10_Sheets_Rev3.xlsx`.
- Current UI exploration: `wisden-admin-flow.html`.
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [Expo web support](https://docs.expo.dev/workflow/web/)
- [Supabase Expo React Native quickstart](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native)
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase database functions](https://supabase.com/docs/guides/database/functions)
- [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control)
- [Supabase database views](https://supabase.com/docs/guides/database/views)
- [Supabase local migrations](https://supabase.com/docs/guides/local-development/database-migrations)
