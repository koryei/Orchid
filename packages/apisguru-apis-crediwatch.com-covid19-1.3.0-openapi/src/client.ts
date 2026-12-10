/**
 * Zero-dependency TypeScript SDK for Crediwatch's Covid APIs
 * (`apisguru-apis-crediwatch.com-covid19-1.3.0-openapi`).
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
  { method: "GET", path: "/api/v1/status/call", operationId: "status_call_api_v1_status_call_get" },
  { method: "GET", path: "/api/v1/status/sku", operationId: "status_sku_api_v1_status_sku_get" },
  { method: "GET", path: "/api/v1/verify/name", operationId: "verify_name_api_v1_verify_name_get" },
  { method: "GET", path: "/api/v1/verify/phone", operationId: "verify_business_api_v1_verify_phone_get" },
  { method: "GET", path: "/api/v1/verify/sku", operationId: "verify_sku_api_v1_verify_sku_get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Shared response envelope metadata. */
export interface VerifyNameMeta {
  readonly job_id?: string;
  readonly job_time?: number;
  readonly query: string;
}

/** Status payload returned for a placed call. */
export interface GetStatus {
  readonly answered_by?: string;
  readonly error?: string;
  readonly option_selected?: string;
  readonly phone_number?: string;
  readonly previously_verified_at?: string;
  readonly progress?: string;
  readonly token?: string;
}

/** Payload returned when a verification call is placed. */
export interface PlaceCall {
  readonly answered_by?: string;
  readonly error?: string;
  readonly option_selected?: string;
  readonly phone_number?: string;
  readonly previously_verified_at?: string;
  readonly progress?: string;
  readonly token?: string;
}

/** `StatusCall` response schema. */
export interface StatusCall {
  readonly meta: VerifyNameMeta;
  readonly data: GetStatus;
}

/** One business record returned by name verification. */
export interface VerifyNameData {
  readonly business_name?: string;
  readonly city?: string;
  readonly department_code_and_type?: readonly string[];
  readonly entity_type?: string;
  readonly is_gstn_verified?: boolean;
  readonly nature_of_business?: readonly string[];
  readonly pincode?: number;
  readonly registration_date?: string;
  readonly registration_type?: string;
  readonly state?: string;
}

/** `VerifyName` response schema. */
export interface VerifyName {
  readonly meta: VerifyNameMeta;
  readonly data: readonly VerifyNameData[];
}

/** `VerifyPhone` response schema (also used by SKU verification). */
export interface VerifyPhone {
  readonly meta: VerifyNameMeta;
  readonly data: PlaceCall;
}

/** One field-level validation failure. */
export interface ValidationError {
  readonly loc: readonly string[];
  readonly msg: string;
  readonly type: string;
}

/** `HTTPValidationError` response schema (HTTP 422). */
export interface HttpValidationError {
  readonly detail?: readonly ValidationError[];
}

/** Parameters for `GET /api/v1/status/call`. */
export interface StatusQueryParams {
  /** Phone number, SKU or token being polled. */
  readonly query: string;
}

/** Parameters for `GET /api/v1/status/sku`. */
export interface StatusSkuParams {
  /** SKU or token being polled. */
  readonly query: string;
}

/** Parameters for `GET /api/v1/verify/name`. */
export interface VerifyNameParams {
  /** Business name to verify. */
  readonly query: string;
  /** Optional state filter. */
  readonly state?: string;
  /** Optional city filter. */
  readonly city?: string;
}

/** Parameters for `GET /api/v1/verify/phone`. */
export interface VerifyPhoneParams {
  /** Phone number to verify. */
  readonly query: string;
  /** Locking period in hours (server default 24). */
  readonly lockingPeriod?: number;
}

/** Parameters for `GET /api/v1/verify/sku`. */
export interface VerifySkuParams {
  /** SKU to verify. */
  readonly query: string;
  /** Locking period in hours (server default 24). */
  readonly lockingPeriod?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the documented Crediwatch Covid host. */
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

const DEFAULT_BASE_URL = "https://api-covid.crediwatch.com";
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
 * Typed client for Crediwatch's Covid APIs.
 *
 * @example
 * const client = new OrchidClient();
 * const verified = await client.verifyName({ query: "Acme Pvt Ltd", state: "KA" });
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

  /** `GET /api/v1/status/call` — status of a verification call. */
  statusCall(params: StatusQueryParams, options: RequestOptions = {}): Promise<StatusCall> {
    return this.request<StatusCall>("GET", "/api/v1/status/call", { query: params.query }, options);
  }

  /** `GET /api/v1/status/sku` — status of a SKU verification. */
  statusSku(params: StatusSkuParams, options: RequestOptions = {}): Promise<StatusCall> {
    return this.request<StatusCall>("GET", "/api/v1/status/sku", { query: params.query }, options);
  }

  /** `GET /api/v1/verify/name` — verify a business name. */
  verifyName(params: VerifyNameParams, options: RequestOptions = {}): Promise<VerifyName> {
    return this.request<VerifyName>(
      "GET",
      "/api/v1/verify/name",
      { query: params.query, state: params.state, city: params.city },
      options
    );
  }

  /** `GET /api/v1/verify/phone` — place a verification call for a phone number. */
  verifyPhone(params: VerifyPhoneParams, options: RequestOptions = {}): Promise<VerifyPhone> {
    return this.request<VerifyPhone>(
      "GET",
      "/api/v1/verify/phone",
      { query: params.query, locking_period: params.lockingPeriod },
      options
    );
  }

  /** `GET /api/v1/verify/sku` — verify a SKU. */
  verifySku(params: VerifySkuParams, options: RequestOptions = {}): Promise<VerifyPhone> {
    return this.request<VerifyPhone>(
      "GET",
      "/api/v1/verify/sku",
      { query: params.query, locking_period: params.lockingPeriod },
      options
    );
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
