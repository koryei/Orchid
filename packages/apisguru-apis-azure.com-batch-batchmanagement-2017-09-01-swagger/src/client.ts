/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`Microsoft.Batch`, api-version 2017-09-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController` - no runtime npm dependencies.
 */

/** A JSON scalar value. */
export type JsonPrimitive = string | number | boolean | null;

/** A JSON object with arbitrary keys. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const ACCOUNT = `${RESOURCE_GROUP}/providers/Microsoft.Batch/batchAccounts/{accountName}`;
const APPLICATION = `${ACCOUNT}/applications/{applicationId}`;
const PACKAGE = `${APPLICATION}/versions/{version}`;
const CERTIFICATE = `${ACCOUNT}/certificates/{certificateName}`;
const POOL = `${ACCOUNT}/pools/{poolName}`;

/** Every path template of the Azure Batch Management API. */
export const API_PATHS = {
  operations: "/providers/Microsoft.Batch/operations",
  accounts: `${SUBSCRIPTION}/providers/Microsoft.Batch/batchAccounts`,
  checkNameAvailability: `${SUBSCRIPTION}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability`,
  quotas: `${SUBSCRIPTION}/providers/Microsoft.Batch/locations/{locationName}/quotas`,
  resourceGroupAccounts: `${RESOURCE_GROUP}/providers/Microsoft.Batch/batchAccounts`,
  account: ACCOUNT,
  applications: `${ACCOUNT}/applications`,
  application: APPLICATION,
  package: PACKAGE,
  activate: `${PACKAGE}/activate`,
  certificates: `${ACCOUNT}/certificates`,
  certificate: CERTIFICATE,
  cancelDelete: `${CERTIFICATE}/cancelDelete`,
  listKeys: `${ACCOUNT}/listKeys`,
  pools: `${ACCOUNT}/pools`,
  pool: POOL,
  disableAutoScale: `${POOL}/disableAutoScale`,
  stopResize: `${POOL}/stopResize`,
  regenerateKeys: `${ACCOUNT}/regenerateKeys`,
  syncAutoStorageKeys: `${ACCOUNT}/syncAutoStorageKeys`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: API_PATHS.operations, operationId: "Operations_List" },
  { method: "GET", path: API_PATHS.accounts, operationId: "BatchAccount_List" },
  { method: "POST", path: API_PATHS.checkNameAvailability, operationId: "Location_CheckNameAvailability" },
  { method: "GET", path: API_PATHS.quotas, operationId: "Location_GetQuotas" },
  { method: "GET", path: API_PATHS.resourceGroupAccounts, operationId: "BatchAccount_ListByResourceGroup" },
  { method: "DELETE", path: API_PATHS.account, operationId: "BatchAccount_Delete" },
  { method: "GET", path: API_PATHS.account, operationId: "BatchAccount_Get" },
  { method: "PATCH", path: API_PATHS.account, operationId: "BatchAccount_Update" },
  { method: "PUT", path: API_PATHS.account, operationId: "BatchAccount_Create" },
  { method: "GET", path: API_PATHS.applications, operationId: "Application_List" },
  { method: "DELETE", path: API_PATHS.application, operationId: "Application_Delete" },
  { method: "GET", path: API_PATHS.application, operationId: "Application_Get" },
  { method: "PATCH", path: API_PATHS.application, operationId: "Application_Update" },
  { method: "PUT", path: API_PATHS.application, operationId: "Application_Create" },
  { method: "DELETE", path: API_PATHS.package, operationId: "ApplicationPackage_Delete" },
  { method: "GET", path: API_PATHS.package, operationId: "ApplicationPackage_Get" },
  { method: "PUT", path: API_PATHS.package, operationId: "ApplicationPackage_Create" },
  { method: "POST", path: API_PATHS.activate, operationId: "ApplicationPackage_Activate" },
  { method: "GET", path: API_PATHS.certificates, operationId: "Certificate_ListByBatchAccount" },
  { method: "DELETE", path: API_PATHS.certificate, operationId: "Certificate_Delete" },
  { method: "GET", path: API_PATHS.certificate, operationId: "Certificate_Get" },
  { method: "PATCH", path: API_PATHS.certificate, operationId: "Certificate_Update" },
  { method: "PUT", path: API_PATHS.certificate, operationId: "Certificate_Create" },
  { method: "POST", path: API_PATHS.cancelDelete, operationId: "Certificate_CancelDeletion" },
  { method: "POST", path: API_PATHS.listKeys, operationId: "BatchAccount_GetKeys" },
  { method: "GET", path: API_PATHS.pools, operationId: "Pool_ListByBatchAccount" },
  { method: "DELETE", path: API_PATHS.pool, operationId: "Pool_Delete" },
  { method: "GET", path: API_PATHS.pool, operationId: "Pool_Get" },
  { method: "PATCH", path: API_PATHS.pool, operationId: "Pool_Update" },
  { method: "PUT", path: API_PATHS.pool, operationId: "Pool_Create" },
  { method: "POST", path: API_PATHS.disableAutoScale, operationId: "Pool_DisableAutoScale" },
  { method: "POST", path: API_PATHS.stopResize, operationId: "Pool_StopResize" },
  { method: "POST", path: API_PATHS.regenerateKeys, operationId: "BatchAccount_RegenerateKey" },
  { method: "POST", path: API_PATHS.syncAutoStorageKeys, operationId: "BatchAccount_SynchronizeAutoStorageKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base of every operation parameter object. */
export interface CallParams {
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by subscription-scoped operations. */
export interface SubscriptionParams extends CallParams {
  readonly subscriptionId: string;
}

/** Parameters shared by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters shared by Batch account scoped operations. */
export interface AccountParams extends ResourceGroupParams {
  readonly accountName: string;
}

/** Parameters of the location scoped operations. */
export interface LocationParams extends SubscriptionParams {
  readonly locationName: string;
}

/** Parameters of the application scoped operations. */
export interface ApplicationParams extends AccountParams {
  readonly applicationId: string;
}

/** Parameters of the application package operations. */
export interface PackageParams extends ApplicationParams {
  readonly version: string;
}

/** Parameters of the certificate scoped operations. */
export interface CertificateParams extends AccountParams {
  readonly certificateName: string;
}

/** Parameters of the pool scoped operations. */
export interface PoolParams extends AccountParams {
  readonly poolName: string;
}

/** Optional `maxresults`, `$select` and `$filter` of the list operations. */
export interface ListOptions {
  readonly maxresults?: number;
  readonly select?: string;
  readonly filter?: string;
}

/** Optional entity-state headers of the certificate and pool operations. */
export interface ConditionalHeaders {
  readonly ifMatch?: string;
  readonly ifNoneMatch?: string;
}

/** Parameters of `Application_List`. */
export interface ApplicationListParams extends AccountParams, ListOptions {}

/** Parameters of `Certificate_ListByBatchAccount`. */
export interface CertificateListParams extends AccountParams, ListOptions {}

/** Parameters of `Pool_ListByBatchAccount`. */
export interface PoolListParams extends AccountParams, ListOptions {}

/** Certificate format. */
export type CertificateFormat = "Pfx" | "Cer";

/** Certificate provisioning state. */
export type CertificateProvisioningState = "Succeeded" | "Deleting" | "Failed";

/** Application package state. */
export type PackageState = "Pending" | "Active" | "Unmapped";

/** A REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: JsonObject;
  readonly properties?: JsonObject;
}

/** Result of `Operations_List`. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Base shape of an Azure trackable resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Base shape of an Azure proxy resource. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
}

/** Account specific properties. */
export interface BatchAccountProperties {
  readonly accountEndpoint?: string;
  readonly provisioningState?: "Invalid" | "Creating" | "Deleting" | "Succeeded" | "Failed" | "Cancelled";
  readonly poolAllocationMode?: "BatchService" | "UserSubscription";
  readonly keyVaultReference?: JsonObject;
  readonly autoStorage?: JsonObject;
  readonly dedicatedCoreQuota?: number;
  readonly lowPriorityCoreQuota?: number;
  readonly poolQuota?: number;
  readonly activeJobAndJobScheduleQuota?: number;
}

/** An Azure Batch account. */
export interface BatchAccount extends Resource {
  readonly properties?: BatchAccountProperties;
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

/** Quotas associated with a Batch region for a subscription. */
export interface BatchLocationQuota {
  readonly accountQuota?: number;
}

/** Result of the name availability check. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
  readonly message?: string;
}

/** Parameters for a check name availability request. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Batch/batchAccounts";
}

/** Parameters supplied to the regenerate key operation. */
export interface BatchAccountRegenerateKeyParameters {
  readonly keyName: "Primary" | "Secondary";
}

/** Parameters supplied to the create Batch account operation. */
export interface BatchAccountCreateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: JsonObject;
}

/** Parameters supplied to the update Batch account operation. */
export interface BatchAccountUpdateParameters {
  readonly tags?: Record<string, string>;
  readonly properties?: JsonObject;
}

/** Parameters for adding an application. */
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

/** Parameters for activating an application package. */
export interface ActivateApplicationPackageParameters {
  readonly format: string;
}

/** An application package which represents a version of an application. */
export interface ApplicationPackage {
  readonly id?: string;
  readonly version?: string;
  readonly state?: PackageState;
  readonly format?: string;
  readonly storageUrl?: string;
  readonly storageUrlExpiry?: string;
  readonly lastActivationTime?: string;
}

/** An application in a Batch account. */
export interface Application {
  readonly id?: string;
  readonly displayName?: string;
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
  readonly packages?: readonly ApplicationPackage[];
}

/** Result of `Application_List`. */
export interface ListApplicationsResult {
  readonly value?: readonly Application[];
  readonly nextLink?: string;
}

/** Certificate properties. */
export interface CertificateProperties {
  readonly thumbprint?: string;
  readonly thumbprintAlgorithm?: string;
  readonly format?: CertificateFormat;
  readonly provisioningState?: CertificateProvisioningState;
  readonly previousProvisioningState?: CertificateProvisioningState;
  readonly publicData?: string;
  readonly deleteCertificateError?: JsonObject;
  readonly provisioningStateTransitionTime?: string;
  readonly previousProvisioningStateTransitionTime?: string;
}

/** A Batch certificate. */
export interface Certificate extends ProxyResource {
  readonly properties?: CertificateProperties;
}

/** Result of `Certificate_ListByBatchAccount`. */
export interface ListCertificatesResult {
  readonly value?: readonly Certificate[];
  readonly nextLink?: string;
}

/** Parameters supplied to create or update a certificate. */
export interface CertificateCreateOrUpdateParameters extends ProxyResource {
  readonly properties: JsonObject;
}

/** Pool properties. */
export interface PoolProperties {
  readonly vmSize?: string;
  readonly displayName?: string;
  readonly provisioningState?: "Succeeded" | "Deleting";
  readonly allocationState?: "Steady" | "Resizing" | "Stopping";
  readonly interNodeCommunication?: "Enabled" | "Disabled";
  readonly maxTasksPerNode?: number;
  readonly currentDedicatedNodes?: number;
  readonly currentLowPriorityNodes?: number;
  readonly creationTime?: string;
  readonly lastModified?: string;
  readonly allocationStateTransitionTime?: string;
  readonly provisioningStateTransitionTime?: string;
  readonly scaleSettings?: JsonObject;
  readonly deploymentConfiguration?: JsonObject;
  readonly startTask?: JsonObject;
  readonly networkConfiguration?: JsonObject;
  readonly resizeOperationStatus?: JsonObject;
  readonly autoScaleRun?: JsonObject;
  readonly taskSchedulingPolicy?: JsonObject;
  readonly metadata?: readonly JsonObject[];
  readonly userAccounts?: readonly JsonObject[];
  readonly certificates?: readonly JsonObject[];
  readonly applicationPackages?: readonly JsonObject[];
  readonly applicationLicenses?: readonly string[];
}

/** A Batch pool. */
export interface Pool extends ProxyResource {
  readonly properties?: PoolProperties;
}

/** Result of `Pool_ListByBatchAccount`. */
export interface ListPoolsResult {
  readonly value?: readonly Pool[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2017-09-01`). */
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
const DEFAULT_API_VERSION = "2017-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: object): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function listQuery(params: ListOptions): Record<string, QueryValue> {
  return { maxresults: params.maxresults, "$select": params.select, "$filter": params.filter };
}

function conditional(params: ConditionalHeaders): Record<string, string | undefined> {
  return { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch };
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
 * const account = await client.batchAccountGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   accountName: "sampleacct",
 * });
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** `GET /providers/Microsoft.Batch/operations` - list the available provider operations. */
  operationsList(params: CallParams = {}): Promise<OperationListResult> {
    return this.send("GET", API_PATHS.operations, params);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts` */
  batchAccountList(params: SubscriptionParams): Promise<BatchAccountListResult> {
    return this.send("GET", API_PATHS.accounts, params);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  locationCheckNameAvailability(
    params: LocationParams,
    body: CheckNameAvailabilityParameters
  ): Promise<CheckNameAvailabilityResult> {
    return this.send("POST", API_PATHS.checkNameAvailability, params, {}, {}, body);
  }

  /** `GET .../locations/{locationName}/quotas` */
  locationGetQuotas(params: LocationParams): Promise<BatchLocationQuota> {
    return this.send("GET", API_PATHS.quotas, params);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts` */
  batchAccountListByResourceGroup(params: ResourceGroupParams): Promise<BatchAccountListResult> {
    return this.send("GET", API_PATHS.resourceGroupAccounts, params);
  }

  /** `DELETE .../batchAccounts/{accountName}` */
  batchAccountDelete(params: AccountParams): Promise<JsonValue | undefined> {
    return this.send("DELETE", API_PATHS.account, params);
  }

  /** `GET .../batchAccounts/{accountName}` */
  batchAccountGet(params: AccountParams): Promise<BatchAccount> {
    return this.send("GET", API_PATHS.account, params);
  }

  /** `PATCH .../batchAccounts/{accountName}` */
  batchAccountUpdate(params: AccountParams, body: BatchAccountUpdateParameters): Promise<BatchAccount> {
    return this.send("PATCH", API_PATHS.account, params, {}, {}, body);
  }

  /** `PUT .../batchAccounts/{accountName}` */
  batchAccountCreate(params: AccountParams, body: BatchAccountCreateParameters): Promise<BatchAccount> {
    return this.send("PUT", API_PATHS.account, params, {}, {}, body);
  }

  /** `GET .../batchAccounts/{accountName}/applications` */
  applicationList(params: ApplicationListParams): Promise<ListApplicationsResult> {
    return this.send("GET", API_PATHS.applications, params, listQuery(params));
  }

  /** `DELETE .../applications/{applicationId}` */
  applicationDelete(params: ApplicationParams): Promise<JsonValue | undefined> {
    return this.send("DELETE", API_PATHS.application, params);
  }

  /** `GET .../applications/{applicationId}` */
  applicationGet(params: ApplicationParams): Promise<Application> {
    return this.send("GET", API_PATHS.application, params);
  }

  /** `PATCH .../applications/{applicationId}` */
  applicationUpdate(
    params: ApplicationParams,
    body: ApplicationUpdateParameters
  ): Promise<JsonValue | undefined> {
    return this.send("PATCH", API_PATHS.application, params, {}, {}, body);
  }

  /** `PUT .../applications/{applicationId}` */
  applicationCreate(params: ApplicationParams, body: ApplicationCreateParameters): Promise<Application> {
    return this.send("PUT", API_PATHS.application, params, {}, {}, body);
  }

  /** `DELETE .../applications/{applicationId}/versions/{version}` */
  applicationPackageDelete(params: PackageParams): Promise<JsonValue | undefined> {
    return this.send("DELETE", API_PATHS.package, params);
  }

  /** `GET .../applications/{applicationId}/versions/{version}` */
  applicationPackageGet(params: PackageParams): Promise<ApplicationPackage> {
    return this.send("GET", API_PATHS.package, params);
  }

  /** `PUT .../applications/{applicationId}/versions/{version}` */
  applicationPackageCreate(params: PackageParams): Promise<ApplicationPackage> {
    return this.send("PUT", API_PATHS.package, params);
  }

  /** `POST .../applications/{applicationId}/versions/{version}/activate` */
  applicationPackageActivate(
    params: PackageParams,
    body: ActivateApplicationPackageParameters
  ): Promise<JsonValue | undefined> {
    return this.send("POST", API_PATHS.activate, params, {}, {}, body);
  }

  /** `GET .../batchAccounts/{accountName}/certificates` */
  certificateListByBatchAccount(params: CertificateListParams): Promise<ListCertificatesResult> {
    return this.send("GET", API_PATHS.certificates, params, listQuery(params));
  }

  /** `DELETE .../certificates/{certificateName}` */
  certificateDelete(params: CertificateParams): Promise<JsonValue | undefined> {
    return this.send("DELETE", API_PATHS.certificate, params);
  }

  /** `GET .../certificates/{certificateName}` */
  certificateGet(params: CertificateParams): Promise<Certificate> {
    return this.send("GET", API_PATHS.certificate, params);
  }

  /** `PATCH .../certificates/{certificateName}` */
  certificateUpdate(
    params: CertificateParams & ConditionalHeaders,
    body: CertificateCreateOrUpdateParameters
  ): Promise<Certificate> {
    return this.send("PATCH", API_PATHS.certificate, params, {}, conditional(params), body);
  }

  /** `PUT .../certificates/{certificateName}` */
  certificateCreate(
    params: CertificateParams & ConditionalHeaders,
    body: CertificateCreateOrUpdateParameters
  ): Promise<Certificate> {
    return this.send("PUT", API_PATHS.certificate, params, {}, conditional(params), body);
  }

  /** `POST .../certificates/{certificateName}/cancelDelete` */
  certificateCancelDeletion(params: CertificateParams): Promise<Certificate> {
    return this.send("POST", API_PATHS.cancelDelete, params);
  }

  /** `POST .../batchAccounts/{accountName}/listKeys` */
  batchAccountGetKeys(params: AccountParams): Promise<BatchAccountKeys> {
    return this.send("POST", API_PATHS.listKeys, params);
  }

  /** `GET .../batchAccounts/{accountName}/pools` */
  poolListByBatchAccount(params: PoolListParams): Promise<ListPoolsResult> {
    return this.send("GET", API_PATHS.pools, params, listQuery(params));
  }

  /** `DELETE .../pools/{poolName}` */
  poolDelete(params: PoolParams): Promise<JsonValue | undefined> {
    return this.send("DELETE", API_PATHS.pool, params);
  }

  /** `GET .../pools/{poolName}` */
  poolGet(params: PoolParams): Promise<Pool> {
    return this.send("GET", API_PATHS.pool, params);
  }

  /** `PATCH .../pools/{poolName}` */
  poolUpdate(params: PoolParams & ConditionalHeaders, body: Pool): Promise<Pool> {
    return this.send("PATCH", API_PATHS.pool, params, {}, conditional(params), body);
  }

  /** `PUT .../pools/{poolName}` */
  poolCreate(params: PoolParams & ConditionalHeaders, body: Pool): Promise<Pool> {
    return this.send("PUT", API_PATHS.pool, params, {}, conditional(params), body);
  }

  /** `POST .../pools/{poolName}/disableAutoScale` */
  poolDisableAutoScale(params: PoolParams): Promise<Pool> {
    return this.send("POST", API_PATHS.disableAutoScale, params);
  }

  /** `POST .../pools/{poolName}/stopResize` */
  poolStopResize(params: PoolParams): Promise<Pool> {
    return this.send("POST", API_PATHS.stopResize, params);
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys` */
  batchAccountRegenerateKey(
    params: AccountParams,
    body: BatchAccountRegenerateKeyParameters
  ): Promise<BatchAccountKeys> {
    return this.send("POST", API_PATHS.regenerateKeys, params, {}, {}, body);
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys` */
  batchAccountSynchronizeAutoStorageKeys(params: AccountParams): Promise<JsonValue | undefined> {
    return this.send("POST", API_PATHS.syncAutoStorageKeys, params);
  }

  private async send<T>(
    method: string,
    template: string,
    params: CallParams,
    query: Record<string, QueryValue> = {},
    headers: Record<string, string | undefined> = {},
    body?: unknown,
    signal?: AbortSignal
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion, ...query });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          requestHeaders.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(headers)) {
          if (value !== undefined) {
            requestHeaders.set(key, sanitizeHeaderValue(value));
          }
        }
        requestHeaders.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          requestHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers: requestHeaders, signal: controller.signal };
        if (body !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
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
        signal?.removeEventListener("abort", forwardAbort);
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
