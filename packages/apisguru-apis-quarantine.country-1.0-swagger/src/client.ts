/**
 * Zero-dependency TypeScript SDK for the Coronavirus API
 * (`apisguru-apis-quarantine.country-1.0-swagger`).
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
  { method: "GET", path: "/spots/day", operationId: "getSpotsDay" },
  { method: "GET", path: "/spots/month", operationId: "getSpotsMonth" },
  { method: "GET", path: "/spots/week", operationId: "getSpotsWeek" },
  { method: "GET", path: "/spots/year", operationId: "getSpotsYear" },
  { method: "GET", path: "/summary/latest", operationId: "getSummaryLatest" },
  { method: "GET", path: "/summary/region", operationId: "getSummaryRegion" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Aggregate coronavirus figures for one region or the whole world. */
export interface Report {
  readonly name?: string;
  readonly active_cases?: number;
  readonly deaths?: number;
  readonly recovered?: number;
  readonly total_cases?: number;
  readonly death_ratio?: number;
  readonly recovery_ratio?: number;
  readonly change?: Report;
}

/** Time-bucketed chart entries keyed by timestamp. */
export interface SpotsResponse {
  readonly data?: Record<string, Report>;
  readonly status?: number;
  readonly type?: "stack" | "collection" | "pagination";
}

/** Situation report payload returned by `/summary/*`. */
export interface ReportResponse {
  readonly data?: {
    readonly change?: Report;
    readonly generated_on?: number;
    readonly regions?: Record<string, Report>;
    readonly summary?: Report;
  };
  readonly status?: number;
  readonly type?: "stack" | "collection" | "pagination";
}

/** Parameters accepted by the `/spots/*` operations. */
export interface SpotsParams {
  /** Region short name (required by the OpenAPI document). */
  region: string;
  /** Date to query spots on; the API defaults to today. */
  date?: string;
}

/** Parameters accepted by `GET /summary/latest`. */
export interface SummaryLatestParams {
  /** Date of the report; the API defaults to today. */
  date?: string;
}

/** Parameters accepted by `GET /summary/region`. */
export interface SummaryRegionParams {
  /** Region short name (required by the OpenAPI document). */
  region: string;
  /** Date of the report; the API defaults to today. */
  date?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.quarantine.country/api/v1";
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
 * Typed client for the Coronavirus API.
 *
 * @example
 * const client = new OrchidClient();
 * const latest = await client.getSummaryLatest();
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

  /** `GET /spots/day` — daily change chart for a region. */
  async getSpotsDay(params: SpotsParams, options: RequestOptions = {}): Promise<SpotsResponse> {
    return this.request<SpotsResponse>("GET", "/spots/day", { region: params.region, date: params.date }, options);
  }

  /** `GET /spots/month` — monthly change chart for a region. */
  async getSpotsMonth(params: SpotsParams, options: RequestOptions = {}): Promise<SpotsResponse> {
    return this.request<SpotsResponse>("GET", "/spots/month", { region: params.region, date: params.date }, options);
  }

  /** `GET /spots/week` — weekly change chart for a region. */
  async getSpotsWeek(params: SpotsParams, options: RequestOptions = {}): Promise<SpotsResponse> {
    return this.request<SpotsResponse>("GET", "/spots/week", { region: params.region, date: params.date }, options);
  }

  /** `GET /spots/year` — yearly change chart for a region. */
  async getSpotsYear(params: SpotsParams, options: RequestOptions = {}): Promise<SpotsResponse> {
    return this.request<SpotsResponse>("GET", "/spots/year", { region: params.region, date: params.date }, options);
  }

  /** `GET /summary/latest` — latest coronavirus situation report. */
  async getSummaryLatest(
    params: SummaryLatestParams = {},
    options: RequestOptions = {}
  ): Promise<ReportResponse> {
    return this.request<ReportResponse>("GET", "/summary/latest", { date: params.date }, options);
  }

  /** `GET /summary/region` — situation report for a single region. */
  async getSummaryRegion(params: SummaryRegionParams, options: RequestOptions = {}): Promise<ReportResponse> {
    return this.request<ReportResponse>(
      "GET",
      "/summary/region",
      { region: params.region, date: params.date },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, api_key: this.apiKey });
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
