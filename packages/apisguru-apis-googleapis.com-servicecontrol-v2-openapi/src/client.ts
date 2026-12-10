/**
 * Zero-dependency TypeScript SDK for the Google Service Control API v2
 * (`apisguru-apis-googleapis.com-servicecontrol-v2-openapi`).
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
  {
    method: "POST",
    path: "/v2/services/{serviceName}:check",
    operationId: "servicecontrol.services.check",
  },
  {
    method: "POST",
    path: "/v2/services/{serviceName}:report",
    operationId: "servicecontrol.services.report",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Open JSON object used where the API returns free-form proto payloads. */
export type JsonObject = Record<string, unknown>;

/** The `Status` type defines a logical error model used by the API. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** Describes a resource referenced by a check request. */
export interface ResourceInfo {
  readonly name?: string;
  readonly type?: string;
  readonly permission?: string;
  readonly container?: string;
  readonly location?: string;
}

/** Attributes associated with an API operation. */
export interface Api {
  readonly operation?: string;
  readonly protocol?: string;
  readonly service?: string;
  readonly version?: string;
}

/** A node that handles a network request. */
export interface Peer {
  readonly ip?: string;
  readonly port?: string;
  readonly labels?: Record<string, string>;
  readonly principal?: string;
  readonly regionCode?: string;
}

/** Authentication attributes of a request. */
export interface Auth {
  readonly accessLevels?: readonly string[];
  readonly audiences?: readonly string[];
  readonly claims?: JsonObject;
  readonly presenter?: string;
  readonly principal?: string;
}

/** Attributes of an HTTP request. */
export interface HttpRequest {
  readonly auth?: Auth;
  readonly headers?: Record<string, string>;
  readonly host?: string;
  readonly id?: string;
  readonly method?: string;
  readonly path?: string;
  readonly protocol?: string;
  readonly query?: string;
  readonly reason?: string;
  readonly scheme?: string;
  readonly size?: string;
  readonly time?: string;
}

/** Attributes of a network response. */
export interface HttpResponse {
  readonly backendLatency?: string;
  readonly code?: string;
  readonly headers?: Record<string, string>;
  readonly size?: string;
  readonly time?: string;
}

/** Core attributes of a resource. */
export interface Resource {
  readonly annotations?: Record<string, string>;
  readonly createTime?: string;
  readonly deleteTime?: string;
  readonly displayName?: string;
  readonly etag?: string;
  readonly labels?: Record<string, string>;
  readonly location?: string;
  readonly name?: string;
  readonly service?: string;
  readonly type?: string;
  readonly uid?: string;
  readonly updateTime?: string;
}

/** Standard attribute vocabulary for Google APIs. */
export interface AttributeContext {
  readonly api?: Api;
  readonly destination?: Peer;
  readonly extensions?: readonly JsonObject[];
  readonly origin?: Peer;
  readonly request?: HttpRequest;
  readonly resource?: Resource;
  readonly response?: HttpResponse;
  readonly source?: Peer;
}

/** Request body for `servicecontrol.services.check`. */
export interface CheckRequest {
  readonly attributes?: AttributeContext;
  readonly flags?: string;
  readonly resources?: readonly ResourceInfo[];
  readonly serviceConfigId?: string;
}

/** Response body for `servicecontrol.services.check`. */
export interface CheckResponse {
  readonly headers?: Record<string, string>;
  readonly status?: Status;
}

/** Request body for `servicecontrol.services.report`. */
export interface ReportRequest {
  readonly operations?: readonly AttributeContext[];
  readonly serviceConfigId?: string;
}

/** Response body for `servicecontrol.services.report` (an empty message). */
export interface ReportResponse {
  readonly [key: string]: unknown;
}

/** Google standard query parameters shared by every operation. */
export interface GoogleQueryOptions {
  /** V1 error format (`$.xgafv`), either `"1"` or `"2"`. */
  readonly xgafv?: "1" | "2";
  /** OAuth access token. */
  readonly accessToken?: string;
  /** Data format for response. */
  readonly alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  readonly prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  readonly quotaUser?: string;
  /** Upload protocol for media requests. */
  readonly uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  readonly uploadType?: string;
}

/** Constructor options for {@link ServiceControlClient}. */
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

/** Per-call options: standard query parameters plus an abort signal. */
export interface CallOptions extends GoogleQueryOptions {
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

const DEFAULT_BASE_URL = "https://servicecontrol.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

const QUERY_NAMES: readonly (readonly [keyof GoogleQueryOptions, string])[] = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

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

function toQueryValue(value: QueryValue): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return String(value);
}

function collectQuery(options: CallOptions): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [optionKey, queryKey] of QUERY_NAMES) {
    query[queryKey] = options[optionKey];
  }
  return query;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return {};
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
 * Typed client for the Google Service Control API v2.
 *
 * @example
 * const client = new ServiceControlClient();
 * const result = await client.check("pubsub.googleapis.com", { serviceConfigId: "latest" });
 */
export class ServiceControlClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      const encoded = toQueryValue(value);
      if (encoded !== null) {
        url.searchParams.set(key, encoded);
      }
    }
    return url;
  }

  /**
   * `POST /v2/services/{serviceName}:check` — admission control for a service.
   *
   * Returns a `CheckResponse` whose `status` field is absent when the operation
   * is allowed; any non-OK status indicates a denial.
   */
  async check(
    serviceName: string,
    body: CheckRequest = {},
    options: CallOptions = {}
  ): Promise<CheckResponse> {
    return this.request<CheckResponse>(
      "/v2/services/{serviceName}:check",
      serviceName,
      body,
      options
    );
  }

  /**
   * `POST /v2/services/{serviceName}:report` — telemetry reporting for a service.
   *
   * Reports a list of operations that have already been executed.
   */
  async report(
    serviceName: string,
    body: ReportRequest = {},
    options: CallOptions = {}
  ): Promise<ReportResponse> {
    return this.request<ReportResponse>(
      "/v2/services/{serviceName}:report",
      serviceName,
      body,
      options
    );
  }

  private async request<T>(
    path: string,
    serviceName: string,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { serviceName }, collectQuery(options));
    const payload = JSON.stringify(body);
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
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${path}`);
  }

  private retryDelay(response: globalThis.Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ServiceControlClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceControlClient {
  return new ServiceControlClient(options);
}
