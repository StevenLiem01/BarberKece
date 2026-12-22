# BarberKece — Master Project Context

**Document Type:** Master Project Context & Operational Handoff Reference  
**Product:** BarberKece — Personalized Digital Barbershop Platform  
**Repository:** `https://github.com/StevenLiem01/BarberKece`  
**Local Workspace (Windows):** `C:\Users\Pongo\Documents\ProjectKecil\BarberKece`  
**Primary Platform:** Responsive Mobile-First Web Application (Bahasa Indonesia primary UI)  
**Architecture Style:** Modular Monolith + Client-Side Computer Vision  
**Last Consolidated Baseline:** Branch `main`, HEAD `be54303` (`add docs`), following `3f9bc60` (`fix(web): resolve ESLint errors across try-on modules`)

---

## How to Use This Document & Status Classification

This document is the **self-contained master reference** for BarberKece. It consolidates the original 50-section product concept, locked product requirements (`docs/PRD.md`), UX/UI baseline (`docs/UX_UI_SPEC.md`), technical architecture (`docs/TECHNICAL_DESIGN.md`), execution guardrails (`AGENTS.md`), milestone closures (`docs/m0_m5_milestone_closures.md`), verified implementation state, and Antigravity engineering collaboration rules.

### Authority & Conflict Resolution Hierarchy

| Concern / Information Type | Primary Source of Truth |
|---|---|
| Explicit latest user instructions & approvals | User instructions |
| Actual runtime behavior | Current repository source code |
| Verified correctness | Test, lint, typecheck, and CI evidence |
| Intended product behavior & Release 1 scope | `docs/PRD.md` + accepted product decisions |
| UX, visual identity, tokens, responsive behavior | `docs/UX_UI_SPEC.md` |
| System architecture, DB, API, CV, security, stack | `docs/TECHNICAL_DESIGN.md` (STEP 1–23) |
| Coding agent execution guardrails | `AGENTS.md` |
| Historical context & milestone closure records | Original `docs/PROJECT_CONTEXT.md` + `docs/m0_m5_milestone_closures.md` |

### Status Labels Used Throughout This Document

Statuses are **not interchangeable** and must always be reported accurately:

- **`CURRENT`** — Active, authoritative direction or rule.
- **`IMPLEMENTED`** — Present in repository source code (working tree or committed).
- **`TESTED`** — Verified by automated tests / typecheck / lint.
- **`ACCEPTED`** — Explicitly accepted by the user after review.
- **`COMMITTED`** — Committed to Git history on `main`.
- **`PENDING`** — Planned or next in sequence; not yet implemented.
- **`PROPOSED`** — Candidate or experimental approach awaiting validation.
- **`HISTORICAL`** — Preserved original context or past benchmark; retained for traceability.
- **`SUPERSEDED`** — Replaced by a newer locked decision (original context preserved for traceability).
- **`NOT VERIFIED`** — Not independently verified in the repository or on physical hardware.

---

# PART I — PRODUCT CONTEXT

## 1. Document Purpose & Project Identity (`CURRENT`)

This project builds **BarberKece**, a **Personalized Digital Barbershop Platform** delivered as a responsive, mobile-first web application.

**English Identity:**
> A personalized digital barbershop platform that helps customers discover suitable hairstyles, preview them through a real-time virtual hair filter, and book the right barber and time slot with minimal friction.

**Indonesian Identity:**
> Platform barbershop digital yang membantu pelanggan menemukan model rambut yang sesuai, mencoba tampilannya secara real-time melalui virtual hair filter, dan melakukan reservasi barber dengan cepat dan sederhana.

**Core Customer Loop (`CURRENT`):**
```text
Discover → Visualize → Decide → Book → Experience → Learn → Maintain
```

**Core Value Proposition:**
- **Discover:** Help users find hairstyles that actually suit their face shape, hair characteristics, and lifestyle.
- **Visualize:** Let users preview hairstyles in real time via a camera-based virtual hair filter before committing.
- **Book:** Enable fast, low-friction haircut reservations without back-and-forth chat.
- **Learn:** Remember haircut history and feedback so future recommendations become increasingly personal.
- **Maintain:** Connect chosen hairstyles to relevant grooming/styling products via a supporting Marketplace.

---

## 2. Product Overview & Positioning (`CURRENT`)

BarberKece is **not**:
- a generic barbershop profile website,
- a plain booking template or queue-number app,
- a static hairstyle catalogue,
- a generic CRUD admin dashboard (invoices, simple stock management, QR codes, generic calendars), or
- a standalone e-commerce store that happens to sell hair products.

Operational utilities (such as basic schedules or inventory for Marketplace) may exist where strictly required, but they are **never** the core uniqueness of the product.

**Three Core Differentiators (`CURRENT`):**
1. **Haircut Knowledge & Recommendation System**
2. **Real-Time Virtual Hairstyle Filter**
3. **Smart Reservation System**

**Supporting Layers:**
- **Customer Hair History / Personalization** (continuity across visits)
- **Single-Store Marketplace** (`CURRENT` in Release 1 scope per `docs/PRD.md`, supporting commerce connected to hairstyle personalization; *originally deferred as secondary/future in the initial concept — see §10 below*)

---

## 3. Core Problems & Opportunities (`CURRENT`)

### 3.1 Customers Often Do Not Know Which Hairstyle Suits Them
Many customers arrive at a barbershop:
- not knowing the name of the hairstyle they want,
- carrying only reference photos from TikTok/Instagram/Pinterest,
- unsure whether a hairstyle fits their face shape,
- unfamiliar with their own hair type, thickness/density, or maintenance requirements,
- or simply asking the barber: *"Yang cocok buat saya apa?"*

Relying solely on verbal consultation causes inconsistent advice across barbers, difficulty comparing options, and forgotten preferences from prior visits. BarberKece structures this decision with explainable knowledge.

### 3.2 Barbershop Reservations Have Excessive Friction
Booking via chat (e.g., WhatsApp) introduces back-and-forth delays:
- customers must ask for open hours,
- admins must check schedules manually,
- customers wait for replies and risk confusion or double booking,
- verifying whether a specific barber is available is tedious.

BarberKece replaces chat friction with fast, self-serve slot selection backed by automatic barber availability calculation.

### 3.3 Accommodating Both Favorite-Barber and Any-Barber Customers
- **Customers with a favorite barber:** Want to book their trusted barber directly because that barber understands their hair and delivers consistent results.
- **Customers without a barber preference:** Just want the earliest/best available slot without being forced to pick a name.

Therefore, barber selection is strictly **optional**, with **Any Available Barber** as the default.

---

## 4. Platform Choice & Rationale (`CURRENT`)

**Locked Platform:** **Responsive Website / Mobile-First Web Application** (not native Android or iOS apps for Release 1).

Must work comfortably across Android smartphones, iPhones, tablets, laptops, and desktops, with **mobile-first** priority for Customer and Barber surfaces and **desktop-first** (mobile-functional) for Admin.

**Reasons for Choosing Responsive Web:**
1. **Zero installation friction:** Users open a link from Instagram, Google, WhatsApp, or an in-shop QR code and immediately use the product (`Open link → Website opens → Use feature`) without `Download → Install → Open`.
2. **Ideal for fast booking:** Reservations should take seconds in a browser.
3. **Browser camera access:** Modern mobile browsers support `MediaDevices.getUserMedia`, enabling real-time client-side virtual try-on on the web.
4. **PWA-ready architecture:** Progressive Web App capabilities (add-to-home-screen, app-like feel from a single web codebase) are not an R1 requirement, but the architecture must not block future PWA evolution.

---

## 5. Target Users & Roles

### 5.1 Personas (`CURRENT` — `docs/PRD.md`)
1. **Primary Persona — Customer Unsure About Hairstyle:** Wants guidance on what suits them and a visual preview before cutting (*"Bantu saya menentukan hairstyle yang cocok dan tunjukkan kira-kira tampilannya"*).
2. **Secondary Persona — Customer with Favorite Barber:** Regular customer who wants to book their preferred barber quickly without chat.
3. **Secondary Persona — Customer Without Barber Preference:** Wants the fastest available time slot.
4. **Internal Persona — Barber:** Needs today's schedule, next customer details, hairstyle reference, customer notes, appointment status transitions, and post-haircut notes.
5. **Internal Persona — Admin / Owner:** Manages barbers, services, business hours, schedules, reservations, hairstyle knowledge, try-on assets, feedback, and operational analytics.

### 5.2 Role Model (`SUPERSEDED` → `CURRENT`)
- **Historical Concept (`HISTORICAL` / `SUPERSEDED`):** Original context grouped internal users conceptually into a single "Barbershop Management Side" (2 conceptual roles: Customer vs. Admin/Barber) with role separation left undecided.
- **Locked Release 1 Model (`CURRENT` / `IMPLEMENTED`):** Three explicit roles with one primary role per account:
  - **`CUSTOMER`** (public self-registration creates only `CUSTOMER`)
  - **`BARBER`** (staff invitation flow; operational schedule & appointment transitions)
  - **`ADMIN`** (full operational configuration, staff invitations, catalogue/knowledge management, audited overrides)

---

## 6. Core Product Features & Business Concepts

### 6.1 Core Feature 1 — Smart Reservation (`CURRENT` / `IMPLEMENTED` in M3–M4)

**Guiding Principle:**
> *Users only make decisions they truly need to make. The system handles everything else.*

Users must **never** manually type start/end times or calculate service durations.

**Canonical Reservation Flow:**
```text
Choose Service → Choose Barber Preference (Optional; default: Any Available Barber)
  → Choose Date → Choose Available Time Slot → Review → Confirm Reservation
```
*(Note: Original concept §8 sketched `Service → Date → Time → Optional Barber → Review → Confirm`; PRD §13–18 locked `Service → Barber Preference (optional, default Any) → Date → Time → Review → Confirm` so dates and slots immediately reflect the chosen barber's real availability.)*

**Availability & Capacity Rules:**
- **Availability is per-barber, never a single store-wide counter.** If 4 barbers work at `09:00–10:00` and 1 is booked, the slot remains open because 3 barbers are still available.
- **Configuration inputs:** Business hours (`Opening Time`, `Closing Time`, e.g., `09:00–18:00`), per-barber working schedules, recurring breaks, time off / leave, special-date schedule exceptions, and blocked time.
- **Service duration:** Originally noted fixed 60-minute slots as an MVP simplification while supporting variable durations (`Haircut 60m`, `Haircut + Wash 75m`, `Hair Coloring 120m`, `Hair Treatment 90m`). **Current locked implementation (`CURRENT` / `IMPLEMENTED`)** derives `endsAt` server-side from each service's configured duration using half-open `[start, end)` intervals.
- **Specific Barber Unavailable Recovery:** Never show only a dead-end generic error (`"Barber tidak tersedia"`). Offer actionable alternatives:
  ```text
  Andi tidak tersedia pada 10:00 - 11:00.
  Alternatif tersedia:
  - Andi, 11:00 - 12:00
  - Andi, 13:00 - 14:00
  - Any Available Barber, 10:00 - 11:00
  ```
- **Any Available Barber Assignment:** Original concept left the final algorithm open (fewer bookings, round-robin, first available, workload balancing). **Locked R1 algorithm (`CURRENT` / `IMPLEMENTED`):** Deterministic fairness at confirmation time:
  1. lowest booked service minutes that business-local day,
  2. longest time since last auto-assignment,
  3. stable deterministic barber ID order (no randomness).
- **UX Anti-Patterns to Avoid:** Asking users to type times manually, forcing barber selection, showing unavailable slots as selectable only to fail at submit, or losing user progress on conflict.

### 6.2 Core Feature 2 — Haircut Knowledge & Recommendation System (`CURRENT` / `IMPLEMENTED` in M5)

The system is **not** a static hairstyle catalogue; it produces ranked recommendations with compatibility scores, structured reasoning, cautions, and hairstyle details.

**Customer Hair Profile (`IMPLEMENTED`):**
Captures user characteristics (optional at signup; obtainable via questionnaire, and potentially camera/image analysis in future iterations):
- Face Shape (e.g., Oval, Square, Round, Diamond, Heart, Oblong, Not Sure)
- Hair Type (e.g., Straight, Wavy, Curly, Coily, Not Sure)
- Hair Thickness / Density (e.g., Thin, Medium, Thick, Not Sure)
- Current Hair Length (e.g., Very Short, Short, Medium, Long)
- Maintenance Preference (e.g., Low, Medium, High)
- Style Preference (e.g., Modern, Casual, Classic, Textured, Clean/Formal, Edgy)
- *(Historical concept also mentioned Hairline as a candidate attribute; not required in R1 scoring.)*

**Hairstyle Knowledge Base (`IMPLEMENTED`):**
Each hairstyle carries structured metadata used by the recommendation engine, detail views, Try-On, booking context, Hair History, and Marketplace links. Example from original concept:
```text
Hairstyle          : Textured Crop
Suitable Face Shape: Oval, Square, Round
Suitable Hair Type : Straight, Wavy
Hair Thickness     : Medium, Thick
Maintenance Level  : Low
Style Tags         : Modern, Casual, Textured
```

**Explainable Recommendation Output (`IMPLEMENTED`):**
Never output a black-box label alone. Present ranked top recommendations (default Top 3) with compatibility indicators and clear human-readable reasons (e.g., *"Textured Crop — 92% Match: Cocok dengan oval face shape, cocok untuk wavy hair, cocok untuk thick hair, maintenance relatif rendah, sesuai preferensi modern casual"*). Match labels (Strong Match / Great Match / Grow-Out Option) are primary; percentages are secondary to avoid false precision.

**Recommendation Engine Scoring (`SUPERSEDED` weights → `CURRENT` locked weights):**
- Deterministic, knowledge-based, weighted, explainable, **non-ML and non-LLM** for Release 1.
- **Historical draft weights (`HISTORICAL` / `SUPERSEDED`):** Face Shape 25%, Hair Type 20%, Hair Thickness 15%, Maintenance 15%, Style Preference 15%, Previous Feedback 10%.
- **Locked R1 weights (`CURRENT` / `IMPLEMENTED` — Technical Design STEP 15):**
  - Face Shape: **25%**
  - Hair Type: **20%**
  - Hair Density / Thickness: **15%**
  - Current Length Feasibility: **15%**
  - Maintenance Match: **10%**
  - Style Preference Match: **15%**
  - Compatibility scale: `POOR = 0.00`, `ACCEPTABLE = 0.50`, `GOOD = 0.75`, `EXCELLENT = 1.00`. Missing / `NOT_SURE` inputs are ignored via dynamic normalization.
  - Generating recommendations never silently overwrites the user's saved Hair Profile; Hair History does not silently retrain R1 scoring.

**Customer Hair History / "Customer Haircut Memory" (`PENDING` — M8):**
Stores prior haircut records (hairstyle, barber, service, date, rating e.g. `3/5`, feedback e.g. *"Bagian depan terlalu pendek"*, and optional explicitly consented photo). Private to the customer with contextual barber visibility; provides continuity across visits and foundation for future personalization.

**Barber Knowledge System (`CURRENT` metadata / `PENDING` full barber reference UI):**
Structured technical notes per hairstyle to improve consistency across barbers and aid customer consultations (e.g., *Textured Crop: Difficulty Medium, Recommended Hair Straight/Wavy, Recommended Top Length 4–6 cm, Technique Texturizing, Common Mistakes: avoid cutting fringe too short or over-thinning thin hair*).

### 6.3 Core Feature 3 — Real-Time Virtual Hairstyle Filter (`CURRENT` / `IN PROGRESS` in M6)

**Experience Goal:** A **Level 3 / TikTok-like real-time camera hairstyle filter** built in-house for the browser (`Camera active → Face detected → Head pose tracked → Virtual hairstyle anchored & follows head movement → Switch hairstyles → View detail / Book`).

**No TikTok Dependency (`CURRENT`):** TikTok is strictly a **UX reference**, never a technical dependency (ecosystem lock-in, web unavailability, unstable third-party APIs).

**ML/CV vs. Deterministic Rendering (`CURRENT`):**
- Client-side Computer Vision / ML is used for **signal inference** (MediaPipe Face Landmarker, and candidate MediaPipe HairSegmenter).
- **Rendering** remains deterministic client-side Canvas2D (no generative AI/diffusion/inpainting, no paid cloud GPU APIs, zero-cost per-request client-side processing).
- **Historical Technology Candidates (`HISTORICAL` — original §28):** Early exploration considered MediaPipe, TensorFlow.js, and ONNX Runtime Web for ML inference, and Canvas2D, WebGL, WebGPU, or Three.js for rendering. MediaPipe + Canvas2D is the locked R1 primary path; heavier rendering/runtimes remain deferred unless real-device profiling proves necessary.
- **Example Hairstyle Options (`HISTORICAL` — original §30):** Low Taper, Textured Crop, French Crop, Messy Fringe, Slick Back, Two Block, Comma Hair, Undercut (final live catalogue is governed by the Hairstyle Knowledge Base).
- **Realistic Quality Target:** Usable, responsive, stable real-time preview on mid-range mobile devices (specifically benchmarked against **Samsung Galaxy A32**). Avoids purely static sticker feel where feasible, while acknowledging full photorealistic 3D hair replacement is out of R1 scope.
- **Cross-Feature Integration (`PENDING` — M7):**
  - Recommendation answers *"What suits me?"* → Virtual Try-On answers *"How does it look on me?"* → Booking carries the selected hairstyle forward as the appointment's reference haircut (`Hair Profile → Recommendations → Try This Style → Book This Haircut → Reservation`).

### 6.4 Marketplace & Product Ecosystem (`CURRENT` supporting layer / `PENDING` — M9–M11)

- **Product Range:** Pomade, matte clay, hair powder, sea salt spray, wax, hairspray, shampoo, conditioner, hair tonic, comb, clipper, scissors, razor, beard oil, beard balm, etc.
- **Role in Ecosystem:** Single-store R1 supporting commerce layer — must **never** overshadow Recommendation, Virtual Try-On, and Smart Reservation.
- **Personalization Bridge:** Connects selected/recommended hairstyles to recommended styling products (e.g., *Textured Crop → Matte Clay, Hair Powder, Sea Salt Spray*).
- **End-to-End Ecosystem Loop:**
  ```text
  USER → Personal Hair Profile → Hairstyle Recommendation → Virtual Hair Filter
    → Select Hairstyle → Smart Reservation → Haircut → Feedback → Hair History
    → Better Future Decisions  (+ Contextual Recommended Products → Marketplace)
  ```

---

## 7. Core User Journeys (`CURRENT`)

### 7.1 Primary Discovery-to-Booking Journey
```text
Open Website → Unsure of Hairstyle → Hair Recommendation (/find-my-style → /recommendations)
  → Top Hairstyle Results → Try in Virtual Hair Filter (/try-hairstyle)
  → Choose Hairstyle → Book This Haircut (/book)
  → Service → Optional Barber → Date → Time Slot → Review → Confirm
  → Visit Barbershop → Haircut Completed → Feedback & Hair History → Better Future Decisions
```

### 7.2 Alternative Direct-Booking Journey
Users who already know what they want must be able to skip Recommendation and Virtual Try-On completely:
```text
Open Website → Book (/book) → Service → Optional Barber → Date → Time Slot → Confirm
```

---

## 8. UX/UI Principles & Brand Direction (`CURRENT` — `docs/UX_UI_SPEC.md`)

### 8.1 Core UX Principles (from Original Context + Locked UX Spec)
1. **Reduce user decisions:** Derive what the system can safely determine (e.g., default `Any Available Barber`).
2. **Prevent invalid choices:** Disable full slots, unavailable barbers, and unsupported filter assets upfront.
3. **Provide useful alternatives:** Turn dead ends (unavailable barber, no match, out of stock) into actionable next moves.
4. **Mobile-first ergonomics:** One-handed smartphone usability for Customer and Barber surfaces; Admin desktop-first but mobile-functional.
5. **Explain recommendations:** Structured reasons, never black-box or false certainty.
6. **Give value before asking for identity:** Guests can browse, get recommendations, try styles, and build a cart before signing in.
7. **Trust over dark patterns:** Zero fake scarcity (*"Only 1 left"*, *"Selling Fast"*), zero hidden fees, zero preselected paid add-ons.
8. **Explicit consent for imagery:** Camera permission ≠ Capture ≠ Save Preview ≠ Share Preview ≠ Save Final Haircut Photo.

### 8.2 Locked Visual Identity (`CURRENT`)
- **System:** `BARBERKECE — MODERN GROOMING EDITORIAL SYSTEM`
- **Aesthetic Balance:** **Modern Editorial Grooming × Clean Technology** (~70% Editorial Grooming / ~30% Clean Technology overall; shifts to 80–90% functional clarity on Try-On, Booking, Checkout, Barber, and Admin surfaces).
- **Color Direction:** **Warm Neutral × Ink Black × Acid Lime** (85–90% neutral surfaces, max 10–15% accent).
- **Typography & Icons:** **Barlow Condensed** (editorial display) + **Inter** (UI/body) + **Lucide** icons.
- **Anti-Cliché / Anti-AI-Slop Rules:** Avoid barber-pole/scissors/moustache clichés, vintage dark-gold/leather themes, generic purple SaaS gradients, excessive glassmorphism, or meaningless metric cards. Never use color as the sole state indicator.

---

## 9. Original Decisions vs. Resolved & Unresolved Items (`HISTORICAL` → `CURRENT`)

The original `docs/PROJECT_CONTEXT.md` (§38–§39, §48) listed agreed principles and 27 undecided items. Current resolution status:

| Original Undecided Item (§39) | Current Status | Resolution / Evidence |
|---|---|---|
| Project name & branding | `CURRENT` / `LOCKED` | **BarberKece** — Modern Grooming Editorial System (`docs/UX_UI_SPEC.md`) |
| Final color system & UI visual style | `CURRENT` / `LOCKED` | Warm Neutral × Ink Black × Acid Lime; Barlow Condensed + Inter (`docs/UX_UI_SPEC.md`) |
| Tech stack, frontend/backend, DB | `CURRENT` / `LOCKED` | TypeScript, Next.js App Router, React 19, Tailwind CSS, PostgreSQL 18, Drizzle ORM, Vitest, Playwright (`docs/TECHNICAL_DESIGN.md` STEP 21) |
| Auth provider | `CURRENT` / `IMPLEMENTED` | Custom server-managed sessions (HttpOnly cookies, hashed tokens, Argon2id passwords) — no third-party auth SaaS |
| Barber assignment algorithm | `CURRENT` / `IMPLEMENTED` | Deterministic 3-tier fairness (lowest booked minutes → longest since auto-assign → ID order) |
| Cancellation / reschedule / no-show policy | `CURRENT` / `IMPLEMENTED` | Locked in STEP 14 & implemented in M3–M4 |
| Exact recommendation weights & taxonomy | `CURRENT` / `IMPLEMENTED` | Locked in STEP 15 (25/20/15/15/10/15) & implemented in M5 |
| Role permissions (Customer / Barber / Admin) | `CURRENT` / `IMPLEMENTED` | 3 distinct roles with server-side RBAC + IDOR protection |
| Slot duration & services | `CURRENT` / `IMPLEMENTED` | Per-service configurable durations (M2–M3) |
| Virtual Try-On CV model & rendering | `IN PROGRESS` (M6) | MediaPipe Face Landmarker + Canvas2D (`IMPLEMENTED`); MediaPipe HairSegmenter CPU category-mask (`IMPLEMENTED` Stages 1A–2B-3; adaptive fitting & physical validation `PENDING`) |
| 2D vs. 3D hair assets | `CURRENT` (R1) | Curated 2D/deformable assets on Canvas2D for R1; full 3D hair engine explicitly out of R1 scope |
| Marketplace workflow & payment system | `CURRENT` spec / `PENDING` impl | Single-store R1, manual transfer + pickup minimum (M9–M11); no reservation payment gateway in R1 |
| Notification system | `CURRENT` spec / `PENDING` full wiring | PostgreSQL-backed outbox/worker + Resend/Mailpit |
| Production cloud hosting & deployment | `CURRENT` direction / `PENDING` (M14) | S3-compatible storage (MinIO local / Cloudflare R2 production direction); production deployment in M14 |
| `hair_segmenter.tflite` exact version & licensing terms | `NOT VERIFIED` | Needs verification before M14 production release |

---

# PART II — PRODUCT REQUIREMENTS (`docs/PRD.md`)

Consolidated requirements from `docs/PRD.md` paired with verified implementation status:

| Domain | Core Requirements | Status |
|---|---|---|
| **Authentication & Security** | Public guest browsing for discovery, recommendations, try-on, and cart; login required to book/save/checkout; public signup creates `CUSTOMER` only; Argon2id hashing; HttpOnly/SameSite=Lax server sessions (hashed at rest); single-use expiring password-reset & staff-invitation tokens; CSRF & IDOR protection on every private resource. | `IMPLEMENTED` / `TESTED` (M1, retrospectively closed) |
| **Services & Barbers** | Configurable services (name, duration, price in integer Rupiah, active status); barber profiles, service eligibility mapping, business hours, recurring barber working schedules, breaks, time off, and special-date schedule exceptions. | `IMPLEMENTED` / `TESTED` (M2, retrospectively closed) |
| **Smart Reservation** | Availability derived dynamically (`Business Hours ∩ Barber Schedule ∩ Service Eligibility − Appointments − Breaks − Time Off − Blocked Time`); half-open `[start, end)` overlap; booking drafts do not reserve slots; server derives `endsAt` & authoritative price; `Idempotency-Key` on Confirm Booking; PostgreSQL row locking + GiST exclusion constraints preventing barber and customer double booking; atomic reschedule preserving old booking on failure; explicit lifecycle states (`CONFIRMED`, `CHECKED_IN`, `IN_SERVICE`, `COMPLETED`, `CANCELLED_*`, `NO_SHOW`) and cutoff policies. | `IMPLEMENTED` / `TESTED` (M3–M4, retrospectively closed) |
| **Hairstyle Knowledge & Recommendation** | Structured hairstyle taxonomy; Hair Profile CRUD; deterministic weighted scoring (25/20/15/15/10/15), dynamic normalization for `NOT_SURE`/missing inputs, length feasibility, asymmetric maintenance compatibility, deterministic tie-break & near-score diversification, structured reasons/cautions, Top 3 output; no LLM/ML explanations; generating recommendations never overwrites Hair Profile. | `IMPLEMENTED` / `TESTED` (M5, retrospectively closed) |
| **Virtual Hair Filter** | Client-side browser camera processing only; zero default upload/persistence of camera streams, frames, landmarks, or biometric templates; no face recognition; explicit camera permission flow, unsupported-device fallback, detection states (`no-face`, `face-detected`, `tracking-lost`), sustained >=20 FPS baseline on mid-range mobile (30+ preferred, ~<=150 ms visual response); capture/save/share as separate explicit consents; kill-switchable without breaking booking/recommendation. | `IN PROGRESS` (M6 — core Face Landmarker + Stages 1A–2B-3 `IMPLEMENTED`/`ACCEPTED`; adaptive fitting, hairstyle selector polish, capture/save, & real-device acceptance `PENDING`) |
| **Recommendation → Try-On → Booking** | Seamless context handoff: select recommended style → try in Virtual Try-On → book with selected hairstyle attached as appointment reference. | `PENDING` (M7) |
| **Hair History** | Completed appointments create Hair History snapshots (hairstyle, barber, service, date, rating/feedback, optional consented photo); private by default with contextual barber access. | `PENDING` (M8) |
| **Marketplace, Cart & Checkout** | Single-store R1 (`ProductCategory → Product → ProductVariant → Inventory`); Cart is intent (no stock lock); guest cart via hashed opaque token + deterministic login merge; server-authoritative checkout review with fingerprint (`CHECKOUT_CHANGED` guard); atomic `PlaceOrder` transaction with stable variant-ID row locking, append-only inventory ledger, non-negative stock invariant; separate Order & Payment lifecycles; audited manual-transfer verification (24h default expiry) & dedicated Refund records; R1 minimum fulfillment = `PICKUP`. | `PENDING` (M9–M11) |
| **Operational Admin, Media & Hardening** | Direct signed upload intents (`upload intent → direct upload → finalize → attach`), EXIF stripping, SVG prohibited, private media short-lived signed access, business audit logs, kill switches, accessibility (axe-core), security headers (CSP/HSTS/Permissions-Policy), production release. | Partially `IMPLEMENTED` (M1–M4 admin surfaces) / Remainder `PENDING` (M12–M14) |

---

# PART III — TECHNICAL ARCHITECTURE

## 1. Locked Technology Stack (`CURRENT` — `docs/TECHNICAL_DESIGN.md` STEP 21 & `AGENTS.md`)

| Layer | Technology / Policy |
|---|---|
| **Language & Runtime** | TypeScript 5 (`strict: true`), Node.js 22 LTS, pnpm `11.24.0` (Corepack) |
| **Frontend & Web App** | Next.js `16.3.3` (App Router, Server Components by default), React `19.2.8`, Tailwind CSS v4, Radix/shadcn-style primitives, Lucide (`lucide-react`), React Hook Form, Zod v4 |
| **Database & Persistence** | PostgreSQL 18 (native Windows locally), Drizzle ORM/Kit, parameterized raw SQL allowed/encouraged for `FOR UPDATE`, `tstzrange`, GiST exclusion constraints, partial indexes; UUID primary keys; `TIMESTAMPTZ` for instants; `DATE`/`TIME` for local business schedules; integer Rupiah for money (never floats) |
| **Auth & Security** | Argon2id password hashing, HttpOnly/SameSite=Lax/Secure(prod) server sessions (hashed tokens), CSRF same-origin validation, explicit action endpoints, `Idempotency-Key` |
| **Computer Vision (Client-Side)** | `@mediapipe/tasks-vision` (`1.0.1`) — Face Landmarker + HairSegmenter behind provider-neutral adapters; Canvas2D primary R1 rendering; One Euro filter pose smoothing |
| **Background Worker & Email** | PostgreSQL-backed outbox/worker (`apps/worker`), Pino structured logging, Resend (prod) / Mailpit (local) |
| **Media Storage** | S3-compatible object storage (MinIO local / Cloudflare R2 production direction), Sharp |
| **Testing & Quality** | Vitest `4.1.11`, jsdom, Testing Library, Playwright `1.62.1`, axe-core, ESLint `9.39.5` + `eslint-config-next@16.3.3` (React Compiler rules enabled), Prettier `3.9.6`, GitHub Actions |

**Explicitly Forbidden Without User Approval:** Microservices, Kubernetes, Redis, BullMQ, Kafka, RabbitMQ, Elasticsearch/Meilisearch, GraphQL, tRPC as canonical API, Firebase, MongoDB, vector DB, LLM/ML recommendations, cloud vision inference, Python backend, GPU server, WebSockets, full 3D hair engine, blockchain.

---

## 2. Monorepo & Code Architecture (`IMPLEMENTED`)

**Mandatory Dependency Direction:**
```text
Framework / Infrastructure (apps/web, apps/worker, packages/database, packages/infrastructure)
        ↓
Application Use Cases (explicit commands: ConfirmBooking, RescheduleAppointment, etc.)
        ↓
Domain (packages/core — pure business rules, policies, calculations, errors; zero Next/React/Drizzle/HTTP/IO)
```

### Workspace Layout (Verified)

```text
apps/
  web/                        # Next.js 16 App Router (UI, Route Handlers, Client CV runtime)
    public/models/            # Local WASM runtime + hair_segmenter.tflite
    src/app/                  # Protected role spaces: /, /account, /barber, /admin, /api/v1/*
    src/components/           # Feature UI: try-on/, segmentation-poc/, reservation/, barber/, admin/, ui/
    src/hooks/                # use-try-on-state.ts, use-try-on-loop.ts
    src/lib/cv/               # CameraController, TryOnController, MediaPipeFaceTracker,
                              # MediaPipeHairSegmenter, hair-segmenter-adapter, PoseSmoother,
                              # OneEuroFilter, PerformanceCollector, landmark-map, inference-dimensions
  worker/                     # Background worker (@barberkece/worker, Pino logging)

packages/
  config/                     # Shared configuration & env validation (@barberkece/config)
  contracts/                  # Shared API/DTO Zod contracts (@barberkece/contracts)
  core/                       # Pure domain logic (@barberkece/core):
    src/barber/               #   Barber domain
    src/email/                #   Email abstractions
    src/identity/             #   Identity, session, auth policies
    src/media/                #   Media domain rules
    src/recommendation/       #   Deterministic weighted recommendation engine
    src/reservation/          #   Availability, overlap, fairness assignment, booking use cases
    src/try-on/               #   Pure pose-estimator, transform-solver, hair-geometry, types
  database/                   # Drizzle schemas, versioned migrations, PostgreSQL repositories & tx runners
  infrastructure/             # External provider adapters (@barberkece/infrastructure)
  testing/                    # Shared test helpers & factories (@barberkece/testing)

tooling/scripts/              # bootstrap-admin.mjs, db-check.mjs, migrate-test-db.mjs
docs/                         # PROJECT_CONTEXT.md, PRD.md, TECHNICAL_DESIGN.md, UX_UI_SPEC.md,
                              # m0_m5_milestone_closures.md, m0_m5_retrospective_audit.md,
                              # f05a_design_verification.md
```

### Verified Implemented Web Routes (`apps/web/src/app`)
- **Public / Auth:** `/`, `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/invitations/[token]`
- **Discovery / Try-On / Booking:** `/find-my-style`, `/recommendations`, `/try-hairstyle`, `/try-hairstyle/segmentation-poc` *(isolated dev POC)*, `/book`, `/book/confirmation/[ref]`
- **Customer Space:** `/account`, `/account/appointments`, `/account/appointments/[id]`
- **Barber Space:** `/barber`, `/barber/appointments`, `/barber/appointments/[id]`, `/barber/schedule`
- **Admin Space:** `/admin`, `/admin/barbers`
- **API:** `/api/v1/*` (auth, appointments, available-slots, barbers, services, hair-profile, recommendations, barber/appointments, admin/barbers, admin/services, admin/invitations)

### Verified Implemented Database Schema (`packages/database/src/schema`)
- **Identity:** `users`, `sessions`, `password_reset_tokens`, `staff_invitations`, `hair_profiles`
- **Barber:** `barber_profiles`
- **Reservation:** `services`, `barber_services`, `business_hours`, `barber_schedules`, `schedule_exceptions`, `appointments`, `idempotency_records`
- **Recommendation:** `hairstyle_knowledge`
- *(Marketplace, Hair History, Orders, Payments, Refunds, Media tables are `PENDING` for M8–M12.)*

---

## 3. Local Development Environment (`CURRENT` — Verified)

- **OS:** Native Windows (Docker is **not** required for local dev)
- **Workspace Path:** `C:\Users\Pongo\Documents\ProjectKecil\BarberKece`
- **Node.js:** `22.x LTS` | **pnpm:** `11.24.0` (Corepack) | **PostgreSQL:** `18.x` (native Windows)
- **Database Safety Guards:** Dev DB & role strictly enforce `barberkece_dev` (`DATABASE_URL` in root `.env`; never inspect/log `.env`).

**Start Local Web Server:**
```powershell
cd C:\Users\Pongo\Documents\ProjectKecil\BarberKece
pnpm --filter web dev
```
- **Local Web URL:** `http://localhost:3000`
- **Production Virtual Try-On Route:** `http://localhost:3000/try-hairstyle` (with debug metrics: `http://localhost:3000/try-hairstyle?debug=true`) — *note: the route is `/try-hairstyle`, NOT `/try-on`*
- **Isolated Segmentation POC Route:** `http://localhost:3000/try-hairstyle/segmentation-poc`
- **Existing Mobile Testing Tunnel:** `https://reckless-deck-spotting.ngrok-free.dev/try-hairstyle?debug=true` *(do not recommend creating a new tunnel when this existing tunnel is available)*

**Start Local Worker:**
```powershell
pnpm --filter @barberkece/worker dev
```

---

## 4. CI/CD Architecture (`CURRENT` — `.github/workflows/ci.yml`)

GitHub Actions (`CI` workflow on `push`/`pull_request` to `main`, `ubuntu-latest`, Node 22, pnpm `11.24.0`, PostgreSQL service):
1. `pnpm install --frozen-lockfile`
2. `pnpm format:check` (Prettier)
3. `pnpm --recursive run lint` (ESLint across all workspace packages)
4. `pnpm --recursive run --if-present build`
5. `pnpm --recursive run --if-present typecheck`
6. `pnpm db:migrate` & `node tooling/scripts/migrate-test-db.mjs`
7. `pnpm test` (Vitest unit & PostgreSQL integration tests)
8. `pnpm test:e2e` (Playwright Chromium E2E smoke tests)

---

# PART IV — DEVELOPMENT ROADMAP

## 1. Historical Initial Priority (`HISTORICAL` / `SUPERSEDED`)
The original `docs/PROJECT_CONTEXT.md` (§43) proposed a 5-phase sequence:
- Phase 1: Foundation (Auth, Profiles, Services, Barber Schedule, Reservation)
- Phase 2: Hair Knowledge & Recommendation
- Phase 3: Virtual Hair Filter
- Phase 4: Personalization (Hair History, Feedback)
- Phase 5: Marketplace

## 2. Current Canonical Milestone Roadmap M0–M14 (`CURRENT` — STEP 23 & `AGENTS.md`)

| Milestone | Scope | Status | Evidence / Notes |
|---|---|---|---|
| **M0** | Repository Running (Bootstrap, DB, CI) | **CLOSED (Retrospectively)** | Commit `48a7fc6`; verified 2026-09-26 in `docs/m0_m5_milestone_closures.md` |
| **M1** | Authenticated User (Auth, Sessions, RBAC, Invitations) | **CLOSED (Retrospectively)** | Commit `43364c3`; verified 2026-09-26 |
| **M2** | Configured Services / Barbers | **CLOSED (Retrospectively)** | Commit `58ef80e`; verified 2026-09-26 |
| **M3** | Customer Booking (Smart Reservation Engine) | **CLOSED (Retrospectively)** | Commit `96c1833`; verified 2026-09-26 |
| **M4** | Barber Operational Workflow | **CLOSED (Retrospectively)** | Commit `5d16af0`; verified 2026-09-26 |
| **M5** | Hairstyle Recommendation Engine & UI | **CLOSED (Retrospectively)** | Commit `4523e60`; verified 2026-09-26 |
| **M6** | **Virtual Try-On** | **IN PROGRESS (Active Focus)** | Face Landmarker + Stages 1A, 1B, 2A, 2B-1, 2B-2, 2B-3 `ACCEPTED` & `COMMITTED`; Stage 2B-4+ & real-device acceptance `PENDING` |
| **M7** | Recommendation → Try-On → Booking | **PENDING** | Cross-feature handoff & appointment hairstyle reference |
| **M8** | Hair History | **PENDING** | Completed appointment snapshots, feedback, consented photo |
| **M9** | Marketplace Catalogue + Cart | **PENDING** | Single-store product hierarchy, guest/user cart |
| **M10** | Transaction-Safe Orders | **PENDING** | Atomic `PlaceOrder`, inventory row locking & ledger |
| **M11** | Payment + Pickup | **PENDING** | Manual-transfer verification, refunds, pickup fulfillment |
| **M12** | Operational Admin | **PENDING** | Expanded admin operations, audit & knowledge publishing |
| **M13** | Security / QA | **PENDING** | Full IDOR/a11y/security/device hardening |
| **M14** | Production Release | **PENDING** | Deployment, kill-switches, production verification |

*(Disclaimer from `docs/m0_m5_milestone_closures.md`: M0–M5 closures are retrospective verifications recorded on 2026-09-26 based on commit evidence + passing CI, not original real-time sign-offs.)*

---

# PART V — CURRENT DEVELOPMENT STATUS (M6 VIRTUAL TRY-ON)

## 1. M6 Architecture & Product Direction (`CURRENT`)

The active M6 direction is a **hybrid AI-assisted client-side computer vision architecture**:
- **Signals:** MediaPipe Face Landmarker (`IMPLEMENTED`) + MediaPipe HairSegmenter (`IMPLEMENTED` through Stage 2B-3; not yet consumed by renderer).
- **Geometry & Alignment:** Provider-neutral `HairGeometry` + existing `extractPose` / `PoseSmoother` (One Euro filter) / `solveTransform` + dimensionless `AssetCalibration`.
- **Rendering:** Curated 2D/deformable hairstyle assets rendered via Canvas2D.
- **Hard Constraints:**
  - 100% client-side browser processing; zero live camera-frame uploads to server; zero paid cloud AI/GPU/Python backend; zero generative diffusion/inpainting in M6.
  - **Hair segmentation is NOT mandatory for M6/R1** while real-device feasibility remains unproven; **landmark-only rendering remains a first-class graceful fallback**.
  - **Main-thread first:** Web Worker / OffscreenCanvas adoption must be strictly evidence-driven via real profiling.
  - **Key mobile constraint:** **Samsung Galaxy A32** (mid-range Android CPU/thermal limits).
  - Hybrid adaptive fitting is **not yet production-approved** until all acceptance gates (including real-device performance) pass.

## 2. Hair Segmentation POC (`HISTORICAL` Measurements / `IMPLEMENTED` Dev Route)

- **Route:** `/try-hairstyle/segmentation-poc` (`apps/web/src/components/segmentation-poc/SegmentationPOC.tsx`) — isolated development POC, **not** equivalent to production Try-On integration.
- **Local Model:** `apps/web/public/models/hair_segmenter.tflite` *(exact model version and model-specific licensing/usage terms are `NOT VERIFIED`)*.
- **Historical POC Benchmarks (`HISTORICAL` — not guaranteed production numbers):**
  - Laptop inference: ~25–29 ms at tested resolutions.
  - Samsung Galaxy A32 (CPU delegate, category-mask mode): ~240–250 ms inference, ~4 FPS cadence.
  - GPU / default confidence-mask mode produced a Tensor-to-segmentation calculator mismatch on tested device (precise root cause `NOT VERIFIED`); CPU category-mask mode worked reliably.

## 3. Completed & Accepted M6 Segmentation Stages

### Stage 1A — Provider-Neutral `HairGeometry` (`IMPLEMENTED` / `TESTED` / `ACCEPTED` / `COMMITTED`)
- **Files:** `packages/core/src/try-on/types.ts`, `packages/core/src/try-on/index.ts`, `packages/core/src/try-on/hair-geometry.ts`, `packages/core/src/try-on/__tests__/hair-geometry.test.ts`
- **Contract:**
  ```ts
  export interface HairGeometry {
    centroidX: number;
    centroidY: number;
    topY: number;
    bottomY: number;
    leftX: number;
    rightX: number;
    isValid: boolean;
  }
  ```
- **Verified Behavior (`extractHairGeometry(maskData, width, height, options?)`):**
  - Pure domain function; zero runtime timestamps; `O(N)` time, `O(1)` extra space (no array allocations).
  - Defaults: `hairCategoryValue = 1`, `minValidPixels = 10`.
  - Rejects invalid dimensions, mismatched buffer length, or pixel count `< minValidPixels` by returning `isValid: false`.
  - Known limitation: a distant false-positive pixel cluster can expand the bounding box (`minX`/`maxX`/`minY`/`maxY`).

### Stage 1B — MediaPipe `HairSegmenter` Adapter (`IMPLEMENTED` / `TESTED` / `ACCEPTED` / `COMMITTED`)
- **Files:** `apps/web/src/lib/cv/hair-segmenter-adapter.ts`, `apps/web/src/lib/cv/__tests__/hair-segmenter-adapter.test.ts`
- **Verified Behavior:**
  - Converts MediaPipe `ImageSegmenterResult` category masks into provider-neutral `HairGeometry` using Stage 1A `extractHairGeometry`.
  - Zero-copy synchronous borrow via `targetMask.getAsUint8Array()`.
  - Deduplicates and synchronously closes every `MPMask` (`categoryMask` + `confidenceMasks`) in `finally` exactly once; no MediaPipe object escapes the adapter.
  - Genuine adapter/WASM errors propagate; missing/empty masks return `isValid: false`.

### Stage 2A — Production Integration Architecture Audit (`ACCEPTED`)
Locked decisions guiding Stage 2B:
- `TryOnController` exclusively owns `MediaPipeHairSegmenter`.
- Existing single `useTryOnLoop` `requestAnimationFrame` is the sole scheduler (no second RAF, timer, or Worker).
- Main-thread first; Worker adoption requires profiling evidence.
- Latest `HairGeometrySnapshot` (`geometry`, `sourceTimestampMs`, `completedAtMs`) is stored in an internal ref (no per-inference React state).
- `500 ms` is an experimental benchmark cooldown, not a universal product requirement.
- `null` snapshot must never conflate unavailable data with failure.
- `segmentationMs` and `geometryAgeMs` are planned telemetry (`PENDING`).

### Stage 2B-1 — `TryOnController` Integration (`IMPLEMENTED` / `TESTED` / `ACCEPTED` / `COMMITTED`)
- **Files:** `apps/web/src/lib/cv/mediapipe-hair-segmenter.ts`, `apps/web/src/lib/cv/try-on-controller.ts`, `apps/web/src/lib/cv/__tests__/try-on-controller.test.ts`
- **Verified Behavior:**
  - Sequential initialization order: `FaceTracker → HairSegmenter → Camera`.
  - `HairSegmenter` initialization failure degrades gracefully to face-only mode (closes segmenter, sets `null`, continues running).
  - `FaceTracker` failure is fatal (transitions to `error`).
  - Camera acquisition failure closes and nulls **both** tracker and segmenter.
  - `startRequestId` sequence guards prevent stale/concurrent `start()` or `stop()` races from leaking or destroying newer session resources.
  - Verified: **23/23** `try-on-controller.test.ts` tests passing.

### Stage 2B-2 — `useTryOnLoop` Scheduling Integration (`IMPLEMENTED` / `TESTED` / `ACCEPTED` / `COMMITTED`)
- **Files:** `apps/web/src/hooks/use-try-on-loop.ts`, `apps/web/src/hooks/__tests__/use-try-on-loop.test.tsx`
- **Verified Behavior:**
  - Single production RAF loop; completion-based `HAIR_SEGMENTATION_MIN_INTERVAL_MS = 500` cooldown updated in `finally` (prevents catch-up bursts).
  - Reusable `256×256` segmentation canvas (`HAIR_SEGMENTATION_INFERENCE_WIDTH/HEIGHT = 256`, experimental baseline) with **letterbox/padding** preserving aspect ratio and physical camera FOV.
  - `HairGeometrySnapshot` stores distinct `sourceTimestampMs` (RAF timestamp) and `completedAtMs` (`performance.now()` after inference) inside an internal `useRef`.
  - No renderer consumption of `HairGeometry` yet.
- **CRITICAL COORDINATE-SPACE CONTRACT:**
  - `HairGeometry` coordinates are normalized `[0, 1]` in the **`256×256` letterboxed segmentation canvas space** (including black letterbox padding), **NOT** raw source video space.
  - Any future adaptive fitting (Stage 2B-4+) **must** inverse-map and remove the letterbox scale and padding offsets before aligning with source-video or face-anchor coordinates.

### Stage 2B-3 — Runtime Failure & Graceful Degradation Policy (`IMPLEMENTED` / `TESTED` / `ACCEPTED` / `COMMITTED`)
- **Files:** `apps/web/src/hooks/use-try-on-loop.ts`, `apps/web/src/hooks/__tests__/use-try-on-loop.test.tsx`
- **Verified Policy:**
  - Centralized experimental threshold: `HAIR_SEGMENTATION_MAX_CONSECUTIVE_FAILURES = 3`.
  - **Only thrown runtime exceptions** inside the segmentation execution block increment `consecutiveFailures`.
  - **Not failures:** `geometry.isValid === false`, normal success, `controller?.getSegmenter() === null` (`unavailable`), cooldown not due, missing face, or skipped frame.
  - Any normal return (including `geometry.isValid === false`) resets `consecutiveFailures` to `0` (`healthy`).
  - 1st & 2nd consecutive exceptions leave segmentation eligible after the 500ms cooldown; 3rd consecutive exception sets `disabledForSession = true` (`disabled`) for the remainder of the current session.
  - Once disabled, subsequent RAF ticks skip `segmentForVideo` completely and emit zero logs; `useTryOnLoop` never disposes/closes the segmenter.
  - Genuine `stop → restart` (or new `controller`/`tracker`/`sessionStartTime`) resets health state; same-session React rerenders (including non-session prop updates) do **not** reset it.
  - Exceptions preserve prior `latestSnapshot.current` without fabricating synthetic/invalid geometry; Face Landmarker, pose estimation, smoothing, transform solving, and Canvas2D hairstyle rendering continue uninterrupted.
  - Logging: 1 `console.error` per exception; 1 `console.warn` when circuit breaker activates; zero spam afterward.
- **Verified Evidence:** **17/17** `use-try-on-loop.test.tsx` tests passing; **23/23** `try-on-controller.test.ts` passing; **0** TS diagnostics; full web suite **71/71 files, 714/714 tests** passing.
- **Documented Non-Blocking Limitations (from independent review):**
  1. Direct controller/tracker replacement without an intermediate `isActive: false` render is implemented in code but not isolated in its own unit test.
  2. Unit tests assert `tracker.detectForVideo` directly; downstream pose/smoothing/Canvas2D overlay continuity is verified via execution-flow inspection (mock fixture uses 1-point dummy landmarks).
  3. Snapshot preservation is verified indirectly because `latestSnapshot` is a private internal `useRef`.
  4. Future Stage 2B-4+ consumers must check snapshot age/session freshness and segmentation runtime health before using preserved snapshots.

### Additional M6 Post-Stage-2B-3 ESLint & React Compiler Remediation (`IMPLEMENTED` / `TESTED` / `ACCEPTED` / `COMMITTED` in `3f9bc60`)
Resolved all 65 CI ESLint errors across 6 files (4 batches) with zero ESLint suppressions:
- `SegmentationPOC.tsx` (`MPMask[]`, legacy `categoryMasks` narrowing, unused vars)
- `camera-controller.ts` (`MediaTrackConstraintSet & { zoom?: number }` preserving temporary 1.75× zoom fallback)
- `pose-smoother.test.ts` (removed 6 redundant `as any` casts)
- `use-try-on-loop.test.tsx` (`Parameters<typeof useTryOnLoop>[0]`, `vi.mocked(...)`, removed dead vars)
- `TryOnMetrics.tsx` (eliminated 30 `react-hooks/refs` + 4 `any` errors; moved DOM reads into `useEffect` with one-shot coalesced RAF, `ResizeObserver`, and video `loadedmetadata`/`resize` listeners with full cleanup)
- `use-try-on-state.ts` (eliminated `react-hooks/refs` render-time ref access via event-driven `ownedController` state, preserving Strict Mode recovery, `customController` non-disposal, and unmount leak protection)

## 4. Pending M6 Work (`PENDING` — Not Implemented)
- **Stage 2B-4+:** Inverse letterbox coordinate mapping, adaptive hair-geometry fitting, renderer consumption of `HairGeometrySnapshot` (with freshness + health guards), segmentation telemetry (`segmentationMs`, `geometryAgeMs`), curated hairstyle assets/selector polish, capture/save/share consent flows, and physical mobile device (Samsung Galaxy A32) acceptance testing.

---

# PART VI — TESTING, QUALITY, AND CI

## 1. Standard Validation Commands

```powershell
# Formatting
pnpm format:check
pnpm format

# Linting (all workspace packages)
pnpm --recursive run lint

# TypeScript typecheck
pnpm --filter web exec tsc --noEmit
pnpm --recursive run --if-present typecheck

# Tests
pnpm --filter web test
pnpm --filter web test <test-file-name>
pnpm test
pnpm test:e2e

# Database (require approval/backup for migrations)
pnpm db:check
pnpm db:migrate
pnpm db:seed
```

## 2. Latest Verified Validation Baseline (`TESTED` / `COMMITTED`)

Verified on `3f9bc60` (and confirmed passing in GitHub Actions by user):
- `pnpm --recursive run lint`: **PASS** — **0 errors, 4 warnings** (all 7 non-web packages clean; `apps/web` has 0 errors and 4 non-blocking warnings).
- `pnpm format:check`: **PASS** — all matched files conform to Prettier.
- `pnpm --filter web exec tsc --noEmit`: **PASS** — **0 diagnostics**.
- `pnpm --filter web test`: **PASS** — **71/71 test files, 714/714 individual tests**, 0 failures.

## 3. Four Known Non-Blocking ESLint Warnings (`CURRENT` — Still Present)

1. `apps/web/src/app/find-my-style/wizard.tsx:115` — `react-hooks/incompatible-library` (React Hook Form `watch()` memoization warning under React Compiler; pre-existing from `4523e60`).
2. `apps/web/src/app/recommendations/client.tsx:335` — `@next/next/no-img-element` (pre-existing from `4523e60`).
3. `apps/web/src/app/recommendations/client.tsx:450` — `@next/next/no-img-element` (pre-existing from `4523e60`).
4. `apps/web/src/lib/cv/hair-segmenter-adapter.ts:88` — `@typescript-eslint/no-unused-vars` (unused `catch (e)` in accepted Stage 1B file).

---

# PART VII — ENGINEERING RULES & ANTIGRAVITY COLLABORATION PROTOCOL (`CURRENT` — MANDATORY)

Every future Antigravity session working on BarberKece **must** follow these rules alongside `AGENTS.md`:

### 1. Authorization & Scope Discipline
- Never modify code, documentation, database state, or Git history without **explicit user approval**.
- Approval for a task authorizes **only** the explicitly stated scope. Never interpret inspection permission as modification permission, and never expand scope silently.

### 2. Git Safety
- **Never** run without explicit user approval: `git add .`, `git add -A`, `git reset`, `git clean`, `git stash`, `git revert`, `git commit --amend`, force pushes, or any staging/committing/pushing command.
- Always check `git status --short` before starting and after finishing work.
- Preserve all unrelated staged, unstaged, and untracked working-tree changes (e.g., on current `HEAD` `be54303`, `.gitignore` has a pre-existing unstaged modification that must be left untouched; `docs/f05a_design_verification.md`, previously untracked, was verified as committed in `be54303` and remains outside unrelated tasks).

### 3. Database & Secrets Safety
- Never execute database migrations without a backup and explicit approval.
- Never inspect, request, print, or include `.env` contents, passwords, tokens, signed URLs, or credentials in output or reports.

### 4. Implementation & Test Quality
- Prefer manual editing for trivial one-line edits; use the agent for multi-file logic, architecture, or complex debugging.
- When proposing any new technology or dependency (original §48), explicitly state its function, reason for use, trade-offs, cost impact (preserving zero-cost MVP direction), and responsive-web compatibility.
- Never weaken tests, remove assertions, or add `.skip`/`.only` or `eslint-disable` comments to force green builds.
- Avoid running the full test suite unnecessarily for tiny/documentation-only changes unless warranted.

### 5. Two-Pass Independent Validation Policy
- Every significant implementation requires **two separate, independently executed validation passes** (never reuse Pass 1 output as Pass 2). If any check fails, fix strictly within approved scope and rerun **both** passes.
- For documentation-only tasks, perform **two separate documentation-quality validation passes** (Pass 1: accuracy & completeness against canonical docs/code; Pass 2: fresh-session self-sufficiency review).

### 6. Status Reporting Precision
- Always distinguish **Implemented**, **Tested**, **Accepted by user**, **Git committed**, and **Production validated**. Never imply passing local unit tests equals production readiness.

### 7. External Antigravity Reports
- Write external reports **only** to the Antigravity artifacts directory outside the repository, overwriting `antigravity_latest_report.md`.
- Never create report files inside the BarberKece repository unless explicitly instructed.

### 8. User Communication Protocol
- Communicate with the user in **natural Indonesian**.
- Write Antigravity prompts and technical documentation in **clear, structured English**.
- Keep explanations practical, accurate, and concise; do not ask the user to repeat context already documented here, and never ask for secrets or credentials.

---

## Specialist Document Index (For Deep-Dive Reference)

| Document | Purpose |
|---|---|
| `AGENTS.md` | Mandatory coding-agent execution guardrails & locked invariants |
| `docs/PRD.md` | Full Release 1 product requirements, acceptance criteria, policies |
| `docs/UX_UI_SPEC.md` | Locked design tokens, colors, typography, wireframes, responsive rules |
| `docs/TECHNICAL_DESIGN.md` | Detailed system design (STEP 1–23) |
| `docs/m0_m5_milestone_closures.md` | Retrospective closure records for M0–M5 |
| `docs/m0_m5_retrospective_audit.md` | Detailed requirements verification matrix for M0–M5 |
| `README.md` | Non-Docker Windows setup & quickstart commands |
