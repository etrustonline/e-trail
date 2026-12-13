import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// User's permanently saved full-body photos ("আমার মডেল"). Bytes live in
// ctx.blobs; only the blob key is stored here. Exactly one row (or none)
// has is_default = 1. The measurement columns (all nullable, metric) feed
// the size suggestion and are saved with the model profile.
export const modelPhotos = sqliteTable("model_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  blobKey: text("blob_key").notNull(),
  isDefault: integer("is_default").notNull().default(0),
  // "full" = head to feet, "half" = head to waist/hips.
  framing: text("framing", { enum: ["full", "half"] }).notNull().default("full"),
  heightCm: real("height_cm"),
  weightKg: real("weight_kg"),
  chestCm: real("chest_cm"),
  waistCm: real("waist_cm"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One row per completed try-on. Live results store result/before blob keys;
// sample (demo) results reference a bundled catalog dress by dress_key and
// have no result blob. garment_category records which catalog category the
// outfit belonged to (women/men/kids/newborn/accessories) so the size
// suggestion can be shown again when the result is reopened from history.
export const tryonHistory = sqliteTable("tryon_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dressName: text("dress_name").notNull(),
  dressKey: text("dress_key"),
  resultBlobKey: text("result_blob_key"),
  beforeBlobKey: text("before_blob_key"),
  isSample: integer("is_sample").notNull().default(0),
  framing: text("framing", { enum: ["full", "half"] }).notNull().default("full"),
  garmentCategory: text("garment_category", {
    enum: ["women", "men", "kids", "newborn", "accessories"],
  }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Key-value settings: "fashn_api_key" (server-side only, never returned to
// the client), "generation_count" (clothing try-ons, tryon-v1.6) and
// "sunglasses_count" (accessory try-ons, tryon-max — priced separately).
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
