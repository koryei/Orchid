/**
 * Public TypeScript types for the Azure Service Fabric Resource Provider SDK.
 * Type-only declarations: they are erased at build time.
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

/** Operating system a Service Fabric runtime version targets. */
export type ClusterEnvironment = "Windows" | "Linux";

/** Durability level of a node type. */
export type DurabilityLevel = "Bronze" | "Silver" | "Gold";

/** Reliability level of the cluster. */
export type ReliabilityLevel = "None" | "Bronze" | "Silver" | "Gold" | "Platinum";

/** Upgrade mode of the cluster. */
export type UpgradeMode = "Automatic" | "Manual";

/** Local certificate store name. */
export type StoreName =
  | "AddressBook"
  | "AuthRoot"
  | "CertificateAuthority"
  | "Disallowed"
  | "My"
  | "Root"
  | "TrustedPeople"
  | "TrustedPublisher";

/** Add-on features that can be enabled on a cluster. */
export type AddOnFeatures = "RepairManager" | "DnsService" | "BackupRestoreService" | "ResourceMonitorService";

/** Provisioning state of the cluster resource. */
export type ProvisioningState = "Updating" | "Succeeded" | "Failed" | "Canceled";

/** Current state of the cluster resource. */
export type ClusterState =
  | "WaitingForNodes"
  | "Deploying"
  | "BaselineUpgrade"
  | "UpdatingUserConfiguration"
  | "UpdatingUserCertificate"
  | "UpdatingInfrastructure"
  | "EnforcingClusterVersion"
  | "UpgradeServiceUnreachable"
  | "AutoScale"
  | "Ready";

/** Port range details. */
export interface EndpointRangeDescription {
  readonly endPort: number;
  readonly startPort: number;
}

/** The detail of a Service Fabric runtime version result. */
export interface ClusterVersionDetails {
  readonly codeVersion?: string;
  readonly environment?: ClusterEnvironment;
  readonly supportExpiryUtc?: string;
}

/** The result of the Service Fabric runtime versions. */
export interface ClusterCodeVersionsResult {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ClusterVersionDetails;
  readonly type?: string;
}

/** The list results of the Service Fabric runtime versions. */
export interface ClusterCodeVersionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ClusterCodeVersionsResult[];
}

/** The settings to enable AAD authentication on the cluster. */
export interface AzureActiveDirectory {
  readonly clientApplication?: string;
  readonly clusterApplication?: string;
  readonly tenantId?: string;
}

/** Describes the certificate details. */
export interface CertificateDescription {
  readonly thumbprint: string;
  readonly thumbprintSecondary?: string;
  readonly x509StoreName?: StoreName;
}

/** Describes a server certificate referenced by common name. */
export interface ServerCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
}

/** Describes a list of server certificates referenced by common name. */
export interface ServerCertificateCommonNames {
  readonly commonNames?: readonly ServerCertificateCommonName[];
  readonly x509StoreName?: StoreName;
}

/** Describes the client certificate details using common name. */
export interface ClientCertificateCommonName {
  readonly certificateCommonName: string;
  readonly certificateIssuerThumbprint: string;
  readonly isAdmin: boolean;
}

/** Describes the client certificate details using thumbprint. */
export interface ClientCertificateThumbprint {
  readonly certificateThumbprint: string;
  readonly isAdmin: boolean;
}

/** The storage account information for storing diagnostics logs. */
export interface DiagnosticsStorageAccountConfig {
  readonly blobEndpoint: string;
  readonly protectedAccountKeyName: string;
  readonly protectedAccountKeyName2?: string;
  readonly queueEndpoint: string;
  readonly storageAccountName: string;
  readonly tableEndpoint: string;
}

/** Describes a parameter in the fabric settings of the cluster. */
export interface SettingsParameterDescription {
  readonly name: string;
  readonly value: string;
}

/** Describes a section in the fabric settings of the cluster. */
export interface SettingsSectionDescription {
  readonly name: string;
  readonly parameters: readonly SettingsParameterDescription[];
}

/** Describes a node type in the cluster. */
export interface NodeTypeDescription {
  readonly applicationPorts?: EndpointRangeDescription;
  readonly capacities?: Readonly<Record<string, string>>;
  readonly clientConnectionEndpointPort: number;
  readonly durabilityLevel?: DurabilityLevel;
  readonly ephemeralPorts?: EndpointRangeDescription;
  readonly httpGatewayEndpointPort: number;
  readonly isPrimary: boolean;
  readonly name: string;
  readonly placementProperties?: Readonly<Record<string, string>>;
  readonly reverseProxyEndpointPort?: number;
  readonly vmInstanceCount: number;
}

/** Defines a health policy used to evaluate the health of services of a service type. */
export interface ServiceTypeHealthPolicy {
  readonly maxPercentUnhealthyServices?: number;
}

/** Defines a map of service type health policies. */
export interface ServiceTypeHealthPolicyMap {
  readonly [serviceTypeName: string]: ServiceTypeHealthPolicy;
}

/** Defines a health policy used to evaluate the health of an application. */
export interface ApplicationHealthPolicy {
  readonly defaultServiceTypeHealthPolicy?: ServiceTypeHealthPolicy;
  readonly serviceTypeHealthPolicies?: ServiceTypeHealthPolicyMap;
}

/** Defines a map of application health policies. */
export interface ApplicationHealthPolicyMap {
  readonly [applicationName: string]: ApplicationHealthPolicy;
}

/** Defines a health policy used to evaluate the health of the cluster or a node. */
export interface ClusterHealthPolicy {
  readonly applicationHealthPolicies?: ApplicationHealthPolicyMap;
  readonly maxPercentUnhealthyApplications?: number;
  readonly maxPercentUnhealthyNodes?: number;
}

/** Defines the delta health policy of a service type during upgrade. */
export interface ServiceTypeDeltaHealthPolicy {
  readonly maxPercentDeltaUnhealthyServices?: number;
}

/** Defines a map of service type delta health policies. */
export interface ServiceTypeDeltaHealthPolicyMap {
  readonly [serviceTypeName: string]: ServiceTypeDeltaHealthPolicy;
}

/** Defines the delta health policy of an application during upgrade. */
export interface ApplicationDeltaHealthPolicy {
  readonly defaultServiceTypeDeltaHealthPolicy?: ServiceTypeDeltaHealthPolicy;
  readonly serviceTypeDeltaHealthPolicies?: ServiceTypeDeltaHealthPolicyMap;
}

/** Defines a map of application delta health policies. */
export interface ApplicationDeltaHealthPolicyMap {
  readonly [applicationName: string]: ApplicationDeltaHealthPolicy;
}

/** Describes the delta health policies for the cluster upgrade. */
export interface ClusterUpgradeDeltaHealthPolicy {
  readonly applicationDeltaHealthPolicies?: ApplicationDeltaHealthPolicyMap;
  readonly maxPercentDeltaUnhealthyApplications: number;
  readonly maxPercentDeltaUnhealthyNodes: number;
  readonly maxPercentUpgradeDomainDeltaUnhealthyNodes: number;
}

/** Describes the policy used when upgrading the cluster. */
export interface ClusterUpgradePolicy {
  readonly deltaHealthPolicy?: ClusterUpgradeDeltaHealthPolicy;
  readonly forceRestart?: boolean;
  readonly healthCheckRetryTimeout: string;
  readonly healthCheckStableDuration: string;
  readonly healthCheckWaitDuration: string;
  readonly healthPolicy: ClusterHealthPolicy;
  readonly upgradeDomainTimeout: string;
  readonly upgradeReplicaSetCheckTimeout: string;
  readonly upgradeTimeout: string;
}

/** Azure resource tags. */
export type ResourceTags = Readonly<Record<string, string>>;

/** The resource model definition. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Describes the cluster resource properties. */
export interface ClusterProperties {
  readonly addOnFeatures?: readonly AddOnFeatures[];
  readonly availableClusterVersions?: readonly ClusterVersionDetails[];
  readonly azureActiveDirectory?: AzureActiveDirectory;
  readonly certificate?: CertificateDescription;
  readonly certificateCommonNames?: ServerCertificateCommonNames;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
  readonly clusterEndpoint?: string;
  readonly clusterId?: string;
  readonly clusterState?: ClusterState;
  readonly diagnosticsStorageAccountConfig?: DiagnosticsStorageAccountConfig;
  readonly eventStoreServiceEnabled?: boolean;
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly managementEndpoint: string;
  readonly nodeTypes: readonly NodeTypeDescription[];
  readonly provisioningState?: ProvisioningState;
  readonly reliabilityLevel?: ReliabilityLevel;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly reverseProxyCertificateCommonNames?: ServerCertificateCommonNames;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: UpgradeMode;
  readonly vmImage?: string;
}

/** The cluster resource. */
export interface Cluster extends Resource {
  readonly properties?: ClusterProperties;
}

/** Cluster list results. */
export interface ClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly Cluster[];
}

/** Describes the cluster resource properties that can be updated during PATCH. */
export interface ClusterPropertiesUpdateParameters {
  readonly addOnFeatures?: readonly AddOnFeatures[];
  readonly certificate?: CertificateDescription;
  readonly certificateCommonNames?: ServerCertificateCommonNames;
  readonly clientCertificateCommonNames?: readonly ClientCertificateCommonName[];
  readonly clientCertificateThumbprints?: readonly ClientCertificateThumbprint[];
  readonly clusterCodeVersion?: string;
  readonly eventStoreServiceEnabled?: boolean;
  readonly fabricSettings?: readonly SettingsSectionDescription[];
  readonly nodeTypes?: readonly NodeTypeDescription[];
  readonly reliabilityLevel?: ReliabilityLevel;
  readonly reverseProxyCertificate?: CertificateDescription;
  readonly upgradeDescription?: ClusterUpgradePolicy;
  readonly upgradeMode?: UpgradeMode;
}

/** Cluster update request. */
export interface ClusterUpdateParameters {
  readonly properties?: ClusterPropertiesUpdateParameters;
  readonly tags?: ResourceTags;
}

/** Operation supported by the Service Fabric resource provider. */
export interface AvailableOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Available operation list result. */
export interface OperationResult {
  readonly display?: AvailableOperationDisplay;
  readonly name?: string;
  readonly nextLink?: string;
  readonly origin?: string;
}

/** Describes the result of the request to list resource provider operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationResult[];
}

/** The structure of the error. */
export interface ErrorModelError {
  readonly code?: string;
  readonly message?: string;
}

/** The structure of the error. */
export interface ErrorModel {
  readonly error?: ErrorModelError;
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

/** Path and query parameters shared by every generated operation method. */
export interface OperationParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly clusterName?: string;
  readonly location?: string;
  readonly clusterVersion?: string;
  readonly environment?: ClusterEnvironment;
  readonly apiVersion?: string;
  readonly body?: unknown;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `Clusters_List`. */
export interface ClustersListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the location-scoped cluster version reads. */
export interface ClusterVersionsListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `ClusterVersions_Get`. */
export interface ClusterVersionsGetParams extends ClusterVersionsListParams {
  clusterVersion: string;
}

/** Options accepted by the environment-scoped cluster version reads. */
export interface ClusterVersionsListByEnvironmentParams extends ClusterVersionsListParams {
  environment: ClusterEnvironment;
}

/** Options accepted by `ClusterVersions_GetByEnvironment`. */
export interface ClusterVersionsGetByEnvironmentParams extends ClusterVersionsListByEnvironmentParams {
  clusterVersion: string;
}

/** Options accepted by the cluster resource operations. */
export interface ClusterParams {
  subscriptionId: string;
  resourceGroupName: string;
  clusterName: string;
  apiVersion?: string;
}

/** Options accepted by `Clusters_ListByResourceGroup`. */
export interface ClustersListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `Clusters_Create`. */
export interface ClustersCreateParams extends ClusterParams {
  body: Cluster;
}

/** Options accepted by `Clusters_Update`. */
export interface ClustersUpdateParams extends ClusterParams {
  body: ClusterUpdateParameters;
}

/** Request body accepted by `Clusters_Create`. */
export type ClusterCreateBody = Cluster;

/** Request body accepted by `Clusters_Update`. */
export type ClusterUpdateBody = ClusterUpdateParameters;
