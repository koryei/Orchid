/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** A JSON object with unknown members. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-12-01`). */
  apiVersion?: string;
  /** Default Azure subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Static bearer token or async supplier (e.g. from an Azure AD credential). */
  token?: string | (() => Promise<string | undefined> | string | undefined);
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Envelope accepted by {@link OrchidClient.send}. */
export interface SendRequest {
  method: string;
  path: string;
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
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

/** A REST API operation. */
export interface Operation {
  name?: string;
  origin?: string;
  display?: {
    provider?: string;
    resource?: string;
    operation?: string;
    description?: string;
  };
  properties?: JsonObject;
}

/** Result of the operations list request. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Error body returned by the Batch management service. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** An error response from the Batch service. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Common Azure resource envelope. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Azure resource without a location (child resources). */
export interface ProxyResource {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
}

/** Auto-storage account associated with a Batch account. */
export interface AutoStorageProperties {
  storageAccountId: string;
  lastKeySync?: string;
}

/** Azure Key Vault reference of a Batch account. */
export interface KeyVaultReference {
  id: string;
  url: string;
}

/** Properties of an Azure Batch account. */
export interface BatchAccountProperties {
  accountEndpoint?: string;
  provisioningState?: string;
  poolAllocationMode?: "BatchService" | "UserSubscription";
  keyVaultReference?: KeyVaultReference;
  autoStorage?: AutoStorageProperties;
  poolQuota?: number;
  activeJobAndJobScheduleQuota?: number;
  dedicatedCoreQuota?: number;
  lowPriorityCoreQuota?: number;
}

/** An Azure Batch account. */
export interface BatchAccount extends Resource {
  properties?: BatchAccountProperties;
}

/** Values returned by the Batch account list operations. */
export interface BatchAccountListResult {
  value?: BatchAccount[];
  nextLink?: string;
}

/** Result of a name availability check. */
export interface CheckNameAvailabilityResult {
  nameAvailable?: boolean;
  reason?: "Invalid" | "AlreadyExists" | string;
  message?: string;
}

/** Quotas associated with a Batch region. */
export interface BatchLocationQuota {
  accountQuota?: number;
}

/** A set of Azure Batch account keys. */
export interface BatchAccountKeys {
  accountName?: string;
  primary?: string;
  secondary?: string;
}

/** Properties of an application in a Batch account. */
export interface ApplicationProperties {
  displayName?: string;
  allowUpdates?: boolean;
  defaultVersion?: string;
}

/** An application in a Batch account. */
export interface Application extends ProxyResource {
  properties?: ApplicationProperties;
}

/** Result of listing applications. */
export interface ListApplicationsResult {
  value?: Application[];
  nextLink?: string;
}

/** Properties of an application package. */
export interface ApplicationPackageProperties {
  state?: "Pending" | "Active" | string;
  format?: string;
  storageUrl?: string;
  storageUrlExpiry?: string;
  lastActivationTime?: string;
}

/** An application package (a particular version of an application). */
export interface ApplicationPackage extends ProxyResource {
  properties?: ApplicationPackageProperties;
}

/** Result of listing application packages. */
export interface ListApplicationPackagesResult {
  value?: ApplicationPackage[];
  nextLink?: string;
}

/** Base certificate properties shared by create/update and read. */
export interface CertificateBaseProperties {
  thumbprintAlgorithm?: string;
  thumbprint?: string;
  format?: "Pfx" | "Cer" | string;
}

/** Properties of a certificate as returned by the service. */
export interface CertificateProperties extends CertificateBaseProperties {
  provisioningState?: "Succeeded" | "Deleting" | "Failed" | string;
  provisioningStateTransitionTime?: string;
  previousProvisioningState?: string;
  previousProvisioningStateTransitionTime?: string;
  publicData?: string;
  deleteCertificateError?: CloudErrorBody;
}

/** A certificate stored in a Batch account. */
export interface Certificate extends ProxyResource {
  properties?: CertificateProperties;
}

/** Result of listing certificates. */
export interface ListCertificatesResult {
  value?: Certificate[];
  nextLink?: string;
}

/** Properties of a pool. */
export interface PoolProperties {
  displayName?: string;
  vmSize?: string;
  provisioningState?: "Succeeded" | "Deleting" | string;
  allocationState?: "Steady" | "Resizing" | "Stopping" | string;
  allocationStateTransitionTime?: string;
  creationTime?: string;
  lastModified?: string;
  provisioningStateTransitionTime?: string;
  currentDedicatedNodes?: number;
  currentLowPriorityNodes?: number;
  maxTasksPerNode?: number;
  interNodeCommunication?: "Enabled" | "Disabled" | string;
  userAccounts?: JsonObject[];
  metadata?: { name: string; value: string }[];
  applicationLicenses?: string[];
  applicationPackages?: { id: string; version?: string }[];
  certificates?: JsonObject[];
  networkConfiguration?: JsonObject;
  deploymentConfiguration?: JsonObject;
  scaleSettings?: JsonObject;
  autoScaleRun?: JsonObject;
  resizeOperationStatus?: JsonObject;
  startTask?: JsonObject;
  taskSchedulingPolicy?: JsonObject;
}

/** A pool inside a Batch account. */
export interface Pool extends ProxyResource {
  properties?: PoolProperties;
}

/** Result of listing pools. */
export interface ListPoolsResult {
  value?: Pool[];
  nextLink?: string;
}

/** Parameters accepted by the operations list operation. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Parameters that address a subscription. */
export interface SubscriptionScope {
  subscriptionId?: string;
}

/** Parameters that address a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Parameters that address a Batch account. */
export interface AccountScope extends ResourceGroupScope {
  accountName: string;
}

/** Parameters that address an application. */
export interface ApplicationScope extends AccountScope {
  applicationName: string;
}

/** Parameters that address an application package version. */
export interface PackageScope extends ApplicationScope {
  versionName: string;
}

/** Parameters that address a certificate. */
export interface CertificateScope extends AccountScope {
  certificateName: string;
}

/** Parameters that address a pool. */
export interface PoolScope extends AccountScope {
  poolName: string;
}

/** Query parameters shared by most operations. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Body of the name availability check. */
export interface CheckNameAvailabilityParameters {
  name: string;
  type: "Microsoft.Batch/batchAccounts" | string;
}

/** Parameters for creating a Batch account. */
export interface BatchAccountCreateParameters {
  location: string;
  tags?: Record<string, string>;
  properties?: {
    autoStorage?: { storageAccountId: string };
    poolAllocationMode?: "BatchService" | "UserSubscription";
    keyVaultReference?: KeyVaultReference;
  };
}

/** Parameters for updating a Batch account. */
export interface BatchAccountUpdateParameters {
  tags?: Record<string, string>;
  properties?: { autoStorage?: { storageAccountId: string } };
}

/** Parameters for regenerating a Batch account key. */
export interface BatchAccountRegenerateKeyParameters {
  keyName: "Primary" | "Secondary";
}

/** Certificate properties accepted by create/update. */
export interface CertificateCreateOrUpdateProperties {
  data: string;
  password?: string;
  format?: "Pfx" | "Cer";
  thumbprint?: string;
  thumbprintAlgorithm?: string;
}

/** Body of a certificate create/update request. */
export interface CertificateCreateOrUpdateParameters {
  properties: CertificateCreateOrUpdateProperties;
}

const SUB = "/subscriptions/{subscriptionId}";
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCOUNTS = `${GROUP}/providers/Microsoft.Batch/batchAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const APP = `${ACCOUNT}/applications/{applicationName}`;
const PACKAGE = `${APP}/versions/{versionName}`;
const CERT = `${ACCOUNT}/certificates/{certificateName}`;
const POOL = `${ACCOUNT}/pools/{poolName}`;
const OPERATIONS = "/providers/Microsoft.Batch/operations";
const LOCATION = `${SUB}/providers/Microsoft.Batch/locations/{locationName}`;

/**
 * Compact route table: `[METHOD, path template, operationId]`.
 * Declared as one tuple per line so every route stays greppable.
 */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", `${SUB}/providers/Microsoft.Batch/batchAccounts`, "BatchAccount_List"],
  ["POST", `${LOCATION}/checkNameAvailability`, "Location_CheckNameAvailability"],
  ["GET", `${LOCATION}/quotas`, "Location_GetQuotas"],
  ["GET", ACCOUNTS, "BatchAccount_ListByResourceGroup"],
  ["DELETE", ACCOUNT, "BatchAccount_Delete"],
  ["GET", ACCOUNT, "BatchAccount_Get"],
  ["PATCH", ACCOUNT, "BatchAccount_Update"],
  ["PUT", ACCOUNT, "BatchAccount_Create"],
  ["GET", `${ACCOUNT}/applications`, "Application_List"],
  ["DELETE", APP, "Application_Delete"],
  ["GET", APP, "Application_Get"],
  ["PATCH", APP, "Application_Update"],
  ["PUT", APP, "Application_Create"],
  ["GET", `${APP}/versions`, "ApplicationPackage_List"],
  ["DELETE", PACKAGE, "ApplicationPackage_Delete"],
  ["GET", PACKAGE, "ApplicationPackage_Get"],
  ["PUT", PACKAGE, "ApplicationPackage_Create"],
  ["POST", `${PACKAGE}/activate`, "ApplicationPackage_Activate"],
  ["GET", `${ACCOUNT}/certificates`, "Certificate_ListByBatchAccount"],
  ["DELETE", CERT, "Certificate_Delete"],
  ["GET", CERT, "Certificate_Get"],
  ["PATCH", CERT, "Certificate_Update"],
  ["PUT", CERT, "Certificate_Create"],
  ["POST", `${CERT}/cancelDelete`, "Certificate_CancelDeletion"],
  ["POST", `${ACCOUNT}/listKeys`, "BatchAccount_GetKeys"],
  ["GET", `${ACCOUNT}/pools`, "Pool_ListByBatchAccount"],
  ["DELETE", POOL, "Pool_Delete"],
  ["GET", POOL, "Pool_Get"],
  ["PATCH", POOL, "Pool_Update"],
  ["PUT", POOL, "Pool_Create"],
  ["POST", `${POOL}/disableAutoScale`, "Pool_DisableAutoScale"],
  ["POST", `${POOL}/stopResize`, "Pool_StopResize"],
  ["POST", `${ACCOUNT}/regenerateKeys`, "BatchAccount_RegenerateKey"],
  ["POST", `${ACCOUNT}/syncAutoStorageKeys`, "BatchAccount_SynchronizeAutoStorageKeys"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({ method, path, operationId }));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE = new Set([429, 502, 503, 504]);

interface CallOptions extends ApiVersionParam {
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function safePath(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/** Drop empty query values so URLs stay canonical. */
function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/** Build `If-Match` / `If-None-Match` headers from optional ETags. */
function etags(ifMatch?: string, ifNoneMatch?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (ifMatch !== undefined) {
    out["If-Match"] = ifMatch;
  }
  if (ifNoneMatch !== undefined) {
    out["If-None-Match"] = ifNoneMatch;
  }
  return out;
}

/**
 * Typed client for the Azure Batch Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", token: () => getAzureToken() });
 * const accounts = await client.batchAccountList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: ClientOptions["token"];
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
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const raw = pathParams[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (raw === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return safePath(raw);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(compact(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Execute any operation by method/path template (used by the MCP server). */
  async send<T = unknown>(request: SendRequest): Promise<T> {
    const query: Record<string, QueryValue> = { ...request.query };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    return this.request<T>(
      request.method,
      request.path,
      request.pathParams ?? {},
      query,
      request.body,
      request.headers,
      request.signal
    );
  }

  /** `GET /providers/Microsoft.Batch/operations` */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", OPERATIONS, {}, { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountList(params: SubscriptionScope & ApiVersionParam = {}, options: RequestOptions = {}): Promise<BatchAccountListResult> {
    return this.call<BatchAccountListResult>("GET", `${SUB}/providers/Microsoft.Batch/batchAccounts`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  async locationCheckNameAvailability(
    params: SubscriptionScope & ApiVersionParam & { locationName: string; body: CheckNameAvailabilityParameters },
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.call<CheckNameAvailabilityResult>("POST", `${LOCATION}/checkNameAvailability`, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../locations/{locationName}/quotas` */
  async locationGetQuotas(
    params: SubscriptionScope & ApiVersionParam & { locationName: string },
    options: RequestOptions = {}
  ): Promise<BatchLocationQuota> {
    return this.call<BatchLocationQuota>("GET", `${LOCATION}/quotas`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountListByResourceGroup(
    params: ResourceGroupScope & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.call<BatchAccountListResult>("GET", ACCOUNTS, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `DELETE .../batchAccounts/{accountName}` */
  async batchAccountDelete(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", ACCOUNT, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../batchAccounts/{accountName}` */
  async batchAccountGet(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<BatchAccount> {
    return this.call<BatchAccount>("GET", ACCOUNT, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PATCH .../batchAccounts/{accountName}` */
  async batchAccountUpdate(
    params: AccountScope & ApiVersionParam & { body: BatchAccountUpdateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.call<BatchAccount>("PATCH", ACCOUNT, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT .../batchAccounts/{accountName}` */
  async batchAccountCreate(
    params: AccountScope & ApiVersionParam & { body: BatchAccountCreateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.call<BatchAccount>("PUT", ACCOUNT, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../batchAccounts/{accountName}/applications` */
  async applicationList(
    params: AccountScope & ApiVersionParam & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationsResult> {
    return this.call<ListApplicationsResult>("GET", `${ACCOUNT}/applications`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults },
      signal: options.signal,
    });
  }

  /** `DELETE .../applications/{applicationName}` */
  async applicationDelete(params: ApplicationScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", APP, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../applications/{applicationName}` */
  async applicationGet(params: ApplicationScope & ApiVersionParam, options: RequestOptions = {}): Promise<Application> {
    return this.call<Application>("GET", APP, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PATCH .../applications/{applicationName}` */
  async applicationUpdate(
    params: ApplicationScope & ApiVersionParam & { body: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.call<Application>("PATCH", APP, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT .../applications/{applicationName}` */
  async applicationCreate(
    params: ApplicationScope & ApiVersionParam & { body?: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.call<Application>("PUT", APP, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../applications/{applicationName}/versions` */
  async applicationPackageList(
    params: ApplicationScope & ApiVersionParam & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationPackagesResult> {
    return this.call<ListApplicationPackagesResult>("GET", `${APP}/versions`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults },
      signal: options.signal,
    });
  }

  /** `DELETE .../applications/{applicationName}/versions/{versionName}` */
  async applicationPackageDelete(params: PackageScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", PACKAGE, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../applications/{applicationName}/versions/{versionName}` */
  async applicationPackageGet(params: PackageScope & ApiVersionParam, options: RequestOptions = {}): Promise<ApplicationPackage> {
    return this.call<ApplicationPackage>("GET", PACKAGE, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PUT .../applications/{applicationName}/versions/{versionName}` */
  async applicationPackageCreate(
    params: PackageScope & ApiVersionParam & { body?: ApplicationPackage },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.call<ApplicationPackage>("PUT", PACKAGE, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST .../applications/{applicationName}/versions/{versionName}/activate` */
  async applicationPackageActivate(
    params: PackageScope & ApiVersionParam & { body: { format: string } },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.call<ApplicationPackage>("POST", `${PACKAGE}/activate`, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../batchAccounts/{accountName}/certificates` */
  async certificateListByBatchAccount(
    params: AccountScope & ApiVersionParam & { maxresults?: number; $select?: string; $filter?: string },
    options: RequestOptions = {}
  ): Promise<ListCertificatesResult> {
    return this.call<ListCertificatesResult>("GET", `${ACCOUNT}/certificates`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults, $select: params.$select, $filter: params.$filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../certificates/{certificateName}` */
  async certificateDelete(params: CertificateScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", CERT, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../certificates/{certificateName}` */
  async certificateGet(params: CertificateScope & ApiVersionParam, options: RequestOptions = {}): Promise<Certificate> {
    return this.call<Certificate>("GET", CERT, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PATCH .../certificates/{certificateName}` */
  async certificateUpdate(
    params: CertificateScope & ApiVersionParam & { body: CertificateCreateOrUpdateParameters; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.call<Certificate>("PATCH", CERT, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch),
      signal: options.signal,
    });
  }

  /** `PUT .../certificates/{certificateName}` */
  async certificateCreate(
    params: CertificateScope & ApiVersionParam & { body: CertificateCreateOrUpdateParameters; ifMatch?: string; ifNoneMatch?: string },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.call<Certificate>("PUT", CERT, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch, params.ifNoneMatch),
      signal: options.signal,
    });
  }

  /** `POST .../certificates/{certificateName}/cancelDelete` */
  async certificateCancelDeletion(params: CertificateScope & ApiVersionParam, options: RequestOptions = {}): Promise<Certificate> {
    return this.call<Certificate>("POST", `${CERT}/cancelDelete`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `POST .../batchAccounts/{accountName}/listKeys` */
  async batchAccountGetKeys(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<BatchAccountKeys> {
    return this.call<BatchAccountKeys>("POST", `${ACCOUNT}/listKeys`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `GET .../batchAccounts/{accountName}/pools` */
  async poolListByBatchAccount(
    params: AccountScope & ApiVersionParam & { maxresults?: number; $select?: string; $filter?: string },
    options: RequestOptions = {}
  ): Promise<ListPoolsResult> {
    return this.call<ListPoolsResult>("GET", `${ACCOUNT}/pools`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults, $select: params.$select, $filter: params.$filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../pools/{poolName}` */
  async poolDelete(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", POOL, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../pools/{poolName}` */
  async poolGet(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<Pool> {
    return this.call<Pool>("GET", POOL, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PATCH .../pools/{poolName}` */
  async poolUpdate(
    params: PoolScope & ApiVersionParam & { body: Pool; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<Pool> {
    return this.call<Pool>("PATCH", POOL, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch),
      signal: options.signal,
    });
  }

  /** `PUT .../pools/{poolName}` */
  async poolCreate(
    params: PoolScope & ApiVersionParam & { body: Pool; ifMatch?: string; ifNoneMatch?: string },
    options: RequestOptions = {}
  ): Promise<Pool> {
    return this.call<Pool>("PUT", POOL, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch, params.ifNoneMatch),
      signal: options.signal,
    });
  }

  /** `POST .../pools/{poolName}/disableAutoScale` */
  async poolDisableAutoScale(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<Pool> {
    return this.call<Pool>("POST", `${POOL}/disableAutoScale`, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `POST .../pools/{poolName}/stopResize` */
  async poolStopResize(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<Pool> {
    return this.call<Pool>("POST", `${POOL}/stopResize`, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys` */
  async batchAccountRegenerateKey(
    params: AccountScope & ApiVersionParam & { body: BatchAccountRegenerateKeyParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.call<BatchAccountKeys>("POST", `${ACCOUNT}/regenerateKeys`, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys` */
  async batchAccountSynchronizeAutoStorageKeys(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", `${ACCOUNT}/syncAutoStorageKeys`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  private call<T>(method: string, path: string, pathParams: Record<string, string>, options: CallOptions): Promise<T> {
    const query: Record<string, QueryValue> = { ...options.query, "api-version": options.apiVersion ?? this.apiVersion };
    return this.request<T>(method, path, pathParams, query, options.body, options.headers, options.signal);
  }

  /** Collect every string-valued member of a parameter bag as a path parameter. */
  private pp(params: object): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string") {
        out[key] = value;
      }
    }
    return out;
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.token === undefined) {
      return undefined;
    }
    const value = typeof this.token === "function" ? await this.token() : this.token;
    return value === undefined ? undefined : `Bearer ${value}`;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, QueryValue>,
    body: unknown,
    headers: Record<string, string> | undefined,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const merged = new Map<string, string>();
    for (const [key, value] of Object.entries({ ...this.headers, ...headers })) {
      merged.set(key, safeHeader(value));
    }
    const authorization = await this.authHeader();

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of merged) {
          requestHeaders.set(key, value);
        }
        if (authorization) {
          requestHeaders.set("Authorization", safeHeader(authorization));
        }
        requestHeaders.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, { method, headers: requestHeaders, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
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
        signal?.removeEventListener("abort", forward);
      }
    }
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
