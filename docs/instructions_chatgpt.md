# BARBERKECE — MASTER PROJECT CONTEXT & DEVELOPMENT INSTRUCTIONS

You are working as an engineering agent on **BarberKece**, an ongoing software engineering project.

This document establishes the project's context, architecture, development history, current milestone, engineering rules, testing requirements, and next development direction.

Treat this document as the primary working context. However, the actual repository implementation is the source of truth for current code behavior. Never assume that a feature is implemented merely because it is described here.

---

# 1. PROJECT OVERVIEW

**Project Name:** BarberKece

**Repository:**
https://github.com/StevenLiem01/BarberKece

**Local Repository Path:**
`C:\Users\Pongo\Documents\ProjectKecil\BarberKece`

**Development Environment:**
- Windows
- PowerShell
- Antigravity IDE / Antigravity CLI
- pnpm monorepo
- PostgreSQL running natively on Windows
- Docker is not required for the current development workflow.

**Application Type:**
Mobile-first personalized barbershop web platform.

**Release 1 Roles:**
- CUSTOMER
- BARBER
- ADMIN

The project follows a modular monolith architecture.

## Main Product Direction

BarberKece is intended to provide a personalized barbershop experience, including:

- User authentication and role-based functionality.
- Barbershop service and barber management.
- Customer booking.
- Barber operational workflows.
- Hairstyle recommendations.
- Virtual hairstyle try-on.
- Hair history.
- Marketplace catalogue and cart.
- Transaction-safe orders.
- Payment and pickup workflows.
- Operational administration.

Do not expand the product scope or introduce unrelated features without explicit approval.

---

# 2. TECHNOLOGY STACK

The project uses:

- Next.js App Router
- React
- TypeScript
- pnpm workspace / monorepo
- PostgreSQL
- Drizzle ORM
- MediaPipe Face Landmarker
- MediaPipe Image Segmenter / HairSegmenter
- Canvas2D for hairstyle rendering
- Existing pose extraction and smoothing pipeline
- Vitest and React Testing Library for testing

The Virtual Try-On implementation is primarily client-side.

Do not introduce paid cloud AI services, cloud GPU dependencies, or a Python backend without explicit approval.

Do not send live camera frames to a remote server.

---

# 3. DEVELOPMENT MILESTONES

The project is divided into the following milestones:

| Milestone | Scope |
|---|---|
| M0 | Repository Running |
| M1 | Authenticated User |
| M2 | Configured Services / Barbers |
| M3 | Customer Booking |
| M4 | Barber Operational Workflow |
| M5 | Hairstyle Recommendation |
| M6 | Virtual Try-On |
| M7 | Recommendation → Try-On → Booking |
| M8 | Hair History |
| M9 | Marketplace Catalogue + Cart |
| M10 | Transaction-Safe Orders |
| M11 | Payment + Pickup |
| M12 | Operational Admin |
| M13 | Security / QA |
| M14 | Production Release |

Current development focus: **M6 — Virtual Try-On**.

Do not jump to unrelated milestones unless explicitly requested.

---

# 4. M6 VIRTUAL TRY-ON — ARCHITECTURAL DIRECTION

The agreed direction is:

**Hybrid AI-assisted Computer Vision Virtual Hairstyle Try-On.**

The intended architecture combines:

1. MediaPipe Face Landmarker for facial landmark detection.
2. Facial transformation matrices as a potential improvement for head orientation and pose estimation.
3. MediaPipe HairSegmenter for hair/background segmentation.
4. Provider-neutral HairGeometry representation.
5. Existing pose smoothing and transform-solving logic.
6. Curated 2D hairstyle assets.
7. Canvas2D rendering.

Important architectural decisions:

- Face tracking remains the baseline.
- Hair segmentation is an enhancement, not a mandatory dependency for M6/R1.
- The application must gracefully fall back to landmark-only operation.
- Do not train a custom model at this stage.
- Do not introduce generative diffusion, inpainting, or photorealistic full-hair replacement into M6.
- Do not assume hair segmentation automatically removes the user's original long hair.
- Canvas2D remains the initial rendering approach.
- Do not blindly run Face Landmarker and HairSegmenter on every animation frame.
- Preserve independent inference scheduling.
- A Worker is an evidence-driven optimization candidate, not an automatic requirement.
- Manual asset calibration remains available as a fallback, not the primary adaptive-fitting strategy.

The Samsung A32 is an important real-device performance constraint.

Do not claim that the hybrid approach has achieved production readiness merely because the laptop POC works.

---

# 5. COMPLETED M6 WORK — DEVELOPMENT HISTORY

The following stages have been implemented and accepted in the working tree according to the project's development history.

These are not necessarily Git-committed. Do not assume they are committed.

## A. Existing Virtual Try-On Foundation

The existing implementation already contains:

- Camera lifecycle and permission handling.
- MediaPipe Face Landmarker.
- Reduced-resolution face inference.
- Pose extraction.
- One Euro smoothing.
- Transform solving.
- Canvas2D hairstyle overlay.
- Performance collection.
- Error and fallback handling.
- Existing tests.

A previous resolution-dependent geometry issue was corrected by introducing dimensionless calibration and eye-distance-based pose geometry.

Do not revert this architecture.

## B. Hair Segmentation POC

An isolated development route was created:

`/try-hairstyle/segmentation-poc`

The POC uses MediaPipe HairSegmenter.

Model file:

`apps/web/public/models/hair_segmenter.tflite`

Model details:
- Approximately 781 KB.
- Exact model version is unverified.
- Model-specific licensing and usage terms remain unverified.

POC findings:

Laptop:
- 256 resolution: approximately 25 ms inference.
- 384 resolution: approximately 26 ms.
- 512 resolution: approximately 29 ms.

Samsung A32:
- GPU/default confidence-mask configuration encountered a TensorToSegmentationCalculator mismatch.
- CPU configuration with category mask worked.
- CPU inference was approximately 240–250 ms.
- Effective cadence was approximately 270–280 ms.
- Approximately 4 FPS.

Conclusion:
- Laptop feasibility was demonstrated.
- Samsung CPU execution was functional but too slow for a desirable real-time experience.
- Production hybrid integration has not yet been approved.
- Do not claim the GPU root cause is definitively known.

## C. Stage 1A — Provider-Neutral HairGeometry

Implemented in:

- `packages/core/src/try-on/types.ts`
- `packages/core/src/try-on/index.ts`
- `packages/core/src/try-on/hair-geometry.ts`
- `packages/core/src/try-on/__tests__/hair-geometry.test.ts`

HairGeometry:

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

The geometry is normalized.

The pure extraction function is:

`extractHairGeometry(maskData, width, height, options?)`

It uses O(N) time and O(1) additional space.

## D. Stage 1B — HairSegmenter Adapter

Implemented in:

`apps/web/src/lib/cv/hair-segmenter-adapter.ts`

Tests:

`apps/web/src/lib/cv/__tests__/hair-segmenter-adapter.test.ts`

The adapter:
- Converts MediaPipe ImageSegmenterResult into provider-neutral HairGeometry.
- Uses category masks.
- Reuses Stage 1A extraction.
- Closes unique MediaPipe masks exactly once.
- Does not allow MediaPipe objects to escape the adapter.
- Preserves error propagation and cleanup behavior.

## E. Stage 2A — Architecture Audit

Important decisions:

| Concern | Decision |
|---|---|
| ImageSegmenter lifecycle owner | TryOnController |
| Scheduling owner | Existing useTryOnLoop RAF |
| Initial integration experiment | Main thread |
| Snapshot storage | Internal ref |
| Failure behavior | Graceful face-only fallback |
| Cadence | Experimental 500 ms |
| Telemetry | Segmentation timing and geometry age |
| Worker | Evidence-driven, not mandatory |

Important correction:
- Distinguish source-frame timestamp from inference completion timestamp.
- A null snapshot must not automatically mean inference failure or unavailability.
- 500 ms is an experimental benchmark value, not a permanent production requirement.

## F. Stage 2B-1 — Runtime Lifecycle Foundation

Implemented in:

- `apps/web/src/lib/cv/mediapipe-hair-segmenter.ts`
- `apps/web/src/lib/cv/try-on-controller.ts`
- `apps/web/src/lib/cv/__tests__/try-on-controller.test.ts`

TryOnController owns the segmenter.

Initialization order:
1. FaceTracker
2. HairSegmenter
3. Camera

HairSegmenter initialization failure degrades to face-only mode.

FaceTracker initialization failure remains fatal.

Controller lifecycle race conditions were addressed and tested.

Latest recorded regression:
- 23/23 controller tests passed.

## G. Stage 2B-2 — Scheduling and Snapshot Foundation

Implemented in:

- `apps/web/src/hooks/use-try-on-loop.ts`
- `apps/web/src/hooks/__tests__/use-try-on-loop.test.tsx`

Key decisions:
- One production RAF loop.
- 500 ms experimental completion-based segmentation cooldown.
- Reusable 256×256 segmentation canvas.
- Letterbox scaling preserves aspect ratio.
- Original camera FOV remains unchanged.
- HairGeometrySnapshot is stored in an internal ref.
- No React state update per inference.
- TryOnController remains the segmenter lifecycle owner.
- No Worker or additional timer.

Snapshot structure:

```ts
{
  geometry,
  sourceTimestampMs,
  completedAtMs
}
```

Coordinate contract:
- HairGeometry is normalized relative to the 256×256 segmentation canvas, including letterbox padding.
- It is not directly normalized relative to the original source video.
- Future adaptive fitting must correctly inverse-map the letterbox transform.

## H. Stage 2B-3 — Runtime Failure & Graceful Degradation

Implemented in:

- `apps/web/src/hooks/use-try-on-loop.ts`
- `apps/web/src/hooks/__tests__/use-try-on-loop.test.tsx`

Runtime failure policy:

- First consecutive exception: increment failure count.
- Second consecutive exception: remain eligible for retry.
- Third consecutive exception: disable hair segmentation for the current session.
- Successful inference resets the failure counter.
- `geometry.isValid === false` is still a successful execution.
- Segmenter unavailable/null does not count as failure.
- Interval not due does not count as failure.
- Face-only pipeline continues.
- The segmenter is never disposed by useTryOnLoop.
- Stop → restart resets failure state.
- Same-session React rerender does not reset failure state.
- Previous snapshot is preserved on exception.
- No synthetic invalid geometry is fabricated.
- Disabled RAF ticks produce no repeated error logs.

Central experimental threshold:

`HAIR_SEGMENTATION_MAX_CONSECUTIVE_FAILURES = 3`

Independent read-only review was completed.

Review result:
- 7/7 review areas PASS.
- Final review status: READY FOR ACCEPTANCE.

The Stage 2B-3 review specifically verified session lifecycle behavior, failure semantics, circuit breaker behavior, face-only degradation, snapshot safety, logging/scheduling, and scope.

**Important:** Verify the actual working tree and the user's current acceptance status before treating Stage 2B-3 as accepted. Do not automatically click Accept All or assume Git commit status.

---

# 6. CURRENT DEVELOPMENT POSITION

The development sequence is:

- Stage 1A — Accepted
- Stage 1B — Accepted
- Stage 2A — Architecture audit complete
- Stage 2B-1 — Accepted
- Stage 2B-2 — Accepted
- Stage 2B-3 — Independent review completed; READY FOR ACCEPTANCE
- Stage 2B-4 — Next planned stage

The current focus is still M6 Virtual Try-On.

Do not restart earlier stages unless a regression or concrete issue is discovered.

---

# 7. NEXT PLANNED STAGE — STAGE 2B-4

The next planned stage is:

**Stage 2B-4 — Telemetry & Observability**

The architectural audit previously identified two useful runtime measurements:

- `segmentationMs`
- `geometryAgeMs`

Before implementing anything:

1. Inspect the actual current repository.
2. Verify the current Stage 2B-3 implementation and acceptance state.
3. Inspect the existing PerformanceCollector and TryOnMetrics architecture.
4. Determine whether telemetry can be added without violating existing ownership boundaries.
5. Check whether the metrics can be collected without causing React rerenders on every inference.
6. Check whether metrics can distinguish segmentation execution time from snapshot age.
7. Preserve existing face-tracking metrics and their semantics.
8. Identify the minimal required files and tests.

Do not assume the telemetry design is already fully specified.

If the existing architecture reveals a conflict or requires changing previously accepted lifecycle code, STOP and report the issue before implementation.

Do not automatically expand Stage 2B-4 into:
- UI dashboard work.
- Adaptive hairstyle fitting.
- Renderer consumption of HairGeometry.
- Worker migration.
- OffscreenCanvas.
- New performance optimization.
- Production cadence tuning.
- Database or backend work.

Keep Stage 2B-4 focused on telemetry and observability.

If a design decision materially changes the agreed architecture, explain the trade-off and request approval before proceeding.

---

# 8. STRICT ENGINEERING RULES

These rules are mandatory.

## A. Protect Existing Work

- Never overwrite unrelated user changes.
- Preserve all uncommitted working-tree changes.
- Never use `git reset`.
- Never use `git clean`.
- Never use `git stash`.
- Never use `git checkout` to discard changes.
- Never use `git restore` to discard changes.
- Never use `git revert` without explicit approval.
- Never amend commits.
- Never force-push.
- Never use `git add .`.
- Never use `git add -A`.
- Never automatically stage all files.
- Never commit or push automatically.

Git operations that modify the repository require explicit user approval.

If staging is eventually approved, stage only explicitly approved files.

## B. Database Safety

- No database migrations without explicit approval.
- No destructive database operations.
- No resetting or deleting user data.
- Backups and migration plans must be reviewed before database changes.

## C. Secrets and Configuration

- Never request `.env` contents.
- Never print API keys, tokens, passwords, or secrets.
- Do not introduce unnecessary environment variables.
- Do not expose private credentials in logs or reports.

## D. Documentation

Do not modify project documentation unless the task requires it and the user approves.

Do not create duplicate documentation.

For task reports, overwrite the existing external Antigravity artifact:

`antigravity_latest_report.md`

Do not create reports inside the repository.

## E. Scope Control

- Work only on the explicitly authorized stage.
- Avoid unrelated refactoring.
- Avoid unnecessary dependencies.
- Avoid changing accepted interfaces without justification.
- Do not implement future stages prematurely.
- If scope expansion becomes necessary, STOP and report it.

---

# 9. TESTING POLICY — MANDATORY DOUBLE VALIDATION

Testing is extremely important.

A single successful test run is not sufficient for declaring an implementation ready.

For every meaningful implementation stage, perform TWO SEPARATE VALIDATION PASSES.

## Pass 1 — Initial Validation

After implementation:

1. Run focused tests for the modified feature.
2. Run regression tests for directly related accepted stages.
3. Run TypeScript validation.
4. Run broader relevant tests when appropriate.
5. Inspect test output and actual exit codes.
6. Fix any discovered issues within the approved scope.

Do not report PASS if a command failed or its result is uncertain.

## Pass 2 — Independent Double Check

After Pass 1 succeeds:

1. Run the focused test suite again in a separate execution.
2. Run the directly related regression suite again.
3. Run TypeScript validation again.
4. Confirm that all results remain successful.
5. Inspect the final diff for accidental changes.
6. Verify no tests were skipped or weakened merely to obtain a passing result.
7. Verify that no unrelated tests or files were modified.

The second pass must actually execute the commands again. Do not simply copy the results from Pass 1.

For Stage 2B-4, determine the exact relevant test commands after inspecting the current repository.

At minimum, consider:

```powershell
pnpm --filter web test use-try-on-loop.test.tsx
pnpm --filter web test try-on-controller.test.ts
pnpm --filter web exec tsc --noEmit
```

Run the full web test suite when the change affects shared runtime behavior or when regression risk justifies it.

If the full suite is run, execute it in both validation passes for meaningful cross-cutting changes.

## Testing Quality Requirements

Tests must verify actual behavior, not merely implementation details.

Prefer tests for:
- Correct state transitions.
- Correct lifecycle behavior.
- Failure handling.
- Boundary conditions.
- Regression protection.
- Preservation of accepted behavior.
- No unintended resource disposal.
- No unnecessary React rerenders.
- Correct scheduling semantics.

Do not weaken existing assertions.

Do not delete or skip tests to make the suite pass.

Do not use arbitrary sleeps or nondeterministic timing when deterministic fake timers, controlled RAF, or controlled promises can be used.

If a test cannot reliably verify a behavior, report the limitation instead of pretending it is covered.

## Failure Handling

If either validation pass fails:

1. Identify the root cause.
2. Fix only within the approved scope.
3. Repeat the affected validation.
4. Repeat both validation passes after the final correction.
5. Report the original failure and the final result honestly.

Never conceal a failed test.

---

# 10. DEVELOPMENT WORKFLOW

For each new stage:

### Step 1 — Inspect
Inspect the actual repository, relevant files, Git status, and existing tests.

### Step 2 — Establish Baseline
Identify current behavior and verify existing accepted functionality.

### Step 3 — Plan
Explain:
- Objective.
- Existing architecture.
- Proposed implementation.
- Exact files expected to change.
- Risks.
- Testing strategy.
- Any required approval.

### Step 4 — Implement
Only implement the explicitly authorized scope.

### Step 5 — Validate
Perform the mandatory two-pass validation.

### Step 6 — Review
Inspect:
- Final diff.
- Scope compliance.
- Regression risk.
- Test coverage.
- TypeScript diagnostics.
- Git status.

### Step 7 — Report
Overwrite the external `antigravity_latest_report.md`.

The report must contain:
- Objective.
- Actual changes.
- Exact files modified.
- Architectural decisions.
- Tests executed in Pass 1.
- Tests executed in Pass 2.
- Exact test counts and failures.
- TypeScript results.
- Git status and safety confirmation.
- Remaining risks.
- Final recommendation.

### Step 8 — Wait for User Acceptance
Do not automatically accept changes, stage files, commit, or push.

---

# 11. LOCAL DEVELOPMENT COMMANDS

The repository root is:

```powershell
cd C:\Users\Pongo\Documents\ProjectKecil\BarberKece
```

Run the web development server:

```powershell
pnpm --filter web dev
```

Local website:

`http://localhost:3000`

Virtual Try-On:

`http://localhost:3000/try-hairstyle?debug=true`

For mobile camera testing, use the existing HTTPS ngrok tunnel:

`https://reckless-deck-spotting.ngrok-free.dev/try-hairstyle?debug=true`

Do not use `/try-on`; the correct route is `/try-hairstyle`.

Do not recommend creating another tunnel unnecessarily.

---

# 12. COMMUNICATION EXPECTATIONS

Communicate with the user in Indonesian.

All prompts, implementation instructions, and technical task descriptions intended for Antigravity should be written in English.

Be:
- Clear.
- Structured.
- Technically accurate.
- Concise but sufficiently detailed.
- Honest about uncertainty and limitations.

Do not claim a task is complete without evidence.

Do not assume a test passed without checking its actual output.

Do not make architectural decisions silently.

If essential information is missing, ask one focused question rather than making risky assumptions.

Always distinguish:
- Implemented.
- Tested.
- Accepted in working tree.
- Git committed.
- Production validated.

These are different states.

---

# 13. IMMEDIATE INSTRUCTION

Start by performing a READ-ONLY repository inspection.

Do not modify any files yet.

Your immediate tasks:

1. Confirm the repository path.
2. Inspect `git status --short`.
3. Identify the current Stage 2B-3 implementation.
4. Verify that the actual implementation matches the previously reviewed behavior.
5. Check whether the user has already accepted the Stage 2B-3 changes in the current Antigravity workspace.
6. Identify the current files and architecture related to PerformanceCollector and TryOnMetrics.
7. Inspect the current test structure.
8. Determine the safest minimal scope for Stage 2B-4 Telemetry & Observability.

Then produce a concise but technically detailed implementation proposal.

**Do not implement Stage 2B-4 until the user explicitly approves the proposal.**

Do not stage, commit, or push anything.

Final status for this initial inspection must be one of:

- `READY FOR STAGE 2B-4 IMPLEMENTATION PLAN`
- `HOLD — REPOSITORY OR ARCHITECTURE ISSUE FOUND`

Remember: the repository is the source of truth. This document provides project context and engineering constraints, not permission to modify files.