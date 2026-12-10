/**
 * Zero-dependency TypeScript SDK for the Azure SQL Managed Instances REST API
 * (Microsoft.Sql, api-version 2015-05-01-preview).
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
}

export interface ArmSku {
  capacity?: number;
  family?: string;
  name: string;
  size?: string;
  tier?: string;
}

export interface ArmTrackedResource extends ArmResource {
  location: string;
  tags?: Record<string, string>;
}

export type ManagedInstanceLicenseType = "LicenseIncluded" | "BasePrice";

export type ManagedInstanceCreateMode = "Default" | "PointInTimeRestore";

export type ManagedInstanceProxyOverride = "Proxy" | "Redirect" | "Default";

export interface ManagedInstanceIdentity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned";
}

export interface ManagedInstanceProperties {
  administratorLogin?: string;
  administratorLoginPassword?: string;
  collation?: string;
  dnsZone?: string;
  dnsZonePartner?: string;
  fullyQualifiedDomainName?: string;
  instancePoolId?: string;
  licenseType?: ManagedInstanceLicenseType;
  managedInstanceCreateMode?: ManagedInstanceCreateMode;
  proxyOverride?: ManagedInstanceProxyOverride;
  publicDataEndpointEnabled?: boolean;
  restorePointInTime?: string;
  sourceManagedInstanceId?: string;
  state?: string;
  storageSizeInGB?: number;
  subnetId?: string;
  timezoneId?: string;
  vCores?: number;
}

export interface ManagedInstance extends ArmTrackedResource {
  identity?: ManagedInstanceIdentity;
  properties?: ManagedInstanceProperties;
  sku?: ArmSku;
}

export interface ManagedInstanceUpdate {
  properties?: ManagedInstanceProperties;
  sku?: ArmSku;
  tags?: Record<string, string>;
}

export interface ManagedInstanceListResult {
  nextLink?: string;
  value?: ManagedInstance[];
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

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ManagedInstanceScope extends ResourceGroupScope {
  managedInstanceName: string;
}

export interface CreateOrUpdateParams extends ManagedInstanceScope {
  body: ManagedInstance;
}

export interface UpdateParams extends ManagedInstanceScope {
  body: ManagedInstanceUpdate;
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances",
    operationId: "ManagedInstances_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances",
    operationId: "ManagedInstances_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
    operationId: "ManagedInstances_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
    operationId: "ManagedInstances_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
    operationId: "ManagedInstances_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}",
    operationId: "ManagedInstances_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-05-01-preview";

const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances";
const GROUP_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances";
const ITEM_PATH = `${GROUP_COLLECTION_PATH}/{managedInstanceName}`;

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

export class SqlManagedInstancesClient {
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

  private buildUrl(path: string): string {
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
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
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

  /** Gets a list of all managed instances in the subscription. */
  async listManagedInstances(params: SubscriptionScope): Promise<ManagedInstanceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ManagedInstanceListResult | undefined>(
      "GET",
      buildPath(COLLECTION_PATH, { subscriptionId })
    );
  }

  /** Gets a list of managed instances in a resource group. */
  async listManagedInstancesByResourceGroup(
    params: ResourceGroupScope
  ): Promise<ManagedInstanceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ManagedInstanceListResult | undefined>(
      "GET",
      buildPath(GROUP_COLLECTION_PATH, { subscriptionId, resourceGroupName })
    );
  }

  /** Gets a managed instance. */
  async getManagedInstance(params: ManagedInstanceScope): Promise<ManagedInstance | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    return this.request<ManagedInstance | undefined>(
      "GET",
      buildPath(ITEM_PATH, { subscriptionId, resourceGroupName, managedInstanceName })
    );
  }

  /** Creates or updates a managed instance. */
  async createOrUpdateManagedInstance(params: CreateOrUpdateParams): Promise<ManagedInstance | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ManagedInstance | undefined>(
      "PUT",
      buildPath(ITEM_PATH, { subscriptionId, resourceGroupName, managedInstanceName }),
      params.body
    );
  }

  /** Updates a managed instance. */
  async updateManagedInstance(params: UpdateParams): Promise<ManagedInstance | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ManagedInstance | undefined>(
      "PATCH",
      buildPath(ITEM_PATH, { subscriptionId, resourceGroupName, managedInstanceName }),
      params.body
    );
  }

  /** Deletes a managed instance. */
  async deleteManagedInstance(params: ManagedInstanceScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const managedInstanceName = requireValue("managedInstanceName", params.managedInstanceName);
    await this.request<undefined>(
      "DELETE",
      buildPath(ITEM_PATH, { subscriptionId, resourceGroupName, managedInstanceName })
    );
  }
}

export function createClient(options: ClientOptions = {}): SqlManagedInstancesClient {
  return new SqlManagedInstancesClient(options);
}
