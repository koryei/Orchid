/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-27`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/byApi`, operationId: "Reports_ListByApi" },
  { method: "GET", path: `${SERVICE_PATH}/byUser`, operationId: "Reports_ListByUser" },
  { method: "GET", path: `${SERVICE_PATH}/byOperation`, operationId: "Reports_ListByOperation" },
  { method: "GET", path: `${SERVICE_PATH}/byProduct`, operationId: "Reports_ListByProduct" },
  { method: "GET", path: `${SERVICE_PATH}/byGeo`, operationId: "Reports_ListByGeo" },
  { method: "GET", path: `${SERVICE_PATH}/bySubscription`, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: `${SERVICE_PATH}/byTime`, operationId: "Reports_ListByTime" },
  { method: "GET", path: `${SERVICE_PATH}/byRequest`, operationId: "Reports_ListByRequest" },
];

/** Default API version of the OpenAPI document. */
export const API_VERSION = "2023-09-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by the Azure Resource Manager API. */
export type JsonObject = Record<string, unknown>;

/** Paged collection of report records. */
export interface ReportCollection extends JsonObject {
  readonly value?: readonly JsonObject[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Paged collection of request report records. */
export interface RequestReportCollection extends JsonObject {
  readonly value?: readonly JsonObject[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Path parameters shared by every reports operation. */
export interface ServicePathParams {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group holding the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Query parameters shared by every reports operation. */
export interface ReportQueryParams {
  /** OData filter expression (required by the service). */
  filter: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** OData order-by expression. */
  orderby?: string;
}

/** Parameters of `Reports_ListByTime` (adds a required interval). */
export interface ReportByTimeParams extends ReportQueryParams {
  /** ISO 8601 duration, a multiple of 15 minutes. */
  interval: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Override the `api-version` query parameter. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management reports API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const report = await client.listReportsByApi({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   filter: "timestamp ge 2024-01-01",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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

  /** `GET .../reports/byApi` — report records grouped by API. */
  async listReportsByApi(
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.requestReport("byApi", params, options);
  }

  /** `GET .../reports/byUser` — report records grouped by user. */
  async listReportsByUser(
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.requestReport("byUser", params, options);
  }

  /** `GET .../reports/byOperation` — report records grouped by operation. */
  async listReportsByOperation(
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.requestReport("byOperation", params, options);
  }

  /** `GET .../reports/byProduct` — report records grouped by product. */
  async listReportsByProduct(
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.requestReport("byProduct", params, options);
  }

  /** `GET .../reports/byGeo` — report records grouped by geography. */
  async listReportsByGeo(
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.requestReport("byGeo", params, options);
  }

  /** `GET .../reports/bySubscription` — report records grouped by subscription. */
  async listReportsBySubscription(
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.requestReport("bySubscription", params, options);
  }

  /** `GET .../reports/byTime` — report records grouped by time interval. */
  async listReportsByTime(
    params: ServicePathParams & ReportByTimeParams,
    options: RequestOptions = {}
  ): Promise<ReportCollection> {
    return this.requestReport("byTime", params, options, { interval: params.interval });
  }

  /** `GET .../reports/byRequest` — report records grouped by request. */
  async listReportsByRequest(
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions = {}
  ): Promise<RequestReportCollection> {
    return this.requestReport("byRequest", params, options);
  }

  private async requestReport(
    segment: string,
    params: ServicePathParams & ReportQueryParams,
    options: RequestOptions,
    extra: Record<string, QueryValue> = {}
  ): Promise<ReportCollection> {
    const path = fillPath(`${SERVICE_PATH}/${segment}`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const query: Record<string, QueryValue> = {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      "$orderby": params.orderby,
      ...extra,
      "api-version": this.apiVersion,
    };
    return this.request<ReportCollection>("GET", path, query, options);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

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
