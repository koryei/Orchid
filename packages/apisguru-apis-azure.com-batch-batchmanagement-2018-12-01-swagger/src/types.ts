/**
 * Public type surface of the Azure Batch Management SDK.
 * Kept in its own module so the client stays small and tree-shakeable.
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

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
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

/** Envelope accepted by the generic `send` method. */
export interface SendRequest {
  method: string;
  path: string;
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

/** A REST API operation. */
export interface Operation {
  name?: string;
  origin?: string;
  display?: { provider?: string; resource?: string; operation?: string; description?: string };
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
