/**
 * DEVELOPMENT DEMO DATA — never imported in production (see data/index.ts).
 * Facilities, names and reviews here are invented.
 */
import type {
  AmenityId,
  BadgeId,
  FacilitySummary,
  LocaleText,
  OpeningHoursDay,
  Pitch,
  PitchImage,
  Review,
} from "../../domain/types";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

function hours(open: string, close: string, closedDays: number[] = []): OpeningHoursDay[] {
  return ALL_DAYS.map((day) => ({ day, closed: closedDays.includes(day), open, close }));
}

function images(slug: string, alt: LocaleText, locale: "en" = "en"): PitchImage[] {
  return [1, 2, 3].map((n) => ({ url: `/demo/pitches/${slug}-${n}.svg`, alt: alt[locale] }));
}

const COMMON_RULES: LocaleText[] = [
  {
    fr: "Arrivez 10 minutes avant le coup d'envoi.",
    ar: "يرجى الحضور قبل 10 دقائق من بداية المباراة.",
    en: "Arrive 10 minutes before kick-off.",
  },
  {
    fr: "Crampons moulés ou chaussures de salle uniquement (pas de crampons métalliques).",
    ar: "يُسمح فقط بالأحذية ذات النعل المطاطي أو أحذية القاعات (دون مسامير معدنية).",
    en: "Moulded studs or indoor shoes only (no metal studs).",
  },
  {
    fr: "Maximum 10 joueurs sur le terrain.",
    ar: "الحد الأقصى 10 لاعبين في الملعب.",
    en: "Maximum 10 players on the pitch.",
  },
];

interface FacilitySeed {
  id: string;
  slug: string;
  name: string;
  approvalStatus: FacilitySummary["approvalStatus"];
  neighbourhoodId: string;
  address: string;
  latitude: number;
  longitude: number;
  rating: [number, number];
  badges: BadgeId[];
  phone: string | null;
  description: LocaleText;
}

const facilitySeeds: FacilitySeed[] = [
  {
    id: "fac-anfa",
    slug: "anfa-arena",
    name: "Anfa Arena",
    approvalStatus: "approved",
    neighbourhoodId: "anfa",
    address: "Rue des Lauriers, Anfa, Casablanca",
    latitude: 33.5921,
    longitude: -7.6372,
    rating: [4.7, 89],
    badges: ["verified_facility", "photos_verified", "inspected", "online_payment", "free_cancellation"],
    phone: null,
    description: {
      fr: "Deux terrains de foot à 5 éclairés, vestiaires neufs et café sur place, au cœur d'Anfa.",
      ar: "ملعبان لكرة القدم بخمسة لاعبين مجهزان بالإنارة، مع غرف تبديل جديدة ومقهى في قلب أنفا.",
      en: "Two floodlit 5-a-side pitches with new changing rooms and an on-site café in the heart of Anfa.",
    },
  },
  {
    id: "fac-maarif",
    slug: "maarif-five-club",
    name: "Maarif Five Club",
    approvalStatus: "approved",
    neighbourhoodId: "maarif",
    address: "Rue Mustapha El Maani, Maârif, Casablanca",
    latitude: 33.5841,
    longitude: -7.6302,
    rating: [4.4, 63],
    badges: ["verified_facility", "photos_verified", "pay_at_facility", "online_payment"],
    phone: null,
    description: {
      fr: "Un club de quartier convivial, pratique pour jouer après le travail.",
      ar: "نادٍ حيّ ودود، مناسب للعب بعد الخروج من العمل.",
      en: "A friendly neighbourhood club, ideal for an after-work game.",
    },
  },
  {
    id: "fac-sidi-maarouf",
    slug: "sidi-maarouf-soccer-park",
    name: "Sidi Maarouf Soccer Park",
    approvalStatus: "approved",
    neighbourhoodId: "sidi-maarouf",
    address: "Technopark, Sidi Maârouf, Casablanca",
    latitude: 33.5365,
    longitude: -7.6471,
    rating: [4.5, 112],
    badges: ["verified_facility", "inspected", "online_payment", "pay_at_facility", "free_cancellation"],
    phone: null,
    description: {
      fr: "Grand parking, gazon synthétique récent et ambiance idéale pour les matchs entre collègues.",
      ar: "موقف سيارات واسع وعشب اصطناعي حديث وأجواء مثالية لمباريات الزملاء.",
      en: "Large car park, recent synthetic turf and a great atmosphere for matches between colleagues.",
    },
  },
  {
    id: "fac-corniche",
    slug: "corniche-foot-club",
    name: "Corniche Foot Club",
    approvalStatus: "approved",
    neighbourhoodId: "ain-diab",
    address: "Boulevard de la Corniche, Aïn Diab, Casablanca",
    latitude: 33.5949,
    longitude: -7.6712,
    rating: [4.8, 41],
    badges: ["verified_facility", "photos_verified", "inspected", "online_payment", "free_cancellation"],
    phone: null,
    description: {
      fr: "Jouez les pieds dans la brise de l'Atlantique : terrain premium à deux pas de la Corniche.",
      ar: "العب مع نسيم الأطلسي: ملعب مميّز على بعد خطوات من الكورنيش.",
      en: "Play in the Atlantic breeze: a premium pitch steps from the Corniche.",
    },
  },
  {
    id: "fac-californie",
    slug: "californie-goal-house",
    name: "Californie Goal House",
    approvalStatus: "approved",
    neighbourhoodId: "californie",
    address: "Route de Bouskoura, Californie, Casablanca",
    latitude: 33.5489,
    longitude: -7.6342,
    rating: [4.2, 37],
    badges: ["verified_facility", "pay_at_facility", "online_payment"],
    phone: null,
    description: {
      fr: "Terrain accessible avec casiers et vestiaires, parfait pour les groupes d'amis.",
      ar: "ملعب في المتناول مع خزائن وغرف تبديل، مثالي لمجموعات الأصدقاء.",
      en: "An accessible pitch with lockers and changing rooms, perfect for groups of friends.",
    },
  },
  {
    id: "fac-bouskoura",
    slug: "bouskoura-green",
    name: "Bouskoura Green",
    approvalStatus: "approved",
    neighbourhoodId: "bouskoura",
    address: "Route de Bouskoura, Bouskoura",
    latitude: 33.4512,
    longitude: -7.6489,
    rating: [4.6, 28],
    badges: ["verified_facility", "photos_verified", "online_payment", "pay_at_facility"],
    phone: null,
    description: {
      fr: "Un espace calme en périphérie, idéal pour des matchs en famille ou entre voisins.",
      ar: "فضاء هادئ في الضواحي، مناسب للمباريات العائلية أو بين الجيران.",
      en: "A quiet spot on the outskirts, great for family or neighbourhood games.",
    },
  },
  {
    // Deliberately NOT approved: must never appear publicly.
    id: "fac-ain-sebaa",
    slug: "ain-sebaa-yard",
    name: "Ain Sebaa Yard (pending approval)",
    approvalStatus: "pending",
    neighbourhoodId: "ain-sebaa",
    address: "Ain Sebaa, Casablanca",
    latitude: 33.6052,
    longitude: -7.5311,
    rating: [0, 0],
    badges: [],
    phone: null,
    description: { fr: "Non approuvé.", ar: "غير معتمد.", en: "Not approved." },
  },
];

export const facilities: FacilitySummary[] = facilitySeeds.map((f) => ({
  id: f.id,
  slug: f.slug,
  name: f.name,
  approvalStatus: f.approvalStatus,
  cityId: "casablanca",
  neighbourhoodId: f.neighbourhoodId,
  address: f.address,
  latitude: f.latitude,
  longitude: f.longitude,
  ratingAverage: f.rating[1] > 0 ? f.rating[0] : null,
  ratingCount: f.rating[1],
  badges: f.badges,
  publicPhone: f.phone,
  description: f.description,
}));

const facilityById = (id: string) => {
  const f = facilities.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown demo facility ${id}`);
  return f;
};

const SURFACE_3G: LocaleText = {
  fr: "Gazon synthétique 3G",
  ar: "عشب اصطناعي من الجيل الثالث",
  en: "3G synthetic turf",
};
const SURFACE_4G: LocaleText = {
  fr: "Gazon synthétique 4G",
  ar: "عشب اصطناعي من الجيل الرابع",
  en: "4G synthetic turf",
};

interface PitchSeed {
  slug: string;
  name: string;
  facilityId: string;
  price: number;
  size: [number, number];
  surface: LocaleText;
  amenities: AmenityId[];
  rating: [number, number];
  open: string;
  close: string;
  closedDays?: number[];
  description: LocaleText;
}

const pitchSeeds: PitchSeed[] = [
  {
    slug: "anfa-arena-pitch-1",
    name: "Pitch 1 — Atlas",
    facilityId: "fac-anfa",
    price: 360,
    size: [40, 20],
    surface: SURFACE_4G,
    amenities: ["floodlights", "changing_rooms", "showers", "parking", "cafe", "water", "ball"],
    rating: [4.8, 54],
    open: "09:00",
    close: "23:00",
    description: {
      fr: "Notre terrain phare, éclairage LED et gazon 4G très confortable.",
      ar: "ملعبنا الرئيسي بإنارة LED وعشب من الجيل الرابع مريح جداً.",
      en: "Our flagship pitch with LED lighting and very comfortable 4G turf.",
    },
  },
  {
    slug: "anfa-arena-pitch-2",
    name: "Pitch 2 — Atlantique",
    facilityId: "fac-anfa",
    price: 320,
    size: [38, 19],
    surface: SURFACE_3G,
    amenities: ["floodlights", "changing_rooms", "showers", "parking", "cafe", "water"],
    rating: [4.6, 35],
    open: "09:00",
    close: "23:00",
    description: {
      fr: "Un terrain un peu plus compact, parfait pour les matchs rapides.",
      ar: "ملعب أصغر قليلاً، مثالي للمباريات السريعة.",
      en: "A slightly more compact pitch, perfect for fast-paced games.",
    },
  },
  {
    slug: "maarif-five-pitch-a",
    name: "Terrain A",
    facilityId: "fac-maarif",
    price: 280,
    size: [36, 18],
    surface: SURFACE_3G,
    amenities: ["floodlights", "changing_rooms", "water", "lockers"],
    rating: [4.4, 63],
    open: "10:00",
    close: "00:00",
    description: {
      fr: "Terrain de quartier ouvert tard, idéal en semaine après 20h.",
      ar: "ملعب حيّ مفتوح حتى وقت متأخر، مثالي خلال الأسبوع بعد الثامنة مساءً.",
      en: "A late-opening neighbourhood pitch, ideal on weekdays after 8pm.",
    },
  },
  {
    slug: "sidi-maarouf-park-pitch-1",
    name: "Park 1",
    facilityId: "fac-sidi-maarouf",
    price: 300,
    size: [40, 20],
    surface: SURFACE_4G,
    amenities: ["floodlights", "changing_rooms", "showers", "parking", "water", "first_aid", "bibs"],
    rating: [4.5, 112],
    open: "08:00",
    close: "23:00",
    closedDays: [],
    description: {
      fr: "Notre terrain le plus réservé, avec parking gratuit juste à côté.",
      ar: "ملعبنا الأكثر حجزاً مع موقف سيارات مجاني بجانبه.",
      en: "Our most-booked pitch, with free parking right next to it.",
    },
  },
  {
    slug: "corniche-foot-pitch-1",
    name: "Court Océan",
    facilityId: "fac-corniche",
    price: 420,
    size: [40, 20],
    surface: SURFACE_4G,
    amenities: ["floodlights", "changing_rooms", "showers", "cafe", "wifi", "water", "ball", "bibs"],
    rating: [4.8, 41],
    open: "10:00",
    close: "23:00",
    description: {
      fr: "Gazon premium, vue dégagée et service café inclus.",
      ar: "عشب ممتاز وإطلالة مفتوحة مع خدمة المقهى.",
      en: "Premium turf, open views and café service on site.",
    },
  },
  {
    slug: "californie-goal-house-pitch-1",
    name: "Goal House 1",
    facilityId: "fac-californie",
    price: 250,
    size: [34, 17],
    surface: SURFACE_3G,
    amenities: ["floodlights", "changing_rooms", "lockers", "water"],
    rating: [4.2, 37],
    open: "09:00",
    close: "23:00",
    closedDays: [5],
    description: {
      fr: "Le bon plan pour les petits budgets, sans sacrifier la qualité.",
      ar: "الخيار المناسب للميزانيات الصغيرة دون التضحية بالجودة.",
      en: "A great pick for smaller budgets without sacrificing quality.",
    },
  },
  {
    slug: "bouskoura-green-pitch-1",
    name: "Green Court",
    facilityId: "fac-bouskoura",
    price: 240,
    size: [38, 19],
    surface: SURFACE_3G,
    amenities: ["parking", "changing_rooms", "water", "first_aid"],
    rating: [4.6, 28],
    open: "10:00",
    close: "22:00",
    description: {
      fr: "Un terrain spacieux entouré de verdure, avec grand parking.",
      ar: "ملعب واسع تحيط به الخضرة مع موقف سيارات كبير.",
      en: "A spacious pitch surrounded by greenery, with a big car park.",
    },
  },
  {
    slug: "ain-sebaa-yard-pitch-1",
    name: "Yard 1",
    facilityId: "fac-ain-sebaa",
    price: 200,
    size: [34, 17],
    surface: SURFACE_3G,
    amenities: ["floodlights"],
    rating: [0, 0],
    open: "10:00",
    close: "22:00",
    description: { fr: "Non approuvé.", ar: "غير معتمد.", en: "Not approved." },
  },
];

/** All pitches, including those of unapproved facilities (the repository filters them out). */
export const allPitches: Pitch[] = pitchSeeds.map((p) => ({
  id: `pit-${p.slug}`,
  slug: p.slug,
  name: p.name,
  facility: facilityById(p.facilityId),
  images: images(p.slug, { fr: p.name, ar: p.name, en: p.name }),
  amenities: p.amenities,
  dimensions: { lengthM: p.size[0], widthM: p.size[1] },
  surface: p.surface,
  openingHours: hours(p.open, p.close, p.closedDays),
  pricePerHour: p.price,
  ratingAverage: p.rating[1] > 0 ? p.rating[0] : null,
  ratingCount: p.rating[1],
  description: p.description,
  bookingRules: { minNoticeMinutes: 60, maxAdvanceDays: 14, notes: COMMON_RULES },
}));

/** Reviews written by other (invented) customers. */
export const seedReviews: Review[] = [
  {
    id: "rev-1",
    authorName: "Mehdi",
    pitchId: "pit-anfa-arena-pitch-1",
    pitchSlug: "anfa-arena-pitch-1",
    pitchName: "Pitch 1 — Atlas",
    facilityName: "Anfa Arena",
    pitchRating: 5,
    facilityRating: 5,
    comment: "Terrain impeccable, éclairage parfait. On a réservé en deux minutes.",
    photos: [],
    createdAt: "2026-11-02T20:10:00+01:00",
    updatedAt: "2026-11-02T20:10:00+01:00",
    neighbourhoodId: "anfa",
  },
  {
    id: "rev-2",
    authorName: "Salma",
    pitchId: "pit-anfa-arena-pitch-1",
    pitchSlug: "anfa-arena-pitch-1",
    pitchName: "Pitch 1 — Atlas",
    facilityName: "Anfa Arena",
    pitchRating: 5,
    facilityRating: 4,
    comment: "Great turf and friendly staff. Changing rooms were spotless.",
    photos: [],
    createdAt: "2026-10-18T19:30:00+01:00",
    updatedAt: "2026-10-18T19:30:00+01:00",
    neighbourhoodId: "anfa",
  },
  {
    id: "rev-3",
    authorName: "Yasser",
    pitchId: "pit-maarif-five-pitch-a",
    pitchSlug: "maarif-five-pitch-a",
    pitchName: "Terrain A",
    facilityName: "Maarif Five Club",
    pitchRating: 4,
    facilityRating: 4,
    comment: "Le terrain était exactement comme sur les photos. Simple et rapide.",
    photos: [],
    createdAt: "2026-11-10T22:05:00+01:00",
    updatedAt: "2026-11-10T22:05:00+01:00",
    neighbourhoodId: "maarif",
  },
  {
    id: "rev-4",
    authorName: "Hamza",
    pitchId: "pit-sidi-maarouf-park-pitch-1",
    pitchSlug: "sidi-maarouf-park-pitch-1",
    pitchName: "Park 1",
    facilityName: "Sidi Maarouf Soccer Park",
    pitchRating: 5,
    facilityRating: 5,
    comment: "ملعب ممتاز وموقف السيارات واسع. سنحجز مرة أخرى بالتأكيد.",
    photos: [],
    createdAt: "2026-11-21T21:15:00+01:00",
    updatedAt: "2026-11-21T21:15:00+01:00",
    neighbourhoodId: "sidi-maarouf",
  },
  {
    id: "rev-5",
    authorName: "Ayoub",
    pitchId: "pit-corniche-foot-pitch-1",
    pitchSlug: "corniche-foot-pitch-1",
    pitchName: "Court Océan",
    facilityName: "Corniche Foot Club",
    pitchRating: 5,
    facilityRating: 5,
    comment: "Une ambiance incroyable près de la Corniche. Un peu cher, mais ça vaut le coup.",
    photos: [],
    createdAt: "2026-11-27T20:40:00+01:00",
    updatedAt: "2026-11-27T20:40:00+01:00",
    neighbourhoodId: "ain-diab",
  },
  {
    id: "rev-6",
    authorName: "Imane",
    pitchId: "pit-californie-goal-house-pitch-1",
    pitchSlug: "californie-goal-house-pitch-1",
    pitchName: "Goal House 1",
    facilityName: "Californie Goal House",
    pitchRating: 4,
    facilityRating: 4,
    comment: "Good value for money. The lockers are very handy.",
    photos: [],
    createdAt: "2026-12-01T18:20:00+01:00",
    updatedAt: "2026-12-01T18:20:00+01:00",
    neighbourhoodId: "californie",
  },
  {
    id: "rev-7",
    authorName: "Reda",
    pitchId: "pit-bouskoura-green-pitch-1",
    pitchSlug: "bouskoura-green-pitch-1",
    pitchName: "Green Court",
    facilityName: "Bouskoura Green",
    pitchRating: 5,
    facilityRating: 4,
    comment: "Calme, spacieux, parfait pour un match en famille le dimanche.",
    photos: [],
    createdAt: "2026-12-06T11:00:00+01:00",
    updatedAt: "2026-12-06T11:00:00+01:00",
    neighbourhoodId: "bouskoura",
  },
];
