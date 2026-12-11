/**
 * Zero-dependency TypeScript SDK for Azure API Management (2023-05-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const API_VERSION = "2023-05-01-preview";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export type QueryValue = string | number | boolean | undefined;
export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SdkConfig {
  baseUrl?: string;
  subscriptionId?: string;
  apiVersion?: string;
  token?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SdkResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
  requestId: string | null;
}

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([408, 425, 429, 500, 502, 503, 504]);
const MAX_RETRIES = 2;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(response: Response | null, attempt: number): number {
  const header = response?.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 5000);
  }
  return Math.min(50 * 2 ** attempt, 1000);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeURIComponent(value);
  });
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function messageFor(status: number, body: unknown): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const error = record["error"];
    if (error && typeof error === "object") {
      const msg = (error as Record<string, unknown>)["message"];
      if (typeof msg === "string") return msg;
    }
    if (typeof record["message"] === "string") return record["message"];
  }
  return `Request failed with status ${status}`;
}

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly transport: FetchLike;

  constructor(config: SdkConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.subscriptionId = config.subscriptionId;
    this.apiVersion = config.apiVersion ?? API_VERSION;
    this.token = config.token;
    this.defaultHeaders = config.headers ?? {};
    const configured = config.fetch;
    this.transport =
      configured ??
      ((input: string, init?: RequestInit) => {
        const native = globalThis.fetch;
        if (typeof native !== "function") {
          return Promise.reject(new Error("No fetch implementation available"));
        }
        return native(input, init);
      });
  }

  private resolveSubscription(explicit?: string): string {
    const value = explicit ?? this.subscriptionId;
    if (!value) throw new Error("subscriptionId is required");
    return value;
  }

  private buildUrl(path: string, query: QueryParams | undefined): string {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<SdkResponse<T>> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, options.query);
    const headers = new Headers({
      accept: "application/json",
      ...this.defaultHeaders,
      ...(options.headers ?? {}),
    });
    if (this.token) headers.set("authorization", `Bearer ${this.token}`);
    const hasBody = options.body !== undefined;
    if (hasBody) headers.set("content-type", "application/json");

    let attempt = 0;
    for (;;) {
      const init: RequestInit = {
        method,
        headers,
        ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      };
      let response: Response;
      try {
        response = await this.transport(url, init);
      } catch (err) {
        if (attempt >= MAX_RETRIES) throw err;
        await sleep(retryDelay(null, attempt));
        attempt += 1;
        continue;
      }
      const data = await parseBody(response);
      if (!response.ok && RETRYABLE.has(response.status) && attempt < MAX_RETRIES) {
        await sleep(retryDelay(response, attempt));
        attempt += 1;
        continue;
      }
      if (!response.ok) {
        throw new ApiError(response.status, messageFor(response.status, data), data);
      }
      return {
        status: response.status,
        ok: response.ok,
        headers: response.headers,
        data: data as T,
        requestId: response.headers.get("x-ms-request-id"),
      };
    }
  }

  /** ApiManagementOperations_List: GET /providers/Microsoft.ApiManagement/operations */
  listOperations(query: QueryParams = {}, options: Omit<RequestOptions, "query"> = {}) {
    return this.request("GET", "/providers/Microsoft.ApiManagement/operations", {}, { ...options, query });
  }

  /** ApiManagementServiceSkus_ListAvailableServiceSkus */
  listAvailableServiceSkus(
    resourceGroupName: string,
    serviceName: string,
    subscriptionId?: string,
    query: QueryParams = {},
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, query }
    );
  }

  /** ApiManagementService_Restore */
  restore(
    resourceGroupName: string,
    serviceName: string,
    body: unknown,
    subscriptionId?: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, body }
    );
  }

  /** ApiManagementService_Backup */
  backup(
    resourceGroupName: string,
    serviceName: string,
    body: unknown,
    subscriptionId?: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, body }
    );
  }

  /** ApiManagementService_CreateOrUpdate */
  createOrUpdate(
    resourceGroupName: string,
    serviceName: string,
    body: unknown,
    subscriptionId?: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, body }
    );
  }

  /** ApiManagementService_Update */
  update(
    resourceGroupName: string,
    serviceName: string,
    body: unknown,
    subscriptionId?: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, body }
    );
  }

  /** ApiManagementService_Get */
  get(
    resourceGroupName: string,
    serviceName: string,
    subscriptionId?: string,
    query: QueryParams = {},
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, query }
    );
  }

  /** ApiManagementService_Delete */
  delete(
    resourceGroupName: string,
    serviceName: string,
    subscriptionId?: string,
    query: QueryParams = {},
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, query }
    );
  }

  /** ApiManagementService_MigrateToStv2 */
  migrateToStv2(
    resourceGroupName: string,
    serviceName: string,
    body: unknown,
    subscriptionId?: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/migrateToStv2",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, body }
    );
  }

  /** ApiManagementService_ListByResourceGroup */
  listByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    query: QueryParams = {},
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName },
      { ...options, query }
    );
  }

  /** ApiManagementService_List */
  list(subscriptionId?: string, query: QueryParams = {}, options: Omit<RequestOptions, "query"> = {}) {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
      { subscriptionId: this.resolveSubscription(subscriptionId) },
      { ...options, query }
    );
  }

  /** ApiManagementService_GetSsoToken */
  getSsoToken(
    resourceGroupName: string,
    serviceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      options
    );
  }

  /** ApiManagementService_CheckNameAvailability */
  checkNameAvailability(body: unknown, subscriptionId?: string, options: RequestOptions = {}) {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
      { subscriptionId: this.resolveSubscription(subscriptionId) },
      { ...options, body }
    );
  }

  /** ApiManagementService_GetDomainOwnershipIdentifier */
  getDomainOwnershipIdentifier(subscriptionId?: string, options: RequestOptions = {}) {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
      { subscriptionId: this.resolveSubscription(subscriptionId) },
      options
    );
  }

  /** ApiManagementService_ApplyNetworkConfigurationUpdates */
  applyNetworkConfigurationUpdates(
    resourceGroupName: string,
    serviceName: string,
    body: unknown,
    subscriptionId?: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
      { subscriptionId: this.resolveSubscription(subscriptionId), resourceGroupName, serviceName },
      { ...options, body }
    );
  }
}

export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.ApiManagement/operations",
    operationId: "ApiManagementOperations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
    operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
    operationId: "ApiManagementService_Restore",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
    operationId: "ApiManagementService_Backup",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/migrateToStv2",
    operationId: "ApiManagementService_MigrateToStv2",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
    operationId: "ApiManagementService_GetSsoToken",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
    operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
];

export function createClient(config: SdkConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
