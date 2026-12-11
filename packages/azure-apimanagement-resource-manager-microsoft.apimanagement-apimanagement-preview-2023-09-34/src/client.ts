/**
 * Zero-dependency TypeScript SDK for the Azure API Management workspace
 * logger surface (api-version 2023-09-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface LoggerContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: {
    loggerType?: string;
    description?: string;
    credentials?: Record<string, string>;
    isBuffered?: boolean;
    resourceId?: string;
  };
}

export interface LoggerUpdateContract {
  properties?: {
    loggerType?: string;
    description?: string;
    credentials?: Record<string, string>;
    isBuffered?: boolean;
  };
}

export interface LoggerCollection {
  value?: LoggerContract[];
  count?: number;
  nextLink?: string;
}

export interface ErrorResponse {
  code?: string;
  message?: string;
}

export interface ApiResponse<T> {
  status: number;
  data?: T;
  etag?: string;
  headers: Headers;
}

export interface HttpError extends Error {
  status: number;
  body?: unknown;
}

export interface ClientOptions {
  baseUrl?: string;
  subscriptionId: string;
  token?: string;
  apiVersion?: string;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}

export interface ListOptions {
  filter?: string;
  top?: number;
  skip?: number;
  signal?: AbortSignal;
}

export interface ScopeOptions {
  resourceGroupName: string;
  serviceName: string;
  workspaceId: string;
  loggerId?: string;
  signal?: AbortSignal;
}

export interface RequestOptions {
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-09-01-preview";

export const SDK_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers",
    operationId: "WorkspaceLogger_ListByWorkspace"
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}",
    operationId: "WorkspaceLogger_GetEntityTag"
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}",
    operationId: "WorkspaceLogger_Get"
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}",
    operationId: "WorkspaceLogger_CreateOrUpdate"
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}",
    operationId: "WorkspaceLogger_Update"
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}",
    operationId: "WorkspaceLogger_Delete"
  }
];

const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers";
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match: string, key: string) => {
    const value = values[key];
    if (value === undefined) return match;
    return encodeSegment(value);
  });
}

function toHttpError(status: number, body: unknown): HttpError {
  const message =
    body && typeof body === "object" && "message" in body && typeof (body as { message?: unknown }).message === "string"
      ? String((body as { message: string }).message)
      : `HTTP ${status}`;
  const err = new Error(message) as HttpError;
  err.status = status;
  err.body = body;
  return err;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly fetchImpl: typeof fetch;
  private readonly signal?: AbortSignal;

  constructor(options: ClientOptions) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = options.fetch ?? fetch;
    this.signal = options.signal;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const headers = new Headers({ Accept: "application/json" });
    if (this.token) headers.set("Authorization", `Bearer ${this.token}`);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    const signal = options.signal ?? this.signal;
    const init: RequestInit = {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    };
    if (signal) init.signal = signal;
    const response = await this.fetchImpl(url.toString(), init);
    const data = (await parseBody(response)) as T | undefined;
    if (!response.ok) throw toHttpError(response.status, data);
    const etag = response.headers.get("etag");
    const result: ApiResponse<T> = { status: response.status, headers: response.headers };
    if (data !== undefined) result.data = data;
    if (etag) result.etag = etag;
    return result;
  }

  private scopePath(scope: ScopeOptions, withLogger: boolean): string {
    const values: Record<string, string> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      workspaceId: scope.workspaceId
    };
    if (withLogger) {
      if (!scope.loggerId) throw new Error("loggerId is required");
      values["loggerId"] = scope.loggerId;
    }
    return fillPath(withLogger ? LOGGER_PATH : LOGGERS_PATH, values);
  }

  listByWorkspace(scope: ScopeOptions, options: ListOptions = {}): Promise<ApiResponse<LoggerCollection>> {
    return this.request<LoggerCollection>("GET", this.scopePath(scope, false), {
      query: { $filter: options.filter, $top: options.top, $skip: options.skip },
      signal: options.signal
    });
  }

  getEntityTag(scope: ScopeOptions): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("HEAD", this.scopePath(scope, true), { signal: scope.signal });
  }

  get(scope: ScopeOptions): Promise<ApiResponse<LoggerContract>> {
    return this.request<LoggerContract>("GET", this.scopePath(scope, true), { signal: scope.signal });
  }

  createOrUpdate(
    scope: ScopeOptions,
    body: LoggerContract,
    ifMatch?: string
  ): Promise<ApiResponse<LoggerContract>> {
    return this.request<LoggerContract>("PUT", this.scopePath(scope, true), {
      body,
      headers: ifMatch ? { "If-Match": ifMatch } : {},
      signal: scope.signal
    });
  }

  update(
    scope: ScopeOptions,
    body: LoggerUpdateContract,
    ifMatch: string
  ): Promise<ApiResponse<LoggerContract>> {
    return this.request<LoggerContract>("PATCH", this.scopePath(scope, true), {
      body,
      headers: { "If-Match": ifMatch },
      signal: scope.signal
    });
  }

  delete(scope: ScopeOptions, ifMatch: string): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("DELETE", this.scopePath(scope, true), {
      headers: { "If-Match": ifMatch },
      signal: scope.signal
    });
  }
}

export function createClient(options: ClientOptions): ApiManagementClient {
  return new ApiManagementClient(options);
}
