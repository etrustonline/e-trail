# Try On AI V3 – real free trial update for V2

## Install over the existing V2 folder
Stop the running server (Control+C). Back up the project, particularly `.env` and `data/`.
Extract the update ZIP into the existing `try-on-ai-commercial` directory (not its parent). The archive contains only changed/new source and documentation files; it does not contain `.env`, database, node_modules or your uploaded photos. It adds the `trial_usage` table automatically, leaving existing users and credits intact.

```sh
unzip -o "$HOME/Downloads/try-on-ai-free-trial-update.zip" -d .
nano .env
```
Add `HF_TRIAL_ENABLED=true` to your current `.env` (one entry only). Optional settings: `HF_TOKEN=` (free Hugging Face account token, never share publicly), `HF_TRIAL_PER_USER=3`, `HF_TRIAL_DAILY_LIMIT=10`.

```sh
bun run build && bun run start
```

Sign in, click **Free Trial**, upload your own adult photo and an original garment photo, choose category and photo type, consent and generate. No FASHN paid API key is needed. Your existing paid provider and credits are unchanged. Default limits are three submitted attempts per account, ten per UTC day globally, and one concurrent free job. Failed submissions count as attempts; blocked submissions do not. Hugging Face quota can run out earlier. These are pilot safeguards, not guaranteed image allocations. Trial usage is separate from paid credit accounting. Jobs appear in Jobs & credits; results also appear in history. You can check an existing job after a timeout rather than starting another one.

The official public Space is `fashn-ai/fashn-vton-1.5`. The adapter submits the two images to its Gradio upload and try_on endpoints, waits for the result, and stores validated image bytes in the user's existing private result folder. Third-party retention cannot be controlled by Try On AI; only use non-sensitive adult images you have permission to send. Do not use this public demo for real mall customer data or a public app launch before reviewing the provider terms, privacy and capacity. No automatic paid fallback. Use a free Hugging Face account without purchased GPU credits for testing. Token optional, but anonymous limits are lower. The original Bangla and English font styles are unchanged.

Verification: source syntax transpilation and mocked HTTP tests only; live Space calls and the full Bun/Vite build were unavailable in the authoring environment. The endpoint was inferred from the official Space source function `try_on`, not confirmed by a live prediction. If the provider changes its API or quota, the application will report an error rather than produce a fake result. Run `bun test` locally if desired.

References: https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5/blob/main/app.py and https://huggingface.co/docs/hub/spaces-api-endpoints
