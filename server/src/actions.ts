// Actions for the AI Try-On webapp.
//
// - Saved model photos ("আমার মডেল"), their measurements, and try-on
//   results live server-side: image bytes in ctx.blobs, metadata in the DB.
// - The Fashn.ai API key is stored server-side in the settings table and is
//   never returned to the client; only a "key saved" boolean is exposed.
//   Saving a key first verifies it against the Fashn API (a credits lookup
//   that costs nothing) and only stores it when Fashn accepts it.
// - Sample flow (demo model + catalog demo) is handled client-side with
//   pre-generated images; recordSampleTryOn only logs it to history.
// - generateTryOn is the only live AI path and fails honestly in Bangla
//   when no key is saved or Fashn rejects the job — it never fakes a
//   result. It retries ONCE only when Fashn explicitly reports the job as
//   failed (failed jobs are not charged); on timeout or network loss it
//   never retries, because the first job may still complete and charge.
// - fetchDressFromUrl is SSRF-hardened: every hop (including redirects) is
//   re-validated against private/reserved address ranges, and the body is
//   streamed with a hard 10MB cap that aborts mid-download.

import { defineAction, z, type ActionsModule, type Ctx } from "./runtime";
import { asc, desc, eq, lt, sql } from "drizzle-orm";
import * as schema from "./schema";
import { fashnKey, clothingModel, fashnInputs } from "./provider-config";
import { hfTryOn, TrialError } from "./huggingface";

const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_BASE64_CHARS = 16_000_000; // ~12MB decoded
const MAX_URL_IMAGE_BYTES = 10 * 1024 * 1024;
const HISTORY_PAGE_SIZE = 60;

const framingSchema = z.enum(["full", "half"]);
const garmentCategorySchema = z.enum(["women", "men", "kids", "newborn", "accessories"]);

const measurementsSchema = z.object({
  heightCm: z.number().min(30).max(260).nullable(),
  weightKg: z.number().min(2).max(400).nullable(),
  chestCm: z.number().min(30).max(260).nullable(),
  waistCm: z.number().min(30).max(260).nullable(),
});

const modelPhotoSchema = z.object({
  id: z.number(),
  url: z.string(),
  isDefault: z.boolean(),
  framing: framingSchema,
  measurements: measurementsSchema,
  createdAt: z.string(),
});

const historyItemSchema = z.object({
  id: z.number(),
  dressName: z.string(),
  dressKey: z.string().nullable(),
  resultUrl: z.string().nullable(),
  beforeUrl: z.string().nullable(),
  isSample: z.boolean(),
  framing: framingSchema,
  garmentCategory: garmentCategorySchema.nullable(),
  createdAt: z.string(),
});

type HistoryRow = typeof schema.tryonHistory.$inferSelect;
type ModelRow = typeof schema.modelPhotos.$inferSelect;

async function modelPhoto(ctx: Ctx, row: ModelRow) {
  return {
    id: row.id,
    url: await ctx.blobs.getUrl(row.blobKey),
    isDefault: row.isDefault === 1,
    framing: row.framing,
    measurements: {
      heightCm: row.heightCm,
      weightKg: row.weightKg,
      chestCm: row.chestCm,
      waistCm: row.waistCm,
    },
    createdAt: row.createdAt.toISOString(),
  };
}

async function historyItem(ctx: Ctx, row: HistoryRow) {
  return {
    id: row.id,
    dressName: row.dressName,
    dressKey: row.dressKey,
    resultUrl: row.resultBlobKey ? await ctx.blobs.getUrl(row.resultBlobKey) : null,
    beforeUrl: row.beforeBlobKey ? await ctx.blobs.getUrl(row.beforeBlobKey) : null,
    isSample: row.isSample === 1,
    framing: row.framing,
    garmentCategory: row.garmentCategory,
    createdAt: row.createdAt.toISOString(),
  };
}

async function getSetting(ctx: Ctx, key: string): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, key));
  return rows[0]?.value ?? null;
}

async function setSetting(ctx: Ctx, key: string, value: string) {
  const db = ctx.db<typeof schema>();
  await db
    .insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

async function bumpCounter(ctx: Ctx, key: string) {
  await ctx.db<typeof schema>().insert(schema.settings).values({key,value:"1"}).onConflictDoUpdate({target:schema.settings.key,set:{value:sql`CAST(CAST(${schema.settings.value} AS INTEGER) + 1 AS TEXT)`}});
}

function counterValue(raw: string | null): number {
  return raw ? Number.parseInt(raw, 10) || 0 : 0;
}

function base64ToBytes(dataBase64: string): Uint8Array {
  const binary = atob(dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 32_768;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function extForMime(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

// Magic-byte sniff: only real JPEG/PNG/WebP/GIF bytes pass. The declared
// content type is never trusted on its own for stored files.
function sniffImageMime(bytes: Uint8Array): string | null {
  const b = (i: number) => bytes[i] ?? 0;
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return "image/jpeg";
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return "image/png";
  if (
    b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 &&
    b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50
  ) {
    return "image/webp";
  }
  if (b(0) === 0x47 && b(1) === 0x49 && b(2) === 0x46) return "image/gif";
  return null;
}

export const Actions = {
  getState: defineAction({
    description:
      "Returns saved model photos with measurements, the newest page of try-on history, whether a Fashn.ai API key is saved, and live generation counts (clothing and sunglasses separately).",
    request: z.object({}),
    response: z.object({
      models: z.array(modelPhotoSchema),
      history: z.array(historyItemSchema),
      hasMoreHistory: z.boolean(),
      hasApiKey: z.boolean(),
      generationCount: z.number(),
      sunglassesCount: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const modelRows = await db
        .select()
        .from(schema.modelPhotos)
        .orderBy(asc(schema.modelPhotos.id));
      // Fetch one extra row to know whether older history exists.
      const historyRows = await db
        .select()
        .from(schema.tryonHistory)
        .orderBy(desc(schema.tryonHistory.id))
        .limit(HISTORY_PAGE_SIZE + 1);
      const models = await Promise.all(modelRows.map((row) => modelPhoto(ctx, row)));
      const pageRows = historyRows.slice(0, HISTORY_PAGE_SIZE);
      const history = await Promise.all(pageRows.map((row) => historyItem(ctx, row)));
      return {
        models,
        history,
        hasMoreHistory: historyRows.length > HISTORY_PAGE_SIZE,
        hasApiKey: ctx.provider === "gateway" ? !!process.env.AI_GATEWAY_URL : !!fashnKey(),
        generationCount: counterValue(await getSetting(ctx, "generation_count")),
        sunglassesCount: counterValue(await getSetting(ctx, "sunglasses_count")),
      };
    },
  }),

  loadMoreHistory: defineAction({
    description:
      "Returns the next older page of try-on history (rows older than the given history id), for the load-more button.",
    request: z.object({ beforeId: z.number().int().positive() }),
    response: z.object({
      history: z.array(historyItemSchema),
      hasMoreHistory: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.tryonHistory)
        .where(lt(schema.tryonHistory.id, args.beforeId))
        .orderBy(desc(schema.tryonHistory.id))
        .limit(HISTORY_PAGE_SIZE + 1);
      const pageRows = rows.slice(0, HISTORY_PAGE_SIZE);
      return {
        history: await Promise.all(pageRows.map((row) => historyItem(ctx, row))),
        hasMoreHistory: rows.length > HISTORY_PAGE_SIZE,
      };
    },
  }),

  saveModelPhoto: defineAction({
    description:
      "Permanently saves the user's own full-body photo as a model photo after verifying the bytes really are an image; the first saved photo becomes the default model.",
    request: z.object({
      dataBase64: z.string().min(100).max(MAX_BASE64_CHARS),
      mimeType: z.enum(IMAGE_MIMES),
      framing: framingSchema.default("full"),
    }),
    response: z.object({ model: modelPhotoSchema }),
    async handler(ctx, args) {
      const bytes = base64ToBytes(args.dataBase64);
      const sniffed = sniffImageMime(bytes);
      if (!sniffed || sniffed === "image/gif") {
        throw new Error("এই ফাইলটা ছবি মনে হচ্ছে না। JPG বা PNG ছবি দিন।");
      }
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.modelPhotos);
      const blobKey = `models/${crypto.randomUUID()}.${extForMime(sniffed)}`;
      await ctx.blobs.put(blobKey, bytes, { contentType: sniffed });
      const isDefault = existing.length === 0 ? 1 : 0;
      const [row] = await db
        .insert(schema.modelPhotos)
        .values({ blobKey, isDefault, framing: args.framing })
        .returning();
      if (!row) throw new Error("ছবি সেভ করা যায়নি। আবার চেষ্টা করুন।");
      ctx.invalidateQueries();
      return { model: await modelPhoto(ctx, row) };
    },
  }),

  setDefaultModel: defineAction({
    description: "Makes one saved model photo the default model used for every try-on.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.modelPhotos)
        .where(eq(schema.modelPhotos.id, args.id));
      if (!rows[0]) throw new Error("এই ছবিটা পাওয়া যায়নি।");
      await db.update(schema.modelPhotos).set({ isDefault: 0 });
      await db
        .update(schema.modelPhotos)
        .set({ isDefault: 1 })
        .where(eq(schema.modelPhotos.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setModelFraming: defineAction({
    description:
      "Marks a saved model photo as full-body (head to feet) or half-body (head to waist/hips) framing.",
    request: z.object({ id: z.number().int().positive(), framing: framingSchema }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.modelPhotos)
        .where(eq(schema.modelPhotos.id, args.id));
      if (!rows[0]) throw new Error("এই ছবিটা পাওয়া যায়নি।");
      await db
        .update(schema.modelPhotos)
        .set({ framing: args.framing })
        .where(eq(schema.modelPhotos.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveMeasurements: defineAction({
    description:
      "Saves body measurements (height, weight, chest, waist — metric, any may be null) with a model photo profile for size suggestions.",
    request: z.object({
      id: z.number().int().positive(),
      measurements: measurementsSchema,
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.modelPhotos)
        .where(eq(schema.modelPhotos.id, args.id));
      if (!rows[0]) throw new Error("এই ছবিটা পাওয়া যায়নি।");
      await db
        .update(schema.modelPhotos)
        .set({
          heightCm: args.measurements.heightCm,
          weightKg: args.measurements.weightKg,
          chestCm: args.measurements.chestCm,
          waistCm: args.measurements.waistCm,
        })
        .where(eq(schema.modelPhotos.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteModel: defineAction({
    description:
      "Deletes a saved model photo permanently; if it was the default, the oldest remaining photo becomes default.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.modelPhotos)
        .where(eq(schema.modelPhotos.id, args.id));
      const row = rows[0];
      if (!row) throw new Error("এই ছবিটা পাওয়া যায়নি।");
      await db.delete(schema.modelPhotos).where(eq(schema.modelPhotos.id, args.id));
      await ctx.blobs.delete(row.blobKey).catch(() => undefined);
      if (row.isDefault === 1) {
        const remaining = await db
          .select()
          .from(schema.modelPhotos)
          .orderBy(asc(schema.modelPhotos.id));
        const next = remaining[0];
        if (next) {
          await db
            .update(schema.modelPhotos)
            .set({ isDefault: 1 })
            .where(eq(schema.modelPhotos.id, next.id));
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveApiKey: defineAction({
    description:
      "Verifies the Fashn.ai API key with a free credits lookup and saves it server-side only when Fashn accepts it; the key is never sent back to the browser.",
    request: z.object({ key: z.string().trim().min(10).max(300) }),
    response: z.object({
      ok: z.boolean(),
      verified: z.boolean(),
      message: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const key = args.key.trim();
      const check = await verifyFashnKey(key);
      if (check === "bad_key") {
        return {
          ok: false,
          verified: false,
          message: "API key টা Fashn.ai গ্রহণ করেনি। সঠিক key টা কপি করে আবার বসান।",
        };
      }
      if (check === "unreachable") {
        return {
          ok: false,
          verified: false,
          message: "Fashn.ai সার্ভারে পৌঁছানো যায়নি, তাই key যাচাই করা যায়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।",
        };
      }
      await setSetting(ctx, "fashn_api_key", key);
      ctx.invalidateQueries();
      return { ok: true, verified: true, message: null };
    },
  }),

  removeApiKey: defineAction({
    description: "Removes the saved Fashn.ai API key from server storage.",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.settings).where(eq(schema.settings.key, "fashn_api_key"));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  fetchDressFromUrl: defineAction({
    description:
      "Downloads a dress image from a user-pasted URL with SSRF protection (private/reserved hosts and redirects to them are blocked, 10MB streaming cap), validates it really is an image, and returns it for preview and try-on.",
    request: z.object({ url: z.string().trim().min(8).max(2000) }),
    response: z.object({
      ok: z.boolean(),
      dataBase64: z.string().nullable(),
      mimeType: z.string().nullable(),
      message: z.string().nullable(),
    }),
    async handler(_ctx, args) {
      const fail = (message: string) => ({
        ok: false,
        dataBase64: null,
        mimeType: null,
        message,
      });
      let current: URL;
      try {
        current = new URL(args.url);
      } catch {
        return fail("লিংকটা ঠিক মনে হচ্ছে না। ছবির সরাসরি লিংক (https://…) বসান।");
      }

      // Follow redirects manually so every hop is re-validated: a public
      // URL must not be able to bounce the fetch onto a private address.
      let res: Response | null = null;
      for (let hop = 0; hop <= 5; hop++) {
        if (current.protocol !== "https:" && current.protocol !== "http:") {
          return fail("শুধু http/https লিংক চলবে।");
        }
        if (isBlockedHost(current.hostname)) {
          return fail("এই লিংক থেকে ছবি আনা যাবে না।");
        }
        let hopRes: Response;
        try {
          hopRes = await fetch(current.toString(), {
            redirect: "manual",
            headers: { "User-Agent": "Mozilla/5.0 (compatible; e-trust.online try-on)" },
            signal: AbortSignal.timeout(20_000),
          });
        } catch {
          return fail("লিংক থেকে ছবি আনা যায়নি। ইন্টারনেট বা লিংকটা চেক করে আবার চেষ্টা করুন।");
        }
        if (hopRes.status >= 300 && hopRes.status < 400) {
          const location = hopRes.headers.get("location");
          if (!location) {
            return fail("লিংকটা কাজ করছে না। অন্য লিংক দিয়ে চেষ্টা করুন, অথবা ছবিটা ডাউনলোড করে আপলোড করুন।");
          }
          try {
            current = new URL(location, current);
          } catch {
            return fail("লিংকটা ঠিক মনে হচ্ছে না। ছবির সরাসরি লিংক (https://…) বসান।");
          }
          continue;
        }
        res = hopRes;
        break;
      }
      if (!res) {
        return fail("লিংকটা অনেকবার ঘুরছে। ছবির সরাসরি লিংক বসান, অথবা ছবি আপলোড করুন।");
      }
      if (!res.ok) {
        return fail(`লিংকটা কাজ করছে না (HTTP ${res.status})। অন্য লিংক দিয়ে চেষ্টা করুন, অথবা ছবিটা ডাউনলোড করে আপলোড করুন।`);
      }
      const declaredLength = Number(res.headers.get("content-length") ?? 0);
      if (declaredLength > MAX_URL_IMAGE_BYTES) {
        return fail("ছবিটা অনেক বড় (১০ MB-এর বেশি)। ছোট ছবি দিন।");
      }

      // Stream the body and abort as soon as it passes the cap, instead
      // of downloading an unbounded file and checking afterwards.
      const bytes = await readBodyWithCap(res, MAX_URL_IMAGE_BYTES);
      if (bytes === null) {
        return fail("ছবিটা অনেক বড় (১০ MB-এর বেশি)। ছোট ছবি দিন।");
      }
      if (bytes.byteLength < 1024) {
        return fail("এই লিংকে কোনো ছবি পাওয়া যায়নি। ছবির সরাসরি লিংক বসান।");
      }
      const mimeType = sniffImageMime(bytes);
      if (!mimeType) {
        return fail("এই লিংকটা ছবির লিংক না। ছবিতে রাইট-ক্লিক করে \"Copy image address\" দিয়ে লিংকটা বসান, অথবা ছবি আপলোড করুন।");
      }
      return { ok: true, dataBase64: bytesToBase64(bytes), mimeType, message: null };
    },
  }),

  generateTryOn: defineAction({
    description:
      "Runs a live AI try-on via Fashn.ai (server-side key), stores the result, logs it to history, and returns honest Bangla errors on failure; retries once only on an explicitly failed job, never on timeout, so credit is never double-charged.",
    request: z.object({
      modelBase64: z.string().min(100).max(MAX_BASE64_CHARS),
      modelMime: z.enum(IMAGE_MIMES),
      garmentBase64: z.string().min(100).max(MAX_BASE64_CHARS),
      garmentMime: z.enum(IMAGE_MIMES),
      dressName: z.string().trim().min(1).max(120),
      framing: framingSchema.default("full"),
      garmentCategory: garmentCategorySchema.nullable().default(null),
      // "tryon-v1.6" for clothing; "tryon-max" for accessories (sunglasses).
      modelName: z.enum(["tryon-v1.6", "tryon-max"]).default("tryon-v1.6"),
      // Fashn garment category: tops / bottoms / one-pieces (auto = let
      // Fashn detect). Sent only for tryon-v1.6 clothing jobs.
      fashnCategory: z.enum(["auto", "tops", "bottoms", "one-pieces"]).default("auto"),
      garmentPhotoType: z.enum(["flat-lay", "model"]).default("flat-lay"),
      ephemeral: z.boolean().default(false),
    }),
    response: z.object({
      ok: z.boolean(),
      errorCode: z.string().nullable(),
      message: z.string().nullable(),
      item: historyItemSchema.nullable(),
    }),
    async handler(ctx, args) {
      const fail = (errorCode: string, message: string) => ({
        ok: false,
        errorCode,
        message,
        item: null,
      });
      const apiKey = ctx.provider === "gateway" ? process.env.AI_GATEWAY_TOKEN : fashnKey();
      if (ctx.provider !== "huggingface" && (ctx.provider === "gateway" ? !process.env.AI_GATEWAY_URL : !apiKey)) {
        return fail(
          "no_key",
          "লাইভ AI ট্রাই-অনের জন্য Fashn.ai API key লাগবে। সেটিংসে গিয়ে key বসান, তারপর আবার চেষ্টা করুন।",
        );
      }
      // Verify both uploads really are images before spending credit.
      const modelBytes = base64ToBytes(args.modelBase64);
      const garmentBytes = base64ToBytes(args.garmentBase64);
      if (!sniffImageMime(modelBytes) || !sniffImageMime(garmentBytes)) {
        return fail(
          "invalid_image",
          "ছবি দুটোর একটা আসল ছবি মনে হচ্ছে না। JPG বা PNG ছবি দিয়ে আবার চেষ্টা করুন।",
        );
      }
      const modelImage = `data:${args.modelMime};base64,${args.modelBase64}`;
      const garmentImage = `data:${args.garmentMime};base64,${args.garmentBase64}`;

      let lastError = fail("failed", "AI রেজাল্ট বানাতে পারেনি। আবার চেষ্টা করুন।");
      // One automatic retry, ONLY when Fashn explicitly reported the job
      // as failed (not charged). Timeout/network outcomes are never
      // retried: the first job may still finish and charge credit.
      for (let attempt = 0; attempt < 1; attempt++) {
        const outcome = ctx.provider === "huggingface" ? await runHuggingFace(modelImage, garmentImage, args.fashnCategory, args.garmentPhotoType) : ctx.provider === "gateway" ? await runGateway(modelImage, garmentImage, args.modelName, args.fashnCategory) : await runFashn(apiKey!, modelImage, garmentImage, args.modelName === "tryon-max" ? "tryon-max" : clothingModel(), args.fashnCategory, args.garmentPhotoType);
        if (outcome.kind === "ok") {
          if(args.ephemeral) return {ok:true,errorCode:null,message:null,item:{id:0,dressName:args.dressName,dressKey:null,resultUrl:`data:${outcome.mimeType};base64,${Buffer.from(outcome.bytes).toString('base64')}`,beforeUrl:null,isSample:false,framing:args.framing,garmentCategory:args.garmentCategory,createdAt:new Date().toISOString()}};
          const db = ctx.db<typeof schema>();
          const resultKey = `results/${crypto.randomUUID()}.${extForMime(outcome.mimeType)}`;
          await ctx.blobs.put(resultKey, outcome.bytes, { contentType: outcome.mimeType });
          const beforeKey = `results/${crypto.randomUUID()}-before.${extForMime(args.modelMime)}`;
          await ctx.blobs.put(beforeKey, modelBytes, { contentType: args.modelMime });
          const [row] = await db
            .insert(schema.tryonHistory)
            .values({
              dressName: args.dressName,
              dressKey: null,
              resultBlobKey: resultKey,
              beforeBlobKey: beforeKey,
              isSample: 0,
              framing: args.framing,
              garmentCategory: args.garmentCategory,
            })
            .returning();
          if (!row) return fail("failed", "রেজাল্ট সেভ করা যায়নি। আবার চেষ্টা করুন।");
          // Clothing (tryon-v1.6, ~$0.075) and sunglasses (tryon-max,
          // higher price) are counted separately for honest usage cost.
          await bumpCounter(
            ctx,
            ctx.provider === "huggingface" ? "free_trial_count" : args.modelName === "tryon-max" ? "sunglasses_count" : "generation_count",
          );
          ctx.invalidateQueries();
          return { ok: true, errorCode: null, message: null, item: await historyItem(ctx, row) };
        }
        lastError = fail(outcome.errorCode, outcome.message);
        if (!outcome.retryable) break;
      }
      return lastError;
    },
  }),

  recordSampleTryOn: defineAction({
    description:
      "Logs a sample (demo) try-on with a demo model and a catalog outfit to history; no AI generation runs.",
    request: z.object({
      // Exactly one demo per dress type (33 total); keys match the
      // client's GARMENT_TYPES catalog in client/src/catalog.ts.
      dressKey: z.enum([
        // Girls
        "purple",
        "salwar-kameez",
        "lehenga",
        "abaya",
        "kurti",
        "gown",
        "western-dress",
        "tops",
        "skirt",
        "three-piece",
        // Boys
        "panjabi",
        "man-kurta",
        "man-sherwani",
        "man-shirt",
        "man-tshirt",
        "man-polo",
        "man-jacket",
        "man-suit",
        "man-fatua",
        "man-trousers",
        // Kids
        "kid-frock",
        "kid-panjabi",
        "kid-lehenga",
        "kid-salwar",
        "kid-shirt",
        "kid-tshirt",
        "kid-party-dress",
        // Newborn
        "baby-romper",
        "baby-onesie",
        "baby-frock",
        "baby-panjabi",
        "baby-winter",
        // Accessories
        "sunglasses",
      ]),
      dressName: z.string().trim().min(1).max(120),
      framing: framingSchema.default("full"),
      garmentCategory: garmentCategorySchema.nullable().default(null),
    }),
    response: z.object({ item: historyItemSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .insert(schema.tryonHistory)
        .values({
          dressName: args.dressName,
          dressKey: args.dressKey,
          resultBlobKey: null,
          beforeBlobKey: null,
          isSample: 1,
          framing: args.framing,
          garmentCategory: args.garmentCategory,
        })
        .returning();
      if (!row) throw new Error("হিস্ট্রিতে সেভ করা যায়নি।");
      ctx.invalidateQueries();
      return { item: await historyItem(ctx, row) };
    },
  }),

  deleteHistory: defineAction({
    description: "Deletes one try-on history item and its stored result images.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.tryonHistory)
        .where(eq(schema.tryonHistory.id, args.id));
      const row = rows[0];
      if (!row) throw new Error("এই আইটেমটা পাওয়া যায়নি।");
      await db.delete(schema.tryonHistory).where(eq(schema.tryonHistory.id, args.id));
      if (row.resultBlobKey) await ctx.blobs.delete(row.resultBlobKey).catch(() => undefined);
      if (row.beforeBlobKey) await ctx.blobs.delete(row.beforeBlobKey).catch(() => undefined);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;

// ---------------------------------------------------------------------------
// SSRF guard for user-pasted image URLs.
//
// Blocks localhost names, mDNS/.internal names, and every private,
// loopback, link-local (incl. cloud metadata 169.254.169.254), CGNAT,
// documentation, benchmarking, multicast and reserved IPv4 range, plus
// IPv6 loopback/ULA/link-local and IPv4-mapped IPv6 forms. Applied to the
// initial URL and to every redirect hop. (DNS rebinding — a public name
// resolving to a private address — cannot be checked from here without a
// resolver API; the literal-address and redirect checks cover the direct
// routes.)
// ---------------------------------------------------------------------------
function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return true;
  }
  // IPv6 literal (contains a colon after bracket stripping).
  if (host.includes(":")) {
    if (host === "::1" || host === "::") return true;
    if (/^fe[89ab]/.test(host)) return true; // fe80::/10 link-local
    if (/^f[cd]/.test(host)) return true; // fc00::/7 unique local
    if (host.startsWith("ff")) return true; // multicast
    // IPv4-mapped / compatible forms: ::ffff:127.0.0.1, ::ffff:7f00:1
    const mapped = host.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped?.[1]) return isBlockedIpv4(mapped[1]);
    const mappedHex = host.match(/::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex?.[1] && mappedHex[2]) {
      const hi = Number.parseInt(mappedHex[1], 16);
      const lo = Number.parseInt(mappedHex[2], 16);
      return isBlockedIpv4(`${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`);
    }
    return false;
  }
  return isBlockedIpv4(host);
}

function isBlockedIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false; // a DNS name, not an IPv4 literal
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n) || n > 255)) return false;
  const [a = 0, b = 0] = nums;
  if (a === 0) return true; // 0.0.0.0/8 "this host"
  if (a === 10) return true; // private
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local incl. cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // private
  if (a === 192 && b === 168) return true; // private
  if (a === 192 && b === 0) return true; // 192.0.0.0/24 + TEST-NET-1 192.0.2.0/24
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51) return true; // TEST-NET-2
  if (a === 203 && b === 0) return true; // TEST-NET-3 203.0.113.0/24
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a >= 224) return true; // multicast + reserved + broadcast
  return false;
}

// Reads a response body with a hard byte cap; returns null (and aborts
// the download) the moment the cap is exceeded.
async function readBodyWithCap(res: Response, cap: number): Promise<Uint8Array | null> {
  if (!res.body) {
    const buffer = await res.arrayBuffer();
    return buffer.byteLength > cap ? null : new Uint8Array(buffer);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Fashn.ai integration.
// ---------------------------------------------------------------------------

// Free key check: the credits endpoint costs nothing and only answers
// for a valid key. "bad_key" = Fashn rejected it; "unreachable" = we
// could not ask (network/server trouble), so nothing is saved either way.
async function verifyFashnKey(key: string): Promise<"ok" | "bad_key" | "unreachable"> {
  let res: Response;
  try {
    res = await fetch("https://api.fashn.ai/v1/credits", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return "unreachable";
  }
  if (res.ok) return "ok";
  if (res.status === 401 || res.status === 403) return "bad_key";
  return "unreachable";
}

type FashnOutcome =
  | { kind: "ok"; bytes: Uint8Array; mimeType: string }
  | { kind: "error"; errorCode: string; message: string; retryable: boolean };

async function runFashn(
  apiKey: string,
  modelImage: string,
  garmentImage: string,
  modelName: "tryon-v1.6" | "tryon-max",
  fashnCategory: "auto" | "tops" | "bottoms" | "one-pieces",
  photoType: "flat-lay" | "model",
): Promise<FashnOutcome> {
  const err = (errorCode: string, message: string, retryable: boolean): FashnOutcome => ({
    kind: "error",
    errorCode,
    message,
    retryable,
  });

  // tryon-v1.6 takes a garment category (tops/bottoms/one-pieces);
  // tryon-max (sunglasses) does not, so it is only sent for clothing.
  const inputs = fashnInputs(modelImage, garmentImage, modelName, fashnCategory, photoType);

  let runRes: Response;
  try {
    runRes = await fetch("https://api.fashn.ai/v1/run", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model_name: modelName, inputs }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    // The job may or may not have been created — never auto-retry.
    return err(
      "network",
      "AI সার্ভারে পৌঁছানো যায়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।",
      false,
    );
  }

  const runBody = (await runRes.json().catch(() => null)) as {
    id?: string;
    error?: string | { name?: string; message?: string };
  } | null;

  if (!runRes.ok || !runBody?.id) {
    const detail =
      typeof runBody?.error === "string" ? runBody.error : (runBody?.error?.message ?? "");
    if (runRes.status === 401 || runRes.status === 403) {
      return err(
        "bad_key",
        "API key টা ঠিক মনে হচ্ছে না। সেটিংসে গিয়ে Fashn.ai-এর সঠিক key বসান।",
        false,
      );
    }
    if (runRes.status === 402 || /credit|balance|quota/i.test(detail)) {
      return err(
        "no_credits",
        "Fashn.ai অ্যাকাউন্টে ক্রেডিট শেষ। fashn.ai থেকে ক্রেডিট কিনে আবার চেষ্টা করুন।",
        false,
      );
    }
    if (runRes.status === 400 || runRes.status === 422) {
      return err(
        "invalid_image",
        "ছবি দুটোর একটা AI পড়তে পারেনি। পরিষ্কার, বড় ছবি দিয়ে আবার চেষ্টা করুন।",
        false,
      );
    }
    // Unknown server response: a job may exist — never auto-retry.
    return err("failed", "AI সার্ভার সাড়া দিচ্ছে না। একটু পরে আবার চেষ্টা করুন।", false);
  }

  const jobId = runBody.id;
  for (let poll = 0; poll < 40; poll++) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    let statusRes: Response;
    try {
      statusRes = await fetch(`https://api.fashn.ai/v1/status/${jobId}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      continue;
    }
    if (!statusRes.ok) continue;
    const statusBody = (await statusRes.json().catch(() => null)) as {
      status?: string;
      output?: string[];
      error?: string | { name?: string; message?: string };
    } | null;
    if (!statusBody) continue;
    if (statusBody.status === "completed") {
      const outputUrl = statusBody.output?.[0];
      if (!outputUrl) {
        // Job completed (and charged) but no image URL came back.
        // Retrying would charge again, so surface it instead.
        return err(
          "failed",
          "AI রেজাল্ট তৈরি করেছে কিন্তু ছবিটা আনা যায়নি। আবার চেষ্টা করার আগে Fashn.ai ড্যাশবোর্ডে ক্রেডিট চেক করুন।",
          false,
        );
      }
      try {
        const match=outputUrl.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
        let bytes:Uint8Array|null;
        if(match){if(match[1].length>MAX_BASE64_CHARS)throw Error('Output too large');bytes=base64ToBytes(match[1]);}
        else {const u=new URL(outputUrl);if(u.origin!=='https://cdn.fashn.ai')throw Error('Unexpected output host');const imgRes=await fetch(u,{signal:AbortSignal.timeout(60000),redirect:'error'});if(!imgRes.ok)throw Error('download failed');bytes=await readBodyWithCap(imgRes,MAX_URL_IMAGE_BYTES);}
        if (!bytes) throw new Error("Output too large");
        const mimeType = sniffImageMime(bytes);
        if (!mimeType || mimeType === "image/gif") throw new Error("Invalid provider output");
        return { kind: "ok", bytes, mimeType };
      } catch {
        return err(
          "network",
          "রেজাল্টের ছবি ডাউনলোড করা যায়নি। আবার চেষ্টা করার আগে Fashn.ai ড্যাশবোর্ডে ক্রেডিট চেক করুন — কাজটা হয়ে গিয়ে থাকতে পারে।",
          false,
        );
      }
    }
    if (statusBody.status === "failed") {
      const detail =
        typeof statusBody.error === "string"
          ? statusBody.error
          : (statusBody.error?.message ?? "");
      if (/credit|balance|quota/i.test(detail)) {
        return err(
          "no_credits",
          "Fashn.ai অ্যাকাউন্টে ক্রেডিট শেষ। fashn.ai থেকে ক্রেডিট কিনে আবার চেষ্টা করুন।",
          false,
        );
      }
      // Explicitly failed = not charged, so one automatic retry is safe.
      return err(
        "failed",
        "AI এই ছবি দুটো দিয়ে রেজাল্ট বানাতে পারেনি (টাকা কাটেনি)। অন্য ছবি বা আবার চেষ্টা করুন।",
        true,
      );
    }
  }
  // Still running after ~2 minutes: it may complete and charge later.
  // Never auto-retry — that is how double charges happen.
  return err(
    "timeout",
    "AI অনেক সময় নিচ্ছে। কাজটা এখনো চলতে পারে, তাই অটোমেটিক আবার চালানো হয়নি — একটু অপেক্ষা করে নিজে আবার চেষ্টা করুন।",
    false,
  );
}

// Operator-controlled gateway: adapters must return validated base64 image bytes.
async function runGateway(person:string,garment:string,model:string,category:string):Promise<FashnOutcome>{
 const fail=(message:string):FashnOutcome=>({kind:"error",errorCode:"gateway",message,retryable:false});
 try {
  const response=await fetch(process.env.AI_GATEWAY_URL!,{method:"POST",redirect:"error",headers:{"Content-Type":"application/json",Authorization:`Bearer ${process.env.AI_GATEWAY_TOKEN??""}`},body:JSON.stringify({person,garment,model,category}),signal:AbortSignal.timeout(180000)});
  if(!response.ok)return fail("AI gateway rejected the job.");
  const body=await response.json() as {imageBase64?:string};
  if(!body.imageBase64 || body.imageBase64.length>MAX_BASE64_CHARS)return fail("Invalid gateway output.");
  const bytes=base64ToBytes(body.imageBase64), mimeType=sniffImageMime(bytes);
  if(!mimeType || mimeType==="image/gif")return fail("Gateway output is not a supported image.");
  return {kind:"ok",bytes,mimeType};
 }catch{return fail("AI gateway unavailable or timed out. Check usage before retrying.");}
}

async function runHuggingFace(person:string,garment:string,category:"auto"|"tops"|"bottoms"|"one-pieces",photoType:"flat-lay"|"model"):Promise<FashnOutcome>{
 try {if(category==='auto')throw new TrialError('Select a clothing category for the free trial.');
 const bytes=await hfTryOn(person,garment,category,photoType);const mimeType=sniffImageMime(bytes);
 if(!mimeType||mimeType==='image/gif')throw new TrialError('Hugging Face result is not a supported image.');return {kind:'ok',bytes,mimeType};
 }catch(e){return {kind:'error',errorCode:'hf_trial',message:e instanceof TrialError?e.message:'Free GPU connection failed or timed out. No paid credits were used.',retryable:false};}
}
