/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Metrics API
 * (`apisguru-apis-azure.com-monitor-metrics_api-2017-05-01-preview-swagger`).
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
  {
    method: "GET",
    path: "/{resourceUri}/providers/microsoft.insights/metrics",
    operationId: "Metrics_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The unit of a metric. */
export type Unit =
  | "Count"
  | "Bytes"
  | "Seconds"
  | "CountPerSecond"
  | "BytesPerSecond"
  | "Percent"
  | "MilliSeconds"
  | "ByteSeconds"
  | "Unspecified";

/** Reduces the set of data collected. */
export type ResultType = "Data" | "Metadata";

/** The localizable string class. */
export interface LocalizableString {
  readonly value: string;
  readonly localizedValue?: string;
}

/** Represents a metric metadata value. */
export interface MetadataValue {
  readonly name?: LocalizableString;
  readonly value?: string;
}

/** Represents a metric value. */
export interface MetricValue {
  readonly timeStamp: string;
  readonly average?: number;
  readonly count?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly total?: number;
}

/** A time series result type. */
export interface TimeSeriesElement {
  readonly data?: readonly MetricValue[];
  readonly metadatavalues?: readonly MetadataValue[];
}

/** The result data of a query. */
export interface Metric {
  readonly id: string;
  readonly type: string;
  readonly name: LocalizableString;
  readonly unit: Unit;
  readonly timeseries: readonly TimeSeriesElement[];
}

/** The response to a metrics query. */
export interface MetricsResponse {
  readonly timespan: string;
  readonly value: readonly Metric[];
  readonly cost?: number;
  readonly interval?: string;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by `Metrics_List`. */
export interface MetricsListParams {
  /** The identifier of the resource, without a leading slash. */
  resourceUri: string;
  /** The timespan of the query: `startDateTime_ISO/endDateTime_ISO`. */
  timespan?: string;
  /** The interval (timegrain) of the query, e.g. `PT1M`. */
  interval?: string;
  /** The name of the metric to retrieve. */
  metric?: string;
  /** Comma separated aggregation types to retrieve, e.g. `Average,count`. */
  aggregation?: string;
  /** The maximum number of records to retrieve (int32). */
  top?: number;
  /** The aggregation and direction used for sorting, e.g. `sum asc`. */
  orderBy?: string;
  /** OData filter reducing the metric data returned. */
  filter?: string;
  /** Reduces the set of data collected. */
  resultType?: ResultType;
  /** Client API version, defaults to `2017-05-01-preview`. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-05-01-preview";
const METRICS_SUFFIX = "/providers/microsoft.insights/metrics";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Normalize an ARM resource identifier into a safe relative path.
 *
 * The OpenAPI document marks `resourceUri` with `x-ms-skip-url-encoding`, so
 * slashes stay literal while every other segment is percent-encoded. Dot
 * segments, control characters and scheme prefixes are rejected to block path
 * traversal, CRLF injection and SSRF through an absolute URL.
 */
export function encodeResourceUri(resourceUri: string): string {
  const trimmed = resourceUri.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: resourceUri");
  }
  if (CONTROL_CHARS.test(trimmed)) {
    throw new Error("Invalid control character in resourceUri");
  }
  if (trimmed.includes("://") || trimmed.startsWith("//")) {
    throw new Error("resourceUri must be a relative resource path");
  }
  const segments: string[] = [];
  for (const raw of trimmed.split("/")) {
    if (raw.length === 0 || raw === "." || raw === "..") {
      throw new Error("Invalid segment in resourceUri");
    }
    segments.push(encodeURIComponent(raw));
  }
  return segments.join("/");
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
 * Typed client for the Azure Monitor Metrics API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const metrics = await client.metricsList({ resourceUri: "subscriptions/sub/resourceGroups/rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /**
   * `GET /{resourceUri}/providers/microsoft.insights/metrics` — lists the metric
   * values for a resource.
   */
  async metricsList(
    params: MetricsListParams,
    options: RequestOptions = {}
  ): Promise<MetricsResponse> {
    const path = `/${encodeResourceUri(params.resourceUri)}${METRICS_SUFFIX}`;
    if (params.top !== undefined && !Number.isInteger(params.top)) {
      throw new Error("top must be an integer");
    }
    return this.request<MetricsResponse>(
      "GET",
      path,
      {
        timespan: params.timespan,
        interval: params.interval,
        metric: params.metric,
        aggregation: params.aggregation,
        $top: params.top,
        $orderby: params.orderBy,
        $filter: params.filter,
        resultType: params.resultType,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
