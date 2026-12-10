/**
 * Zero-dependency TypeScript SDK for the Azure Monitor activity logs API
 * (`apisguru-apis-azure.com-monitor-activitylogs_api-2015-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the activity logs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/eventtypes/management/values",
    operationId: "ActivityLogs_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The localizable string class. */
export interface LocalizableString {
  readonly value: string;
  readonly localizedValue?: string;
}

/** The authorization used by the user who has performed the operation. */
export interface SenderAuthorization {
  readonly action?: string;
  readonly role?: string;
  readonly scope?: string;
}

/** The HTTP request info. */
export interface HttpRequestInfo {
  readonly clientIpAddress?: string;
  readonly clientRequestId?: string;
  readonly method?: string;
  readonly uri?: string;
}

/** The event level reported by Azure Monitor. */
export type EventLevel = "Critical" | "Error" | "Warning" | "Informational" | "Verbose";

/** The Azure event log entries are of type EventData. */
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

/** Represents a collection of events. */
export interface EventDataCollection {
  readonly value: readonly EventData[];
  readonly nextLink?: string;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Parameters accepted by {@link ActivityLogsClient.listActivityLogs}. */
export interface ListActivityLogsParams {
  /** OData filter, required, e.g. `eventTimestamp ge '2015-01-21T20:00:00Z'`. */
  readonly filter: string;
  /** Comma separated list of event properties to return. */
  readonly select?: string;
  /** Follow `nextLink` pages until the collection is exhausted (default false). */
  readonly autoPaginate?: boolean;
}

/** Constructor options for {@link ActivityLogsClient}. */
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
  readonly body?: unknown;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

/** Typed client for the Azure Monitor activity logs management API. */
export class ActivityLogsClient {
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
   * `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/eventtypes/management/values`
   * - provides the list of records from the activity logs.
   */
  async listActivityLogs(
    subscriptionId: string,
    params: ListActivityLogsParams,
    options: RequestOptions = {}
  ): Promise<EventDataCollection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/microsoft.insights/eventtypes/management/values",
      { subscriptionId }
    );
    const first = await this.send<EventDataCollection>("GET", path, {
      query: { "$filter": params.filter, "$select": params.select },
      signal: options.signal,
    });
    if (params.autoPaginate !== true) {
      return first;
    }
    const events: EventData[] = [...(first.value ?? [])];
    let nextLink = first.nextLink;
    const seen = new Set<string>();
    while (nextLink) {
      if (seen.has(nextLink)) {
        throw new ApiError("Pagination cycle detected", 500, nextLink);
      }
      seen.add(nextLink);
      const page = await this.sendRaw("GET", nextLink, { signal: options.signal });
      const parsed = page.data as EventDataCollection | undefined;
      events.push(...(parsed?.value ?? []));
      nextLink = parsed?.nextLink;
    }
    return { value: events };
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const absolute = /^https?:\/\//i.test(path);
    const url = absolute ? this.absoluteUrl(path) : this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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

  private absoluteUrl(link: string): URL {
    const url = new URL(link);
    const base = new URL(this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ActivityLogsClient(options)`. */
export function createClient(options: ClientOptions = {}): ActivityLogsClient {
  return new ActivityLogsClient(options);
}
