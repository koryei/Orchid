/**
 * Zero-dependency TypeScript SDK for the Azure API Management Logger API
 * (2023-09-01-preview). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface LoggerCredentials {
  name?: string;
  connectionString?: string;
}

export interface LoggerContract {
  id?: string;
  type?: string;
  name?: string;
  properties?: {
    loggerType?: string;
    description?: string;
    credentials?: LoggerCredentials;
    isBuffered?: boolean;
    resourceId?: string;
  };
}

export interface LoggerCollection {
  value?: LoggerContract[];
  count?: number;
  nextLink?: string;
}

export interface LoggerUpdateContract {
  properties?: {
    loggerType?: string;
    description?: string;
    credentials?: LoggerCredentials;
    isBuffered?: boolean;
  };
}

export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface LoggerScope extends ServiceScope {
  loggerId: string;
}

export interface ListLoggersParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
}

export interface LoggerRequest extends LoggerScope {
  ifMatch?: string;
  apiVersion?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  token?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers",
    operationId: "Logger_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_Delete",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-09-01-preview";

function segment(value: string, label: string): string {
  if (!value) {
    throw new Error(`${label} is required`);
  }
  if (/[/\\?#]|\.\.|%2f|%5c/i.test(value)) {
    throw new Error(`Invalid ${label}: path traversal or separator characters are not allowed`);
  }
  return encodeURIComponent(value);
}

function expand(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter ${key}`);
    }
    return segment(value, key);
  });
}

function resolveBase(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = resolveBase(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ResponseMeta {
  etag?: string;
}

export class LoggerClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly token?: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Authorization", safeHeader(this.token ? `Bearer ${this.token}` : "Bearer anonymous"));
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, safeHeader(value));
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, safeHeader(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private servicePath(scope: ServiceScope): string {
    return `/subscriptions/${segment(scope.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      scope.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.ApiManagement/service/${segment(scope.serviceName, "serviceName")}/loggers`;
  }

  private loggerPath(scope: LoggerScope): string {
    return `${this.servicePath(scope)}/${segment(scope.loggerId, "loggerId")}`;
  }

  /** List the loggers of an API Management service instance (GET .../loggers). */
  async listLoggers(params: ListLoggersParams): Promise<LoggerCollection> {
    return this.request<LoggerCollection>(
      "GET",
      this.servicePath(params),
      {
        $filter: params.filter,
        $top: params.top === undefined ? undefined : String(params.top),
        $skip: params.skip === undefined ? undefined : String(params.skip),
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      },
      undefined
    );
  }

  /** Fetch the entity tag of a logger (HEAD .../loggers/{loggerId}). */
  async getEntityTag(params: LoggerRequest): Promise<ResponseMeta> {
    const path = this.loggerPath(params);
    const etag = await this.requestEtag(path, params.apiVersion);
    return { etag };
  }

  private async requestEtag(path: string, apiVersion?: string): Promise<string | undefined> {
    const url = buildUrl(this.baseUrl, path, { "api-version": apiVersion ?? DEFAULT_API_VERSION });
    const headers = new Headers();
    headers.set("Authorization", safeHeader(this.token ? `Bearer ${this.token}` : "Bearer anonymous"));
    const response = await this.fetchFn(url, { method: "HEAD", headers });
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, response.status, undefined);
    }
    const etag = response.headers.get("ETag");
    return etag === null ? undefined : etag;
  }

  /** Get a single logger (GET .../loggers/{loggerId}). */
  async getLogger(params: LoggerRequest): Promise<LoggerContract> {
    return this.request<LoggerContract>("GET", this.loggerPath(params), {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
  }

  /** Create or update a logger (PUT .../loggers/{loggerId}). */
  async createOrUpdateLogger(params: LoggerRequest, body: LoggerContract): Promise<LoggerContract> {
    return this.request<LoggerContract>(
      "PUT",
      this.loggerPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      params.ifMatch ? { "If-Match": params.ifMatch } : {}
    );
  }

  /** Update an existing logger (PATCH .../loggers/{loggerId}). */
  async updateLogger(params: LoggerRequest, body: LoggerUpdateContract): Promise<LoggerContract> {
    return this.request<LoggerContract>(
      "PATCH",
      this.loggerPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      params.ifMatch ? { "If-Match": params.ifMatch } : {}
    );
  }

  /** Delete a logger (DELETE .../loggers/{loggerId}). */
  async deleteLogger(params: LoggerRequest): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.loggerPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      params.ifMatch ? { "If-Match": params.ifMatch } : {}
    );
  }
}

export function createClient(options: ClientOptions = {}): LoggerClient {
  return new LoggerClient(options);
}
