/**
 * Zero-dependency TypeScript SDK for the BC Address Geocoder REST API
 * (`apisguru-apis-gov.bc.ca-geocoder-2.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Result serialisation format supported by every geocoder endpoint. */
export type OutputFormat = "json" | "geojson" | "xhtml" | "kml" | "gml" | "csv" | "shpz";

/** EPSG code of the output spatial reference system. */
export type OutputSRS = 4326 | 4269 | 3005 | 26907 | 26908 | 26909 | 26910 | 26911;

/** Nature of the address location that should be returned. */
export type LocationDescriptor =
  | "any"
  | "accessPoint"
  | "frontDoorPoint"
  | "parcelPoint"
  | "rooftopPoint"
  | "routingPoint";

/** Unit designator accepted by address queries. */
export type UnitDesignator =
  | "APT"
  | "BLDG"
  | "BSMT"
  | "FLR"
  | "LOBBY"
  | "LWR"
  | "PAD"
  | "PH"
  | "REAR"
  | "RM"
  | "SIDE"
  | "SITE"
  | "SUITE"
  | "TH"
  | "UNIT"
  | "UPPR";

/** Compass direction of a street, as used by Canadian addressing authorities. */
export type StreetDirection = "N" | "S" | "E" | "W" | "O" | "NE" | "NO" | "NW" | "SE" | "SO" | "SW";

/** accessPoint interpolation strategy. */
export type Interpolation = "adaptive" | "linear" | "none";

/** The 16 operations defined by the OpenAPI document, keyed by operation id. */
export const API = {
  geocodeAddress: { method: "GET", path: "/addresses.{outputFormat}", operationId: "geocodeAddress" },
  intersectionsNear: {
    method: "GET",
    path: "/intersections/near.{outputFormat}",
    operationId: "intersectionsNear",
  },
  intersectionsNearest: {
    method: "GET",
    path: "/intersections/nearest.{outputFormat}",
    operationId: "intersectionsNearest",
  },
  intersectionsWithin: {
    method: "GET",
    path: "/intersections/within.{outputFormat}",
    operationId: "intersectionsWithin",
  },
  getIntersection: {
    method: "GET",
    path: "/intersections/{intersectionID}.{outputFormat}",
    operationId: "getIntersection",
  },
  occupantAddresses: {
    method: "GET",
    path: "/occupants/addresses.{outputFormat}",
    operationId: "occupantAddresses",
  },
  occupantsNear: { method: "GET", path: "/occupants/near.{outputFormat}", operationId: "occupantsNear" },
  occupantsNearest: {
    method: "GET",
    path: "/occupants/nearest.{outputFormat}",
    operationId: "occupantsNearest",
  },
  occupantsWithin: {
    method: "GET",
    path: "/occupants/within.{outputFormat}",
    operationId: "occupantsWithin",
  },
  getOccupant: { method: "GET", path: "/occupants/{occupantID}.{outputFormat}", operationId: "getOccupant" },
  getSitePids: { method: "GET", path: "/parcels/pids/{siteID}.{outputFormat}", operationId: "getSitePids" },
  sitesNear: { method: "GET", path: "/sites/near.{outputFormat}", operationId: "sitesNear" },
  sitesNearest: { method: "GET", path: "/sites/nearest.{outputFormat}", operationId: "sitesNearest" },
  sitesWithin: { method: "GET", path: "/sites/within.{outputFormat}", operationId: "sitesWithin" },
  getSite: { method: "GET", path: "/sites/{siteID}.{outputFormat}", operationId: "getSite" },
  getSiteSubsites: {
    method: "GET",
    path: "/sites/{siteID}/subsites.{outputFormat}",
    operationId: "getSiteSubsites",
  },
} as const satisfies Record<string, EndpointSpec>;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(API);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of query-string parameter names to values. */
export type QueryRecord = Record<string, QueryValue>;

/** Query parameters shared by every geocoder endpoint. */
export type FormatParams = {
  outputFormat?: OutputFormat;
};

/** Format plus the geometry options common to most endpoints. */
export type CommonParams = FormatParams & {
  outputSRS?: OutputSRS;
  locationDescriptor?: LocationDescriptor;
  brief?: boolean;
  setBack?: number;
};

/** Parameters of `GET /addresses.{outputFormat}`. */
export type AddressParams = CommonParams & {
  addressString?: string;
  maxResults?: number;
  interpolation?: Interpolation;
  echo?: boolean;
  autoComplete?: boolean;
  minScore?: number;
  matchPrecision?: string;
  matchPrecisionNot?: string;
  siteName?: string;
  unitDesignator?: UnitDesignator;
  unitNumber?: string;
  unitNumberSuffix?: string;
  civicNumber?: string;
  civicNumberSuffix?: string;
  streetName?: string;
  streetType?: string;
  streetDirection?: StreetDirection;
  streetQualifier?: string;
  localityName?: string;
  provinceCode?: string;
  localities?: string;
  notLocalities?: string;
  bbox?: string;
  centre?: string;
  maxDistance?: number;
  extrapolate?: boolean;
  parcelPoint?: string;
};

/** Parameters of the occupant address lookup (adds tag filtering). */
export type OccupantAddressParams = AddressParams & {
  tags?: string;
};

/** Parameters of the point-centred endpoints. */
export type PointParams = CommonParams & {
  point: string;
  maxDistance?: number;
  maxResults?: number;
  minDegree?: number;
  maxDegree?: number;
  excludeUnits?: boolean;
  onlyCivic?: boolean;
  tags?: string;
};

/** Parameters of the bounding-box endpoints. */
export type BboxParams = CommonParams & {
  bbox: string;
  maxResults?: number;
  minDegree?: number;
  maxDegree?: number;
  excludeUnits?: boolean;
  onlyCivic?: boolean;
  tags?: string;
};

/** Parameters of `GET /sites/{siteID}.{outputFormat}` and friends. */
export type SiteParams = CommonParams & {
  siteID: string;
};

/** Parameters of `GET /intersections/{intersectionID}.{outputFormat}`. */
export type IntersectionParams = CommonParams & {
  intersectionID: string;
};

/** Parameters of `GET /occupants/{occupantID}.{outputFormat}`. */
export type OccupantParams = CommonParams & {
  occupantID: string;
};

/** Parameters of `GET /parcels/pids/{siteID}.{outputFormat}`. */
export type SitePidsParams = FormatParams & {
  siteID: string;
};

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `apikey` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://geocoder.api.gov.bc.ca";
const DEFAULT_OUTPUT_FORMAT: OutputFormat = "json";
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

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && contentType.includes("json")) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the BC Address Geocoder REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const sites = await client.sitesNearest({ point: "-123.3703,48.4306" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path and query record. */
  buildUrl(path: string, query?: QueryRecord): URL {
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

  /**
   * Invoke any endpoint of {@link SDK_ENDPOINTS}.
   *
   * Values matching a `{placeholder}` in the endpoint path are URL-encoded into
   * the path; every other value becomes a query-string parameter.
   */
  async call<T = unknown>(
    endpoint: EndpointSpec,
    params: QueryRecord = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const used = new Set<string>();
    const path = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const raw = params[name];
      const value = raw === undefined || raw === null || raw === "" ? (name === "outputFormat" ? DEFAULT_OUTPUT_FORMAT : undefined) : raw;
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      used.add(name);
      return encodeURIComponent(String(value));
    });
    const query: QueryRecord = {};
    for (const [key, value] of Object.entries(params)) {
      if (!used.has(key)) {
        query[key] = value;
      }
    }
    return this.request<T>(endpoint.method, path, query, options);
  }

  /** `GET /addresses.{outputFormat}` - geocode a civic or intersection address. */
  async geocodeAddress<T = unknown>(params: AddressParams = {}, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.geocodeAddress, params, options);
  }

  /** `GET /intersections/near.{outputFormat}` - intersections near a point. */
  async intersectionsNear<T = unknown>(params: PointParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.intersectionsNear, params, options);
  }

  /** `GET /intersections/nearest.{outputFormat}` - closest intersection to a point. */
  async intersectionsNearest<T = unknown>(params: PointParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.intersectionsNearest, params, options);
  }

  /** `GET /intersections/within.{outputFormat}` - intersections inside a bounding box. */
  async intersectionsWithin<T = unknown>(params: BboxParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.intersectionsWithin, params, options);
  }

  /** `GET /intersections/{intersectionID}.{outputFormat}` - one intersection by id. */
  async getIntersection<T = unknown>(
    params: IntersectionParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.call<T>(API.getIntersection, params, options);
  }

  /** `GET /occupants/addresses.{outputFormat}` - geocode an address and its occupants. */
  async occupantAddresses<T = unknown>(
    params: OccupantAddressParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.call<T>(API.occupantAddresses, params, options);
  }

  /** `GET /occupants/near.{outputFormat}` - occupants near a point. */
  async occupantsNear<T = unknown>(params: PointParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.occupantsNear, params, options);
  }

  /** `GET /occupants/nearest.{outputFormat}` - closest occupant to a point. */
  async occupantsNearest<T = unknown>(params: PointParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.occupantsNearest, params, options);
  }

  /** `GET /occupants/within.{outputFormat}` - occupants inside a bounding box. */
  async occupantsWithin<T = unknown>(params: BboxParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.occupantsWithin, params, options);
  }

  /** `GET /occupants/{occupantID}.{outputFormat}` - one occupant by id. */
  async getOccupant<T = unknown>(params: OccupantParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.getOccupant, params, options);
  }

  /** `GET /parcels/pids/{siteID}.{outputFormat}` - parcel identifiers of a site. */
  async getSitePids<T = string>(params: SitePidsParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.getSitePids, params, options);
  }

  /** `GET /sites/near.{outputFormat}` - sites near a point. */
  async sitesNear<T = unknown>(params: PointParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.sitesNear, params, options);
  }

  /** `GET /sites/nearest.{outputFormat}` - closest site to a point. */
  async sitesNearest<T = unknown>(params: PointParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.sitesNearest, params, options);
  }

  /** `GET /sites/within.{outputFormat}` - sites inside a bounding box. */
  async sitesWithin<T = unknown>(params: BboxParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.sitesWithin, params, options);
  }

  /** `GET /sites/{siteID}.{outputFormat}` - one site by id. */
  async getSite<T = unknown>(params: SiteParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.getSite, params, options);
  }

  /** `GET /sites/{siteID}/subsites.{outputFormat}` - all subsites of a site. */
  async getSiteSubsites<T = unknown>(params: SiteParams, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(API.getSiteSubsites, params, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryRecord,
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
        if (this.apiKey !== undefined) {
          headers.set("apikey", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, response.ok, contentType);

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
