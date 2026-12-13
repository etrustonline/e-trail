// Shared client types for the AI Try-On webapp.

import type { ApiResponse } from "./api";
import type { api } from "./api";

export type State = ApiResponse<typeof api, "getState">;
export type ModelPhoto = State["models"][number];
export type HistoryItem = State["history"][number];
export type Measurements = ModelPhoto["measurements"];

export type Lang = "bn" | "en";
export type Framing = "full" | "half";
export type CategoryId = "women" | "men" | "kids" | "newborn" | "accessories";
export type ThemeMode = "light" | "dark" | "eye";

// A prepared garment image ready to send to the server action.
export type GarmentImage = {
  dataBase64: string;
  mimeType: "image/jpeg";
  previewUrl: string;
};

// Result screen payload. garmentCategory drives the size suggestion;
// null when unknown (older history rows, accessories).
export type ResultData = {
  dressName: string;
  beforeSrc: string;
  afterSrc: string;
  isSample: boolean;
  framing: Framing;
  garmentCategory: CategoryId | null;
};
