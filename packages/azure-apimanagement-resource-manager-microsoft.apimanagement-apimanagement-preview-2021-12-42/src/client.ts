/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`azure-apimanagement-resource-manager-...-2021-12-42`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ApiManagement/operations", operationId: "ApiManagementOperations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
    operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
    operationId: "ApiManagementService_Restore",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
    operationId: "ApiManagementService_Backup",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
    operationId: "ApiManagementService_GetSsoToken",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
    operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by the Azure resource manager. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object shape used for loosely typed ARM payloads. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** SKU description of an API Management service. */
export interface SkuProperties {
  readonly name?: string;
  readonly capacity?: number;
}

/** Scaling information of a SKU. */
export interface ResourceSkuCapacity {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: string;
}

/** A single available SKU. */
export interface ResourceSkuResult {
  readonly resourceType?: string;
  readonly sku?: SkuProperties;
  readonly capacity?: ResourceSkuCapacity;
}

/** Response of the SKU listing operation. */
export interface ResourceSkuResults {
  readonly value?: readonly ResourceSkuResult[];
  readonly nextLink?: string;
}

/** Properties of an API Management service resource. */
export interface ApiManagementServiceProperties {
  readonly publisherEmail?: string;
  readonly publisherName?: string;
  readonly provisioningState?: string;
  readonly gatewayUrl?: string;
  readonly portalUrl?: string;
  readonly managementApiUrl?: string;
  readonly scmUrl?: string;
  readonly developerPortalUrl?: string;
  readonly publicIPAddresses?: readonly string[];
  readonly privateIPAddresses?: readonly string[];
  readonly virtualNetworkType?: string;
  readonly platformVersion?: string;
  readonly customProperties?: Record<string, string>;
}

/** Identity of an API Management service resource. */
export interface ApiManagementServiceIdentity {
  readonly type?: string;
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly userAssignedIdentities?: JsonObject;
}

/** A single API Management service resource. */
export interface ApiManagementServiceResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly zones?: readonly string[];
  readonly sku?: SkuProperties;
  readonly identity?: ApiManagementServiceIdentity;
  readonly properties?: ApiManagementServiceProperties;
}

/** List of API Management services. */
export interface ApiManagementServiceListResult {
  readonly value?: readonly ApiManagementServiceResource[];
  readonly nextLink?: string;
}

/** Result of the SSO token operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  readonly redirectUri?: string;
}

/** Result of the name availability check. */
export interface ApiManagementServiceNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** Result of the domain ownership identifier operation. */
export interface ApiManagementServiceGetDomainOwnershipIdentifierResult {
  readonly domainOwnershipIdentifier?: string;
}

/** Parameters of the backup/restore operations. */
export interface ApiManagementServiceBackupRestoreParameters {
  readonly storageAccount: string;
  readonly containerName: string;
  readonly backupName: string;
  readonly accessType?: string;
  readonly accessKey?: string;
  readonly clientId?: string;
}

/** Parameters of the apply network configuration operation. */
export interface ApiManagementServiceApplyNetworkConfigurationParameters {
  readonly location?: string;
}

/** Parameters of the check name availability operation. */
export interface ApiManagementServiceCheckNameAvailabilityParameters {
  readonly name: string;
}

/** A single ARM operation description. */
export interface OperationSummary {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: JsonObject;
  readonly properties?: JsonObject;
}

/** Response of the operations listing. */
export interface OperationListResult {
  readonly value?: readonly OperationSummary[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default Azure subscription id used by operations that need one. */
  subscriptionId?: string;
  /** Default `api-version` query value (default `2021-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  subscriptionId?: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", accessToken: token });
 * const services = await client.list();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET /providers/Microsoft.ApiManagement/operations` — provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>(
      "GET",
      "/providers/Microsoft.ApiManagement/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../service/{serviceName}/skus` — available SKUs of a service. */
  async listAvailableServiceSkus(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ResourceSkuResults> {
    return this.send<ResourceSkuResults>(
      "GET",
      this.servicePath(resourceGroupName, serviceName, "/skus", options),
      {},
      undefined,
      options
    );
  }

  /** `POST .../service/{serviceName}/restore` — restore a service from a backup. */
  async restore(
    resourceGroupName: string,
    serviceName: string,
    body: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.send<ApiManagementServiceResource>(
      "POST",
      this.servicePath(resourceGroupName, serviceName, "/restore", options),
      {},
      body,
      options
    );
  }

  /** `POST .../service/{serviceName}/backup` — back a service up to a storage account. */
  async backup(
    resourceGroupName: string,
    serviceName: string,
    body: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.send<ApiManagementServiceResource>(
      "POST",
      this.servicePath(resourceGroupName, serviceName, "/backup", options),
      {},
      body,
      options
    );
  }

  /** `PUT .../service/{serviceName}` — create or update a service. */
  async createOrUpdate(
    resourceGroupName: string,
    serviceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.send<ApiManagementServiceResource>(
      "PUT",
      this.servicePath(resourceGroupName, serviceName, "", options),
      {},
      body,
      options
    );
  }

  /** `PATCH .../service/{serviceName}` — update an existing service. */
  async update(
    resourceGroupName: string,
    serviceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.send<ApiManagementServiceResource>(
      "PATCH",
      this.servicePath(resourceGroupName, serviceName, "", options),
      {},
      body,
      options
    );
  }

  /** `GET .../service/{serviceName}` — get a service resource. */
  async get(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.send<ApiManagementServiceResource>(
      "GET",
      this.servicePath(resourceGroupName, serviceName, "", options),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../service/{serviceName}` — delete a service. */
  async remove(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.send<ApiManagementServiceResource | undefined>(
      "DELETE",
      this.servicePath(resourceGroupName, serviceName, "", options),
      {},
      undefined,
      options
    );
  }

  /** `GET .../service` (resource group scoped) — list services in a resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    const subscriptionId = this.requireSubscription(options);
    const path = `/subscriptions/${encodeURIComponent(
      subscriptionId
    )}/resourceGroups/${encodeURIComponent(resourceGroupName)}/providers/Microsoft.ApiManagement/service`;
    return this.send<ApiManagementServiceListResult>("GET", path, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service` — list all services. */
  async list(options: RequestOptions = {}): Promise<ApiManagementServiceListResult> {
    const subscriptionId = this.requireSubscription(options);
    const path = `/subscriptions/${encodeURIComponent(
      subscriptionId
    )}/providers/Microsoft.ApiManagement/service`;
    return this.send<ApiManagementServiceListResult>("GET", path, {}, undefined, options);
  }

  /** `POST .../service/{serviceName}/getssotoken` — SSO token for the publisher portal. */
  async getSsoToken(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.send<ApiManagementServiceGetSsoTokenResult>(
      "POST",
      this.servicePath(resourceGroupName, serviceName, "/getssotoken", options),
      {},
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — check a service name. */
  async checkNameAvailability(
    name: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    const subscriptionId = this.requireSubscription(options);
    const path = `/subscriptions/${encodeURIComponent(
      subscriptionId
    )}/providers/Microsoft.ApiManagement/checkNameAvailability`;
    return this.send<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      path,
      {},
      { name } satisfies ApiManagementServiceCheckNameAvailabilityParameters,
      options
    );
  }

  /** `POST .../getDomainOwnershipIdentifier` — custom domain ownership identifier. */
  async getDomainOwnershipIdentifier(
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetDomainOwnershipIdentifierResult> {
    const subscriptionId = this.requireSubscription(options);
    const path = `/subscriptions/${encodeURIComponent(
      subscriptionId
    )}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier`;
    return this.send<ApiManagementServiceGetDomainOwnershipIdentifierResult>("POST", path, {}, undefined, options);
  }

  /** `POST .../service/{serviceName}/applynetworkconfigurationupdates` — apply VNet DNS changes. */
  async applyNetworkConfigurationUpdates(
    resourceGroupName: string,
    serviceName: string,
    body: ApiManagementServiceApplyNetworkConfigurationParameters = {},
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.send<ApiManagementServiceResource>(
      "POST",
      this.servicePath(resourceGroupName, serviceName, "/applynetworkconfigurationupdates", options),
      {},
      body,
      options
    );
  }

  private requireSubscription(options: RequestOptions): string {
    const subscriptionId = options.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    return subscriptionId;
  }

  private servicePath(
    resourceGroupName: string,
    serviceName: string,
    suffix: string,
    options: RequestOptions
  ): string {
    const subscriptionId = this.requireSubscription(options);
    return `/subscriptions/${encodeURIComponent(subscriptionId)}/resourceGroups/${encodeURIComponent(
      resourceGroupName
    )}/providers/Microsoft.ApiManagement/service/${encodeURIComponent(serviceName)}${suffix}`;
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
