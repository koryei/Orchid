/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * outbound network dependencies preview surface (2023-05-01-preview).
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

export interface EndpointDetail {
  port?: number;
  region?: string;
}

export interface EndpointDependency {
  domainName?: string;
  endpointDetails?: EndpointDetail[];
}

export interface OutboundEnvironmentEndpoint {
  category?: string;
  endpoints?: EndpointDependency[];
}

export interface OutboundEnvironmentEndpointList {
  value: OutboundEnvironmentEndpoint[];
  nextLink?: string;
}

export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface SDKEndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

export interface ListByServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  retry?: RetryOptions;
}

export interface RetryOptions {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface ApiErrorBody {
  status: number;
  body: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(body: ApiErrorBody) {
    super(`API Management request failed with status ${body.status}`);
    this.name = "ApiError";
    this.status = body.status;
    this.body = body.body;
  }
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2023-05-01-preview";

export const SDK_ENDPOINTS: SDKEndpointDescriptor[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    operationId: "OutboundNetworkDependenciesEndpoints_ListByService",
  },
];

const OUTBOUND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints";

function encodeSegment(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError("path parameter must be a non-empty string");
  }
  return encodeURIComponent(value);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason instanceof Error ? signal.reason : new Error("aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason instanceof Error ? signal.reason : new Error("aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function retryAfterMs(headers: Headers): number | null {
  const raw = headers.get("retry-after");
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  return null;
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken?: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly retry: RetryOptions;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.retry = options.retry ?? { maxRetries: 3, baseDelayMs: 50, maxDelayMs: 2_000 };
  }

  buildUrl(path: string, params: Record<string, string | undefined> = {}): string {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, value);
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  async request<T>(method: string, path: string, params: Record<string, string | undefined>, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, params);
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("request timed out")), this.timeoutMs);
      const onOuterAbort = () => controller.abort(options.signal?.reason);
      options.signal?.addEventListener("abort", onOuterAbort, { once: true });
      try {
        const headers = new Headers({ accept: "application/json" });
        if (this.accessToken) headers.set("authorization", `Bearer ${this.accessToken}`);
        const response = await this.fetchImpl(url, { method, headers, signal: controller.signal });
        if (response.status === 429 || response.status === 503 || response.status === 502) {
          if (attempt < this.retry.maxRetries) {
            const headerDelay = retryAfterMs(response.headers);
            const backoff = Math.min(this.retry.maxDelayMs, this.retry.baseDelayMs * 2 ** attempt);
            const jitter = Math.floor(backoff / 4) * Math.random();
            attempt += 1;
            await response.text();
            await sleep(headerDelay ?? backoff + jitter, options.signal);
            continue;
          }
        }
        const text = await response.text();
        let parsed: unknown = null;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            throw new ApiError({ status: response.status, body: text });
          }
        }
        if (!response.ok) throw new ApiError({ status: response.status, body: parsed });
        return parsed as T;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onOuterAbort);
      }
    }
  }

  async outboundNetworkDependenciesListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<OutboundEnvironmentEndpointList> {
    const path = OUTBOUND_PATH.replace("{subscriptionId}", encodeSegment(params.subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(params.resourceGroupName))
      .replace("{serviceName}", encodeSegment(params.serviceName));
    return this.request<OutboundEnvironmentEndpointList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
