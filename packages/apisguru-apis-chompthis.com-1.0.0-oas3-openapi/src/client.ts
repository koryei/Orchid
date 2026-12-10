/**
 * Zero-dependency TypeScript SDK for the Chomp Food Database API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Nutrient {
  data_points?: number;
  description?: string;
  footnote?: string;
  max?: number;
  measurement_unit?: string;
  median?: number;
  min?: number;
  name?: string;
  per_100g?: number;
  rank?: number;
}

export interface PackagingPhoto {
  display?: string;
  small?: string;
  thumb?: string;
}

export interface PackagingPhotos {
  front?: PackagingPhoto;
  ingredients?: PackagingPhoto;
  nutrition?: PackagingPhoto;
}

export interface DietGrade {
  compatibility_level?: number;
  confidence?: number;
  confidence_description?: string;
  is_compatible?: boolean;
  name?: string;
}

export interface DietLabels {
  gluten_free?: DietGrade;
  vegan?: DietGrade;
  vegetarian?: DietGrade;
}

export interface DietFlag {
  compatibility_description?: string;
  compatibility_level?: number;
  diet_label?: string;
  ingredient?: string;
  ingredient_description?: string;
  is_allergen?: boolean;
  is_compatible?: string;
}

export interface CountryDetails {
  english_speaking?: number;
  non_english_speaking?: number;
}

export interface Serving {
  measurement_unit?: string;
  size?: string;
  size_fulltext?: string;
}

export interface PackageInfo {
  quantity?: number;
  size?: string;
}

export interface BrandedFoodItem {
  allergens?: string[];
  barcode?: string;
  brand?: string;
  brand_list?: string[];
  categories?: string[];
  countries?: string[];
  country_details?: CountryDetails;
  description?: string;
  diet_flags?: DietFlag[];
  diet_labels?: DietLabels;
  has_english_ingredients?: boolean;
  ingredient_list?: string[];
  ingredients?: string;
  keywords?: string[];
  minerals?: string[];
  name?: string;
  nutrients?: Nutrient[];
  package?: PackageInfo;
  packaging_photos?: PackagingPhotos;
  palm_oil_ingredients?: string[];
  serving?: Serving;
  traces?: string[];
  vitamins?: string[];
}

export interface BrandedFoodObject {
  items?: BrandedFoodItem[];
}

export interface CalorieConversionFactor {
  carbohydrate_value?: number;
  fat_value?: number;
  protein_value?: number;
}

export interface FoodComponent {
  data_points?: number;
  gram_weight?: number;
  is_refuse?: boolean;
  name?: string;
  pct_weight?: number;
}

export interface FoodPortion {
  data_points?: number;
  description?: string;
  footnote?: string;
  gram_weight?: number;
  measurement_unit?: string;
  modifier?: string;
}

export interface IngredientItem {
  calorie_conversion_factor?: CalorieConversionFactor;
  categories?: string[];
  common_name?: string;
  components?: FoodComponent[];
  footnote?: string;
  name?: string;
  nutrients?: Nutrient[];
  portions?: FoodPortion[];
  protein_conversion_factor?: number;
  score?: string;
  search_term?: string;
}

export interface IngredientObject {
  items?: IngredientItem[];
}

export type ChompResponse = BrandedFoodObject | IngredientObject;

export interface BarcodeLookupParams {
  apiKey: string;
  code: string;
}

export interface BrandedNameLookupParams {
  apiKey: string;
  name: string;
  limit?: number;
  page?: number;
}

export interface DietOption {
  label: "Vegan" | "Vegetarian" | "Gluten Free";
}

export interface BrandedSearchParams {
  apiKey: string;
  allergen?: string;
  brand?: string;
  category?: string;
  country?: string;
  diet?: DietOption["label"];
  ingredient?: string;
  keyword?: string;
  mineral?: string;
  nutrient?: string;
  palmOil?: string;
  trace?: string;
  vitamin?: string;
  limit?: number;
  page?: number;
}

export interface IngredientSearchParams {
  apiKey: string;
  find: string;
  limit?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/food/branded/barcode.php", operationId: "brandedFoodByBarcode" },
  { method: "GET", path: "/food/branded/name.php", operationId: "brandedFoodByName" },
  { method: "GET", path: "/food/branded/search.php", operationId: "searchBrandedFood" },
  { method: "GET", path: "/food/ingredient/search.php", operationId: "searchIngredients" },
];

const DEFAULT_BASE_URL = "https://chompthis.com/api/v2";
const MAX_LIMIT = 10;

function toQueryValue(value: string | number | undefined): string | undefined {
  if (value === undefined || value === null) return undefined;
  return String(value);
}

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function requireApiKey(apiKey: string): string {
  if (!apiKey) {
    throw new Error("apiKey is required");
  }
  return apiKey;
}

function requireText(value: string, field: string): string {
  if (!value) {
    throw new Error(`${field} is required`);
  }
  return value;
}

function normalizeLimit(limit: number | undefined, max: number): string | undefined {
  if (limit === undefined) return undefined;
  if (!Number.isInteger(limit) || limit < 1 || limit > max) {
    throw new Error(`limit must be an integer between 1 and ${max}`);
  }
  return String(limit);
}

function normalizePage(page: number | undefined): string | undefined {
  if (page === undefined) return undefined;
  if (!Number.isInteger(page) || page < 1) {
    throw new Error("page must be a positive integer");
  }
  return String(page);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ChompClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Get a branded food item using its UPC/EAN barcode (GET /food/branded/barcode.php). */
  async brandedFoodByBarcode(params: BarcodeLookupParams): Promise<BrandedFoodObject> {
    return this.request<BrandedFoodObject>("GET", "/food/branded/barcode.php", {
      api_key: requireApiKey(params.apiKey),
      code: requireText(params.code, "code"),
    });
  }

  /** Search branded food items by name (GET /food/branded/name.php). */
  async brandedFoodByName(params: BrandedNameLookupParams): Promise<BrandedFoodObject> {
    return this.request<BrandedFoodObject>("GET", "/food/branded/name.php", {
      api_key: requireApiKey(params.apiKey),
      name: requireText(params.name, "name"),
      limit: normalizeLimit(params.limit, MAX_LIMIT),
      page: normalizePage(params.page),
    });
  }

  /** Search branded food items with filters (GET /food/branded/search.php). */
  async searchBrandedFood(params: BrandedSearchParams): Promise<BrandedFoodObject> {
    return this.request<BrandedFoodObject>("GET", "/food/branded/search.php", {
      api_key: requireApiKey(params.apiKey),
      allergen: toQueryValue(params.allergen),
      brand: toQueryValue(params.brand),
      category: toQueryValue(params.category),
      country: toQueryValue(params.country),
      diet: toQueryValue(params.diet),
      ingredient: toQueryValue(params.ingredient),
      keyword: toQueryValue(params.keyword),
      mineral: toQueryValue(params.mineral),
      nutrient: toQueryValue(params.nutrient),
      palm_oil: toQueryValue(params.palmOil),
      trace: toQueryValue(params.trace),
      vitamin: toQueryValue(params.vitamin),
      limit: normalizeLimit(params.limit, MAX_LIMIT),
      page: normalizePage(params.page),
    });
  }

  /** Get raw/generic ingredient data for one or more ingredients (GET /food/ingredient/search.php). */
  async searchIngredients(params: IngredientSearchParams): Promise<IngredientObject> {
    const find = requireText(params.find, "find");
    const terms = find
      .split(",")
      .map((term) => term.trim())
      .filter(Boolean);
    if (terms.length > MAX_LIMIT) {
      throw new Error(`find accepts at most ${MAX_LIMIT} comma-separated ingredients`);
    }
    return this.request<IngredientObject>("GET", "/food/ingredient/search.php", {
      api_key: requireApiKey(params.apiKey),
      find: terms.join(","),
      limit: normalizeLimit(params.limit, 3),
    });
  }
}

export function createClient(options: ClientOptions = {}): ChompClient {
  return new ChompClient(options);
}
