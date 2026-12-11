/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway
 * REST API (2023-05-01-preview). Uses only Web Standards: fetch, URL,
 * URLSearchParams, Headers and AbortController.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export interface EndpointDef {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type PathParams = Record<string, string | number>;
export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ApiResponse<T = unknown> {
  status: number;
  headers: Headers;
  data: T;
  etag: string | null;
  nextLink: string | null;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 429, 500, 502, 503, 504]);

const GATEWAYS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways";
const GATEWAY = `${GATEWAYS}/{gatewayId}`;
const HOSTNAMES = `${GATEWAY}/hostnameConfigurations`;
const GATEWAY_APIS = `${GATEWAY}/apis`;
const AUTHORITIES = `${GATEWAY}/certificateAuthorities`;

/** Every (METHOD, path) pair defined by the 2023-05-01-preview Gateway OpenAPI document. */
export const SDK_ENDPOINTS: EndpointDef[] = [
  { method: "GET", path: GATEWAYS, operationId: "Gateway_ListByService" },
  { method: "HEAD", path: GATEWAY, operationId: "Gateway_GetEntityTag" },
  { method: "GET", path: GATEWAY, operationId: "Gateway_Get" },
  { method: "PUT", path: GATEWAY, operationId: "Gateway_CreateOrUpdate" },
  { method: "PATCH", path: GATEWAY, operationId: "Gateway_Update" },
  { method: "DELETE", path: GATEWAY, operationId: "Gateway_Delete" },
  { method: "POST", path: `${GATEWAY}/listKeys`, operationId: "Gateway_ListKeys" },
  { method: "POST", path: `${GATEWAY}/regenerateKey`, operationId: "Gateway_RegenerateKey" },
  { method: "POST", path: `${GATEWAY}/generateToken`, operationId: "Gateway_GenerateToken" },
  { method: "GET", path: HOSTNAMES, operationId: "GatewayHostnameConfiguration_ListByService" },
  { method: "HEAD", path: `${HOSTNAMES}/{hcId}`, operationId: "GatewayHostnameConfiguration_GetEntityTag" },
  { method: "GET", path: `${HOSTNAMES}/{hcId}`, operationId: "GatewayHostnameConfiguration_Get" },
  { method: "PUT", path: `${HOSTNAMES}/{hcId}`, operationId: "GatewayHostnameConfiguration_CreateOrUpdate" },
  { method: "DELETE", path: `${HOSTNAMES}/{hcId}`, operationId: "GatewayHostnameConfiguration_Delete" },
  { method: "GET", path: GATEWAY_APIS, operationId: "GatewayApi_ListByService" },
  { method: "HEAD", path: `${GATEWAY_APIS}/{apiId}`, operationId: "GatewayApi_GetEntityTag" },
  { method: "PUT", path: `${GATEWAY_APIS}/{apiId}`, operationId: "GatewayApi_CreateOrUpdate" },
  { method: "DELETE", path: `${GATEWAY_APIS}/{apiId}`, operationId: "GatewayApi_Delete" },
  { method: "GET", path: AUTHORITIES, operationId: "GatewayCertificateAuthority_ListByService" },
  { method: "HEAD", path: `${AUTHORITIES}/{certificateId}`, operationId: "GatewayCertificateAuthority_GetEntityTag" },
  { method: "GET", path: `${AUTHORITIES}/{certificateId}`, operationId: "GatewayCertificateAuthority_Get" },
  { method: "PUT", path: `${AUTHORITIES}/{certificateId}`, operationId: "GatewayCertificateAuthority_CreateOrUpdate" },
  { method: "DELETE", path: `${AUTHORITIES}/{certificateId}`, operationId: "GatewayCertificateAuthority_Delete" },
  { method: "POST", path: `${GATEWAY}/invalidateDebugCredentials`, operationId: "Gateway_InvalidateDebugCredentials" },
  { method: "POST", path: `${GATEWAY}/listDebugCredentials`, operationId: "Gateway_ListDebugCredentials" },
  { method: "POST", path: `${GATEWAY}/listTrace`, operationId: "Gateway_ListTrace" },
];

export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly requestId: string | null;

  constructor(status: number, body: unknown, requestId: string | null) {
    super(`Azure API Management request failed with status ${status}`);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

function interpolate(template: string, params: PathParams): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error(`missing path parameter "${key}" for ${template}`);
    return encodeURIComponent(String(value));
  });
}

function buildQuery(query: QueryParams | undefined): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  const rendered = search.toString();
  return rendered ? `?${rendered}` : "";
}

function retryDelayMs(headers: Headers, attempt: number, base: number): number {
  const raw = headers.get("retry-after");
  if (raw) {
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
    const at = Date.parse(raw);
    if (!Number.isNaN(at)) return Math.max(0, at - Date.now());
  }
  return base * 2 ** attempt;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function nextLinkOf(data: unknown): string | null {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const link = record["nextLink"];
    if (typeof link === "string") return link;
  }
  return null;
}

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private queryWithVersion(query: QueryParams | undefined): QueryParams {
    const merged: QueryParams = { "api-version": this.apiVersion };
    if (query) {
      for (const [key, value] of Object.entries(query)) merged[key] = value;
    }
    return merged;
  }

  async request<T = unknown>(
    method: HttpMethod,
    pathTemplate: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const path = interpolate(pathTemplate, options.pathParams ?? {});
    const target = `${this.baseUrl}${path}${buildQuery(this.queryWithVersion(options.query))}`;
    const headers = new Headers(options.headers ?? {});
    headers.set("accept", "application/json");
    if (this.token) headers.set("authorization", `Bearer ${this.token}`);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (payload !== undefined) headers.set("content-type", "application/json");

    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const external = options.signal;
      const forwardAbort = (): void => controller.abort();
      if (external) {
        if (external.aborted) controller.abort();
        else external.addEventListener("abort", forwardAbort, { once: true });
      }
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchImpl(target, init);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = retryDelayMs(response.headers, attempt, this.retryBaseDelayMs);
          await new Promise<void>((resolve) => setTimeout(resolve, delay));
          attempt += 1;
          continue;
        }
        const data = await readBody(response);
        if (!response.ok) {
          throw new ApiManagementError(response.status, data, response.headers.get("x-ms-request-id"));
        }
        return {
          status: response.status,
          headers: response.headers,
          data: data as T,
          etag: response.headers.get("etag"),
          nextLink: nextLinkOf(data),
        };
      } finally {
        clearTimeout(timer);
        if (external) external.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Invokes any operation in {@link SDK_ENDPOINTS} by its operationId. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) throw new Error(`unknown operationId "${operationId}"`);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  listGateways(pathParams: PathParams, query?: QueryParams): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("GET", GATEWAYS, { pathParams, query });
  }

  getGateway(pathParams: PathParams): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("GET", GATEWAY, { pathParams });
  }

  createOrUpdateGateway(
    pathParams: PathParams,
    body: unknown,
    headers?: Record<string, string>,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("PUT", GATEWAY, { pathParams, body, headers });
  }

  updateGateway(
    pathParams: PathParams,
    body: unknown,
    headers?: Record<string, string>,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("PATCH", GATEWAY, { pathParams, body, headers });
  }

  deleteGateway(pathParams: PathParams, headers?: Record<string, string>): Promise<ApiResponse<unknown>> {
    return this.request("DELETE", GATEWAY, { pathParams, headers });
  }

  listGatewayKeys(pathParams: PathParams): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("POST", `${GATEWAY}/listKeys`, { pathParams });
  }

  regenerateGatewayKey(pathParams: PathParams, body: unknown): Promise<ApiResponse<unknown>> {
    return this.request("POST", `${GATEWAY}/regenerateKey`, { pathParams, body });
  }

  generateGatewayToken(pathParams: PathParams, body: unknown): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("POST", `${GATEWAY}/generateToken`, { pathParams, body });
  }

  listGatewayApis(pathParams: PathParams, query?: QueryParams): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("GET", GATEWAY_APIS, { pathParams, query });
  }

  listHostnameConfigurations(
    pathParams: PathParams,
    query?: QueryParams,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    return this.request("GET", HOSTNAMES, { pathParams, query });
  }
}
