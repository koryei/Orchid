/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * API (version `2022-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-39.json`.
 */
import type {
  ApiManagementServiceApplyNetworkConfigurationParameters,
  ApiManagementServiceBackupRestoreParameters,
  ApiManagementServiceCheckNameAvailabilityParameters,
  ApiManagementServiceGetDomainOwnershipIdentifierResult,
  ApiManagementServiceGetSsoTokenResult,
  ApiManagementServiceListResult,
  ApiManagementServiceNameAvailabilityResult,
  ApiManagementServiceResource,
  ApiManagementServiceUpdateParameters,
  OperationListResult,
  ResourceSkuResults,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApimClient}. */
export interface ApimClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used by every subscription-scoped operation. */
  subscriptionId?: string;
  /** Static bearer token. Prefer {@link ApimClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API version query value, defaults to `2022-04-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApimApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApimApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ApimApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management resource manager API. */
export class ApimClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId?: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApimClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private subscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("Missing subscriptionId: pass it to the constructor or the method");
    }
    return value;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { "api-version": this.apiVersion, ...opts.query };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApimApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApimApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /providers/Microsoft.ApiManagement/operations` - Lists provider operations. */
  listOperations(): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ApiManagement/operations");
  }

  // ---- service skus -------------------------------------------------------

  /** `GET .../service/{serviceName}/skus` - Lists available SKUs for a service. */
  listAvailableServiceSkus(resourceGroupName: string, serviceName: string, subscriptionId?: string): Promise<ResourceSkuResults> {
    return this.request<ResourceSkuResults>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
      { pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName } }
    );
  }

  // ---- backup / restore ---------------------------------------------------

  /** `POST .../service/{serviceName}/restore` - Restores a service from a backup. */
  restoreService(
    resourceGroupName: string,
    serviceName: string,
    body: ApiManagementServiceBackupRestoreParameters,
    subscriptionId?: string
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
      {
        pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName },
        body,
      }
    );
  }

  /** `POST .../service/{serviceName}/backup` - Backs a service up to a storage account. */
  backupService(
    resourceGroupName: string,
    serviceName: string,
    body: ApiManagementServiceBackupRestoreParameters,
    subscriptionId?: string
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
      {
        pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName },
        body,
      }
    );
  }

  // ---- service lifecycle --------------------------------------------------

  /** `PUT .../service/{serviceName}` - Creates or updates a service. */
  createOrUpdateService(
    resourceGroupName: string,
    serviceName: string,
    body: ApiManagementServiceResource,
    subscriptionId?: string
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      {
        pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName },
        body,
      }
    );
  }

  /** `PATCH .../service/{serviceName}` - Updates an existing service. */
  updateService(
    resourceGroupName: string,
    serviceName: string,
    body: ApiManagementServiceUpdateParameters,
    subscriptionId?: string
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      {
        pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName },
        body,
      }
    );
  }

  /** `GET .../service/{serviceName}` - Gets a service resource description. */
  getService(resourceGroupName: string, serviceName: string, subscriptionId?: string): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName } }
    );
  }

  /** `DELETE .../service/{serviceName}` - Deletes an existing service. */
  async deleteService(resourceGroupName: string, serviceName: string, subscriptionId?: string): Promise<void> {
    await this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName } }
    );
  }

  /** `POST .../service/{serviceName}/migrateToStv2` - Migrates a service to the stv2 platform. */
  migrateToStv2(resourceGroupName: string, serviceName: string, subscriptionId?: string): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/migrateToStv2",
      { pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName } }
    );
  }

  // ---- service discovery --------------------------------------------------

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service` - Lists services in a resource group. */
  listServicesByResourceGroup(resourceGroupName: string, subscriptionId?: string): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
      { pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName } }
    );
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service` - Lists services in a subscription. */
  listServices(subscriptionId?: string): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
      { pathParams: { subscriptionId: this.subscription(subscriptionId) } }
    );
  }

  // ---- auxiliary operations ----------------------------------------------

  /** `POST .../service/{serviceName}/getssotoken` - Gets a five minute SSO token. */
  getSsoToken(resourceGroupName: string, serviceName: string, subscriptionId?: string): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
      { pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName } }
    );
  }

  /** `POST .../checkNameAvailability` - Checks a service name for availability. */
  checkNameAvailability(
    body: ApiManagementServiceCheckNameAvailabilityParameters,
    subscriptionId?: string
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
      { pathParams: { subscriptionId: this.subscription(subscriptionId) }, body }
    );
  }

  /** `POST .../getDomainOwnershipIdentifier` - Gets the custom domain ownership identifier. */
  getDomainOwnershipIdentifier(subscriptionId?: string): Promise<ApiManagementServiceGetDomainOwnershipIdentifierResult> {
    return this.request<ApiManagementServiceGetDomainOwnershipIdentifierResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
      { pathParams: { subscriptionId: this.subscription(subscriptionId) } }
    );
  }

  /** `POST .../service/{serviceName}/applynetworkconfigurationupdates` - Applies pending network configuration updates. */
  applyNetworkConfigurationUpdates(
    resourceGroupName: string,
    serviceName: string,
    body?: ApiManagementServiceApplyNetworkConfigurationParameters,
    subscriptionId?: string
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
      {
        pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName, serviceName },
        body,
      }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/migrateToStv2",
    operationId: "ApiManagementService_MigrateToStv2",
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
