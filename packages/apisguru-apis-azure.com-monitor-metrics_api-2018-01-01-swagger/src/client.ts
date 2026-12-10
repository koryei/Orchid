/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Metrics REST API
 * (Microsoft.Insights 2018-01-01). Uses only Web Standards: fetch, URL,
 * Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface LocalizableString {
  value: string;
  localizedValue?: string;
}

export interface MetricValue {
  timeStamp: string;
  average?: number;
  count?: number;
  maximum?: number;
  minimum?: number;
  total?: number;
}

export interface MetadataValue {
  name?: LocalizableString;
  value?: string;
}

export interface TimeSeriesElement {
  data?: MetricValue[];
  metadatavalues?: MetadataValue[];
}

export type MetricUnit =
  | "Count"
  | "Bytes"
  | "Seconds"
  | "CountPerSecond"
  | "BytesPerSecond"
  | "Percent"
  | "MilliSeconds"
  | "ByteSeconds"
  | "Unspecified"
  | "Cores"
  | "MilliCores"
  | "NanoCores"
  | "BitsPerSecond";

export interface Metric {
  id: string;
  type: string;
  name: LocalizableString;
  unit: MetricUnit;
  timeseries: TimeSeriesElement[];
}

export interface MetricsResponse {
  cost?: number;
  interval?: string;
  namespace?: string;
  resourceregion?: string;
  timespan: string;
  value: Metric[];
}

export interface ErrorResponse {
  code?: string;
  message?: string;
}

export type ResultType = "Data" | "Metadata";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface ListMetricsParams {
  resourceUri: string;
  timespan?: string;
  interval?: string;
  metricnames?: string;
  aggregation?: string;
  top?: number;
  orderby?: string;
  filter?: string;
  resultType?: ResultType;
  metricnamespace?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/{resourceUri}/providers/microsoft.insights/metrics",
    operationId: "Metrics_List",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";

/**
 * Validates one path parameter value and percent-encodes each of its segments.
 * Azure resource identifiers legitimately contain slashes, so slashes are kept
 * as separators while traversal sequences, control characters and encoded dots
 * are rejected outright.
 */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MonitorMetricsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists the metric values for a resource. */
  async listMetrics(params: ListMetricsParams): Promise<MetricsResponse | undefined> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    if (params.resultType !== undefined && params.resultType !== "Data" && params.resultType !== "Metadata") {
      throw new Error(`resultType must be "Data" or "Metadata"`);
    }
    return this.request<MetricsResponse | undefined>(
      "GET",
      buildPath("/{resourceUri}/providers/microsoft.insights/metrics", { resourceUri }),
      {
        timespan: params.timespan,
        interval: params.interval,
        metricnames: params.metricnames,
        aggregation: params.aggregation,
        top: params.top,
        orderby: params.orderby,
        $filter: params.filter,
        resultType: params.resultType,
        metricnamespace: params.metricnamespace,
      }
    );
  }
}

export function createClient(options: ClientOptions = {}): MonitorMetricsClient {
  return new MonitorMetricsClient(options);
}
