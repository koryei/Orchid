/**
 * Zero-dependency TypeScript SDK for the Ad Experience Report API
 * (`apisguru-apis-googleapis.com-adexperiencereport-v1-openapi`).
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
  { method: "GET", path: "/v1/violatingSites", operationId: "adexperiencereport.violatingSites.list" },
  { method: "GET", path: "/v1/{name}", operationId: "adexperiencereport.sites.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Ad Experience Report status of a site on a platform. */
export type BetterAdsStatus = "UNKNOWN" | "PASSING" | "WARNING" | "FAILING";

/** The enforcement status of a site on a platform. */
export type FilterStatus = "UNKNOWN" | "ON" | "OFF" | "PAUSED" | "PENDING";

/** A site's Ad Experience Report summary on a single platform. */
export interface PlatformSummary {
  readonly betterAdsStatus?: BetterAdsStatus;
  readonly enforcementTime?: string;
  readonly filterStatus?: FilterStatus;
  readonly lastChangeTime?: string;
  readonly region?: readonly string[];
  readonly reportUrl?: string;
  readonly underReview?: boolean;
}

/** Response message for GetSiteSummary. */
export interface SiteSummaryResponse {
  readonly desktopSummary?: PlatformSummary;
  readonly mobileSummary?: PlatformSummary;
  readonly reviewedSite?: string;
}

/** Response message for ListViolatingSites. */
export interface ViolatingSitesResponse {
  readonly violatingSites?: readonly SiteSummaryResponse[];
}

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly error?: {
    readonly code?: number;
    readonly message?: string;
    readonly status?: string;
  };
}

/** Shared query parameters accepted by every operation (Google common parameters). */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media uploads. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media uploads. */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.getSiteSummary}. */
export interface SiteSummaryParams extends CommonParams {
  /** Required. Site name, e.g. `sites/http%3A%2F%2Fwww.google.com%2F`. Format: `sites/{site}`. */
  name: string;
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

const DEFAULT_BASE_URL = "https://adexperiencereport.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Percent-encode a `{name}` path parameter while keeping the resource
 * hierarchy separator (`sites/{site}`) intact and blocking traversal.
 */
function encodePathParameter(name: string): string {
  if (/[\r\n]/.test(name)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const segments = name.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Invalid path traversal in path parameter");
    }
  }
  const head = segments[0] ?? "";
  if (head === "") {
    throw new Error("Invalid path parameter");
  }
  const tail = segments.slice(1).join("/");
  const encodedHead = encodeURIComponent(head);
  return tail === "" ? encodedHead : `${encodedHead}/${encodeURIComponent(tail)}`;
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Ad Experience Report API.
 *
 * @example
 * const client = new OrchidClient();
 * const violating = await client.listViolatingSites();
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

  /** `GET /v1/violatingSites` — lists sites failing the Ad Experience Report on at least one platform. */
  async listViolatingSites(
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ViolatingSitesResponse> {
    return this.request<ViolatingSitesResponse>("GET", "/v1/violatingSites", commonQuery(params), options);
  }

  /** `GET /v1/{name}` — gets a site's Ad Experience Report summary. */
  async getSiteSummary(
    params: SiteSummaryParams,
    options: RequestOptions = {}
  ): Promise<SiteSummaryResponse> {
    const path = `/v1/${encodePathParameter(params.name)}`;
    return this.request<SiteSummaryResponse>("GET", path, commonQuery(params), options);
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
