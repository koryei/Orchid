/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`2022-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const SERVICE = `${RESOURCE_GROUPS}/providers/Microsoft.ApiManagement/service`;
const SERVICE_NAME = `${SERVICE}/{serviceName}`;
const PROVIDER = `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.ApiManagement/operations",
    operationId: "ApiManagementOperations_List",
  },
  {
    method: "GET",
    path: `${SERVICE_NAME}/skus`,
    operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
  },
  { method: "POST", path: `${SERVICE_NAME}/restore`, operationId: "ApiManagementService_Restore" },
  { method: "POST", path: `${SERVICE_NAME}/backup`, operationId: "ApiManagementService_Backup" },
  { method: "PUT", path: SERVICE_NAME, operationId: "ApiManagementService_CreateOrUpdate" },
  { method: "PATCH", path: SERVICE_NAME, operationId: "ApiManagementService_Update" },
  { method: "GET", path: SERVICE_NAME, operationId: "ApiManagementService_Get" },
  { method: "DELETE", path: SERVICE_NAME, operationId: "ApiManagementService_Delete" },
  {
    method: "POST",
    path: `${SERVICE_NAME}/migrateToStv2`,
    operationId: "ApiManagementService_MigrateToStv2",
  },
  { method: "GET", path: SERVICE, operationId: "ApiManagementService_ListByResourceGroup" },
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement/service`,
    operationId: "ApiManagementService_List",
  },
  { method: "POST", path: `${SERVICE_NAME}/getssotoken`, operationId: "ApiManagementService_GetSsoToken" },
  {
    method: "POST",
    path: `${PROVIDER}/checkNameAvailability`,
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  {
    method: "POST",
    path: `${PROVIDER}/getDomainOwnershipIdentifier`,
    operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
  },
  {
    method: "POST",
    path: `${SERVICE_NAME}/applynetworkconfigurationupdates`,
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2022-09-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Azure AD bearer token sent as `Authorization`. */
  token?: string;
  /** Azure subscription key sent as `Ocp-Apim-Subscription-Key`. */
  apiKey?: string;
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
  headers?: Record<string, string>;
}

/** ARM scope fragments substituted into an operation path. */
export interface Scope {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
}

/** Scope for operations addressing a named API Management service. */
export interface ServiceScope extends Scope {
  resourceGroupName: string;
  serviceName: string;
}

/** Scope for operations addressing a resource group only. */
export interface ResourceGroupScope extends Scope {
  resourceGroupName: string;
}

/** A paged ARM payload. */
export interface Page<T> {
  value?: T[];
  nextLink?: string;
  count?: number;
  [key: string]: unknown;
}

/** SKU of an API Management service. */
export interface SkuProperties {
  name: string;
  capacity?: number;
}

/** Identity assigned to an API Management service. */
export interface ServiceIdentity {
  type: string;
  principalId?: string;
  tenantId?: string;
  userAssignedIdentities?: Record<string, { principalId?: string; clientId?: string }>;
}

/** Provisioned properties of an API Management service. */
export interface ServiceProperties {
  publisherEmail?: string;
  publisherName?: string;
  provisioningState?: string;
  gatewayUrl?: string;
  portalUrl?: string;
  managementApiUrl?: string;
  scmUrl?: string;
  developerPortalUrl?: string;
  [key: string]: unknown;
}

/** An API Management service resource. */
export interface ServiceResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  sku?: SkuProperties;
  identity?: ServiceIdentity;
  properties?: ServiceProperties;
  zones?: string[];
  systemData?: Record<string, unknown>;
}

/** Parameters accepted by the update (PATCH) operation. */
export interface ServiceUpdateParameters {
  tags?: Record<string, string>;
  sku?: SkuProperties;
  identity?: ServiceIdentity;
  properties?: ServiceProperties;
  zones?: string[];
}

/** Backup/restore payload. */
export interface BackupRestoreParameters {
  storageAccount: string;
  containerName: string;
  backupName: string;
  accessType?: "AccessKey" | "SystemAssignedManagedIdentity" | "UserAssignedManagedIdentity";
  accessKey?: string;
  clientId?: string;
}

/** Payload of `checkNameAvailability`. */
export interface CheckNameAvailabilityParameters {
  name: string;
}

/** Payload of `applynetworkconfigurationupdates`. */
export interface ApplyNetworkConfigurationParameters {
  location?: string;
}

/** A REST API operation entry. */
export interface OperationSummary {
  name?: string;
  origin?: string;
  display?: {
    provider?: string;
    operation?: string;
    resource?: string;
    description?: string;
  };
  properties?: Record<string, unknown>;
}

/** A SKU available to a service. */
export interface SkuResult {
  resourceType?: string;
  sku?: SkuProperties;
  capacity?: {
    minimum?: number;
    maximum?: number;
    default?: number;
    scaleType?: string;
  };
}

/** Result of `getssotoken`. */
export interface SsoTokenResult {
  redirectUri?: string;
}

/** Result of `checkNameAvailability`. */
export interface NameAvailabilityResult {
  nameAvailable?: boolean;
  message?: string;
  reason?: "Valid" | "Invalid" | "AlreadyExists";
}

/** Result of `getDomainOwnershipIdentifier`. */
export interface DomainOwnershipIdentifierResult {
  domainOwnershipIdentifier?: string;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, values: Record<string, string | undefined>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) continue;
    out = out.split(`{${key}}`).join(encodeURIComponent(value));
  }
  const missing = /\{[A-Za-z0-9_]+\}/.exec(out);
  if (missing) {
    throw new Error(`Missing path parameter ${missing[0]}`);
  }
  return out;
}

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
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN, subscriptionId });
 * const service = await client.getService({ resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    scope: Scope = {},
    query: Record<string, string | number | boolean | undefined> = {},
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const filled = fillPath(relative, {
      subscriptionId: scope.subscriptionId ?? this.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    });
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ApiManagement/operations` */
  async listOperations(options: RequestOptions = {}): Promise<Page<OperationSummary>> {
    return this.request<Page<OperationSummary>>(
      "GET",
      "/providers/Microsoft.ApiManagement/operations",
      {},
      undefined,
      options,
    );
  }

  /** `GET .../service/{serviceName}/skus` */
  async listAvailableServiceSkus(
    scope: ServiceScope,
    options: RequestOptions = {},
  ): Promise<Page<SkuResult>> {
    return this.request<Page<SkuResult>>("GET", `${SERVICE_NAME}/skus`, scope, undefined, options);
  }

  /** `POST .../service/{serviceName}/restore` */
  async restoreService(
    scope: ServiceScope,
    body: BackupRestoreParameters,
    options: RequestOptions = {},
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("POST", `${SERVICE_NAME}/restore`, scope, body, options);
  }

  /** `POST .../service/{serviceName}/backup` */
  async backupService(
    scope: ServiceScope,
    body: BackupRestoreParameters,
    options: RequestOptions = {},
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("POST", `${SERVICE_NAME}/backup`, scope, body, options);
  }

  /** `PUT .../service/{serviceName}` */
  async createOrUpdateService(
    scope: ServiceScope,
    body: ServiceResource,
    options: RequestOptions = {},
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PUT", SERVICE_NAME, scope, body, options);
  }

  /** `PATCH .../service/{serviceName}` */
  async updateService(
    scope: ServiceScope,
    body: ServiceUpdateParameters,
    options: RequestOptions = {},
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PATCH", SERVICE_NAME, scope, body, options);
  }

  /** `GET .../service/{serviceName}` */
  async getService(scope: ServiceScope, options: RequestOptions = {}): Promise<ServiceResource> {
    return this.request<ServiceResource>("GET", SERVICE_NAME, scope, undefined, options);
  }

  /** `DELETE .../service/{serviceName}` */
  async deleteService(scope: ServiceScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SERVICE_NAME, scope, undefined, options);
  }

  /** `POST .../service/{serviceName}/migrateToStv2` */
  async migrateToStv2(scope: ServiceScope, options: RequestOptions = {}): Promise<ServiceResource> {
    return this.request<ServiceResource>(
      "POST",
      `${SERVICE_NAME}/migrateToStv2`,
      scope,
      undefined,
      options,
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service` */
  async listByResourceGroup(
    scope: ResourceGroupScope,
    options: RequestOptions = {},
  ): Promise<Page<ServiceResource>> {
    return this.request<Page<ServiceResource>>("GET", SERVICE, scope, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service` */
  async listBySubscription(
    scope: Scope = {},
    options: RequestOptions = {},
  ): Promise<Page<ServiceResource>> {
    return this.request<Page<ServiceResource>>(
      "GET",
      `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement/service`,
      scope,
      undefined,
      options,
    );
  }

  /** `POST .../service/{serviceName}/getssotoken` */
  async getSsoToken(scope: ServiceScope, options: RequestOptions = {}): Promise<SsoTokenResult> {
    return this.request<SsoTokenResult>(
      "POST",
      `${SERVICE_NAME}/getssotoken`,
      scope,
      undefined,
      options,
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability` */
  async checkNameAvailability(
    body: CheckNameAvailabilityParameters,
    scope: Scope = {},
    options: RequestOptions = {},
  ): Promise<NameAvailabilityResult> {
    return this.request<NameAvailabilityResult>(
      "POST",
      `${PROVIDER}/checkNameAvailability`,
      scope,
      body,
      options,
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier` */
  async getDomainOwnershipIdentifier(
    scope: Scope = {},
    options: RequestOptions = {},
  ): Promise<DomainOwnershipIdentifierResult> {
    return this.request<DomainOwnershipIdentifierResult>(
      "POST",
      `${PROVIDER}/getDomainOwnershipIdentifier`,
      scope,
      undefined,
      options,
    );
  }

  /** `POST .../service/{serviceName}/applynetworkconfigurationupdates` */
  async applyNetworkConfigurationUpdates(
    scope: ServiceScope,
    body: ApplyNetworkConfigurationParameters = {},
    options: RequestOptions = {},
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>(
      "POST",
      `${SERVICE_NAME}/applynetworkconfigurationupdates`,
      scope,
      body,
      options,
    );
  }

  private async request<T>(
    method: string,
    path: string,
    scope: Scope,
    body: unknown,
    options: RequestOptions,
  ): Promise<T> {
    const url = this.buildUrl(path, scope);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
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
