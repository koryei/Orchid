/**
 * Zero-dependency TypeScript SDK for the CarbonDoomsDay API
 * (`apisguru-apis-carbondoomsday.com-v1-swagger`).
 *
 * A real-time RESTish web API for worldwide carbon dioxide levels.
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
  { method: "GET", path: "/co2/", operationId: "co2_list" },
  { method: "GET", path: "/co2/{date}/", operationId: "co2_read" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single CO2 measurement: parts-per-million on a given day. */
export interface Co2Measurement {
  /** Date of the measurement (`YYYY-MM-DD`). */
  readonly date: string;
  /** Carbon dioxide concentration in parts per million (decimal string). */
  readonly ppm: string;
}

/** Paginated envelope returned by the list endpoint. */
export interface Co2Page {
  readonly count: number;
  readonly next?: string | null;
  readonly previous?: string | null;
  readonly results: readonly Co2Measurement[];
}

/** Basic-auth credentials for the API. */
export interface BasicAuth {
  readonly username: string;
  readonly password: string;
}

/** Parameters accepted by {@link OrchidClient.listCo2}. */
export interface ListCo2Params {
  /** Exact ppm value to filter on. */
  ppm?: number;
  /** Exact measurement date (`YYYY-MM-DD`). */
  date?: string;
  /** Inclusive date range, e.g. `2018-01-01,2018-12-31`. */
  dateRange?: string;
  /** Field to order results by, e.g. `date` or `-ppm`. */
  ordering?: string;
  /** Page number within the paginated result set. */
  page?: number;
  /** Number of results to return per page. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.getCo2}. */
export interface GetCo2Params {
  /** Response format negotiation (`application/json` or `text/csv`). */
  accept?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic-auth credentials sent as an `Authorization` header. */
  auth?: BasicAuth;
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

const DEFAULT_BASE_URL = "https://api.carbondoomsday.com/api";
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
 * Typed client for the CarbonDoomsDay API.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.listCo2({ limit: 10 });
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
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.auth) {
      headers.Authorization = `Basic ${btoa(`${options.auth.username}:${options.auth.password}`)}`;
    }
    this.headers = headers;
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

  /** `GET /co2/` — paginated CO2 measurements from the Mauna Loa observatory. */
  async listCo2(params: ListCo2Params = {}, options: RequestOptions = {}): Promise<Co2Page> {
    return this.request<Co2Page>(
      "GET",
      "/co2/",
      {
        ppm: params.ppm,
        date: params.date,
        date__range: params.dateRange,
        ordering: params.ordering,
        page: params.page,
        limit: params.limit,
      },
      options
    );
  }

  /** `GET /co2/{date}/` — one CO2 measurement for a specific date. */
  async getCo2(date: string, params: GetCo2Params = {}, options: RequestOptions = {}): Promise<Co2Measurement> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error(`Invalid date "${date}" (expected YYYY-MM-DD)`);
    }
    return this.request<Co2Measurement>(
      "GET",
      `/co2/${encodeURIComponent(date)}/`,
      {},
      params.accept ? { ...options, accept: params.accept } : options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions & { accept?: string }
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
        headers.set("Accept", sanitizeHeaderValue(options.accept ?? "application/json"));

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
