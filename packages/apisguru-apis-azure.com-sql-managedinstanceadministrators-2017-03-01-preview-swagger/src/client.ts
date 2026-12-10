/**
 * Zero-dependency TypeScript SDK for the Azure SQL managed instance
 * administrators REST API (2017-03-01-preview).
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

export type ManagedInstanceAdministratorType = "ActiveDirectory";

export interface ManagedInstanceAdministratorProperties {
  administratorType: ManagedInstanceAdministratorType;
  login: string;
  sid: string;
  tenantId?: string;
}

export interface ManagedInstanceAdministrator extends Resource {
  properties?: ManagedInstanceAdministratorProperties;
}

export interface ManagedInstanceAdministratorListResult {
  nextLink?: string;
  value?: ManagedInstanceAdministrator[];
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

export interface InstanceScope {
  subscriptionId: string;
  resourceGroupName: string;
  managedInstanceName: string;
}

export interface AdministratorScope extends InstanceScope {
  administratorName: string;
}

export interface CreateOrUpdateAdministratorParams extends AdministratorScope {
  body: ManagedInstanceAdministrator;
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

const ADMINISTRATORS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/administrators";
const ADMINISTRATOR_PATH = `${ADMINISTRATORS_PATH}/{administratorName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: ADMINISTRATORS_PATH,
    operationId: "ManagedInstanceAdministrators_ListByInstance",
  },
  {
    method: "DELETE",
    path: ADMINISTRATOR_PATH,
    operationId: "ManagedInstanceAdministrators_Delete",
  },
  {
    method: "GET",
    path: ADMINISTRATOR_PATH,
    operationId: "ManagedInstanceAdministrators_Get",
  },
  {
    method: "PUT",
    path: ADMINISTRATOR_PATH,
    operationId: "ManagedInstanceAdministrators_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01-preview";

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

export class ManagedInstanceAdministratorsClient {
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

  /** Gets a list of managed instance administrators. */
  async listByInstance(
    params: InstanceScope
  ): Promise<ManagedInstanceAdministratorListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    return this.request<ManagedInstanceAdministratorListResult | undefined>(
      "GET",
      buildPath(ADMINISTRATORS_PATH, { subscriptionId, resourceGroupName, managedInstanceName }),
      {}
    );
  }

  /** Deletes a managed instance administrator. */
  async deleteAdministrator(params: AdministratorScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    const administratorName = requireValue("administratorName", params.administratorName);
    await this.request<undefined>(
      "DELETE",
      buildPath(ADMINISTRATOR_PATH, {
        subscriptionId,
        resourceGroupName,
        managedInstanceName,
        administratorName,
      }),
      {}
    );
  }

  /** Gets a managed instance administrator. */
  async getAdministrator(
    params: AdministratorScope
  ): Promise<ManagedInstanceAdministrator | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    const administratorName = requireValue("administratorName", params.administratorName);
    return this.request<ManagedInstanceAdministrator | undefined>(
      "GET",
      buildPath(ADMINISTRATOR_PATH, {
        subscriptionId,
        resourceGroupName,
        managedInstanceName,
        administratorName,
      }),
      {}
    );
  }

  /** Creates or updates a managed instance administrator. */
  async createOrUpdateAdministrator(
    params: CreateOrUpdateAdministratorParams
  ): Promise<ManagedInstanceAdministrator | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    const administratorName = requireValue("administratorName", params.administratorName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ManagedInstanceAdministrator | undefined>(
      "PUT",
      buildPath(ADMINISTRATOR_PATH, {
        subscriptionId,
        resourceGroupName,
        managedInstanceName,
        administratorName,
      }),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): ManagedInstanceAdministratorsClient {
  return new ManagedInstanceAdministratorsClient(options);
}
