# V4 changes and limitations

- Added on-demand live camera with device-facing selection, countdown, retake, permission error, and stream cleanup in Free Trial, saved-model screen and product view.
- Cleaned main navigation; account menu includes admin only for admin role. Existing Bengali and English typography retained.
- Admin-only FASHN key verification, encrypted saved credential, balance lookup, removal, model configuration via environment, per-day paid credit reservation and per-user balances. FASHN Max product_image payload and base64 output.
- Product-specific kiosk full-screen request, two-minute idle reset (when not processing), explicit end session, ephemeral jobs and discard endpoint. Login still required; does not isolate staff credentials from physical kiosk access. Not suitable for unattended public deployment yet.
- Existing Free Trial, sample demo, shop product QR, history, payment scaffolding and native app starter retained. Free GPU is quota-limited and subject to public Space availability and privacy.
- Still missing: secure dedicated kiosk device sessions, result QR sharing, unified trial/paid screen, complete global translations, additional provider-specific adapters, live camera/API test, dependency install/build, end-to-end tests, payment and load verification. No user database or real API key included in this archive.
- Validation: TypeScript transpile syntax checks only (not full type checking), archive integrity and configuration inspection. No claim of live generation or production readiness.
