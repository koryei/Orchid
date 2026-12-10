/**
 * Zero-dependency TypeScript SDK for the O2 Czech Republic Socio-demo API
 * (`apisguru-apis-o2.cz-sociodemo-1.2.0-swagger`).
 *
 * Returns time-aggregated counts of people in the O2 mobile network for a
 * basic residential unit, aggregated by age group or gender per hour.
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
  { method: "GET", path: "/age/{location}", operationId: "age" },
  { method: "GET", path: "/gender/{location}", operationId: "gender" },
  { method: "GET", path: "/info", operationId: "getInfo" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response with the result (`CountResult`). */
export interface CountResult {
  /** Final count as the result of the request. */
  readonly count?: string;
}

/** Response with error message (`ErrorResult`). */
export interface ErrorResult {
  /** Error response message content. */
  readonly message?: string;
}

/** Response to the info request (`InfoResult`). */
export interface InfoResult {
  readonly appName?: string;
  readonly appVendor?: string;
  readonly appVersion?: string;
  readonly backendAppName?: string;
  readonly backendAppVendor?: string;
  readonly backendAppVersion?: string;
  /** For which day are data valid. */
  readonly backendDataFrom?: string;
}

/** Parameters accepted by {@link OrchidClient.age}. */
export interface AgeParams {
  /** Basic residential unit, e.g. `127752`. */
  location: string;
  /** Age group (1: 8-18, 2: 19-25, 3: 26-35, 4: 36-55, 5: 56+). */
  ageGroup: string;
  /** Occurence type in the basic residential unit (1 - transit, 2 - visit). */
  occurenceType: string;
  /** Time interval for the count aggregation (from 0 to 23). */
  hour: string;
}

/** Parameters accepted by {@link OrchidClient.gender}. */
export interface GenderParams {
  /** Basic residential unit, e.g. `127752`. */
  location: string;
  /** Gender specification (1 - male, 2 - female). */
  g: string;
  /** Occurence type in the basic residential unit (1 - transit, 2 - visit). */
  occurenceType: string;
  /** Time interval for the count aggregation (from 0 to 23). */
  hour: string;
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

const DEFAULT_BASE_URL = "https://developer.o2.cz/sociodemo/sandbox/api";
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

function segment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[/?#\\]/.test(value) || value.includes("..")) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the O2 Socio-demo API.
 *
 * @example
 * const client = new OrchidClient();
 * const info = await client.getInfo();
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

  /** `GET /age/{location}` — presence in a location aggregated by age. */
  async age(params: AgeParams, options: RequestOptions = {}): Promise<CountResult | undefined> {
    return this.request<CountResult | undefined>(
      "GET",
      `/age/${segment(params.location, "location")}`,
      {
        ageGroup: params.ageGroup,
        occurenceType: params.occurenceType,
        hour: params.hour,
      },
      options
    );
  }

  /** `GET /gender/{location}` — presence in a location aggregated by gender. */
  async gender(params: GenderParams, options: RequestOptions = {}): Promise<CountResult | undefined> {
    return this.request<CountResult | undefined>(
      "GET",
      `/gender/${segment(params.location, "location")}`,
      {
        g: params.g,
        occurenceType: params.occurenceType,
        hour: params.hour,
      },
      options
    );
  }

  /** `GET /info` — information about versions of application and data. */
  async getInfo(options: RequestOptions = {}): Promise<InfoResult> {
    return this.request<InfoResult>("GET", "/info", {}, options);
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
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.status === 204) {
          return undefined as T;
        }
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
