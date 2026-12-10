/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Tenant Activity Logs API
 * (`apisguru-apis-azure.com-monitor-tenantactivitylogs_api-2015-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Tenant Activity Logs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/microsoft.insights/eventtypes/management/values",
    operationId: "TenantActivityLogs_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A localizable string: invariant value plus optional locale-specific value. */
export interface LocalizableString {
  readonly value?: string;
  readonly localizedValue?: string;
}

/** The authorization used by the user who performed the operation. */
export interface SenderAuthorization {
  readonly action?: string;
  readonly role?: string;
  readonly scope?: string;
}

/** Details of the HTTP request that produced the event. */
export interface HttpRequestInfo {
  readonly clientIpAddress?: string;
  readonly clientRequestId?: string;
  readonly method?: string;
  readonly uri?: string;
}

/** Event severity level as defined by the OpenAPI document. */
export type EventLevel = "Critical" | "Error" | "Warning" | "Informational" | "Verbose";

/** One Azure activity log entry. */
export interface EventData {
  readonly authorization?: SenderAuthorization;
  readonly caller?: string;
  readonly category?: LocalizableString;
  readonly claims?: Readonly<Record<string, string>>;
  readonly correlationId?: string;
  readonly description?: string;
  readonly eventDataId?: string;
  readonly eventName?: LocalizableString;
  readonly eventTimestamp?: string;
  readonly httpRequest?: HttpRequestInfo;
  readonly id?: string;
  readonly level?: EventLevel;
  readonly operationId?: string;
  readonly operationName?: LocalizableString;
  readonly properties?: Readonly<Record<string, string>>;
  readonly resourceGroupName?: string;
  readonly resourceId?: string;
  readonly resourceProviderName?: LocalizableString;
  readonly resourceType?: LocalizableString;
  readonly status?: LocalizableString;
  readonly subStatus?: LocalizableString;
  readonly submissionTimestamp?: string;
  readonly subscriptionId?: string;
  readonly tenantId?: string;
}

/** A page of activity log events. */
export interface EventDataCollection {
  readonly nextLink?: string;
  readonly value: readonly EventData[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Parameters accepted by {@link TenantActivityLogsClient}. */
export interface ListTenantActivityLogsParams {
  /** Restricted `$filter` expression (see the Azure activity log documentation). */
  readonly filter?: string;
  /** Comma separated list of event property names to return. */
  readonly select?: string;
}

/** Constructor options for {@link TenantActivityLogsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly signal?: AbortSignal;
}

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
 * Typed client for the Azure Monitor tenant activity logs API.
 *
 * @example
 * const client = new TenantActivityLogsClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listTenantActivityLogs({ filter: "eventTimestamp ge '2024-01-01T00:00:00Z'" });
 */
export class TenantActivityLogsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /**
   * `GET /providers/microsoft.insights/eventtypes/management/values` - get the activity
   * logs for the tenant (everything applicable to the subscription-level API applies,
   * including the restricted `$filter` syntax).
   */
  async listTenantActivityLogs(
    params: ListTenantActivityLogsParams = {},
    options: RequestOptions = {}
  ): Promise<EventDataCollection> {
    return this.send<EventDataCollection>(
      "GET",
      "/providers/microsoft.insights/eventtypes/management/values",
      {
        query: { "$filter": params.filter, "$select": params.select },
        signal: options.signal,
      }
    );
  }

  /** Follow a `nextLink` returned by {@link listTenantActivityLogs}. */
  async listTenantActivityLogsNextPage(
    nextLink: string,
    options: RequestOptions = {}
  ): Promise<EventDataCollection> {
    const url = new URL(nextLink);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const result = await this.sendRaw("GET", `${url.pathname}${url.search}`, {
      signal: options.signal,
    });
    return result.data as EventDataCollection;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new TenantActivityLogsClient(options)`. */
export function createClient(options: ClientOptions = {}): TenantActivityLogsClient {
  return new TenantActivityLogsClient(options);
}
