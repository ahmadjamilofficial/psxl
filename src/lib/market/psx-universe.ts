import type { CompanyProfile } from "./types";

/**
 * Curated PSX universe used for discovery, geography, and distribution views.
 * Company names/sectors are publicly listed issuers. Coordinates are included
 * only for well-known headquarters cities (city centroids), never invented
 * facility-level placements. locationVerified=false means map placement is withheld.
 */

export const PSX_INDICES = [
  { id: "KSE100", symbol: "KSE100", label: "KSE-100", exchange: "PSX" as const },
  { id: "KSE30", symbol: "KSE30", label: "KSE-30", exchange: "PSX" as const },
  { id: "KMI30", symbol: "KMI30", label: "KMI-30", exchange: "PSX" as const },
] as const;

export const PSX_SECTORS = [
  "Commercial Banks",
  "Oil & Gas Exploration",
  "Oil & Gas Marketing",
  "Fertilizer",
  "Cement",
  "Power Generation & Distribution",
  "Technology & Communication",
  "Automobile Assembler",
  "Pharmaceuticals",
  "Textile Composite",
  "Food & Personal Care",
  "Insurance",
  "Chemical",
  "Engineering",
  "Refinery",
] as const;

export type PsxSector = (typeof PSX_SECTORS)[number];

/** Major liquid PSX listings for terminal ticker / company directory seeds. */
export const PSX_COMPANIES: CompanyProfile[] = [
  { symbol: "HBL", name: "Habib Bank Limited", sector: "Commercial Banks", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "UBL", name: "United Bank Limited", sector: "Commercial Banks", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "MCB", name: "MCB Bank Limited", sector: "Commercial Banks", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "MEBL", name: "Meezan Bank Limited", sector: "Commercial Banks", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "BAFL", name: "Bank Alfalah Limited", sector: "Commercial Banks", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "BOP", name: "The Bank of Punjab", sector: "Commercial Banks", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "OGDC", name: "Oil & Gas Development Company", sector: "Oil & Gas Exploration", exchange: "PSX", currency: "PKR", headquartersCity: "Islamabad", headquartersRegion: "Islamabad Capital Territory", latitude: 33.6844, longitude: 73.0479, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mega" },
  { symbol: "PPL", name: "Pakistan Petroleum Limited", sector: "Oil & Gas Exploration", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mega" },
  { symbol: "POL", name: "Pakistan Oilfields Limited", sector: "Oil & Gas Exploration", exchange: "PSX", currency: "PKR", headquartersCity: "Rawalpindi", headquartersRegion: "Punjab", latitude: 33.5651, longitude: 73.0169, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "MARI", name: "Mari Petroleum Company Limited", sector: "Oil & Gas Exploration", exchange: "PSX", currency: "PKR", headquartersCity: "Islamabad", headquartersRegion: "Islamabad Capital Territory", latitude: 33.6844, longitude: 73.0479, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "PSO", name: "Pakistan State Oil", sector: "Oil & Gas Marketing", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "SNGP", name: "Sui Northern Gas Pipelines", sector: "Oil & Gas Marketing", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "SSGC", name: "Sui Southern Gas Company", sector: "Oil & Gas Marketing", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "ENGRO", name: "Engro Corporation", sector: "Fertilizer", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mega" },
  { symbol: "EFERT", name: "Engro Fertilizers", sector: "Fertilizer", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "FFC", name: "Fauji Fertilizer Company", sector: "Fertilizer", exchange: "PSX", currency: "PKR", headquartersCity: "Rawalpindi", headquartersRegion: "Punjab", latitude: 33.5651, longitude: 73.0169, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "FATIMA", name: "Fatima Fertilizer Company", sector: "Fertilizer", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "LUCK", name: "Lucky Cement", sector: "Cement", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "DGKC", name: "D.G. Khan Cement", sector: "Cement", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "MLCF", name: "Maple Leaf Cement", sector: "Cement", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "CHCC", name: "Cherat Cement", sector: "Cement", exchange: "PSX", currency: "PKR", headquartersCity: "Peshawar", headquartersRegion: "Khyber Pakhtunkhwa", latitude: 34.0151, longitude: 71.5249, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "HUBC", name: "The Hub Power Company", sector: "Power Generation & Distribution", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "KAPCO", name: "Kot Addu Power Company", sector: "Power Generation & Distribution", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "KEL", name: "K-Electric", sector: "Power Generation & Distribution", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "SYS", name: "Systems Limited", sector: "Technology & Communication", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "TRG", name: "TRG Pakistan", sector: "Technology & Communication", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "AVN", name: "Avanceon Limited", sector: "Technology & Communication", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "INDU", name: "Indus Motor Company", sector: "Automobile Assembler", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "HCAR", name: "Honda Atlas Cars", sector: "Automobile Assembler", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "PSMC", name: "Pak Suzuki Motor Company", sector: "Automobile Assembler", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "GLAXO", name: "GlaxoSmithKline Pakistan", sector: "Pharmaceuticals", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "AGP", name: "AGP Limited", sector: "Pharmaceuticals", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "SEARLE", name: "The Searle Company", sector: "Pharmaceuticals", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "NESTLE", name: "Nestlé Pakistan", sector: "Food & Personal Care", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "large" },
  { symbol: "UNITY", name: "Unity Foods", sector: "Food & Personal Care", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "ATL", name: "Atlas Honda", sector: "Automobile Assembler", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "MTL", name: "Millat Tractors", sector: "Automobile Assembler", exchange: "PSX", currency: "PKR", headquartersCity: "Lahore", headquartersRegion: "Punjab", latitude: 31.5204, longitude: 74.3587, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "NRL", name: "National Refinery", sector: "Refinery", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "ATRL", name: "Attock Refinery", sector: "Refinery", exchange: "PSX", currency: "PKR", headquartersCity: "Rawalpindi", headquartersRegion: "Punjab", latitude: 33.5651, longitude: 73.0169, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "EPCL", name: "Engro Polymer & Chemicals", sector: "Chemical", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "LOTCHEM", name: "Lotte Chemical Pakistan", sector: "Chemical", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "IGIHL", name: "IGI Holdings", sector: "Insurance", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
  { symbol: "JGICL", name: "Jubilee General Insurance", sector: "Insurance", exchange: "PSX", currency: "PKR", headquartersCity: "Karachi", headquartersRegion: "Sindh", latitude: 24.8607, longitude: 67.0011, locationVerified: true, locationNote: "Headquarters city (public)", marketCapHint: "mid" },
];

export const PSX_TICKER_DEFAULTS = [
  ...PSX_INDICES.map((i) => i.symbol),
  "HBL",
  "UBL",
  "MCB",
  "OGDC",
  "PPL",
  "ENGRO",
  "FFC",
  "LUCK",
  "SYS",
  "HUBC",
  "PSO",
  "MARI",
] as const;

export function findPsxCompany(symbol: string): CompanyProfile | undefined {
  const key = symbol.trim().toUpperCase();
  return PSX_COMPANIES.find((c) => c.symbol === key);
}

export function searchPsxCompanies(query: string, limit = 20): CompanyProfile[] {
  const q = query.trim().toUpperCase();
  if (!q) return PSX_COMPANIES.slice(0, limit);
  return PSX_COMPANIES.filter(
    (c) => c.symbol.includes(q) || c.name.toUpperCase().includes(q) || c.sector.toUpperCase().includes(q),
  ).slice(0, limit);
}
