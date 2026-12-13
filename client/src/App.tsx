import { Camera } from "./camera";
// AI Try-On webapp — main shell and screens.
//
// Module map:
//   catalog.ts    demo catalog (33 types, one demo each, thumbnails)
//   strings.ts    all UI text, Bangla + English
//   size.ts       size-chart suggestion from measurements
//   image.ts      client-side image resize / HEIC detection
//   components.tsx logo, icons, slider, size form, privacy notice
//   types.ts      shared client types
//
// Flows: demo model + catalog demo runs key-free (sample); a saved own
// photo or an uploaded/linked dress runs live generation server-side
// via Fashn.ai and fails honestly when no key is saved. Before the
// first live generation a privacy notice explains the photo is sent to
// Fashn.ai for processing.

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";



import { api } from "./api";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  DEMO_MODEL_IMAGES,
  DEMO_MODEL_THUMB,
  GARMENT_TYPES,
  demoTypeForHistoryKey,
  garmentTypeById,
  typesInCategory,
  type GarmentTypeDef,
} from "./catalog";
import {
  BeforeAfterSlider,
  CatalogCard,
  FramingToggle,
  IconArrowLeft,
  IconCamera,
  IconCheck,
  IconDownload,
  IconEye,
  IconHistory,
  IconHome,
  IconImage,
  IconKey,
  IconLink,
  IconMoon,
  IconRefresh,
  IconRuler,
  IconSettings,
  IconShare,
  IconShield,
  IconSparkles,
  IconSun,
  IconTrash,
  IconUpload,
  IconUser,
  Logo,
  PrivacyConsentModal,
  SizeDisclaimer,
  SizeForm,
  SizeSuggestionCard,
  formatDate,
  localNum,
  stepNum,
} from "./components";
import { base64ToBlob, blobToResizedJpeg, resultFilename, srcToResizedJpeg } from "./image";
import { hasMeasurements } from "./size";
import { STR } from "./strings";
import type {
  CategoryId,
  Framing,
  GarmentImage,
  HistoryItem,
  Lang,
  Measurements,
  ModelPhoto,
  ResultData,
  ThemeMode,
} from "./types";



type TryOnRequest =
  | { type: "catalog"; dress: GarmentTypeDef }
  | { type: "garment"; garment: GarmentImage; dressName: string };

type Screen = "home" | "model" | "history" | "settings" | "processing" | "result" | "error";
type Tab = "home" | "model" | "history" | "settings";

function initialLang(): Lang {
  try {
    return localStorage.getItem("tryon-lang") === "en" ? "en" : "bn";
  } catch {
    return "bn";
  }
}

function initialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem("tryon-theme");
    if (saved === "light" || saved === "dark" || saved === "eye") return saved;
  } catch {
    // fall through to system preference
  }
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const data = state.data;
  const models: ModelPhoto[] = data?.models ?? [];
  const hasApiKey = data?.hasApiKey ?? false;
  const generationCount = data?.generationCount ?? 0;
  const sunglassesCount = data?.sunglassesCount ?? 0;
  const defaultModel = models.find((m) => m.isDefault) ?? models[0] ?? null;
  const usingDemoModel = !defaultModel;

  const [lang, setLang] = useState<Lang>(initialLang);
  const t = STR[lang];
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [screen, setScreen] = useState<Screen>("home");
  const [returnTab, setReturnTab] = useState<Tab>("home");
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<ResultData | null>(null);
  const [errorInfo, setErrorInfo] = useState<{ message: string; errorCode: string } | null>(null);
  const [processingDress, setProcessingDress] = useState("");
  const [processingLine, setProcessingLine] = useState(0);
  const [dressUrl, setDressUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [savingModel, setSavingModel] = useState(false);
  const [confirmDeleteModel, setConfirmDeleteModel] = useState<number | null>(null);
  const [confirmDeleteHistory, setConfirmDeleteHistory] = useState<number | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState(false);
  const [confirmRemoveKey, setConfirmRemoveKey] = useState(false);
  const [framing, setFraming] = useState<Framing>("full");
  const [category, setCategory] = useState<CategoryId>("women");
  const [garmentType, setGarmentType] = useState("saree");
  const [saveFraming, setSaveFraming] = useState<Framing>("full");
  const [pendingLiveRequest, setPendingLiveRequest] = useState<TryOnRequest | null>(null);
  const [savingMeasurements, setSavingMeasurements] = useState(false);
  const [showSizeFormOnResult, setShowSizeFormOnResult] = useState(false);
  // Older history pages loaded on demand; the first page comes from
  // getState. Kept separate so a refetch never duplicates rows.
  const [olderHistory, setOlderHistory] = useState<HistoryItem[]>([]);
  const [hasMoreHistory, setHasMoreHistory] = useState<boolean | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const flowIdRef = useRef(0);
  const lastRequestRef = useRef<TryOnRequest | null>(null);
  const homePhotoInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [cameraOpen,setCameraOpen] = useState(false);
  const dressInputRef = useRef<HTMLInputElement>(null);
  const uploadSectionRef = useRef<HTMLElement>(null);
  const collectionSectionRef = useRef<HTMLElement>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  const selectedType = garmentTypeById(garmentType) ?? GARMENT_TYPES[0];
  const isAccessory = selectedType?.category === "accessories";

  // The demo model follows the selected type (girl / man / kid girl /
  // kid boy / baby; sunglasses on the demo man). A saved own photo
  // replaces the demo model in every category.
  const demoModelSrc = DEMO_MODEL_IMAGES[selectedType?.demoModel ?? "women"];
  const modelSrc = defaultModel?.url ?? demoModelSrc;
  const demoCategoryLabel = CATEGORY_LABELS[category][lang];

  // History: first page from getState + any older pages loaded since.
  // Rows deleted or newly added are reconciled by id.
  const firstPageHistory: HistoryItem[] = data?.history ?? [];
  const firstPageIds = new Set(firstPageHistory.map((h) => h.id));
  const history: HistoryItem[] = [
    ...firstPageHistory,
    ...olderHistory.filter((h) => !firstPageIds.has(h.id)),
  ];
  const showLoadMore = hasMoreHistory ?? data?.hasMoreHistory ?? false;

  useEffect(() => {
    const observer = new MutationObserver(()=>{ const next = document.documentElement.lang === "bn" ? "bn" : "en"; setLang(next); });
    observer.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
    return ()=>observer.disconnect();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("tryon-lang", lang);
    } catch {
      // storage unavailable; language still applies for this session
    }
    document.documentElement.lang = lang === "bn" ? "bn" : "en";
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem("tryon-theme", theme);
    } catch {
      // storage unavailable; theme still applies for this session
    }
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (screen !== "processing") return;
    setProcessingLine(0);
    const timer = setInterval(
      () => setProcessingLine((i) => Math.min(i + 1, t.processingLines.length - 1)),
      3500,
    );
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const goTab = (tab: Tab) => {
    flowIdRef.current += 1;
    setScreen(tab);
  };

  const errorMessage = (errorCode: string): string => {
    switch (errorCode) {
      case "no_key":
        return t.noKeyMsg;
      case "bad_key":
        return t.badKeyMsg;
      case "no_credits":
        return t.noCreditsMsg;
      case "invalid_image":
        return t.invalidImageMsg;
      case "network":
        return t.networkMsg;
      case "timeout":
        return t.timeoutMsg;
      default:
        return t.aiFailed;
    }
  };

  // Tapping a clothing type preselects it (with its framing default) and
  // scrolls to the demo collection, where that type's own demo card is.
  const selectGarmentType = (type: GarmentTypeDef) => {
    setCategory(type.category);
    setGarmentType(type.id);
    setFraming(type.framing);
    setTimeout(() => {
      (collectionSectionRef.current ?? uploadSectionRef.current)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  };

  // ---- saved model photo ----
  const handleModelFile = async (file: File | undefined, fromHome: boolean) => {
    if (!file) return;
    setSavingModel(true);
    try {
      const img = await blobToResizedJpeg(file, lang);
      const { model } = await api.saveModelPhoto({
        dataBase64: img.dataBase64,
        mimeType: img.mimeType,
        framing: saveFraming,
      });
      await invalidate();
      if (model.isDefault) {
        setNotice(t.savedAsModel);
        if (fromHome) setScreen("home");
      } else {
        setNotice(t.savedTapDefault);
      }
    } catch (e) {
      setNotice(
        e instanceof Error && (lang === "bn" || !/[ঀ-৿]/.test(e.message))
          ? e.message
          : t.saveFailed,
      );
    } finally {
      setSavingModel(false);
    }
  };

  const onModelInput = (fromHome: boolean) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    void handleModelFile(file, fromHome);
  };

  const makeDefault = async (id: number) => {
    try {
      await api.setDefaultModel({ id });
      await invalidate();
      setNotice(t.nowYourModel);
    } catch {
      setNotice(t.defaultFailed);
    }
  };

  const removeModel = async (id: number) => {
    setConfirmDeleteModel(null);
    try {
      await api.deleteModel({ id });
      await invalidate();
      setNotice(t.photoDeleted);
    } catch {
      setNotice(t.deleteFailed);
    }
  };

  const changeModelFraming = async (id: number, next: Framing) => {
    try {
      await api.setModelFraming({ id, framing: next });
      await invalidate();
    } catch {
      setNotice(t.framingFailed);
    }
  };

  const saveMeasurements = async (m: Measurements) => {
    if (!defaultModel) return;
    setSavingMeasurements(true);
    try {
      await api.saveMeasurements({ id: defaultModel.id, measurements: m });
      await invalidate();
      setNotice(t.sizeSavedNotice);
    } catch {
      setNotice(t.sizeSaveFailed);
    } finally {
      setSavingMeasurements(false);
    }
  };

  // ---- try-on flow ----
  // Public entry: sample flow runs straight away; the first live
  // generation shows the privacy notice (photo goes to Fashn.ai) and
  // only proceeds on Continue.
  const startTryOn = (request: TryOnRequest) => {
    const isSampleFlow = request.type === "catalog" && usingDemoModel;
    if (!isSampleFlow && hasApiKey) {
      setPendingLiveRequest(request);
      return;
    }
    void runTryOn(request);
  };

  const confirmLivePrivacy = () => {
    try {
      localStorage.setItem("tryon-live-privacy", "1");
    } catch {
      // storage unavailable; notice will show again next time
    }
    const request = pendingLiveRequest;
    setPendingLiveRequest(null);
    if (request) void runTryOn(request);
  };

  const runTryOn = async (request: TryOnRequest) => {
    lastRequestRef.current = request;
    const flowId = ++flowIdRef.current;
    const dressName =
      request.type === "catalog" ? request.dress.demo.name[lang] : request.dressName;
    const effectiveFraming: Framing =
      request.type === "catalog" ? request.dress.framing : framing;
    const isSampleFlow = request.type === "catalog" && usingDemoModel;
    const garmentCategory: CategoryId =
      request.type === "catalog" ? request.dress.category : (selectedType?.category ?? category);

    // An uploaded sunglasses photo goes on the user's own saved photo;
    // the catalog sunglasses demo runs on the demo man instead.
    const requestIsAccessory =
      request.type === "catalog" ? request.dress.category === "accessories" : isAccessory;
    if (request.type === "garment" && requestIsAccessory && usingDemoModel) {
      setErrorInfo({ errorCode: "need_model", message: t.needModelMsg });
      setReturnTab("home");
      setScreen("error");
      return;
    }

    if (!isSampleFlow && !hasApiKey) {
      setErrorInfo({ errorCode: "no_key", message: t.noKeyMsg });
      setReturnTab("home");
      setScreen("error");
      return;
    }

    setProcessingDress(dressName);
    setReturnTab("home");
    setShowSizeFormOnResult(false);
    setScreen("processing");

    try {
      if (isSampleFlow && request.type === "catalog") {
        await new Promise((resolve) => setTimeout(resolve, 2400));
        if (flowIdRef.current !== flowId) return;
        await api
          .recordSampleTryOn({
            dressKey: request.dress.demo.key,
            dressName: request.dress.demo.name[lang],
            framing: effectiveFraming,
            garmentCategory,
          })
          .catch(() => undefined);
        await invalidate();
        if (flowIdRef.current !== flowId) return;
        setResult({
          dressName: request.dress.demo.name[lang],
          beforeSrc: DEMO_MODEL_IMAGES[request.dress.demoModel],
          afterSrc: request.dress.demo.img,
          isSample: true,
          framing: effectiveFraming,
          garmentCategory,
        });
        setScreen("result");
        return;
      }

      if (request.type === "catalog") throw new Error(lang === "bn" ? "ডেমো ছবি লাইভ পোশাক নয়। আসল পোশাকের ছবি আপলোড করুন।" : "Demo previews are not original garments. Upload a real product image for live try-on.");
      const cropHalf =
        effectiveFraming === "half" && (usingDemoModel || defaultModel?.framing === "full");
      const modelImg = await srcToResizedJpeg(modelSrc, lang, cropHalf ? 0.58 : undefined);
      const garmentImg = request.garment;
      const res = await api.generateTryOn({
        modelBase64: modelImg.dataBase64,
        modelMime: modelImg.mimeType,
        garmentBase64: garmentImg.dataBase64,
        garmentMime: garmentImg.mimeType,
        dressName,
        framing: effectiveFraming,
        garmentCategory,
        // Accessories (sunglasses) need tryon-max; clothing uses
        // tryon-v1.6 with the garment's category (tops/bottoms/one-pieces).
        modelName: requestIsAccessory ? "tryon-max" : "tryon-v1.6",
        fashnCategory:
          selectedType?.fashnCategory ?? "auto",
      });
      await invalidate();
      if (flowIdRef.current !== flowId) return;
      if (!res.ok || !res.item?.resultUrl) {
        const code = res.errorCode ?? "failed";
        setErrorInfo({ errorCode: code, message: errorMessage(code) });
        setScreen("error");
        return;
      }
      setResult({
        dressName: res.item.dressName,
        beforeSrc: res.item.beforeUrl ?? modelSrc,
        afterSrc: res.item.resultUrl,
        isSample: false,
        framing: res.item.framing,
        garmentCategory: res.item.garmentCategory ?? garmentCategory,
      });
      setScreen("result");
    } catch (e) {
      if (flowIdRef.current !== flowId) return;
      setErrorInfo({
        errorCode: "failed",
        message:
          e instanceof Error && (lang === "bn" ? /[ঀ-৿]/.test(e.message) : !/[ঀ-৿]/.test(e.message))
            ? e.message
            : t.genericError,
      });
      setScreen("error");
    }
  };

  const onCatalogTry = (dress: GarmentTypeDef) => {
    setCategory(dress.category);
    setGarmentType(dress.id);
    setFraming(dress.framing);
    startTryOn({ type: "catalog", dress });
  };

  const onDressFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const garment = await blobToResizedJpeg(file, lang);
      const typeLabel = selectedType?.label[lang] ?? t.uploadTitle;
      startTryOn({
        type: "garment",
        garment,
        dressName: `${typeLabel} (${t.uploadedSuffix})`,
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : t.dressReadFailed);
    }
  };

  const onFetchDressUrl = async () => {
    const url = dressUrl.trim();
    if (!url) {
      setUrlError(t.pasteLinkFirst);
      return;
    }
    setUrlError(null);
    setFetchingUrl(true);
    try {
      const res = await api.fetchDressFromUrl({ url });
      if (!res.ok || !res.dataBase64 || !res.mimeType) {
        setUrlError(lang === "bn" && res.message ? res.message : t.linkFetchFailed);
        return;
      }
      const garment = await blobToResizedJpeg(base64ToBlob(res.dataBase64, res.mimeType), lang);
      setDressUrl("");
      const typeLabel = selectedType?.label[lang] ?? t.uploadTitle;
      startTryOn({
        type: "garment",
        garment,
        dressName: `${typeLabel} (${t.linkedSuffix})`,
      });
    } catch (err) {
      setUrlError(
        err instanceof Error && (lang === "bn" ? /[ঀ-৿]/.test(err.message) : !/[ঀ-৿]/.test(err.message))
          ? err.message
          : t.linkFetchFailed,
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const openHistoryItem = (item: HistoryItem) => {
    const demoType = demoTypeForHistoryKey(item.dressKey);
    setResult({
      dressName: item.dressName,
      beforeSrc:
        item.beforeUrl ??
        (demoType ? DEMO_MODEL_IMAGES[demoType.demoModel] : DEMO_MODEL_IMAGES.women),
      afterSrc: item.resultUrl ?? demoType?.demo.img ?? DEMO_MODEL_IMAGES.women,
      isSample: item.isSample,
      framing: item.framing,
      garmentCategory: item.garmentCategory ?? demoType?.category ?? null,
    });
    setShowSizeFormOnResult(false);
    setReturnTab("history");
    setScreen("result");
  };

  const removeHistory = async (id: number) => {
    setConfirmDeleteHistory(null);
    try {
      await api.deleteHistory({ id });
      setOlderHistory((rows) => rows.filter((r) => r.id !== id));
      await invalidate();
      setNotice(t.historyDeleted);
    } catch {
      setNotice(t.deleteFailed);
    }
  };

  const loadMoreHistory = async () => {
    const oldest = history[history.length - 1];
    if (!oldest || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await api.loadMoreHistory({ beforeId: oldest.id });
      setOlderHistory((rows) => {
        const known = new Set(rows.map((r) => r.id));
        return [...rows, ...res.history.filter((r) => !known.has(r.id))];
      });
      setHasMoreHistory(res.hasMoreHistory);
    } catch {
      setNotice(t.genericError);
    } finally {
      setLoadingMore(false);
    }
  };

  // ---- settings ----
  const saveKey = async () => {
    const key = apiKeyInput.trim();
    if (key.length < 10) {
      setKeyError(t.enterValidKey);
      return;
    }
    setKeyError(null);
    setSavingKey(true);
    try {
      // The server verifies the key against Fashn.ai before saving it.
      const res = await api.saveApiKey({ key });
      if (!res.ok) {
        setKeyError(
          lang === "bn" && res.message
            ? res.message
            : res.verified
              ? t.keySaveFailed
              : t.keyInvalidMsg,
        );
        return;
      }
      setApiKeyInput("");
      await invalidate();
      setNotice(t.keyVerifiedNotice);
    } catch {
      setKeyError(t.keySaveFailed);
    } finally {
      setSavingKey(false);
    }
  };

  const removeKey = async () => {
    setConfirmRemoveKey(false);
    try {
      await api.removeApiKey({});
      await invalidate();
      setNotice(t.keyRemoved);
    } catch {
      setNotice(t.deleteFailed);
    }
  };

  // ---- download / share (filename extension matches the real format) ----
  const downloadResult = async () => {
    if (!result) return;
    try {
      const res = await fetch(result.afterSrc);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = resultFilename(blob);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setNotice(t.downloadFailed);
    }
  };

  const shareResult = async () => {
    if (!result) return;
    try {
      const res = await fetch(result.afterSrc);
      const blob = await res.blob();
      const file = new File([blob], resultFilename(blob), {
        type: blob.type || "image/jpeg",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "AI Try-On",
          text: `${result.dressName} — ${t.shareText}`,
        });
        return;
      }
      throw new Error("share unsupported");
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setNotice(t.shareFailed);
      void downloadResult();
    }
  };

  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: "light", label: t.themeLight },
    { value: "dark", label: t.themeDark },
    { value: "eye", label: t.themeEye },
  ];
  const cycleTheme = () => {
    const order: ThemeMode[] = ["light", "dark", "eye"];
    const next = order[(order.indexOf(theme) + 1) % order.length] ?? "light";
    setTheme(next);
  };

  const activeTab: Tab =
    screen === "processing" || screen === "result" || screen === "error" ? returnTab : screen;

  const navItems: { tab: Tab; label: string; icon: ReactNode }[] = [
    { tab: "home", label: t.navHome, icon: <IconHome /> },
    { tab: "model", label: t.navModel, icon: <IconUser /> },
    { tab: "history", label: t.navHistory, icon: <IconHistory /> },
    { tab: "settings", label: t.navSettings, icon: <IconSettings /> },
  ];

  const savedMeasurements = defaultModel?.measurements ?? null;
  const resultCategory = result?.garmentCategory ?? null;
  const resultSuggestionReady =
    resultCategory != null &&
    resultCategory !== "accessories" &&
    hasMeasurements(savedMeasurements);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      

      {/* Newspaper masthead: logo, name, language + theme controls, double rule */}
      <div className="masthead-rule">
        <header className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 pb-3 pt-4 sm:gap-3">
          <Logo size={38} />
          <div className="min-w-0 flex-1">
            <p className="font-headline truncate text-xl font-bold leading-tight sm:text-2xl">
              Try On AI
            </p>
            <p className="truncate text-xs font-semibold uppercase tracking-[0.18em] text-[var(--dim)]">
              e-trust.online
            </p>
          </div>
          <div
            className="flex shrink-0 gap-0.5 rounded-full bg-[var(--surface-alt)] p-0.5"
            role="group"
            aria-label="Language / ভাষা"
          >
            <button
              type="button"
              aria-pressed={lang === "bn"}
              onClick={() => setLang("bn")}
              className={`rounded-full px-2.5 py-1.5 text-sm font-bold ${
                lang === "bn" ? "bg-[var(--brand-blue)] text-white shadow" : "text-[var(--text)]"
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              aria-pressed={lang === "en"}
              aria-label="English"
              onClick={() => setLang("en")}
              className={`rounded-full px-2.5 py-1.5 text-sm font-bold ${
                lang === "en" ? "bg-[var(--brand-blue)] text-white shadow" : "text-[var(--text)]"
              }`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            aria-label={`${t.themeTitle}: ${themeOptions.find((o) => o.value === theme)?.label ?? ""}`}
            title={`${t.themeTitle}: ${themeOptions.find((o) => o.value === theme)?.label ?? ""}`}
            onClick={cycleTheme}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--dim)] shadow-sm"
          >
            {theme === "dark" ? <IconMoon /> : theme === "eye" ? <IconEye /> : <IconSun />}
          </button>
          <button
            type="button"
            aria-label={t.navSettings}
            onClick={() => goTab("settings")}
            className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--dim)] shadow-sm sm:flex"
          >
            <IconSettings />
          </button>
        </header>
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 pb-32">
        {state.isPending ? (
          <div className="flex flex-col items-center gap-4 py-24 text-center">
            <img src={DEMO_MODEL_THUMB} alt={t.demoModelAlt} className="h-64 rounded-3xl object-cover object-top shadow-lg" />
            <p className="text-lg text-[var(--dim)]">{t.loading}</p>
          </div>
        ) : state.isError ? (
          <div className="py-24 text-center">
            <p className="mb-4 text-lg">{t.loadError}</p>
            <button
              type="button"
              onClick={() => void state.refetch()}
              className="rounded-2xl bg-[var(--brand-blue)] px-6 py-3 font-semibold text-white"
            >
              {t.retry}
            </button>
          </div>
        ) : screen === "home" ? (
          <>
            <div className="pb-5 pt-4 text-center lg:text-left">
              <h1 className="headline-rule inline-block pb-2 text-3xl font-bold leading-snug lg:text-[2.6rem] lg:leading-tight">
                {t.heroTitle}
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-base text-[var(--dim)] lg:mx-0">
                {t.heroSub}
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
              {/* Model stage — demo model follows the category (girl / man /
                  kid / baby); the user's saved photo replaces it everywhere.
                  Controls sit in a bar below the photo, no dark overlay. */}
              <section aria-label={t.modelAlt} className="overflow-hidden rounded-3xl bg-[var(--surface)] shadow-xl">
                <div className="relative overflow-hidden bg-[var(--surface-alt)]">
                  <img
                    src={modelSrc}
                    alt={
                      usingDemoModel
                        ? `${t.demoModelAlt} · ${demoCategoryLabel}`
                        : t.savedModelAlt
                    }
                    style={
                      category === "accessories"
                        ? { transform: "scale(2.1)", transformOrigin: "50% 6%" }
                        : undefined
                    }
                    className="h-[58vh] max-h-[680px] min-h-[420px] w-full object-cover object-top lg:h-[74vh]"
                  />
                  <span
                    className={`absolute left-3 top-3 rounded-full px-3 py-1 text-sm font-semibold text-white ${
                      usingDemoModel ? "bg-black/55" : "bg-[var(--brand-green-dark)]"
                    }`}
                  >
                    {usingDemoModel
                      ? `${t.demoModel} · ${demoCategoryLabel}`
                      : t.myModelBadge}
                  </span>
                </div>
                <div className="px-4 py-4">
                  {usingDemoModel ? (
                    <>
                      <p className="mb-3 text-center text-base font-medium">
                        {t.demoModelNote}
                      </p>
                      <div className="mb-3">
                        <FramingToggle
                          value={saveFraming}
                          onChange={setSaveFraming}
                          label={t.whichFraming}
                          t={t}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={savingModel}
                        onClick={() => homePhotoInputRef.current?.click()}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-green)] px-6 py-4 text-lg font-bold text-[#06281a] shadow-lg disabled:opacity-60"
                      >
                        <IconCamera />
                        {savingModel ? t.savingPhoto : t.addOwnPhoto}
                      </button>
                      <p className="mt-2 text-center text-sm text-[var(--dim)]">{t.saveOnceNote}</p>
                    </>
                  ) : (
                    <>
                      <p className="mb-3 text-center text-base font-medium">
                        {t.savedModelNote}
                      </p>
                      <button
                        type="button"
                        onClick={() => goTab("model")}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--surface-alt)] px-6 py-3.5 text-lg font-bold text-[var(--brand-blue)]"
                      >
                        <IconUser />
                        {t.changeModelPhoto}
                      </button>
                    </>
                  )}
                </div>
              </section>

              <div className="flex flex-col gap-6">
                {!usingDemoModel && !hasApiKey && (
                  <button
                    type="button"
                    onClick={() => goTab("settings")}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--gold)] bg-[var(--surface)] px-4 py-3 text-left shadow-sm"
                  >
                    <span className="text-[var(--gold)]"><IconKey /></span>
                    <span className="flex-1 text-base">{t.keyBanner}</span>
                    <span aria-hidden="true" className="text-xl text-[var(--dim)]">›</span>
                  </button>
                )}

                {/* Clothing categories: Girls / Boys / Kids / Newborn / Accessories */}
                <section aria-label={t.categoriesTitle} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
                  <h2 className="mb-1 text-xl font-bold">{t.categoriesTitle}</h2>
                  <p className="mb-4 text-sm text-[var(--dim)]">{t.categoriesSub}</p>
                  <div className="mb-4 grid grid-cols-5 gap-1 rounded-2xl bg-[var(--surface-alt)] p-1" role="tablist" aria-label={t.categoriesTitle}>
                    {CATEGORY_ORDER.map((catId) => (
                      <button
                        key={catId}
                        type="button"
                        role="tab"
                        aria-selected={category === catId}
                        onClick={() => {
                          setCategory(catId);
                          const first = typesInCategory(catId)[0];
                          if (first) {
                            setGarmentType(first.id);
                            setFraming(first.framing);
                          }
                        }}
                        className={`whitespace-nowrap rounded-xl px-0.5 py-2.5 text-[11px] font-bold leading-tight tracking-tight transition sm:text-base ${
                          category === catId
                            ? "bg-[var(--brand-blue)] text-white shadow"
                            : "text-[var(--text)]"
                        }`}
                      >
                        {CATEGORY_LABELS[catId][lang]}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {typesInCategory(category).map((type) => {
                      const selected = garmentType === type.id;
                      return (
                        <button
                          key={type.id}
                          type="button"
                          aria-pressed={selected}
                          aria-label={`${type.label[lang]} — ${type.framing === "full" ? t.fullBody : t.halfBody}`}
                          onClick={() => selectGarmentType(type)}
                          className={`rounded-2xl border-2 px-3 py-3 text-left transition ${
                            selected
                              ? "border-[var(--brand-blue)] bg-[var(--surface-alt)]"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-headline text-base font-bold leading-snug">
                              {type.label[lang]}
                            </span>
                            {selected && (
                              <span className="text-[var(--brand-blue)]"><IconCheck size={18} /></span>
                            )}
                          </span>
                          <span className="mt-0.5 block text-xs font-medium text-[var(--dim)]">
                            {type.framing === "full" ? t.fullBody : t.halfBody}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {(category === "kids" || category === "newborn") && (
                    <p className="mt-4 flex gap-2 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
                      <span className="mt-0.5 shrink-0 text-[var(--brand-green-dark)]"><IconShield size={18} /></span>
                      <span>{t.kidsPrivacy}</span>
                    </p>
                  )}
                  {category === "accessories" && (
                    <p className="mt-4 flex gap-2 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
                      <span className="mt-0.5 shrink-0 text-[var(--brand-blue)]"><IconSparkles size={18} /></span>
                      <span>{t.accessoriesNote}</span>
                    </p>
                  )}
                </section>

                {/* Upload dress */}
                <section
                  ref={uploadSectionRef}
                  aria-label={t.uploadTitle}
                  className="scroll-mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5"
                >
                  <h2 className="mb-1 text-xl font-bold">{t.uploadTitle}</h2>
                  <p className="mb-4 text-sm text-[var(--dim)]">{t.uploadSub}</p>
                  {selectedType && (
                    <p className="mb-4 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 text-sm">
                      <span className="font-bold">
                        {t.selectedLabel}: {selectedType.label[lang]}
                      </span>{" "}
                      · {selectedType.framing === "full" ? t.fullBody : t.halfBody}
                      <span className="mt-0.5 block text-[var(--dim)]">
                        {isAccessory ? t.selectedAccessoryHint : t.selectedCatalogHint}
                      </span>
                    </p>
                  )}
                  <div className="mb-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="garment-type" className="mb-2 block text-sm font-semibold text-[var(--dim)]">
                        {t.garmentType}
                      </label>
                      <select
                        id="garment-type"
                        value={garmentType}
                        onChange={(e) => {
                          const found = garmentTypeById(e.target.value);
                          if (!found) return;
                          setGarmentType(found.id);
                          setCategory(found.category);
                          setFraming(found.framing);
                        }}
                        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-base"
                      >
                        {CATEGORY_ORDER.map((catId) => (
                          <optgroup key={catId} label={CATEGORY_LABELS[catId][lang]}>
                            {typesInCategory(catId).map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.label[lang]} — {g.framing === "full" ? t.fullBody : t.halfBody}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                    <FramingToggle value={framing} onChange={setFraming} label={t.framing} t={t} />
                  </div>
                  <button
                    type="button"
                    onClick={() => dressInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--brand-blue)] bg-[var(--surface-alt)] px-6 py-5 text-lg font-bold text-[var(--brand-blue)]"
                  >
                    <IconUpload />
                    {t.uploadDress}
                  </button>
                  <div className="mt-3 flex gap-2">
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]">
                        <IconLink size={18} />
                      </span>
                      <input
                        maxLength={2048}
                        type="url"
                        inputMode="url"
                        aria-label={t.dressLinkLabel}
                        placeholder={t.dressLinkPlaceholder}
                        value={dressUrl}
                        onChange={(e) => setDressUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void onFetchDressUrl();
                        }}
                        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] py-3 pl-10 pr-3 text-base"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={fetchingUrl}
                      onClick={() => void onFetchDressUrl()}
                      className="shrink-0 rounded-2xl bg-[var(--brand-blue)] px-4 py-3 font-semibold text-white disabled:opacity-60"
                    >
                      {fetchingUrl ? t.fetching : t.fetchLink}
                    </button>
                  </div>
                  {urlError && (
                    <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
                      {urlError}
                    </p>
                  )}
                  <p className="mt-3 text-sm text-[var(--dim)]">{t.framingHint}</p>
                </section>

                {/* How it works */}
                <section aria-label={t.howTitle} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
                  <h2 className="mb-3 text-xl font-bold">{t.howTitle}</h2>
                  <ol className="grid gap-3 sm:grid-cols-3">
                    {t.howSteps.map((step, i) => (
                      <li key={step} className="flex gap-3">
                        <span className="font-headline flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-blue)] font-bold text-white">
                          {stepNum(i, lang)}
                        </span>
                        <span className="text-base">{step}</span>
                      </li>
                    ))}
                  </ol>
                </section>

                {/* Full demo collection — all 33 demo items together,
                    grouped by category, each labeled with its garment
                    type. The selected type's demo appears here exactly
                    once (no duplicate card). Tapping an item selects
                    its own category/type and runs its sample try-on on
                    its own demo model, or live on the saved photo. */}
                <section
                  ref={collectionSectionRef}
                  aria-label={t.fullCollectionTitle}
                  className="scroll-mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5"
                >
                  <h2 className="mb-1 text-xl font-bold">{t.fullCollectionTitle}</h2>
                  <p className="mb-4 text-sm text-[var(--dim)]">{t.fullCollectionSub}</p>
                  {CATEGORY_ORDER.map((catId) => (
                    <div key={catId} className="mb-5 last:mb-0">
                      <h3 className="headline-rule mb-3 inline-block pb-1 text-lg font-bold">
                        {CATEGORY_LABELS[catId][lang]}
                      </h3>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {typesInCategory(catId).map((dress) => (
                          <CatalogCard
                            key={dress.demo.key}
                            dress={dress}
                            lang={lang}
                            t={t}
                            onTry={onCatalogTry}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  <p className="mt-3 text-sm text-[var(--dim)]">
                    {usingDemoModel ? t.catalogNoteDemo : t.catalogNoteSaved}
                  </p>
                  <SizeDisclaimer t={t} />
                </section>
              </div>
            </div>
          </>
        ) : null}

        {screen === "model" && !state.isPending && !state.isError && (
          <div className="mx-auto max-w-3xl">
            <h2 className="pb-1 pt-4 text-3xl font-bold">{t.modelTitle}</h2>
            <p className="mb-5 text-base text-[var(--dim)]">{t.modelSub}</p>

            <div className="relative mb-6 overflow-hidden rounded-3xl bg-[var(--surface-alt)] shadow-lg">
              <img
                src={modelSrc}
                alt={usingDemoModel ? t.demoModelAlt : t.defaultModelAlt}
                className="h-[46vh] max-h-[520px] min-h-[320px] w-full object-cover object-top"
              />
              <span
                className={`absolute left-3 top-3 rounded-full px-3 py-1 text-sm font-semibold text-white ${
                  usingDemoModel ? "bg-black/55" : "bg-[var(--brand-green-dark)]"
                }`}
              >
                {usingDemoModel
                  ? `${t.demoRunning} · ${demoCategoryLabel}`
                  : `${t.myModelBadge} · ${defaultModel?.framing === "half" ? t.halfBody : t.fullBody}`}
              </span>
            </div>

            <section aria-label={t.newPhotoTitle} className="mb-6 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
              <h3 className="mb-3 text-xl font-bold">{t.newPhotoTitle}</h3>
              <FramingToggle value={saveFraming} onChange={setSaveFraming} label={t.whichFraming} t={t} />
              <ul className="mb-4 mt-4 grid gap-2 text-base sm:grid-cols-2">
                {(saveFraming === "full" ? t.tipsFull : t.tipsHalf).map((tip) => (
                  <li key={tip} className="flex gap-2">
                    <span className="mt-0.5 text-[var(--brand-green-dark)]"><IconCheck size={18} /></span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={savingModel}
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue)] px-6 py-4 text-lg font-bold text-white disabled:opacity-60"
                >
                  <IconImage />
                  {savingModel ? t.saving : t.galleryBtn}
                </button>
                <button
                  type="button"
                  disabled={savingModel}
                  onClick={() => setCameraOpen(true)}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-green)] px-6 py-4 text-lg font-bold text-[#06281a] disabled:opacity-60"
                >
                  <IconCamera />
                  {t.cameraBtn}
                </button>
              </div>
              <p className="mt-3 text-sm text-[var(--dim)]">{t.firstDefaultNote}</p>
            </section>

            {models.length > 0 && (
              <section aria-label={t.savedPhotos} className="mb-6">
                <h3 className="mb-3 text-xl font-bold">
                  {t.savedPhotos} ({localNum(models.length, lang)})
                </h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {models.map((m) => (
                    <div key={m.id} className="overflow-hidden rounded-3xl bg-[var(--surface)] shadow-sm">
                      <div className="relative">
                        <img src={m.url} alt={t.savedPhotoAlt} loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover object-top" />
                        {m.isDefault && (
                          <span className="absolute left-2 top-2 rounded-full bg-[var(--brand-green-dark)] px-2.5 py-1 text-xs font-bold text-white">
                            {t.defaultBadge}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 p-3">
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-alt)] p-1" role="group" aria-label={t.photoFraming}>
                          <button
                            type="button"
                            aria-pressed={m.framing === "full"}
                            onClick={() => void changeModelFraming(m.id, "full")}
                            className={`rounded-lg px-2 py-1.5 text-sm font-semibold ${m.framing === "full" ? "bg-[var(--brand-blue)] text-white" : ""}`}
                          >
                            {t.fullBody}
                          </button>
                          <button
                            type="button"
                            aria-pressed={m.framing === "half"}
                            onClick={() => void changeModelFraming(m.id, "half")}
                            className={`rounded-lg px-2 py-1.5 text-sm font-semibold ${m.framing === "half" ? "bg-[var(--brand-blue)] text-white" : ""}`}
                          >
                            {t.halfBody}
                          </button>
                        </div>
                        {!m.isDefault && (
                          <button
                            type="button"
                            onClick={() => void makeDefault(m.id)}
                            className="rounded-xl bg-[var(--brand-blue)] px-3 py-2.5 font-semibold text-white"
                          >
                            {t.makeDefault}
                          </button>
                        )}
                        {confirmDeleteModel === m.id ? (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => void removeModel(m.id)}
                              className="rounded-xl bg-[var(--danger)] px-3 py-2.5 font-semibold text-white"
                            >
                              {t.yesDelete}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteModel(null)}
                              className="rounded-xl bg-[var(--surface-alt)] px-3 py-2.5 font-semibold"
                            >
                              {t.no}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={t.deletePhoto}
                            onClick={() => setConfirmDeleteModel(m.id)}
                            className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-alt)] px-3 py-2.5 font-semibold text-[var(--danger)]"
                          >
                            <IconTrash size={18} /> {t.delete}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Measurements + size suggestion, saved with the profile */}
            <section aria-label={t.sizeTitle} className="mb-6 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
              <h3 className="mb-1 flex items-center gap-2 text-xl font-bold">
                <span className="text-[var(--brand-blue)]"><IconRuler /></span>
                {t.sizeTitle}
              </h3>
              <p className="mb-4 text-sm text-[var(--dim)]">{t.sizeSub}</p>
              <SizeForm
                key={defaultModel?.id ?? "demo"}
                lang={lang}
                t={t}
                initialCategory={category}
                initialMeasurements={savedMeasurements}
                canSave={!!defaultModel}
                saving={savingMeasurements}
                onSave={(m) => void saveMeasurements(m)}
              />
              <SizeDisclaimer t={t} />
            </section>

            <section aria-label={t.privacyTitle} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
              <h3 className="mb-2 text-lg font-bold">{t.privacyTitle}</h3>
              <p className="text-base text-[var(--dim)]">{t.privacyBody}</p>
              <p className="mt-3 flex gap-2 text-base text-[var(--dim)]">
                <span className="mt-0.5 shrink-0 text-[var(--brand-green-dark)]"><IconShield size={18} /></span>
                <span>{t.kidsPrivacy}</span>
              </p>
            </section>
          </div>
        )}

        {screen === "history" && !state.isPending && !state.isError && (
          <div>
            <h2 className="pb-1 pt-4 text-3xl font-bold">{t.historyTitle}</h2>
            <p className="mb-5 text-base text-[var(--dim)]">{t.historySub}</p>
            {history.length === 0 ? (
              <div className="rounded-3xl bg-[var(--surface)] px-4 py-14 text-center shadow-sm">
                <img src={DEMO_MODEL_THUMB} alt={t.demoModelAlt} className="mx-auto mb-4 h-52 rounded-3xl object-cover object-top" />
                <p className="mb-4 text-lg">{t.historyEmpty}</p>
                <button
                  type="button"
                  onClick={() => goTab("home")}
                  className="rounded-2xl bg-[var(--brand-blue)] px-6 py-3.5 text-lg font-bold text-white"
                >
                  {t.firstTry}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {history.map((item) => {
                    const demoType = demoTypeForHistoryKey(item.dressKey);
                    const thumb = item.resultUrl ?? demoType?.demo.thumb ?? DEMO_MODEL_THUMB;
                    return (
                      <div key={item.id} className="overflow-hidden rounded-3xl bg-[var(--surface)] shadow-sm">
                        <button
                          type="button"
                          aria-label={`${item.dressName} — ${t.openResultSuffix}`}
                          onClick={() => openHistoryItem(item)}
                          className="relative block w-full"
                        >
                          <img src={thumb} alt={item.dressName} loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover object-top" />
                          <span className="absolute left-2 top-2 flex gap-1">
                            {item.isSample && (
                              <span className="rounded-full bg-black/55 px-2 py-0.5 text-xs font-semibold text-white">{t.demo}</span>
                            )}
                            <span className="rounded-full bg-black/55 px-2 py-0.5 text-xs font-semibold text-white">
                              {item.framing === "half" ? t.halfBody : t.fullBody}
                            </span>
                          </span>
                        </button>
                        <div className="p-3">
                          <p className="font-headline font-bold leading-snug">{item.dressName}</p>
                          <p className="mb-2 text-sm text-[var(--dim)]">{formatDate(item.createdAt, lang)}</p>
                          {confirmDeleteHistory === item.id ? (
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => void removeHistory(item.id)}
                                className="rounded-xl bg-[var(--danger)] px-3 py-2 font-semibold text-white"
                              >
                                {t.yesDelete}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteHistory(null)}
                                className="rounded-xl bg-[var(--surface-alt)] px-3 py-2 font-semibold"
                              >
                                {t.no}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`${item.dressName} — ${t.deleteHistorySuffix}`}
                              onClick={() => setConfirmDeleteHistory(item.id)}
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-alt)] px-3 py-2 font-semibold text-[var(--danger)]"
                            >
                              <IconTrash size={16} /> {t.delete}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {showLoadMore && (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void loadMoreHistory()}
                    className="mx-auto mt-6 flex items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-8 py-3.5 text-lg font-bold shadow-sm disabled:opacity-60"
                  >
                    {loadingMore ? t.loadingMore : t.loadMore}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {screen === "settings" && !state.isPending && !state.isError && (
          <div className="mx-auto max-w-3xl">
            <h2 className="pb-1 pt-4 text-3xl font-bold">{t.settingsTitle}</h2>
            <p className="mb-5 text-base text-[var(--dim)]">{t.settingsSub}</p>

            <section aria-label={t.themeTitle} className="mb-6 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
              <h3 className="mb-1 text-xl font-bold">{t.themeTitle}</h3>
              <p className="mb-4 text-sm text-[var(--dim)]">{t.themeSub}</p>
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-alt)] p-1" role="group" aria-label={t.themeTitle}>
                {themeOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={theme === option.value}
                    onClick={() => setTheme(option.value)}
                    className={`rounded-xl px-2 py-3 text-sm font-bold leading-tight transition sm:text-base ${
                      theme === option.value
                        ? "bg-[var(--brand-blue)] text-white shadow"
                        : "text-[var(--text)]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-alt)] p-1" role="group" aria-label="Language / ভাষা">
                <button
                  type="button"
                  aria-pressed={lang === "bn"}
                  onClick={() => setLang("bn")}
                  className={`rounded-xl px-3 py-3 font-bold ${lang === "bn" ? "bg-[var(--brand-blue)] text-white shadow" : ""}`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  aria-pressed={lang === "en"}
                  onClick={() => setLang("en")}
                  className={`rounded-xl px-3 py-3 font-bold ${lang === "en" ? "bg-[var(--brand-blue)] text-white shadow" : ""}`}
                >
                  English
                </button>
              </div>
            </section>

            <section hidden aria-label="API key" className="mb-6 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-[var(--brand-blue)]"><IconKey /></span>
                <h3 className="text-xl font-bold">Fashn.ai API Key</h3>
              </div>
              {hasApiKey ? (
                <>
                  <p className="mb-4 flex items-center gap-2 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 font-semibold text-[var(--brand-green-dark)]">
                    <IconCheck /> {t.keySaved}
                  </p>
                  {confirmRemoveKey ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void removeKey()}
                        className="rounded-2xl bg-[var(--danger)] px-4 py-3 font-semibold text-white"
                      >
                        {t.yesDeleteKey}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveKey(false)}
                        className="rounded-2xl bg-[var(--surface-alt)] px-4 py-3 font-semibold"
                      >
                        {t.noKeep}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveKey(true)}
                      className="rounded-2xl bg-[var(--surface-alt)] px-4 py-3 font-semibold text-[var(--danger)]"
                    >
                      {t.deleteKey}
                    </button>
                  )}
                  <p className="mt-3 text-sm text-[var(--dim)]">{t.newKeyNote}</p>
                </>
              ) : (
                <>
                  <label htmlFor="api-key" className="mb-2 block text-sm font-semibold text-[var(--dim)]">
                    {t.enterKey}
                  </label>
                  <input
                    minLength={10} maxLength={300}
                    id="api-key"
                    type="password"
                    autoComplete="off"
                    placeholder="fashn-…"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void saveKey();
                    }}
                    className="mb-3 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 text-base"
                  />
                  {keyError && (
                    <p role="alert" className="mb-3 text-sm font-medium text-[var(--danger)]">
                      {keyError}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={savingKey}
                    onClick={() => void saveKey()}
                    className="w-full rounded-2xl bg-[var(--brand-blue)] px-6 py-4 text-lg font-bold text-white disabled:opacity-60"
                  >
                    {savingKey ? t.verifyingKey : t.saveKey}
                  </button>
                </>
              )}
              <p className="mt-4 text-sm text-[var(--dim)]">{t.keyPrivacy}</p>
            </section>

            <section aria-label={t.usage} className="mb-6 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
              <h3 className="mb-3 text-xl font-bold">{t.usage}</h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-[var(--surface-alt)] px-2 py-4">
                  <p className="font-headline text-3xl font-bold">{localNum(generationCount, lang)}</p>
                  <p className="text-sm text-[var(--dim)]">{t.clothingLabel}</p>
                </div>
                <div className="rounded-2xl bg-[var(--surface-alt)] px-2 py-4">
                  <p className="font-headline text-3xl font-bold">{localNum(sunglassesCount, lang)}</p>
                  <p className="text-sm text-[var(--dim)]">{t.sunglassesLabel}</p>
                </div>
                <div className="rounded-2xl bg-[var(--surface-alt)] px-2 py-4">
                  <p className="font-headline text-3xl font-bold">
                    —
                  </p>
                  <p className="text-sm text-[var(--dim)]">{lang === "bn" ? "প্রকৃত খরচ অ্যাডমিনে" : "See provider billing"}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-[var(--dim)]">
                {t.generationsDone}: {localNum(generationCount + sunglassesCount, lang)}
              </p>
            </section>

            <section hidden aria-label={t.whereKey} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
              <h3 className="mb-3 text-xl font-bold">{t.whereKey}</h3>
              <ol className="grid gap-2.5 text-base">
                {t.keySteps.map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="font-headline flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-blue)] text-sm font-bold text-white">
                      {stepNum(i, lang)}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <a
                href="https://fashn.ai/products/api"
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[var(--surface-alt)] px-4 py-3 font-semibold text-[var(--brand-blue)]"
              >
                <IconLink size={18} /> fashn.ai/products/api
              </a>
            </section>
          </div>
        )}

        {screen === "processing" && (
          <div className="mx-auto max-w-xl pt-4 text-center">
            <div className="relative mb-5 overflow-hidden rounded-3xl bg-[var(--surface-alt)] shadow-xl">
              <img
                src={modelSrc}
                alt={t.modelAlt}
                className="tryon-pulse-soft h-[52vh] max-h-[600px] min-h-[360px] w-full object-cover object-top"
              />
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="tryon-shimmer-bar absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              </div>
              <span className="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-sm font-semibold text-white">
                {processingDress}
              </span>
            </div>
            <p className="font-headline text-2xl font-bold" role="status">
              {t.processingLines[processingLine]}
            </p>
            <p className="mt-2 text-base text-[var(--dim)]">{t.processingNote}</p>
            <button
              type="button"
              onClick={() => goTab("home")}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[var(--surface)] px-6 py-3.5 font-semibold shadow-sm"
            >
              <IconArrowLeft size={18} /> {t.backHome}
            </button>
          </div>
        )}

        {screen === "result" && result && (
          <div className="mx-auto max-w-xl pt-4">
            <button
              type="button"
              onClick={() => goTab(returnTab)}
              className="mb-3 inline-flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2.5 font-semibold shadow-sm"
            >
              <IconArrowLeft size={18} /> {t.back}
            </button>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-bold">{result.dressName}</h2>
              {result.isSample && (
                <span className="rounded-full bg-[var(--gold)] px-3 py-1 text-sm font-bold text-white">
                  {t.demoResult}
                </span>
              )}
            </div>
            <div className="mb-3">
              <FramingToggle
                value={result.framing}
                onChange={(f) => setResult({ ...result, framing: f })}
                label={t.viewFraming}
                t={t}
              />
            </div>
            <BeforeAfterSlider beforeSrc={result.beforeSrc} afterSrc={result.afterSrc} framing={result.framing} t={t} />
            <p className="mt-2 text-center text-sm text-[var(--dim)]">{t.sliderHint}</p>

            <SizeDisclaimer t={t} />

            {resultCategory != null && resultCategory !== "accessories" && (
              resultSuggestionReady && savedMeasurements ? (
                <SizeSuggestionCard
                  category={resultCategory}
                  measurements={savedMeasurements}
                  lang={lang}
                  t={t}
                />
              ) : showSizeFormOnResult ? (
                <section aria-label={t.sizeTitle} className="mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm sm:p-5">
                  <h3 className="mb-1 flex items-center gap-2 text-xl font-bold">
                    <span className="text-[var(--brand-blue)]"><IconRuler /></span>
                    {t.sizeTitle}
                  </h3>
                  <p className="mb-4 text-sm text-[var(--dim)]">{t.sizeSub}</p>
                  <SizeForm
                    lang={lang}
                    t={t}
                    initialCategory={resultCategory}
                    initialMeasurements={savedMeasurements}
                    canSave={!!defaultModel}
                    saving={savingMeasurements}
                    onSave={(m) => void saveMeasurements(m)}
                  />
                </section>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSizeFormOnResult(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-4 py-4 text-lg font-bold text-[var(--brand-blue)] shadow-sm"
                >
                  <IconRuler /> {t.sizeAddMeasurements}
                </button>
              )
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void downloadResult()}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue)] px-4 py-4 text-lg font-bold text-white"
              >
                <IconDownload /> {t.download}
              </button>
              <button
                type="button"
                onClick={() => void shareResult()}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-green)] px-4 py-4 text-lg font-bold text-[#06281a]"
              >
                <IconShare /> {t.share}
              </button>
            </div>
            <button
              type="button"
              onClick={() => goTab("home")}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-4 py-4 text-lg font-bold shadow-sm"
            >
              <IconSparkles /> {t.tryAnother}
            </button>
          </div>
        )}

        {screen === "error" && errorInfo && (
          <div className="mx-auto max-w-xl pt-10 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--danger)] shadow-sm">
              <IconRefresh size={36} />
            </div>
            <h2 className="mb-3 text-2xl font-bold">{t.tryFailed}</h2>
            <p className="mx-auto mb-6 max-w-md text-base text-[var(--dim)]">{errorInfo.message}</p>
            <div className="grid gap-3">
              {errorInfo.errorCode === "need_model" && (
                <button
                  type="button"
                  onClick={() => goTab("model")}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue)] px-6 py-4 text-lg font-bold text-white"
                >
                  <IconUser /> {t.goModel}
                </button>
              )}
              {(errorInfo.errorCode === "no_key" ||
                errorInfo.errorCode === "bad_key" ||
                errorInfo.errorCode === "no_credits") && (
                <button
                  type="button"
                  onClick={() => goTab("settings")}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue)] px-6 py-4 text-lg font-bold text-white"
                >
                  <IconKey /> {t.goSettings}
                </button>
              )}
              {lastRequestRef.current &&
                errorInfo.errorCode !== "no_key" &&
                errorInfo.errorCode !== "need_model" && !["timeout","network","interrupted","failed"].includes(errorInfo.errorCode) && (
                  <button
                    type="button"
                    onClick={() => {
                      const req = lastRequestRef.current;
                      if (req) startTryOn(req);
                    }}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-green)] px-6 py-4 text-lg font-bold text-[#06281a]"
                  >
                    <IconRefresh /> {t.retry}
                  </button>
                )}
              <button
                type="button"
                onClick={() => goTab("home")}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-6 py-4 text-lg font-bold shadow-sm"
              >
                <IconHome /> {t.goHome}
              </button>
            </div>
          </div>
        )}

        {(screen === "home" || screen === "model" || screen === "history" || screen === "settings") && (
          <footer className="mt-12 flex items-center justify-center gap-2 pb-2 text-sm text-[var(--dim)]">
            <Logo size={22} />
            <span>
              Built by <span className="font-semibold text-[var(--text)]">e-trust.online</span>
            </span>
          </footer>
        )}
      </main>

      {pendingLiveRequest && (
        <PrivacyConsentModal
          t={t}
          onContinue={confirmLivePrivacy}
          onCancel={() => setPendingLiveRequest(null)}
        />
      )}

      {notice && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl bg-[var(--ink)] px-4 py-3.5 text-center font-medium text-white shadow-xl"
        >
          {notice}
        </div>
      )}

      <nav
        aria-label={t.mainMenu}
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {navItems.map((item) => (
            <button
              key={item.tab}
              type="button"
              aria-current={activeTab === item.tab ? "page" : undefined}
              onClick={() => goTab(item.tab)}
              className={`flex flex-col items-center gap-0.5 px-2 py-2.5 text-sm font-semibold ${
                activeTab === item.tab ? "text-[var(--brand-blue)]" : "text-[var(--dim)]"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      <input
        ref={homePhotoInputRef}
        type="file"
        accept="image/*"
        aria-label={t.chooseOwnPhoto}
        className="hidden"
        onChange={onModelInput(true)}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        aria-label={t.chooseGallery}
        className="hidden"
        onChange={onModelInput(false)}
      />
      {cameraOpen && <Camera lang={lang} onClose={()=>setCameraOpen(false)} onPhoto={f=>{setCameraOpen(false);void handleModelFile(f,false);}}/>}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={t.takeCamera}
        className="hidden"
        onChange={onModelInput(false)}
      />
      <input
        ref={dressInputRef}
        type="file"
        accept="image/*"
        aria-label={t.chooseDress}
        className="hidden"
        onChange={(e) => void onDressFile(e)}
      />
    </div>
  );
}
