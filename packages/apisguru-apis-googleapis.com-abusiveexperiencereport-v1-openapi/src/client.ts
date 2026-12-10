/**
 * Zero-dependency TypeScript SDK for the Abusive Experience Report API
 * (`apisguru-apis-googleapis.com-abusiveexperiencereport-v1-openapi`).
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
  { method: "GET", path: "/v1/violatingSites", operationId: "abusiveexperiencereport.violatingSites.list" },
  { method: "GET", path: "/v1/{name}", operationId: "abusiveexperiencereport.sites.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Abusive Experience Report status of a site. */
export type AbusiveStatus = "UNKNOWN" | "PASSING" | "FAILING";

/** Enforcement status of a site. */
export type FilterStatus = "UNKNOWN" | "ON" | "OFF" | "PAUSED" | "PENDING";

/** Response message for GetSiteSummary. */
export interface SiteSummaryResponse {
  /** The site's Abusive Experience Report status. */
  readonly abusiveStatus?: AbusiveStatus;
  /** The time at which enforcement against the site began or will begin. */
  readonly enforcementTime?: string;
  /** The site's enforcement status. */
  readonly filterStatus?: FilterStatus;
  /** The time at which the site's status last changed. */
  readonly lastChangeTime?: string;
  /** A link to the full Abusive Experience Report for the site. */
  readonly reportUrl?: string;
  /** The name of the reviewed site, e.g. `google.com`. */
  readonly reviewedSite?: string;
  /** Whether the site is currently under review. */
  readonly underReview?: boolean;
}

/** Response message for ListViolatingSites. */
export interface ViolatingSitesResponse {
  /** The list of violating sites. */
  readonly violatingSites?: readonly SiteSummaryResponse[];
}

/** Shared query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format (`$.xgafv`). */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string used for quota purposes (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://abusiveexperiencereport.googleapis.com";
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

/** Percent-encode one path segment while preserving existing `%XX` escapes. */
function encodeSegment(segment: string): string {
  return segment
    .replace(/%(?![0-9A-Fa-f]{2})/g, "%25")
    .replace(/[^A-Za-z0-9%\-._~!$&'()*+,;=]/g, (ch) => encodeURIComponent(ch));
}

/**
 * Encode the `{name}` resource name of `GET /v1/{name}`.
 *
 * The API documents names of the form `sites/http%3A%2F%2Fwww.google.com%2F`, so
 * the `sites/` prefix stays literal while the site value is fully escaped.
 */
export function encodeResourceName(name: string): string {
  if (name.length === 0) {
    throw new Error("Resource name must not be empty");
  }
  const prefix = "sites/";
  if (name.startsWith(prefix)) {
    const site = name.slice(prefix.length);
    if (site.length === 0) {
      throw new Error("Resource name is missing the site component");
    }
    return prefix + encodeSegment(site);
  }
  return name.split("/").map(encodeSegment).join("/");
}

function toQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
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

function parseBody(text: string, ok: boolean, callback: string | undefined): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let payload = text;
  if (callback !== undefined) {
    const open = payload.indexOf("(");
    const close = payload.lastIndexOf(")");
    if (open >= 0 && close > open) {
      payload = payload.slice(open + 1, close);
    }
  }
  try {
    return JSON.parse(payload);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Abusive Experience Report API.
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

  /** `GET /v1/violatingSites` — sites failing in the Abusive Experience Report. */
  async listViolatingSites(
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ViolatingSitesResponse> {
    return this.request<ViolatingSitesResponse>(
      "GET",
      "/v1/violatingSites",
      toQuery(params),
      params.callback,
      options
    );
  }

  /** `GET /v1/{name}` — Abusive Experience Report summary for one site. */
  async getSiteSummary(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SiteSummaryResponse> {
    return this.request<SiteSummaryResponse>(
      "GET",
      `/v1/${encodeResourceName(name)}`,
      toQuery(params),
      params.callback,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    callback: string | undefined,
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
        const parsed = parseBody(text, response.ok, callback);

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
