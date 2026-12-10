/**
 * Zero-dependency TypeScript SDK for the Amadeus Branded Fares Upsell API
 * (`apisguru-apis-amadeus.com-amadeus-branded-fares-upsell-1.0.1-swagger`).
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
  { method: "POST", path: "/shopping/flight-offers/upselling", operationId: "upsellAirOffers" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object shape used by the Amadeus payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A monetary amount with its currency. */
export interface Money {
  readonly currency?: string;
  readonly base?: string;
  readonly total?: string;
  readonly grandTotal?: string;
  readonly fees?: readonly { readonly amount?: string; readonly type?: string }[];
  readonly taxes?: readonly { readonly amount?: string; readonly code?: string }[];
  readonly [key: string]: unknown;
}

/** A priced flight offer as returned by the upselling operation. */
export interface FlightOffer extends JsonObject {
  readonly type?: string;
  readonly id?: string;
  readonly price?: Money;
}

/** Payment hint used to retrieve eventual credit card fees. */
export interface Payment {
  readonly binNumber?: number;
  readonly brand?: string;
  readonly flightOfferIds?: readonly string[];
}

/** Input payload of the upselling operation. */
export interface FlightOfferUpsellIn {
  readonly type: string;
  readonly flightOffers: readonly FlightOffer[];
  readonly payments?: readonly Payment[];
}

/** Location dictionary entry (`CDG` -> city/country). */
export interface LocationValue {
  readonly cityCode?: string;
  readonly countryCode?: string;
}

/** Dictionaries returned alongside the upseled offers. */
export interface Dictionaries {
  readonly locations?: Record<string, LocationValue>;
  readonly carriers?: Record<string, string>;
  readonly currencies?: Record<string, string>;
  readonly aircraft?: Record<string, string>;
}

/** Meta information about the upsell collection. */
export interface CollectionMeta {
  readonly count?: number;
  readonly oneWayUpselledCombinations?: readonly {
    readonly flightOfferId?: string;
    readonly upselledFlightOfferIds?: readonly string[];
  }[];
}

/** A non-fatal warning / error issue. */
export interface Issue {
  readonly code?: number;
  readonly detail?: string;
  readonly status?: number;
  readonly title?: string;
  readonly source?: { readonly example?: string; readonly parameter?: string; readonly pointer?: string };
}

/** Successful response of the upselling operation. */
export interface UpsellResponse {
  readonly data: readonly FlightOffer[];
  readonly dictionaries?: Dictionaries;
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Parameters accepted by {@link OrchidClient.upsellAirOffers}. */
export interface UpsellParams {
  /** The HTTP method to apply through `X-HTTP-Method-Override` (default `GET`). */
  httpMethodOverride?: string;
  /** Optional bearer token sent as `Authorization`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/vnd.amadeus+json";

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
 * Typed client for the Amadeus Branded Fares Upsell API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: `Bearer ${token}` } });
 * const upsell = await client.upsellAirOffers({ type: "flight-offers-upselling", flightOffers });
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

  /**
   * `POST /shopping/flight-offers/upselling` — return a list of upsell flight
   * offers based on the given flight offers.
   */
  async upsellAirOffers(
    body: FlightOfferUpsellIn,
    params: UpsellParams = {},
    options: RequestOptions = {}
  ): Promise<UpsellResponse> {
    const headers: Record<string, string> = {
      "X-HTTP-Method-Override": params.httpMethodOverride ?? "GET",
      "Content-Type": JSON_CONTENT_TYPE,
      Accept: JSON_CONTENT_TYPE,
    };
    if (params.accessToken !== undefined) {
      headers.Authorization = `Bearer ${params.accessToken}`;
    }
    return this.request<UpsellResponse>(
      "POST",
      "/shopping/flight-offers/upselling",
      headers,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    extraHeaders: Record<string, string>,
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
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
