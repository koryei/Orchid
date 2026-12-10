/**
 * Zero-dependency TypeScript SDK for the GoDaddy OTE Countries API
 * (`apisguru-apis-ote-godaddy.com-countries-1.0.0-openapi`).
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
  { method: "GET", path: "/v1/countries", operationId: "getCountries" },
  { method: "GET", path: "/v1/countries/{countryKey}", operationId: "getCountry" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Field used to sort country results. */
export type CountrySort = "key" | "label";

/** Direction applied to the sort field. */
export type CountryOrder = "ascending" | "descending";

/** A state, province or territory nested in a country payload. */
export interface State {
  readonly label?: string;
  readonly stateKey?: string;
}

/** Full country payload returned by `GET /v1/countries/{countryKey}`. */
export interface Country {
  readonly callingCode?: string;
  readonly countryKey?: string;
  readonly label?: string;
  readonly states?: readonly State[];
}

/** Compact country payload returned by `GET /v1/countries`. */
export interface CountrySummary {
  readonly callingCode?: string;
  readonly countryKey?: string;
  readonly label?: string;
}

/** `ArrayOfCountry` schema: a list of full countries. */
export type ArrayOfCountry = readonly Country[];

/** `ArrayOfCountrySummary` schema: a list of country summaries. */
export type ArrayOfCountrySummary = readonly CountrySummary[];

/** One field-level error detail. */
export interface ErrorField {
  readonly path: string;
  readonly code: string;
  readonly message?: string;
}

/** Body of the `Error` schema returned for 404, 422 and 500 responses. */
export interface ErrorPayload {
  readonly code: string;
  readonly message?: string;
  readonly fields?: readonly ErrorField[];
  readonly stack?: readonly string[];
}

/** Body of the `ErrorLimit` schema returned for 429 responses. */
export interface ErrorLimitPayload extends ErrorPayload {
  readonly retryAfterSec: number;
}

/** Query accepted by `GET /v1/countries`. */
export interface CountriesQuery {
  /** Market in which the request is made; responses are localized for it. */
  readonly marketId: string;
  /** Restricts countries to a region type; requires `regionName`. */
  readonly regionTypeId?: number;
  /** Restricts countries to a region name; requires `regionTypeId`. */
  readonly regionName?: string;
  /** Sort field, defaults to `key`. */
  readonly sort?: CountrySort;
  /** Sort direction, defaults to `ascending`. */
  readonly order?: CountryOrder;
}

/** Query accepted by `GET /v1/countries/{countryKey}`. */
export interface CountryQuery {
  /** Market in which the request is made; responses are localized for it. */
  readonly marketId: string;
  /** Sort field for the nested states, defaults to `key`. */
  readonly sort?: CountrySort;
  /** Sort direction for the nested states, defaults to `ascending`. */
  readonly order?: CountryOrder;
}

/** Constructor options for {@link CountriesClient}. */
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

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COUNTRY_KEY_PATTERN = /^[A-Za-z]{2,3}$/;
const DEFAULT_SORT: CountrySort = "key";
const DEFAULT_ORDER: CountryOrder = "ascending";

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

function requireMarketId(marketId: string): string {
  const trimmed = marketId.trim();
  if (trimmed.length === 0) {
    throw new Error("marketId is required");
  }
  if (!/^[A-Za-z0-9-]{2,35}$/.test(trimmed)) {
    throw new Error(`Invalid marketId (expected a BCP-47 tag): ${marketId}`);
  }
  return trimmed;
}

function regionQuery(query: CountriesQuery): Record<string, QueryValue> {
  const hasType = query.regionTypeId !== undefined;
  const hasName = query.regionName !== undefined;
  if (hasType !== hasName) {
    throw new Error("regionTypeId and regionName must be provided together");
  }
  if (hasType && !Number.isInteger(query.regionTypeId)) {
    throw new Error(`regionTypeId must be an integer: ${String(query.regionTypeId)}`);
  }
  return { regionTypeId: query.regionTypeId, regionName: query.regionName };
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
 * Typed client for the GoDaddy OTE Countries API.
 *
 * @example
 * const client = new CountriesClient();
 * const countries = await client.getCountries({ marketId: "en-US" });
 */
export class CountriesClient {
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /v1/countries` — retrieves summary country information for the
   * provided marketId and optional region filters. Authorization is not required.
   */
  async getCountries(
    query: CountriesQuery,
    options: RequestOptions = {}
  ): Promise<ArrayOfCountrySummary> {
    const params: Record<string, QueryValue> = {
      marketId: requireMarketId(query.marketId),
      ...regionQuery(query),
      sort: query.sort ?? DEFAULT_SORT,
      order: query.order ?? DEFAULT_ORDER,
    };
    return this.request<ArrayOfCountrySummary>("GET", "/v1/countries", {}, params, options);
  }

  /**
   * `GET /v1/countries/{countryKey}` — retrieves country and summary state
   * information for the provided ISO country key. Authorization is not required.
   */
  async getCountry(
    countryKey: string,
    query: CountryQuery,
    options: RequestOptions = {}
  ): Promise<ArrayOfCountry> {
    if (!COUNTRY_KEY_PATTERN.test(countryKey)) {
      throw new Error(`Invalid countryKey (expected an ISO country code): ${countryKey}`);
    }
    const params: Record<string, QueryValue> = {
      marketId: requireMarketId(query.marketId),
      sort: query.sort ?? DEFAULT_SORT,
      order: query.order ?? DEFAULT_ORDER,
    };
    return this.request<ArrayOfCountry>(
      "GET",
      "/v1/countries/{countryKey}",
      { countryKey },
      params,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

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

/** Convenience factory mirroring `new CountriesClient(options)`. */
export function createClient(options: ClientOptions = {}): CountriesClient {
  return new CountriesClient(options);
}
