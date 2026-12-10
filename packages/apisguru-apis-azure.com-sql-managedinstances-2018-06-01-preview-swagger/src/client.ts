/**
 * Zero-dependency TypeScript SDK for the Azure SQL managed instances resource
 * provider (`2018-06-01-preview`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances",
    operationId: "ManagedInstances_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}/managedInstances",
    operationId: "ManagedInstances_ListByInstancePool",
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** License model of a managed instance. */
export type LicenseType = "LicenseIncluded" | "BasePrice";

/** Connection type used to reach a managed instance. */
export type ProxyOverride = "Proxy" | "Redirect" | "Default";

/** Creation mode of a managed instance. */
export type ManagedInstanceCreateMode = "Default" | "PointInTimeRestore";

/** Type of a system assigned identity. */
export type IdentityType = "SystemAssigned";

/** An ARM resource SKU. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Azure Active Directory identity configuration for a resource. */
export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: IdentityType;
}

/** The properties of a managed instance. */
export interface ManagedInstanceProperties {
  readonly administratorLogin?: string;
  readonly administratorLoginPassword?: string;
  readonly collation?: string;
  readonly dnsZone?: string;
  readonly dnsZonePartner?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly instancePoolId?: string;
  readonly licenseType?: LicenseType;
  readonly managedInstanceCreateMode?: ManagedInstanceCreateMode;
  readonly proxyOverride?: ProxyOverride;
  readonly publicDataEndpointEnabled?: boolean;
  readonly restorePointInTime?: string;
  readonly sourceManagedInstanceId?: string;
  readonly state?: string;
  readonly storageSizeInGB?: number;
  readonly subnetId?: string;
  readonly timezoneId?: string;
  readonly vCores?: number;
}

/** An Azure SQL managed instance. */
export interface ManagedInstance {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly identity?: ResourceIdentity;
  readonly properties?: ManagedInstanceProperties;
  readonly sku?: Sku;
}

/** An update request for an Azure SQL Database managed instance. */
export interface ManagedInstanceUpdate {
  readonly properties?: ManagedInstanceProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** A list of managed instances. */
export interface ManagedInstanceListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagedInstance[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2018-06-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path and query parameters shared by subscription scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters of the resource-group scoped collection operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters of the instance-pool scoped collection operation. */
export interface InstancePoolParams extends ResourceGroupParams {
  instancePoolName: string;
}

/** Parameters addressing a single managed instance. */
export interface ManagedInstanceParams extends ResourceGroupParams {
  managedInstanceName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SQL_ROOT = "/providers/Microsoft.Sql";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for Azure SQL managed instances.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.managedInstancesList({ subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances`. */
  async managedInstancesList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ManagedInstanceListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${SQL_ROOT}/managedInstances`;
    return this.request<ManagedInstanceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../instancePools/{instancePoolName}/managedInstances`. */
  async managedInstancesListByInstancePool(
    params: InstancePoolParams,
    options: RequestOptions = {}
  ): Promise<ManagedInstanceListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `${SQL_ROOT}/instancePools/${encodeSegment(params.instancePoolName, "instancePoolName")}/managedInstances`;
    return this.request<ManagedInstanceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances`. */
  async managedInstancesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ManagedInstanceListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `${SQL_ROOT}/managedInstances`;
    return this.request<ManagedInstanceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managedInstances/{managedInstanceName}`. */
  async managedInstancesGet(
    params: ManagedInstanceParams,
    options: RequestOptions = {}
  ): Promise<ManagedInstance> {
    return this.request<ManagedInstance>(
      "GET",
      this.instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managedInstances/{managedInstanceName}`. */
  async managedInstancesCreateOrUpdate(
    params: ManagedInstanceParams,
    body: ManagedInstance,
    options: RequestOptions = {}
  ): Promise<ManagedInstance> {
    return this.request<ManagedInstance>(
      "PUT",
      this.instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../managedInstances/{managedInstanceName}`. */
  async managedInstancesUpdate(
    params: ManagedInstanceParams,
    body: ManagedInstanceUpdate,
    options: RequestOptions = {}
  ): Promise<ManagedInstance> {
    return this.request<ManagedInstance>(
      "PATCH",
      this.instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managedInstances/{managedInstanceName}`. */
  async managedInstancesDelete(
    params: ManagedInstanceParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private instancePath(params: ManagedInstanceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `${SQL_ROOT}/managedInstances/${encodeSegment(params.managedInstanceName, "managedInstanceName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
