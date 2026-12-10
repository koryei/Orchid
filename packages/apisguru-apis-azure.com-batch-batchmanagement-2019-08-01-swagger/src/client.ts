/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger`).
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

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

  // ---------------------------------------------------------------------------
  // Operations & locations
  // ---------------------------------------------------------------------------

  /** `GET /providers/Microsoft.Batch/operations` — list available Batch RP operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Batch/operations",
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — check a Batch account name. */
  async locationCheckNameAvailability(
    params: LocationParams & { body: CheckNameAvailabilityParameters },
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      this.locationPath(params, "checkNameAvailability"),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../locations/{locationName}/quotas` — Batch service quotas for the location. */
  async locationGetQuotas(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<BatchLocationQuota> {
    return this.request<BatchLocationQuota>(
      "GET",
      this.locationPath(params, "quotas"),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------------------
  // Batch accounts
  // ---------------------------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts`. */
  async batchAccountList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Batch/batchAccounts`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts`. */
  async batchAccountListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      this.groupPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../batchAccounts/{accountName}` — get one Batch account. */
  async batchAccountGet(params: AccountParams, options: RequestOptions = {}): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "GET",
      this.accountPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../batchAccounts/{accountName}` — create a Batch account. */
  async batchAccountCreate(
    params: AccountParams & { body: BatchAccountCreateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "PUT",
      this.accountPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PATCH .../batchAccounts/{accountName}` — update a Batch account. */
  async batchAccountUpdate(
    params: AccountParams & { body: BatchAccountUpdateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "PATCH",
      this.accountPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../batchAccounts/{accountName}` — delete a Batch account. */
  async batchAccountDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.accountPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/listKeys` — get the account keys. */
  async batchAccountGetKeys(params: AccountParams, options: RequestOptions = {}): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys` — regenerate an account key. */
  async batchAccountRegenerateKey(
    params: AccountParams & { body: BatchAccountRegenerateKeyParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${this.accountPath(params)}/regenerateKeys`,
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys` — sync auto-storage keys. */
  async batchAccountSynchronizeAutoStorageKeys(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.accountPath(params)}/syncAutoStorageKeys`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------------------
  // Applications
  // ---------------------------------------------------------------------------

  /** `GET .../batchAccounts/{accountName}/applications` — list applications. */
  async applicationList(
    params: AccountParams & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationsResult> {
    return this.request<ListApplicationsResult>(
      "GET",
      `${this.accountPath(params)}/applications`,
      this.versionQuery(params.apiVersion, { maxresults: params.maxresults }),
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationName}` — get an application. */
  async applicationGet(params: ApplicationParams, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>(
      "GET",
      this.applicationPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../applications/{applicationName}` — add an application. */
  async applicationCreate(
    params: ApplicationParams & { body?: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PUT",
      this.applicationPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PATCH .../applications/{applicationName}` — update application settings. */
  async applicationUpdate(
    params: ApplicationParams & { body: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PATCH",
      this.applicationPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../applications/{applicationName}` — delete an application. */
  async applicationDelete(params: ApplicationParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.applicationPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------------------
  // Application packages
  // ---------------------------------------------------------------------------

  /** `GET .../applications/{applicationName}/versions` — list application packages. */
  async applicationPackageList(
    params: ApplicationParams & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationPackagesResult> {
    return this.request<ListApplicationPackagesResult>(
      "GET",
      `${this.applicationPath(params)}/versions`,
      this.versionQuery(params.apiVersion, { maxresults: params.maxresults }),
      undefined,
      options
    );
  }

  /** `GET .../versions/{versionName}` — get an application package. */
  async applicationPackageGet(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "GET",
      this.packagePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../versions/{versionName}` — create an application package record. */
  async applicationPackageCreate(
    params: ApplicationPackageParams & { body?: ApplicationPackage },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "PUT",
      this.packagePath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../versions/{versionName}` — delete an application package record. */
  async applicationPackageDelete(
    params: ApplicationPackageParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.packagePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../versions/{versionName}/activate` — activate an application package. */
  async applicationPackageActivate(
    params: ApplicationPackageParams & { body: ActivateApplicationPackageParameters },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "POST",
      `${this.packagePath(params)}/activate`,
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  // ---------------------------------------------------------------------------
  // Certificates
  // ---------------------------------------------------------------------------

  /** `GET .../batchAccounts/{accountName}/certificates` — list certificates. */
  async certificateListByBatchAccount(
    params: AccountParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListCertificatesResult> {
    return this.request<ListCertificatesResult>(
      "GET",
      `${this.accountPath(params)}/certificates`,
      this.versionQuery(params.apiVersion, {
        maxresults: params.maxresults,
        "$select": params.select,
        "$filter": params.filter,
      }),
      undefined,
      options
    );
  }

  /** `GET .../certificates/{certificateName}` — get a certificate. */
  async certificateGet(params: CertificateParams, options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>(
      "GET",
      this.certificatePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../certificates/{certificateName}` — create a certificate. */
  async certificateCreate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PUT",
      this.certificatePath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options,
      this.entityHeaders(params)
    );
  }

  /** `PATCH .../certificates/{certificateName}` — update a certificate. */
  async certificateUpdate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PATCH",
      this.certificatePath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options,
      this.entityHeaders(params)
    );
  }

  /** `DELETE .../certificates/{certificateName}` — delete a certificate. */
  async certificateDelete(params: CertificateParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.certificatePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../certificates/{certificateName}/cancelDelete` — cancel a failed deletion. */
  async certificateCancelDeletion(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "POST",
      `${this.certificatePath(params)}/cancelDelete`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------------------
  // Pools
  // ---------------------------------------------------------------------------

  /** `GET .../batchAccounts/{accountName}/pools` — list pools. */
  async poolListByBatchAccount(
    params: AccountParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListPoolsResult> {
    return this.request<ListPoolsResult>(
      "GET",
      `${this.accountPath(params)}/pools`,
      this.versionQuery(params.apiVersion, {
        maxresults: params.maxresults,
        "$select": params.select,
        "$filter": params.filter,
      }),
      undefined,
      options
    );
  }

  /** `GET .../pools/{poolName}` — get a pool. */
  async poolGet(params: PoolParams, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>(
      "GET",
      this.poolPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../pools/{poolName}` — create a pool. */
  async poolCreate(params: PoolParams & { body: Pool }, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>(
      "PUT",
      this.poolPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options,
      this.entityHeaders(params)
    );
  }

  /** `PATCH .../pools/{poolName}` — update a pool. */
  async poolUpdate(params: PoolParams & { body: Pool }, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>(
      "PATCH",
      this.poolPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options,
      this.entityHeaders(params)
    );
  }

  /** `DELETE .../pools/{poolName}` — delete a pool. */
  async poolDelete(params: PoolParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.poolPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../pools/{poolName}/disableAutoScale` — disable automatic scaling. */
  async poolDisableAutoScale(params: PoolParams, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>(
      "POST",
      `${this.poolPath(params)}/disableAutoScale`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../pools/{poolName}/stopResize` — stop an ongoing resize operation. */
  async poolStopResize(params: PoolParams, options: RequestOptions = {}): Promise<Pool> {
    return this.request<Pool>(
      "POST",
      `${this.poolPath(params)}/stopResize`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------------------
  // Path builders
  // ---------------------------------------------------------------------------

  private locationPath(params: LocationParams, suffix: string): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Batch/locations/${encodeSegment(params.locationName, "locationName")}/${suffix}`
    );
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Batch/batchAccounts"
    );
  }

  private accountPath(params: AccountParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.accountName, "accountName")}`;
  }

  private applicationPath(params: ApplicationParams): string {
    return `${this.accountPath(params)}/applications/${encodeSegment(params.applicationName, "applicationName")}`;
  }

  private packagePath(params: ApplicationPackageParams): string {
    return `${this.applicationPath(params)}/versions/${encodeSegment(params.versionName, "versionName")}`;
  }

  private certificatePath(params: CertificateParams): string {
    return `${this.accountPath(params)}/certificates/${encodeSegment(params.certificateName, "certificateName")}`;
  }

  private poolPath(params: PoolParams): string {
    return `${this.accountPath(params)}/pools/${encodeSegment(params.poolName, "poolName")}`;
  }

  private versionQuery(apiVersion?: string, extra?: Record<string, QueryValue>): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion, ...extra };
  }

  private entityHeaders(params: AccountParams): Record<string, string> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    if (params.ifNoneMatch !== undefined) {
      headers["If-None-Match"] = params.ifNoneMatch;
    }
    return headers;
  }

  // ---------------------------------------------------------------------------
  // Transport
  // ---------------------------------------------------------------------------

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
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
