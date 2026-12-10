/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management resource
 * provider (`apisguru-apis-azure.com-batch-batchmanagement-2017-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (19 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts",
    operationId: "BatchAccount_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas",
    operationId: "Location_GetQuotas",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
    operationId: "BatchAccount_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
    operationId: "BatchAccount_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
    operationId: "BatchAccount_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
    operationId: "BatchAccount_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}",
    operationId: "BatchAccount_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications",
    operationId: "Application_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
    operationId: "Application_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
    operationId: "Application_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
    operationId: "Application_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}",
    operationId: "Application_Create",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
    operationId: "ApplicationPackage_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
    operationId: "ApplicationPackage_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}",
    operationId: "ApplicationPackage_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}/activate",
    operationId: "ApplicationPackage_Activate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/listKeys",
    operationId: "BatchAccount_GetKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/regenerateKeys",
    operationId: "BatchAccount_RegenerateKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/syncAutoStorageKeys",
    operationId: "BatchAccount_SynchronizeAutoStorageKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The allocation mode for creating pools in the Batch account. */
export type PoolAllocationMode = "BatchService" | "UserSubscription";

/** The provisioned state of the resource. */
export type ProvisioningState = "Invalid" | "Creating" | "Deleting" | "Succeeded" | "Failed" | "Cancelled";

/** The type of account key to regenerate. */
export type AccountKeyType = "Primary" | "Secondary";

/** The current state of an application package. */
export type PackageState = "pending" | "active" | "unmapped";

/** A definition of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Identifies the Azure key vault associated with a Batch account. */
export interface KeyVaultReference {
  readonly id: string;
  readonly url: string;
}

/** The properties related to the auto storage account. */
export interface AutoStorageBaseProperties {
  readonly storageAccountId: string;
}

/** Contains information about the auto storage account associated with a Batch account. */
export interface AutoStorageProperties {
  readonly storageAccountId: string;
  readonly lastKeySync: string;
}

/** The properties of a Batch account. */
export interface BatchAccountBaseProperties {
  readonly autoStorage?: AutoStorageBaseProperties;
  readonly keyVaultReference?: KeyVaultReference;
  readonly poolAllocationMode?: PoolAllocationMode;
}

/** The properties for a Batch account update. */
export interface BatchAccountUpdateBaseProperties {
  readonly autoStorage?: AutoStorageBaseProperties;
}

/** Account specific properties. */
export interface BatchAccountProperties {
  readonly accountEndpoint?: string;
  readonly activeJobAndJobScheduleQuota?: number;
  readonly autoStorage?: AutoStorageProperties;
  readonly coreQuota?: number;
  readonly keyVaultReference?: KeyVaultReference;
  readonly poolAllocationMode?: PoolAllocationMode;
  readonly poolQuota?: number;
  readonly provisioningState?: ProvisioningState;
}

/** Contains information about an Azure Batch account. */
export interface BatchAccount extends Resource {
  readonly properties?: BatchAccountProperties;
}

/** Parameters supplied to the Create operation. */
export interface BatchAccountCreateParameters {
  readonly location: string;
  readonly properties?: BatchAccountBaseProperties;
  readonly tags?: Record<string, string>;
}

/** Parameters supplied to the Update operation. */
export interface BatchAccountUpdateParameters {
  readonly properties?: BatchAccountUpdateBaseProperties;
  readonly tags?: Record<string, string>;
}

/** Values returned by the List operation. */
export interface BatchAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly BatchAccount[];
}

/** A set of Azure Batch account keys. */
export interface BatchAccountKeys {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Parameters supplied to the RegenerateKey operation. */
export interface BatchAccountRegenerateKeyParameters {
  readonly keyName: AccountKeyType;
}

/** Quotas associated with a Batch region for a particular subscription. */
export interface BatchLocationQuota {
  readonly accountQuota?: number;
}

/** An application package which represents a particular version of an application. */
export interface ApplicationPackage {
  readonly format?: string;
  readonly id?: string;
  readonly lastActivationTime?: string;
  readonly state?: PackageState;
  readonly storageUrl?: string;
  readonly storageUrlExpiry?: string;
  readonly version?: string;
}

/** Contains information about an application in a Batch account. */
export interface Application {
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
  readonly displayName?: string;
  readonly id?: string;
  readonly packages?: readonly ApplicationPackage[];
}

/** Response to an ApplicationOperations.ListApplications request. */
export interface ListApplicationsResult {
  readonly nextLink?: string;
  readonly value?: readonly Application[];
}

/** Parameters for an ApplicationOperations.AddApplication request. */
export interface AddApplicationParameters {
  readonly allowUpdates?: boolean;
  readonly displayName?: string;
}

/** Parameters for an ApplicationOperations.UpdateApplication request. */
export interface UpdateApplicationParameters {
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
  readonly displayName?: string;
}

/** Parameters for an ApplicationOperations.ActivateApplicationPackage request. */
export interface ActivateApplicationPackageParameters {
  readonly format: string;
}

/** An error response from the Batch service. */
export interface CloudError {
  readonly code?: string;
  readonly details?: readonly CloudError[];
  readonly message?: string;
  readonly target?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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

/** Common `api-version` query parameter. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Params addressing a subscription. */
export interface SubscriptionParams extends ApiVersionParam {
  subscriptionId: string;
}

/** Params addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Params addressing a Batch account. */
export interface AccountParams extends ResourceGroupParams {
  accountName: string;
}

/** Params addressing an application of a Batch account. */
export interface ApplicationParams extends AccountParams {
  applicationId: string;
}

/** Params addressing an application package version. */
export interface ApplicationPackageParams extends ApplicationParams {
  version: string;
}

/** Params for `BatchAccount_ListByResourceGroup`. */
export type BatchAccountListByResourceGroupParams = ResourceGroupParams;

/** Params for `Location_GetQuotas`. */
export interface LocationQuotasParams extends SubscriptionParams {
  locationName: string;
}

/** Params for `Application_List`. */
export interface ApplicationListParams extends AccountParams {
  maxresults?: number;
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
const DEFAULT_API_VERSION = "2017-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SUBSCRIPTIONS = "/subscriptions";
const PROVIDERS = "/providers/Microsoft.Batch";
const RG_PROVIDERS = "/resourceGroups";
const ACCOUNTS_COLLECTION = `${PROVIDERS}/batchAccounts`;
const APPLICATIONS_SEGMENT = "/applications";
const VERSIONS_SEGMENT = "/versions";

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

function subscriptionPath(subscriptionId: string): string {
  return `${SUBSCRIPTIONS}/${encodeSegment(subscriptionId, "subscriptionId")}`;
}

function resourceGroupPath(params: ResourceGroupParams): string {
  return (
    `${subscriptionPath(params.subscriptionId)}${RG_PROVIDERS}/` +
    `${encodeSegment(params.resourceGroupName, "resourceGroupName")}`
  );
}

function accountPath(params: AccountParams): string {
  return `${resourceGroupPath(params)}${ACCOUNTS_COLLECTION}/${encodeSegment(params.accountName, "accountName")}`;
}

function applicationPath(params: ApplicationParams): string {
  return `${accountPath(params)}${APPLICATIONS_SEGMENT}/${encodeSegment(params.applicationId, "applicationId")}`;
}

function packagePath(params: ApplicationPackageParams): string {
  return `${applicationPath(params)}${VERSIONS_SEGMENT}/${encodeSegment(params.version, "version")}`;
}

/**
 * Typed client for the Azure Batch Management resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.batchAccountList({ subscriptionId });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${ACCOUNTS_COLLECTION}`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas` */
  async locationGetQuotas(
    params: LocationQuotasParams,
    options: RequestOptions = {}
  ): Promise<BatchLocationQuota> {
    return this.request<BatchLocationQuota>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${PROVIDERS}/locations/` +
        `${encodeSegment(params.locationName, "locationName")}/quotas`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountListByResourceGroup(
    params: BatchAccountListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      `${resourceGroupPath(params)}${ACCOUNTS_COLLECTION}`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../batchAccounts/{accountName}` */
  async batchAccountGet(params: AccountParams, options: RequestOptions = {}): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "GET",
      accountPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../batchAccounts/{accountName}` */
  async batchAccountCreate(
    params: AccountParams,
    body: BatchAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "PUT",
      accountPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../batchAccounts/{accountName}` */
  async batchAccountUpdate(
    params: AccountParams,
    body: BatchAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "PATCH",
      accountPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../batchAccounts/{accountName}` */
  async batchAccountDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      accountPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/listKeys` */
  async batchAccountGetKeys(params: AccountParams, options: RequestOptions = {}): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${accountPath(params)}/listKeys`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys` */
  async batchAccountRegenerateKey(
    params: AccountParams,
    body: BatchAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${accountPath(params)}/regenerateKeys`,
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys` */
  async batchAccountSynchronizeAutoStorageKeys(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${accountPath(params)}/syncAutoStorageKeys`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../batchAccounts/{accountName}/applications` */
  async applicationList(
    params: ApplicationListParams,
    options: RequestOptions = {}
  ): Promise<ListApplicationsResult> {
    return this.request<ListApplicationsResult>(
      "GET",
      `${accountPath(params)}${APPLICATIONS_SEGMENT}`,
      { ...this.query(params.apiVersion), maxresults: params.maxresults },
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationId}` */
  async applicationGet(params: ApplicationParams, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>(
      "GET",
      applicationPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../applications/{applicationId}` */
  async applicationCreate(
    params: ApplicationParams,
    body: AddApplicationParameters,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PUT",
      applicationPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../applications/{applicationId}` */
  async applicationUpdate(
    params: ApplicationParams,
    body: UpdateApplicationParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      applicationPath(params),
      this.query(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../applications/{applicationId}` */
  async applicationDelete(params: ApplicationParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      applicationPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationId}/versions/{version}` */
  async applicationPackageGet(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "GET",
      packagePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../applications/{applicationId}/versions/{version}` */
  async applicationPackageCreate(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "PUT",
      packagePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../applications/{applicationId}/versions/{version}` */
  async applicationPackageDelete(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      packagePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../applications/{applicationId}/versions/{version}/activate` */
  async applicationPackageActivate(
    params: ApplicationPackageParams,
    body: ActivateApplicationPackageParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${packagePath(params)}/activate`,
      this.query(params.apiVersion),
      body,
      options
    );
  }

  private query(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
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
