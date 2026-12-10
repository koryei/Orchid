/**
 * Zero-dependency TypeScript SDK for the Azure Anomaly Detector v1.0 data plane
 * (`apisguru-apis-azure.com-cognitiveservices-anomalydetector-1.0-swagger`).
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
  { method: "POST", path: "/timeseries/changePoint/detect", operationId: "ChangePointDetect" },
  { method: "POST", path: "/timeseries/entire/detect", operationId: "EntireDetect" },
  { method: "POST", path: "/timeseries/last/detect", operationId: "LastDetect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Granularity of a time series, used to validate the input series. */
export type Granularity = "yearly" | "monthly" | "weekly" | "daily" | "hourly" | "minutely";

/** One time series data point. */
export interface Point {
  /** Timestamp of a data point (ISO8601 format). */
  readonly timestamp: string;
  /** The measurement of that point, should be float. */
  readonly value: number;
}

/** Error codes returned by the service. */
export type AnomalyDetectorErrorCode =
  | "InvalidCustomInterval"
  | "BadArgument"
  | "InvalidGranularity"
  | "InvalidPeriod"
  | "InvalidModelArgument"
  | "InvalidSeries"
  | "InvalidJsonFormat"
  | "RequiredGranularity"
  | "RequiredSeries";

/** Error information returned by the API. */
export interface APIError {
  readonly code?: AnomalyDetectorErrorCode;
  readonly message?: string;
}

/** Request body shared by the entire and last detection operations. */
export interface DetectRequest {
  /** Time series data points, sorted by timestamp in ascending order. */
  readonly series: readonly Point[];
  /** Granularity used to verify whether the input series is valid. */
  readonly granularity: Granularity;
  /** Non-standard time interval, e.g. 5 for a 5 minute series. */
  readonly customInterval?: number;
  /** Periodic value of the series; determined automatically when omitted. */
  readonly period?: number;
  /** Advanced model parameter, max anomaly ratio of the series. */
  readonly maxAnomalyRatio?: number;
  /** Advanced model parameter between 0-99, lower means fewer anomalies. */
  readonly sensitivity?: number;
}

/** Request body of the change point detection operation. */
export interface ChangePointDetectRequest {
  /** Time series data points, sorted by timestamp in ascending order. */
  readonly series: readonly Point[];
  /** Granularity used to verify whether the input series is valid. */
  readonly granularity: Granularity;
  /** Non-standard time interval, e.g. 5 for a 5 minute series. */
  readonly customInterval?: number;
  /** Periodic value of the series; determined automatically when omitted. */
  readonly period?: number;
  /** Advanced model parameter, default stableTrendWindow is used when omitted. */
  readonly stableTrendWindow?: number;
  /** Advanced model parameter between 0.0-1.0 controlling trend tolerance. */
  readonly threshold?: number;
}

/** Response of the entire series detection operation. */
export interface EntireDetectResponse {
  readonly expectedValues: readonly number[];
  readonly isAnomaly: readonly boolean[];
  readonly isNegativeAnomaly: readonly boolean[];
  readonly isPositiveAnomaly: readonly boolean[];
  readonly lowerMargins: readonly number[];
  readonly upperMargins: readonly number[];
  readonly period: number;
}

/** Response of the latest point detection operation. */
export interface LastDetectResponse {
  readonly expectedValue: number;
  readonly isAnomaly: boolean;
  readonly isNegativeAnomaly: boolean;
  readonly isPositiveAnomaly: boolean;
  readonly lowerMargin: number;
  readonly upperMargin: number;
  readonly period: number;
  readonly suggestedWindow: number;
}

/** Response of the change point detection operation. */
export interface ChangePointDetectResponse {
  readonly confidenceScores: readonly number[];
  readonly isChangePoint: readonly boolean[];
  readonly period: number;
}

/** Constructor options for {@link AnomalyDetectorClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
  subscriptionKey?: string;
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
  /** Aborts the in-flight request. */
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

const DEFAULT_BASE_URL = "https://azure.local";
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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Anomaly Detector v1.0 data plane.
 *
 * @example
 * const client = new AnomalyDetectorClient({ subscriptionKey: key });
 * const result = await client.entireDetect({ series, granularity: "daily" });
 */
export class AnomalyDetectorClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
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

  /** `POST /timeseries/entire/detect` — detect anomalies for the entire series in batch. */
  async entireDetect(
    body: DetectRequest,
    options: RequestOptions = {}
  ): Promise<EntireDetectResponse> {
    return this.json<EntireDetectResponse>("/timeseries/entire/detect", body, options.signal);
  }

  /** `POST /timeseries/last/detect` — detect the anomaly status of the latest point. */
  async lastDetect(body: DetectRequest, options: RequestOptions = {}): Promise<LastDetectResponse> {
    return this.json<LastDetectResponse>("/timeseries/last/detect", body, options.signal);
  }

  /** `POST /timeseries/changePoint/detect` — detect change points for the entire series. */
  async changePointDetect(
    body: ChangePointDetectRequest,
    options: RequestOptions = {}
  ): Promise<ChangePointDetectResponse> {
    return this.json<ChangePointDetectResponse>(
      "/timeseries/changePoint/detect",
      body,
      options.signal
    );
  }

  private async json<T>(path: string, body: unknown, signal: AbortSignal | undefined): Promise<T> {
    const response = await this.send(path, body, signal);
    return decode<T>(await response.text());
  }

  private async send(path: string, body: unknown, signal: AbortSignal | undefined): Promise<Response> {
    const url = this.buildUrl(path);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        if (this.subscriptionKey !== undefined) {
          headers.set(
            "Ocp-Apim-Subscription-Key",
            sanitizeHeaderValue(this.subscriptionKey)
          );
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AnomalyDetectorClient(options)`. */
export function createClient(options: ClientOptions = {}): AnomalyDetectorClient {
  return new AnomalyDetectorClient(options);
}
