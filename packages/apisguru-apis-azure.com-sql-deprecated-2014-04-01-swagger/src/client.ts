/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database REST API
 * (Microsoft.Sql 2014-04-01, deprecated surface).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
}

export interface ExtensionResource extends ArmResource {
  properties?: Record<string, unknown>;
}

export interface ExtensionListResult {
  value?: ExtensionResource[];
}

export interface TransparentDataEncryptionProperties {
  status?: "Enabled" | "Disabled";
}

export interface TransparentDataEncryptionConfiguration extends ArmResource {
  properties?: TransparentDataEncryptionProperties;
}

export interface TransparentDataEncryptionListResult {
  value?: TransparentDataEncryptionConfiguration[];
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

export interface DatabaseScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
}

export interface ExtensionScope extends DatabaseScope {
  extensionName: string;
}

export interface ExtensionNameOptions {
  extensionName?: string;
}

export interface DatabaseExpandOptions {
  expand?: string;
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

const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: `${DATABASE_PATH}/extensions`, operationId: "Extensions_ListByDatabase" },
  { method: "GET", path: `${DATABASE_PATH}/extensions/{extensionName}`, operationId: "Extensions_Get" },
  {
    method: "GET",
    path: `${DATABASE_PATH}/transparentDataEncryption`,
    operationId: "TransparentDataEncryptionConfigurations_ListByDatabase",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2014-04-01";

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SqlClient {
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

  private databasePath(scope: DatabaseScope): string {
    return buildPath(DATABASE_PATH, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      serverName: requireValue("serverName", scope.serverName),
      databaseName: requireValue("databaseName", scope.databaseName),
    });
  }

  /** Gets database extensions. This API is deprecated and should not be used. */
  async listExtensions(scope: DatabaseScope): Promise<ExtensionListResult | undefined> {
    return this.request<ExtensionListResult | undefined>("GET", `${this.databasePath(scope)}/extensions`, {});
  }

  /** Gets a database extension. This API is deprecated and should not be used. */
  async getExtension(scope: ExtensionScope): Promise<ExtensionResource | undefined> {
    const extensionName = requireValue("extensionName", scope.extensionName);
    return this.request<ExtensionResource | undefined>(
      "GET",
      `${this.databasePath(scope)}/extensions/${sanitizePathParam(extensionName)}`,
      {}
    );
  }

  /**
   * Gets a list of a database's transparent data encryption configurations.
   * Only one element, named "current", is ever returned.
   */
  async listTransparentDataEncryptionConfigurations(
    scope: DatabaseScope & DatabaseExpandOptions
  ): Promise<TransparentDataEncryptionListResult | undefined> {
    return this.request<TransparentDataEncryptionListResult | undefined>(
      "GET",
      `${this.databasePath(scope)}/transparentDataEncryption`,
      { $expand: scope.expand }
    );
  }
}

export function createClient(options: ClientOptions = {}): SqlClient {
  return new SqlClient(options);
}
