/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every value crossing the trust boundary is validated by `./security`.
 */

import {
  MAX_RESPONSE_BYTES,
  assertHeaderName,
  assertQueryKey,
  assertQueryValue,
  assertSafeBaseUrl,
  encodePathSegment,
  redactSecrets,
  safeJsonParse,
  sanitizeHeaderValue,
  serializeJsonBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Resolves a bearer token, performing an OAuth refresh when necessary. */
export type TokenProvider = () => Promise<string>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The provisioned state of a Batch resource. */
export type ProvisioningState =
  | "Invalid"
  | "Creating"
  | "Deleting"
  | "Succeeded"
  | "Failed"
  | "Cancelled";

/** The allocation mode for creating pools in the Batch account. */
export type PoolAllocationMode = "BatchService" | "UserSubscription";

/** The type of account key to regenerate. */
export type AccountKeyType = "Primary" | "Secondary";

/** The format of a certificate: PFX (PKCS#12) or base64 X.509. */
export type CertificateFormat = "Pfx" | "Cer";

/** The provisioned state of a certificate. */
export type CertificateProvisioningState = "Succeeded" | "Deleting" | "Failed";

/** The current state of a pool. */
export type PoolProvisioningState = "Succeeded" | "Deleting";

/** Whether the pool is resizing. */
export type AllocationState = "Steady" | "Resizing" | "Stopping";

/** The current state of an application package. */
export type PackageState = "Pending" | "Active";

/** A definition of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A proxy Azure resource. */
export interface ProxyResource {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An error response from the Batch service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Batch service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** A REST API operation. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The properties related to an auto-storage account. */
export interface AutoStorageBaseProperties {
  readonly storageAccountId: string;
}

/** Auto-storage account properties reported by the service. */
export interface AutoStorageProperties extends AutoStorageBaseProperties {
  readonly lastKeySync: string;
}

/** Identifies the Azure key vault associated with a Batch account. */
export interface KeyVaultReference {
  readonly id: string;
  readonly url: string;
}

/** A VM family and its associated core quota for the Batch account. */
export interface VirtualMachineFamilyCoreQuota {
  readonly coreQuota?: number;
  readonly name?: string;
}

/** Account specific properties. */
export interface BatchAccountProperties {
  readonly accountEndpoint?: string;
  readonly activeJobAndJobScheduleQuota?: number;
  readonly autoStorage?: AutoStorageProperties;
  readonly dedicatedCoreQuota?: number | null;
  readonly dedicatedCoreQuotaPerVMFamily?: readonly VirtualMachineFamilyCoreQuota[] | null;
  readonly dedicatedCoreQuotaPerVMFamilyEnforced?: boolean;
  readonly keyVaultReference?: KeyVaultReference;
  readonly lowPriorityCoreQuota?: number | null;
  readonly poolAllocationMode?: PoolAllocationMode;
  readonly poolQuota?: number;
  readonly provisioningState?: ProvisioningState;
}

/** Contains information about an Azure Batch account. */
export interface BatchAccount extends Resource {
  readonly properties?: BatchAccountProperties;
}

/** Properties supplied when creating a Batch account. */
export interface BatchAccountCreateProperties {
  readonly autoStorage?: AutoStorageBaseProperties;
  readonly keyVaultReference?: KeyVaultReference;
  readonly poolAllocationMode?: PoolAllocationMode;
}

/** Parameters supplied to the Create operation. */
export interface BatchAccountCreateParameters {
  readonly location: string;
  readonly properties?: BatchAccountCreateProperties;
  readonly tags?: Record<string, string>;
}

/** Properties supplied when updating a Batch account. */
export interface BatchAccountUpdateProperties {
  readonly autoStorage?: AutoStorageBaseProperties;
}

/** Parameters for updating an Azure Batch account. */
export interface BatchAccountUpdateParameters {
  readonly properties?: BatchAccountUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** A set of Azure Batch account keys. */
export interface BatchAccountKeys {
  readonly accountName?: string;
  readonly primary?: string;
  readonly secondary?: string;
}

/** Parameters supplied to the RegenerateKey operation. */
export interface BatchAccountRegenerateKeyParameters {
  readonly keyName: AccountKeyType;
}

/** Values returned by the List operation on accounts. */
export interface BatchAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly BatchAccount[];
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
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** The properties associated with an Application. */
export interface ApplicationProperties {
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
  readonly displayName?: string;
}

/** Contains information about an application in a Batch account. */
export interface Application extends ProxyResource {
  readonly properties?: ApplicationProperties;
}

/** The result of performing list applications. */
export interface ListApplicationsResult {
  readonly nextLink?: string;
  readonly value?: readonly Application[];
}

/** Properties of an application package. */
export interface ApplicationPackageProperties {
  readonly format?: string;
  readonly lastActivationTime?: string;
  readonly state?: PackageState;
  readonly storageUrl?: string;
  readonly storageUrlExpiry?: string;
}

/** An application package which represents a particular version of an application. */
export interface ApplicationPackage extends ProxyResource {
  readonly properties?: ApplicationPackageProperties;
}

/** The result of performing list application packages. */
export interface ListApplicationPackagesResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationPackage[];
}

/** Parameters for activating an application package. */
export interface ActivateApplicationPackageParameters {
  readonly format: string;
}

/** Base certificate properties shared by create and get models. */
export interface CertificateBaseProperties {
  readonly format?: CertificateFormat;
  readonly thumbprint?: string;
  readonly thumbprintAlgorithm?: string;
}

/** An error response from the Batch service for certificate deletion. */
export interface DeleteCertificateError {
  readonly code: string;
  readonly details?: readonly DeleteCertificateError[];
  readonly message: string;
  readonly target?: string;
}

/** Certificate properties for create operations. */
export interface CertificateCreateOrUpdateProperties extends CertificateBaseProperties {
  readonly data: string;
  readonly password?: string;
}

/** Contains information about a certificate for create/update. */
export interface CertificateCreateOrUpdateParameters extends ProxyResource {
  readonly properties?: CertificateCreateOrUpdateProperties;
}

/** Certificate properties reported by the service. */
export interface CertificateProperties extends CertificateBaseProperties {
  readonly deleteCertificateError?: DeleteCertificateError;
  readonly previousProvisioningState?: CertificateProvisioningState;
  readonly previousProvisioningStateTransitionTime?: string;
  readonly provisioningState?: CertificateProvisioningState;
  readonly provisioningStateTransitionTime?: string;
  readonly publicData?: string;
}

/** Contains information about a certificate. */
export interface Certificate extends ProxyResource {
  readonly properties?: CertificateProperties;
}

/** Values returned by the List operation on certificates. */
export interface ListCertificatesResult {
  readonly nextLink?: string;
  readonly value?: readonly Certificate[];
}

/** Settings which will be used by the data disks associated to compute nodes. */
export interface DataDisk {
  readonly caching?: "None" | "ReadOnly" | "ReadWrite";
  readonly diskSizeGB: number;
  readonly lun: number;
  readonly storageAccountType?: "Standard_LRS" | "Premium_LRS";
}

/** A reference to an application package inside the batch account. */
export interface ApplicationPackageReference {
  readonly id: string;
  readonly version?: string;
}

/** A reference to a certificate installed on compute nodes in a pool. */
export interface CertificateReference {
  readonly id: string;
  readonly storeLocation?: "CurrentUser" | "LocalMachine";
  readonly storeName?: string;
  readonly visibility?: readonly ("StartTask" | "Task" | "RemoteUser")[];
}

/** Metadata associated with a Batch service resource. */
export interface MetadataItem {
  readonly name: string;
  readonly value: string;
}

/** An environment variable to be set on a task process. */
export interface EnvironmentSetting {
  readonly name: string;
  readonly value?: string;
}

/** A private container registry. */
export interface ContainerRegistry {
  readonly password: string;
  readonly registryServer?: string;
  readonly username: string;
}

/** The container settings for a task. */
export interface TaskContainerSettings {
  readonly containerRunOptions?: string;
  readonly imageName: string;
  readonly registry?: ContainerRegistry;
  readonly workingDirectory?: "TaskWorkingDirectory" | "ContainerImageDefault";
}

/** A single file or multiple files to be downloaded to a compute node. */
export interface ResourceFile {
  readonly autoStorageContainerName?: string;
  readonly blobPrefix?: string;
  readonly fileMode?: string;
  readonly filePath?: string;
  readonly httpUrl?: string;
  readonly storageContainerUrl?: string;
}

/** The auto user that runs a task on the Batch service. */
export interface AutoUserSpecification {
  readonly elevationLevel?: "NonAdmin" | "Admin";
  readonly scope?: "Task" | "Pool";
}

/** The definition of the user identity under which the task is run. */
export interface UserIdentity {
  readonly autoUser?: AutoUserSpecification;
  readonly userName?: string;
}

/** A task run when a compute node joins a pool. */
export interface StartTask {
  readonly commandLine?: string;
  readonly containerSettings?: TaskContainerSettings;
  readonly environmentSettings?: readonly EnvironmentSetting[];
  readonly maxTaskRetryCount?: number;
  readonly resourceFiles?: readonly ResourceFile[];
  readonly userIdentity?: UserIdentity;
  readonly waitForSuccess?: boolean;
}

/** Specifies how tasks should be distributed across compute nodes. */
export interface TaskSchedulingPolicy {
  readonly nodeFillType: "Spread" | "Pack";
}

/** Properties used to create a user account on a Linux node. */
export interface LinuxUserConfiguration {
  readonly gid?: number;
  readonly sshPrivateKey?: string;
  readonly uid?: number;
}

/** Properties used to create a user account on a Windows node. */
export interface WindowsUserConfiguration {
  readonly loginMode?: "Batch" | "Interactive";
}

/** Properties used to create a user on an Azure Batch node. */
export interface UserAccount {
  readonly elevationLevel?: "NonAdmin" | "Admin";
  readonly linuxUserConfiguration?: LinuxUserConfiguration;
  readonly name: string;
  readonly password: string;
  readonly windowsUserConfiguration?: WindowsUserConfiguration;
}

/** The configuration for nodes in a pool based on the Cloud Services platform. */
export interface CloudServiceConfiguration {
  readonly osFamily: string;
  readonly osVersion?: string;
}

/** A reference to an Azure Virtual Machines Marketplace image or a custom image. */
export interface ImageReference {
  readonly id?: string;
  readonly offer?: string;
  readonly publisher?: string;
  readonly sku?: string;
  readonly version?: string;
}

/** The configuration for container-enabled pools. */
export interface ContainerConfiguration {
  readonly containerImageNames?: readonly string[];
  readonly containerRegistries?: readonly ContainerRegistry[];
  readonly type: "DockerCompatible";
}

/** Windows operating system settings to apply to the virtual machine. */
export interface WindowsConfiguration {
  readonly enableAutomaticUpdates?: boolean;
}

/** The configuration for compute nodes based on the Azure Virtual Machines infrastructure. */
export interface VirtualMachineConfiguration {
  readonly containerConfiguration?: ContainerConfiguration;
  readonly dataDisks?: readonly DataDisk[];
  readonly imageReference: ImageReference;
  readonly licenseType?: string;
  readonly nodeAgentSkuId: string;
  readonly windowsConfiguration?: WindowsConfiguration;
}

/** Deployment configuration properties. */
export interface DeploymentConfiguration {
  readonly cloudServiceConfiguration?: CloudServiceConfiguration;
  readonly virtualMachineConfiguration?: VirtualMachineConfiguration;
}

/** A network security group rule applied to an inbound endpoint. */
export interface NetworkSecurityGroupRule {
  readonly access: "Allow" | "Deny";
  readonly priority: number;
  readonly sourceAddressPrefix: string;
  readonly sourcePortRanges?: readonly string[];
}

/** An inbound NAT pool used to address specific ports on compute nodes. */
export interface InboundNatPool {
  readonly backendPort: number;
  readonly frontendPortRangeEnd: number;
  readonly frontendPortRangeStart: number;
  readonly name: string;
  readonly networkSecurityGroupRules?: readonly NetworkSecurityGroupRule[];
  readonly protocol: "TCP" | "UDP";
}

/** The endpoint configuration for a pool. */
export interface PoolEndpointConfiguration {
  readonly inboundNatPools: readonly InboundNatPool[];
}

/** The network configuration for a pool. */
export interface NetworkConfiguration {
  readonly endpointConfiguration?: PoolEndpointConfiguration;
  readonly publicIPs?: readonly string[];
  readonly subnetId?: string;
}

/** AutoScale settings for the pool. */
export interface AutoScaleSettings {
  readonly evaluationInterval?: string;
  readonly formula: string;
}

/** Fixed scale settings for the pool. */
export interface FixedScaleSettings {
  readonly nodeDeallocationOption?: "Requeue" | "Terminate" | "TaskCompletion" | "RetainedData";
  readonly resizeTimeout?: string;
  readonly targetDedicatedNodes?: number;
  readonly targetLowPriorityNodes?: number;
}

/** Scale settings for the pool. */
export interface ScaleSettings {
  readonly autoScale?: AutoScaleSettings;
  readonly fixedScale?: FixedScaleSettings;
}

/** An error that occurred when autoscaling a pool. */
export interface AutoScaleRunError {
  readonly code: string;
  readonly details?: readonly AutoScaleRunError[];
  readonly message: string;
}

/** The results and errors from an execution of a pool autoscale formula. */
export interface AutoScaleRun {
  readonly error?: AutoScaleRunError;
  readonly evaluationTime: string;
  readonly results?: string;
}

/** An error that occurred when resizing a pool. */
export interface ResizeError {
  readonly code: string;
  readonly details?: readonly ResizeError[];
  readonly message: string;
}

/** Details about the current or last completed resize operation. */
export interface ResizeOperationStatus {
  readonly errors?: readonly ResizeError[];
  readonly nodeDeallocationOption?: "Requeue" | "Terminate" | "TaskCompletion" | "RetainedData";
  readonly resizeTimeout?: string;
  readonly startTime?: string;
  readonly targetDedicatedNodes?: number;
  readonly targetLowPriorityNodes?: number;
}

/** Information used to connect to an Azure Storage Container using Blobfuse. */
export interface AzureBlobFileSystemConfiguration {
  readonly accountKey?: string;
  readonly accountName: string;
  readonly blobfuseOptions?: string;
  readonly containerName: string;
  readonly relativeMountPath: string;
  readonly sasKey?: string;
}

/** Information used to connect to an Azure Fileshare. */
export interface AzureFileShareConfiguration {
  readonly accountKey: string;
  readonly accountName: string;
  readonly azureFileUrl: string;
  readonly mountOptions?: string;
  readonly relativeMountPath: string;
}

/** Information used to connect to a CIFS file system. */
export interface CIFSMountConfiguration {
  readonly mountOptions?: string;
  readonly password: string;
  readonly relativeMountPath: string;
  readonly source: string;
  readonly username: string;
}

/** Information used to connect to an NFS file system. */
export interface NFSMountConfiguration {
  readonly mountOptions?: string;
  readonly relativeMountPath: string;
  readonly source: string;
}

/** The file system to mount on each node. */
export interface MountConfiguration {
  readonly azureBlobFileSystemConfiguration?: AzureBlobFileSystemConfiguration;
  readonly azureFileShareConfiguration?: AzureFileShareConfiguration;
  readonly cifsMountConfiguration?: CIFSMountConfiguration;
  readonly nfsMountConfiguration?: NFSMountConfiguration;
}

/** Pool properties. */
export interface PoolProperties {
  readonly allocationState?: AllocationState;
  readonly allocationStateTransitionTime?: string;
  readonly applicationLicenses?: readonly string[];
  readonly applicationPackages?: readonly ApplicationPackageReference[];
  readonly autoScaleRun?: AutoScaleRun;
  readonly certificates?: readonly CertificateReference[];
  readonly creationTime?: string;
  readonly currentDedicatedNodes?: number;
  readonly currentLowPriorityNodes?: number;
  readonly deploymentConfiguration?: DeploymentConfiguration;
  readonly displayName?: string;
  readonly interNodeCommunication?: "Enabled" | "Disabled";
  readonly lastModified?: string;
  readonly maxTasksPerNode?: number;
  readonly metadata?: readonly MetadataItem[];
  readonly mountConfiguration?: readonly MountConfiguration[];
  readonly networkConfiguration?: NetworkConfiguration;
  readonly provisioningState?: PoolProvisioningState;
  readonly provisioningStateTransitionTime?: string;
  readonly resizeOperationStatus?: ResizeOperationStatus;
  readonly scaleSettings?: ScaleSettings;
  readonly startTask?: StartTask;
  readonly taskSchedulingPolicy?: TaskSchedulingPolicy;
  readonly userAccounts?: readonly UserAccount[];
  readonly vmSize?: string;
}

/** Contains information about a pool. */
export interface Pool extends ProxyResource {
  readonly properties?: PoolProperties;
}

/** Values returned by the List operation on pools. */
export interface ListPoolsResult {
  readonly nextLink?: string;
  readonly value?: readonly Pool[];
}

/** The continuation token of a paged ARM list response. */
export interface Paged<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** OAuth token provider; concurrent callers share one in-flight refresh. */
  getAccessToken?: TokenProvider;
  /** Lifetime in milliseconds of a token returned by `getAccessToken` (default 60000). */
  tokenTtlMs?: number;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a server supplied retry delay in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Subscription-scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters accepted by `Location_CheckNameAvailability` and `Location_GetQuotas`. */
export interface LocationParams {
  subscriptionId: string;
  locationName: string;
  apiVersion?: string;
}

/** Parameters accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Parameters accepted by account-scoped operations. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
  /** Optional `If-Match` entity state header. */
  ifMatch?: string;
  /** Optional `If-None-Match` entity state header. */
  ifNoneMatch?: string;
}

/** Parameters accepted by application-scoped operations. */
export interface ApplicationParams extends AccountParams {
  applicationName: string;
}

/** Parameters accepted by application-package-scoped operations. */
export interface ApplicationPackageParams extends ApplicationParams {
  versionName: string;
}

/** Parameters accepted by certificate-scoped operations. */
export interface CertificateParams extends AccountParams {
  certificateName: string;
}

/** Parameters accepted by pool-scoped operations. */
export interface PoolParams extends AccountParams {
  poolName: string;
}

/** Pagination parameters accepted by list operations. */
export interface ListParams {
  /** The maximum number of items to return in the response. */
  maxresults?: number;
  /** Comma separated list of properties that should be returned. */
  select?: string;
  /** OData filter expression. */
  filter?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterMs: number | null;

  constructor(message: string, status: number, body: unknown, retryAfterMs: number | null = null) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

const RP = "/providers/Microsoft.Batch";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCT = `${RG}${RP}/batchAccounts`;
const ACCOUNT = `${ACCT}/{accountName}`;
const APP = `${ACCOUNT}/applications/{applicationName}`;
const PKG = `${APP}/versions/{versionName}`;
const CERT = `${ACCOUNT}/certificates/{certificateName}`;
const POOL = `${ACCOUNT}/pools/{poolName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${RP}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${SUB}${RP}/batchAccounts`, operationId: "BatchAccount_List" },
  {
    method: "POST",
    path: `${SUB}${RP}/locations/{locationName}/checkNameAvailability`,
    operationId: "Location_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${SUB}${RP}/locations/{locationName}/quotas`,
    operationId: "Location_GetQuotas",
  },
  { method: "GET", path: ACCT, operationId: "BatchAccount_ListByResourceGroup" },
  { method: "DELETE", path: ACCOUNT, operationId: "BatchAccount_Delete" },
  { method: "GET", path: ACCOUNT, operationId: "BatchAccount_Get" },
  { method: "PATCH", path: ACCOUNT, operationId: "BatchAccount_Update" },
  { method: "PUT", path: ACCOUNT, operationId: "BatchAccount_Create" },
  { method: "GET", path: `${ACCOUNT}/applications`, operationId: "Application_List" },
  { method: "DELETE", path: APP, operationId: "Application_Delete" },
  { method: "GET", path: APP, operationId: "Application_Get" },
  { method: "PATCH", path: APP, operationId: "Application_Update" },
  { method: "PUT", path: APP, operationId: "Application_Create" },
  { method: "GET", path: `${APP}/versions`, operationId: "ApplicationPackage_List" },
  { method: "DELETE", path: PKG, operationId: "ApplicationPackage_Delete" },
  { method: "GET", path: PKG, operationId: "ApplicationPackage_Get" },
  { method: "PUT", path: PKG, operationId: "ApplicationPackage_Create" },
  { method: "POST", path: `${PKG}/activate`, operationId: "ApplicationPackage_Activate" },
  { method: "GET", path: `${ACCOUNT}/certificates`, operationId: "Certificate_ListByBatchAccount" },
  { method: "DELETE", path: CERT, operationId: "Certificate_Delete" },
  { method: "GET", path: CERT, operationId: "Certificate_Get" },
  { method: "PATCH", path: CERT, operationId: "Certificate_Update" },
  { method: "PUT", path: CERT, operationId: "Certificate_Create" },
  { method: "POST", path: `${CERT}/cancelDelete`, operationId: "Certificate_CancelDeletion" },
  { method: "POST", path: `${ACCOUNT}/listKeys`, operationId: "BatchAccount_GetKeys" },
  { method: "GET", path: `${ACCOUNT}/pools`, operationId: "Pool_ListByBatchAccount" },
  { method: "DELETE", path: POOL, operationId: "Pool_Delete" },
  { method: "GET", path: POOL, operationId: "Pool_Get" },
  { method: "PATCH", path: POOL, operationId: "Pool_Update" },
  { method: "PUT", path: POOL, operationId: "Pool_Create" },
  { method: "POST", path: `${POOL}/disableAutoScale`, operationId: "Pool_DisableAutoScale" },
  { method: "POST", path: `${POOL}/stopResize`, operationId: "Pool_StopResize" },
  { method: "POST", path: `${ACCOUNT}/regenerateKeys`, operationId: "BatchAccount_RegenerateKey" },
  {
    method: "POST",
    path: `${ACCOUNT}/syncAutoStorageKeys`,
    operationId: "BatchAccount_SynchronizeAutoStorageKeys",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE: readonly number[] = [429, 502, 503, 504];
const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;
const REDACTED = "[REDACTED]";

/** Fields the dispatcher understands on top of the path parameters. */
interface RequestParams {
  apiVersion?: string;
  maxresults?: number;
  select?: string;
  filter?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
  body?: unknown;
}

/** Parse a `Retry-After` header that may be delta-seconds or an HTTP date. */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null || value.trim().length === 0) {
    return null;
  }
  const trimmed = value.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - Date.now());
}

/** Expand `{name}` placeholders of a route template from the parameter object. */
function fillPath(template: string, params: object): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => encodePathSegment(values[key] ?? "", key));
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, REDACTED);
    }
    return redactSecrets(text);
  }
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that find the cache cold all await the same refresh
 * promise, so exactly one token request is ever in flight per client. The
 * pending slot is cleared only by the refresh that owns it, so a stale
 * rejection can never release a newer in-flight refresh.
 */
export class TokenManager {
  private readonly provider: TokenProvider | undefined;
  private readonly staticToken: string | undefined;
  private readonly ttlMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private pending: Promise<string> | null = null;
  private refreshes = 0;

  constructor(staticToken?: string, provider?: TokenProvider, ttlMs = 60_000) {
    this.staticToken = staticToken;
    this.provider = provider;
    this.ttlMs = ttlMs;
  }

  /** Number of completed provider invocations (observable for tests). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Drop the cached token so the next call re-runs the provider. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }

  /** Return a valid token, refreshing at most once across concurrent callers. */
  async get(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.staticToken;
    }
    if (this.token !== null && Date.now() < this.expiresAt) {
      return this.token;
    }
    if (this.pending === null) {
      this.pending = this.refresh();
    }
    const inflight = this.pending;
    try {
      return await inflight;
    } finally {
      if (this.pending === inflight) {
        this.pending = null;
      }
    }
  }

  private async refresh(): Promise<string> {
    const provider = this.provider;
    if (provider === undefined) {
      throw new Error("No token provider configured");
    }
    const token = await provider();
    sanitizeHeaderValue(token);
    this.refreshes += 1;
    this.token = token;
    this.expiresAt = Date.now() + this.ttlMs;
    return token;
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
  readonly tokens: TokenManager;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = `${base.origin}${base.pathname}`.replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    const declared: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      declared[assertHeaderName(key)] = sanitizeHeaderValue(value);
    }
    this.headers = declared;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokens = new TokenManager(options.accessToken, options.getAccessToken, options.tokenTtlMs);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertQueryKey(key), assertQueryValue(String(value)));
      }
    }
    return url;
  }

  // Operations & locations ----------------------------------------------------

  /** `GET /providers/Microsoft.Batch/operations` — list available Batch RP operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", `${RP}/operations`, params, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — check a Batch account name. */
  async locationCheckNameAvailability(
    params: LocationParams & { body: CheckNameAvailabilityParameters },
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `${SUB}${RP}/locations/{locationName}/checkNameAvailability`,
      params,
      options
    );
  }

  /** `GET .../locations/{locationName}/quotas` — Batch service quotas for the location. */
  async locationGetQuotas(params: LocationParams, options: RequestOptions = {}): Promise<BatchLocationQuota> {
    return this.request<BatchLocationQuota>("GET", `${SUB}${RP}/locations/{locationName}/quotas`, params, options);
  }

  // Batch accounts ------------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts`. */
  async batchAccountList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>("GET", `${SUB}${RP}/batchAccounts`, params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts`. */
  async batchAccountListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>("GET", ACCT, params, options);
  }

  /** `GET .../batchAccounts/{accountName}` — get one Batch account. */
  async batchAccountGet(params: AccountParams, options: RequestOptions = {}): Promise<BatchAccount> {
    return this.request<BatchAccount>("GET", ACCOUNT, params, options);
  }

  /** `PUT .../batchAccounts/{accountName}` — create a Batch account. */
  async batchAccountCreate(
    params: AccountParams & { body: BatchAccountCreateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>("PUT", ACCOUNT, params, options);
  }

  /** `PATCH .../batchAccounts/{accountName}` — update a Batch account. */
  async batchAccountUpdate(
    params: AccountParams & { body: BatchAccountUpdateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>("PATCH", ACCOUNT, params, options);
  }

  /** `DELETE .../batchAccounts/{accountName}` — delete a Batch account. */
  async batchAccountDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ACCOUNT, params, options);
  }

  /** `POST .../batchAccounts/{accountName}/listKeys` — get the account keys. */
  async batchAccountGetKeys(params: AccountParams, options: RequestOptions = {}): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>("POST", `${ACCOUNT}/listKeys`, params, options);
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys` — regenerate an account key. */
  async batchAccountRegenerateKey(
    params: AccountParams & { body: BatchAccountRegenerateKeyParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>("POST", `${ACCOUNT}/regenerateKeys`, params, options);
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys` — sync auto-storage keys. */
  async batchAccountSynchronizeAutoStorageKeys(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ACCOUNT}/syncAutoStorageKeys`, params, options);
  }

  // Applications --------------------------------------------------------------

  /** `GET .../batchAccounts/{accountName}/applications` — list applications. */
  async applicationList(
    params: AccountParams & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationsResult> {
    return this.request<ListApplicationsResult>("GET", `${ACCOUNT}/applications`, params, options);
  }

  /** `GET .../applications/{applicationName}` — get an application. */
  async applicationGet(params: ApplicationParams, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>("GET", APP, params, options);
  }

  /** `PUT .../applications/{applicationName}` — add an application. */
  async applicationCreate(
    params: ApplicationParams & { body?: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>("PUT", APP, params, options);
  }

  /** `PATCH .../applications/{applicationName}` — update application settings. */
  async applicationUpdate(
    params: ApplicationParams & { body: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>("PATCH", APP, params, options);
  }

  /** `DELETE .../applications/{applicationName}` — delete an application. */
  async applicationDelete(params: ApplicationParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", APP, params, options);
  }

  // Application packages ------------------------------------------------------

  /** `GET .../applications/{applicationName}/versions` — list application packages. */
  async applicationPackageList(
    params: ApplicationParams & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationPackagesResult> {
    return this.request<ListApplicationPackagesResult>("GET", `${APP}/versions`, params, options);
  }

  /** `GET .../versions/{versionName}` — get an application package. */
  async applicationPackageGet(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>("GET", PKG, params, options);
  }

  /** `PUT .../versions/{versionName}` — create an application package record. */
  async applicationPackageCreate(
    params: ApplicationPackageParams & { body?: ApplicationPackage },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>("PUT", PKG, params, options);
  }

  /** `DELETE .../versions/{versionName}` — delete an application package record. */
  async applicationPackageDelete(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", PKG, params, options);
  }

  /** `POST .../versions/{versionName}/activate` — activate an application package. */
  async applicationPackageActivate(
    params: ApplicationPackageParams & { body: ActivateApplicationPackageParameters },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>("POST", `${PKG}/activate`, params, options);
  }

  // Certificates --------------------------------------------------------------

  /** `GET .../batchAccounts/{accountName}/certificates` — list certificates. */
  async certificateListByBatchAccount(
    params: AccountParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListCertificatesResult> {
    return this.request<ListCertificatesResult>("GET", `${ACCOUNT}/certificates`, params, options);
  }

  /** `GET .../certificates/{certificateName}` — get a certificate. */
  async certificateGet(params: CertificateParams, options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>("GET", CERT, params, options);
  }

  /** `PUT .../certificates/{certificateName}` — create a certificate. */
  async certificateCreate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>("PUT", CERT, params, options);
  }

  /** `PATCH .../certificates/{certificateName}` — update a certificate. */
  async certificateUpdate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>("PATCH", CERT, params, options);
  }

  /** `DELETE .../certificates/{certificateName}` — delete a certificate. */
  async certificateDelete(params: CertificateParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CERT, params, options);
  }

  /** `POST .../certificates/{certificateName}/cancelDelete` — cancel a failed deletion. */
  async certificateCancelDeletion(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>("POST", `${CERT}/cancelDelete`, params, options);
  }

  // Pools ---------------------------------------------------------------------

  /** `GET .../batchAccounts/{accountName}/pools` — list pools. */
  async poolListByBatchAccount(
    params: AccountParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListPoolsResult> {
    return this.request<ListPoolsResult>("GET", `${ACCOUNT}/pools`, params, options);
  }

  /** `GET .../pools/{poolName}` — get a pool. */
  async poolGet(params: PoolParams, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("GET", POOL, params, options);
  }

  /** `PUT .../pools/{poolName}` — create a pool. */
  async poolCreate(params: PoolParams & { body: Pool }, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("PUT", POOL, params, options);
  }

  /** `PATCH .../pools/{poolName}` — update a pool. */
  async poolUpdate(params: PoolParams & { body: Pool }, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("PATCH", POOL, params, options);
  }

  /** `DELETE .../pools/{poolName}` — delete a pool. */
  async poolDelete(params: PoolParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", POOL, params, options);
  }

  /** `POST .../pools/{poolName}/disableAutoScale` — disable automatic scaling. */
  async poolDisableAutoScale(params: PoolParams, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("POST", `${POOL}/disableAutoScale`, params, options);
  }

  /** `POST .../pools/{poolName}/stopResize` — stop an ongoing resize operation. */
  async poolStopResize(params: PoolParams, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>("POST", `${POOL}/stopResize`, params, options);
  }

  // Transport -----------------------------------------------------------------

  /** Expand the route template, then perform the request with retries. */
  private async request<T>(
    method: string,
    template: string,
    params: RequestParams,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, {
      "api-version": params.apiVersion ?? this.apiVersion,
      maxresults: params.maxresults,
      "$select": params.select,
      "$filter": params.filter,
    });
    const extraHeaders: Record<string, string | undefined> = {
      "If-Match": params.ifMatch,
      "If-None-Match": params.ifNoneMatch,
    };
    const body = params.body;
    const payload = body === undefined ? undefined : serializeJsonBody(body);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new Error("The operation was aborted");
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          if (value !== undefined) {
            headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        const token = await this.tokens.get();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await readBoundedText(response);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await this.retryDelay(retryAfterMs, attempt, callerSignal);
          continue;
        }
        if (response.status === 401) {
          this.tokens.invalidate();
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          retryAfterMs
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (callerSignal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await this.retryDelay(null, attempt, callerSignal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Exponential backoff honouring a server supplied `Retry-After`, abort-aware. */
  private async retryDelay(
    retryAfterMs: number | null,
    attempt: number,
    signal?: AbortSignal
  ): Promise<void> {
    const backoff = this.baseDelayMs * 2 ** attempt;
    const jitter = Math.floor(Math.random() * Math.max(1, this.baseDelayMs));
    const delay =
      retryAfterMs !== null && retryAfterMs > 0
        ? Math.min(retryAfterMs, this.maxRetryDelayMs)
        : Math.min(backoff + jitter, this.maxRetryDelayMs);
    if (signal === undefined) {
      await sleep(delay);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = (): void => {
        clearTimeout(timer);
        reject(new Error("The operation was aborted"));
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, delay);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }
}

/**
 * Read a response body without buffering an unbounded stream.
 *
 * The declared `Content-Length` is checked first, and a streamed body is
 * accumulated chunk by chunk so an oversized or endless response is rejected
 * as soon as it exceeds {@link MAX_RESPONSE_BYTES}.
 */
async function readBoundedText(response: Response): Promise<string> {
  const declared = Number(response.headers.get("Content-Length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
    throw new Error("Response body exceeds the maximum accepted size");
  }
  const stream = response.body;
  if (stream === null) {
    return "";
  }
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const next = await reader.read();
    if (next.done) {
      break;
    }
    const chunk = next.value;
    total += chunk.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("Response body exceeds the maximum accepted size");
    }
    chunks.push(chunk);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
