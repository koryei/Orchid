/**
 * Zero-dependency TypeScript SDK for the Vonage (Nexmo) Audit API
 * (`apisguru-apis-nexmo.com-audit-1.0.4-openapi`).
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
  { method: "GET", path: "/events", operationId: "getEvents" },
  { method: "OPTIONS", path: "/events", operationId: "getEventsOptions" },
  { method: "GET", path: "/events/{id}", operationId: "getEvent" },
];

/** Every audit event type documented by the API. */
export const EVENT_TYPES = [
  "USER_STATUS",
  "USER_UPDATE",
  "USER_BILLING_UPDATE",
  "USER_CREATE",
  "USER_LOGIN",
  "USER_LOGOUT",
  "USER_PRODUCT_SEARCH",
  "USER_API_KEYS_UPDATE",
  "ACCOUNT_SECRET_DELETE",
  "ACCOUNT_SECRET_CREATE",
  "ACCOUNT_UPDATE_SPAMMER",
  "ACCOUNT_UPDATE_SETTINGS_API",
  "NUMBER_ASSIGN",
  "NUMBER_UPDATED",
  "NUMBER_RELEASE",
  "NUMBER_LINKED",
  "NUMBER_UNLINKED",
  "APP_CREATE",
  "APP_UPDATE",
  "APP_DELETE",
  "APP_DISABLE",
  "APP_ENABLE",
  "IP_WHITELIST_CREATE",
  "IP_WHITELIST_DELETE",
  "AUTORELOAD_ENABLE",
  "AUTORELOAD_UPDATE",
  "AUTORELOAD_DISABLE",
] as const;

/** The type of an audit event. */
export type EventTypes = (typeof EVENT_TYPES)[number];

/** A link to an individual audit event document. */
export interface EventLink {
  readonly self?: { readonly href?: string };
}

/** A paginated container of audit events (`GET /events`). */
export interface AuditResp {
  readonly _embedded?: { readonly events?: readonly AuditEvent[] };
  readonly _links?: PaginationLinks;
  readonly page?: PaginationData;
}

/** Pagination metadata. */
export interface PaginationData {
  readonly number?: number;
  readonly size?: number;
  readonly totalElements?: number;
  readonly totalPages?: number;
}

/** Pagination links. */
export interface PaginationLinks {
  readonly self?: { readonly href?: string };
  readonly next?: { readonly href?: string };
  readonly last?: { readonly href?: string };
}

/** A single audit event (`GET /events/{id}`). */
export interface AuditEvent {
  readonly _links?: EventLink;
  readonly account_id?: string;
  readonly context?: Record<string, unknown>;
  readonly created_at?: string;
  readonly event_type?: EventTypes;
  readonly event_type_description?: string;
  readonly id?: string;
  readonly source?: "CD" | "DEVAPI";
  readonly source_country?: string;
  readonly source_description?: "Customer Dashboard" | "Developer API";
  readonly source_ip?: string;
  readonly user_email?: string;
  readonly user_id?: number;
}

/** One entry of the audit event type catalogue (`OPTIONS /events`). */
export interface AuditEventType {
  readonly description?: string;
  readonly type?: EventTypes;
}

/** Response of `OPTIONS /events`. */
export interface AuditEventTypesResp {
  readonly eventTypes?: readonly AuditEventType[];
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters of `GET /events`. */
export interface EventsParams {
  /** Filter results by this event type. */
  eventType?: EventTypes;
  /** Start of the time range, ISO-8601 date time. */
  dateFrom?: string;
  /** End of the time range, ISO-8601 date time. */
  dateTo?: string;
  /** Only return events whose JSON object contains this text. */
  searchText?: string;
  /** Page number, starting at 1. */
  page?: string;
  /** Number of elements per page (1..100, default 30). */
  size?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Vonage API key used for HTTP basic authentication. */
  apiKey?: string;
  /** Vonage API secret used for HTTP basic authentication. */
  apiSecret?: string;
  /** Pre-built `Authorization` header value, wins over key/secret. */
  authorization?: string;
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

const DEFAULT_BASE_URL = "https://api.nexmo.com/beta/audit";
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the Vonage Audit API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "key", apiSecret: "secret" });
 * const events = await client.getEvents({ size: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.authorization ??
      (options.apiKey && options.apiSecret
        ? `Basic ${globalThis.btoa(`${options.apiKey}:${options.apiSecret}`)}`
        : undefined);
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

  /** `GET /events` — retrieve a page of audit events. */
  async getEvents(params: EventsParams = {}, options: RequestOptions = {}): Promise<AuditResp> {
    return this.request<AuditResp>(
      "GET",
      "/events",
      {
        event_type: params.eventType,
        date_from: params.dateFrom,
        date_to: params.dateTo,
        search_text: params.searchText,
        page: params.page,
        size: params.size,
      },
      options
    );
  }

  /** `OPTIONS /events` — retrieve the audit event type catalogue. */
  async getEventsOptions(options: RequestOptions = {}): Promise<AuditEventTypesResp> {
    return this.request<AuditEventTypesResp>("OPTIONS", "/events", {}, options);
  }

  /** `GET /events/{id}` — retrieve a single audit event by UUID. */
  async getEvent(id: string, options: RequestOptions = {}): Promise<AuditEvent> {
    if (id.length === 0) {
      throw new Error("Event id is required");
    }
    return this.request<AuditEvent>("GET", `/events/${encodeSegment(id)}`, {}, options);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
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
