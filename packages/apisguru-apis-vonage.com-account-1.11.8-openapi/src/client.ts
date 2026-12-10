/**
 * Zero-dependency TypeScript SDK for the Vonage Business Cloud Account API
 * (`apisguru-apis-vonage.com-account-1.11.8-openapi`).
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
  { method: "GET", path: "/api/accounts/{account_id}", operationId: "AccountCtrl.getAccountServicesByAccountID" },
  {
    method: "GET",
    path: "/api/accounts/{account_id}/locations",
    operationId: "AccountCtrl.getLocationsByAccountID",
  },
  {
    method: "GET",
    path: "/api/accounts/{account_id}/locations/{location_id}",
    operationId: "AccountCtrl.getLocationByID",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Street address of an account or location. */
export interface Address {
  readonly address_1?: string;
  readonly address_2?: string;
  readonly city?: string;
  readonly country?: string;
  readonly postal_code?: string;
  readonly state?: string;
}

/** Address enriched with the location time zone. */
export interface AddressWithTimeZone extends Address {
  readonly time_zone?: string;
}

/** Pagination and navigation links returned by HAL responses. */
export interface Href {
  readonly href?: string;
}

/** HAL navigation links. */
export interface Links {
  readonly first?: Href;
  readonly last?: Href;
  readonly next?: Href;
  readonly prev?: Href;
  readonly self?: Href;
}

/** Account record. */
export interface Account {
  readonly id?: number;
  readonly name?: string;
  readonly status?: string;
  readonly address?: Address;
}

/** Location record. */
export interface Location {
  readonly id?: number;
  readonly name?: string;
  readonly address?: AddressWithTimeZone;
}

/** Common HAL envelope fields. */
export interface HalPage {
  readonly page?: number;
  readonly page_size?: number;
  readonly total_items?: number;
  readonly total_pages?: number;
  readonly _links?: Links;
}

/** Response of `GET /api/accounts/{account_id}`. */
export interface AccountHalResponse extends HalPage {
  readonly _embedded?: { readonly data?: Account };
}

/** Response of `GET /api/accounts/{account_id}/locations`. */
export interface LocationsHalResponse extends HalPage {
  readonly _embedded?: { readonly data?: readonly Location[] };
}

/** Response of `GET /api/accounts/{account_id}/locations/{location_id}`. */
export interface LocationHalResponse extends HalPage {
  readonly _embedded?: { readonly data?: Location };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://api.vonage.com/t/vbc.prod/provisioning";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: number | string, name: string): string {
  const text = String(value);
  if (text.length === 0 || /[/?#\\\s]/.test(text) || text === "." || text === "..") {
    throw new Error(`Invalid ${name} path segment`);
  }
  return encodeURIComponent(text);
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
 * Typed client for the Vonage Business Cloud Account API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.VONAGE_TOKEN });
 * const account = await client.getAccount(571700);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /api/accounts/{account_id}` — account data by ID. */
  getAccount(accountId: number | string, options: RequestOptions = {}): Promise<AccountHalResponse> {
    return this.request<AccountHalResponse>("GET", `/api/accounts/${pathSegment(accountId, "account_id")}`, options);
  }

  /** `GET /api/accounts/{account_id}/locations` — account locations. */
  getLocations(accountId: number | string, options: RequestOptions = {}): Promise<LocationsHalResponse> {
    return this.request<LocationsHalResponse>(
      "GET",
      `/api/accounts/${pathSegment(accountId, "account_id")}/locations`,
      options
    );
  }

  /** `GET /api/accounts/{account_id}/locations/{location_id}` — one location. */
  getLocation(
    accountId: number | string,
    locationId: number | string,
    options: RequestOptions = {}
  ): Promise<LocationHalResponse> {
    const account = pathSegment(accountId, "account_id");
    const location = pathSegment(locationId, "location_id");
    return this.request<LocationHalResponse>("GET", `/api/accounts/${account}/locations/${location}`, options);
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }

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
