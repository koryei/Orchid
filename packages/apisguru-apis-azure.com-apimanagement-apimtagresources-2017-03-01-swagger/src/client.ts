/**
 * Zero-dependency TypeScript SDK for the Azure API Management TagResources
 * REST API (2017-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ResourceContract {
  /** Resource ID. */
  id?: string;
  /** Resource name. */
  name?: string;
  /** Resource type for API Management resource. */
  type?: string;
}

export interface OperationEntityContractProperties {
  apiName?: string;
  apiRevision?: string;
  apiVersion?: string;
  description?: string;
  displayName?: string;
  method?: string;
  urlTemplate?: string;
}

export interface OperationEntityContract extends ResourceContract {
  properties?: OperationEntityContractProperties;
}

export interface TagContractProperties {
  /** Tag name. */
  displayName?: string;
}

export interface TagContract extends ResourceContract {
  properties?: TagContractProperties;
}

export interface ApiVersionSetContractProperties {
  description?: string;
  displayName?: string;
  versionHeaderName?: string;
  versionQueryName?: string;
  versioningScheme?: string;
}

export interface ApiVersionSetContract extends ResourceContract {
  properties?: ApiVersionSetContractProperties;
}

export interface ApiContractProperties {
  apiRevision?: string;
  apiVersion?: string;
  apiVersionSet?: ApiVersionSetContract;
  apiVersionSetId?: string;
  authenticationSettings?: {
    oAuth2?: { authorizationServerId?: string; scope?: string };
  };
  description?: string;
  displayName?: string;
  isCurrent?: boolean;
  isOnline?: boolean;
  path?: string;
  protocols?: string[];
  serviceUrl?: string;
  subscriptionKeyParameterNames?: { header?: string; query?: string };
  type?: string;
}

export interface ApiContract extends ResourceContract {
  properties?: ApiContractProperties;
}

export interface ProductContractProperties {
  approvalRequired?: boolean;
  description?: string;
  displayName?: string;
  state?: string;
  subscriptionRequired?: boolean;
  subscriptionsLimit?: number;
  terms?: string;
}

export interface ProductContract extends ResourceContract {
  properties?: ProductContractProperties;
}

export interface TagResourceContractProperties {
  api?: ApiContract;
  operation?: OperationEntityContract;
  product?: ProductContract;
  tag?: TagContract;
}

export interface TagResourceContract extends ResourceContract {
  properties?: TagResourceContractProperties;
}

export interface TagResourceCollection {
  /** Next page link if any. */
  nextLink?: string;
  /** Page values. */
  value?: TagResourceContract[];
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
  apiVersion?: string;
}

export interface TagResourceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface ListTagResourcesParams extends TagResourceScope {
  $filter?: string;
  $top?: number;
  $skip?: number;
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

const TAG_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: TAG_RESOURCES_PATH, operationId: "TagResource_ListByService" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireHeaderSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} header value`);
  }
  return value;
}

function scopeParams(scope: TagResourceScope): Record<string, string> {
  const params: Record<string, string> = {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    serviceName: requireValue("serviceName", scope.serviceName),
  };
  if (!SERVICE_NAME_PATTERN.test(params.serviceName ?? "")) {
    throw new Error("serviceName must match ^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$");
  }
  return params;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type QueryParams = Record<string, string | number | undefined>;

export class ApiManagementTagResourcesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, requireHeaderSafe(key, value));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(method: string, path: string, query: QueryParams): Promise<T> {
    const url = this.buildUrl(path, query);
    const headers = this.buildHeaders();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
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
        const isClientError = error instanceof ApiError && error.status < 500 && error.status !== 429;
        if (isClientError || attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Lists a collection of resources associated with tags.
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources`
   */
  async listByService(params: ListTagResourcesParams): Promise<TagResourceCollection | undefined> {
    if (params.$top !== undefined && params.$top < 1) {
      throw new Error("$top must be >= 1");
    }
    if (params.$skip !== undefined && params.$skip < 0) {
      throw new Error("$skip must be >= 0");
    }
    const query: QueryParams = {
      $filter: params.$filter,
      $top: params.$top,
      $skip: params.$skip,
    };
    return this.request<TagResourceCollection | undefined>(
      "GET",
      buildPath(TAG_RESOURCES_PATH, scopeParams(params)),
      query
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementTagResourcesClient {
  return new ApiManagementTagResourcesClient(options);
}
