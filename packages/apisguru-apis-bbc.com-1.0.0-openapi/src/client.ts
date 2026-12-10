/**
 * Zero-dependency TypeScript SDK for the BBC Nitro API
 * (`apisguru-apis-bbc.com-1.0.0-openapi`).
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
  { method: "GET", path: "/", operationId: "getAPI" },
  { method: "GET", path: "/availabilities", operationId: "listAvailability" },
  { method: "GET", path: "/broadcasts", operationId: "listBroadcasts" },
  { method: "GET", path: "/groups", operationId: "listGroups" },
  { method: "GET", path: "/images", operationId: "listImages" },
  { method: "GET", path: "/items", operationId: "listItems" },
  { method: "GET", path: "/master_brands", operationId: "listMasterbrands" },
  { method: "GET", path: "/people", operationId: "listPeople" },
  { method: "GET", path: "/pips", operationId: "listPips" },
  { method: "GET", path: "/programme_details", operationId: "listProgrammeDetails" },
  { method: "GET", path: "/programmes", operationId: "listProgrammes" },
  { method: "GET", path: "/promotions", operationId: "listPromotions" },
  { method: "GET", path: "/schedules", operationId: "listSchedules" },
  { method: "GET", path: "/schema", operationId: "getXSD" },
  { method: "GET", path: "/services", operationId: "listServices" },
  { method: "GET", path: "/v1/brands/{pid}", operationId: "Get_Raw_brand" },
  { method: "GET", path: "/v1/brands/{pid}/franchises/", operationId: "Get_Raw_brand franchises" },
  { method: "GET", path: "/v1/episodes/{pid}", operationId: "Get_Raw_episode" },
  { method: "GET", path: "/v1/episodes/{pid}/ancestors/", operationId: "Get_Raw_ancestors" },
  { method: "GET", path: "/v1/episodes/{pid}/formats/", operationId: "Get_Raw_formats" },
  { method: "GET", path: "/v1/episodes/{pid}/genre_groups/", operationId: "Get_Raw_genre_groups" },
  { method: "GET", path: "/v1/images/{pid}", operationId: "Get_Raw_image" },
  { method: "GET", path: "/v1/master_brands/{mbid}", operationId: "Get_Raw_masterbrand" },
  { method: "GET", path: "/v1/promotions/{pid}", operationId: "Get_Raw_promotion" },
  { method: "GET", path: "/versions", operationId: "listVersions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A single scalar query-string value. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays repeat the parameter). */
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined;

/** Free-form query-string bag accepted by every feed operation. */
export interface QueryParams {
  readonly [key: string]: QueryValue;
}

/** Shared paging parameters available on every paginated feed. */
export interface PagedParams extends QueryParams {
  /** which page of results to return (default 1) */
  page?: number;
  /** number of results in each page (max 300, default 10) */
  page_size?: number;
}

/** A Nitro response envelope: `results` plus optional paging metadata. */
export interface NitroResponse {
  readonly results?: Record<string, unknown>;
  readonly pagination?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Nitro API key, sent as the `api_key` query parameter. */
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

const DEFAULT_BASE_URL = "https://programmes.api.bbc.com/nitro/api";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the BBC Nitro API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.NITRO_KEY });
 * const programmes = await client.listProgrammes({ q: "doctor who", page_size: 5 });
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
  buildUrl(path: string, query?: QueryParams): URL {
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
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      url.searchParams.set("api_key", this.apiKey);
    }
    this.applyQuery(url, query);
    return url;
  }

  private applyQuery(url: URL, query?: QueryParams): void {
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value as readonly QueryScalar[]) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
  }

  /** `GET /` — get the API definition. */
  getApiDefinition(params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/", params, options);
  }

  /** `GET /availabilities` — on-demand availability for programmes and versions. */
  listAvailability(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/availabilities", params, options);
  }

  /** `GET /broadcasts` — metadata about linear broadcasts and services. */
  listBroadcasts(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/broadcasts", params, options);
  }

  /** `GET /groups` — collections, seasons, franchises and galleries. */
  listGroups(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/groups", params, options);
  }

  /** `GET /images` — metadata for images, particularly gallery images. */
  listImages(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/images", params, options);
  }

  /** `GET /items` — segments inside programmes: chapters, tracks and more. */
  listItems(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/items", params, options);
  }

  /** `GET /master_brands` — all Master Brands. */
  listMasterbrands(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/master_brands", params, options);
  }

  /** `GET /people` — people and groups contributing to programmes. */
  listPeople(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/people", params, options);
  }

  /** `GET /pips` — pips entities. */
  listPips(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/pips", params, options);
  }

  /** `GET /programme_details` — programme information for a single pid. */
  listProgrammeDetails(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/programme_details", params, options);
  }

  /** `GET /programmes` — brands, series, episodes and clips. */
  listProgrammes(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/programmes", params, options);
  }

  /** `GET /promotions` — short-term editorially curated promotions. */
  listPromotions(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/promotions", params, options);
  }

  /** `GET /schedules` — when and where programmes are shown. */
  listSchedules(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/schedules", params, options);
  }

  /** `GET /schema` — the Nitro XSD schema definition. */
  getSchema(params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/schema", params, options);
  }

  /** `GET /services` — linear broadcast services. */
  listServices(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/services", params, options);
  }

  /** `GET /v1/brands/{pid}` — raw brand document. */
  getRawBrand(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/brands/{pid}", { pid }), params, options);
  }

  /** `GET /v1/brands/{pid}/franchises/` — raw brand franchises. */
  getRawBrandFranchises(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/brands/{pid}/franchises/", { pid }), params, options);
  }

  /** `GET /v1/episodes/{pid}` — raw episode document. */
  getRawEpisode(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/episodes/{pid}", { pid }), params, options);
  }

  /** `GET /v1/episodes/{pid}/ancestors/` — raw ancestors. */
  getRawEpisodeAncestors(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/episodes/{pid}/ancestors/", { pid }), params, options);
  }

  /** `GET /v1/episodes/{pid}/formats/` — raw formats. */
  getRawEpisodeFormats(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/episodes/{pid}/formats/", { pid }), params, options);
  }

  /** `GET /v1/episodes/{pid}/genre_groups/` — raw genre groups. */
  getRawEpisodeGenreGroups(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/episodes/{pid}/genre_groups/", { pid }), params, options);
  }

  /** `GET /v1/images/{pid}` — raw image document. */
  getRawImage(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/images/{pid}", { pid }), params, options);
  }

  /** `GET /v1/master_brands/{mbid}` — raw masterbrand document. */
  getRawMasterbrand(mbid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/master_brands/{mbid}", { mbid }), params, options);
  }

  /** `GET /v1/promotions/{pid}` — raw promotion document. */
  getRawPromotion(pid: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send(fillPath("/v1/promotions/{pid}", { pid }), params, options);
  }

  /** `GET /versions` — editorial programme versions. */
  listVersions(params: PagedParams = {}, options: RequestOptions = {}): Promise<NitroResponse> {
    return this.send("/versions", params, options);
  }

  private async send(path: string, query: QueryParams, options: RequestOptions): Promise<NitroResponse> {
    const url = this.buildUrl(path, query);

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

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return (parsed ?? {}) as NitroResponse;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

    throw new Error(`Request failed: GET ${path}`);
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
