# CAConnect — PRD & Build Log

## Original Problem Statement
Build **CAConnect** — a production-grade, mobile-first Chartered Accountant professional-services
marketplace. Two engagement models: (A) instant/scheduled consultations and (B) long-running
professional service cases (ITR, GST, incorporation, ROC/MCA, TDS, NRI tax, advisory, audit).
Roles: Customer, Professional (CA), Admin. MVP uses **realistic mock integrations** behind provider
interfaces so real providers can replace them later without rewriting business logic, DB or API contracts.

## Architecture
- **Stack:** React (mobile-first responsive web) + FastAPI + MongoDB (motor).
- **Auth:** Mock OTP → JWT Bearer token (localStorage `cac_token`). Master demo OTP `123456`.
- **Integration abstraction:** `providers.py` defines provider interfaces + `Mock*` implementations
  + `get_provider(kind)` factory resolved from env (`PAYMENT_PROVIDER=mock`, etc.). Business logic
  never calls a provider SDK directly. Mock providers return realistic ids/statuses/timestamps/latency.
- **Backend layout:** `core.py` (db, JWT, RBAC guards, notify, analytics), `providers.py`,
  `seed.py`, `server.py`, and `routers/{auth,catalog,consultations,cases,chat,reviews,professional,admin,notifications}.py`.
- **State machines (backend-owned):** consultation REQUESTED→PAYMENT_PENDING→CONFIRMED→ACCEPTED→WAITING→IN_PROGRESS→COMPLETED (+CANCELLED/REFUND_PENDING/REFUNDED/DISPUTED); case OPEN→ASSIGNED→IN_PROGRESS→AWAITING_INFO→UNDER_REVIEW→COMPLETED.
- **Mock console:** admin dev view of outgoing SMS/email/push at `/api/admin/mock-console`.

## User Personas
- **Customer:** individual/SME needing tax & compliance help; searches, books, pays, consults, tracks cases.
- **Professional (CA):** verified accountant; manages profile, services, availability, consultations, cases, earnings/payouts.
- **Admin:** verifies CAs, monitors users/consultations/cases/payments, processes mock refunds, views analytics.

## Implemented (2026-06)
- Mock OTP auth + JWT, role-based routing & guards, seeded demo data (10 categories, 30 services,
  20 CAs, 100 customers, 100 reviews, 50 consultations, 30 cases, 100+ transactions).
- Customer: search/filter CAs, AI match, CA profile + reviews + availability slots, booking,
  mock payment gateway (Success/Failure/Pending), consultations list, simulated video room (timer,
  mute/camera/end, AI summary), reviews, chat (polling, typing, read), cases + documents, notifications.
- Professional: dashboard (stats, online toggle, incoming accept/start), consultations, cases with
  status updates & deliverables, services CRUD, availability editor, earnings + mock payouts, profile editor, verification submission.
- Admin: overview (revenue chart + funnel), verifications (approve/reject/request-info), users, transactions + mock refunds, mock integration console.
- Ownership/RBAC guards on consultation & case mutation endpoints (participant-only).
- Verified by testing agent: 38/38 backend tests pass, frontend flows 100%.

## Mocked (MVP) — clearly simulated
Payment, refund, payout, video/audio, SMS, email, push, object storage, identity/KYC, AI matching/summaries, OTP.
All behind provider interfaces; swap to real by adding a provider + flipping an env var.

## Backlog (P1/P2)
- P1: Enforce review only after COMPLETED consultation; require professional ACCEPTED before start (vs instant).
- P1: Case-linked payment/escrow flow; deliverable download of real files (currently metadata).
- P2: BullMQ/Redis-style background jobs (reminders, reconciliation) — currently synchronous.
- P2: Real Socket.IO chat (currently polling); disputes workflow; feature-flag driven real-provider swap.
- P2: Lifespan handlers (replace deprecated on_event); contract tests for provider interfaces.

## Test Credentials
Customer `9000000001`, Professional `9000000002`, Admin `9999999999`. OTP `123456`. See `/app/memory/test_credentials.md`.
