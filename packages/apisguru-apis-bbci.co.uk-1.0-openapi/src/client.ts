/**
 * Zero-dependency TypeScript SDK for the BBC iPlayer Business Layer API
 * (`apisguru-apis-bbci.co.uk-1.0-openapi`).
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
  { method: "GET", path: "/atoz/{letter}/programmes", operationId: "Get_Programmes AtoZ search_" },
  { method: "GET", path: "/categories", operationId: "Get_Categories_" },
  { method: "GET", path: "/categories/{category}", operationId: "Get_Sub-categories_" },
  { method: "GET", path: "/categories/{category}/episodes", operationId: "Get_Episodes by category_" },
  { method: "GET", path: "/categories/{category}/highlights", operationId: "Get_Highlights by category_" },
  { method: "GET", path: "/categories/{category}/programmes", operationId: "Get_Programmes by category_" },
  { method: "GET", path: "/channels", operationId: "Get_Channels_" },
  { method: "GET", path: "/channels/{channel}/broadcasts", operationId: "Get_Broadcasts by channel_" },
  { method: "GET", path: "/channels/{channel}/highlights", operationId: "Get_Highlights by channel_" },
  { method: "GET", path: "/channels/{channel}/programmes", operationId: "Get_Programmes by channel_" },
  { method: "GET", path: "/channels/{channel}/schedule/{date}", operationId: "Get_Schedule by channel_" },
  { method: "GET", path: "/clips/{pid}", operationId: "Get_Clips_" },
  { method: "GET", path: "/episodes/{pid}", operationId: "Get_Programme by PID_" },
  { method: "GET", path: "/episodes/{pid}/next", operationId: "Get_Onward_Journey" },
  { method: "GET", path: "/episodes/{pid}/postrolls", operationId: "getPostRolls" },
  { method: "GET", path: "/episodes/{pid}/prerolls", operationId: "Get_Trailers (pre-rolls)_" },
  { method: "GET", path: "/episodes/{pid}/recommendations", operationId: "Get_Programme recommendations_" },
  { method: "GET", path: "/groups/popular/episodes", operationId: "Get_Programmes popular_" },
  { method: "GET", path: "/groups/{pid}/episodes", operationId: "Get_Episodes by group_" },
  { method: "GET", path: "/home/highlights", operationId: "Get_Programme highlights_" },
  { method: "GET", path: "/programmes/{pid}", operationId: "Get_Programmes by parent PID_" },
  { method: "GET", path: "/programmes/{pid}/episodes", operationId: "Get_Episodes by parent PID_" },
  { method: "GET", path: "/regions", operationId: "Get_Regions_" },
  { method: "GET", path: "/schema/ibl.json", operationId: "Get_Schema_" },
  { method: "GET", path: "/search", operationId: "Search_" },
  { method: "GET", path: "/search-suggest", operationId: "Search-suggest_" },
  { method: "GET", path: "/status", operationId: "Get_Status_" },
  { method: "GET", path: "/user/purchases", operationId: "Get_User store purchases_" },
  { method: "GET", path: "/user/recommendations", operationId: "Get_User store recommendations_" },
  { method: "GET", path: "/user/watching", operationId: "Get_User watching_" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Query-string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameters keyed by their template name. */
export type PathParams = Record<string, string | number>;

/** Language code accepted by the `lang` parameter. */
export type Lang = "en" | "cy" | "ga" | "gd" | "pi";

/** Rights group accepted by the `rights` parameter. */
export type Rights = "mobile" | "tv" | "web";

/** Availability filter accepted by the `availability` parameter. */
export type Availability = "all" | "available";

/** Sort direction accepted by the `sort_direction` parameter. */
export type SortDirection = "asc" | "desc";

/** Extra data blocks that can be requested through `mixin`. */
export type Mixin = "live" | "promotions";

/** Generic iPlayer business layer payload (`ibl` schema). */
export type IblResponse = Record<string, unknown>;

/** Query parameters shared by the iPlayer business layer operations. */
export interface IblQuery {
  lang?: Lang;
  rights?: Rights;
  availability?: Availability;
  page?: number;
  per_page?: number;
  initial_child_count?: number;
  sort?: string;
  sort_direction?: SortDirection;
  mixin?: readonly Mixin[];
  region?: string;
  live?: boolean;
  from?: string;
  identity_cookie?: number;
  q?: string;
}

/** Constructor options for {@link IblClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent as the `api_key` query parameter when provided. */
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

const DEFAULT_BASE_URL = "https://ibl.api.bbci.co.uk/ibl/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

/**
 * Typed client for the BBC iPlayer Business Layer API.
 *
 * @example
 * const client = new IblClient();
 * const status = await client.status();
 */
export class IblClient {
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
  buildUrl(path: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(PATH_PARAM, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Flatten typed query parameters into wire names, adding the API key. */
  private mergeQuery(query: IblQuery): QueryParams {
    const params: QueryParams = { ...query };
    if (this.apiKey) {
      params.api_key = this.apiKey;
    }
    return params;
  }

  /** Perform a request against one endpoint path. */
  async request<T = IblResponse>(
    method: string,
    path: string,
    pathParams: PathParams = {},
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, this.mergeQuery(query));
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
        if (options.signal?.aborted) {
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

  /** `GET /atoz/{letter}/programmes` — programmes by initial title character. */
  atozProgrammes(
    letter: string,
    query: IblQuery & { sort: string },
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/atoz/{letter}/programmes", { letter }, query, options);
  }

  /** `GET /categories` — every category in TV & iPlayer. */
  categories(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/categories", {}, query, options);
  }

  /** `GET /categories/{category}` — sub-categories of a category. */
  subCategories(category: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/categories/{category}", { category }, query, options);
  }

  /** `GET /categories/{category}/episodes` — episodes of a category. */
  categoryEpisodes(
    category: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/categories/{category}/episodes", { category }, query, options);
  }

  /** `GET /categories/{category}/highlights` — editorial highlights of a category. */
  categoryHighlights(
    category: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/categories/{category}/highlights", { category }, query, options);
  }

  /** `GET /categories/{category}/programmes` — programmes of a category. */
  categoryProgrammes(
    category: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/categories/{category}/programmes", { category }, query, options);
  }

  /** `GET /channels` — every channel in TV & iPlayer. */
  channels(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/channels", {}, query, options);
  }

  /** `GET /channels/{channel}/broadcasts` — broadcasts of a channel. */
  channelBroadcasts(
    channel: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/channels/{channel}/broadcasts", { channel }, query, options);
  }

  /** `GET /channels/{channel}/highlights` — editorial highlights of a channel. */
  channelHighlights(
    channel: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/channels/{channel}/highlights", { channel }, query, options);
  }

  /** `GET /channels/{channel}/programmes` — programmes of a channel. */
  channelProgrammes(
    channel: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/channels/{channel}/programmes", { channel }, query, options);
  }

  /** `GET /channels/{channel}/schedule/{date}` — schedule of a channel for a date. */
  channelSchedule(
    channel: string,
    date: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/channels/{channel}/schedule/{date}", { channel, date }, query, options);
  }

  /** `GET /clips/{pid}` — clip for a pid. */
  clip(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/clips/{pid}", { pid }, query, options);
  }

  /** `GET /episodes/{pid}` — episode for a pid. */
  episode(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/episodes/{pid}", { pid }, query, options);
  }

  /** `GET /episodes/{pid}/next` — onward journey for a pid. */
  episodeNext(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/episodes/{pid}/next", { pid }, query, options);
  }

  /** `GET /episodes/{pid}/postrolls` — follow-ups (post-rolls) for a pid. */
  episodePostrolls(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/episodes/{pid}/postrolls", { pid }, query, options);
  }

  /** `GET /episodes/{pid}/prerolls` — trailers (pre-rolls) for a pid. */
  episodePrerolls(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/episodes/{pid}/prerolls", { pid }, query, options);
  }

  /** `GET /episodes/{pid}/recommendations` — recommendations for a pid. */
  episodeRecommendations(
    pid: string,
    query: IblQuery = {},
    options: RequestOptions = {}
  ): Promise<IblResponse> {
    return this.request("GET", "/episodes/{pid}/recommendations", { pid }, query, options);
  }

  /** `GET /groups/popular/episodes` — popular episodes. */
  popularEpisodes(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/groups/popular/episodes", {}, query, options);
  }

  /** `GET /groups/{pid}/episodes` — episodes of a group, brand or series. */
  groupEpisodes(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/groups/{pid}/episodes", { pid }, query, options);
  }

  /** `GET /home/highlights` — programme highlights. */
  homeHighlights(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/home/highlights", {}, query, options);
  }

  /** `GET /programmes/{pid}` — programme for a pid. */
  programme(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/programmes/{pid}", { pid }, query, options);
  }

  /** `GET /programmes/{pid}/episodes` — child episodes of a programme. */
  programmeEpisodes(pid: string, query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/programmes/{pid}/episodes", { pid }, query, options);
  }

  /** `GET /regions` — every region in TV & iPlayer. */
  regions(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/regions", {}, query, options);
  }

  /** `GET /schema/ibl.json` — the iBL JSON schema. */
  schema(options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/schema/ibl.json", {}, {}, options);
  }

  /** `GET /search` — search programmes. */
  search(query: IblQuery & { q: string }, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/search", {}, query, options);
  }

  /** `GET /search-suggest` — search suggestions. */
  searchSuggest(query: IblQuery & { q: string }, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/search-suggest", {}, query, options);
  }

  /** `GET /status` — status of the iPlayer business layer. */
  status(options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/status", {}, {}, options);
  }

  /** `GET /user/purchases` — store purchases of the user. */
  userPurchases(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/user/purchases", {}, query, options);
  }

  /** `GET /user/recommendations` — store recommendations of the user. */
  userRecommendations(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/user/recommendations", {}, query, options);
  }

  /** `GET /user/watching` — what the user is watching. */
  userWatching(query: IblQuery = {}, options: RequestOptions = {}): Promise<IblResponse> {
    return this.request("GET", "/user/watching", {}, query, options);
  }
}

/** Convenience factory mirroring `new IblClient(options)`. */
export function createClient(options: ClientOptions = {}): IblClient {
  return new IblClient(options);
}
