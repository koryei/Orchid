/**
 * Zero-dependency TypeScript SDK for the Flinkster API NG
 * (`apisguru-apis-deutschebahn.com-flinkster-v1-swagger`).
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
  { method: "GET", path: "/areas", operationId: "listAreas" },
  { method: "GET", path: "/areas/{areaUID}", operationId: "getArea" },
  { method: "GET", path: "/bookingproposals", operationId: "listBookingProposals" },
  { method: "GET", path: "/index", operationId: "getIndex" },
  {
    method: "GET",
    path: "/providernetworks/{providernetworkUID}/categories",
    operationId: "listCategories",
  },
  {
    method: "GET",
    path: "/providernetworks/{providernetworkUID}/categories/{categoryUID}",
    operationId: "getCategory",
  },
  { method: "GET", path: "/providernetworks/{providernetworkUID}/prices", operationId: "getPrices" },
  {
    method: "GET",
    path: "/providernetworks/{providernetworkUID}/rentalobjects/{rentalObjectUID}",
    operationId: "getRentalObject",
  },
  { method: "GET", path: "/providernetworks/{uid}", operationId: "getProviderNetwork" },
  { method: "GET", path: "/providers/{uid}", operationId: "getProvider" },
];

/** Web Standard fetch signature the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters keyed by their OpenAPI placeholder name. */
export type PathParams = Readonly<Record<string, string>>;

/** Hypermedia link entry. */
export interface LinkJO {
  href?: string;
  rel?: string;
  verb?: string;
}

/** Postal address of an area. */
export interface AddressJO {
  city?: string;
  district?: string;
  isoCountryCode?: string;
  number?: string;
  street?: string;
  zip?: string;
}

/** Longitude / latitude / altitude triple. */
export interface LngLatAlt {
  altitude?: number;
  latitude?: number;
  longitude?: number;
}

/** GeoJSON envelope shared by every geometry. */
export interface GeoJsonObject {
  bbox?: number[];
  crs?: { properties?: Record<string, unknown>; type?: string };
}

/** Geometry of an area. */
export interface GeometryJO {
  centroid?: { bbox?: number[]; coordinates?: LngLatAlt; crs?: { type?: string }; type?: string };
  position?: GeoJsonObject;
}

/** Provider information. */
export interface ProviderJO {
  _links?: LinkJO[];
  attributes?: Record<string, unknown>;
  description?: string;
  expand?: string;
  href?: string;
  name?: string;
  uid?: string;
}

/** Area (station, operation area, parking area, gas station). */
export interface AreaJO {
  _links?: LinkJO[];
  address?: AddressJO;
  attributes?: Record<string, unknown>;
  description?: string;
  expand?: string;
  geometry?: GeometryJO;
  href?: string;
  name?: string;
  provider?: ProviderJO;
  providerAreaId?: string;
  providerNetworkIds?: number[];
  type?: "STATION" | "OPERATIONAREA" | "PARKINGAREA" | "GASSTATION" | "UNKNOWN";
  uid?: string;
}

/** A price offer. */
export interface PriceJO {
  _links?: LinkJO[];
  attributes?: Record<string, unknown>;
  currency?: string;
  description?: string;
  expand?: string;
  grossamount?: number;
  href?: string;
  interval?: number;
  name?: string;
  preferredprice?: boolean;
  taxrate?: number;
  type?: "TIME" | "DISTANCE";
  uid?: string;
}

/** Category of a rental object. */
export interface CategoryJO {
  _links?: LinkJO[];
  attributes?: Record<string, unknown>;
  description?: string;
  expand?: string;
  href?: string;
  name?: string;
  price?: PriceJO[];
  uid?: string;
}

/** Generic resource payload. */
export interface JsonObject {
  _links?: LinkJO[];
  attributes?: Record<string, unknown>;
  description?: string;
  expand?: string;
  href?: string;
  name?: string;
  uid?: string;
}

/** Collection envelope with paging information. */
export interface JsonCollection {
  _links?: LinkJO[];
  href?: string;
  items?: JsonObject[];
  limit?: number;
  offset?: number;
  size?: number;
}

/** Collection envelope carrying price items. */
export interface JsonCollectionPriceJO {
  _links?: LinkJO[];
  href?: string;
  items?: PriceJO[];
  limit?: number;
  offset?: number;
  size?: number;
}

/** Rental object (vehicle, pool, bike, pedelec). */
export interface RentalObjectJO {
  _links?: LinkJO[];
  attributes?: Record<string, unknown>;
  category?: CategoryJO;
  description?: string;
  expand?: string;
  href?: string;
  name?: string;
  provider?: ProviderJO;
  providerNetworkIds?: number[];
  providerRentalObjectId?: string;
  rentalModel?: "FREEFLOATING" | "FREEFLOATINGWITHSTATION" | "STATIONBASED" | "PARKINGAREA" | "UNKNOWN";
  type?: "VEHICLE" | "VEHICLEPOOL" | "BIKE" | "PEDELEC" | "UNKNOWN";
  uid?: string;
}

/** A bookable proposal combining area, rental object and price. */
export interface BookingProposalJO {
  _links?: LinkJO[];
  area?: AreaJO;
  attributes?: Record<string, unknown>;
  description?: string;
  distance?: number;
  expand?: string;
  href?: string;
  name?: string;
  position?: GeoJsonObject;
  price?: JsonCollectionPriceJO;
  rentalObject?: RentalObjectJO;
  uid?: string;
}

/** Error envelope returned by the API. */
export interface ErrorJO {
  attributes?: Record<string, string>;
  code?: number;
  level?: "INFO" | "WARNING" | "ERROR";
  message?: string;
  name?: string;
}

/** Shared proximity / paging parameters of the area search. */
export interface AreaQuery {
  lat?: number;
  lon?: number;
  radius?: number;
  offset?: number;
  limit?: number;
  expand?: string;
  type?: string;
  provider?: string;
  providernetwork?: string;
}

/** Parameters of the booking proposal search. */
export interface BookingProposalQuery {
  lat?: number;
  lon?: number;
  radius?: number;
  offset?: number;
  limit?: number;
  providernetwork?: string;
  begin?: string;
  end?: string;
  expand?: string;
  view?: string;
}

/** Parameters accepted by collection lookups. */
export interface ExpandQuery {
  expand?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://api.deutschebahn.com/flinkster-api-ng/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Substitute `{name}` placeholders, throwing when a required value is missing. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Flinkster API NG.
 *
 * @example
 * const client = new OrchidClient();
 * const areas = await client.listAreas({ lat: 52.5, lon: 13.4, radius: 500 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /areas` — search areas by location and provider criteria. */
  async listAreas(params: AreaQuery = {}, options: RequestOptions = {}): Promise<AreaJO> {
    return this.request<AreaJO>("GET", "/areas", this.areaQuery(params), options);
  }

  /** `GET /areas/{areaUID}` — fetch a single area by UID. */
  async getArea(areaUID: string, params: ExpandQuery = {}, options: RequestOptions = {}): Promise<AreaJO> {
    return this.request<AreaJO>(
      "GET",
      fillPath("/areas/{areaUID}", { areaUID }),
      { expand: params.expand },
      options
    );
  }

  /** `GET /bookingproposals` — query bookable rental objects. */
  async listBookingProposals(
    params: BookingProposalQuery = {},
    options: RequestOptions = {}
  ): Promise<BookingProposalJO> {
    return this.request<BookingProposalJO>(
      "GET",
      "/bookingproposals",
      {
        lat: params.lat,
        lon: params.lon,
        radius: params.radius,
        offset: params.offset,
        limit: params.limit,
        providernetwork: params.providernetwork,
        begin: params.begin,
        end: params.end,
        expand: params.expand,
        view: params.view,
      },
      options
    );
  }

  /** `GET /index` — service index of the API. */
  async getIndex(options: RequestOptions = {}): Promise<JsonCollection> {
    return this.request<JsonCollection>("GET", "/index", {}, options);
  }

  /** `GET /providernetworks/{providernetworkUID}/categories` — list categories. */
  async listCategories(
    providernetworkUID: string,
    params: ExpandQuery = {},
    options: RequestOptions = {}
  ): Promise<CategoryJO> {
    return this.request<CategoryJO>(
      "GET",
      fillPath("/providernetworks/{providernetworkUID}/categories", { providernetworkUID }),
      { expand: params.expand },
      options
    );
  }

  /** `GET /providernetworks/{providernetworkUID}/categories/{categoryUID}`. */
  async getCategory(
    providernetworkUID: string,
    categoryUID: string,
    params: ExpandQuery = {},
    options: RequestOptions = {}
  ): Promise<CategoryJO> {
    return this.request<CategoryJO>(
      "GET",
      fillPath("/providernetworks/{providernetworkUID}/categories/{categoryUID}", {
        providernetworkUID,
        categoryUID,
      }),
      { expand: params.expand },
      options
    );
  }

  /** `GET /providernetworks/{providernetworkUID}/prices` — price information. */
  async getPrices(
    providernetworkUID: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<RentalObjectJO> {
    return this.request<RentalObjectJO>(
      "GET",
      fillPath("/providernetworks/{providernetworkUID}/prices", { providernetworkUID }),
      query,
      options
    );
  }

  /** `GET /providernetworks/{providernetworkUID}/rentalobjects/{rentalObjectUID}`. */
  async getRentalObject(
    providernetworkUID: string,
    rentalObjectUID: string,
    params: ExpandQuery = {},
    options: RequestOptions = {}
  ): Promise<RentalObjectJO> {
    return this.request<RentalObjectJO>(
      "GET",
      fillPath("/providernetworks/{providernetworkUID}/rentalobjects/{rentalObjectUID}", {
        providernetworkUID,
        rentalObjectUID,
      }),
      { expand: params.expand },
      options
    );
  }

  /** `GET /providernetworks/{uid}` — provider network resources. */
  async getProviderNetwork(uid: string, options: RequestOptions = {}): Promise<RentalObjectJO> {
    return this.request<RentalObjectJO>("GET", fillPath("/providernetworks/{uid}", { uid }), {}, options);
  }

  /** `GET /providers/{uid}` — provider resources. */
  async getProvider(uid: string, options: RequestOptions = {}): Promise<RentalObjectJO> {
    return this.request<RentalObjectJO>("GET", fillPath("/providers/{uid}", { uid }), {}, options);
  }

  private areaQuery(params: AreaQuery): Record<string, QueryValue> {
    return {
      lat: params.lat,
      lon: params.lon,
      radius: params.radius,
      offset: params.offset,
      limit: params.limit,
      expand: params.expand,
      type: params.type,
      provider: params.provider,
      providernetwork: params.providernetwork,
    };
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
        headers.set("Accept", "application/json");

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
