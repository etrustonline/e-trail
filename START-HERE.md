# Try On AI V4 — complete local pilot

Unzip into a new folder. In Terminal, inside `try-on-ai-v4` (where package.json exists):

```sh
cp -n .env.example .env
bun install
bun run build && bun run start
```

Open http://localhost:3000. Fresh local admin: admin@example.com / replace-with-long-random-password. Do not deploy with these credentials. The default server binds only to localhost. Back up the old .env and entire data directory with the old server stopped; optionally restore both into the new project before starting, without overwriting your originals. Existing account passwords are not reset by editing .env. Never share the secret files.

## Paid testing
1. Buy FASHN API credits (not consumer app credits); create API key.
2. Sign in, Account > Admin / API settings > paste key > Verify & save key. Key is encrypted at rest using a locally stored master key; preserve and protect both files in data/.
3. Under Users & credit balances set your test user's balance (e.g. 20). Internal credits are separate from provider credits. Default global cap is 20 reserved paid credits per UTC day, independent of per-user balance. No automatic retry or refunds on ambiguous failure; reconcile in provider dashboard.
4. Select Try on or product page and use a real garment upload. Free Trial remains separate and does not spend paid credits. Set FASHN_CLOTHING_MODEL=tryon-max and FASHN_MAX_MODE=quality in .env for high quality at 3 credits per 1K output; restart server. Defaults use v1.6 for clothes and Max fast for accessories. Do not use old demo output images as real garment inputs.

Camera needs permission, localhost or HTTPS. It captures a still photo, not a real-time AR fitting stream. Product kiosk requires login and credits, resets after two idle minutes when not processing, and does not save ephemeral results to personal history. Provider retention remains independent. Product QR codes are supported; result-sharing QR, full kiosk device isolation and all-world-language translation are not included. Bengali and English typography retained.

Build and live API/camera tests must be run on your machine; this environment lacks Bun and installed project dependencies. This is a local pilot, not a production-ready release.
