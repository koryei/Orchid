/**
 * Zero-dependency TypeScript SDK for the Azure API Management connectivity
 * troubleshooting REST API (api-version 2023-09-01-preview).
 *
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
  query?: Record<string, string | number | boolean | undefined>;
}

export interface ConnectivityCheckRequestSource {
  region?: string;
  instance?: number;
}

export interface ConnectivityCheckRequestDestination {
  address: string;
  port: number;
}

export interface ConnectivityCheckRequest {
  source?: ConnectivityCheckRequestSource;
  destination: ConnectivityCheckRequestDestination;
  protocol?: "TCP" | "HTTP" | "HTTPS";
  protocolConfiguration?: Record<string, unknown>;
  preferredIPVersion?: "IPv4" | "IPv6";
}

export interface ConnectivityIssue {
  origin?: string;
  severity?: string;
  type?: string;
  [key: string]: unknown;
}

export interface ConnectivityHop {
  type?: string;
  id?: string;
  address?: string;
  resourceId?: string;
  nextHopIds?: string[];
  issues?: ConnectivityIssue[];
}

export interface ConnectivityCheckError {
  code?: string;
  message?: string;
  details?: Array<{ code?: string; message?: string }>;
  [key: string]: unknown;
}

export interface ConnectivityCheckResponse {
  hops?: ConnectivityHop[];
  connectionStatus?: string;
  avgLatencyInMs?: number;
  minLatencyInMs?: number;
  maxLatencyInMs?: number;
  probesSent?: number;
  probesFailed?: number;
  error?: ConnectivityCheckError;
  [key: string]: unknown;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(message: string, status: number, details: unknown) {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.details = details;
  }
}

export const API_VERSION = "2023-09-01-preview";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck",
    operationId: "PerformConnectivityCheckAsync",
  },
] as const satisfies readonly EndpointDescriptor[];

export interface ConnectivityCheckParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  body: ConnectivityCheckRequest;
}

export interface ClientConfig {
  baseUrl?: string;
  accessToken?: string;
  apiVersion?: string;
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
}

const CONNECTIVITY_CHECK_PATH: string = SDK_ENDPOINTS[0].path;

export function buildPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`missing path parameter "${key}"`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(path.replace(/^\//, ""), baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultHeaders: Record<string, string>;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? API_VERSION;
    this.accessToken = config.accessToken;
    this.fetchImpl = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.defaultHeaders = config.headers ?? {};
  }

  private headers(extra: Record<string, string> | undefined, hasBody: boolean): Headers {
    const headers = new Headers(this.defaultHeaders);
    if (hasBody && !headers.has("content-type")) headers.set("content-type", "application/json");
    headers.set("accept", "application/json");
    if (this.accessToken && !headers.has("authorization")) {
      headers.set("authorization", `Bearer ${this.accessToken}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) headers.set(key, value);
    return headers;
  }

  async request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, { ...options.query, "api-version": this.apiVersion });
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs !== undefined && timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    const onAbort = (): void => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) controller.abort();
      else options.signal.addEventListener("abort", onAbort, { once: true });
    }
    try {
      const init: RequestInit = {
        method,
        headers: this.headers(options.headers, body !== undefined),
        signal: controller.signal,
        redirect: "follow",
      };
      if (body !== undefined) init.body = JSON.stringify(body);
      const response = await this.fetchImpl(url, init);
      const text = await response.text();
      let payload: unknown = undefined;
      if (text.length > 0) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = text;
        }
      }
      if (!response.ok) {
        const message =
          isRecord(payload) && typeof payload.message === "string"
            ? payload.message
            : `HTTP ${response.status} ${response.statusText}`;
        throw new OrchidApiError(message, response.status, payload);
      }
      return payload as T;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (options.signal) options.signal.removeEventListener("abort", onAbort);
    }
  }

  performConnectivityCheckAsync(
    params: ConnectivityCheckParams,
    options?: RequestOptions
  ): Promise<ConnectivityCheckResponse> {
    const path = buildPath(CONNECTIVITY_CHECK_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<ConnectivityCheckResponse>("POST", path, params.body, options);
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
