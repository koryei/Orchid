/**
 * Zero-dependency TypeScript SDK for the CIS Automotive API
 * (`apisguru-apis-autodealerdata.com-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once, as a row of the table below, and served
 * by one generic request pipeline.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `[method, path, operationId]` rows: the whole endpoint table in one place. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", "/daysSupply", "daysSupply_daysSupply_get"],
  ["GET", "/daysToSell", "daysToSell_daysToSell_get"],
  ["GET", "/getBrands", "getBrandNames_getBrands_get"],
  ["GET", "/getDealers", "getDealers_getDealers_get"],
  ["GET", "/getDealersByID", "getDealers_getDealersByID_get"],
  ["GET", "/getDealersByRegion", "getDealers_getDealersByRegion_get"],
  ["GET", "/getInactiveModels", "getModelNamesAll_getInactiveModels_get"],
  ["GET", "/getModels", "getModelNames_getModels_get"],
  ["GET", "/getRegionBrandMarketShare", "getRegionBrandMarketShare_getRegionBrandMarketShare_get"],
  ["GET", "/getRegionMarketShare", "getRegionMarketShare_getRegionMarketShare_get"],
  ["GET", "/getRegions", "getRegions_getRegions_get"],
  ["GET", "/getSubUserKeys", "getSubUserKeys_getSubUserKeys_get"],
  ["GET", "/getToken", "makeToken_getToken_get"],
  ["POST", "/getToken", "makeToken_getToken_post"],
  ["GET", "/listPrice", "getAvgListPrice_listPrice_get"],
  ["GET", "/listings", "getListingsByDealer_listings_get"],
  ["GET", "/listings2", "getListings2_listings2_get"],
  ["GET", "/listingsByDate", "getListingsByDealer_listingsByDate_get"],
  ["GET", "/listingsByRegion", "getListingsByRegion_listingsByRegion_get"],
  ["GET", "/listingsByRegionAndDate", "getListingsByRegionAndDate_listingsByRegionAndDate_get"],
  ["GET", "/listingsByZipCode", "listingsByZipCode_listingsByZipCode_get"],
  ["GET", "/listingsByZipCodeAndDate", "listingsByZipCodeAndDate_listingsByZipCodeAndDate_get"],
  ["POST", "/makeSubUserKey", "makeSubUserKey_makeSubUserKey_post"],
  ["GET", "/modelYearDist", "getModelUsedDist_modelYearDist_get"],
  ["GET", "/regionDailySales", "getDealerSales_regionDailySales_get"],
  ["GET", "/regionSales", "getDealerSales_regionSales_get"],
  ["PUT", "/revokeSubUserKey", "revokeSubUserKey_revokeSubUserKey_put"],
  ["GET", "/salePrice", "getAvgSalePrice_salePrice_get"],
  ["GET", "/salePriceHistogram", "getModelSaleBuckets_salePriceHistogram_get"],
  ["GET", "/similarSalePrice", "getMarket3_similarSalePrice_get"],
  ["GET", "/topModels", "getTopModels_topModels_get"],
  ["GET", "/valuation", "getMarket4_valuation_get"],
  ["GET", "/vehicleHistory", "getHistory2_vehicleHistory_get"],
  ["GET", "/vehicleSeen", "getVehicleSeen_vehicleSeen_get"],
  ["GET", "/vinDecode", "vinDecode_vinDecode_get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/** Parameters of `/getToken` (GET and POST) and `/getSubUserKeys`. */
export type TokenParams = CredentialParams;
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

/** Parameters carrying a VIN (`/vehicleHistory`, `/vehicleSeen`, `/vinDecode`). */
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

const JWT_RE = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi;
const PAIR_RE = /\b(jwt|apiKey|api_key|token|access_token|refresh_token|secret|password)=([^&\s"']+)/gi;
const FIELD_RE = /"((?:[A-Za-z_]*(?:key|token|secret|password|jwt)[A-Za-z_]*))"\s*:\s*"[^"]*"/gi;

/** Remove credentials and bearer tokens from anything that may reach a log or an error. */
export function redact(input: string): string {
  return input
    .replace(JWT_RE, "[REDACTED_JWT]")
    .replace(BEARER_RE, "Bearer [REDACTED]")
    .replace(PAIR_RE, "$1=[REDACTED]")
    .replace(FIELD_RE, (_match: string, name: string) => `"${name}":"[REDACTED]"`);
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

const BAD_SEGMENT = /[\\/\r\n\0]|\.\.|%2e|%2f|%5c|%00/i;

function fillPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const raw = params[name];
    if (raw === undefined || raw === null || String(raw).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const value = String(raw);
    if (value === "." || BAD_SEGMENT.test(value)) {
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
 * Typed client for the CIS Automotive API. Every operation of the OpenAPI
 * document is reachable through {@link OrchidClient.call} (see
 * `SDK_ENDPOINTS`), and the semantic MCP server in `./mcp` wraps the same
 * generic request pipeline.
 *
 * @example
 * const client = new OrchidClient();
 * const token = await client.call<JSONWebToken>("GET", "/getToken", { query: { apiID: id, apiKey: key } });
 * const brands = await client.call<DataResponse<string[]>>("GET", "/getBrands", { query: { jwt: token.token } });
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

/**
 * Typed method surface of {@link OrchidClient}. These declarations are erased
 * at build time: the actual methods are installed on the prototype below from
 * the same endpoint table, so one implementation serves every operation.
 */
export interface OrchidClient {
  getToken(params: TokenParams, options?: RequestOptions): Promise<JSONWebToken>;
  postToken(params: TokenParams, options?: RequestOptions): Promise<JSONWebToken>;
  getSubUserKeys(params: SubUserKeysParams, options?: RequestOptions): Promise<GenericResponse>;
  makeSubUserKey(
    params: MakeSubUserKeyParams,
    body: EndpointList,
    options?: RequestOptions
  ): Promise<SubUserJSONWebToken>;
  revokeSubUserKey(params: RevokeSubUserKeyParams, options?: RequestOptions): Promise<GenericResponse>;
  getBrands(params: JwtParams, options?: RequestOptions): Promise<DataResponse<string[]>>;
  getModels(params: BrandParams, options?: RequestOptions): Promise<DataResponse<ModelDict[]>>;
  getInactiveModels(params: BrandParams, options?: RequestOptions): Promise<DataResponse<ModelDict[]>>;
  getRegions(params: JwtParams, options?: RequestOptions): Promise<DataResponse<string[]>>;
  getDealers(params: DealersByZipParams, options?: RequestOptions): Promise<DataResponse<DealershipData[]>>;
  getDealersByID(params: DealersByIDParams, options?: RequestOptions): Promise<DataResponse<DealershipData[]>>;
  getDealersByRegion(
    params: DealersByRegionParams,
    options?: RequestOptions
  ): Promise<DataResponse<DealershipDataPaginated>>;
  daysSupply(params: BrandRegionParams, options?: RequestOptions): Promise<GenericResponse>;
  daysToSell(params: BrandRegionParams, options?: RequestOptions): Promise<GenericResponse>;
  listPrice(params: BrandRegionParams, options?: RequestOptions): Promise<DataResponse<BasicModelStats[]>>;
  salePrice(params: BrandRegionParams, options?: RequestOptions): Promise<DataResponse<BasicModelStats[]>>;
  salePriceHistogram(params: ModelDistParams, options?: RequestOptions): Promise<DataResponse<BucketEntry[]>>;
  modelYearDist(params: ModelDistParams, options?: RequestOptions): Promise<DataResponse<ModelYearDistEntry[]>>;
  getRegionBrandMarketShare(params: BrandRegionParams, options?: RequestOptions): Promise<GenericResponse>;
  getRegionMarketShare(params: RegionParams, options?: RequestOptions): Promise<GenericResponse>;
  topModels(params: RegionParams, options?: RequestOptions): Promise<DataResponse<TopModelEntry[]>>;
  regionDailySales(params: RegionDailySalesParams, options?: RequestOptions): Promise<GenericResponse>;
  regionSales(params: RegionSalesParams, options?: RequestOptions): Promise<GenericResponse>;
  listings(params: ListingsParams, options?: RequestOptions): Promise<ListingResp>;
  listings2(params: Listings2Params, options?: RequestOptions): Promise<ListingResp>;
  listingsByDate(params: ListingsByDateParams, options?: RequestOptions): Promise<ListingResp>;
  listingsByRegion(params: ListingsByRegionParams, options?: RequestOptions): Promise<ListingResp>;
  listingsByRegionAndDate(params: ListingsByRegionAndDateParams, options?: RequestOptions): Promise<ListingResp>;
  listingsByZipCode(params: ListingsByZipCodeParams, options?: RequestOptions): Promise<ListingResp>;
  listingsByZipCodeAndDate(params: ListingsByZipCodeAndDateParams, options?: RequestOptions): Promise<ListingResp>;
  similarSalePrice(params: SimilarSalePriceParams, options?: RequestOptions): Promise<SimilarSalePriceResp>;
  valuation(params: ValuationParams, options?: RequestOptions): Promise<SimilarSalePriceResp>;
  vehicleHistory(params: VinParams, options?: RequestOptions): Promise<DataResponse<VehHistoryData>>;
  vehicleSeen(params: VehicleSeenParams, options?: RequestOptions): Promise<DataResponse<boolean>>;
  vinDecode(params: VinDecodeParams, options?: RequestOptions): Promise<GenericResponse>;
}

/** Shape of a generated operation method. */
type OperationMethod = (
  this: OrchidClient,
  params?: QueryParams,
  second?: unknown,
  third?: RequestOptions
) => Promise<unknown>;

const isOptions = (value: unknown): value is RequestOptions =>
  typeof value === "object" && value !== null && "signal" in value;

const prototype = OrchidClient.prototype as unknown as Record<string, OperationMethod>;
for (const [method, path] of ROWS) {
  const name = path === "/getToken" && method === "POST" ? "postToken" : path.slice(1);
  prototype[name] = function (
    this: OrchidClient,
    params?: QueryParams,
    second?: unknown,
    third?: RequestOptions
  ): Promise<unknown> {
    const options = third ?? (isOptions(second) ? second : undefined);
    const request: OperationRequest = { query: params, signal: options?.signal };
    if (method !== "GET" && second !== undefined && !isOptions(second)) {
      request.body = second;
    }
    return this.call(method, path, request);
  };
}
