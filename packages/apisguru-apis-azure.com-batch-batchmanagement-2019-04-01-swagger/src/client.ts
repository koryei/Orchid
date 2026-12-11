/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2019-04-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Batch/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts",
    operationId: "BatchAccount_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability",
    operationId: "Location_CheckNameAvailability",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}",
    operationId: "Application_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}",
    operationId: "Application_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}",
    operationId: "Application_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}",
    operationId: "Application_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions",
    operationId: "ApplicationPackage_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}",
    operationId: "ApplicationPackage_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}",
    operationId: "ApplicationPackage_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}",
    operationId: "ApplicationPackage_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}/activate",
    operationId: "ApplicationPackage_Activate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates",
    operationId: "Certificate_ListByBatchAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
    operationId: "Certificate_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
    operationId: "Certificate_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
    operationId: "Certificate_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}",
    operationId: "Certificate_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}/cancelDelete",
    operationId: "Certificate_CancelDeletion",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/listKeys",
    operationId: "BatchAccount_GetKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools",
    operationId: "Pool_ListByBatchAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
    operationId: "Pool_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
    operationId: "Pool_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
    operationId: "Pool_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
    operationId: "Pool_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/disableAutoScale",
    operationId: "Pool_DisableAutoScale",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/stopResize",
    operationId: "Pool_StopResize",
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

/** A page of results returned by an Azure list operation. */
export interface ListResult<T> {
  readonly value?: T[];
  readonly nextLink?: string;
}

/** An error body returned by the Batch management service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: CloudErrorBody[];
}

/** An error response from the Batch service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** A REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly value?: Operation[];
  readonly nextLink?: string;
}

/** Properties of a Batch account. */
export interface BatchAccountProperties {
  readonly accountEndpoint?: string;
  readonly activeJobAndJobScheduleQuota?: number;
  readonly autoStorage?: { readonly storageAccountId?: string; readonly lastKeySync?: string };
  readonly dedicatedCoreQuota?: number | null;
  readonly lowPriorityCoreQuota?: number | null;
  readonly poolQuota?: number;
  readonly poolAllocationMode?: "BatchService" | "UserSubscription";
  readonly provisioningState?: "Invalid" | "Creating" | "Deleting" | "Succeeded" | "Failed" | "Cancelled";
}

/** Contains information about an Azure Batch account. */
export interface BatchAccount {
  readonly id?: string;
  readonly name?: string;
  readonly location?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: BatchAccountProperties;
}

/** A set of Azure Batch account keys. */
export interface BatchAccountKeys {
  readonly accountName?: string;
  readonly primary?: string;
  readonly secondary?: string;
}

/** Parameters supplied to the Create Batch account operation. */
export interface BatchAccountCreateParameters {
  readonly location: string;
  readonly properties?: {
    readonly autoStorage?: { readonly storageAccountId: string };
    readonly keyVaultReference?: { readonly id: string; readonly url: string };
    readonly poolAllocationMode?: "BatchService" | "UserSubscription";
  };
  readonly tags?: Record<string, string>;
}

/** Parameters for updating an Azure Batch account. */
export interface BatchAccountUpdateParameters {
  readonly properties?: { readonly autoStorage?: { readonly storageAccountId: string } };
  readonly tags?: Record<string, string>;
}

/** Parameters supplied to the RegenerateKey operation. */
export interface BatchAccountRegenerateKeyParameters {
  readonly keyName: "Primary" | "Secondary";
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
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
  readonly message?: string;
}

/** Contains information about an application in a Batch account. */
export interface Application {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly type?: string;
  readonly properties?: {
    readonly allowUpdates?: boolean;
    readonly defaultVersion?: string;
    readonly displayName?: string;
  };
}

/** An application package which represents a particular version of an application. */
export interface ApplicationPackage {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly type?: string;
  readonly properties?: {
    readonly format?: string;
    readonly lastActivationTime?: string;
    readonly state?: "Pending" | "Active";
    readonly storageUrl?: string;
    readonly storageUrlExpiry?: string;
  };
}

/** Parameters for activating an application package. */
export interface ActivateApplicationPackageParameters {
  readonly format: string;
}

/** Certificate properties shared by create and read operations. */
export interface CertificateProperties {
  readonly format?: "Pfx" | "Cer";
  readonly thumbprint?: string;
  readonly thumbprintAlgorithm?: string;
  readonly data?: string;
  readonly password?: string;
  readonly publicData?: string;
  readonly provisioningState?: "Succeeded" | "Deleting" | "Failed";
  readonly previousProvisioningState?: "Succeeded" | "Deleting" | "Failed";
  readonly provisioningStateTransitionTime?: string;
  readonly previousProvisioningStateTransitionTime?: string;
  readonly deleteCertificateError?: { readonly code?: string; readonly message?: string; readonly target?: string };
}

/** Contains information about a certificate. */
export interface Certificate {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly type?: string;
  readonly properties?: CertificateProperties;
}

/** Contains information about a certificate create/update request. */
export interface CertificateCreateOrUpdateParameters {
  readonly properties: CertificateProperties;
}

/** Properties of a pool. */
export interface PoolProperties {
  readonly allocationState?: "Steady" | "Resizing" | "Stopping";
  readonly allocationStateTransitionTime?: string;
  readonly applicationLicenses?: string[];
  readonly applicationPackages?: { readonly id: string; readonly version?: string }[];
  readonly certificates?: {
    readonly id: string;
    readonly storeLocation?: "CurrentUser" | "LocalMachine";
    readonly storeName?: string;
    readonly visibility?: ("StartTask" | "Task" | "RemoteUser")[];
  }[];
  readonly creationTime?: string;
  readonly currentDedicatedNodes?: number;
  readonly currentLowPriorityNodes?: number;
  readonly deploymentConfiguration?: {
    readonly cloudServiceConfiguration?: { readonly osFamily: string; readonly osVersion?: string };
    readonly virtualMachineConfiguration?: {
      readonly imageReference?: {
        readonly id?: string;
        readonly offer?: string;
        readonly publisher?: string;
        readonly sku?: string;
        readonly version?: string;
      };
      readonly nodeAgentSkuId: string;
      readonly licenseType?: string;
      readonly dataDisks?: {
        readonly caching?: "None" | "ReadOnly" | "ReadWrite";
        readonly diskSizeGB: number;
        readonly lun: number;
        readonly storageAccountType?: "Standard_LRS" | "Premium_LRS";
      }[];
      readonly windowsConfiguration?: { readonly enableAutomaticUpdates?: boolean };
      readonly containerConfiguration?: {
        readonly type: "DockerCompatible";
        readonly containerImageNames?: string[];
        readonly containerRegistries?: {
          readonly username: string;
          readonly password: string;
          readonly registryServer?: string;
        }[];
      };
    };
  };
  readonly displayName?: string;
  readonly interNodeCommunication?: "Enabled" | "Disabled";
  readonly lastModified?: string;
  readonly maxTasksPerNode?: number;
  readonly metadata?: { readonly name: string; readonly value: string }[];
  readonly networkConfiguration?: {
    readonly subnetId?: string;
    readonly endpointConfiguration?: {
      readonly inboundNatPools: {
        readonly name: string;
        readonly protocol: "TCP" | "UDP";
        readonly backendPort: number;
        readonly frontendPortRangeStart: number;
        readonly frontendPortRangeEnd: number;
        readonly networkSecurityGroupRules?: {
          readonly priority: number;
          readonly access: "Allow" | "Deny";
          readonly sourceAddressPrefix: string;
        }[];
      }[];
    };
  };
  readonly provisioningState?: "Succeeded" | "Deleting";
  readonly provisioningStateTransitionTime?: string;
  readonly resizeOperationStatus?: {
    readonly errors?: { readonly code: string; readonly message: string }[];
    readonly nodeDeallocationOption?: "Requeue" | "Terminate" | "TaskCompletion" | "RetainedData";
    readonly resizeTimeout?: string;
    readonly startTime?: string;
    readonly targetDedicatedNodes?: number;
    readonly targetLowPriorityNodes?: number;
  };
  readonly scaleSettings?: {
    readonly autoScale?: { readonly formula: string; readonly evaluationInterval?: string };
    readonly fixedScale?: {
      readonly nodeDeallocationOption?: "Requeue" | "Terminate" | "TaskCompletion" | "RetainedData";
      readonly resizeTimeout?: string;
      readonly targetDedicatedNodes?: number;
      readonly targetLowPriorityNodes?: number;
    };
  };
  readonly startTask?: {
    readonly commandLine?: string;
    readonly environmentSettings?: { readonly name: string; readonly value?: string }[];
    readonly maxTaskRetryCount?: number;
    readonly resourceFiles?: {
      readonly autoStorageContainerName?: string;
      readonly blobPrefix?: string;
      readonly fileMode?: string;
      readonly filePath?: string;
      readonly httpUrl?: string;
      readonly storageContainerUrl?: string;
    }[];
    readonly userIdentity?: {
      readonly autoUser?: { readonly elevationLevel?: "NonAdmin" | "Admin"; readonly scope?: "Task" | "Pool" };
      readonly userName?: string;
    };
    readonly waitForSuccess?: boolean;
  };
  readonly taskSchedulingPolicy?: { readonly nodeFillType: "Spread" | "Pack" };
  readonly userAccounts?: {
    readonly name: string;
    readonly password: string;
    readonly elevationLevel?: "NonAdmin" | "Admin";
    readonly linuxUserConfiguration?: { readonly gid?: number; readonly sshPrivateKey?: string; readonly uid?: number };
    readonly windowsUserConfiguration?: { readonly loginMode?: "Batch" | "Interactive" };
  }[];
  readonly vmSize?: string;
}

/** Contains information about a pool. */
export interface Pool {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly type?: string;
  readonly properties?: PoolProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-04-01`). */
  apiVersion?: string;
  /**
   * Azure Active Directory bearer-token provider. Called before every request
   * so short-lived tokens can be refreshed without rebuilding the client.
   */
  tokenProvider?: () => string | Promise<string>;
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Overrides the client `api-version` for this call. */
  apiVersion?: string;
  /** `If-Match` entity state header. */
  ifMatch?: string;
  /** `If-None-Match` entity state header. */
  ifNoneMatch?: string;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
}

/** Identifies a Batch account inside a resource group. */
export interface AccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}

/** Identifies an application inside a Batch account. */
export interface ApplicationScope extends AccountScope {
  applicationName: string;
}

/** Identifies an application package version. */
export interface PackageScope extends ApplicationScope {
  versionName: string;
}

/** Identifies a certificate inside a Batch account. */
export interface CertificateScope extends AccountScope {
  certificateName: string;
}

/** Identifies a pool inside a Batch account. */
export interface PoolScope extends AccountScope {
  poolName: string;
}

/** Paging/filtering query accepted by the Azure list operations. */
export interface ListQuery {
  maxresults?: number;
  select?: string;
  filter?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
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
 * Substitute `{name}` placeholders of an OpenAPI path template.
 *
 * Values are percent-encoded, so a caller-supplied segment can never escape the
 * template (path traversal / CRLF injection are stripped by encoding).
 */
function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function scopeParams(scope: AccountScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    accountName: scope.accountName,
  };
}

/**
 * Typed client for the Azure Batch Management API.
 *
 * @example
 * const client = new OrchidClient({ tokenProvider: () => getAzureToken() });
 * const account = await client.batchAccountGet({
 *   subscriptionId: "subid",
 *   resourceGroupName: "rg",
 *   accountName: "sampleacct",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private listQuery(query: ListQuery = {}): Record<string, QueryValue> {
    return { maxresults: query.maxresults, $select: query.select, $filter: query.filter };
  }

  /** `GET /providers/Microsoft.Batch/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Batch/operations", {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountList(
    params: { subscriptionId: string },
    options: RequestOptions = {}
  ): Promise<ListResult<BatchAccount>> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts", {
      subscriptionId: params.subscriptionId,
    });
    return this.request<ListResult<BatchAccount>>("GET", path, {}, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  async locationCheckNameAvailability(
    params: { subscriptionId: string; locationName: string },
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability",
      { subscriptionId: params.subscriptionId, locationName: params.locationName }
    );
    return this.request<CheckNameAvailabilityResult>("POST", path, { body }, options);
  }

  /** `GET .../locations/{locationName}/quotas` */
  async locationGetQuotas(
    params: { subscriptionId: string; locationName: string },
    options: RequestOptions = {}
  ): Promise<BatchLocationQuota> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas", {
      subscriptionId: params.subscriptionId,
      locationName: params.locationName,
    });
    return this.request<BatchLocationQuota>("GET", path, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountListByResourceGroup(
    params: { subscriptionId: string; resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<BatchAccount>> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<ListResult<BatchAccount>>("GET", path, {}, options);
  }

  /** `DELETE .../batchAccounts/{accountName}` */
  async batchAccountDelete(scope: AccountScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(ACCOUNT_PATH, scopeParams(scope)), {}, options);
  }

  /** `GET .../batchAccounts/{accountName}` */
  async batchAccountGet(scope: AccountScope, options: RequestOptions = {}): Promise<BatchAccount> {
    return this.request<BatchAccount>("GET", fillPath(ACCOUNT_PATH, scopeParams(scope)), {}, options);
  }

  /** `PATCH .../batchAccounts/{accountName}` */
  async batchAccountUpdate(
    scope: AccountScope,
    body: BatchAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>("PATCH", fillPath(ACCOUNT_PATH, scopeParams(scope)), { body }, options);
  }

  /** `PUT .../batchAccounts/{accountName}` */
  async batchAccountCreate(
    scope: AccountScope,
    body: BatchAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>("PUT", fillPath(ACCOUNT_PATH, scopeParams(scope)), { body }, options);
  }

  /** `POST .../batchAccounts/{accountName}/listKeys` */
  async batchAccountGetKeys(scope: AccountScope, options: RequestOptions = {}): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>("POST", fillPath(`${ACCOUNT_PATH}/listKeys`, scopeParams(scope)), {}, options);
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys` */
  async batchAccountRegenerateKey(
    scope: AccountScope,
    body: BatchAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      fillPath(`${ACCOUNT_PATH}/regenerateKeys`, scopeParams(scope)),
      { body },
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys` */
  async batchAccountSynchronizeAutoStorageKeys(scope: AccountScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath(`${ACCOUNT_PATH}/syncAutoStorageKeys`, scopeParams(scope)),
      {},
      options
    );
  }

  /** `GET .../batchAccounts/{accountName}/applications` */
  async applicationList(
    scope: AccountScope,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Application>> {
    return this.request<ListResult<Application>>(
      "GET",
      fillPath(`${ACCOUNT_PATH}/applications`, scopeParams(scope)),
      { query: this.listQuery(query) },
      options
    );
  }

  /** `DELETE .../applications/{applicationName}` */
  async applicationDelete(scope: ApplicationScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(APPLICATION_PATH, applicationParams(scope)), {}, options);
  }

  /** `GET .../applications/{applicationName}` */
  async applicationGet(scope: ApplicationScope, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>("GET", fillPath(APPLICATION_PATH, applicationParams(scope)), {}, options);
  }

  /** `PATCH .../applications/{applicationName}` */
  async applicationUpdate(
    scope: ApplicationScope,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PATCH",
      fillPath(APPLICATION_PATH, applicationParams(scope)),
      { body },
      options
    );
  }

  /** `PUT .../applications/{applicationName}` */
  async applicationCreate(
    scope: ApplicationScope,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>("PUT", fillPath(APPLICATION_PATH, applicationParams(scope)), { body }, options);
  }

  /** `GET .../applications/{applicationName}/versions` */
  async applicationPackageList(
    scope: ApplicationScope,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<ListResult<ApplicationPackage>> {
    return this.request<ListResult<ApplicationPackage>>(
      "GET",
      fillPath(`${APPLICATION_PATH}/versions`, applicationParams(scope)),
      { query: this.listQuery(query) },
      options
    );
  }

  /** `DELETE .../versions/{versionName}` */
  async applicationPackageDelete(scope: PackageScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(PACKAGE_PATH, packageParams(scope)), {}, options);
  }

  /** `GET .../versions/{versionName}` */
  async applicationPackageGet(scope: PackageScope, options: RequestOptions = {}): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>("GET", fillPath(PACKAGE_PATH, packageParams(scope)), {}, options);
  }

  /** `PUT .../versions/{versionName}` */
  async applicationPackageCreate(
    scope: PackageScope,
    body: ApplicationPackage,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "PUT",
      fillPath(PACKAGE_PATH, packageParams(scope)),
      { body },
      options
    );
  }

  /** `POST .../versions/{versionName}/activate` */
  async applicationPackageActivate(
    scope: PackageScope,
    body: ActivateApplicationPackageParameters,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "POST",
      fillPath(`${PACKAGE_PATH}/activate`, packageParams(scope)),
      { body },
      options
    );
  }

  /** `GET .../certificates` */
  async certificateListByBatchAccount(
    scope: AccountScope,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Certificate>> {
    return this.request<ListResult<Certificate>>(
      "GET",
      fillPath(`${ACCOUNT_PATH}/certificates`, scopeParams(scope)),
      { query: this.listQuery(query) },
      options
    );
  }

  /** `DELETE .../certificates/{certificateName}` */
  async certificateDelete(scope: CertificateScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(CERTIFICATE_PATH, certificateParams(scope)), {}, options);
  }

  /** `GET .../certificates/{certificateName}` */
  async certificateGet(scope: CertificateScope, options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>("GET", fillPath(CERTIFICATE_PATH, certificateParams(scope)), {}, options);
  }

  /** `PATCH .../certificates/{certificateName}` */
  async certificateUpdate(
    scope: CertificateScope,
    body: CertificateCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PATCH",
      fillPath(CERTIFICATE_PATH, certificateParams(scope)),
      { body },
      options
    );
  }

  /** `PUT .../certificates/{certificateName}` */
  async certificateCreate(
    scope: CertificateScope,
    body: CertificateCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>("PUT", fillPath(CERTIFICATE_PATH, certificateParams(scope)), { body }, options);
  }

  /** `POST .../certificates/{certificateName}/cancelDelete` */
  async certificateCancelDeletion(scope: CertificateScope, options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>(
      "POST",
      fillPath(`${CERTIFICATE_PATH}/cancelDelete`, certificateParams(scope)),
      {},
      options
    );
  }

  /** `GET .../pools` */
  async poolListByBatchAccount(
    scope: AccountScope,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Pool>> {
    return this.request<ListResult<Pool>>(
      "GET",
      fillPath(`${ACCOUNT_PATH}/pools`, scopeParams(scope)),
      { query: this.listQuery(query) },
      options
    );
  }

  /** `DELETE .../pools/{poolName}` */
  async poolDelete(scope: PoolScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(POOL_PATH, poolParams(scope)), {}, options);
  }

  /** `GET .../pools/{poolName}` */
  async poolGet(scope: PoolScope, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("GET", fillPath(POOL_PATH, poolParams(scope)), {}, options);
  }

  /** `PATCH .../pools/{poolName}` */
  async poolUpdate(scope: PoolScope, body: Pool, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("PATCH", fillPath(POOL_PATH, poolParams(scope)), { body }, options);
  }

  /** `PUT .../pools/{poolName}` */
  async poolCreate(scope: PoolScope, body: Pool, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("PUT", fillPath(POOL_PATH, poolParams(scope)), { body }, options);
  }

  /** `POST .../pools/{poolName}/disableAutoScale` */
  async poolDisableAutoScale(scope: PoolScope, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("POST", fillPath(`${POOL_PATH}/disableAutoScale`, poolParams(scope)), {}, options);
  }

  /** `POST .../pools/{poolName}/stopResize` */
  async poolStopResize(scope: PoolScope, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("POST", fillPath(`${POOL_PATH}/stopResize`, poolParams(scope)), {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    call: { query?: Record<string, QueryValue>; body?: unknown },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...call.query, "api-version": options.apiVersion ?? this.apiVersion });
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        if (options.ifNoneMatch !== undefined) {
          headers.set("If-None-Match", sanitizeHeaderValue(options.ifNoneMatch));
        }
        if (this.tokenProvider) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(await this.tokenProvider())}`);
        }
        let payload: string | undefined;
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(call.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}";
const APPLICATION_PATH = `${ACCOUNT_PATH}/applications/{applicationName}`;
const PACKAGE_PATH = `${APPLICATION_PATH}/versions/{versionName}`;
const CERTIFICATE_PATH = `${ACCOUNT_PATH}/certificates/{certificateName}`;
const POOL_PATH = `${ACCOUNT_PATH}/pools/{poolName}`;

function applicationParams(scope: ApplicationScope): Record<string, string> {
  return { ...scopeParams(scope), applicationName: scope.applicationName };
}

function packageParams(scope: PackageScope): Record<string, string> {
  return { ...applicationParams(scope), versionName: scope.versionName };
}

function certificateParams(scope: CertificateScope): Record<string, string> {
  return { ...scopeParams(scope), certificateName: scope.certificateName };
}

function poolParams(scope: PoolScope): Record<string, string> {
  return { ...scopeParams(scope), poolName: scope.poolName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
