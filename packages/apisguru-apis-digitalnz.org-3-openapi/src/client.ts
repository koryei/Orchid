/**
 * Zero-dependency TypeScript SDK for the DigitalNZ Record API
 * (`apisguru-apis-digitalnz.org-3-openapi`).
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
  { method: "GET", path: "/records.{format}", operationId: "searchRecords" },
  { method: "GET", path: "/records/{record_id}.{format}", operationId: "getRecord" },
  {
    method: "GET",
    path: "/records/{record_id}/more_like_this.{format}",
    operationId: "moreLikeThis",
  },
];

/** Response serialisation supported by every DigitalNZ endpoint. */
export type Format = "json" | "xml";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Scalar or repeated value accepted as a query-string parameter. */
export type QueryInput = QueryValue | readonly (string | number | boolean)[];

/** Facet field names accepted by `GET /records.{format}`. */
export type Facet =
  | "category"
  | "content_partner"
  | "display_collection"
  | "collection"
  | "creator"
  | "placename"
  | "date"
  | "year"
  | "decade"
  | "century"
  | "language"
  | "rights"
  | "usage"
  | "copyright"
  | "subject"
  | "format"
  | "dc_type";

/** Record category tabs used across digitalnz.org. */
export type Category =
  | "Newspapers"
  | "Images"
  | "Books"
  | "Articles"
  | "Journals"
  | "Archives"
  | "Audio"
  | "Other"
  | "Manuscripts"
  | "Reference sources"
  | "Research papers"
  | "Videos"
  | "Music Score"
  | "Groups"
  | "Data"
  | "Websites"
  | "Sets";

/** One geographic location attached to a record. */
export interface RecordLocation {
  readonly comment?: string;
  readonly lat?: number;
  readonly lng?: number;
  readonly placename?: string;
}

/** A DigitalNZ metadata record. */
export interface DigitalNzRecord {
  readonly id?: number;
  readonly title?: string;
  readonly description?: string;
  readonly category?: readonly Category[];
  readonly collection?: readonly string[];
  readonly collection_title?: readonly string[];
  readonly content_partner?: readonly string[];
  readonly copyright?: readonly string[];
  readonly created_at?: string;
  readonly creator?: readonly string[];
  readonly date?: readonly string[];
  readonly dc_identifier?: readonly string[];
  readonly display_collection?: string;
  readonly display_content_partner?: string;
  readonly display_date?: string;
  readonly landing_url?: string;
  readonly large_thumbnail_url?: string;
  readonly locations?: readonly RecordLocation[];
  readonly primary_collection?: readonly string[];
  readonly rights?: string;
  readonly rights_url?: readonly string[];
  readonly source_url?: string;
  readonly subject?: readonly string[];
  readonly thumbnail_url?: string;
  readonly updated_at?: string;
  readonly usage?: readonly string[];
}

/** Facet counts keyed by facet value. */
export type FacetCounts = Record<string, Record<string, number>>;

/** Payload of `GET /records.{format}`. */
export interface SearchResult {
  readonly facets?: FacetCounts;
  readonly page?: number;
  readonly per_page?: number;
  readonly records?: readonly DigitalNzRecord[];
  readonly request_url?: string;
  readonly result_count?: number;
}

/** Payload of `GET /records/{record_id}/more_like_this.{format}`. */
export interface MoreLikeThisResult {
  readonly page?: number;
  readonly per_page?: number;
  readonly records?: readonly DigitalNzRecord[];
  readonly request_url?: string;
  readonly result_count?: number;
}

/** Error envelope returned by the API. */
export interface ApiErrorBody {
  readonly errors?: string | readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `Authentication-Token` header. */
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

/** Parameters shared by every endpoint. */
export interface CommonParams {
  /** Response serialisation (path parameter, default `json`). */
  format?: Format;
  /** Comma-separated whitelist of fields to return, or `verbose`. */
  fields?: string;
  /** API key passed as a query parameter instead of the header. */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.searchRecords}. */
export interface SearchParams extends CommonParams {
  /** Free-text query with boolean operators, `-` exclusion and `*` wildcards. */
  text?: string;
  /** Category tabs, e.g. `["Images", "Audio"]`. */
  category?: readonly Category[];
  contentPartner?: readonly string[];
  primaryCollection?: readonly string[];
  collection?: readonly string[];
  usage?: readonly string[];
  subject?: readonly string[];
  dcType?: readonly string[];
  /** `and[format][]` filter (distinct from the response `format`). */
  mediaFormat?: readonly string[];
  placename?: readonly string[];
  creator?: readonly string[];
  title?: readonly string[];
  date?: string;
  year?: string;
  decade?: string;
  century?: string;
  /** `without[{filter_field}]` exclusions, e.g. `{ primary_collection: "Papers Past" }`. */
  without?: Record<string, QueryValue>;
  /** `and[or][{filter_field}][]` multi-select OR filters per field. */
  or?: Record<string, readonly string[]>;
  isCommercialUse?: boolean;
  hasLargeThumbnailUrl?: "Y";
  hasLatLng?: boolean;
  /** Bounding box ordered north, west, south, east. */
  geoBbox?: string;
  sort?: "syndication_date" | "date";
  direction?: "asc" | "desc";
  page?: number;
  perPage?: number;
  facets?: readonly Facet[];
  facetsPage?: number;
  facetsPerPage?: number;
  excludeFiltersFromFacets?: boolean;
}

/** Parameters accepted by {@link OrchidClient.getRecord}. */
export interface RecordParams extends CommonParams {}

/** Parameters accepted by {@link OrchidClient.moreLikeThis}. */
export interface MoreLikeThisParams extends CommonParams {
  /** Comma-separated fields used to evaluate relatedness (`title`, `subject`). */
  mltFields?: string;
  /** Filter expression using the same syntax as `GET /records`. */
  filtering?: string;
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

const DEFAULT_BASE_URL = "https://api.digitalnz.org/v3";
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

function isXml(contentType: string): boolean {
  const type = contentType.toLowerCase();
  return type.includes("xml") && !type.includes("json");
}

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (isXml(contentType)) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && !contentType.toLowerCase().includes("text/plain")) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toQuery(entries: Record<string, QueryInput>): Record<string, QueryValue | readonly string[]> {
  const out: Record<string, QueryValue | readonly string[]> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        continue;
      }
      out[key] = value.map((item) => String(item));
      continue;
    }
    out[key] = value as QueryValue;
  }
  return out;
}

/**
 * Typed client for the DigitalNZ Record API.
 *
 * When `format` is `"xml"` the API answers with XML, so the methods resolve with
 * the raw XML string instead of the decoded JSON object.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.DIGITALNZ_KEY });
 * const page = await client.searchRecords({ text: "wainuiomata", facets: ["category"] });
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue | readonly string[]>): URL {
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /records.{format}` — run queries against the metadata search service. */
  async searchRecords(params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchResult> {
    const query = this.searchQuery(params);
    return (await this.request("GET", `/records.${params.format ?? "json"}`, query, options)) as SearchResult;
  }

  /** `GET /records/{record_id}.{format}` — metadata of a single record. */
  async getRecord(
    recordId: number | string,
    params: RecordParams = {},
    options: RequestOptions = {}
  ): Promise<DigitalNzRecord> {
    const path = `/records/${encodeURIComponent(String(recordId))}.${params.format ?? "json"}`;
    return (await this.request("GET", path, this.commonQuery(params), options)) as DigitalNzRecord;
  }

  /** `GET /records/{record_id}/more_like_this.{format}` — similar records. */
  async moreLikeThis(
    recordId: number | string,
    params: MoreLikeThisParams = {},
    options: RequestOptions = {}
  ): Promise<MoreLikeThisResult> {
    const path = `/records/${encodeURIComponent(String(recordId))}/more_like_this.${params.format ?? "json"}`;
    const query = toQuery({
      ...this.commonQuery(params),
      mlt_fields: params.mltFields,
      filtering: params.filtering,
    });
    return (await this.request("GET", path, query, options)) as MoreLikeThisResult;
  }

  private commonQuery(params: CommonParams): Record<string, QueryValue | readonly string[]> {
    return toQuery({ fields: params.fields, api_key: params.apiKey });
  }

  private searchQuery(params: SearchParams): Record<string, QueryValue | readonly string[]> {
    const query: Record<string, QueryInput> = {
      ...this.commonQuery(params),
      text: params.text,
      "and[category][]": params.category,
      "and[content_partner][]": params.contentPartner,
      "and[primary_collection][]": params.primaryCollection,
      "and[collection][]": params.collection,
      "and[usage][]": params.usage,
      "and[subject][]": params.subject,
      "and[dc_type][]": params.dcType,
      "and[format][]": params.mediaFormat,
      "and[placename][]": params.placename,
      "and[creator][]": params.creator,
      "and[title][]": params.title,
      "and[date]": params.date,
      "and[year]": params.year,
      "and[decade]": params.decade,
      "and[century]": params.century,
      "and[is_commercial_use]": params.isCommercialUse,
      "and[has_large_thumbnail_url]": params.hasLargeThumbnailUrl,
      "and[has_lat_lng]": params.hasLatLng,
      geo_bbox: params.geoBbox,
      sort: params.sort,
      direction: params.direction,
      page: params.page,
      per_page: params.perPage,
      facets: params.facets?.join(","),
      facets_page: params.facetsPage,
      facets_per_page: params.facetsPerPage,
      exclude_filters_from_facets: params.excludeFiltersFromFacets,
    };
    for (const [field, value] of Object.entries(params.without ?? {})) {
      query[`without[${field}]`] = value;
    }
    for (const [field, values] of Object.entries(params.or ?? {})) {
      query[`and[or][${field}][]`] = values;
    }
    return toQuery(query);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue | readonly string[]>,
    options: RequestOptions
  ): Promise<unknown> {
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("Authentication-Token", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json, application/xml;q=0.9");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, response.ok, contentType);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
