// Demo catalog — the single source of truth for every clothing type.
//
// Exactly ONE demo sample per dress type (33 types, 33 demos), grouped:
// Girls 10, Boys 10, Kids 7, Newborn 5, Accessories 1 (sunglasses).
// Each entry carries everything the UI needs for that type: category,
// Bangla + English type label, framing default, which demo model wears
// it, the Fashn garment category for live generation, and the demo item
// itself (key, Bangla + English name, full image + grid thumbnail).
// There is no fallback to another garment's demo anywhere: a type always
// shows its own demo, and its sample try-on always runs on its own model.
// No prices anywhere — shops add their own when this is sold to them.
//
// Full images (1120x2240) load only on the stage/result; catalog grids
// use the small thumbnails in assets/thumbs/ (~10KB each) with lazy
// loading, so the home page stays light on slow connections.

import type { CategoryId, Framing, Lang } from "./types";

import modelBefore from "./assets/model-before.webp";
import modelManBefore from "./assets/model-man-before.webp";
import modelKidBefore from "./assets/model-kid-before.webp";
import modelKidBoyBefore from "./assets/model-kid-boy-before.webp";
import modelBabyBefore from "./assets/model-baby-before.webp";
import tryonPurple from "./assets/tryon-purple.webp";
import tryonSalwarKameez from "./assets/tryon-salwar-kameez.webp";
import tryonLehenga from "./assets/tryon-lehenga.webp";
import tryonAbaya from "./assets/tryon-abaya.webp";
import tryonKurti from "./assets/tryon-kurti.webp";
import tryonGown from "./assets/tryon-gown.webp";
import tryonWesternDress from "./assets/tryon-western-dress.webp";
import tryonTops from "./assets/tryon-tops.webp";
import tryonSkirt from "./assets/tryon-skirt.webp";
import tryonThreePiece from "./assets/tryon-three-piece.webp";
import tryonManPanjabi from "./assets/tryon-man-panjabi.webp";
import tryonManKurta from "./assets/tryon-man-kurta.webp";
import tryonManSherwani from "./assets/tryon-man-sherwani.webp";
import tryonManShirt from "./assets/tryon-man-shirt.webp";
import tryonManTshirt from "./assets/tryon-man-tshirt.webp";
import tryonManPolo from "./assets/tryon-man-polo.webp";
import tryonManJacket from "./assets/tryon-man-jacket.webp";
import tryonManSuit from "./assets/tryon-man-suit.webp";
import tryonManFatua from "./assets/tryon-man-fatua.webp";
import tryonManTrousers from "./assets/tryon-man-trousers.webp";
import tryonKidFrock from "./assets/tryon-kid-frock.webp";
import tryonKidPanjabi from "./assets/tryon-kid-panjabi.webp";
import tryonKidLehenga from "./assets/tryon-kid-lehenga.webp";
import tryonKidSalwar from "./assets/tryon-kid-salwar.webp";
import tryonKidShirt from "./assets/tryon-kid-shirt.webp";
import tryonKidTshirt from "./assets/tryon-kid-tshirt.webp";
import tryonKidPartyDress from "./assets/tryon-kid-party-dress.webp";
import tryonBabyRomper from "./assets/tryon-baby-romper.webp";
import tryonBabyOnesie from "./assets/tryon-baby-onesie.webp";
import tryonBabyFrock from "./assets/tryon-baby-frock.webp";
import tryonBabyPanjabi from "./assets/tryon-baby-panjabi.webp";
import tryonBabyWinter from "./assets/tryon-baby-winter.webp";
import tryonSunglasses from "./assets/tryon-sunglasses.webp";

import modelBeforeThumb from "./assets/thumbs/model-before.webp";
import tryonPurpleThumb from "./assets/thumbs/tryon-purple.webp";
import tryonSalwarKameezThumb from "./assets/thumbs/tryon-salwar-kameez.webp";
import tryonLehengaThumb from "./assets/thumbs/tryon-lehenga.webp";
import tryonAbayaThumb from "./assets/thumbs/tryon-abaya.webp";
import tryonKurtiThumb from "./assets/thumbs/tryon-kurti.webp";
import tryonGownThumb from "./assets/thumbs/tryon-gown.webp";
import tryonWesternDressThumb from "./assets/thumbs/tryon-western-dress.webp";
import tryonTopsThumb from "./assets/thumbs/tryon-tops.webp";
import tryonSkirtThumb from "./assets/thumbs/tryon-skirt.webp";
import tryonThreePieceThumb from "./assets/thumbs/tryon-three-piece.webp";
import tryonManPanjabiThumb from "./assets/thumbs/tryon-man-panjabi.webp";
import tryonManKurtaThumb from "./assets/thumbs/tryon-man-kurta.webp";
import tryonManSherwaniThumb from "./assets/thumbs/tryon-man-sherwani.webp";
import tryonManShirtThumb from "./assets/thumbs/tryon-man-shirt.webp";
import tryonManTshirtThumb from "./assets/thumbs/tryon-man-tshirt.webp";
import tryonManPoloThumb from "./assets/thumbs/tryon-man-polo.webp";
import tryonManJacketThumb from "./assets/thumbs/tryon-man-jacket.webp";
import tryonManSuitThumb from "./assets/thumbs/tryon-man-suit.webp";
import tryonManFatuaThumb from "./assets/thumbs/tryon-man-fatua.webp";
import tryonManTrousersThumb from "./assets/thumbs/tryon-man-trousers.webp";
import tryonKidFrockThumb from "./assets/thumbs/tryon-kid-frock.webp";
import tryonKidPanjabiThumb from "./assets/thumbs/tryon-kid-panjabi.webp";
import tryonKidLehengaThumb from "./assets/thumbs/tryon-kid-lehenga.webp";
import tryonKidSalwarThumb from "./assets/thumbs/tryon-kid-salwar.webp";
import tryonKidShirtThumb from "./assets/thumbs/tryon-kid-shirt.webp";
import tryonKidTshirtThumb from "./assets/thumbs/tryon-kid-tshirt.webp";
import tryonKidPartyDressThumb from "./assets/thumbs/tryon-kid-party-dress.webp";
import tryonBabyRomperThumb from "./assets/thumbs/tryon-baby-romper.webp";
import tryonBabyOnesieThumb from "./assets/thumbs/tryon-baby-onesie.webp";
import tryonBabyFrockThumb from "./assets/thumbs/tryon-baby-frock.webp";
import tryonBabyPanjabiThumb from "./assets/thumbs/tryon-baby-panjabi.webp";
import tryonBabyWinterThumb from "./assets/thumbs/tryon-baby-winter.webp";
import tryonSunglassesThumb from "./assets/thumbs/tryon-sunglasses.webp";

// Demo models: girls → demo girl, boys → demo boy, kids girl types → demo
// kid girl, kids boy types → demo kid boy, newborn → demo baby, and
// sunglasses → demo man (face framing). A saved own photo replaces the
// demo model in every category.
export type DemoModelId = "women" | "men" | "kids-girl" | "kids-boy" | "newborn";

export const DEMO_MODEL_IMAGES: Record<DemoModelId, string> = {
  women: modelBefore,
  men: modelManBefore,
  "kids-girl": modelKidBefore,
  "kids-boy": modelKidBoyBefore,
  newborn: modelBabyBefore,
};

// Small demo-girl thumbnail for loading/empty states.
export const DEMO_MODEL_THUMB = modelBeforeThumb;

export const CATEGORY_ORDER: CategoryId[] = ["women", "men", "kids", "newborn", "accessories"];

export const CATEGORY_LABELS: Record<CategoryId, Record<Lang, string>> = {
  women: { bn: "মেয়ে", en: "Girls" },
  men: { bn: "ছেলে", en: "Boys" },
  kids: { bn: "বাচ্চা", en: "Kids" },
  newborn: { bn: "নবজাতক", en: "Newborn" },
  accessories: { bn: "অ্যাক্সেসরিজ", en: "Accessories" },
};

// Demo item keys, stored on sample history rows. The server action
// recordSampleTryOn accepts exactly these keys.
export type DressKey =
  // Girls
  | "purple"
  | "salwar-kameez"
  | "lehenga"
  | "abaya"
  | "kurti"
  | "gown"
  | "western-dress"
  | "tops"
  | "skirt"
  | "three-piece"
  // Boys
  | "panjabi"
  | "man-kurta"
  | "man-sherwani"
  | "man-shirt"
  | "man-tshirt"
  | "man-polo"
  | "man-jacket"
  | "man-suit"
  | "man-fatua"
  | "man-trousers"
  // Kids
  | "kid-frock"
  | "kid-panjabi"
  | "kid-lehenga"
  | "kid-salwar"
  | "kid-shirt"
  | "kid-tshirt"
  | "kid-party-dress"
  // Newborn
  | "baby-romper"
  | "baby-onesie"
  | "baby-frock"
  | "baby-panjabi"
  | "baby-winter"
  // Accessories
  | "sunglasses";

// Fashn.ai garment category for live generation (tryon-v1.6). "auto"
// lets Fashn detect; explicit values stop tops/bottoms being swapped
// onto the wrong half of the body.
export type FashnCategory = "auto" | "tops" | "bottoms" | "one-pieces";

export type GarmentTypeDef = {
  id: string;
  category: CategoryId;
  label: Record<Lang, string>;
  framing: Framing;
  demoModel: DemoModelId;
  fashnCategory: FashnCategory;
  demo: { key: DressKey; name: Record<Lang, string>; img: string; thumb: string };
};

const gt = (
  category: CategoryId,
  id: string,
  labelBn: string,
  labelEn: string,
  framing: Framing,
  demoModel: DemoModelId,
  fashnCategory: FashnCategory,
  demoKey: DressKey,
  demoNameBn: string,
  demoNameEn: string,
  demoImg: string,
  demoThumb: string,
): GarmentTypeDef => ({
  id,
  category,
  label: { bn: labelBn, en: labelEn },
  framing,
  demoModel,
  fashnCategory,
  demo: {
    key: demoKey,
    name: { bn: demoNameBn, en: demoNameEn },
    img: demoImg,
    thumb: demoThumb,
  },
});

// Long garments judged head-to-feet default to full body; short tops to
// half body; kids and newborn are always full body.
export const GARMENT_TYPES: GarmentTypeDef[] = [
  // ---- Girls (10) — demo girl ----
  gt("women", "saree", "শাড়ি", "Saree", "full", "women", "one-pieces", "purple", "বেগুনি সিল্ক শাড়ি", "Purple Silk Saree", tryonPurple, tryonPurpleThumb),
  gt("women", "salwar-kameez", "সালোয়ার কামিজ", "Salwar Kameez", "full", "women", "one-pieces", "salwar-kameez", "সবুজ সালোয়ার কামিজ", "Emerald Salwar Kameez", tryonSalwarKameez, tryonSalwarKameezThumb),
  gt("women", "lehenga", "লেহেঙ্গা", "Lehenga", "full", "women", "one-pieces", "lehenga", "নীল ব্রাইডাল লেহেঙ্গা", "Royal Blue Lehenga", tryonLehenga, tryonLehengaThumb),
  gt("women", "abaya", "আবায়া", "Abaya", "full", "women", "one-pieces", "abaya", "কালো আবায়া", "Black Abaya", tryonAbaya, tryonAbayaThumb),
  gt("women", "kurti", "কুর্তি", "Kurti", "full", "women", "tops", "kurti", "হলুদ কুর্তি", "Yellow Kurti", tryonKurti, tryonKurtiThumb),
  gt("women", "gown", "গাউন", "Gown", "full", "women", "one-pieces", "gown", "মেরুন গাউন", "Maroon Gown", tryonGown, tryonGownThumb),
  gt("women", "western-dress", "ওয়েস্টার্ন ড্রেস", "Western Dress", "full", "women", "one-pieces", "western-dress", "ফ্লোরাল ওয়েস্টার্ন ড্রেস", "Floral Western Dress", tryonWesternDress, tryonWesternDressThumb),
  gt("women", "tops", "টপস", "Tops", "half", "women", "tops", "tops", "ফ্লোরাল টপস", "Floral Tops", tryonTops, tryonTopsThumb),
  gt("women", "skirt", "স্কার্ট", "Skirt", "full", "women", "bottoms", "skirt", "টিল লং স্কার্ট", "Teal Long Skirt", tryonSkirt, tryonSkirtThumb),
  gt("women", "three-piece", "থ্রি-পিস", "Three Piece", "full", "women", "one-pieces", "three-piece", "গোলাপি থ্রি-পিস", "Pink Three Piece", tryonThreePiece, tryonThreePieceThumb),
  // ---- Boys (10) — demo boy ----
  gt("men", "panjabi", "পাঞ্জাবি", "Panjabi", "full", "men", "one-pieces", "panjabi", "মেরুন পাঞ্জাবি", "Maroon Panjabi", tryonManPanjabi, tryonManPanjabiThumb),
  gt("men", "kurta", "কুর্তা", "Kurta", "full", "men", "tops", "man-kurta", "ক্রিম কুর্তা", "Cream Kurta", tryonManKurta, tryonManKurtaThumb),
  gt("men", "sherwani", "শেরওয়ানি", "Sherwani", "full", "men", "one-pieces", "man-sherwani", "নেভি শেরওয়ানি", "Navy Sherwani", tryonManSherwani, tryonManSherwaniThumb),
  gt("men", "shirt", "শার্ট", "Shirt", "half", "men", "tops", "man-shirt", "নেভি ফরমাল শার্ট", "Navy Formal Shirt", tryonManShirt, tryonManShirtThumb),
  gt("men", "men-tshirt", "টি-শার্ট", "T-Shirt", "half", "men", "tops", "man-tshirt", "কালো টি-শার্ট", "Black T-Shirt", tryonManTshirt, tryonManTshirtThumb),
  gt("men", "polo", "পোলো", "Polo", "half", "men", "tops", "man-polo", "নেভি পোলো", "Navy Polo", tryonManPolo, tryonManPoloThumb),
  gt("men", "jacket", "জ্যাকেট", "Jacket", "half", "men", "tops", "man-jacket", "বাদামি জ্যাকেট", "Brown Jacket", tryonManJacket, tryonManJacketThumb),
  gt("men", "blazer-suit", "ব্লেজার / স্যুট", "Blazer / Suit", "half", "men", "tops", "man-suit", "নেভি স্যুট", "Navy Suit", tryonManSuit, tryonManSuitThumb),
  gt("men", "fatua", "ফতুয়া", "Fatua", "half", "men", "tops", "man-fatua", "হালকা নীল ফতুয়া", "Light Blue Fatua", tryonManFatua, tryonManFatuaThumb),
  gt("men", "trousers", "প্যান্ট", "Trousers", "full", "men", "bottoms", "man-trousers", "ধূসর প্যান্ট", "Grey Trousers", tryonManTrousers, tryonManTrousersThumb),
  // ---- Kids (7) — girl types on demo kid girl, boy types on demo kid boy ----
  gt("kids", "frock", "ফ্রক", "Frock", "full", "kids-girl", "one-pieces", "kid-frock", "গোলাপি ফ্রক", "Pink Frock", tryonKidFrock, tryonKidFrockThumb),
  gt("kids", "kids-panjabi", "বাচ্চাদের পাঞ্জাবি", "Kids Panjabi", "full", "kids-boy", "one-pieces", "kid-panjabi", "সবুজ পাঞ্জাবি", "Green Kids Panjabi", tryonKidPanjabi, tryonKidPanjabiThumb),
  gt("kids", "kids-lehenga", "বাচ্চাদের লেহেঙ্গা", "Kids Lehenga", "full", "kids-girl", "one-pieces", "kid-lehenga", "রঙিন লেহেঙ্গা", "Colourful Kids Lehenga", tryonKidLehenga, tryonKidLehengaThumb),
  gt("kids", "kids-salwar", "বাচ্চাদের সালোয়ার কামিজ", "Kids Salwar Kameez", "full", "kids-girl", "one-pieces", "kid-salwar", "কমলা সালোয়ার কামিজ", "Orange Kids Salwar Kameez", tryonKidSalwar, tryonKidSalwarThumb),
  gt("kids", "kids-shirt", "শার্ট", "Shirt", "full", "kids-boy", "tops", "kid-shirt", "হালকা নীল শার্ট", "Light Blue Kids Shirt", tryonKidShirt, tryonKidShirtThumb),
  gt("kids", "kids-tshirt", "টি-শার্ট", "T-Shirt", "full", "kids-boy", "tops", "kid-tshirt", "প্রিন্টেড টি-শার্ট", "Printed Kids T-Shirt", tryonKidTshirt, tryonKidTshirtThumb),
  gt("kids", "party-dress", "পার্টি ড্রেস", "Party Dress", "full", "kids-girl", "one-pieces", "kid-party-dress", "নেভি পার্টি ড্রেস", "Navy Party Dress", tryonKidPartyDress, tryonKidPartyDressThumb),
  // ---- Newborn (5) — demo baby ----
  gt("newborn", "baby-romper", "বেবি রম্পার", "Baby Romper", "full", "newborn", "one-pieces", "baby-romper", "প্রিন্টেড রম্পার", "Printed Baby Romper", tryonBabyRomper, tryonBabyRomperThumb),
  gt("newborn", "onesie", "ওয়ানসি", "Onesie", "full", "newborn", "one-pieces", "baby-onesie", "আকাশি তারা-প্রিন্ট ওয়ানসি", "Sky-Blue Star Onesie", tryonBabyOnesie, tryonBabyOnesieThumb),
  gt("newborn", "baby-frock", "বেবি ফ্রক", "Baby Frock", "full", "newborn", "one-pieces", "baby-frock", "সাদা বেবি ফ্রক", "White Baby Frock", tryonBabyFrock, tryonBabyFrockThumb),
  gt("newborn", "baby-panjabi-set", "বেবি পাঞ্জাবি সেট", "Baby Panjabi Set", "full", "newborn", "one-pieces", "baby-panjabi", "সাদা পাঞ্জাবি সেট", "White Baby Panjabi Set", tryonBabyPanjabi, tryonBabyPanjabiThumb),
  gt("newborn", "winter-set", "শীতের সেট", "Winter Set", "full", "newborn", "one-pieces", "baby-winter", "ক্রিম শীতের সেট", "Cream Winter Set", tryonBabyWinter, tryonBabyWinterThumb),
  // ---- Accessories (1) — sunglasses on the demo man, face framing ----
  gt("accessories", "sunglasses", "সানগ্লাস", "Sunglasses", "half", "men", "auto", "sunglasses", "কালো ওয়েফেয়ারার সানগ্লাস", "Black Wayfarer Sunglasses", tryonSunglasses, tryonSunglassesThumb),
];

export const typesInCategory = (category: CategoryId): GarmentTypeDef[] =>
  GARMENT_TYPES.filter((g) => g.category === category);

export const garmentTypeById = (id: string): GarmentTypeDef | undefined =>
  GARMENT_TYPES.find((g) => g.id === id);

// Sample history rows saved before the one-demo-per-type catalog used
// "red"/"green" saree keys; those dresses are gone, so old rows resolve
// to the saree type (same garment) instead of a broken image.
const LEGACY_DEMO_TYPE_IDS: Record<string, string> = { red: "saree", green: "saree" };

export const demoTypeForHistoryKey = (dressKey: string | null): GarmentTypeDef | undefined => {
  if (!dressKey) return undefined;
  return (
    GARMENT_TYPES.find((g) => g.demo.key === dressKey) ??
    garmentTypeById(LEGACY_DEMO_TYPE_IDS[dressKey] ?? "")
  );
};
