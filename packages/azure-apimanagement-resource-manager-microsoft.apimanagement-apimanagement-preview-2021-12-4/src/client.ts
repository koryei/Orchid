/**
 * Zero-dependency TypeScript SDK for Azure API Management (2021-12-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of the Azure API Management preview specification. */
export const API_VERSION = "2021-12-01-preview";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Options shared by every SDK method. */
export interface RequestOptions {
  /** Overrides the client base URL for this call. */
  baseUrl?: string;
  /** Extra query parameters (api-version is added automatically). */
  query?: Record<string, string | number | boolean | undefined>;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** JSON request body. */
  body?: unknown;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Credentials and transport configuration. */
export interface ClientConfig {
  /** Azure subscription id used by every operation. */
  subscriptionId: string;
  /** Bearer token used for the Authorization header. */
  token?: string;
  /** Base URL, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Custom fetch implementation, defaults to the global fetch. */
  fetch?: FetchLike;
  /** Milliseconds before the request is aborted, defaults to 30000. */
  timeoutMs?: number;
}

/** Minimal fetch signature so the SDK stays dependency-free. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;

  readonly body: string;

  constructor(status: number, body: string) {
    super(`Azure API Management request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Minimal Api Management contract returned by the deleted service endpoints. */
export interface DeletedServiceContract {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  serviceId?: string;
  scheduledPurgeDate?: string;
  deletionDate?: string;
}

/** Pageable collection of soft-deleted services. */
export interface DeletedServicesCollection {
  value?: DeletedServiceContract[];
  nextLink?: string;
}

/** Parameters for operations targeting one soft-deleted service. */
export interface DeletedServiceParams {
  location: string;
  serviceName: string;
}

/** Fill `{placeholder}` segments of an OpenAPI path template. */
export function buildPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Azure API Management SDK client. */
export class ApiManagementClient {
  private readonly config: Required<Omit<ClientConfig, "token">> & { token?: string };

  constructor(config: ClientConfig) {
    if (!config.subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    this.config = {
      subscriptionId: config.subscriptionId,
      token: config.token,
      baseUrl: (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, ""),
      fetch: config.fetch ?? ((input, init) => fetch(input, init)),
      timeoutMs: config.timeoutMs ?? 30000,
    };
  }

  /** Generic transport used by every generated method. */
  async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const base = (options.baseUrl ?? this.config.baseUrl).replace(/\/+$/, "");
    const path = buildPath(template, { subscriptionId: this.config.subscriptionId });
    const url = new URL(`${base}${path}`);
    url.searchParams.set("api-version", API_VERSION);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const headers = new Headers({ Accept: "application/json" });
    if (this.config.token) headers.set("Authorization", `Bearer ${this.config.token}`);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(options.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    if (options.signal) {
      options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
    try {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) init.body = payload;
      const response = await this.config.fetch(url.toString(), init);
      const data = await parseBody(response);
      if (!response.ok) {
        throw new ApiError(response.status, typeof data === "string" ? data : JSON.stringify(data));
      }
      return data as T;
    } finally {
      clearTimeout(timer);
    }
  }

  /** DeletedServices_ListBySubscription: lists soft-deleted services of the subscription. */
  listDeletedServices(options: RequestOptions = {}): Promise<DeletedServicesCollection> {
    return this.request<DeletedServicesCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
      options,
    );
  }

  /** DeletedServices_GetByName: fetches one soft-deleted service. */
  getDeletedService(params: DeletedServiceParams, options: RequestOptions = {}): Promise<DeletedServiceContract> {
    return this.request<DeletedServiceContract>(
      "GET",
      `/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/${encodeURIComponent(params.location)}/deletedservices/${encodeURIComponent(params.serviceName)}`,
      options,
    );
  }

  /** DeletedServices_Purge: purges a soft-deleted service permanently. */
  purgeDeletedService(params: DeletedServiceParams, options: RequestOptions = {}): Promise<DeletedServiceContract | null> {
    return this.request<DeletedServiceContract | null>(
      "DELETE",
      `/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/${encodeURIComponent(params.location)}/deletedservices/${encodeURIComponent(params.serviceName)}`,
      options,
    );
  }
}

/** Manifest covering 100% of the operations in the OpenAPI specification. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
    operationId: "DeletedServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
    operationId: "DeletedServices_GetByName",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
    operationId: "DeletedServices_Purge",
  },
];

/** Convenience factory. */
export function createClient(config: ClientConfig): ApiManagementClient {
  return new ApiManagementClient(config);
}
