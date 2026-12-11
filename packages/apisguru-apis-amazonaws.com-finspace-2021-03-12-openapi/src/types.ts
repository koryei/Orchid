/**
 * Public types of the Amazon FinSpace SDK.
 *
 * This module is type-only: it emits no runtime code, so importing it from the
 * client never adds bytes to the gzipped bundle.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Shape of one entry of `SDK_ENDPOINTS`. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Supplies fresh headers when the current credentials are rejected. */
export type CredentialRefresher = () => Promise<Record<string, string>>;

/** Configuration for `FinSpaceClient`. */
export interface FinSpaceClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  refreshCredentials?: CredentialRefresher;
  jsonLimits?: Partial<JsonLimits>;
}

/** Size and depth limits applied to untrusted JSON documents. */
export interface JsonLimits {
  /** Maximum number of characters accepted. */
  readonly maxBytes: number;
  /** Maximum nesting depth accepted. */
  readonly maxDepth: number;
}

/** Identifier for a FinSpace environment (1-26 characters). */
export type EnvironmentId = string;
/** Identifier for a kdb environment (1-32 characters). */
export type KxEnvironmentId = string;
/** Name of a kdb database. */
export type DatabaseName = string;
/** Name of a kdb cluster. */
export type ClusterName = string;
/** Name of a kdb user. */
export type UserName = string;
/** Identifier of a changeset. */
export type ChangesetId = string;
/** Idempotency token. */
export type ClientToken = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Page size, 0-100. */
export type ResultLimit = number;
/** Milliseconds since the UTC epoch. */
export type Timestamp = string;

/** Authentication mode of an environment. */
export type FederationMode = "FEDERATED" | "LOCAL";
/** Kind of kdb cluster. */
export type KxClusterType = "HDB" | "RDB" | "GATEWAY";
/** Availability-zone assignment mode of a cluster. */
export type KxAzMode = "SINGLE" | "MULTI";
/** Type of change request applied to a database. */
export type ChangeType = "PUT" | "DELETE";

/** Lifecycle status of a kdb environment. */
export type EnvironmentStatus =
  | "CREATE_REQUESTED"
  | "CREATING"
  | "CREATED"
  | "DELETE_REQUESTED"
  | "DELETING"
  | "DELETED"
  | "FAILED_CREATION"
  | "RETRY_DELETION"
  | "FAILED_DELETION"
  | "UPDATE_NETWORK_REQUESTED"
  | "UPDATING_NETWORK"
  | "FAILED_UPDATING_NETWORK"
  | "SUSPENDED";

/** Status of the transit gateway attachment. */
export type NetworkStatus =
  | "NONE"
  | "UPDATE_REQUESTED"
  | "UPDATING"
  | "FAILED_UPDATE"
  | "SUCCESSFULLY_UPDATED";

/** SAML federation configuration. */
export interface FederationParameters {
  samlMetadataDocument?: string;
  samlMetadataURL?: string;
  applicationCallBackURL?: string;
  federationURN?: string;
  federationProviderName?: string;
  attributeMap?: Record<string, string>;
}

/** Superuser contact details. */
export interface SuperuserParameters {
  emailAddress?: string;
  firstName?: string;
  lastName?: string;
}

/** FinSpace environment record. */
export interface Environment {
  name?: string;
  environmentId?: EnvironmentId;
  awsAccountId?: string;
  status?: EnvironmentStatus;
  environmentUrl?: string;
  description?: string;
  environmentArn?: string;
  sageMakerStudioDomainUrl?: string;
  kmsKeyId?: string;
  dedicatedServiceAccountId?: string;
  federationMode?: FederationMode;
  federationParameters?: FederationParameters;
}

/** Request body of CreateEnvironment. */
export interface CreateEnvironmentRequest {
  name: string;
  description?: string;
  kmsKeyId?: string;
  tags?: TagMap;
  federationMode?: FederationMode;
  federationParameters?: FederationParameters;
  superuserParameters?: SuperuserParameters;
  dataBundles?: string[];
}

/** Response of CreateEnvironment. */
export interface CreateEnvironmentResponse {
  environmentId?: EnvironmentId;
  environmentArn?: string;
  environmentUrl?: string;
}

/** Response of ListEnvironments. */
export interface ListEnvironmentsResponse {
  environments?: Environment[];
  nextToken?: PaginationToken;
}

/** Response of GetEnvironment and UpdateEnvironment. */
export interface EnvironmentResponse {
  environment?: Environment;
}

/** Request body of UpdateEnvironment. */
export interface UpdateEnvironmentRequest {
  name?: string;
  description?: string;
  federationMode?: FederationMode;
  federationParameters?: FederationParameters;
}

/** One change applied to a database by a changeset. */
export interface ChangeRequest {
  changeType: ChangeType;
  s3Path?: string;
  dbPath: string;
}

/** Changeset error details. */
export interface ErrorInfo {
  errorMessage?: string;
  errorType?: string;
}

/** Changeset record. */
export interface KxChangeset {
  changesetId?: ChangesetId;
  databaseName?: DatabaseName;
  environmentId?: KxEnvironmentId;
  changeRequests?: ChangeRequest[];
  createdTimestamp?: string;
  activeFromTimestamp?: string;
  lastModifiedTimestamp?: string;
  status?: string;
  errorInfo?: ErrorInfo;
}

/** Response of CreateKxChangeset. */
export interface KxChangesetResponse {
  changesetId?: ChangesetId;
  databaseName?: DatabaseName;
  environmentId?: KxEnvironmentId;
  changeRequests?: ChangeRequest[];
  createdTimestamp?: string;
  lastModifiedTimestamp?: string;
  activeFromTimestamp?: string;
  status?: string;
  errorInfo?: ErrorInfo;
}

/** Response of ListKxChangesets. */
export interface ListKxChangesetsResponse {
  kxChangesets?: KxChangeset[];
  nextToken?: PaginationToken;
}

/** Database configuration mounted on a cluster. */
export interface KxDatabaseConfiguration {
  databaseName: DatabaseName;
  cacheConfigurations?: KxDatabaseCacheConfiguration[];
  changesetId?: ChangesetId;
}

/** Disk cache configuration of a database path. */
export interface KxDatabaseCacheConfiguration {
  cacheType: string;
  dbPaths: string[];
}

/** Cache storage attached to a cluster. */
export interface KxCacheStorageConfiguration {
  type: string;
  size: number;
}

/** Autoscaling configuration of a cluster. */
export interface AutoScalingConfiguration {
  minNodeCount?: number;
  maxNodeCount?: number;
  autoScalingMetric?: string;
  metricTarget?: number;
  scaleInCooldownSeconds?: number;
  scaleOutCooldownSeconds?: number;
}

/** Hardware configuration of a cluster. */
export interface CapacityConfiguration {
  nodeType?: string;
  nodeCount?: number;
}

/** VPC endpoint configuration of a cluster. */
export interface VpcConfiguration {
  vpcId?: string;
  securityGroupIds?: string[];
  subnetIds?: string[];
  ipAddressType?: string;
}

/** Customer code bundle of a cluster. */
export interface CodeConfiguration {
  s3Bucket?: string;
  s3Key?: string;
  s3ObjectVersion?: string;
}

/** Key/value pair passed to the cluster command line. */
export interface KxCommandLineArgument {
  key?: string;
  value?: string;
}

/** Savedown storage configuration of a cluster. */
export interface KxSavedownStorageConfiguration {
  type: string;
  size: number;
}

/** Request body of CreateKxCluster. */
export interface CreateKxClusterRequest {
  clientToken?: ClientToken;
  clusterName: ClusterName;
  clusterType: KxClusterType;
  databases?: KxDatabaseConfiguration[];
  cacheStorageConfigurations?: KxCacheStorageConfiguration[];
  autoScalingConfiguration?: AutoScalingConfiguration;
  clusterDescription?: string;
  capacityConfiguration?: CapacityConfiguration;
  releaseLabel: string;
  vpcConfiguration?: VpcConfiguration;
  initializationScript?: string;
  commandLineArguments?: KxCommandLineArgument[];
  code?: CodeConfiguration;
  executionRole?: string;
  savedownStorageConfiguration?: KxSavedownStorageConfiguration;
  azMode: KxAzMode;
  availabilityZoneId?: string;
  tags?: TagMap;
}

/** Cluster record returned by list operations. */
export interface KxCluster {
  status?: string;
  statusReason?: string;
  clusterName?: ClusterName;
  clusterType?: KxClusterType;
  clusterDescription?: string;
  releaseLabel?: string;
  initializationScript?: string;
  executionRole?: string;
  azMode?: KxAzMode;
  availabilityZoneId?: string;
  lastModifiedTimestamp?: string;
  createdTimestamp?: string;
}

/** Response of CreateKxCluster and GetKxCluster. */
export interface KxClusterResponse {
  environmentId?: KxEnvironmentId;
  status?: string;
  statusReason?: string;
  clusterName?: ClusterName;
  clusterType?: KxClusterType;
  databases?: KxDatabaseConfiguration[];
  cacheStorageConfigurations?: KxCacheStorageConfiguration[];
  autoScalingConfiguration?: AutoScalingConfiguration;
  clusterDescription?: string;
  capacityConfiguration?: CapacityConfiguration;
  releaseLabel?: string;
  vpcConfiguration?: VpcConfiguration;
  initializationScript?: string;
  commandLineArguments?: KxCommandLineArgument[];
  code?: CodeConfiguration;
  executionRole?: string;
  lastModifiedTimestamp?: string;
  savedownStorageConfiguration?: KxSavedownStorageConfiguration;
  azMode?: KxAzMode;
  availabilityZoneId?: string;
  createdTimestamp?: string;
}

/** Response of ListKxClusters. */
export interface ListKxClustersResponse {
  kxClusterSummaries?: KxCluster[];
  nextToken?: PaginationToken;
}

/** Request body of CreateKxDatabase. */
export interface CreateKxDatabaseRequest {
  databaseName: DatabaseName;
  description?: string;
  tags?: TagMap;
  clientToken: ClientToken;
}

/** Response of CreateKxDatabase, GetKxDatabase and UpdateKxDatabase. */
export interface KxDatabaseResponse {
  databaseName?: DatabaseName;
  databaseArn?: string;
  environmentId?: KxEnvironmentId;
  description?: string;
  createdTimestamp?: string;
  lastModifiedTimestamp?: string;
  lastCompletedChangesetId?: ChangesetId;
  numBytes?: number;
  numChangesets?: number;
  numFiles?: number;
}

/** Database list entry. */
export interface KxDatabaseListEntry {
  databaseName?: DatabaseName;
  createdTimestamp?: string;
  lastModifiedTimestamp?: string;
}

/** Response of ListKxDatabases. */
export interface ListKxDatabasesResponse {
  kxDatabases?: KxDatabaseListEntry[];
  nextToken?: PaginationToken;
}

/** Request body of CreateKxEnvironment. */
export interface CreateKxEnvironmentRequest {
  name: string;
  description?: string;
  kmsKeyId: string;
  tags?: TagMap;
  clientToken?: ClientToken;
}

/** kdb environment record. */
export interface KxEnvironment {
  name?: string;
  environmentId?: KxEnvironmentId;
  awsAccountId?: string;
  status?: EnvironmentStatus;
  tgwStatus?: NetworkStatus;
  dnsStatus?: NetworkStatus;
  errorMessage?: string;
  description?: string;
  environmentArn?: string;
  kmsKeyId?: string;
  dedicatedServiceAccountId?: string;
  transitGatewayConfiguration?: TransitGatewayConfiguration;
  customDNSConfiguration?: CustomDNSServer[];
  creationTimestamp?: string;
  updateTimestamp?: string;
  availabilityZoneIds?: string[];
  certificateAuthorityArn?: string;
}

/** Response of CreateKxEnvironment, GetKxEnvironment, UpdateKxEnvironment and UpdateKxEnvironmentNetwork. */
export interface KxEnvironmentResponse {
  name?: string;
  environmentId?: KxEnvironmentId;
  awsAccountId?: string;
  status?: EnvironmentStatus;
  tgwStatus?: NetworkStatus;
  dnsStatus?: NetworkStatus;
  errorMessage?: string;
  description?: string;
  environmentArn?: string;
  kmsKeyId?: string;
  dedicatedServiceAccountId?: string;
  transitGatewayConfiguration?: TransitGatewayConfiguration;
  customDNSConfiguration?: CustomDNSServer[];
  creationTimestamp?: string;
  updateTimestamp?: string;
  availabilityZoneIds?: string[];
}

/** Response of ListKxEnvironments. */
export interface ListKxEnvironmentsResponse {
  environments?: KxEnvironment[];
  nextToken?: PaginationToken;
}

/** Request body of UpdateKxEnvironment. */
export interface UpdateKxEnvironmentRequest {
  name?: string;
  description?: string;
  clientToken?: ClientToken;
}

/** Transit gateway attachment configuration. */
export interface TransitGatewayConfiguration {
  transitGatewayID: string;
  routableCIDRSpace: string;
}

/** DNS server used by Route 53 outbound resolvers. */
export interface CustomDNSServer {
  customDNSServerName: string;
  customDNSServerIP: string;
}

/** Request body of UpdateKxEnvironmentNetwork. */
export interface UpdateKxEnvironmentNetworkRequest {
  transitGatewayConfiguration?: TransitGatewayConfiguration;
  customDNSConfiguration?: CustomDNSServer[];
  clientToken?: ClientToken;
}

/** Request body of CreateKxUser. */
export interface CreateKxUserRequest {
  userName: UserName;
  iamRole: string;
  tags?: TagMap;
  clientToken?: ClientToken;
}

/** kdb user record. */
export interface KxUser {
  userArn?: string;
  userName?: UserName;
  iamRole?: string;
  createTimestamp?: string;
  updateTimestamp?: string;
}

/** Response of CreateKxUser, GetKxUser and UpdateKxUser. */
export interface KxUserResponse {
  userName?: UserName;
  userArn?: string;
  environmentId?: KxEnvironmentId;
  iamRole?: string;
}

/** Response of ListKxUsers. */
export interface ListKxUsersResponse {
  users?: KxUser[];
  nextToken?: PaginationToken;
}

/** Request body of UpdateKxUser. */
export interface UpdateKxUserRequest {
  iamRole: string;
  clientToken?: ClientToken;
}

/** Node record of a cluster. */
export interface KxNode {
  nodeId?: string;
  availabilityZoneId?: string;
  launchTime?: string;
}

/** Response of ListKxClusterNodes. */
export interface ListKxClusterNodesResponse {
  nodes?: KxNode[];
  nextToken?: PaginationToken;
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse {
  tags?: TagMap;
}

/** Request body of TagResource. */
export interface TagResourceRequest {
  tags: TagMap;
}

/** Request body of UpdateKxClusterDatabases. */
export interface UpdateKxClusterDatabasesRequest {
  clientToken?: ClientToken;
  databases: KxDatabaseConfiguration[];
}

/** Response of GetKxConnectionString. */
export interface GetKxConnectionStringResponse {
  signedConnectionString?: string;
}
