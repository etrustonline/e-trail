# Scope status (pilot)

| Requested item | Delivered | Remaining verification / work |
|---|---|---|
| Remove Muse SDK | Replaced source imports, Vite build and RPC | Install/build |
| Standalone backend | Bun HTTP, SQLite, private file storage | Runtime tests |
| Authentication | Registration/login/session/logout | Verify email, reset, MFA, security review |
| Shop dashboard | Owner shop, original catalog, public product links | Staff, branches, shop-funded credit pool |
| Super admin | Provider selector, job counts, manual credits | Cost ledger, audit logs, pagination |
| Multi-provider | FASHN and generic gateway | ModelsLab/Genlook vendor adapters, self-host model |
| Cost & credit | Credit reservation, per-user limits, queue | Exact vendor cost, failure reconciliation, refunds |
| Real catalog | Add/delete own products with original images | Inventory, editing and analytics |
| QR try-on | QR link, product view and consent | Device/browser testing |
| Kiosk | Simplified authenticated product mode | Unattended secure session/tenant management |
| Payment/subscription | Stripe Checkout and signed webhook handlers | Test mode verification, customer portal, refunds |
| Android/iOS | Responsive UI, Capacitor starter | Native project generation, signing, publish |
| Privacy/security | User-scoped storage, hashed passwords, private cookies, deletion, retention, limits | Encryption at rest, provider compliance, penetration test |
| Load test | Script and CI schema smoke tests | Actual GPU/API load test, scaling |

Existing bundled demo images remain demo-only; URL import disabled until safe proxy is implemented. No external API account purchased or configured. No production readiness or throughput guarantee.
