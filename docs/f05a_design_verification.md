# F-05A: Barber Display Name — Design Verification Report

**Status:** IMPLEMENTED & VERIFIED
**Date:** 2026-09-25 (Updated 2026-09-26)
**M6-04 working tree:** PRESERVED (verified via `git status`)
**Baseline Commit:** `a423d920149684303907247cd620407ceea4b5c2`
**CI Verification:** Run `36166858670` (PASS)

---

## 1. Evidence Summary

### 1.1 PRD Evidence (canonical product requirements)

| Location | Verbatim text | Interpretation |
|----------|---------------|----------------|
| PRD §11.3 "Minimum Account Data" (L537) | `- display name;` listed under **Required** | `display_name` is a **mandatory** field for every user account — not optional, not M12-deferred, not barber-only. It applies to all roles at signup. |
| PRD §68 "Barber Public Profile" (L1811) | `- name;` listed as displayable content | The barber's name must be surfaceable from their public profile. This is the same field as §11.3. |
| PRD §70 "Barber Appointment Detail" (L1860) | `- customer display name;` | The barber-facing appointment view must expose the **customer's** display name. This is not a separate field — it is the §11.3 display name of the user with CUSTOMER role. |
| PRD §69 "Barber Dashboard" (L1841) | `- customer name;` | Barber home state shows customer name for each appointment. Again referencing the §11.3 display name. |
| PRD §133 "Open Product Questions" (L3280) | `2. exact barber names and real staff data;` listed as **intentionally not finalized** | The seed **content** (what actual name each barber is assigned) is an open question — but the **schema field** requirement is settled by §11.3. |

### 1.2 TECHNICAL_DESIGN.md Evidence

The TECHNICAL_DESIGN.md has **no schema-level column definition** for `display_name` in either `users` or `barber_profiles`. Section `## Database Schema` (L3133) explicitly marks all exact column names as *Deferred*. The document establishes domain separation:

- `User` identity → Identity domain (§7.1)
- `CustomerProfile` / `HairProfile` → separate from User (§7.2)
- `barber_profiles` → not documented at column level

**No Technical Design column placement decision exists.** The canonical requirement lives in the PRD (§11.3), but the exact table placement was never locked.

### 1.3 UX/UI Spec Evidence

- `/barbers/[slug]` includes `specialties`, `example cuts`, `next availability` — no field-level column spec.
- `BarberOption` component (L1350) is named but not field-specified.
- Barber portrait image ratio defined (4:5, L1753) — no name field placement spec.
- Registration form schema (`RegisterCustomerSchema`): only `email` + `password`. No `display_name`.

### 1.4 Actual Source Code (current state)

| Layer | Artifact | Current state |
|-------|----------|---------------|
| DB schema | `users` table (migration 0000) | `id, email, password_hash, role, status, email_verified_at, last_login_at, created_at, updated_at` — **no `display_name`** |
| DB schema | `barber_profiles` table (migration 0002) | `id, user_id, specialization, created_at, updated_at` — **no `display_name`** |
| Domain model | `packages/core/src/identity/models/user.ts` | `{ id, email, role, status, emailVerifiedAt, lastLoginAt, createdAt, updatedAt }` — **no `displayName`** |
| Domain model | `packages/core/src/barber/models/barber-profile.ts` | `{ id, userId, specialization, createdAt, updatedAt }` — **no `displayName`** |
| Contract/DTO | `PublicBarberDto` | `{ id, specialization }` only — **no display name** |
| Contract/DTO | `AdminBarberDto` | extends `PublicBarberDto` + `userId, createdAt, updatedAt` — **no display name** |
| Contract/DTO | `RegisterCustomerSchema` | `email + password` only — **no `displayName`** at all |
| Use case | `RegisterCustomerUseCase` | accepts `{ email, passwordRaw }` — **no display name input** |
| Use case | `ProvisionBarberProfileUseCase` | accepts `{ userId, specialization? }` — **no display name** |
| Use case | `ListBarbersUseCase` | returns raw `BarberProfile[]` — maps to `{ id, specialization }` |
| UI | `barber-step.tsx` (L157–161) | renders `barber.specialization ?? "Barber Profesional"` and `ID: {barber.id.slice(0,8)}` — confirmed fallback, no real name |
| Contracts | `displayName` anywhere in `packages/` | **Zero occurrences** |

---

## 2. Design Decision Analysis: `users.display_name` vs `barber_profiles.display_name`

### Option A — `users.display_name` (shared identity field)

**What it means:** Add a nullable `TEXT` column `display_name` to the `users` table, applying to all roles.

**Arguments FOR:**
1. PRD §11.3 places `display_name` under **Authentication Requirements** as minimum account data, alongside `email` and `password` — not under a role-specific section. This is a universal user identity field.
2. PRD §70 references `customer display name` in the barber view of an appointment. The customer is identified by their `users` row (the appointment stores `customer_id` → FK to `users.id`). Fetching the name from `users` is structurally simpler and avoids a cross-domain join through `barber_profiles`.
3. PRD §69 references `customer name` on the barber dashboard. Appointment data comes from `appointments.customer_id` → `users`. If the name is on `users`, no additional table join is needed.
4. The system explicitly separates `User` identity from `CustomerProfile` (TECHNICAL_DESIGN §7.2). `display_name` is identity metadata — it belongs with `email`, not with role-specific profile enrichment.
5. Admin users also benefit from having a display name (referenced in Admin UI in PRD but not separately specified).
6. AGENTS.md §12: UUID primary keys with clear naming. Placing the field on the identity table keeps the field co-located with the entity used for session/auth.

**Arguments AGAINST:**
1. Barbers are provisioned via admin invitation — the display name would need to be collected either at invitation time, at acceptance time, or separately by admin. This adds an input field to the invitation or acceptance flow.
2. Requires updating `RegisterCustomerSchema` (customer self-registration form) to include `displayName`, `RegisterCustomerUseCase`, the `users` schema/migration, and the `User` domain model.

---

### Option B — `barber_profiles.display_name` (barber-only profile field)

**What it means:** Add `display_name` only to `barber_profiles`, leaving `users` unchanged.

**Arguments FOR:**
1. Customers would continue to be identified by email fallback if not implemented separately.
2. No change to the customer registration flow.

**Arguments AGAINST:**
1. **Directly contradicts PRD §11.3.** The section says `display name` is required for every account, not only for BARBER accounts. Putting it only in `barber_profiles` would leave customers without the required display name field.
2. PRD §70 says the barber views `customer display name`. The customer has no `barber_profile`. If display name is only in `barber_profiles`, the customer appointment view cannot show a customer name at all.
3. Creates two separate systems for name storage: barber name in `barber_profiles`, customer name stored nowhere. This fragments identity further.
4. AGENTS.md §12 and §33 warn against forced domain complexity. Making `display_name` role-specific when the PRD does not make it role-specific adds spurious architecture without canonical support.

---

## 3. Recommendation

**Option A — `users.display_name` — is the only design consistent with the evidence.**

The PRD requirement at §11.3 is unambiguous: `display name` is a required field for every user account. It is scoped under Authentication Requirements, which applies to CUSTOMER, BARBER, and ADMIN alike. Option B satisfies the barber display-name symptom but fails the customer and Admin cases and contradicts the product requirement.

This is not a BLOCKED decision. The canonical requirement is clear. The only open question from PRD §133 item 2 ("exact barber names and real staff data") is about seed **content** — i.e., what actual name to put in the field for existing barbers — not whether the field should exist or where it lives.

---

## 4. Impact Analysis

### 4.1 Files Requiring Changes

| Layer | File | Change |
|-------|------|--------|
| DB Schema | `packages/database/src/schema/identity/users.ts` | Add `displayName: text("display_name")` (nullable, no server default) |
| Migration | `packages/database/migrations/0008_<name>.sql` | `ALTER TABLE "users" ADD COLUMN "display_name" text;` |
| Domain model | `packages/core/src/identity/models/user.ts` | Add `displayName: string \| null` to `User` interface |
| Domain repository | `packages/infrastructure/src/identity/postgres-user-repository.ts` | Include `display_name` in SELECT and INSERT; update all read/write mappings |
| Transport contract | `packages/contracts/src/identity.ts` | Add `displayName` to `RegisterCustomerSchema` (optional or required per product decision — see §5) |
| Use case | `packages/core/src/identity/use-cases/register-customer.ts` | Accept `displayName?: string \| null` in `RegisterCustomerInput` |
| Transport contract | `packages/contracts/src/barber.ts` | Add `displayName: string \| null` to `PublicBarberDto` and `AdminBarberDto`; update mapper functions |
| Use case | `packages/core/src/barber/use-cases/provision-barber-profile.ts` | No change needed (name comes from `users`, not from this use case) |
| API route | `apps/web/src/app/api/v1/auth/register/route.ts` | Pass `displayName` from request to use case |
| UI | `apps/web/src/components/reservation/barber-step.tsx` | Replace `barber.specialization ?? "Barber Profesional"` + ID prefix with `barber.displayName` as the primary label |
| UI | Registration form (customer) | Add display name field |
| UI | Barber provisioning flow (admin) | Add display name field for barber accounts |
| UI | Barber appointment detail, dashboard | Render `customerDisplayName` from appointment |

### 4.2 Appointment Context — Customer Name Exposure

The barber appointment view (PRD §70 — `customer display name`) requires that when a barber loads an appointment, they can see the customer's display name. The `appointments` table stores `customer_id → users.id`. The existing `GetAppointmentUseCase` returns the appointment record; the appointment detail page would need to additionally load `users.displayName` for the customer. This is a read-side enrichment, not a snapshot.

> [!IMPORTANT]
> Per TECHNICAL_DESIGN §13.1, the appointment snapshot stores `service_name_snapshot`, `service_duration_snapshot`, `service_price_snapshot`. Customer name is **not listed as a snapshot field** — it is referenced live from `users`. This is consistent with Option A (the name lives on `users`). Do not store a `customer_name_snapshot` unless a product decision is made to do so.

### 4.3 Barber Provisioning

When an Admin invites a Barber (via `staff_invitations`), the invitation flow currently stores only `email` and `role`. After invitation acceptance, the barber accepts and their `users` row is created. The `display_name` must be collected either:

- **At invitation time** (Admin provides the display name in the invitation — simpler for Admin control of naming)
- **At acceptance time** (Barber provides their own name when accepting — gives barber agency)

> [!WARNING]
> This is an **unresolved product sub-decision**. The PRD §133 item 2 says exact barber names are intentionally not finalized. Implementation must not silently invent a default. A product decision is required before implementing the invitation/acceptance flow for barbers.

### 4.4 Existing Users (Backfill)

The migration adds `display_name TEXT` as **nullable** with no default. This is safe for existing rows:
- All existing `users` rows will have `display_name = NULL`.
- No data is overwritten.
- Do NOT apply a generic default (e.g., `'Barber'`, email prefix, etc.) per the user's explicit instruction.
- Existing barbers will show `NULL` display name until updated by Admin.

The nullable field means UI code must handle the null case gracefully (fallback to something non-identifying until the field is populated).

### 4.5 Seed Data Impact

`packages/database/src/seeds/` (if seeds exist) must be updated to include `display_name` values for any seeded users. Seeded users must have a real name provided — not a generated default.

---

## 5. Open Sub-Decisions (Require Product Resolution Before Implementation)

The following decisions are **not resolvable from canonical documents** and must be explicitly made before implementation:

| # | Decision | Options | Impact |
|---|----------|---------|--------|
| 1 | Is `display_name` **required** or **optional** at customer self-registration? | (a) Required — schema `NOT NULL`, form field required; (b) Optional — schema nullable, form field optional | Affects `RegisterCustomerSchema`, `RegisterCustomerUseCase`, migration nullable/default semantics |
| 2 | Who provides the barber's display name, and when? | (a) Admin at invitation time; (b) Barber at acceptance time; (c) Admin edit after provisioning | Affects `staff_invitations`, acceptance flow, admin barber management UI |
| 3 | Should an existing barber with `NULL` display name be shown as (a) "Barber" fallback, (b) hidden from public list, or (c) shown with a "name not set" admin warning? | UI/product judgment | Affects `ListBarbersUseCase`, `PublicBarberDto`, `barber-step.tsx` |

> [!NOTE]
> Per the user's explicit prior instruction: "Do NOT propose a generic default such as 'Barber' for every existing barber, and do NOT derive names from email addresses without an explicit product decision." Sub-decision #3 must be answered before UI fallback behavior can be coded.

---

## 6. Required Tests

When implementation proceeds:

| Test type | Coverage required |
|-----------|-------------------|
| Unit — domain | `RegisterCustomerUseCase` with `displayName` present / absent / empty |
| Unit — domain | `ProvisionBarberProfileUseCase` does not need to change, but `GetBarberProfileUseCase` / `ListBarbersUseCase` must return `displayName` from the user record |
| Unit — contracts | `PublicBarberDto` mapper includes `displayName`; null-safety |
| Integration — PostgreSQL | Migration idempotency; existing null rows; name update round-trip |
| API | `POST /api/v1/auth/register` with / without `displayName` per whichever nullability decision is made |
| API | `GET /api/v1/barbers` returns `displayName` in DTO |
| UI | `barber-step.tsx` renders `displayName` when present; renders safe fallback when null |
| UI | Barber appointment detail page renders `customer display name` |
| Security | IDOR: customer display name is not exposed to unauthorized actors via appointment or other cross-role reads |
| AGENTS.md §27 | Critical coverage: no regression on existing registration/auth tests after schema change |

---

## 7. GO / BLOCKED Conclusion

| Aspect | Status |
|--------|--------|
| Where does `display_name` belong? | **GO: `users.display_name`** — supported unambiguously by PRD §11.3 |
| Is the field nullable in the migration? | **GO: YES** — backward-compatible, no false backfill |
| Can implementation begin? | **BLOCKED on 3 product sub-decisions** (see §5) |

**Specific blockers before coding begins:**
1. Is `displayName` required or optional at customer registration?
2. Who provides and when does the barber's display name get set?
3. What is the UI fallback for a barber with `NULL` display name?

Once these three sub-decisions are made explicitly, implementation is straightforward and backward-compatible. No redesign of existing authorization, reservation, session, or payment logic is required.

---

## 8. Resolution & Implementation Addendum (2026-09-26)

All three product sub-decisions were explicitly resolved and implemented:

1. **Sub-Decision 1 (Customer Registration)**: `displayName` is **REQUIRED** at customer registration (trimmed, 1–100 chars, unicode-safe).
2. **Sub-Decision 2 (Staff Provisioning)**: Admin provides the display name **at invitation time** (`staff_invitations.display_name`). The invitation token expires in 48 hours and is single-use. Acceptance automatically provisions the user record with the Admin-provided name and creates the linked `barber_profile` for BARBER accounts.
3. **Sub-Decision 3 (Legacy Unnamed Barbers)**: Barbers with a NULL or whitespace display name are **excluded server-side** from public discovery (`ListBarbersUseCase`), slot availability (`GetAvailableSlotsUseCase`), and booking confirmation (`ConfirmBookingUseCase`). An administrative recovery page (`/admin/barbers`) allows Admins to view missing-name warnings and supply display names via `PATCH /api/v1/admin/barbers/[id]/display-name`.

### Verification Evidence
* **Commit:** `a423d920149684303907247cd620407ceea4b5c2`
* **GitHub Actions Run:** `36166858670`
* **Result:** All 1,214 unit and integration tests passed; all 19 Playwright E2E smoke tests passed.
* **Scope Status:** **F-05A CLOSED**. F-05B (inactive barber lifecycle, photos, bio) remains OPEN for M12.
