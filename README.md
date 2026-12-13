# Try On AI — standalone commercial pilot

Independent project by e-trust.online. Derived from the supplied React prototype; original assets, sizing, demo previews, history, themes and Bangla/English typography retained. This is a **source-code pilot**, not a tested production release. No paid API key is bundled. Do not publish customer images or use a shared customer account on a public kiosk.

## Run on your Mac or server

Install Bun 1.3+ (https://bun.sh) and use Terminal in this folder:

```sh
cp .env.example .env
# Set ADMIN_EMAIL and a unique ADMIN_PASSWORD (16+ characters); keep .env private
bun install
bun run build
bun run start
```

Open http://localhost:3000. Register a separate test customer; sign in with your configured admin account to choose the provider and assign test credits. `FREE_CREDITS=0` by default prevents unbounded public AI spending. The demo preview doesn't need an AI key. `bun test` runs schema smoke tests; `bun run typecheck` is available. Dependencies and full build could not be installed/run in the delivery environment; run these commands before deployment.

Docker: `docker compose up --build`. Persist `/app/data`. For HTTPS behind Cloudflare Tunnel/reverse proxy, set `PUBLIC_URL=https://your-domain`, `COOKIE_SECURE=true`, and strong admin credentials; keep port 3000 private. Do not commit `.env`, user databases or photos. Back up and encrypt the persistent volume; rotate bootstrap secrets. No built-in email verification, password reset, MFA, automated abuse moderation or full production monitoring is provided.

## AI providers

- FASHN direct: `AI_PROVIDER=fashn`, `FASHN_API_KEY=...`. Existing FASHN v1.6 and Max integrations retained; actual entitlement, prices, model inputs and live output need provider-side verification.
- Gateway: `AI_PROVIDER=gateway`, `AI_GATEWAY_URL=https://your-trusted-gpu-or-provider-adapter/generate`, `AI_GATEWAY_TOKEN=...`. A **generic adapter contract**, not a working ModelsLab/Genlook-specific implementation. Your trusted adapter accepts POST JSON `{person, garment, model, category}` (person and garment are data URLs; model is tryon-v1.6 or tryon-max; category is auto/tops/bottoms/one-pieces), bearer auth, and returns `{imageBase64: "..."}` with raw PNG/JPEG/WebP base64. Implement the vendor-specific mapping or self-hosted FASHN v1.5 service separately; v1.5 clothing support is not equivalent to accessory Max. No automatic fallback because a timed-out request may have been billed.
- Admin provider choice applies to new jobs. Queued jobs keep the selected provider. No customer can change provider credentials. Secrets are supplied by environment; use a hosting secret store.

## Commercial flows

Sign in -> personal try-on; Shop -> create one shop per owner, add original garment product photo, generate QR, share public product link; Jobs & credits -> balances, job history, buy credits or subscription, account deletion; Admin -> provider, basic counts and manual credit balances. Product QR opens a product-specific try-on form with consent. Kiosk is a simplified product view requiring each visitor's own account; sign out after each session. This is not yet a managed unattended mall kiosk, shared shop-sponsored credit wallet, or multi-staff/multi-branch tenant system.

Stripe: set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` for one-time credits and/or `STRIPE_SUBSCRIPTION_PRICE_ID` for recurring credits. Configure credits in `.env`. Register `/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`; signature verification and event-object idempotency implemented. Validate in Stripe test mode first. Recurring cancellation/customer portal, refund/chargeback ledger and reconciliation remain pending. Credit reservation is one per submitted job (not the vendor's actual per-model cost); failures/interruption require manual reconciliation, not automatic retry/refund.

## Capacity and privacy

Single-instance SQLite pilot: individual account database and private image namespace, central persistent bounded job queue, per-user rate/credit limits, worker concurrency, deduplication by user/idempotency key, no replay of uncertain in-flight jobs after restart. Keep only one server instance on this data directory; do not scale horizontally yet. `WORKERS` and `MAX_QUEUE` control concurrency/backlog. `RETENTION_DAYS` (default 30) applies to completed history and jobs; saved model photos remain until deleted. Account deletion removes personal storage, sessions, products and jobs; minimal payment IDs remain for deduplication. Third-party provider retention is separate. Remote URL import disabled to avoid SSRF; upload product images instead. Live try-on on bundled demo result images disabled because they are not original garments. Actual provider data processing terms, jurisdiction, consent, children's image safeguards, storage encryption, secure backups and privacy compliance must be reviewed before production. Existing original prototype docs are retained for reference only.

Run `node scripts/load-test.mjs` against a disposable local/staging instance. It tests state endpoints, not GPU capacity. Its default 1,000 requests will exercise rate limiting; successful count and p95 are reported. For production move central data to PostgreSQL, queue to Redis or managed queue, images to private object storage, separate GPU workers, add metrics, distributed rate limits and provider reconciliation. Benchmark 1,000 images/day and peak arrival rate with a real provider, consented test images, controlled spend, and 95th percentile latency before selling capacity.

## Mobile / language

Responsive web UI. Capacitor starter configuration only: use `bunx cap add android` / `bunx cap add ios` and `bunx cap sync` after build; for hosted-web shell testing set `MOBILE_WEB_URL` to your deployed HTTPS URL. Native API integration, persistent auth, camera permissions, deep links, native signing and store review require further work. This ZIP does not include APK/IPA or native projects. Bangla original newspaper headlines use Noto Serif Bengali, body Hind Siliguri; English uses Poppins. Original bilingual UI retained. New commercial screens have partial Bangla labels; additional languages, translated validation strings and full RTL support are not implemented. Font files are loaded via original Google Fonts CSS, not bundled.

## Verification status

TypeScript/TSX source syntax transpiled locally; no dependency-resolved typecheck, runtime build, browser test, Stripe live integration, AI generation, native build or load benchmark performed because Bun/dependencies/API credentials are unavailable in delivery environment. GitHub workflow included for build/smoke tests after upload; no remote repository has been created. See `IMPLEMENTATION-STATUS.md`.
