/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2017-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P_OPERATIONS = "/providers/Microsoft.Batch/operations";
const P_ACCOUNTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts";
const P_CHECK_NAME =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability";
const P_QUOTAS = "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas";
const P_RG_ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts";
const P_ACCOUNT = `${P_RG_ACCOUNTS}/{accountName}`;
const P_APPLICATIONS = `${P_ACCOUNT}/applications`;
const P_APPLICATION = `${P_APPLICATIONS}/{applicationId}`;
const P_VERSION = `${P_APPLICATION}/versions/{version}`;
const P_ACTIVATE = `${P_VERSION}/activate`;
const P_LIST_KEYS = `${P_ACCOUNT}/listKeys`;
const P_REGENERATE_KEYS = `${P_ACCOUNT}/regenerateKeys`;
const P_SYNC_KEYS = `${P_ACCOUNT}/syncAutoStorageKeys`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P_OPERATIONS, operationId: "Operations_List" },
  { method: "GET", path: P_ACCOUNTS, operationId: "BatchAccount_List" },
  { method: "POST", path: P_CHECK_NAME, operationId: "Location_CheckNameAvailability" },
  { method: "GET", path: P_QUOTAS, operationId: "Location_GetQuotas" },
  { method: "GET", path: P_RG_ACCOUNTS, operationId: "BatchAccount_ListByResourceGroup" },
  { method: "DELETE", path: P_ACCOUNT, operationId: "BatchAccount_Delete" },
  { method: "GET", path: P_ACCOUNT, operationId: "BatchAccount_Get" },
  { method: "PATCH", path: P_ACCOUNT, operationId: "BatchAccount_Update" },
  { method: "PUT", path: P_ACCOUNT, operationId: "BatchAccount_Create" },
  { method: "GET", path: P_APPLICATIONS, operationId: "Application_List" },
  { method: "DELETE", path: P_APPLICATION, operationId: "Application_Delete" },
  { method: "GET", path: P_APPLICATION, operationId: "Application_Get" },
  { method: "PATCH", path: P_APPLICATION, operationId: "Application_Update" },
  { method: "PUT", path: P_APPLICATION, operationId: "Application_Create" },
  { method: "DELETE", path: P_VERSION, operationId: "ApplicationPackage_Delete" },
  { method: "GET", path: P_VERSION, operationId: "ApplicationPackage_Get" },
  { method: "PUT", path: P_VERSION, operationId: "ApplicationPackage_Create" },
  { method: "POST", path: P_ACTIVATE, operationId: "ApplicationPackage_Activate" },
  { method: "POST", path: P_LIST_KEYS, operationId: "BatchAccount_GetKeys" },
  { method: "POST", path: P_REGENERATE_KEYS, operationId: "BatchAccount_RegenerateKey" },
  { method: "POST", path: P_SYNC_KEYS, operationId: "BatchAccount_SynchronizeAutoStorageKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The allocation mode for creating pools in a Batch account. */
export type PoolAllocationMode = "BatchService" | "UserSubscription";

/** The provisioned state of a Batch account resource. */
export type ProvisioningState =
  | "Invalid"
  | "Creating"
  | "Deleting"
  | "Succeeded"
  | "Failed"
  | "Cancelled";

/** The type of account key to regenerate. */
export type AccountKeyType = "Primary" | "Secondary";

/** The current state of an application package. */
export type PackageState = "pending" | "active" | "unmapped";

/** Reason a Batch account name could not be used. */
export type NameAvailabilityReason = "Invalid" | "AlreadyExists";

/** An error response from the Batch service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Error envelope returned by the Batch management service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** A definition of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The properties related to the auto-storage account. */
export interface AutoStorageBaseProperties {
  readonly storageAccountId: string;
}

/** Auto-storage properties including the last key synchronization time. */
export interface AutoStorageProperties extends AutoStorageBaseProperties {
  readonly lastKeySync: string;
}

/** Identifies the Azure key vault associated with a Batch account. */
export interface KeyVaultReference {
  readonly id: string;
  readonly url: string;
}

/** Account specific properties. */
export interface BatchAccountProperties {
  readonly accountEndpoint?: string;
  readonly activeJobAndJobScheduleQuota?: number;
  readonly autoStorage?: AutoStorageProperties;
  readonly dedicatedCoreQuota?: number;
  readonly keyVaultReference?: KeyVaultReference;
  readonly lowPriorityCoreQuota?: number;
  readonly poolAllocationMode?: PoolAllocationMode;
  readonly poolQuota?: number;
  readonly provisioningState?: ProvisioningState;
}

/** Contains information about an Azure Batch account. */
export interface BatchAccount extends Resource {
  readonly properties?: BatchAccountProperties;
}

/** The properties of a Batch account supplied on creation. */
export interface BatchAccountCreateProperties {
  readonly autoStorage?: AutoStorageBaseProperties;
  readonly keyVaultReference?: KeyVaultReference;
  readonly poolAllocationMode?: PoolAllocationMode;
}

/** Parameters supplied to the Create operation. */
export interface BatchAccountCreateParameters {
  readonly location: string;
  readonly properties?: BatchAccountCreateProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The updatable properties of a Batch account. */
export interface BatchAccountUpdateProperties {
  readonly autoStorage?: AutoStorageBaseProperties;
}

/** Parameters for updating an Azure Batch account. */
export interface BatchAccountUpdateParameters {
  readonly properties?: BatchAccountUpdateProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Values returned by the Batch account list operations. */
export interface BatchAccountListResult {
  readonly value?: readonly BatchAccount[];
  readonly nextLink?: string;
}

/** A set of Azure Batch account keys. */
export interface BatchAccountKeys {
  readonly accountName?: string;
  readonly primary?: string;
  readonly secondary?: string;
}

/** Parameters supplied to the RegenerateKey operation. */
export interface BatchAccountRegenerateKeyParameters {
  readonly keyName?: AccountKeyType;
}

/** Quotas associated with a Batch region for a particular subscription. */
export interface BatchLocationQuota {
  readonly accountQuota?: number;
}

/** Parameters for a check name availability request. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Batch/batchAccounts";
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: NameAvailabilityReason;
}

/** Display metadata of one REST API operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationDisplay;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** An application package which represents a particular version of an application. */
export interface ApplicationPackage {
  readonly id?: string;
  readonly version?: string;
  readonly format?: string;
  readonly state?: PackageState;
  readonly storageUrl?: string;
  readonly storageUrlExpiry?: string;
  readonly lastActivationTime?: string;
}

/** Contains information about an application in a Batch account. */
export interface Application {
  readonly id?: string;
  readonly displayName?: string;
  readonly packages?: readonly ApplicationPackage[];
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
}

/** Parameters for adding an Application. */
export interface ApplicationCreateParameters {
  readonly allowUpdates?: boolean;
  readonly displayName?: string;
}

/** Parameters for an update application request. */
export interface ApplicationUpdateParameters {
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
  readonly displayName?: string;
}

/** The result of performing list applications. */
export interface ListApplicationsResult {
  readonly value?: readonly Application[];
  readonly nextLink?: string;
}

/** Parameters for activating an application package. */
export interface ActivateApplicationPackageParameters {
  readonly format: string;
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

/** Parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters of the location-scoped operations. */
export interface LocationParams extends SubscriptionParams {
  locationName: string;
}

/** Parameters of the Batch account operations. */
export interface AccountParams extends SubscriptionParams {
  resourceGroupName: string;
  accountName: string;
}

/** Parameters of the application operations. */
export interface ApplicationParams extends AccountParams {
  applicationId: string;
}

/** Parameters of the application package operations. */
export interface ApplicationPackageParams extends ApplicationParams {
  version: string;
}

/** Parameters of the paged application list operation. */
export interface ApplicationListParams extends AccountParams {
  maxresults?: number;
}

/** Parameters of the operations list operation. */
export interface OperationsListParams {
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
const DEFAULT_API_VERSION = "2017-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure Batch Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.batchAccountList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.Batch/operations` — list Microsoft.Batch operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      P_OPERATIONS,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts`. */
  async batchAccountList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      fillPath(P_ACCOUNTS, { subscriptionId: params.subscriptionId }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability`. */
  async locationCheckNameAvailability(
    params: LocationParams,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      fillPath(P_CHECK_NAME, {
        subscriptionId: params.subscriptionId,
        locationName: params.locationName,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas`. */
  async locationGetQuotas(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<BatchLocationQuota> {
    return this.request<BatchLocationQuota>(
      "GET",
      fillPath(P_QUOTAS, {
        subscriptionId: params.subscriptionId,
        locationName: params.locationName,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts`. */
  async batchAccountListByResourceGroup(
    params: Omit<AccountParams, "accountName">,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      fillPath(P_RG_ACCOUNTS, {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../batchAccounts/{accountName}` — long-running account deletion. */
  async batchAccountDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../batchAccounts/{accountName}`. */
  async batchAccountGet(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "GET",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../batchAccounts/{accountName}`. */
  async batchAccountUpdate(
    params: AccountParams,
    body: BatchAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "PATCH",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../batchAccounts/{accountName}` — long-running account creation. */
  async batchAccountCreate(
    params: AccountParams,
    body: BatchAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccount | undefined> {
    return this.request<BatchAccount | undefined>(
      "PUT",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../applications` — list the applications of an account. */
  async applicationList(
    params: ApplicationListParams,
    options: RequestOptions = {}
  ): Promise<ListApplicationsResult> {
    return this.request<ListApplicationsResult>(
      "GET",
      fillPath(P_APPLICATIONS, {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        accountName: params.accountName,
      }),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        maxresults: params.maxresults,
      },
      undefined,
      options
    );
  }

  /** `DELETE .../applications/{applicationId}`. */
  async applicationDelete(params: ApplicationParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.applicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationId}`. */
  async applicationGet(
    params: ApplicationParams,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "GET",
      this.applicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../applications/{applicationId}`. */
  async applicationUpdate(
    params: ApplicationParams,
    body: ApplicationUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      this.applicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../applications/{applicationId}`. */
  async applicationCreate(
    params: ApplicationParams,
    body: ApplicationCreateParameters = {},
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PUT",
      this.applicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../versions/{version}`. */
  async applicationPackageDelete(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.versionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../versions/{version}`. */
  async applicationPackageGet(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "GET",
      this.versionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../versions/{version}`. */
  async applicationPackageCreate(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "PUT",
      this.versionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../versions/{version}/activate`. */
  async applicationPackageActivate(
    params: ApplicationPackageParams,
    body: ActivateApplicationPackageParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.versionPath(params)}/activate`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/listKeys`. */
  async batchAccountGetKeys(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys`. */
  async batchAccountRegenerateKey(
    params: AccountParams,
    body: BatchAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${this.accountPath(params)}/regenerateKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys`. */
  async batchAccountSynchronizeAutoStorageKeys(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.accountPath(params)}/syncAutoStorageKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private accountPath(params: AccountParams): string {
    return fillPath(P_ACCOUNT, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    });
  }

  private applicationPath(params: ApplicationParams): string {
    return fillPath(P_APPLICATION, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
      applicationId: params.applicationId,
    });
  }

  private versionPath(params: ApplicationPackageParams): string {
    return fillPath(P_VERSION, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
      applicationId: params.applicationId,
      version: params.version,
    });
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
