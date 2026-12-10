/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB
 * privateEndpointConnections REST API (2019-08-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface PrivateEndpointProperty {
  id?: string;
}

export interface PrivateLinkServiceConnectionStateProperty {
  actionsRequired?: string;
  description?: string;
  status?: string;
}

export interface PrivateEndpointConnectionProperties {
  privateEndpoint?: PrivateEndpointProperty;
  privateLinkServiceConnectionState?: PrivateLinkServiceConnectionStateProperty;
}

export interface PrivateEndpointConnection extends Resource {
  properties?: PrivateEndpointConnectionProperties;
}

export interface PrivateEndpointConnectionListResult {
  value?: PrivateEndpointConnection[];
}

export interface ErrorResponse {
  code?: string;
  message?: string;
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

export interface AccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}

export interface ConnectionScope extends AccountScope {
  privateEndpointConnectionName: string;
}

export interface CreateOrUpdateParams extends ConnectionScope {
  body: PrivateEndpointConnection;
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

const CONNECTIONS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/privateEndpointConnections";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: CONNECTIONS_BASE,
    operationId: "PrivateEndpointConnections_ListByDatabaseAccount",
  },
  {
    method: "DELETE",
    path: `${CONNECTIONS_BASE}/{privateEndpointConnectionName}`,
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: `${CONNECTIONS_BASE}/{privateEndpointConnectionName}`,
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PUT",
    path: `${CONNECTIONS_BASE}/{privateEndpointConnectionName}`,
    operationId: "PrivateEndpointConnections_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01-preview";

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

function resolveConnectionPath(params: ConnectionScope): string {
  return buildPath(`${CONNECTIONS_BASE}/{privateEndpointConnectionName}`, {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
    accountName: requireValue("accountName", params.accountName),
    privateEndpointConnectionName: requireValue(
      "privateEndpointConnectionName",
      params.privateEndpointConnectionName
    ),
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CosmosPrivateEndpointConnectionClient {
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

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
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

  /** Lists all private endpoint connections on a Cosmos DB account. */
  async listByDatabaseAccount(
    params: AccountScope
  ): Promise<PrivateEndpointConnectionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    return this.request<PrivateEndpointConnectionListResult | undefined>(
      "GET",
      buildPath(CONNECTIONS_BASE, { subscriptionId, resourceGroupName, accountName }),
      {}
    );
  }

  /** Gets a private endpoint connection. */
  async get(params: ConnectionScope): Promise<PrivateEndpointConnection | undefined> {
    return this.request<PrivateEndpointConnection | undefined>("GET", resolveConnectionPath(params), {});
  }

  /** Approve or reject a private endpoint connection with a given name. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<PrivateEndpointConnection | undefined> {
    const path = resolveConnectionPath(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<PrivateEndpointConnection | undefined>("PUT", path, {}, params.body);
  }

  /** Deletes a private endpoint connection with a given name. */
  async delete(params: ConnectionScope): Promise<void> {
    await this.request<undefined>("DELETE", resolveConnectionPath(params), {});
  }
}

export function createClient(options: ClientOptions = {}): CosmosPrivateEndpointConnectionClient {
  return new CosmosPrivateEndpointConnectionClient(options);
}
