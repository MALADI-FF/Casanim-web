import type { Locale } from "@/lib/i18n/config";

export interface Neighbourhood {
  id: string;
  name: Record<Locale, string>;
  latitude: number;
  longitude: number;
}

export interface City {
  id: string;
  name: Record<Locale, string>;
  latitude: number;
  longitude: number;
  /** Only enabled cities can be searched. Others are shown as "coming soon". */
  enabled: boolean;
  neighbourhoods: Neighbourhood[];
}

/**
 * Launch configuration: Casablanca only. Adding a city = adding an entry here (or later,
 * loading it from the database through the repository). The UI already iterates this list.
 * Neighbourhood ids MUST match the identifiers used by the final facilities schema.
 */
export const CITIES: City[] = [
  {
    id: "casablanca",
    name: { fr: "Casablanca", ar: "الدار البيضاء", en: "Casablanca" },
    latitude: 33.5731,
    longitude: -7.5898,
    enabled: true,
    neighbourhoods: [
      { id: "anfa", name: { fr: "Anfa", ar: "أنفا", en: "Anfa" }, latitude: 33.5933, longitude: -7.635 },
      { id: "maarif", name: { fr: "Maârif", ar: "المعاريف", en: "Maarif" }, latitude: 33.5836, longitude: -7.631 },
      { id: "gauthier", name: { fr: "Gauthier", ar: "غوتييه", en: "Gauthier" }, latitude: 33.59, longitude: -7.62 },
      {
        id: "sidi-maarouf",
        name: { fr: "Sidi Maârouf", ar: "سيدي معروف", en: "Sidi Maarouf" },
        latitude: 33.537,
        longitude: -7.646,
      },
      { id: "ain-diab", name: { fr: "Aïn Diab", ar: "عين الذئاب", en: "Ain Diab" }, latitude: 33.595, longitude: -7.67 },
      { id: "californie", name: { fr: "Californie", ar: "كاليفورنيا", en: "Californie" }, latitude: 33.5495, longitude: -7.635 },
      { id: "oasis", name: { fr: "Oasis", ar: "الواحة", en: "Oasis" }, latitude: 33.555, longitude: -7.645 },
      { id: "hay-hassani", name: { fr: "Hay Hassani", ar: "الحي الحسني", en: "Hay Hassani" }, latitude: 33.545, longitude: -7.68 },
      { id: "ain-sebaa", name: { fr: "Aïn Sebaâ", ar: "عين السبع", en: "Ain Sebaa" }, latitude: 33.605, longitude: -7.53 },
      { id: "bouskoura", name: { fr: "Bouskoura", ar: "بوسكورة", en: "Bouskoura" }, latitude: 33.45, longitude: -7.65 },
    ],
  },
  {
    id: "rabat",
    name: { fr: "Rabat", ar: "الرباط", en: "Rabat" },
    latitude: 34.0209,
    longitude: -6.8416,
    enabled: false,
    neighbourhoods: [],
  },
  {
    id: "marrakech",
    name: { fr: "Marrakech", ar: "مراكش", en: "Marrakech" },
    latitude: 31.6295,
    longitude: -7.9811,
    enabled: false,
    neighbourhoods: [],
  },
];

export const DEFAULT_CITY_ID = "casablanca";

export function getCity(id: string): City | undefined {
  return CITIES.find((c) => c.id === id);
}

export function getNeighbourhood(cityId: string, id: string): Neighbourhood | undefined {
  return getCity(cityId)?.neighbourhoods.find((n) => n.id === id);
}

export function neighbourhoodName(cityId: string, id: string, locale: Locale): string {
  return getNeighbourhood(cityId, id)?.name[locale] ?? id;
}
