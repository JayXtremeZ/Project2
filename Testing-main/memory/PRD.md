# Landlord OS — Product Requirements

## Original Problem Statement
> using this as a reference/blueprint, make me a Landlord database system application. White Label, and fully customizable for any user/client who buys it.

Plus expanded scope (Feb 2026): Layer-1 cloud SaaS that will later sync with a Layer-2 offline-first desktop app (Electron + SQLite, built externally).

## User Personas
1. **Owner / Landlord** — buys white-label workspace, manages portfolio, invites staff.
2. **Admin** — full data + brand control inside a workspace.
3. **Staff** — day-to-day data entry on tenants, payments, maintenance.
4. **Viewer / Accountant** — read-only access.

## Core Requirements (locked)
- Multi-tenant: each client = isolated workspace (data scoped by workspace_id).
- White-label: logo, hero banner, 6-color palette, tagline, login text, day/night theme — per workspace.
- Currency PGK default, customizable per workspace.
- API-first: every feature has REST endpoint (`/api/*`).
- Sync-friendly schema: UUID + `created_at` + `updated_at` on every record.
- Auth: JWT email/password + Emergent Google OAuth (httpOnly cookies).

## What's been implemented (Phase 1 — 25 Apr 2026)
- JWT auth (register/login/logout/me/refresh) with brute-force lockout.
- Multi-tenant data isolation (12 entity collections via generic CRUD factory).
- Properties, Units, Tenants, Rental Register, Maintenance, Insurance, Valuation, Utilities (Water/LandRates/Garbage), Expenses, Invoices.
- Brand Studio (live preview, palette, hero/banner URL, theme).
- Dashboard summary + Monthly Summary.
- Sidebar + topbar layout with Outfit/Plus Jakarta Sans/JetBrains Mono.

## What's been implemented (Phase 2 — 26 Apr 2026)
- Emergent Google OAuth (`/auth/emergent/session`), unified cookie auth.
- Object storage integration (Emergent objstore).
- Document upload + Claude Sonnet 4.5 classification (Receipt / Invoice / Tenant Info / Property Info / Maintenance / Unknown) with rule-based fallback.
- Stateless `/api/documents/classify` endpoint (offline-client-ready).
- Documents module (cards, AI badges, manual reclassify, soft-delete, download).
- Workspace + RBAC: members CRUD, owner/admin/staff/viewer roles, `X-Workspace-Id` header.
- Analytics overview (6-month trends, expense mix pie, occupancy, net cash flow bar).
- Full workspace export `/api/export/all` (sync-friendly JSON).
- PWA manifest + responsive sidebar (mobile hamburger, 390px tested).

## Test coverage
- 41/41 backend pytest cases (22 Phase 1 + 19 Phase 2) — auth, brute force, brand, multi-tenant isolation, all 12 CRUDs, dashboard, members RBAC, documents AI lifecycle, analytics, export.
- Frontend: login (email + Google button), dashboard, all CRUD pages, Documents upload + AI badge, Analytics charts, Members invite, mobile sidebar.

## Backlog
### P1 — next iteration
- Email reminders for rent due (Resend integration).
- Google Drive picker (browse + import files into Documents).
- Auto-link extracted document fields to existing entities (e.g. Receipt → match tenant by name → attach as Invoice payment).
- Rate limiting + content-type validation on uploads.
- Streaming downloads for large files.
- Split server.py into modules (auth/documents/members/analytics).

### P2
- Workspace switcher UI in topbar (uses `/api/workspaces`).
- Notification centre (rent due, lease expiring, insurance ending).
- CSV import per entity.
- Audit log per workspace.
- Service-worker offline cache (true PWA offline reads).

### P3
- Stripe subscription billing per workspace (SaaS monetisation).
- Layer-2 sync API for the future Electron + SQLite desktop client.
- Tenant self-service portal.

## What's been implemented (Phase 3 — 26 Apr 2026)
- **Google Drive integration**: per-user OAuth, file picker (`/api/drive/files`), import with auto-classification (`/api/drive/import/:id`).
- **Notification centre**: `/api/notifications` (list/unread-count/read/mark-all/delete) + bell in topbar with badge + dropdown UI.
- **Rent-due scanner**: `POST /api/notifications/scan-rent-due` (idempotent, generates `rent.overdue` and `rent.due_soon`).
- **Auto-link extracted document fields** to existing tenants/properties on upload AND drive import.
- **Workspace switcher**: topbar chip + dropdown using `/api/workspaces` (sets `X-Workspace-Id` header).
- **Sync API for offline desktop client**: `GET /api/sync/pull?since=` and `POST /api/sync/push` (last-write-wins by `updated_at`).
- **Printable views**: `/app/print/:kind/:id` for receipt / invoice / rent / maintenance / document — branded with company name + currency, dedicated print CSS.
- **PWA service worker** (production only): network-first for `/api/*` GETs, cache-first for app shell.
- **Settings page** with Google Drive connect / disconnect / search / import.

## Test coverage
- 55/55 pytest cases (22 P1 + 19 P2 + 14 P3) — auth, brute force, brand, multi-tenant isolation, all 12 CRUDs, dashboard, members RBAC, documents AI lifecycle (upload/list/get/update/download/soft-delete), auto-link to tenant, analytics, export, notifications full lifecycle + scan-rent-due RBAC, drive status/connect/files/import gating, sync pull/push (LWW + RBAC).
- Frontend: print view, notification dropdown, settings page with Drive setup, workspace chip + role badge, sidebar role filtering.

## Backlog
### P1 — next iteration
- Provide Google `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` and run live OAuth.
- Plug Resend API key; wire `_emit_notification` to also send email.
- Add cron / scheduled task to auto-run `scan-rent-due` daily (currently manual via bell button).
- Encrypt `drive_credentials.refresh_token` at rest (Fernet).
- Sign `state` param in OAuth callback (CSRF protection).
- Tighten `_auto_link_document` substring matcher (use word boundaries / fuzzy threshold).

### P2
- Pagination on `/api/sync/pull` for large datasets.
- Index `rental_register(user_id, due_date, status)` for scan performance.
- Notification retention/TTL.
- Split server.py into modules.

### P3
- Stripe subscription billing per workspace.
- Tenant self-service portal.
- Layer-2 Electron + SQLite client (uses `/api/sync/*`).
