/**
 * Zero-dependency TypeScript SDK for the SimplyRETS real-estate API
 * (`apisguru-apis-simplyrets.com-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/openhouses", operationId: "listOpenHouses" },
  { method: "GET", path: "/openhouses/{openHouseKey}", operationId: "getOpenHouse" },
  { method: "GET", path: "/properties", operationId: "listProperties" },
  { method: "GET", path: "/properties/{mlsId}", operationId: "getProperty" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Property types accepted by the listing filters. */
export type PropertyType = "residential" | "rental" | "multifamily" | "condominium" | "commercial" | "land" | "farm";

/** Listing statuses accepted by the property search. */
export type ListingStatus =
  | "Active"
  | "Pending"
  | "Closed"
  | "ActiveUnderContract"
  | "Hold"
  | "Withdrawn"
  | "Expired"
  | "Delete"
  | "Incomplete"
  | "ComingSoon";

/** Sort orders accepted by the listing and open house endpoints. */
export type SortOrder = "listprice" | "-listprice" | "listdate" | "-listdate" | "beds" | "-beds" | "baths" | "-baths";

/** Extra fields that can be requested with the `include` query parameter. */
export type IncludeField =
  | "association"
  | "agreement"
  | "garageSpaces"
  | "maintenanceExpense"
  | "parking"
  | "pool"
  | "rooms"
  | "taxYear"
  | "taxAnnualAmount";

/** Error payload returned by the API for non-2xx responses. */
export interface ErrorPayload {
  readonly error?: number;
  readonly message?: string;
}

/** Street address of a listing. */
export interface StreetAddress {
  readonly city?: string;
  readonly country?: string;
  readonly crossStreet?: string;
  readonly full?: string;
  readonly postalCode?: string;
  readonly state?: string;
  readonly streetName?: string;
  readonly streetNumber?: number;
  readonly streetNumberText?: string;
}

/** Geographic data of a listing. */
export interface GeographicData {
  readonly county?: string;
  readonly directions?: string;
  readonly lat?: number;
  readonly lng?: number;
  readonly marketArea?: string;
}

/** Contact information for an agent or office. */
export interface ContactInformation {
  readonly cell?: string;
  readonly email?: string;
  readonly office?: string;
}

/** Agent attached to a listing. */
export interface Agent {
  readonly contact?: ContactInformation;
  readonly firstName?: string;
  readonly id?: string;
  readonly lastName?: string;
}

/** Brokerage office attached to a listing. */
export interface Office {
  readonly brokerid?: string;
  readonly contact?: ContactInformation;
  readonly name?: string;
  readonly servingName?: string;
}

/** Home owners association data. */
export interface Association {
  readonly amenities?: string;
  readonly fee?: number;
  readonly name?: string;
}

/** MLS vendor data of a listing. */
export interface MlsInformation {
  readonly area?: string;
  readonly areaMinor?: string;
  readonly daysOnMarket?: number;
  readonly originatingSystemName?: string;
  readonly status?: string;
  readonly statusText?: string;
}

/** Physical property attributes. */
export interface Property {
  readonly accessibility?: string;
  readonly additionalRooms?: string;
  readonly area?: number;
  readonly areaSource?: string;
  readonly bathsFull?: number;
  readonly bathsHalf?: number;
  readonly bathsThreeQuarter?: number;
  readonly bedrooms?: number;
  readonly construction?: string;
  readonly cooling?: string;
  readonly exteriorFeatures?: string;
  readonly fireplaces?: number;
  readonly flooring?: string;
  readonly foundation?: string;
  readonly garageSpaces?: number;
  readonly heating?: string;
  readonly interiorFeatures?: string;
  readonly laundryFeatures?: string;
  readonly lotDescription?: string;
  readonly lotSize?: string;
  readonly lotSizeAcres?: number;
  readonly lotSizeArea?: number;
  readonly lotSizeAreaUnits?: string;
  readonly maintenanceExpense?: number;
  readonly occupantName?: string;
  readonly occupantType?: string;
  readonly ownerName?: string;
  readonly poolFeatures?: string;
  readonly roof?: string;
  readonly stories?: number;
  readonly style?: string;
  readonly subType?: string;
  readonly subTypeRaw?: string;
  readonly subdivision?: string;
  readonly type?: string;
  readonly view?: string;
  readonly water?: string;
  readonly yearBuilt?: number;
}

/** Sales data of a listing. */
export interface Sales {
  readonly agent?: string;
  readonly closeDate?: string;
  readonly closePrice?: number;
  readonly contractDate?: string;
  readonly office?: string;
}

/** School data of a listing. */
export interface School {
  readonly district?: string;
  readonly elementarySchool?: string;
  readonly highSchool?: string;
  readonly middleSchool?: string;
}

/** Tax data of a listing. */
export interface Tax {
  readonly id?: string;
  readonly taxAnnualAmount?: string;
  readonly taxYear?: number;
}

/** A single property listing. */
export interface Listing {
  readonly address?: StreetAddress;
  readonly agent?: Agent;
  readonly association?: Association;
  readonly coAgent?: Agent;
  readonly disclaimer?: string;
  readonly geo?: GeographicData;
  readonly leaseTerm?: string;
  readonly leaseType?: string;
  readonly listDate?: string;
  readonly listPrice?: number;
  readonly listingId?: string;
  readonly mls?: MlsInformation;
  readonly mlsId?: number;
  readonly modified?: string;
  readonly office?: Office;
  readonly photos?: readonly string[];
  readonly privateRemarks?: string;
  readonly property?: Property;
  readonly remarks?: string;
  readonly sales?: Sales;
  readonly school?: School;
  readonly showingInstructions?: string;
  readonly tax?: Tax;
  readonly virtualTourUrl?: string;
}

/** A single open house event. */
export interface OpenHouse {
  readonly description?: string;
  readonly endTime?: string;
  readonly inputId?: string;
  readonly listing?: Listing;
  readonly openHouseId?: string;
  readonly openHouseKey?: string;
  readonly refreshments?: string;
  readonly startTime?: string;
  readonly type?: string;
}

/** Filters shared by the open house and property search endpoints. */
export interface PaginationParams {
  /** Cursor for pagination. */
  lastId?: number;
  /** Number of records to return (default 20, max 500). */
  limit?: number;
  /** Offset into the result set. */
  offset?: number;
  /** Sort field, prefixed with `-` for descending order. */
  sort?: SortOrder;
}

/** Parameters accepted by {@link OrchidClient.listOpenHouses}. */
export interface OpenHousesParams extends PaginationParams {
  agent?: string;
  brokers?: readonly string[];
  cities?: readonly string[];
  include?: readonly string[];
  listingId?: string;
  minprice?: number;
  startdate?: string;
  type?: PropertyType;
}

/** Parameters accepted by {@link OrchidClient.getOpenHouse}. */
export interface OpenHouseParams {
  include?: readonly string[];
}

/** Parameters accepted by {@link OrchidClient.listProperties}. */
export interface PropertiesParams extends PaginationParams {
  agent?: string;
  brokers?: readonly string[];
  cities?: readonly string[];
  counties?: readonly string[];
  count?: number;
  features?: readonly string[];
  include?: readonly IncludeField[];
  maxarea?: number;
  maxbaths?: number;
  maxbeds?: number;
  maxdom?: number;
  maxprice?: number;
  minarea?: number;
  minbaths?: number;
  minbeds?: number;
  minprice?: number;
  minyear?: number;
  neighborhoods?: readonly string[];
  points?: readonly string[];
  postalCodes?: readonly string[];
  q?: string;
  status?: readonly ListingStatus[];
  subtype?: readonly string[];
  type?: readonly PropertyType[];
  vendor?: string;
  water?: string;
}

/** Parameters accepted by {@link OrchidClient.getProperty}. */
export interface PropertyParams {
  include?: readonly IncludeField[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic-auth user name. */
  username?: string;
  /** Basic-auth password. */
  password?: string;
  /** Media type sent in the `Accept` header (default `application/json`). */
  accept?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.simplyrets.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_ALPHABET[b0 >> 2];
    out += BASE64_ALPHABET[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "=" : BASE64_ALPHABET[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "=" : BASE64_ALPHABET[b2 & 63];
  }
  return out;
}

function basicAuth(username: string, password: string): string {
  return `Basic ${base64(new TextEncoder().encode(`${username}:${password}`))}`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function interpolate(path: string, params: Record<string, string | number>): string {
  const filled = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  if (filled.includes("{")) {
    throw new Error(`Unresolved path template: ${filled}`);
  }
  return filled;
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the SimplyRETS API.
 *
 * @example
 * const client = new OrchidClient({ username: "simplyrets", password: "simplyrets" });
 * const listings = await client.listProperties({ cities: ["Houston"], limit: 5 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly accept: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.accept = options.accept ?? "application/json";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /openhouses` — search open houses. */
  async listOpenHouses(params: OpenHousesParams = {}, options: RequestOptions = {}): Promise<OpenHouse[]> {
    return this.request<OpenHouse[]>("GET", "/openhouses", { ...params }, options);
  }

  /** `GET /openhouses/{openHouseKey}` — fetch a single open house. */
  async getOpenHouse(
    openHouseKey: number | string,
    params: OpenHouseParams = {},
    options: RequestOptions = {}
  ): Promise<OpenHouse> {
    return this.request<OpenHouse>(
      "GET",
      interpolate("/openhouses/{openHouseKey}", { openHouseKey }),
      { include: params.include },
      options
    );
  }

  /** `GET /properties` — search listings. */
  async listProperties(params: PropertiesParams = {}, options: RequestOptions = {}): Promise<Listing[]> {
    return this.request<Listing[]>("GET", "/properties", { ...params }, options);
  }

  /** `GET /properties/{mlsId}` — fetch a single listing. */
  async getProperty(mlsId: number | string, params: PropertyParams = {}, options: RequestOptions = {}): Promise<Listing> {
    return this.request<Listing>(
      "GET",
      interpolate("/properties/{mlsId}", { mlsId }),
      { include: params.include },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", this.accept);
        if (this.username !== undefined && this.password !== undefined) {
          headers.set("Authorization", basicAuth(this.username, this.password));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
