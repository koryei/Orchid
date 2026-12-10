/**
 * Zero-dependency TypeScript SDK for the scideas.net Regression Analysis API
 * (`apisguru-apis-scideas.net-regression-1.0-openapi`).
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
  { method: "POST", path: "/regression/api", operationId: "post_regression_api" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * Request body of `POST /regression/api` (`regression_api_body`).
 *
 * `data` holds one comma separated variable string per CSV line and `key` is
 * the account API key.
 */
export interface RegressionRequestBody {
  /** One comma separated variable string per line of the source CSV. */
  readonly data: readonly string[];
  /** Account API key. */
  readonly key: string;
  /** Name of the variable treated as the outcome of the analysis. */
  readonly outcome_variable: string;
  /** Convert dates to `month` (1-12) or `week` (1-52). */
  readonly convert_date_to?: string;
  /** Variable names excluded from processing. */
  readonly ignore_variables?: readonly string[];
}

/** Monthly API quota counters (`result_calls`). */
export interface ResultCalls {
  /** Number of API calls allowed per month. */
  readonly limit?: number;
  /** True when the monthly limit has been reached. */
  readonly limit_reached?: boolean;
  /** Number of API calls made this month. */
  readonly this_month?: number;
}

/** One standardized regression coefficient (`result_standardized_coefficients`). */
export interface ResultStandardizedCoefficient {
  /** Standardized regression coefficient for the variable. */
  readonly coefficient?: number;
  /** Name of the variable. */
  readonly variable?: string;
}

/**
 * Successful analysis payload (`result`).
 *
 * The upstream document also declares a `calls` member whose raw JSON key
 * carries a stray trailing quote; it is exposed here as {@link Result.calls}.
 */
export interface Result {
  /** Monthly quota counters. */
  readonly calls?: ResultCalls;
  /** Number of data rows processed. */
  readonly data_count?: number;
  /** Either `month` or `week` when dates were converted. */
  readonly dates_converted_to?: string;
  /** Text used as the PDF footer. */
  readonly footer?: string;
  /** Text used as the PDF header. */
  readonly header?: string;
  /** Number of data rows used for the analysis. */
  readonly number_observations?: number;
  /** Number of data rows used to test model accuracy. */
  readonly number_tests?: number;
  /** Name of the variable processed as the outcome. */
  readonly outcome_variable?: string;
  /** `yes` for a paid subscriber, otherwise `no`. */
  readonly paid?: string;
  /** URL of the generated PDF summary. */
  readonly pdf?: string;
  /** Percentage accuracy of the created model. */
  readonly prediction_mean_accuracy?: number;
  /** Influence of each contributing variable, standardized. */
  readonly standardized_coefficients?: readonly ResultStandardizedCoefficient[];
  /** One human readable sentence per contributing variable. */
  readonly summary?: readonly string[];
  /** Variable names included in the analysis. */
  readonly tested_variables?: readonly string[];
}

/** Error envelope (`error`). */
export interface ApiErrorBody {
  /** Human readable error description, e.g. `invalid key`. */
  readonly error?: string;
}

/**
 * Response of `POST /regression/api` (`inline_response_200`): either a
 * {@link Result} or an {@link ApiErrorBody}.
 */
export type RegressionResponse = Result | ApiErrorBody;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://scideas.net";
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
 * Typed client for the scideas.net Regression Analysis API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer ..." } });
 * const analysis = await client.regression({
 *   data: ["25,female,30.2,0,yes,southwest,33900.65"],
 *   key: process.env.SCIDEAS_KEY ?? "",
 *   outcome_variable: "sales",
 * });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `POST /regression/api` — run a regression analysis over CSV variable rows. */
  async regression(
    body: RegressionRequestBody,
    options: RequestOptions = {}
  ): Promise<RegressionResponse> {
    return this.request<RegressionResponse>("POST", "/regression/api", body, options);
  }

  /** Alias of {@link OrchidClient.regression} named after the OpenAPI operation. */
  async postRegressionApi(
    body: RegressionRequestBody,
    options: RequestOptions = {}
  ): Promise<RegressionResponse> {
    return this.regression(body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: RegressionRequestBody,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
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
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
