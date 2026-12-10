/**
 * Zero-dependency TypeScript SDK for the Azure API Management Reports API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-19`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PREFIX}/byApi`, operationId: "Reports_ListByApi" },
  { method: "GET", path: `${SERVICE_PREFIX}/byUser`, operationId: "Reports_ListByUser" },
  { method: "GET", path: `${SERVICE_PREFIX}/byOperation`, operationId: "Reports_ListByOperation" },
  { method: "GET", path: `${SERVICE_PREFIX}/byProduct`, operationId: "Reports_ListByProduct" },
  { method: "GET", path: `${SERVICE_PREFIX}/byGeo`, operationId: "Reports_ListByGeo" },
  { method: "GET", path: `${SERVICE_PREFIX}/bySubscription`, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: `${SERVICE_PREFIX}/byTime`, operationId: "Reports_ListByTime" },
  { method: "GET", path: `${SERVICE_PREFIX}/byRequest`, operationId: "Reports_ListByRequest" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Default Azure Resource Manager API version for this SDK. */
export const DEFAULT_API_VERSION = "2021-12-01-preview";

/** Parameters shared by every report operation. */
export interface ReportParams {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group that owns the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
  /** OData `$filter` expression (required by the API). */
  filter: string;
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Number of records to skip (`$skip`). */
  skip?: number;
  /** OData `$orderby` expression. */
  orderBy?: string;
  /** API version query parameter (defaults to {@link DEFAULT_API_VERSION}). */
  apiVersion?: string;
}

/** Parameters for `GET .../reports/byTime`, which additionally requires `interval`. */
export interface ReportByTimeParams extends ReportParams {
  /** ISO 8601 duration, a multiple of 15 minutes and non-zero. */
  interval: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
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
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure API Management Reports API.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const reports = await client.listReportsByApi({
 *   subscriptionId, resourceGroupName, serviceName, filter: "timestamp ge datetime'2024-01-01'"
 * });
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a known endpoint path, blocking SSRF and traversal. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const segment of path.split("/")) {
      if (segment === ".." || segment === ".") {
        throw new Error("Path traversal blocked");
      }
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../reports/byApi` — lists report records by API. */
  async listReportsByApi(params: ReportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", `${this.servicePath(params)}/byApi`, this.reportQuery(params), options);
  }

  /** `GET .../reports/byUser` — lists report records by user. */
  async listReportsByUser(params: ReportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", `${this.servicePath(params)}/byUser`, this.reportQuery(params), options);
  }

  /** `GET .../reports/byOperation` — lists report records by operation. */
  async listReportsByOperation(params: ReportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", `${this.servicePath(params)}/byOperation`, this.reportQuery(params), options);
  }

  /** `GET .../reports/byProduct` — lists report records by product. */
  async listReportsByProduct(params: ReportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", `${this.servicePath(params)}/byProduct`, this.reportQuery(params), options);
  }

  /** `GET .../reports/byGeo` — lists report records by geography. */
  async listReportsByGeo(params: ReportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", `${this.servicePath(params)}/byGeo`, this.reportQuery(params), options);
  }

  /** `GET .../reports/bySubscription` — lists report records by subscription. */
  async listReportsBySubscription(params: ReportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      `${this.servicePath(params)}/bySubscription`,
      this.reportQuery(params),
      options
    );
  }

  /** `GET .../reports/byTime` — lists report records grouped by time interval. */
  async listReportsByTime(params: ReportByTimeParams, options: RequestOptions = {}): Promise<unknown> {
    if (params.interval.length === 0) {
      throw new Error("interval is required for reports/byTime");
    }
    return this.request<unknown>(
      "GET",
      `${this.servicePath(params)}/byTime`,
      { ...this.reportQuery(params), interval: params.interval },
      options
    );
  }

  /** `GET .../reports/byRequest` — lists report records by request. */
  async listReportsByRequest(params: ReportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", `${this.servicePath(params)}/byRequest`, this.reportQuery(params), options);
  }

  private servicePath(params: ReportParams): string {
    return [
      "/subscriptions",
      encodeSegment(params.subscriptionId),
      "resourceGroups",
      encodeSegment(params.resourceGroupName),
      "providers",
      "Microsoft.ApiManagement",
      "service",
      encodeSegment(params.serviceName),
      "reports",
    ].join("/");
  }

  private reportQuery(params: ReportParams): Record<string, QueryValue> {
    return {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
      $orderby: params.orderBy,
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    };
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
