# Wisden

**Wear · Stitch · Shine**  
Boutique management for mobile and web.

## Project status

`app/` contains the Expo app for iOS, Android, and web, with owner email/password sign-in, account creation, customer entry, workbook-backed catalogue/measurement pages, and connected owner data views. The hosted Supabase project **Wisden** is connected under **Wise**, with the owner-workspace schema and indexes applied. The workbook catalogue and measurement definitions seed each owner workspace on first sign-in; the HTML pages remain design and workflow references.

## Product direction

- **Release 1:** private owner workspace for customers, garment-specific measurements, editable prices, per-garment orders, order progress, photos, dated material purchases, combined material availability, payments, reports, and in-app notifications.
- **Later release:** customer sign-in for each customer's own permitted measurements, invoices/payment details, and order progress.
- **Not in current scope:** membership, WhatsApp/SMS notifications, online payments, supplier portal, payroll, and full warehouse/accounting tools.

## Planned technology

- Expo + React Native + TypeScript + Expo Router for iOS, Android, and web.
- Supabase PostgreSQL, Auth, Storage, and Row Level Security for backend and data protection.
- SQL migrations as the version-controlled database schema source of truth.

See [the architecture and database plan](wisden-architecture-database-plan.md) for the proposed table relationships, workflows, release boundaries, and security model.

## Project references

- [UI design exploration](wisden-design-system.html) — provisional visual tokens and interactive component examples; not a final design system.
- [Owner workflow prototype](wisden-admin-flow.html) — sample admin screens and use cases.
- [Project setup and decisions](docs/PROJECT_SETUP.md) — confirmed decisions, open questions, and setup sequence.

## Start the app

```bash
cd app
npm install
npm run web       # browser
npm run start     # Expo development server for iOS and Android
```

Copy `app/.env.example` to `app/.env.local` when backend setup resumes, then fill in the project URL and publishable key. Never put a Supabase secret/service-role key in this client app.

The versioned schema migrations are stored locally and have been applied to Supabase. The workspace is tenant-scoped and currently has no owner account, so workbook catalogue rows will be inserted when you create and confirm the first owner account. No complete customer, order, purchase, or payment rows were present in the workbook. See [project setup and decisions](docs/PROJECT_SETUP.md) for the schema scope and unresolved inventory costing behavior.
