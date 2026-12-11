/**
 * Zero-dependency TypeScript SDK for the CIS Automotive API
 * (`apisguru-apis-autodealerdata.com-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ep = (method: string, path: string, operationId: string): EndpointSpec => ({ method, path, operationId });

const P = {
  daysSupply: "/daysSupply",
  daysToSell: "/daysToSell",
  getBrands: "/getBrands",
  getDealers: "/getDealers",
  getDealersByID: "/getDealersByID",
  getDealersByRegion: "/getDealersByRegion",
  getInactiveModels: "/getInactiveModels",
  getModels: "/getModels",
  getRegionBrandMarketShare: "/getRegionBrandMarketShare",
  getRegionMarketShare: "/getRegionMarketShare",
  getRegions: "/getRegions",
  getSubUserKeys: "/getSubUserKeys",
  getToken: "/getToken",
  listPrice: "/listPrice",
  listings: "/listings",
  listings2: "/listings2",
  listingsByDate: "/listingsByDate",
  listingsByRegion: "/listingsByRegion",
  listingsByRegionAndDate: "/listingsByRegionAndDate",
  listingsByZipCode: "/listingsByZipCode",
  listingsByZipCodeAndDate: "/listingsByZipCodeAndDate",
  makeSubUserKey: "/makeSubUserKey",
  modelYearDist: "/modelYearDist",
  regionDailySales: "/regionDailySales",
  regionSales: "/regionSales",
  revokeSubUserKey: "/revokeSubUserKey",
  salePrice: "/salePrice",
  salePriceHistogram: "/salePriceHistogram",
  similarSalePrice: "/similarSalePrice",
  topModels: "/topModels",
  valuation: "/valuation",
  vehicleHistory: "/vehicleHistory",
  vehicleSeen: "/vehicleSeen",
  vinDecode: "/vinDecode",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", P.daysSupply, "daysSupply_daysSupply_get"),
  ep("GET", P.daysToSell, "daysToSell_daysToSell_get"),
  ep("GET", P.getBrands, "getBrandNames_getBrands_get"),
  ep("GET", P.getDealers, "getDealers_getDealers_get"),
  ep("GET", P.getDealersByID, "getDealers_getDealersByID_get"),
  ep("GET", P.getDealersByRegion, "getDealers_getDealersByRegion_get"),
  ep("GET", P.getInactiveModels, "getModelNamesAll_getInactiveModels_get"),
  ep("GET", P.getModels, "getModelNames_getModels_get"),
  ep("GET", P.getRegionBrandMarketShare, "getRegionBrandMarketShare_getRegionBrandMarketShare_get"),
  ep("GET", P.getRegionMarketShare, "getRegionMarketShare_getRegionMarketShare_get"),
  ep("GET", P.getRegions, "getRegions_getRegions_get"),
  ep("GET", P.getSubUserKeys, "getSubUserKeys_getSubUserKeys_get"),
  ep("GET", P.getToken, "makeToken_getToken_get"),
  ep("POST", P.getToken, "makeToken_getToken_post"),
  ep("GET", P.listPrice, "getAvgListPrice_listPrice_get"),
  ep("GET", P.listings, "getListingsByDealer_listings_get"),
  ep("GET", P.listings2, "getListings2_listings2_get"),
  ep("GET", P.listingsByDate, "getListingsByDealer_listingsByDate_get"),
  ep("GET", P.listingsByRegion, "getListingsByRegion_listingsByRegion_get"),
  ep("GET", P.listingsByRegionAndDate, "getListingsByRegionAndDate_listingsByRegionAndDate_get"),
  ep("GET", P.listingsByZipCode, "listingsByZipCode_listingsByZipCode_get"),
  ep("GET", P.listingsByZipCodeAndDate, "listingsByZipCodeAndDate_listingsByZipCodeAndDate_get"),
  ep("POST", P.makeSubUserKey, "makeSubUserKey_makeSubUserKey_post"),
  ep("GET", P.modelYearDist, "getModelUsedDist_modelYearDist_get"),
  ep("GET", P.regionDailySales, "getDealerSales_regionDailySales_get"),
  ep("GET", P.regionSales, "getDealerSales_regionSales_get"),
  ep("PUT", P.revokeSubUserKey, "revokeSubUserKey_revokeSubUserKey_put"),
  ep("GET", P.salePrice, "getAvgSalePrice_salePrice_get"),
  ep("GET", P.salePriceHistogram, "getModelSaleBuckets_salePriceHistogram_get"),
  ep("GET", P.similarSalePrice, "getMarket3_similarSalePrice_get"),
  ep("GET", P.topModels, "getTopModels_topModels_get"),
  ep("GET", P.valuation, "getMarket4_valuation_get"),
  ep("GET", P.vehicleHistory, "getHistory2_vehicleHistory_get"),
  ep("GET", P.vehicleSeen, "getVehicleSeen_vehicleSeen_get"),
  ep("GET", P.vinDecode, "vinDecode_vinDecode_get"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose query-string bag shared by every operation. */
export interface QueryParams {
  [param: string]: QueryValue;
}

/** A generic JSON document returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Fields shared by every response envelope of the API. */
export interface Envelope extends JsonObject {
  brandName?: string;
  cacheTimeLimit?: number;
  condition?: string;
  modelName?: string;
  msg?: string;
  regionName?: string;
}

/** Envelope carrying an untyped `data` payload. */
export interface GenericResponse extends Envelope {
  data?: unknown;
}

/** Envelope carrying a typed `data` payload. */
export interface DataResponse<T> extends Envelope {
  data: T;
}

/** A JSON Web Token issued by `/getToken`. */
export interface JSONWebToken extends JsonObject {
  token: string;
  createdOn?: number;
  expires?: number;
}

/** A sub-user key payload issued by `/makeSubUserKey`. */
export interface SubUserJSONWebToken extends JsonObject {
  token: string;
  domain: string;
  uuid: string;
  createdOn?: number;
  expires?: number;
  endPoints?: string[];
}

/** Body of `/makeSubUserKey`. */
export interface EndpointList extends JsonObject {
  endPoints?: string[];
}

/** Average, median, standard deviation and variance for one model. */
export interface BasicModelStats extends JsonObject {
  name: string;
  average: number;
  median: number;
  stdDev: number;
  pVariance: number;
}

/** One price bucket of a histogram. */
export interface BucketEntry extends JsonObject {
  percentOfMarket: number;
  bucket: number;
  modelName: string;
}

/** One dealership record. */
export interface DealershipData extends JsonObject {
  dealerName: string;
  zipCode: number;
  state: string;
  address: string;
  ids: number[];
}

/** Paginated dealership payload. */
export interface DealershipDataPaginated extends JsonObject {
  page: number;
  maxPages: number;
  dealers: DealershipData[];
}

/** One vehicle listing. */
export interface Listing extends JsonObject {
  vin: string;
  askPrice: number;
  msrp: number;
  isNew: boolean;
  firstSeen: string;
  lastSeen: string;
  modelName: string;
  brandName: string;
  year: number;
  dealerID: number;
  color?: string;
  interiorColor?: string;
  mileage?: number;
  vinDecode?: JsonObject;
}

/** Paginated listing payload. */
export interface ListingRespPaginated extends JsonObject {
  page: number;
  maxPages: number;
  listings: Listing[];
}

/** Listing response envelope. */
export interface ListingResp extends Envelope {
  data: ListingRespPaginated;
  startDate?: string;
  endDate?: string;
}

/** One model name entry. */
export interface ModelDict extends JsonObject {
  modelName: string;
}

/** One model-year market share entry. */
export interface ModelYearDistEntry extends JsonObject {
  percentOfMarket: number;
  modelName: string;
  year: number;
  brandName: string;
}

/** Market statistics for similar vehicles. */
export interface SimilarSalePriceData extends JsonObject {
  newSaleAvg: number;
  newSaleStdDev: number;
  newCount: number;
  usedSaleAvg: number;
  usedSaleStdDev: number;
  usedCount: number;
  milesAvg: number;
  milesStdDev: number;
  mileCount: number;
  daysBack: number;
}

/** Similar sale price response envelope. */
export interface SimilarSalePriceResp extends Envelope {
  data: SimilarSalePriceData;
  startDate: string;
  endDate: string;
}

/** One model ranking entry. */
export interface TopModelEntry extends JsonObject {
  percentOfTopSales: number;
  modelName: string;
  brandName: string;
  percentOfBrandSales: number;
  brandMarketShare: number;
}

/** One historical listing entry of a vehicle. */
export interface VehHistory extends JsonObject {
  dealerName: string;
  firstSeen: string;
  lastSeen: string;
  price: number;
  new: boolean;
  miles: number;
  state: string;
  zip: number;
}

/** Vehicle history payload. */
export interface VehHistoryData extends JsonObject {
  vin: string;
  data: VehHistory[];
}

/** One validation error entry. */
export interface ValidationError extends JsonObject {
  loc: string[];
  msg: string;
  type: string;
}

/** Validation error envelope (HTTP 422). */
export interface HTTPValidationError extends JsonObject {
  detail?: ValidationError[];
}

/** Parameters accepted by every JWT-protected operation. */
export interface JwtParams extends QueryParams {
  jwt: string;
}

/** Parameters for the brand scoped static data operations. */
export interface BrandParams extends JwtParams {
  brandName: string;
}

/** Parameters for the region scoped operations. */
export interface RegionParams extends JwtParams {
  regionName?: string;
}

/** Parameters for the brand and region scoped statistics operations. */
export interface BrandRegionParams extends BrandParams {
  regionName?: string;
}

/** API credential parameters used by the authentication operations. */
export interface CredentialParams extends QueryParams {
  apiID: string;
  apiKey: string;
}

/** Parameters of `/getToken` (GET and POST). */
export type TokenParams = CredentialParams;

/** Parameters of `/getSubUserKeys`. */
export type SubUserKeysParams = CredentialParams;

/** Parameters of `/revokeSubUserKey`. */
export interface RevokeSubUserKeyParams extends CredentialParams {
  subUserKeyUUID: string;
}

/** Parameters of `/makeSubUserKey`. */
export interface MakeSubUserKeyParams extends CredentialParams {
  siteName?: string;
}

/** Parameters of `/getDealers`. */
export interface DealersByZipParams extends JwtParams {
  zipCode: number;
}

/** Parameters of `/getDealersByID`. */
export interface DealersByIDParams extends JwtParams {
  dealerID: number;
}

/** Parameters of `/getDealersByRegion`. */
export interface DealersByRegionParams extends RegionParams {
  page?: number;
}

/** Parameters of `/listings`. */
export interface ListingsParams extends JwtParams {
  dealerID: number;
  page?: number;
  newCars?: boolean;
}

/** Parameters of `/listingsByDate`. */
export interface ListingsByDateParams extends ListingsParams {
  startDate: string;
  endDate: string;
}

/** Parameters of `/listingsByRegion`. */
export interface ListingsByRegionParams extends JwtParams {
  regionName: string;
  modelName: string;
  daysBack?: number;
  page?: number;
  newCars?: boolean;
}

/** Parameters of `/listingsByRegionAndDate`. */
export interface ListingsByRegionAndDateParams extends JwtParams {
  regionName: string;
  modelName: string;
  startDate: string;
  endDate: string;
  page?: number;
  newCars?: boolean;
}

/** Parameters of `/listingsByZipCode`. */
export interface ListingsByZipCodeParams extends JwtParams {
  zipCode: number;
  page?: number;
  newCars?: boolean;
  modelName?: string;
}

/** Parameters of `/listingsByZipCodeAndDate`. */
export interface ListingsByZipCodeAndDateParams extends ListingsByZipCodeParams {
  startDate: string;
  endDate: string;
}

/** Parameters of `/listings2`. */
export interface Listings2Params extends JwtParams {
  dealerID?: number;
  zipCode?: number;
  latitude?: number;
  longitude?: number;
  radius?: number;
  regionName?: string;
  brandName?: string;
  modelName?: string;
  modelYear?: number;
  mileageLow?: number;
  mileageHigh?: number;
  startDate?: string;
  endDate?: string;
  daysBack?: number;
  page?: number;
  newCars?: boolean;
  extendedSearch?: boolean;
}

/** Parameters of `/modelYearDist` and `/salePriceHistogram`. */
export interface ModelDistParams extends BrandParams {
  modelName: string;
  regionName?: string;
}

/** Parameters of `/regionDailySales`. */
export interface RegionDailySalesParams extends JwtParams {
  brandName: string;
  regionName: string;
  day: string;
}

/** Parameters of `/regionSales`. */
export interface RegionSalesParams extends JwtParams {
  brandName: string;
  regionName: string;
  month: string;
}

/** Parameters of `/similarSalePrice`. */
export interface SimilarSalePriceParams extends JwtParams {
  vin: string;
  regionName?: string;
  daysBack?: number;
  sameYear?: boolean;
}

/** Parameters of `/vehicleHistory`. */
export interface VinParams extends JwtParams {
  vin: string;
}

/** Parameters of `/vehicleSeen`. */
export interface VehicleSeenParams extends VinParams {
  afterDate: string;
}

/** Parameters of `/vinDecode`. */
export interface VinDecodeParams extends VinParams {
  passEmpty?: boolean;
  includeRecall?: boolean;
}

/** Parameters of `/valuation`. */
export interface ValuationParams extends VinParams {
  dealerID?: number;
  zipCode?: number;
  latitude?: number;
  longitude?: number;
  radius?: number;
  regionName?: string;
  mileageLow?: number;
  mileageHigh?: number;
  startDate?: string;
  endDate?: string;
  daysBack?: number;
  newCars?: boolean;
  extendedSearch?: boolean;
  sameYear?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the service origin of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound of a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Generic operation request understood by {@link OrchidClient.call}. */
export interface OperationRequest extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: QueryParams;
  body?: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.autodealerdata.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "transfer-encoding", "connection"]);
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_VALUE_LENGTH = 1_000_000;

/**
 * Parse JSON without ever handing back a live `__proto__` setter: an own
 * `__proto__` key is re-defined as inert data on the resulting object.
 */
export function safeJsonParse(text: string): unknown {
  return JSON.parse(text, (key: string, value: unknown) => {
    if (key === "__proto__" && value !== null && typeof value === "object" && !Array.isArray(value)) {
      const copy: Record<string, unknown> = {};
      for (const [inner, innerValue] of Object.entries(value as Record<string, unknown>)) {
        Object.defineProperty(copy, inner, {
          value: innerValue,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return copy;
    }
    return value;
  });
}

/**
 * Walk a JSON document, refusing cycles, absurd nesting, oversized values,
 * non-finite numbers and non-JSON types. `__proto__` keys are kept as inert
 * own data properties so no attacker object ever becomes a prototype.
 */
export function guardJson(value: unknown, depth = 0, budget = { nodes: 0 }, seen = new Set<unknown>()): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new Error("Payload rejected: too many nodes");
  }
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Payload rejected: non-finite number");
    }
    return;
  }
  if (typeof value === "string") {
    if (value.length > MAX_VALUE_LENGTH) {
      throw new Error("Payload rejected: value too long");
    }
    return;
  }
  if (typeof value !== "object") {
    throw new Error("Payload rejected: unsupported JSON value");
  }
  if (depth >= MAX_DEPTH) {
    throw new Error("Payload rejected: maximum depth exceeded");
  }
  if (seen.has(value)) {
    throw new Error("Payload rejected: cyclic structure");
  }
  seen.add(value);
  const children = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
  for (const child of children) {
    guardJson(child, depth + 1, budget, seen);
  }
  seen.delete(value);
}

/** Remove credentials and bearer tokens from anything that may reach a log or an error. */
export function redact(input: string): string {
  return input
    .replace(/\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g, "[REDACTED_JWT]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\b(jwt|apiKey|api_key|token|access_token|refresh_token|secret|password)=([^&\s"']+)/gi, "$1=[REDACTED]")
    .replace(
      /"((?:[A-Za-z_]*(?:key|token|secret|password|jwt)[A-Za-z_]*))"\s*:\s*"[^"]*"/gi,
      (_match: string, name: string) => `"${name}":"[REDACTED]"`
    );
}

/** Keep only the scalar fields of a validation detail list so no credential is echoed back. */
function summarizeDetail(detail: unknown): unknown {
  if (!Array.isArray(detail)) return undefined;
  return detail.slice(0, 10).map((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    const loc = Array.isArray(item.loc) ? item.loc.map((part) => redact(String(part))).join(".") : "";
    return { loc, msg: redact(String(item.msg ?? "")), type: redact(String(item.type ?? "")) };
  });
}

/** A short, credential-free description of an error body. */
function summarizeBody(body: unknown): string {
  if (body === undefined || body === null) return "";
  if (typeof body === "string") return redact(body).slice(0, 200);
  if (typeof body !== "object") return redact(String(body)).slice(0, 200);
  const record = body as Record<string, unknown>;
  const detail = summarizeDetail(record.detail);
  if (detail !== undefined) return `detail=${JSON.stringify(detail)}`;
  if (typeof record.msg === "string") return `msg=${redact(record.msg)}`;
  if (typeof record.message === "string") return `message=${redact(record.message)}`;
  try {
    return `body=${redact(JSON.stringify(record)).slice(0, 200)}`;
  } catch {
    return "body=[unserializable]";
  }
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name) || FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Invalid header name: ${name.slice(0, 40)}`);
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const raw = params[name];
    if (raw === undefined || raw === null || String(raw).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const value = String(raw);
    const lowered = value.toLowerCase();
    if (
      value === "." ||
      value === ".." ||
      /[\\/\r\n\0]/.test(value) ||
      lowered.includes("..") ||
      lowered.includes("%2e") ||
      lowered.includes("%2f") ||
      lowered.includes("%5c") ||
      lowered.includes("%00")
    ) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number, label: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response for ${label} (status ${status})`, status, text);
    }
    return text;
  }
}

/** Read a response body, but never outlive the request abort signal. */
function readBody(response: Response, signal: AbortSignal): Promise<string> {
  if (signal.aborted) {
    return Promise.reject(new DOMException("The operation was aborted.", "AbortError"));
  }
  return new Promise<string>((resolve, reject) => {
    const onAbort = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    response.text().then(
      (value: string) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

function isAbortLike(error: unknown, signal: AbortSignal): boolean {
  if (signal.aborted) return true;
  if (error instanceof Error) {
    return error.name === "AbortError" || /abort/i.test(error.message);
  }
  return false;
}

/**
 * Typed client for the CIS Automotive API.
 *
 * @example
 * const client = new OrchidClient();
 * const token = await client.getToken({ apiID: id, apiKey: key });
 * const brands = await client.getBrands({ jwt: token.token });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchImpl: FetchLike | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchImpl = options.fetch;
  }

  /** The fetch implementation used for requests, resolved lazily. */
  private get fetchFn(): FetchLike {
    return this.fetchImpl ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the API by method and path template. */
  async call<T = GenericResponse>(method: string, pathTemplate: string, req: OperationRequest = {}): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, req.pathParams), req.query);
    const label = `${method} ${pathTemplate}`;
    let body: string | undefined;
    if (req.body !== undefined) {
      guardJson(req.body);
      const serialized = JSON.stringify(req.body);
      if (serialized === undefined) {
        throw new Error(`Unserializable request body for ${label}`);
      }
      body = serialized;
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (req.signal?.aborted) {
        throw new ApiError(`Request aborted for ${label}`, 0, req.signal.reason);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      req.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await readBody(response, controller.signal);
        const parsed = parseBody(text, response.ok, response.status, label);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const summary = summarizeBody(parsed);
        const suffix = summary.length > 0 ? `: ${summary}` : "";
        throw new ApiError(`HTTP ${response.status} for ${label}${suffix}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAbortLike(error, controller.signal)) {
          throw new ApiError(`Request aborted for ${label}`, 0, error);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        req.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${label}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), this.maxDelayMs);
  }

  private get<T>(path: string, query: QueryParams = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("GET", path, { query, signal: options?.signal });
  }

  private post<T>(path: string, body: unknown, query: QueryParams = {}, options?: RequestOptions): Promise<T> {
    const request: OperationRequest = { query, signal: options?.signal };
    if (body !== undefined) {
      request.body = body;
    }
    return this.call<T>("POST", path, request);
  }

  /** `GET /getToken` - get a JWT from your API credentials. */
  getToken(params: TokenParams, options?: RequestOptions): Promise<JSONWebToken> {
    return this.get<JSONWebToken>(P.getToken, params, options);
  }

  /** `POST /getToken` - get a JWT from your API credentials. */
  postToken(params: TokenParams, options?: RequestOptions): Promise<JSONWebToken> {
    return this.post<JSONWebToken>(P.getToken, undefined, params, options);
  }

  /** `GET /getSubUserKeys` - all sub user keys of the account. */
  getSubUserKeys(params: SubUserKeysParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.getSubUserKeys, params, options);
  }

  /** `POST /makeSubUserKey` - create a sub user key for frontend use. */
  makeSubUserKey(
    params: MakeSubUserKeyParams,
    body: EndpointList,
    options?: RequestOptions
  ): Promise<SubUserJSONWebToken> {
    return this.post<SubUserJSONWebToken>(P.makeSubUserKey, body, params, options);
  }

  /** `PUT /revokeSubUserKey` - revoke a sub user key. */
  revokeSubUserKey(params: RevokeSubUserKeyParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.call<GenericResponse>("PUT", P.revokeSubUserKey, { query: params, signal: options?.signal });
  }

  /** `GET /getBrands` - list of vehicle brand names. */
  getBrands(params: JwtParams, options?: RequestOptions): Promise<DataResponse<string[]>> {
    return this.get<DataResponse<string[]>>(P.getBrands, params, options);
  }

  /** `GET /getModels` - list of active model names for a brand. */
  getModels(params: BrandParams, options?: RequestOptions): Promise<DataResponse<ModelDict[]>> {
    return this.get<DataResponse<ModelDict[]>>(P.getModels, params, options);
  }

  /** `GET /getInactiveModels` - model names including discontinued models. */
  getInactiveModels(params: BrandParams, options?: RequestOptions): Promise<DataResponse<ModelDict[]>> {
    return this.get<DataResponse<ModelDict[]>>(P.getInactiveModels, params, options);
  }

  /** `GET /getRegions` - list of region names. */
  getRegions(params: JwtParams, options?: RequestOptions): Promise<DataResponse<string[]>> {
    return this.get<DataResponse<string[]>>(P.getRegions, params, options);
  }

  /** `GET /getDealers` - dealers in a zip code (first four digits). */
  getDealers(params: DealersByZipParams, options?: RequestOptions): Promise<DataResponse<DealershipData[]>> {
    return this.get<DataResponse<DealershipData[]>>(P.getDealers, params, options);
  }

  /** `GET /getDealersByID` - dealer information by internal id. */
  getDealersByID(params: DealersByIDParams, options?: RequestOptions): Promise<DataResponse<DealershipData[]>> {
    return this.get<DataResponse<DealershipData[]>>(P.getDealersByID, params, options);
  }

  /** `GET /getDealersByRegion` - paginated dealers in a region. */
  getDealersByRegion(
    params: DealersByRegionParams,
    options?: RequestOptions
  ): Promise<DataResponse<DealershipDataPaginated>> {
    return this.get<DataResponse<DealershipDataPaginated>>(P.getDealersByRegion, params, options);
  }

  /** `GET /daysSupply` - days worth of supply left on dealer lots. */
  daysSupply(params: BrandRegionParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.daysSupply, params, options);
  }

  /** `GET /daysToSell` - days a vehicle takes to sell. */
  daysToSell(params: BrandRegionParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.daysToSell, params, options);
  }

  /** `GET /listPrice` - stats on the ask price of new vehicles. */
  listPrice(params: BrandRegionParams, options?: RequestOptions): Promise<DataResponse<BasicModelStats[]>> {
    return this.get<DataResponse<BasicModelStats[]>>(P.listPrice, params, options);
  }

  /** `GET /salePrice` - stats on the sale price of new vehicles. */
  salePrice(params: BrandRegionParams, options?: RequestOptions): Promise<DataResponse<BasicModelStats[]>> {
    return this.get<DataResponse<BasicModelStats[]>>(P.salePrice, params, options);
  }

  /** `GET /salePriceHistogram` - sale price histogram for a model and region. */
  salePriceHistogram(params: ModelDistParams, options?: RequestOptions): Promise<DataResponse<BucketEntry[]>> {
    return this.get<DataResponse<BucketEntry[]>>(P.salePriceHistogram, params, options);
  }

  /** `GET /modelYearDist` - used market share of model year by model. */
  modelYearDist(params: ModelDistParams, options?: RequestOptions): Promise<DataResponse<ModelYearDistEntry[]>> {
    return this.get<DataResponse<ModelYearDistEntry[]>>(P.modelYearDist, params, options);
  }

  /** `GET /getRegionBrandMarketShare` - market share of a brand in a region. */
  getRegionBrandMarketShare(params: BrandRegionParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.getRegionBrandMarketShare, params, options);
  }

  /** `GET /getRegionMarketShare` - market share of all brands in a region. */
  getRegionMarketShare(params: RegionParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.getRegionMarketShare, params, options);
  }

  /** `GET /topModels` - sales ranking of models in a region. */
  topModels(params: RegionParams, options?: RequestOptions): Promise<DataResponse<TopModelEntry[]>> {
    return this.get<DataResponse<TopModelEntry[]>>(P.topModels, params, options);
  }

  /** `GET /regionDailySales` - brand sales by region and day. */
  regionDailySales(params: RegionDailySalesParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.regionDailySales, params, options);
  }

  /** `GET /regionSales` - brand sales by region and month. */
  regionSales(params: RegionSalesParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.regionSales, params, options);
  }

  /** `GET /listings` - listings of a dealer over the last 45 days. */
  listings(params: ListingsParams, options?: RequestOptions): Promise<ListingResp> {
    return this.get<ListingResp>(P.listings, params, options);
  }

  /** `GET /listings2` - flexible listing search. */
  listings2(params: Listings2Params, options?: RequestOptions): Promise<ListingResp> {
    return this.get<ListingResp>(P.listings2, params, options);
  }

  /** `GET /listingsByDate` - dealer listings within a date range. */
  listingsByDate(params: ListingsByDateParams, options?: RequestOptions): Promise<ListingResp> {
    return this.get<ListingResp>(P.listingsByDate, params, options);
  }

  /** `GET /listingsByRegion` - listings active in a region. */
  listingsByRegion(params: ListingsByRegionParams, options?: RequestOptions): Promise<ListingResp> {
    return this.get<ListingResp>(P.listingsByRegion, params, options);
  }

  /** `GET /listingsByRegionAndDate` - region listings within a date range. */
  listingsByRegionAndDate(params: ListingsByRegionAndDateParams, options?: RequestOptions): Promise<ListingResp> {
    return this.get<ListingResp>(P.listingsByRegionAndDate, params, options);
  }

  /** `GET /listingsByZipCode` - listings in a dealership zip code. */
  listingsByZipCode(params: ListingsByZipCodeParams, options?: RequestOptions): Promise<ListingResp> {
    return this.get<ListingResp>(P.listingsByZipCode, params, options);
  }

  /** `GET /listingsByZipCodeAndDate` - zip code listings within a date range. */
  listingsByZipCodeAndDate(params: ListingsByZipCodeAndDateParams, options?: RequestOptions): Promise<ListingResp> {
    return this.get<ListingResp>(P.listingsByZipCodeAndDate, params, options);
  }

  /** `GET /similarSalePrice` - simple vehicle market report by VIN. */
  similarSalePrice(params: SimilarSalePriceParams, options?: RequestOptions): Promise<SimilarSalePriceResp> {
    return this.get<SimilarSalePriceResp>(P.similarSalePrice, params, options);
  }

  /** `GET /valuation` - market report over arbitrary locations and vehicles. */
  valuation(params: ValuationParams, options?: RequestOptions): Promise<SimilarSalePriceResp> {
    return this.get<SimilarSalePriceResp>(P.valuation, params, options);
  }

  /** `GET /vehicleHistory` - sales history report of a VIN. */
  vehicleHistory(params: VinParams, options?: RequestOptions): Promise<DataResponse<VehHistoryData>> {
    return this.get<DataResponse<VehHistoryData>>(P.vehicleHistory, params, options);
  }

  /** `GET /vehicleSeen` - did a VIN appear on the market after a date. */
  vehicleSeen(params: VehicleSeenParams, options?: RequestOptions): Promise<DataResponse<boolean>> {
    return this.get<DataResponse<boolean>>(P.vehicleSeen, params, options);
  }

  /** `GET /vinDecode` - VIN decoder with optional recall information. */
  vinDecode(params: VinDecodeParams, options?: RequestOptions): Promise<GenericResponse> {
    return this.get<GenericResponse>(P.vinDecode, params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/**
 * Single-flight OAuth/JWT token holder.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never stampede the `/getToken` endpoint. A rejected refresh is not cached.
 */
export class TokenManager {
  private readonly refresh: () => Promise<string>;
  private readonly ttlMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private started = 0;

  constructor(refresh: () => Promise<string>, options: { token?: string; ttlMs?: number } = {}) {
    this.refresh = refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.token = options.token ?? null;
    this.expiresAt = options.token ? Date.now() + this.ttlMs : 0;
  }

  /** Currently cached token, if any. */
  current(): string | null {
    return this.token;
  }

  /** Number of refreshes started so far. */
  get refreshCount(): number {
    return this.started;
  }

  /** Resolve a usable token, refreshing at most once concurrently. */
  async get(): Promise<string> {
    if (this.token !== null && Date.now() < this.expiresAt) {
      return this.token;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    this.started += 1;
    const pending = this.refresh().then(
      (fresh: string) => {
        this.token = fresh;
        this.expiresAt = Date.now() + this.ttlMs;
        this.inflight = null;
        return fresh;
      },
      (error: unknown) => {
        this.inflight = null;
        throw error;
      }
    );
    this.inflight = pending;
    return pending;
  }

  /** Drop the cached token so the next call refreshes. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}
