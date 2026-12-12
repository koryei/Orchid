/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The SDK is table driven: every OpenAPI operation is one compact row in
 * {@link ROUTES}, and the typed methods are generated from those rows, so the
 * bundle stays small while keeping 100% endpoint parity.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

const BASE = "https://management.azure.com";
const VERSION = "2019-04-01";
const RETRYABLE = new Set([429, 502, 503, 504]);

const T = "/subscriptions/{subscriptionId}";
const P = "/providers/Microsoft.Batch";
/** `.../batchAccounts/{accountName}` */
const A = `${T}/resourceGroups/{resourceGroupName}${P}/batchAccounts/{accountName}`;
/** `.../applications/{applicationName}` */
const R = `${A}/applications/{applicationName}`;
/** `.../versions/{versionName}` */
const V = `${R}/versions/{versionName}`;
/** `.../certificates/{certificateName}` */
const C = `${A}/certificates/{certificateName}`;
/** `.../pools/{poolName}` */
const O = `${A}/pools/{poolName}`;

/**
 * Every operation of the OpenAPI document as one compact row:
 * `[method, path, operationId]`, plus `"b"` when the operation takes a request
 * body or `"q"` when it takes the list query.
 */
type Row = readonly [string, string, string] | readonly [string, string, string, "b" | "q"];

const ROUTES: readonly Row[] = [
  ["GET", `${P}/operations`, "Operations_List"],
  ["GET", `${T}${P}/batchAccounts`, "BatchAccount_List"],
  ["POST", `${T}${P}/locations/{locationName}/checkNameAvailability`, "Location_CheckNameAvailability", "b"],
  ["GET", `${T}${P}/locations/{locationName}/quotas`, "Location_GetQuotas"],
  ["GET", `${T}/resourceGroups/{resourceGroupName}${P}/batchAccounts`, "BatchAccount_ListByResourceGroup"],
  ["DELETE", A, "BatchAccount_Delete"],
  ["GET", A, "BatchAccount_Get"],
  ["PATCH", A, "BatchAccount_Update", "b"],
  ["PUT", A, "BatchAccount_Create", "b"],
  ["POST", `${A}/listKeys`, "BatchAccount_GetKeys"],
  ["POST", `${A}/regenerateKeys`, "BatchAccount_RegenerateKey", "b"],
  ["POST", `${A}/syncAutoStorageKeys`, "BatchAccount_SynchronizeAutoStorageKeys"],
  ["GET", `${A}/applications`, "Application_List", "q"],
  ["DELETE", R, "Application_Delete"],
  ["GET", R, "Application_Get"],
  ["PATCH", R, "Application_Update", "b"],
  ["PUT", R, "Application_Create", "b"],
  ["GET", `${R}/versions`, "ApplicationPackage_List", "q"],
  ["DELETE", V, "ApplicationPackage_Delete"],
  ["GET", V, "ApplicationPackage_Get"],
  ["PUT", V, "ApplicationPackage_Create", "b"],
  ["POST", `${V}/activate`, "ApplicationPackage_Activate", "b"],
  ["GET", `${A}/certificates`, "Certificate_ListByBatchAccount", "q"],
  ["DELETE", C, "Certificate_Delete"],
  ["GET", C, "Certificate_Get"],
  ["PATCH", C, "Certificate_Update", "b"],
  ["PUT", C, "Certificate_Create", "b"],
  ["POST", `${C}/cancelDelete`, "Certificate_CancelDeletion"],
  ["GET", `${A}/pools`, "Pool_ListByBatchAccount", "q"],
  ["DELETE", O, "Pool_Delete"],
  ["GET", O, "Pool_Get"],
  ["PATCH", O, "Pool_Update", "b"],
  ["PUT", O, "Pool_Create", "b"],
  ["POST", `${O}/disableAutoScale`, "Pool_DisableAutoScale"],
  ["POST", `${O}/stopResize`, "Pool_StopResize"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `Operations_List` -> `operationsList`, the public method name of an operation. */
function camel(id: string): string {
  return id.replace(/_(\w)/g, (_m, c: string) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
}

function sanitize(value: string): string {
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

/** The typed surface generated from {@link ROUTES}. */
export interface BatchApi {
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  batchAccountList(params: { subscriptionId: string }, options?: RequestOptions): Promise<ListResult<BatchAccount>>;
  locationCheckNameAvailability(
    params: { subscriptionId: string; locationName: string },
    body: CheckNameAvailabilityParameters,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  locationGetQuotas(
    params: { subscriptionId: string; locationName: string },
    options?: RequestOptions
  ): Promise<BatchLocationQuota>;
  batchAccountListByResourceGroup(
    params: { subscriptionId: string; resourceGroupName: string },
    options?: RequestOptions
  ): Promise<ListResult<BatchAccount>>;
  batchAccountDelete(scope: AccountScope, options?: RequestOptions): Promise<void>;
  batchAccountGet(scope: AccountScope, options?: RequestOptions): Promise<BatchAccount>;
  batchAccountUpdate(
    scope: AccountScope,
    body: BatchAccountUpdateParameters,
    options?: RequestOptions
  ): Promise<BatchAccount>;
  batchAccountCreate(
    scope: AccountScope,
    body: BatchAccountCreateParameters,
    options?: RequestOptions
  ): Promise<BatchAccount>;
  batchAccountGetKeys(scope: AccountScope, options?: RequestOptions): Promise<BatchAccountKeys>;
  batchAccountRegenerateKey(
    scope: AccountScope,
    body: BatchAccountRegenerateKeyParameters,
    options?: RequestOptions
  ): Promise<BatchAccountKeys>;
  batchAccountSynchronizeAutoStorageKeys(scope: AccountScope, options?: RequestOptions): Promise<void>;
  applicationList(scope: AccountScope, query?: ListQuery, options?: RequestOptions): Promise<ListResult<Application>>;
  applicationDelete(scope: ApplicationScope, options?: RequestOptions): Promise<void>;
  applicationGet(scope: ApplicationScope, options?: RequestOptions): Promise<Application>;
  applicationUpdate(scope: ApplicationScope, body: Application, options?: RequestOptions): Promise<Application>;
  applicationCreate(scope: ApplicationScope, body: Application, options?: RequestOptions): Promise<Application>;
  applicationPackageList(
    scope: ApplicationScope,
    query?: ListQuery,
    options?: RequestOptions
  ): Promise<ListResult<ApplicationPackage>>;
  applicationPackageDelete(scope: PackageScope, options?: RequestOptions): Promise<void>;
  applicationPackageGet(scope: PackageScope, options?: RequestOptions): Promise<ApplicationPackage>;
  applicationPackageCreate(
    scope: PackageScope,
    body: ApplicationPackage,
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  applicationPackageActivate(
    scope: PackageScope,
    body: ActivateApplicationPackageParameters,
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  certificateListByBatchAccount(
    scope: AccountScope,
    query?: ListQuery,
    options?: RequestOptions
  ): Promise<ListResult<Certificate>>;
  certificateDelete(scope: CertificateScope, options?: RequestOptions): Promise<void>;
  certificateGet(scope: CertificateScope, options?: RequestOptions): Promise<Certificate>;
  certificateUpdate(
    scope: CertificateScope,
    body: CertificateCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<Certificate>;
  certificateCreate(
    scope: CertificateScope,
    body: CertificateCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<Certificate>;
  certificateCancelDeletion(scope: CertificateScope, options?: RequestOptions): Promise<Certificate>;
  poolListByBatchAccount(scope: AccountScope, query?: ListQuery, options?: RequestOptions): Promise<ListResult<Pool>>;
  poolDelete(scope: PoolScope, options?: RequestOptions): Promise<void>;
  poolGet(scope: PoolScope, options?: RequestOptions): Promise<Pool>;
  poolUpdate(scope: PoolScope, body: Pool, options?: RequestOptions): Promise<Pool>;
  poolCreate(scope: PoolScope, body: Pool, options?: RequestOptions): Promise<Pool>;
  poolDisableAutoScale(scope: PoolScope, options?: RequestOptions): Promise<Pool>;
  poolStopResize(scope: PoolScope, options?: RequestOptions): Promise<Pool>;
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
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? VERSION;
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level escape hatch: call any operation by method, path template and parameters. */
  async call<T>(
    method: string,
    path: string,
    params: Record<string, string> = {},
    extra: { body?: unknown; query?: Record<string, QueryValue>; options?: RequestOptions } = {}
  ): Promise<T> {
    const options = extra.options ?? {};
    const url = this.buildUrl(fillPath(path, params), {
      ...extra.query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    return this.send<T>(url, method, path, extra.body, options);
  }

  private async send<T>(url: URL, method: string, path: string, body: unknown, options: RequestOptions): Promise<T> {
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitize(options.ifMatch));
        }
        if (options.ifNoneMatch !== undefined) {
          headers.set("If-None-Match", sanitize(options.ifNoneMatch));
        }
        if (this.tokenProvider) {
          headers.set("Authorization", `Bearer ${sanitize(await this.tokenProvider())}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** The generated typed methods are declared by the interface and installed on the prototype. */
export interface OrchidClient extends BatchApi {}

function operation(method: string, path: string, payload?: "b" | "q") {
  return function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const params = path.includes("{") ? (args.shift() as Record<string, string>) : {};
    let body: unknown;
    let query: Record<string, QueryValue> | undefined;
    if (payload === "b") {
      body = args.shift();
    } else if (payload === "q") {
      const list = (args.shift() ?? {}) as ListQuery;
      query = { maxresults: list.maxresults, $select: list.select, $filter: list.filter };
    }
    return this.call(method, path, params, { body, query, options: (args.shift() ?? {}) as RequestOptions });
  };
}

for (const [method, path, id, payload] of ROUTES) {
  (OrchidClient.prototype as unknown as Record<string, unknown>)[camel(id)] = operation(method, path, payload);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
