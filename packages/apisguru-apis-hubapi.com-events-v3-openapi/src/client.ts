/**
 * Zero-dependency TypeScript SDK for the HubSpot Events API (v3)
 * (`apisguru-apis-hubapi.com-events-v3-openapi`).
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
    method: "GET",
    path: "/events/v3/events/",
    operationId: "get-/events/v3/events/_getPage",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted inside a query parameter. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | QueryScalar
  | readonly QueryScalar[]
  | Readonly<Record<string, QueryScalar>>
  | null
  | undefined;

/** Link to the next page of results. */
export interface NextPage {
  readonly after: string;
  readonly link?: string;
}

/** Link to the previous page of results. */
export interface PreviousPage {
  readonly before: string;
  readonly link?: string;
}

/** Cursor based paging envelope. */
export interface Paging {
  readonly next?: NextPage;
  readonly prev?: PreviousPage;
}

/** Used to represent any event; `objectType` and `eventType` are stringified CRM types. */
export interface ExternalUnifiedEvent {
  readonly eventType: string;
  readonly id: string;
  readonly objectId: string;
  readonly objectType: string;
  readonly occurredAt: string;
  readonly properties?: Readonly<Record<string, string>>;
}

/** Paged collection of CRM object events. */
export interface CollectionResponseExternalUnifiedEvent {
  readonly paging?: Paging;
  readonly results: readonly ExternalUnifiedEvent[];
}

/** Further information about an error condition. */
export interface ErrorDetail {
  readonly code?: string;
  readonly context?: Readonly<Record<string, readonly string[]>>;
  readonly in?: string;
  readonly message: string;
  readonly subCategory?: string;
}

/** HubSpot error envelope. */
export interface HubSpotErrorBody {
  readonly category: string;
  readonly context?: Readonly<Record<string, readonly string[]>>;
  readonly correlationId: string;
  readonly errors?: readonly ErrorDetail[];
  readonly links?: Readonly<Record<string, string>>;
  readonly message: string;
  readonly subCategory?: string;
}

/**
 * Query parameters of `GET /events/v3/events/`.
 *
 * `objectProperty` and `property` are maps serialized as dotted names
 * (`objectProperty.<propname>=value`), matching the OpenAPI deepObject style.
 */
export interface EventsQueryParams {
  objectType?: string;
  eventType?: string;
  occurredAfter?: string;
  occurredBefore?: string;
  objectId?: number;
  indexTableName?: string;
  indexSpecificMetadata?: string;
  after?: string;
  before?: string;
  limit?: number;
  sort?: readonly string[];
  objectProperty?: Readonly<Record<string, QueryScalar>>;
  property?: Readonly<Record<string, QueryScalar>>;
  id?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth/private-app bearer token sent as `Authorization`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://api.hubapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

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

function appendParam(params: URLSearchParams, key: string, value: QueryValue): void {
  if (value === null || value === undefined) {
    return;
  }
  if (typeof value === "string") {
    if (value.length > 0) {
      params.set(key, value);
    }
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    params.set(key, String(value));
    return;
  }
  if (Array.isArray(value)) {
    const items = value as readonly QueryScalar[];
    for (const item of items) {
      params.append(key, String(item));
    }
    return;
  }
  const record = value as Readonly<Record<string, QueryScalar>>;
  for (const [name, entry] of Object.entries(record)) {
    params.append(`${key}.${name}`, String(entry));
  }
}

/**
 * Typed client for the HubSpot Events API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.HUBSPOT_TOKEN });
 * const page = await client.getEvents({ objectType: "CONTACT", limit: 50 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      appendParam(url.searchParams, key, value);
    }
    return url;
  }

  /** `GET /events/v3/events/` — page through CRM object events with rich filtering. */
  async getEvents(
    params: EventsQueryParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionResponseExternalUnifiedEvent> {
    return this.request<CollectionResponseExternalUnifiedEvent>(
      "GET",
      "/events/v3/events/",
      {
        objectType: params.objectType,
        eventType: params.eventType,
        occurredAfter: params.occurredAfter,
        occurredBefore: params.occurredBefore,
        objectId: params.objectId,
        indexTableName: params.indexTableName,
        indexSpecificMetadata: params.indexSpecificMetadata,
        after: params.after,
        before: params.before,
        limit: params.limit,
        sort: params.sort,
        objectProperty: params.objectProperty,
        property: params.property,
        id: params.id,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
