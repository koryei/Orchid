/**
 * Zero-dependency TypeScript SDK for the Azure Metrics API
 * (`apisguru-apis-azure.com-monitor-metricscreate_api-2018-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Azure Metrics OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProvider}/{resourceTypeName}/{resourceName}/metrics",
    operationId: "Metrics_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One time series of metric values, one entry per unique dimension combination. */
export interface AzureTimeSeriesData {
  /** Dimension values matching the order of `dimNames`. */
  readonly dimValues?: readonly string[];
  /** Minimum value observed in the series. */
  readonly min: number;
  /** Maximum value observed in the series. */
  readonly max: number;
  /** Sum of the values observed in the series. */
  readonly sum: number;
  /** Number of samples aggregated into the series. */
  readonly count: number;
}

/** Base data of a metric document. */
export interface AzureMetricsBaseData {
  /** Metric namespace, for example `Microsoft.Storage/storageAccounts`. */
  readonly namespace: string;
  /** Metric name, for example `Transactions`. */
  readonly metric: string;
  /** Optional list of dimension names. */
  readonly dimNames?: readonly string[];
  /** Time series payload, one per unique dimension combination. */
  readonly series: readonly AzureTimeSeriesData[];
}

/** Metric data wrapper. */
export interface AzureMetricsData {
  readonly baseData: AzureMetricsBaseData;
}

/** The Azure metrics document posted to the metrics endpoint. */
export interface AzureMetricsDocument {
  /** Timestamp of the metric document in ISO 8601 format. */
  readonly time: string;
  readonly data: AzureMetricsData;
}

/** Failure detail returned by the metrics service. */
export interface MetricsApiError {
  /** Azure metrics error code. */
  readonly code?: string;
  /** Azure metrics error message. */
  readonly message?: string;
}

/** Failure envelope returned by the metrics service. */
export interface ApiFailureResponse {
  readonly error?: MetricsApiError;
}

/** Result returned by the metrics publish endpoint. */
export interface AzureMetricsResult {
  /** HTTP status code of the response. */
  readonly statusCode?: number;
  /** Failure details when the publish did not succeed. */
  readonly apiFailureResponse?: ApiFailureResponse;
}

/** Path parameters accepted by {@link AzureMetricsClient.createMetrics}. */
export interface MetricsResourceIds {
  /** Azure subscription id. */
  readonly subscriptionId: string;
  /** ARM resource group name. */
  readonly resourceGroupName: string;
  /** ARM resource provider name, for example `Microsoft.Storage`. */
  readonly resourceProvider: string;
  /** ARM resource type name, for example `storageAccounts`. */
  readonly resourceTypeName: string;
  /** ARM resource name. */
  readonly resourceName: string;
}

/** Constructor options for {@link AzureMetricsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://monitoring.azure.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly extraHeaders?: Record<string, string>;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Typed client for the Azure metrics publish API.
 *
 * @example
 * const client = new AzureMetricsClient({ token: process.env.AZURE_TOKEN });
 * await client.createMetrics(ids, document);
 */
export class AzureMetricsClient {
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

  /**
   * `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProvider}/{resourceTypeName}/{resourceName}/metrics`
   *
   * Publishes metric values for a single ARM resource.
   */
  async createMetrics(
    ids: MetricsResourceIds,
    document: AzureMetricsDocument,
    options: RequestOptions = {}
  ): Promise<AzureMetricsResult> {
    const path = fillPath(SDK_ENDPOINTS[0]?.path ?? "", {
      subscriptionId: ids.subscriptionId,
      resourceGroupName: ids.resourceGroupName,
      resourceProvider: ids.resourceProvider,
      resourceTypeName: ids.resourceTypeName,
      resourceName: ids.resourceName,
    });
    const payload = JSON.stringify(document);
    const result = await this.sendRaw("POST", path, {
      body: document,
      signal: options.signal,
      extraHeaders: {
        "Content-Type": "application/json",
        "Content-Length": String(byteLength(payload)),
      },
    });
    return (result.data ?? { statusCode: result.status }) as AzureMetricsResult;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, options.query);
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        for (const [key, value] of Object.entries(options.extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (bodyText !== undefined && !headers.has("Content-Type")) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new AzureMetricsClient(options)`. */
export function createClient(options: ClientOptions = {}): AzureMetricsClient {
  return new AzureMetricsClient(options);
}
