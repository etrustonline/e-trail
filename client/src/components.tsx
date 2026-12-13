// Shared UI components: e-trust.online logo, icons, framing toggle,
// catalog card, before/after slider, size suggestion card + measurement
// form, and the first-live-generation privacy notice.

import { useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { CATEGORY_LABELS, CATEGORY_ORDER, type GarmentTypeDef } from "./catalog";
import { suggestSize, type SizeSuggestion } from "./size";
import type { Strings } from "./strings";
import type { CategoryId, Framing, Lang, Measurements } from "./types";

// Exact e-trust.online logo from ~/workspace/etrust/favicon.svg — verbatim, not redrawn.
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path fill="#2bcf8f" d="M46.4 33.4 L45.2 33.2 L29.3 42.7 L27.6 44.2 L26.8 45.9 L26.8 59.5 L27.6 60.3 L29.0 60.5 L46.7 49.3 L47.0 34.1Z" />
      <path fill="#2bcf8f" d="M44.7 3.3 L11.2 23.3 L8.1 26.2 L7.3 28.9 L7.3 67.9 L8.3 71.0 L10.3 72.9 L42.1 91.1 L45.2 92.1 L46.3 91.1 L46.0 76.9 L24.4 63.8 L23.1 61.7 L23.4 34.3 L26.1 31.6 L45.6 19.5 L46.3 18.0 L46.3 4.2 L45.5 3.3Z" />
      <path fill="#0d43b0" d="M51.2 4.4 L50.9 88.5 L51.8 91.0 L52.9 92.3 L59.4 96.2 L62.8 96.7 L65.3 95.9 L91.4 80.4 L92.6 77.7 L92.7 64.6 L91.6 64.9 L69.2 78.4 L68.4 77.7 L68.4 50.5 L69.5 49.7 L81.8 49.7 L83.9 48.6 L85.4 46.1 L85.4 35.1 L84.6 34.0 L69.6 34.0 L68.7 33.4 L68.3 32.6 L68.2 17.2 L67.8 15.5Z" />
    </svg>
  );
}

function Icon({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

export const IconHome = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></Icon>
);
export const IconUser = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></Icon>
);
export const IconHistory = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></Icon>
);
export const IconSettings = ({ size }: { size?: number }) => (
  <Icon size={size}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></Icon>
);
export const IconUpload = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path d="M12 3v12" /></Icon>
);
export const IconLink = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></Icon>
);
export const IconDownload = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></Icon>
);
export const IconShare = ({ size }: { size?: number }) => (
  <Icon size={size}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.59 13.51 6.83 3.98" /><path d="m15.41 6.51-6.82 3.98" /></Icon>
);
export const IconTrash = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></Icon>
);
export const IconCheck = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M20 6 9 17l-5-5" /></Icon>
);
export const IconCamera = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></Icon>
);
export const IconSparkles = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" /></Icon>
);
export const IconArrowLeft = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></Icon>
);
export const IconRefresh = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></Icon>
);
export const IconKey = ({ size }: { size?: number }) => (
  <Icon size={size}><circle cx="7.5" cy="15.5" r="4.5" /><path d="m11 12 9.5-9.5" /><path d="M15.5 7.5 19 11" /></Icon>
);
export const IconImage = ({ size }: { size?: number }) => (
  <Icon size={size}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></Icon>
);
export const IconShield = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /></Icon>
);
export const IconRuler = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" /><path d="m14.5 12.5 2-2" /><path d="m11.5 9.5 2-2" /><path d="m8.5 6.5 2-2" /><path d="m17.5 15.5 2-2" /></Icon>
);
export const IconSun = ({ size }: { size?: number }) => (
  <Icon size={size}><circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" /></Icon>
);
export const IconMoon = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></Icon>
);
export const IconEye = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" /><circle cx="12" cy="12" r="3" /></Icon>
);

// ---------------------------------------------------------------------------
// Small formatting helpers
// ---------------------------------------------------------------------------
export function formatDate(iso: string, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function localNum(n: number, lang: Lang): string {
  return n.toLocaleString(lang === "bn" ? "bn-BD" : "en-US");
}

export function stepNum(i: number, lang: Lang): string {
  return lang === "bn" ? (["১", "২", "৩", "৪"][i] ?? String(i + 1)) : String(i + 1);
}

// ---------------------------------------------------------------------------
// Full / half body framing toggle
// ---------------------------------------------------------------------------
export function FramingToggle({
  value,
  onChange,
  label,
  t,
}: {
  value: Framing;
  onChange: (f: Framing) => void;
  label: string;
  t: Strings;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-[var(--dim)]">{label}</p>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-alt)] p-1" role="group" aria-label={label}>
        <button
          type="button"
          aria-pressed={value === "full"}
          onClick={() => onChange("full")}
          className={`rounded-xl px-3 py-2.5 text-base font-semibold transition ${
            value === "full" ? "bg-[var(--brand-blue)] text-white shadow" : "text-[var(--text)]"
          }`}
        >
          {t.fullBody}
          <span className="block text-xs font-normal opacity-80">{t.fullBodySub}</span>
        </button>
        <button
          type="button"
          aria-pressed={value === "half"}
          onClick={() => onChange("half")}
          className={`rounded-xl px-3 py-2.5 text-base font-semibold transition ${
            value === "half" ? "bg-[var(--brand-blue)] text-white shadow" : "text-[var(--text)]"
          }`}
        >
          {t.halfBody}
          <span className="block text-xs font-normal opacity-80">{t.halfBodySub}</span>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// One demo catalog card: thumbnail (lazy), demo badge, garment type and
// name — no prices. Tapping runs the sample try-on on that type's own
// demo model, or on the user's saved photo when they have one.
// ---------------------------------------------------------------------------
export function CatalogCard({
  dress,
  lang,
  t,
  onTry,
}: {
  dress: GarmentTypeDef;
  lang: Lang;
  t: Strings;
  onTry: (dress: GarmentTypeDef) => void;
}) {
  const typeLabel = dress.label[lang];
  return (
    <button
      type="button"
      aria-label={`${dress.demo.name[lang]} — ${typeLabel} — ${t.tryIt}`}
      onClick={() => onTry(dress)}
      className="group overflow-hidden rounded-3xl bg-[var(--surface)] text-left shadow-sm"
    >
      <span className="relative block">
        <img
          src={dress.demo.thumb}
          alt={dress.demo.name[lang]}
          loading="lazy"
          decoding="async"
          className="aspect-[1/2] w-full object-cover object-top"
        />
        <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-xs font-semibold text-white">
          {t.demo}
        </span>
        <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-xs font-semibold text-white">
          {typeLabel}
        </span>
      </span>
      <span className="block px-3 py-2.5">
        <span className="font-headline block text-base font-bold leading-snug">
          {dress.demo.name[lang]}
        </span>
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">
          {typeLabel}
        </span>
        <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-[var(--brand-blue)]">
          <IconSparkles size={16} /> {t.tryIt}
        </span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Before / after comparison slider (pointer + keyboard)
// ---------------------------------------------------------------------------
export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  framing,
  t,
}: {
  beforeSrc: string;
  afterSrc: string;
  framing: Framing;
  t: Strings;
}) {
  const [pos, setPos] = useState(50);

  const update = (clientX: number, currentTarget: HTMLDivElement) => {
    const rect = currentTarget.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.min(96, Math.max(4, pct)));
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    update(e.clientX, e.currentTarget);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.buttons > 0) update(e.clientX, e.currentTarget);
  };

  const zoom =
    framing === "half"
      ? { transform: "scale(1.55)", transformOrigin: "50% 0%" }
      : undefined;

  return (
    <div
      role="slider"
      aria-label={t.sliderLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") setPos((p) => Math.max(4, p - 4));
        if (e.key === "ArrowRight") setPos((p) => Math.min(96, p + 4));
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      className="relative h-[62vh] max-h-[640px] min-h-[380px] w-full touch-none select-none overflow-hidden rounded-3xl bg-[var(--surface-alt)] shadow-xl"
    >
      <img
        src={afterSrc}
        alt={t.afterAlt}
        draggable={false}
        style={zoom}
        className="absolute inset-0 h-full w-full object-cover object-top"
      />
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={t.beforeAlt}
          draggable={false}
          style={zoom}
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
      </div>
      <span className="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-sm font-semibold text-white">
        {t.before}
      </span>
      <span className="absolute right-3 top-3 rounded-full bg-black/55 px-3 py-1 text-sm font-semibold text-white">
        {t.after}
      </span>
      <div
        className="absolute inset-y-0 w-1 -translate-x-1/2 bg-white shadow-[0_0_12px_rgba(0,0,0,0.5)]"
        style={{ left: `${pos}%` }}
      >
        <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-lg font-bold text-[var(--brand-blue)] shadow-lg">
          ⇄
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Size disclaimer line shown near catalog + result.
// ---------------------------------------------------------------------------
export function SizeDisclaimer({ t }: { t: Strings }) {
  return (
    <p className="mt-3 flex gap-2 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
      <span className="mt-0.5 shrink-0 text-[var(--brand-blue)]">
        <IconRuler size={18} />
      </span>
      <span>{t.sizeDisclaimer}</span>
    </p>
  );
}

// ---------------------------------------------------------------------------
// Measurement form + size suggestion. Used on the model screen (saved
// with the profile) and on the result screen (suggest + save). Unit
// toggle cm/inch for height/chest/waist; weight is always kg. Values
// are stored metric; the form converts for display only.
// ---------------------------------------------------------------------------
type Unit = "cm" | "inch";
const INCH_CM = 2.54;

function toDisplay(cm: number | null, unit: Unit): string {
  if (cm == null) return "";
  const v = unit === "inch" ? cm / INCH_CM : cm;
  return String(Math.round(v * 10) / 10);
}

function parseField(raw: string): number | null | "invalid" {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return "invalid";
  return n;
}

export function SizeForm({
  lang,
  t,
  initialCategory,
  initialMeasurements,
  canSave,
  saving,
  onSave,
}: {
  lang: Lang;
  t: Strings;
  initialCategory: CategoryId;
  initialMeasurements: Measurements | null;
  canSave: boolean;
  saving: boolean;
  onSave: (m: Measurements) => void;
}) {
  const [category, setCategory] = useState<CategoryId>(
    initialCategory === "accessories" ? "women" : initialCategory,
  );
  const [unit, setUnit] = useState<Unit>("inch");
  const [height, setHeight] = useState(() => toDisplay(initialMeasurements?.heightCm ?? null, "inch"));
  const [weight, setWeight] = useState(() =>
    initialMeasurements?.weightKg != null ? String(initialMeasurements.weightKg) : "",
  );
  const [chest, setChest] = useState(() => toDisplay(initialMeasurements?.chestCm ?? null, "inch"));
  const [waist, setWaist] = useState(() => toDisplay(initialMeasurements?.waistCm ?? null, "inch"));
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<SizeSuggestion | null>(null);

  const switchUnit = (next: Unit) => {
    if (next === unit) return;
    const convert = (raw: string): string => {
      const n = parseField(raw);
      if (n == null || n === "invalid") return raw;
      const cm = unit === "inch" ? n * INCH_CM : n;
      return toDisplay(cm, next);
    };
    setHeight(convert(height));
    setChest(convert(chest));
    setWaist(convert(waist));
    setUnit(next);
  };

  const readMeasurements = (): Measurements | null => {
    const h = parseField(height);
    const w = parseField(weight);
    const c = parseField(chest);
    const wa = parseField(waist);
    if (h === "invalid" || w === "invalid" || c === "invalid" || wa === "invalid") {
      setError(t.sizeInvalid);
      return null;
    }
    const toCm = (v: number | null) => (v == null ? null : unit === "inch" ? v * INCH_CM : v);
    const m: Measurements = {
      heightCm: toCm(h),
      weightKg: w,
      chestCm: toCm(c),
      waistCm: toCm(wa),
    };
    const inRange = (v: number | null, min: number, max: number) =>
      v == null || (v >= min && v <= max);
    if (
      !inRange(m.heightCm, 30, 260) ||
      !inRange(m.weightKg, 2, 400) ||
      !inRange(m.chestCm, 30, 260) ||
      !inRange(m.waistCm, 30, 260)
    ) {
      setError(t.sizeInvalid);
      return null;
    }
    setError(null);
    return m;
  };

  const runSuggest = () => {
    const m = readMeasurements();
    if (!m) return;
    const needed =
      category === "newborn"
        ? m.heightCm != null || m.weightKg != null
        : m.chestCm != null || m.waistCm != null;
    if (!needed) {
      setError(t.sizeNeedChestWaist);
      setSuggestion(null);
      return;
    }
    setSuggestion(suggestSize(category, m, lang));
  };

  const runSave = () => {
    const m = readMeasurements();
    if (!m) return;
    onSave(m);
  };

  const unitLabel = unit === "inch" ? t.unitInch : t.unitCm;
  const field = (
    id: string,
    label: string,
    value: string,
    setValue: (v: string) => void,
    placeholder: string,
  ) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-[var(--dim)]">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-base"
      />
    </div>
  );

  const fitText =
    suggestion?.fit === "tight"
      ? t.sizeFitTight
      : suggestion?.fit === "loose"
        ? t.sizeFitLoose
        : t.sizeFitPerfect;

  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-[var(--dim)]">{t.sizeCategory}</p>
      <div
        className="mb-4 grid grid-cols-4 gap-1 rounded-2xl bg-[var(--surface-alt)] p-1"
        role="group"
        aria-label={t.sizeCategory}
      >
        {CATEGORY_ORDER.filter((c) => c !== "accessories").map((catId) => (
          <button
            key={catId}
            type="button"
            aria-pressed={category === catId}
            onClick={() => setCategory(catId)}
            className={`whitespace-nowrap rounded-xl px-0.5 py-2.5 text-[11px] font-bold leading-tight tracking-tight transition sm:text-base ${
              category === catId ? "bg-[var(--brand-blue)] text-white shadow" : "text-[var(--text)]"
            }`}
          >
            {CATEGORY_LABELS[catId][lang]}
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--dim)]">{t.sizeUnit}</p>
        <div
          className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-alt)] p-1"
          role="group"
          aria-label={t.sizeUnit}
        >
          <button
            type="button"
            aria-pressed={unit === "inch"}
            onClick={() => switchUnit("inch")}
            className={`rounded-xl px-4 py-2 text-sm font-bold ${unit === "inch" ? "bg-[var(--brand-blue)] text-white shadow" : ""}`}
          >
            {t.unitInch}
          </button>
          <button
            type="button"
            aria-pressed={unit === "cm"}
            onClick={() => switchUnit("cm")}
            className={`rounded-xl px-4 py-2 text-sm font-bold ${unit === "cm" ? "bg-[var(--brand-blue)] text-white shadow" : ""}`}
          >
            {t.unitCm}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {field("size-height", `${t.heightLabel} (${unitLabel})`, height, setHeight, unit === "inch" ? "66" : "168")}
        {field("size-weight", t.weightLabel, weight, setWeight, "70")}
        {field("size-chest", `${t.chestLabel} (${unitLabel})`, chest, setChest, unit === "inch" ? "40" : "102")}
        {field("size-waist", `${t.waistLabel} (${unitLabel})`, waist, setWaist, unit === "inch" ? "34" : "86")}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={runSuggest}
          className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue)] px-4 py-3.5 text-lg font-bold text-white"
        >
          <IconRuler /> {t.sizeSuggestBtn}
        </button>
        {canSave ? (
          <button
            type="button"
            disabled={saving}
            onClick={runSave}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-green)] px-4 py-3.5 text-lg font-bold text-[#06281a] disabled:opacity-60"
          >
            <IconCheck /> {saving ? t.sizeSaving : t.sizeSaveBtn}
          </button>
        ) : (
          <p className="flex items-center text-sm text-[var(--dim)]">{t.sizeNoModelNote}</p>
        )}
      </div>

      {suggestion && (
        <div className="mt-4 rounded-2xl bg-[var(--surface-alt)] px-4 py-4 text-center" role="status">
          <p className="text-sm font-semibold text-[var(--dim)]">{t.sizeForYou}</p>
          <p className="font-headline text-4xl font-bold">{suggestion.size}</p>
          <p className="mt-1 text-base font-medium">{fitText}</p>
          <p className="mt-1 text-sm text-[var(--dim)]">{t.sizeBasedOn}</p>
        </div>
      )}
    </div>
  );
}

// Compact suggestion shown on the result screen when measurements are
// already saved with the model profile.
export function SizeSuggestionCard({
  category,
  measurements,
  lang,
  t,
}: {
  category: CategoryId;
  measurements: Measurements;
  lang: Lang;
  t: Strings;
}) {
  const suggestion = suggestSize(category, measurements, lang);
  if (!suggestion) return null;
  const fitText =
    suggestion.fit === "tight"
      ? t.sizeFitTight
      : suggestion.fit === "loose"
        ? t.sizeFitLoose
        : t.sizeFitPerfect;
  return (
    <div className="mt-4 flex items-center gap-4 rounded-3xl bg-[var(--surface)] px-4 py-4 shadow-sm" role="status">
      <span className="font-headline flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-blue)] text-2xl font-bold text-white">
        {suggestion.size}
      </span>
      <span>
        <span className="block text-sm font-semibold text-[var(--dim)]">{t.sizeForYou}</span>
        <span className="block text-base font-medium">{fitText}</span>
        <span className="block text-sm text-[var(--dim)]">{t.sizeBasedOn}</span>
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Privacy notice shown once, before the first live generation.
// ---------------------------------------------------------------------------
export function PrivacyConsentModal({
  t,
  onContinue,
  onCancel,
}: {
  t: Strings;
  onContinue: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.livePrivacyTitle}
        className="w-full max-w-md rounded-3xl bg-[var(--surface)] p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center gap-2">
          <span className="text-[var(--brand-green-dark)]">
            <IconShield />
          </span>
          <h2 className="text-xl font-bold">{t.livePrivacyTitle}</h2>
        </div>
        <p className="mb-5 text-base text-[var(--dim)]">{t.livePrivacyBody}</p>
        <div className="grid gap-3">
          <button
            type="button"
            onClick={onContinue}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue)] px-6 py-4 text-lg font-bold text-white"
          >
            <IconCheck /> {t.livePrivacyContinue}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-2xl bg-[var(--surface-alt)] px-6 py-3.5 font-semibold"
          >
            {t.livePrivacyCancel}
          </button>
        </div>
      </div>
    </div>
  );
}
