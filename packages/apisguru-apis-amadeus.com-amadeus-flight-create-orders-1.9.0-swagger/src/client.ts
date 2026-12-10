/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Create Orders API
 * (`apisguru-apis-amadeus.com-amadeus-flight-create-orders-1.9.0-swagger`).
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
  { method: "POST", path: "/booking/flight-orders", operationId: "createFligtOrders" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Media type used by every Amadeus request and response. */
export const AMADEUS_MEDIA_TYPE = "application/vnd.amadeus+json";

/** A single issue reported by the API in an error or warning envelope. */
export interface Issue {
  readonly code?: number;
  readonly title?: string;
  readonly detail?: string;
  readonly status?: number;
  readonly source?: {
    readonly parameter?: string;
    readonly pointer?: string;
    readonly example?: string;
  };
}

/** Flight order resource exchanged with the API. */
export interface FlightOrder {
  readonly id?: string;
  readonly type?: string;
  readonly queuingOfficeId?: string;
  readonly associatedRecords?: readonly Record<string, unknown>[];
  readonly contacts?: readonly Record<string, unknown>[];
  readonly flightOffers?: readonly Record<string, unknown>[];
  readonly formOfIdentifications?: readonly Record<string, unknown>[];
  readonly formOfPayments?: readonly Record<string, unknown>[];
  readonly remarks?: Record<string, unknown>;
  readonly ticketingAgreement?: Record<string, unknown>;
  readonly tickets?: readonly Record<string, unknown>[];
  readonly travelers?: readonly Record<string, unknown>[];
  readonly [key: string]: unknown;
}

/** Dictionary of decoded codes returned alongside an order. */
export interface Dictionaries {
  readonly locations?: Record<string, { cityCode?: string; countryCode?: string }>;
  readonly carriers?: Record<string, string>;
  readonly currencies?: Record<string, string>;
  readonly aircraft?: Record<string, string>;
}

/** Pagination / link metadata. */
export interface CollectionMeta {
  readonly count?: number;
  readonly links?: Record<string, string>;
}

/** Response envelope of `POST /booking/flight-orders`. */
export interface FlightOrderResponse {
  readonly data: FlightOrder;
  readonly dictionaries?: Dictionaries;
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Error envelope returned for 400 / 500 responses. */
export interface ErrorResponse {
  readonly errors: readonly Issue[];
}

/** Body sent to `POST /booking/flight-orders`. */
export interface FlightOrderQuery {
  readonly data: FlightOrder;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 access token sent as `Authorization: Bearer <token>`. */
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
  /** Per-call access token overriding the client token. */
  accessToken?: string;
  /** Extra headers for a single call. */
  headers?: Record<string, string>;
}

/** Options accepted by {@link OrchidClient.createFlightOrders}. */
export interface CreateFlightOrdersParams extends RequestOptions {
  /** The flight order payload, i.e. `{ data: { type, flightOffers, ... } }`. */
  body: FlightOrderQuery;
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";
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

/**
 * Typed client for the Amadeus Flight Create Orders API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const order = await client.createFlightOrders({
 *   body: { data: { type: "flight-order", flightOffers } },
 * });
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

  /**
   * `POST /booking/flight-orders` — create a flight order from priced flight offers.
   *
   * Returns the created order envelope (`data`, `dictionaries`, `meta`, `warnings`).
   */
  async createFlightOrders(params: CreateFlightOrdersParams): Promise<FlightOrderResponse> {
    return this.request<FlightOrderResponse>("POST", "/booking/flight-orders", params.body, params);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = options.accessToken ?? this.accessToken;
        if (token !== undefined && token.length > 0 && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        headers.set("Accept", AMADEUS_MEDIA_TYPE);
        headers.set("Content-Type", AMADEUS_MEDIA_TYPE);

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
