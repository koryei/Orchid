/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant settings API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A single tenant setting (name and value) returned by the service. */
export interface TenantSettingsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly settings?: Record<string, string>;
  };
}

/** A paged collection of tenant settings. */
export interface TenantSettingsCollection {
  readonly value?: readonly TenantSettingsContract[];
  readonly nextLink?: string;
}

/** Error payload returned by Azure Resource Manager. */
export interface ArmErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

export const DEFAULT_API_VERSION = "2023-09-01-preview";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface ListTenantSettingsParams extends ScopeParams {
  filter?: string;
  apiVersion?: string;
}

export interface GetTenantSettingParams extends ScopeParams {
  settingsType: string;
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

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: `${SERVICE_PATH}/settings`,
    operationId: "TenantSettings_ListByService",
  },
  {
    method: "GET",
    path: `${SERVICE_PATH}/settings/{settingsType}`,
    operationId: "TenantSettings_Get",
  },
];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/** Path segments must be non-empty and free of separators or traversal sequences. */
function safeSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  if (/[/\\?#]/.test(value) || value === "." || value === ".." || value.includes("..")) {
    throw new Error(`Invalid ${name}: path separators and traversal sequences are not allowed`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return safeSegment(key, value);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ApiManagementSettingsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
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
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Public settings for the service instance (GET .../settings). */
  async listTenantSettings(params: ListTenantSettingsParams): Promise<TenantSettingsCollection> {
    const path = fillPath(`${SERVICE_PATH}/settings`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<TenantSettingsCollection>("GET", path, {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      $filter: params.filter,
    });
  }

  /** Get one tenant setting by type (GET .../settings/{settingsType}). */
  async getTenantSetting(params: GetTenantSettingParams): Promise<TenantSettingsContract> {
    const path = fillPath(`${SERVICE_PATH}/settings/{settingsType}`, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      settingsType: params.settingsType,
    });
    return this.request<TenantSettingsContract>("GET", path, {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementSettingsClient {
  return new ApiManagementSettingsClient(options);
}
