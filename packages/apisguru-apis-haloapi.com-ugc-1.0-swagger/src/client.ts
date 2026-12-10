/**
 * Zero-dependency TypeScript SDK for the Halo UGC metadata API
 * (`apisguru-apis-haloapi.com-ugc-1.0-swagger`).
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
  { method: "GET", path: "/h5/players/{player}/gamevariants", operationId: "58acde292109180bdcacc40d" },
  { method: "GET", path: "/h5/players/{player}/gamevariants/{variant}", operationId: "58acde292109180bdcacc40c" },
  { method: "GET", path: "/h5/players/{player}/mapvariants", operationId: "58acde292109180bdcacc40f" },
  { method: "GET", path: "/h5/players/{player}/mapvariants/{variant}", operationId: "58acde292109180bdcacc40e" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Where the API key is transported: the `Ocp-Apim-Subscription-Key` header or `subscription-key` query parameter. */
export type ApiKeyLocation = "header" | "query";

/** Reference to another UGC resource (base game, base map, identity). */
export interface ResourceLink {
  readonly ResourceType: number;
  readonly ResourceId: string;
  readonly OwnerType: number;
  readonly Owner: string | null;
}

/** Aggregate statistics attached to a variant. */
export interface VariantStats {
  readonly BookmarkCount: number;
  readonly HasCallerBookmarked: boolean;
}

/** ISO 8601 combined date and time wrapper used by the UGC API. */
export interface Iso8601Date {
  readonly ISO8601Date: string;
}

/** A user-generated game variant. */
export interface GameVariant {
  readonly BaseGameEngineType?: number;
  readonly GameType?: number;
  readonly BaseGame?: ResourceLink;
  readonly ScoreToWin?: number;
  readonly NumberOfLives?: number;
  readonly MatchDurationInSeconds?: number;
  readonly NumberOfRounds?: number;
  readonly Name?: string;
  readonly Description?: string;
  readonly AccessControl?: number;
  readonly Links?: Record<string, string>;
  readonly CreationTimeUtc?: Iso8601Date;
  readonly LastModifiedTimeUtc?: Iso8601Date;
  readonly Banned?: boolean;
  readonly Identity?: ResourceLink;
  readonly Stats?: VariantStats;
}

/** A user-generated map variant. */
export interface MapVariant {
  readonly BaseMap?: ResourceLink;
  readonly Name?: string;
  readonly Description?: string;
  readonly AccessControl?: number;
  readonly Links?: Record<string, string>;
  readonly CreationTimeUtc?: Iso8601Date;
  readonly LastModifiedTimeUtc?: Iso8601Date;
  readonly Banned?: boolean;
  readonly Identity?: ResourceLink;
  readonly Stats?: VariantStats;
}

/** Paged envelope returned by the list endpoints. */
export interface PagedResult<T> {
  readonly Results?: readonly T[];
  readonly Start?: number;
  readonly Count?: number;
  readonly ResultCount?: number;
  readonly TotalCount?: number;
  readonly Links?: Record<string, string>;
}

/** Paging/sorting parameters accepted by the variant list endpoints. */
export interface ListVariantsParams {
  /** 0-based index the result list starts at. */
  start?: number;
  /** Maximum quantity of items the caller wants back. */
  count?: number;
  /** Primary sort field (`name`, `description`, `accessibility`, `created`, `modified`, `bookmarkCount`). */
  sort?: string | number;
  /** Sort ordering, `asc` or `desc`. */
  order?: string | number;
  /** Per-call API key override. */
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional subscription key. */
  apiKey?: string;
  /** Where the subscription key is sent (default `header`). */
  apiKeyLocation?: ApiKeyLocation;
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

const DEFAULT_BASE_URL = "https://www.haloapi.com/ugc";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const API_KEY_QUERY = "subscription-key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value === "." || value === ".." || /[\\/]/.test(value)) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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

function pagingQuery(params: ListVariantsParams): Record<string, QueryValue> {
  return {
    start: params.start,
    count: params.count,
    sort: params.sort,
    order: params.order,
  };
}

/**
 * Typed client for the Halo UGC metadata API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.HALO_KEY });
 * const variants = await client.listPlayerGameVariants("MasterChief");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyLocation: ApiKeyLocation;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyLocation = options.apiKeyLocation ?? "header";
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

  /** `GET /h5/players/{player}/gamevariants` - game variants created by a player. */
  async listPlayerGameVariants(
    player: string,
    params: ListVariantsParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<GameVariant>> {
    return this.request<PagedResult<GameVariant>>(
      "GET",
      `/h5/players/${pathSegment(player)}/gamevariants`,
      { ...pagingQuery(params), [API_KEY_QUERY]: this.queryKey(params.apiKey) },
      options,
      params.apiKey
    );
  }

  /** `GET /h5/players/{player}/gamevariants/{variant}` - metadata of one game variant. */
  async getPlayerGameVariant(
    player: string,
    variant: string,
    options: RequestOptions & { apiKey?: string } = {}
  ): Promise<GameVariant> {
    return this.request<GameVariant>(
      "GET",
      `/h5/players/${pathSegment(player)}/gamevariants/${pathSegment(variant)}`,
      { [API_KEY_QUERY]: this.queryKey(options.apiKey) },
      options,
      options.apiKey
    );
  }

  /** `GET /h5/players/{player}/mapvariants` - map variants created by a player. */
  async listPlayerMapVariants(
    player: string,
    params: ListVariantsParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<MapVariant>> {
    return this.request<PagedResult<MapVariant>>(
      "GET",
      `/h5/players/${pathSegment(player)}/mapvariants`,
      { ...pagingQuery(params), [API_KEY_QUERY]: this.queryKey(params.apiKey) },
      options,
      params.apiKey
    );
  }

  /** `GET /h5/players/{player}/mapvariants/{variant}` - metadata of one map variant. */
  async getPlayerMapVariant(
    player: string,
    variant: string,
    options: RequestOptions & { apiKey?: string } = {}
  ): Promise<MapVariant> {
    return this.request<MapVariant>(
      "GET",
      `/h5/players/${pathSegment(player)}/mapvariants/${pathSegment(variant)}`,
      { [API_KEY_QUERY]: this.queryKey(options.apiKey) },
      options,
      options.apiKey
    );
  }

  private queryKey(override: string | undefined): string | undefined {
    if (this.apiKeyLocation !== "query") {
      return undefined;
    }
    return override ?? this.apiKey;
  }

  private headerKey(override: string | undefined): string | undefined {
    if (this.apiKeyLocation !== "header") {
      return undefined;
    }
    return override ?? this.apiKey;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    keyOverride?: string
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
        const apiKey = this.headerKey(keyOverride);
        if (apiKey !== undefined) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(apiKey));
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
