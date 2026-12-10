/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB private link
 * resources API (Microsoft.DocumentDB, api-version 2019-08-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface PrivateLinkResourceProperties {
  groupId?: string;
  requiredMembers?: string[];
}

export interface PrivateLinkResource {
  id?: string;
  name?: string;
  type?: string;
  properties?: PrivateLinkResourceProperties;
}

export interface PrivateLinkResourceListResult {
  value?: PrivateLinkResource[];
  nextLink?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export type AccessTokenSource = string | (() => Promise<string | undefined> | string | undefined);

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: AccessTokenSource;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface ListPrivateLinkResourcesParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

export interface GetPrivateLinkResourceParams extends ListPrivateLinkResourcesParams {
  groupName: string;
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

export const DEFAULT_API_VERSION = "2019-08-01-preview";

export const DEFAULT_BASE_URL = "https://management.azure.com";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/privateLinkResources";

const GET_PATH = `${LIST_PATH}/{groupName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: LIST_PATH, operationId: "PrivateLinkResources_ListByDatabaseAccount" },
  { method: "GET", path: GET_PATH, operationId: "PrivateLinkResources_Get" },
];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathParam(name: string, value: string): string {
  const raw = String(value ?? "");
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter ${name}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function resolvePath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => encodePathParam(key, params[key] ?? ""));
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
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

export class CosmosDbPrivateLinkResourcesClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: AccessTokenSource | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async resolveAuthHeader(): Promise<string | undefined> {
    if (this.accessToken === undefined) return undefined;
    const token =
      typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
    if (!token) return undefined;
    return `Bearer ${token}`;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, resolvePath(pathTemplate, pathParams), query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.resolveAuthHeader();
      if (auth) {
        headers.set("Authorization", sanitizeHeaderValue(auth));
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

  /**
   * Gets the private link resources that need to be created for a Cosmos DB
   * account (GET .../privateLinkResources).
   */
  async listByDatabaseAccount(
    params: ListPrivateLinkResourcesParams
  ): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>("GET", LIST_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    }, {
      "api-version": params.apiVersion ?? this.apiVersion,
    });
  }

  /**
   * Gets a specified private link resource for a Cosmos DB account
   * (GET .../privateLinkResources/{groupName}).
   */
  async get(params: GetPrivateLinkResourceParams): Promise<PrivateLinkResource> {
    return this.request<PrivateLinkResource>("GET", GET_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
      groupName: params.groupName,
    }, {
      "api-version": params.apiVersion ?? this.apiVersion,
    });
  }
}

export function createClient(options: ClientOptions = {}): CosmosDbPrivateLinkResourcesClient {
  return new CosmosDbPrivateLinkResourcesClient(options);
}
