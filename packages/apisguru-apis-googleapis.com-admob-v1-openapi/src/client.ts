/**
 * Zero-dependency TypeScript SDK for the AdMob API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation is declared in {@link SDK_ENDPOINTS} with 100% parity
 * against `specs/valid/apisguru-apis-googleapis.com-admob-v1-openapi.json`.
 */
import { buildUrl } from "./build-url";
import { fillPath } from "./fill-path";
import type {
  GenerateMediationReportRequest,
  GenerateMediationReportResponse,
  GenerateNetworkReportRequest,
  GenerateNetworkReportResponse,
  ListAdUnitsResponse,
  ListAppsResponse,
  ListPublisherAccountsResponse,
  PublisherAccount,
} from "./types";

export { buildUrl, fillPath };

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Query parameters shared by every AdMob (Google API) operation.
 * See the `components.parameters` section of the OpenAPI document.
 */
export interface GoogleQuery {
  /** V1 error format, sent as `$.xgafv`. */
  xgafv?: "1" | "2";
  /** OAuth access token sent as a query parameter. */
  access_token?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Partial-response field selector. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier (max 40 characters). */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
}

/** Query parameters for the paginated list operations. */
export interface PageQuery extends GoogleQuery {
  /** Maximum number of resources to return. */
  pageSize?: number;
  /** Continuation token returned by a previous list call. */
  pageToken?: string;
}

/** Per-request options accepted by every SDK method. */
export interface RequestOptions {
  /** Abort signal forwarded to `fetch`. */
  signal?: AbortSignal;
  /** Bearer token overriding the client-level access token. */
  accessToken?: string;
  /** Raw extra headers merged last. */
  headers?: Record<string, string>;
}

/** Configuration for {@link AdmobClient}. */
export interface AdmobClientOptions {
  /** API root, defaults to `https://admob.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** Headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AdmobApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Server-hinted delay before retrying, when `Retry-After` was sent. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AdmobApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://admob.googleapis.com";

/** Status codes that are retried automatically. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

function assertNoInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a value containing CR or LF");
  }
  return value;
}

/** Serializes query parameters, skipping `undefined` values. */
export function buildQuery(query: GoogleQuery = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const name = key === "xgafv" ? "$.xgafv" : key;
    if (Array.isArray(value)) {
      for (const item of value) search.append(name, assertNoInjection(String(item)));
    } else {
      search.append(name, assertNoInjection(String(value)));
    }
  }
  const encoded = search.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof AdmobApiError) return RETRYABLE_STATUS.has(err.status);
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the AdMob API v1. */
export class AdmobClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AdmobClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, body, options);
      } catch (err) {
        if (attempt >= this.maxRetries || options.signal?.aborted === true || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AdmobApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, body: unknown, options: RequestOptions): Promise<T> {
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertNoInjection(value));
    }
    const token = options.accessToken ?? this.accessToken;
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${assertNoInjection(token)}`);
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, assertNoInjection(value));
    }
    let payload: BodyInit | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      if (!response.ok) {
        const error = new AdmobApiError(
          `HTTP ${response.status} for ${method} ${url}`,
          response.status,
          parseBody(text)
        );
        const retryAfter = Number(response.headers.get("Retry-After") ?? "");
        if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
          error.retryAfterMs = Math.min(retryAfter * 1000, 5_000);
        }
        throw error;
      }
      if (response.status === 204 || text.length === 0) {
        return undefined as T;
      }
      return parseBody(text) as T;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  /** `GET /v1/accounts` - lists the publisher accounts the credentials can access. */
  listPublisherAccounts(query: PageQuery = {}, options: RequestOptions = {}): Promise<ListPublisherAccountsResponse> {
    return this.request<ListPublisherAccountsResponse>("GET", `/v1/accounts${buildQuery(query)}`, undefined, options);
  }

  /** `GET /v1/{name}` - gets a single publisher account. */
  getPublisherAccount(name: string, query: GoogleQuery = {}, options: RequestOptions = {}): Promise<PublisherAccount> {
    const path = fillPath("/v1/{name}", { name });
    return this.request<PublisherAccount>("GET", `${path}${buildQuery(query)}`, undefined, options);
  }

  /** `GET /v1/{parent}/adUnits` - lists the ad units of an account. */
  listAdUnits(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListAdUnitsResponse> {
    const path = fillPath("/v1/{parent}/adUnits", { parent });
    return this.request<ListAdUnitsResponse>("GET", `${path}${buildQuery(query)}`, undefined, options);
  }

  /** `GET /v1/{parent}/apps` - lists the apps of an account. */
  listApps(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListAppsResponse> {
    const path = fillPath("/v1/{parent}/apps", { parent });
    return this.request<ListAppsResponse>("GET", `${path}${buildQuery(query)}`, undefined, options);
  }

  /** `POST /v1/{parent}/mediationReport:generate` - streams a mediation report. */
  generateMediationReport(
    parent: string,
    body: GenerateMediationReportRequest,
    query: GoogleQuery = {},
    options: RequestOptions = {}
  ): Promise<GenerateMediationReportResponse> {
    const path = fillPath("/v1/{parent}/mediationReport:generate", { parent });
    return this.request<GenerateMediationReportResponse>("POST", `${path}${buildQuery(query)}`, body, options);
  }

  /** `POST /v1/{parent}/networkReport:generate` - streams a network report. */
  generateNetworkReport(
    parent: string,
    body: GenerateNetworkReportRequest,
    query: GoogleQuery = {},
    options: RequestOptions = {}
  ): Promise<GenerateNetworkReportResponse> {
    const path = fillPath("/v1/{parent}/networkReport:generate", { parent });
    return this.request<GenerateNetworkReportResponse>("POST", `${path}${buildQuery(query)}`, body, options);
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/accounts", operationId: "admob.accounts.list" },
  { method: "GET", path: "/v1/{name}", operationId: "admob.accounts.get" },
  { method: "GET", path: "/v1/{parent}/adUnits", operationId: "admob.accounts.adUnits.list" },
  { method: "GET", path: "/v1/{parent}/apps", operationId: "admob.accounts.apps.list" },
  {
    method: "POST",
    path: "/v1/{parent}/mediationReport:generate",
    operationId: "admob.accounts.mediationReport.generate",
  },
  {
    method: "POST",
    path: "/v1/{parent}/networkReport:generate",
    operationId: "admob.accounts.networkReport.generate",
  },
];
