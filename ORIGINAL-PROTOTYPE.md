# AI Try-On Webapp — Full Source Code

A virtual try-on webapp by **e-trust.online**. A customer permanently saves
their own full-body photo as their "model", then picks a dress from the demo
catalog or uploads/pastes a dress image, and AI shows how the dress looks on
them. Built for clothing shops (in-store kiosk or public webapp).

UI language: Bangla (default) + English. No prices anywhere in the demo
catalog — each shop adds its own prices when selling.

---

## Tech stack

| Layer | Technology |
|---|---|
| Client | React 19 + TypeScript, Tailwind CSS v4, TanStack Query |
| Server | TypeScript server actions (`@hatch/space-sdk`), Zod validation |
| Database | SQLite via Drizzle ORM (schema + migrations included) |
| Image storage | Blob storage (model photos, try-on results) |
| AI try-on | [Fashn.ai](https://fashn.ai) API — `tryon-v1.6` for clothing, `tryon-max` for sunglasses |
| Package manager / bundler | Bun |
| Fonts | Hind Siliguri + Noto Serif Bengali (Bangla), Poppins + Playfair Display (English) |

> **Runtime note (important):** This app was built as a Muse web artifact
> (TypeScript space). The server actions run inside that runtime, which
> provides `ctx.db` (SQLite), `ctx.blobs` (image storage) and the typed
> client↔server RPC. The `@hatch/space-sdk` dependency in `package.json`
> points to a local file path (`file:/opt/hatch/...`) that only exists inside
> that runtime. To deploy standalone (own server/VPS), keep the client as-is
> and re-implement the thin server layer in `server/src/actions.ts` with any
> backend (Node/Bun + SQLite + file storage) — the action logic itself
> (Fashn calls, SSRF guard, validation) is plain TypeScript and ports
> directly. The client calls actions by name through `client/src/api.ts`.

## Project structure

```
├── README.md                  ← this file
├── package.json               ← dependencies + scripts
├── bun.lock                   ← locked dependency versions
├── bunfig.toml                ← Bun install config
├── tsconfig.base.json         ← shared TypeScript config
├── space.json                 ← app metadata (name, entry, runtime)
├── icon.webp                  ← app icon
├── client/
│   ├── index.html             ← HTML entry
│   ├── build.mjs              ← client bundle script (SDK-owned config)
│   ├── tsconfig.json
│   └── src/
│       ├── App.tsx            ← main app screens & flow
│       ├── components.tsx     ← shared UI components
│       ├── catalog.ts         ← demo catalog: 33 outfits, 1 demo per dress type
│       ├── strings.ts         ← all UI text (Bangla + English)
│       ├── size.ts            ← size suggestion (BD size chart S–XXL)
│       ├── image.ts           ← client image helpers (resize/compress)
│       ├── types.ts           ← shared client types
│       ├── api.ts             ← typed RPC client for server actions
│       ├── main.tsx           ← React entry
│       ├── globals.d.ts       ← asset module declarations
│       ├── theme.css          ← theme tokens (light / dark / eye protection)
│       └── assets/            ← demo model + try-on images (WebP)
│           └── thumbs/        ← lightweight thumbnails for fast loading
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── actions.ts         ← all server actions (see below)
│       └── schema.ts          ← database schema (Drizzle)
└── drizzle/                   ← SQL migrations (0001–0004) + journal
```

### Server actions (`server/src/actions.ts`)

- `getState` / `loadMoreHistory` — saved models, measurements, history, key status, usage counts
- `saveModelPhoto` / `setDefaultModel` / `setModelFraming` / `deleteModel` — "আমার মডেল" management
- `saveMeasurements` — height/weight/chest/waist for size suggestion
- `saveApiKey` / `removeApiKey` — Fashn.ai key, verified before saving, stored server-side only
- `fetchDressFromUrl` — downloads a dress image from a pasted link (SSRF-hardened, 10 MB cap)
- `generateTryOn` — live AI try-on via Fashn.ai (see credit-safety note below)
- `recordSampleTryOn` — logs a demo try-on to history (no AI call)
- `deleteHistory` — removes a history item and its images

### Database (`server/src/schema.ts` + `drizzle/`)

- `model_photos` — saved model photos (blob key, default flag, framing, measurements)
- `tryon_history` — one row per try-on (demo or live result)
- `settings` — key/value: Fashn API key + generation counters

## Install

Requires [Bun](https://bun.sh) (the project pins `bun@1.3.10`).

```bash
bun install
```

Note the `@hatch/space-sdk` local-file dependency described in the runtime
note above — inside the Muse runtime it resolves automatically; outside it,
replace that dependency with your own server layer first.

## Run / build

```bash
bun run typecheck   # TypeScript check (client + server)
bun run build       # build server bundle + client bundle
```

- `build:server` bundles `server/src/actions.ts` → `server/dist/actions.js`
- `build:client` runs `client/build.mjs` → `client/dist/`

In the Muse runtime the app is served from `client/dist/index.html`
(see `space.json`) and the actions run server-side; there is no separate
dev server to start. For standalone deployment, serve `client/dist/` as
static files and host the ported action handlers behind the same
`./actions` endpoint the client POSTs to.

## Environment / API key setup

**No `.env` file and no hardcoded keys.** The only credential is the
[Fashn.ai](https://fashn.ai) API key, entered by the shop owner inside the
app:

1. Buy credits at fashn.ai (minimum pack is 100 credits; clothing try-on
   ≈ $0.075/image, sunglasses via `tryon-max` is priced separately).
2. Create an API key in the Fashn dashboard.
3. Open the app → **Settings** → paste the key → Save.

The key is verified against Fashn (free credits lookup) before saving,
stored only in the server-side `settings` table, and never sent back to the
browser. Demo/sample try-ons work without any key; live generation on a
customer's own photo needs the key and spends credit per image.

**Credit safety:** `generateTryOn` retries once only when Fashn explicitly
reports the job as failed (failed jobs are not charged). On timeout or
network loss it never auto-retries, so a slow job can never double-charge.

## Features

- **আমার মডেল (My Model):** customer saves their full-body photo once;
  afterwards they only pick/upload a dress and the try-on generates on their
  saved photo. Multiple photos, default model, full/half-body framing.
- **Demo catalog — 33 outfits, exactly one demo per dress type, no prices:**
  - মেয়ে / Girls (10): saree, salwar kameez, lehenga, abaya, kurti, gown,
    western dress, tops, skirt, three-piece
  - ছেলে / Boys (10): panjabi, kurta, sherwani, shirt, t-shirt, polo,
    jacket, suit, fatua, trousers
  - বাচ্চা / Kids (7): frock, panjabi, lehenga, salwar kameez, shirt,
    t-shirt, party dress
  - নবজাতক / Newborn (5): romper, onesie, frock, panjabi set, winter set
  - অ্যাক্সেসরিজ / Accessories (1): sunglasses (image upload, no live camera)
- **Category-matched demo models:** girls/boys/kids/newborn categories each
  show their own demo model with before/after comparison.
- **Own dress:** upload a dress image or paste an image link from the net.
- **Live AI try-on** on the customer's own photo via Fashn.ai; works for
  every body type including overweight customers (garment is fitted to the
  photo's own body shape).
- **Size suggestion:** height/weight/chest/waist → S–XXL suggestion from a
  Bangladeshi size chart, with tight/loose notes and an honest disclaimer
  (AI shows the look; it cannot guarantee exact fit).
- **History:** every try-on saved, reopenable with before/after slider,
  downloadable, deletable; paginated loading.
- **Bangla + English** full UI toggle.
- **3 themes:** Light, Dark, Eye Protection (warm sepia, reduced blue light).
- **Privacy-honest copy:** live try-on photos are sent to Fashn.ai for
  generation — stated in the app, with guardian-consent wording for kids.
- **Security:** SSRF-hardened URL fetch (private/reserved hosts and
  redirects to them blocked, streaming 10 MB cap), magic-byte image
  validation on every upload, API key server-side only.
- **Fast on slow networks:** WebP demo images with lightweight thumbnails
  and lazy loading.

## Known limitations (before selling)

- **Single shared account:** there is no per-user/per-shop login yet. Anyone
  with access shares the same saved photos, history and API key. Add user
  accounts before public/multi-shop deployment.
- **Live generation** needs a paid Fashn.ai key (see above); test with real
  photos (including overweight, panjabi, suit, sunglasses) before promising
  results to customers.

---

© e-trust.online — AI Try-On Webapp source code.
