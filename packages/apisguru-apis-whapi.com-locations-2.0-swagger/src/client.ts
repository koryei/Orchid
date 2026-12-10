/**
 * Zero-dependency TypeScript SDK for the William Hill Locations API
 * (`apisguru-apis-whapi.com-locations-2.0-swagger`).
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
  { method: "GET", path: "/address/lookup/", operationId: "addressLookup" },
  { method: "GET", path: "/countries/", operationId: "getCountries" },
  { method: "GET", path: "/countries/{countryCode}", operationId: "getCountry" },
  { method: "GET", path: "/currencies/", operationId: "getCurrencies" },
  { method: "GET", path: "/currencies/{currencyCode}", operationId: "getCurrency" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A postal address candidate returned by the address lookup. */
export interface Address {
  readonly city?: string;
  readonly county?: string;
  readonly fullAddress?: string;
  readonly postCode?: string;
  readonly street?: string;
}

/** Envelope returned by `GET /address/lookup/`. */
export interface Addresses {
  readonly addresses?: readonly Address[];
}

/** A country with its currency and dial code. */
export interface Country {
  readonly code?: string;
  readonly currencyCode?: string;
  readonly dialCode?: string;
  readonly name?: string;
}

/** Envelope returned by `GET /countries/`. */
export interface Countries {
  readonly countries?: readonly Country[];
}

/** A currency supported by the platform. */
export interface Currency {
  readonly code?: string;
  readonly exchangeRate?: number;
  readonly maxDeposit?: number;
  readonly maxWithdrawal?: number;
  readonly minDeposit?: number;
  readonly minWithdrawal?: number;
  readonly name?: string;
}

/** Envelope returned by `GET /currencies/`. */
export interface Currencies {
  readonly currencies?: readonly Currency[];
}

/** One entry of the `errors` array of an error response. */
export interface LocationsErrorItem {
  readonly code?: string;
  readonly field?: string;
  readonly message?: string;
}

/** Error envelope shared by every failing operation. */
export interface LocationsErrors {
  readonly errors?: readonly LocationsErrorItem[];
}

/** Parameters accepted by {@link OrchidClient.addressLookup}. */
export interface AddressLookupParams {
  /** House number or name of the address. */
  houseNum: string;
  /** Postcode of the address, no spaces required. */
  postCode: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Application key sent in the `apiKey` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://sandbox.whapi.com/v2/locations";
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

function segment(value: string, field: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\\u0000-\u001f]/.test(value)) {
    throw new Error(`Invalid path parameter ${field}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the William Hill Locations API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const countries = await client.getCountries();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /address/lookup/` — addresses for a house number/name plus postcode. */
  addressLookup(params: AddressLookupParams, options: RequestOptions = {}): Promise<Addresses> {
    return this.request<Addresses>(
      "GET",
      "/address/lookup/",
      { houseNum: params.houseNum, postCode: params.postCode },
      options
    );
  }

  /** `GET /countries/` — every country with its currency and dial code. */
  getCountries(options: RequestOptions = {}): Promise<Countries> {
    return this.request<Countries>("GET", "/countries/", {}, options);
  }

  /** `GET /countries/{countryCode}` — one country by code. */
  getCountry(countryCode: string, options: RequestOptions = {}): Promise<Country> {
    return this.request<Country>("GET", `/countries/${segment(countryCode, "countryCode")}`, {}, options);
  }

  /** `GET /currencies/` — every supported currency. */
  getCurrencies(options: RequestOptions = {}): Promise<Currencies> {
    return this.request<Currencies>("GET", "/currencies/", {}, options);
  }

  /** `GET /currencies/{currencyCode}` — one currency by code. */
  getCurrency(currencyCode: string, options: RequestOptions = {}): Promise<Currency> {
    return this.request<Currency>("GET", `/currencies/${segment(currencyCode, "currencyCode")}`, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        if (this.apiKey !== undefined) {
          headers.set("apiKey", sanitizeHeaderValue(this.apiKey));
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
