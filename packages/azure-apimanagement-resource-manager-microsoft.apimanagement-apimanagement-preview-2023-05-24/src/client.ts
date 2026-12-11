/**
 * Zero-dependency TypeScript SDK for the Azure API Management reports API
 * (api-version 2023-05-01-preview). Uses only Web Standards: fetch, URL,
 * URLSearchParams, Headers and AbortController.
 */

/** Minimal fetch signature so the SDK never depends on a DOM lib at runtime. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A single OpenAPI operation exposed by the SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Report collection selectors supported by the API. */
export type ReportKind =
  | "byApi"
  | "byUser"
  | "byOperation"
  | "byProduct"
  | "byGeo"
  | "bySubscription"
  | "byTime"
  | "byRequest";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** 100% of the (METHOD, path) pairs declared in the OpenAPI specification. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "GET", path: `${SERVICE_ROOT}/byApi`, operationId: "Reports_ListByApi" },
  { method: "GET", path: `${SERVICE_ROOT}/byUser`, operationId: "Reports_ListByUser" },
  { method: "GET", path: `${SERVICE_ROOT}/byOperation`, operationId: "Reports_ListByOperation" },
  { method: "GET", path: `${SERVICE_ROOT}/byProduct`, operationId: "Reports_ListByProduct" },
  { method: "GET", path: `${SERVICE_ROOT}/byGeo`, operationId: "Reports_ListByGeo" },
  { method: "GET", path: `${SERVICE_ROOT}/bySubscription`, operationId: "Reports_ListBySubscription" },
  { method: "GET", path: `${SERVICE_ROOT}/byTime`, operationId: "Reports_ListByTime" },
  { method: "GET", path: `${SERVICE_ROOT}/byRequest`, operationId: "Reports_ListByRequest" },
];

/** OData query options accepted by every report operation. */
export interface ReportQuery {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
  filter: string;
  top?: number;
  skip?: number;
  orderBy?: string;
  interval?: string;
  signal?: AbortSignal;
}

/** Client configuration. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
  timeoutMs?: number;
}

/** Error raised for any non-2xx API response. */
export class OrchidHttpError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, statusText: string, body: string) {
    super(`HTTP ${status} ${statusText}`.trim());
    this.name = "OrchidHttpError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Azure API Management reports client. */
export class AzureApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetcher: FetchLike;
  private readonly timeoutMs: number | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = { accept: "application/json", ...(options.headers ?? {}) };
    this.fetcher = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = options.timeoutMs;
  }

  /** Builds the absolute request URL for a report selector. */
  buildUrl(kind: ReportKind, query: ReportQuery): string {
    const subscriptionId = query.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("subscriptionId is required");
    }
    const path = expandPath(`${SERVICE_ROOT}/${kind}`, {
      subscriptionId,
      resourceGroupName: query.resourceGroupName,
      serviceName: query.serviceName,
    });
    const url = new URL(path, this.baseUrl);
    const params = new URLSearchParams();
    params.set("$filter", query.filter);
    if (query.top !== undefined) params.set("$top", String(query.top));
    if (query.skip !== undefined) params.set("$skip", String(query.skip));
    if (query.orderBy !== undefined) params.set("$orderby", query.orderBy);
    if (query.interval !== undefined) params.set("interval", query.interval);
    params.set("api-version", this.apiVersion);
    url.search = params.toString();
    return url.toString();
  }

  private async request<T>(url: string, signal?: AbortSignal): Promise<T> {
    const init: RequestInit = { method: "GET", headers: new Headers(this.headers) };
    const timeoutMs = this.timeoutMs;
    if (signal !== undefined) {
      init.signal = signal;
    } else if (timeoutMs !== undefined) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      (timer as { unref?: () => void }).unref?.();
      init.signal = controller.signal;
    }
    const response = await this.fetcher(url, init);
    const text = await response.text();
    if (!response.ok) {
      throw new OrchidHttpError(response.status, response.statusText, text);
    }
    if (text.length === 0) return undefined as T;
    return JSON.parse(text) as T;
  }

  /** Lists report records for one selector. */
  getReport<T = Record<string, unknown>>(kind: ReportKind, query: ReportQuery): Promise<T> {
    return this.request<T>(this.buildUrl(kind, query), query.signal);
  }

  listByApi<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("byApi", query);
  }

  listByUser<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("byUser", query);
  }

  listByOperation<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("byOperation", query);
  }

  listByProduct<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("byProduct", query);
  }

  listByGeo<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("byGeo", query);
  }

  listBySubscription<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("bySubscription", query);
  }

  listByTime<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("byTime", query);
  }

  listByRequest<T = Record<string, unknown>>(query: ReportQuery): Promise<T> {
    return this.getReport<T>("byRequest", query);
  }
}
