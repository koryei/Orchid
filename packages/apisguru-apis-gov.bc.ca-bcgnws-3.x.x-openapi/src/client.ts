/**
 * Zero-dependency TypeScript SDK for the BC Geographical Names Web Service
 * (`apisguru-apis-gov.bc.ca-bcgnws-3.x.x-openapi`).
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
  { method: "GET", path: "/featureCategories", operationId: "getFeatureCategories" },
  { method: "GET", path: "/featureClasses", operationId: "getFeatureClasses" },
  { method: "GET", path: "/featureTypes", operationId: "getFeatureTypes" },
  { method: "GET", path: "/features/{featureId}", operationId: "getFeatureById" },
  { method: "GET", path: "/nameAuthorities", operationId: "getNameAuthorities" },
  { method: "GET", path: "/names/changes", operationId: "searchNameChanges" },
  { method: "GET", path: "/names/decisions/recent", operationId: "searchRecentDecisions" },
  { method: "GET", path: "/names/decisions/year", operationId: "searchDecisionsByYear" },
  { method: "GET", path: "/names/inside", operationId: "searchInsideBoundingBox" },
  { method: "GET", path: "/names/near", operationId: "searchNearPoint" },
  { method: "GET", path: "/names/notOfficial/search", operationId: "searchUnofficialNames" },
  { method: "GET", path: "/names/official/search", operationId: "searchOfficialNames" },
  { method: "GET", path: "/names/search", operationId: "searchNames" },
  { method: "GET", path: "/names/{nameId}.{outputFormat}", operationId: "getNameById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Output format accepted by the taxonomy, authority and name resources. */
export type OutputFormat = "json" | "xml" | "kml" | "csv" | "html";

/** Spatial reference system codes supported by the name search resources. */
export type OutputSrs = 4326 | 4269 | 3005 | 3857 | 26907 | 26908 | 26909 | 26910 | 26911;

/** Sort order for name search results. */
export type SortBy = "relevance" | "name" | "featureType" | "decisionDate";

/** Verbosity of each returned name record. */
export type OutputStyle = "summary" | "detail";

/** A feature class, category or type record from the BCGNIS taxonomy. */
export interface TaxonomyEntry {
  readonly [key: string]: unknown;
}

/** Shared paging and projection options for the name search resources. */
export interface SearchOptions {
  /** Filter on the feature class code, or `*` for every class. */
  featureClass?: string;
  /** Filter on the feature category code, or `*` for every category. */
  featureCategory?: string;
  /** Filter on the feature type code, or `*` for every type. */
  featureType?: string;
  /** Sort order of the matching names. */
  sortBy?: SortBy;
  /** EPSG code of the spatial reference system used for output geometries. */
  outputSRS?: OutputSrs;
  /** `1` embeds the matching feature into each name record. */
  embed?: 0 | 1;
  /** Summary or detail projection of each name record. */
  outputStyle?: OutputStyle;
  /** Number of results to return (1-200). */
  itemsPerPage?: number;
  /** Index of the first record to return (>= 1). */
  startIndex?: number;
}

/** Parameters for the taxonomy, authority and general listing resources. */
export interface ListParams {
  /** The format of the output. */
  outputFormat: OutputFormat;
}

/** Parameters for {@link OrchidClient.searchNameChanges}. */
export interface NameChangesParams extends SearchOptions {
  outputFormat: "json" | "xml" | "kml" | "csv";
  /** Earliest date (YYYY-MM-DD) of the change window. */
  fromDate: string;
  /** Latest date (YYYY-MM-DD) of the change window. */
  toDate: string;
}

/** Parameters for {@link OrchidClient.searchRecentDecisions}. */
export interface RecentDecisionsParams extends SearchOptions {
  outputFormat: "json" | "xml" | "kml" | "csv";
  /** Size of the decision time window, in days. */
  days: number;
}

/** Parameters for {@link OrchidClient.searchDecisionsByYear}. */
export interface DecisionsByYearParams extends SearchOptions {
  outputFormat: "json" | "xml" | "kml" | "csv";
  /** Year in which naming decisions were made. */
  year: number;
}

/** Parameters for {@link OrchidClient.searchInsideBoundingBox}. */
export interface InsideParams extends SearchOptions {
  outputFormat: "json" | "xml" | "kml" | "csv";
  /** `minLongitude,minLatitude,maxLongitude,maxLatitude` (WGS84). */
  bbox: string;
}

/** Parameters for {@link OrchidClient.searchNearPoint}. */
export interface NearParams extends SearchOptions {
  outputFormat: "json" | "xml" | "kml" | "csv";
  /** Centre point as `longitude,latitude` (WGS84). */
  featurePoint: string;
  /** Radius in kilometres around the centre point. */
  distance: string;
}

/** Parameters for the official, unofficial and combined name searches. */
export interface NameSearchParams extends SearchOptions {
  outputFormat: "json" | "xml" | "kml" | "csv";
  /** Name text to search; `*` acts as a wildcard. */
  name: string;
  /** `1` restricts the search to exact spellings. */
  exactSpelling?: 0 | 1;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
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

/** The decoded body of a response. */
export type ApiResponseBody = unknown;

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

const DEFAULT_BASE_URL = "https://apps.gov.bc.ca/pub/bcgnws";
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
      return text;
    }
    return text;
  }
}

function encodeSegment(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the BC Geographical Names Web Service.
 *
 * @example
 * const client = new OrchidClient();
 * const classes = await client.getFeatureClasses({ outputFormat: "json" });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /featureCategories` — every feature category used by BCGNIS. */
  async getFeatureCategories(params: ListParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request("GET", "/featureCategories", { outputFormat: params.outputFormat }, options);
  }

  /** `GET /featureClasses` — every feature class used by BCGNIS. */
  async getFeatureClasses(params: ListParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request("GET", "/featureClasses", { outputFormat: params.outputFormat }, options);
  }

  /** `GET /featureTypes` — every feature type used by BCGNIS. */
  async getFeatureTypes(params: ListParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request("GET", "/featureTypes", { outputFormat: params.outputFormat }, options);
  }

  /** `GET /features/{featureId}` — one geographical feature (XML output). */
  async getFeatureById(featureId: number, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request("GET", `/features/${encodeSegment(featureId)}`, {}, options);
  }

  /** `GET /nameAuthorities` — every naming authority. */
  async getNameAuthorities(params: ListParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request("GET", "/nameAuthorities", { outputFormat: params.outputFormat }, options);
  }

  /** `GET /names/changes` — names whose metadata changed in a date window. */
  async searchNameChanges(params: NameChangesParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/changes",
      { ...searchQuery(params), outputFormat: params.outputFormat, fromDate: params.fromDate, toDate: params.toDate },
      options
    );
  }

  /** `GET /names/decisions/recent` — names affected by recent naming decisions. */
  async searchRecentDecisions(
    params: RecentDecisionsParams,
    options: RequestOptions = {}
  ): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/decisions/recent",
      { ...searchQuery(params), outputFormat: params.outputFormat, days: params.days },
      options
    );
  }

  /** `GET /names/decisions/year` — names affected by decisions in a given year. */
  async searchDecisionsByYear(
    params: DecisionsByYearParams,
    options: RequestOptions = {}
  ): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/decisions/year",
      { ...searchQuery(params), outputFormat: params.outputFormat, year: params.year },
      options
    );
  }

  /** `GET /names/inside` — names inside a geographic bounding box. */
  async searchInsideBoundingBox(params: InsideParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/inside",
      { ...searchQuery(params), outputFormat: params.outputFormat, bbox: params.bbox },
      options
    );
  }

  /** `GET /names/near` — names within a radius of a centre point. */
  async searchNearPoint(params: NearParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/near",
      {
        ...searchQuery(params),
        outputFormat: params.outputFormat,
        featurePoint: params.featurePoint,
        distance: params.distance,
      },
      options
    );
  }

  /** `GET /names/notOfficial/search` — unofficial names matching the text. */
  async searchUnofficialNames(params: NameSearchParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/notOfficial/search",
      { ...searchQuery(params), outputFormat: params.outputFormat, name: params.name, exactSpelling: params.exactSpelling },
      options
    );
  }

  /** `GET /names/official/search` — official names matching the text. */
  async searchOfficialNames(params: NameSearchParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/official/search",
      { ...searchQuery(params), outputFormat: params.outputFormat, name: params.name, exactSpelling: params.exactSpelling },
      options
    );
  }

  /** `GET /names/search` — official and unofficial names matching the text. */
  async searchNames(params: NameSearchParams, options: RequestOptions = {}): Promise<ApiResponseBody> {
    return this.request(
      "GET",
      "/names/search",
      { ...searchQuery(params), outputFormat: params.outputFormat, name: params.name, exactSpelling: params.exactSpelling },
      options
    );
  }

  /** `GET /names/{nameId}.{outputFormat}` — one name by identifier and format. */
  async getNameById(
    nameId: number,
    outputFormat: OutputFormat,
    options: RequestOptions = {}
  ): Promise<ApiResponseBody> {
    return this.request("GET", `/names/${encodeSegment(nameId)}.${encodeSegment(outputFormat)}`, {}, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<ApiResponseBody> {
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
          return parsed;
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

function searchQuery(params: SearchOptions): Record<string, QueryValue> {
  return {
    featureClass: params.featureClass,
    featureCategory: params.featureCategory,
    featureType: params.featureType,
    sortBy: params.sortBy,
    outputSRS: params.outputSRS,
    embed: params.embed,
    outputStyle: params.outputStyle,
    itemsPerPage: params.itemsPerPage,
    startIndex: params.startIndex,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
