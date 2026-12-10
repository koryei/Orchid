/**
 * Zero-dependency TypeScript SDK for the Google Analytics Core Reporting API
 * v2.4 (`apisguru-apis-googleapis.com-analytics-v2.4-openapi`).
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
  { method: "GET", path: "/data", operationId: "analytics.data.get" },
  { method: "GET", path: "/management/accounts", operationId: "analytics.management.accounts.list" },
  {
    method: "GET",
    path: "/management/accounts/{accountId}/webproperties",
    operationId: "analytics.management.webproperties.list",
  },
  {
    method: "GET",
    path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles",
    operationId: "analytics.management.profiles.list",
  },
  {
    method: "GET",
    path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals",
    operationId: "analytics.management.goals.list",
  },
  {
    method: "GET",
    path: "/management/segments",
    operationId: "analytics.management.segments.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Standard Google API common query parameters. */
export interface CommonQueryParams {
  /** Data format for the response (`atom` is the only supported value). */
  alt?: "atom";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated. Use `quotaUser` instead. */
  userIp?: string;
}

/** Paging parameters shared by every management collection. */
export interface PagingParams {
  /** Maximum number of entities to include in the response. */
  "max-results"?: number;
  /** Index of the first entity to retrieve (minimum 1). */
  "start-index"?: number;
}

/** Query parameters for `GET /data`. */
export interface DataQueryParams extends CommonQueryParams, PagingParams {
  /** Unique table ID of the form `ga:XXXX`. */
  ids: string;
  /** Start date formatted as `YYYY-MM-DD`. */
  "start-date": string;
  /** End date formatted as `YYYY-MM-DD`. */
  "end-date": string;
  /** Comma-separated metrics, e.g. `ga:sessions,ga:pageviews`. */
  metrics: string;
  /** Comma-separated dimensions, e.g. `ga:browser,ga:city`. */
  dimensions?: string;
  /** Comma-separated dimension or metric filters. */
  filters?: string;
  /** Analytics advanced segment to apply. */
  segment?: string;
  /** Comma-separated dimensions or metrics used for sorting. */
  sort?: string;
}

/** Path parameters for the web property collection. */
export interface AccountParams {
  /** Account ID or `~all`. */
  accountId: string;
}

/** Path parameters for the view (profile) collection. */
export interface WebPropertyParams extends AccountParams {
  /** Web property ID or `~all`. */
  webPropertyId: string;
}

/** Path parameters for the goal collection. */
export interface ProfileParams extends WebPropertyParams {
  /** View (profile) ID or `~all`. */
  profileId: string;
}

/** Generic Google API collection envelope. */
export interface AnalyticsCollection<T = unknown> {
  readonly kind?: string;
  readonly totalResults?: number;
  readonly startIndex?: number;
  readonly itemsPerPage?: number;
  readonly items?: readonly T[];
  readonly username?: string;
  readonly [key: string]: unknown;
}

/** Data feed returned by `GET /data`. */
export interface AnalyticsDataFeed {
  readonly kind?: string;
  readonly id?: string;
  readonly containsSampledData?: boolean;
  readonly columnHeaders?: readonly {
    readonly name?: string;
    readonly columnType?: string;
    readonly dataType?: string;
  }[];
  readonly totalsForAllResults?: Readonly<Record<string, string>>;
  readonly rows?: readonly (readonly (string | number | null)[])[];
  readonly [key: string]: unknown;
}

/** Constructor options for {@link AnalyticsClient}. */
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/analytics/v2.4";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/** Normalise an arbitrary query object into serialisable key/value pairs. */
function toQueryEntries(query: object | undefined): [string, QueryValue][] {
  const out: [string, QueryValue][] = [];
  for (const [key, raw] of Object.entries(query ?? {})) {
    const value: unknown = raw;
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out.push([key, value]);
    } else {
      out.push([key, JSON.stringify(value)]);
    }
  }
  return out;
}

/**
 * Typed client for the Google Analytics Core Reporting API v2.4.
 *
 * @example
 * const client = new AnalyticsClient();
 * const accounts = await client.listAccounts();
 */
export class AnalyticsClient {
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
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: object): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of toQueryEntries(query)) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /data` — returns Analytics report data for a view (profile). */
  async getData(params: DataQueryParams, options: RequestOptions = {}): Promise<AnalyticsDataFeed> {
    return this.request<AnalyticsDataFeed>("GET", "/data", {}, params, options);
  }

  /** `GET /management/accounts` — lists all accounts the user can access. */
  async listAccounts(
    params: PagingParams & CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<AnalyticsCollection> {
    return this.request<AnalyticsCollection>("GET", "/management/accounts", {}, params, options);
  }

  /** `GET /management/accounts/{accountId}/webproperties` — lists web properties. */
  async listWebProperties(
    pathParams: AccountParams,
    params: PagingParams & CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<AnalyticsCollection> {
    return this.request<AnalyticsCollection>(
      "GET",
      "/management/accounts/{accountId}/webproperties",
      { ...pathParams },
      params,
      options
    );
  }

  /** `GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles` — lists views. */
  async listProfiles(
    pathParams: WebPropertyParams,
    params: PagingParams & CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<AnalyticsCollection> {
    return this.request<AnalyticsCollection>(
      "GET",
      "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles",
      { ...pathParams },
      params,
      options
    );
  }

  /** `GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals`. */
  async listGoals(
    pathParams: ProfileParams,
    params: PagingParams & CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<AnalyticsCollection> {
    return this.request<AnalyticsCollection>(
      "GET",
      "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals",
      { ...pathParams },
      params,
      options
    );
  }

  /** `GET /management/segments` — lists advanced segments the user can access. */
  async listSegments(
    params: PagingParams & CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<AnalyticsCollection> {
    return this.request<AnalyticsCollection>("GET", "/management/segments", {}, params, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: object | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new AnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): AnalyticsClient {
  return new AnalyticsClient(options);
}
