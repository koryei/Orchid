/**
 * Zero-dependency TypeScript SDK for Amazon Managed Streaming for Apache Kafka
 * (API version 2018-11-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document is implemented and
 * published through {@link SDK_ENDPOINTS}.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** One query string value; arrays expand into repeated parameters. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/** Query string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Values substituted into the `{name}` placeholders of a path template. */
export type PathParams = Record<string, string | number | boolean>;

/** Query parameters accepted by the paginated list operations. */
export interface ListQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Configuration for {@link KafkaClient}. */
export interface KafkaClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
}

/** Error raised for every non-2xx response. */
export class KafkaApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "KafkaApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://kafka.${DEFAULT_REGION}.amazonaws.com`;

/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Map of tag keys to tag values. */
export type Tags = Record<string, string>;

/** Lifecycle state of an MSK cluster. */
export type ClusterState =
  | "ACTIVE"
  | "CREATING"
  | "DELETING"
  | "FAILED"
  | "HEALING"
  | "MAINTENANCE"
  | "REBOOTING_BROKER"
  | "UPDATING";

/** Cluster flavour: fully managed provisioned or serverless. */
export type ClusterType = "PROVISIONED" | "SERVERLESS";

/** Storage tier mode of the broker volumes. */
export type StorageMode = "LOCAL" | "TIERED";

/** Monitoring level for CloudWatch metrics. */
export type EnhancedMonitoring =
  | "DEFAULT"
  | "PER_BROKER"
  | "PER_TOPIC_PER_BROKER"
  | "PER_TOPIC_PER_PARTITION";

/** State of an MSK configuration. */
export type ConfigurationState = "ACTIVE" | "DELETING" | "DELETE_FAILED";

/** State of a VPC connection. */
export type VpcConnectionState =
  | "CREATING"
  | "AVAILABLE"
  | "INACTIVE"
  | "DEACTIVATING"
  | "DELETING"
  | "FAILED"
  | "REJECTED"
  | "REJECTING";

/** Kind of node in an MSK cluster. */
export type NodeType = "BROKER";

/** Whether an Apache Kafka version can still be used. */
export type KafkaVersionStatus = "ACTIVE" | "DEPRECATED";

/** Encryption setting for client-broker traffic. */
export type ClientBroker = "TLS" | "TLS_PLAINTEXT" | "PLAINTEXT";

/** Details for SASL/SCRAM client authentication. */
export interface Scram {
  Enabled?: boolean;
}

/** Details for IAM access control. */
export interface Iam {
  Enabled?: boolean;
}

/** Details for client authentication using SASL. */
export interface Sasl {
  Scram?: Scram;
  Iam?: Iam;
}

/** Details for client authentication using TLS. */
export interface Tls {
  CertificateAuthorityArnList?: string[];
  Enabled?: boolean;
}

/** Contains information about unauthenticated traffic to the cluster. */
export interface Unauthenticated {
  Enabled?: boolean;
}

/** Includes all client authentication information. */
export interface ClientAuthentication {
  Sasl?: Sasl;
  Tls?: Tls;
  Unauthenticated?: Unauthenticated;
}

/** Includes all client authentication information for VPC connectivity. */
export interface VpcConnectivityClientAuthentication {
  Sasl?: VpcConnectivitySasl;
  Tls?: VpcConnectivityTls;
}

/** Details for SASL client authentication for VPC connectivity. */
export interface VpcConnectivitySasl {
  Scram?: VpcConnectivityScram;
  Iam?: VpcConnectivityIam;
}

/** Details for TLS client authentication for VPC connectivity. */
export interface VpcConnectivityTls {
  Enabled?: boolean;
}

/** Details for SASL/SCRAM client authentication for VPC connectivity. */
export interface VpcConnectivityScram {
  Enabled?: boolean;
}

/** Details for IAM access control for VPC connectivity. */
export interface VpcConnectivityIam {
  Enabled?: boolean;
}

/** Includes all client authentication information for serverless clusters. */
export interface ServerlessClientAuthentication {
  Sasl?: ServerlessSasl;
}

/** Details for client authentication using SASL on serverless clusters. */
export interface ServerlessSasl {
  Iam?: Iam;
}

/** Public access control for brokers. */
export interface PublicAccess {
  Type?: string;
}

/** VPC connectivity access control for brokers. */
export interface VpcConnectivity {
  ClientAuthentication?: VpcConnectivityClientAuthentication;
}

/** Information about the broker access configuration. */
export interface ConnectivityInfo {
  PublicAccess?: PublicAccess;
  VpcConnectivity?: VpcConnectivity;
}

/** The data-volume encryption details. */
export interface EncryptionAtRest {
  DataVolumeKMSKeyId: string;
}

/** The settings for encrypting data in transit. */
export interface EncryptionInTransit {
  ClientBroker?: ClientBroker;
  InCluster?: boolean;
}

/** Includes encryption-related information for the cluster. */
export interface EncryptionInfo {
  EncryptionAtRest?: EncryptionAtRest;
  EncryptionInTransit?: EncryptionInTransit;
}

/** Indicates whether the JMX Exporter is enabled. */
export interface JmxExporterInfo {
  EnabledInBroker: boolean;
}

/** Indicates whether the Node Exporter is enabled. */
export interface NodeExporterInfo {
  EnabledInBroker: boolean;
}

/** Prometheus settings. */
export interface PrometheusInfo {
  JmxExporter?: JmxExporterInfo;
  NodeExporter?: NodeExporterInfo;
}

/** JMX and Node monitoring for the MSK cluster. */
export interface OpenMonitoringInfo {
  Prometheus: PrometheusInfo;
}

/** Indicates whether the JMX Exporter is running. */
export interface JmxExporter {
  EnabledInBroker: boolean;
}

/** Indicates whether the Node Exporter is running. */
export interface NodeExporter {
  EnabledInBroker: boolean;
}

/** Prometheus export settings of a running cluster. */
export interface Prometheus {
  JmxExporter?: JmxExporter;
  NodeExporter?: NodeExporter;
}

/** JMX and Node monitoring of a running MSK cluster. */
export interface OpenMonitoring {
  Prometheus: Prometheus;
}

/** CloudWatch Logs destination for broker logs. */
export interface CloudWatchLogs {
  Enabled: boolean;
  LogGroup?: string;
}

/** Firehose destination for broker logs. */
export interface Firehose {
  DeliveryStream?: string;
  Enabled: boolean;
}

/** S3 destination for broker logs. */
export interface S3 {
  Bucket?: string;
  Enabled: boolean;
  Prefix?: string;
}

/** Broker log destinations. */
export interface BrokerLogs {
  CloudWatchLogs?: CloudWatchLogs;
  Firehose?: Firehose;
  S3?: S3;
}

/** Log delivery information for a cluster. */
export interface LoggingInfo {
  BrokerLogs: BrokerLogs;
}

/** Contains information about provisioned throughput for EBS volumes. */
export interface ProvisionedThroughput {
  Enabled?: boolean;
  VolumeThroughput?: number;
}

/** EBS volume information of the brokers. */
export interface EBSStorageInfo {
  ProvisionedThroughput?: ProvisionedThroughput;
  VolumeSize?: number;
}

/** Contains information about storage volumes attached to MSK broker nodes. */
export interface StorageInfo {
  EbsStorageInfo?: EBSStorageInfo;
}

/** Describes the setup to be used for Apache Kafka broker nodes in a cluster. */
export interface BrokerNodeGroupInfo {
  BrokerAZDistribution?: "DEFAULT";
  ClientSubnets: string[];
  InstanceType: string;
  SecurityGroups?: string[];
  StorageInfo?: StorageInfo;
  ConnectivityInfo?: ConnectivityInfo;
  ZoneIds?: string[];
}

/** Specifies the configuration to use for the brokers. */
export interface ConfigurationInfo {
  Arn: string;
  Revision: number;
}

/** Describes a configuration revision. */
export interface ConfigurationRevision {
  CreationTime: Timestamp;
  Description?: string;
  Revision: number;
}

/** Represents an MSK configuration. */
export interface Configuration {
  Arn: string;
  CreationTime: Timestamp;
  Description: string;
  KafkaVersions: string[];
  LatestRevision: ConfigurationRevision;
  Name: string;
  State: ConfigurationState;
}

/** Information about the current software installed on the cluster. */
export interface BrokerSoftwareInfo {
  ConfigurationArn?: string;
  ConfigurationRevision?: number;
  KafkaVersion?: string;
}

/** Information about a broker node. */
export interface BrokerNodeInfo {
  AttachedENIId?: string;
  BrokerId?: number;
  ClientSubnet?: string;
  ClientVpcIpAddress?: string;
  CurrentBrokerSoftwareInfo?: BrokerSoftwareInfo;
  Endpoints?: string[];
}

/** Zookeeper node information. */
export interface ZookeeperNodeInfo {
  AttachedENIId?: string;
  ClientVpcIpAddress?: string;
  Endpoints?: string[];
  ZookeeperId?: number;
  ZookeeperVersion?: string;
}

/** The node information object. */
export interface NodeInfo {
  AddedToClusterTime?: string;
  BrokerNodeInfo?: BrokerNodeInfo;
  InstanceType?: string;
  NodeARN?: string;
  NodeType?: NodeType;
  ZookeeperNodeInfo?: ZookeeperNodeInfo;
}

/** State information about the cluster. */
export interface StateInfo {
  Code?: string;
  Message?: string;
}

/** Returns information about an error state of the cluster. */
export interface ErrorInfo {
  ErrorCode?: string;
  ErrorString?: string;
}

/** Step taken during a cluster operation. */
export interface ClusterOperationStepInfo {
  StepStatus?: string;
}

/** One step of a cluster operation. */
export interface ClusterOperationStep {
  StepInfo?: ClusterOperationStepInfo;
  StepName?: string;
}

/** Description of the requester that calls the API operation. */
export interface UserIdentity {
  Type?: "AWSACCOUNT" | "AWSSERVICE";
  PrincipalId?: string;
}

/** Information about cluster attributes that can be updated via update APIs. */
export interface MutableClusterInfo {
  BrokerEBSVolumeInfo?: BrokerEBSVolumeInfo[];
  ConfigurationInfo?: ConfigurationInfo;
  NumberOfBrokerNodes?: number;
  EnhancedMonitoring?: EnhancedMonitoring;
  OpenMonitoring?: OpenMonitoring;
  KafkaVersion?: string;
  LoggingInfo?: LoggingInfo;
  InstanceType?: string;
  ClientAuthentication?: ClientAuthentication;
  EncryptionInfo?: EncryptionInfo;
  ConnectivityInfo?: ConnectivityInfo;
  StorageMode?: StorageMode;
}

/** EBS volume upgrade information for one broker. */
export interface BrokerEBSVolumeInfo {
  KafkaBrokerNodeId: string;
  ProvisionedThroughput?: ProvisionedThroughput;
  VolumeSizeGB?: number;
}

/** Description of a VPC connection attached to a cluster operation. */
export interface VpcConnectionInfo {
  VpcConnectionArn?: string;
  Owner?: string;
  UserIdentity?: UserIdentity;
  CreationTime?: Timestamp;
}

/** Returns information about a cluster operation. */
export interface ClusterOperationInfo {
  ClientRequestId?: string;
  ClusterArn?: string;
  CreationTime?: Timestamp;
  EndTime?: Timestamp;
  ErrorInfo?: ErrorInfo;
  OperationArn?: string;
  OperationState?: string;
  OperationSteps?: ClusterOperationStep[];
  OperationType?: string;
  SourceClusterInfo?: MutableClusterInfo;
  TargetClusterInfo?: MutableClusterInfo;
  VpcConnectionInfo?: VpcConnectionInfo;
}

/** Description of the VPC connection for serverless cluster operations. */
export interface VpcConnectionInfoServerless {
  CreationTime?: Timestamp;
  Owner?: string;
  UserIdentity?: UserIdentity;
  VpcConnectionArn?: string;
}

/** Returns information about a provisioned cluster operation. */
export interface ClusterOperationV2Provisioned {
  OperationSteps?: ClusterOperationStep[];
  SourceClusterInfo?: MutableClusterInfo;
  TargetClusterInfo?: MutableClusterInfo;
  VpcConnectionInfo?: VpcConnectionInfo;
}

/** Returns information about a serverless cluster operation. */
export interface ClusterOperationV2Serverless {
  VpcConnectionInfo?: VpcConnectionInfoServerless;
}

/** Returns information about a cluster operation (v2 API). */
export interface ClusterOperationV2 {
  ClusterArn?: string;
  ClusterType?: ClusterType;
  StartTime?: Timestamp;
  EndTime?: Timestamp;
  ErrorInfo?: ErrorInfo;
  OperationArn?: string;
  OperationState?: string;
  OperationType?: string;
  Provisioned?: ClusterOperationV2Provisioned;
  Serverless?: ClusterOperationV2Serverless;
}

/** Summary of a cluster operation (v2 API). */
export interface ClusterOperationV2Summary {
  ClusterArn?: string;
  ClusterType?: ClusterType;
  StartTime?: Timestamp;
  EndTime?: Timestamp;
  OperationArn?: string;
  OperationState?: string;
  OperationType?: string;
}

/** Client VPC connection object. */
export interface ClientVpcConnection {
  Authentication?: string;
  CreationTime?: Timestamp;
  State?: VpcConnectionState;
  VpcConnectionArn: string;
  Owner?: string;
}

/** VPC connection object. */
export interface VpcConnection {
  VpcConnectionArn: string;
  TargetClusterArn: string;
  CreationTime?: Timestamp;
  Authentication?: string;
  VpcId?: string;
  State?: VpcConnectionState;
}

/** Source Apache Kafka versions and compatible target versions. */
export interface CompatibleKafkaVersion {
  SourceVersion?: string;
  TargetVersions?: string[];
}

/** An Apache Kafka version with its lifecycle status. */
export interface KafkaVersion {
  Version?: string;
  Status?: KafkaVersionStatus;
}

/** Error info for a scram secret associate/disassociate failure. */
export interface UnprocessedScramSecret {
  ErrorCode?: string;
  ErrorMessage?: string;
  SecretArn?: string;
}

/** Information about a VPC configuration of a serverless cluster. */
export interface VpcConfig {
  SubnetIds: string[];
  SecurityGroupIds?: string[];
}

/** Provisioned cluster request payload. */
export interface ProvisionedRequest {
  BrokerNodeGroupInfo: BrokerNodeGroupInfo;
  ClientAuthentication?: ClientAuthentication;
  ConfigurationInfo?: ConfigurationInfo;
  EncryptionInfo?: EncryptionInfo;
  EnhancedMonitoring?: EnhancedMonitoring;
  OpenMonitoring?: OpenMonitoringInfo;
  KafkaVersion: string;
  LoggingInfo?: LoggingInfo;
  NumberOfBrokerNodes: number;
  StorageMode?: StorageMode;
}

/** Serverless cluster request payload. */
export interface ServerlessRequest {
  VpcConfigs: VpcConfig[];
  ClientAuthentication?: ServerlessClientAuthentication;
}

/** Information about a provisioned cluster. */
export interface Provisioned {
  BrokerNodeGroupInfo: BrokerNodeGroupInfo;
  CurrentBrokerSoftwareInfo?: BrokerSoftwareInfo;
  ClientAuthentication?: ClientAuthentication;
  EncryptionInfo?: EncryptionInfo;
  EnhancedMonitoring?: EnhancedMonitoring;
  OpenMonitoring?: OpenMonitoringInfo;
  LoggingInfo?: LoggingInfo;
  NumberOfBrokerNodes: number;
  ZookeeperConnectString?: string;
  ZookeeperConnectStringTls?: string;
  StorageMode?: StorageMode;
}

/** Information about a serverless cluster. */
export interface Serverless {
  VpcConfigs: VpcConfig[];
  ClientAuthentication?: ServerlessClientAuthentication;
}

/** Returns information about a cluster (v2 API). */
export interface Cluster {
  ActiveOperationArn?: string;
  ClusterType?: ClusterType;
  ClusterArn?: string;
  ClusterName?: string;
  CreationTime?: Timestamp;
  CurrentVersion?: string;
  State?: ClusterState;
  StateInfo?: StateInfo;
  Tags?: Tags;
  Provisioned?: Provisioned;
  Serverless?: Serverless;
}

/** Returns information about a cluster (v1 API). */
export interface ClusterInfo {
  ActiveOperationArn?: string;
  BrokerNodeGroupInfo?: BrokerNodeGroupInfo;
  ClientAuthentication?: ClientAuthentication;
  ClusterArn?: string;
  ClusterName?: string;
  CreationTime?: Timestamp;
  CurrentBrokerSoftwareInfo?: BrokerSoftwareInfo;
  CurrentVersion?: string;
  EncryptionInfo?: EncryptionInfo;
  EnhancedMonitoring?: EnhancedMonitoring;
  OpenMonitoring?: OpenMonitoring;
  LoggingInfo?: LoggingInfo;
  NumberOfBrokerNodes?: number;
  State?: ClusterState;
  StateInfo?: StateInfo;
  Tags?: Tags;
  ZookeeperConnectString?: string;
  ZookeeperConnectStringTls?: string;
  StorageMode?: StorageMode;
}

/** Request body of BatchAssociateScramSecret. */
export interface BatchAssociateScramSecretInput extends JsonObject {
  secretArnList: string[];
}

/** Request body of BatchDisassociateScramSecret. */
export interface BatchDisassociateScramSecretInput extends JsonObject {
  secretArnList: string[];
}

/** Response of BatchAssociateScramSecret. */
export interface BatchAssociateScramSecretOutput extends JsonObject {
  ClusterArn?: string;
  UnprocessedScramSecrets?: UnprocessedScramSecret[];
}

/** Response of BatchDisassociateScramSecret. */
export interface BatchDisassociateScramSecretOutput extends JsonObject {
  ClusterArn?: string;
  UnprocessedScramSecrets?: UnprocessedScramSecret[];
}

/** Request body of CreateCluster. */
export interface CreateClusterInput extends JsonObject {
  brokerNodeGroupInfo: BrokerNodeGroupInfo;
  clientAuthentication?: ClientAuthentication;
  clusterName: string;
  configurationInfo?: ConfigurationInfo;
  encryptionInfo?: EncryptionInfo;
  enhancedMonitoring?: EnhancedMonitoring;
  openMonitoring?: OpenMonitoringInfo;
  kafkaVersion: string;
  loggingInfo?: LoggingInfo;
  numberOfBrokerNodes: number;
  tags?: Tags;
  storageMode?: StorageMode;
}

/** Response of CreateCluster. */
export interface CreateClusterOutput extends JsonObject {
  ClusterArn?: string;
  ClusterName?: string;
  State?: ClusterState;
}

/** Request body of CreateClusterV2. */
export interface CreateClusterV2Input extends JsonObject {
  clusterName: string;
  tags?: Tags;
  provisioned?: ProvisionedRequest;
  serverless?: ServerlessRequest;
}

/** Response of CreateClusterV2. */
export interface CreateClusterV2Output extends JsonObject {
  ClusterArn?: string;
  ClusterName?: string;
  State?: ClusterState;
  ClusterType?: ClusterType;
}

/** Request body of CreateConfiguration. */
export interface CreateConfigurationInput extends JsonObject {
  description?: string;
  kafkaVersions?: string[];
  name: string;
  serverProperties: string;
}

/** Response of CreateConfiguration. */
export interface CreateConfigurationOutput extends JsonObject {
  Arn?: string;
  CreationTime?: Timestamp;
  LatestRevision?: ConfigurationRevision;
  Name?: string;
  State?: ConfigurationState;
}

/** Request body of UpdateConfiguration. */
export interface UpdateConfigurationInput extends JsonObject {
  description?: string;
  serverProperties: string;
}

/** Response of UpdateConfiguration. */
export interface UpdateConfigurationOutput extends JsonObject {
  Arn?: string;
  LatestRevision?: ConfigurationRevision;
}

/** Request body of CreateVpcConnection. */
export interface CreateVpcConnectionInput extends JsonObject {
  targetClusterArn: string;
  authentication: string;
  vpcId: string;
  clientSubnets: string[];
  securityGroups: string[];
  tags?: Tags;
}

/** Response of CreateVpcConnection. */
export interface CreateVpcConnectionOutput extends JsonObject {
  VpcConnectionArn?: string;
  State?: VpcConnectionState;
  Authentication?: string;
  VpcId?: string;
  ClientSubnets?: string[];
  SecurityGroups?: string[];
  CreationTime?: Timestamp;
  Tags?: Tags;
}

/** Response of DeleteCluster. */
export interface DeleteClusterOutput extends JsonObject {
  ClusterArn?: string;
  State?: ClusterState;
}

/** Response of DeleteConfiguration. */
export interface DeleteConfigurationOutput extends JsonObject {
  Arn?: string;
  State?: ConfigurationState;
}

/** Response of DeleteVpcConnection. */
export interface DeleteVpcConnectionOutput extends JsonObject {
  VpcConnectionArn?: string;
  State?: VpcConnectionState;
}

/** Response of DescribeCluster. */
export interface DescribeClusterOutput extends JsonObject {
  ClusterInfo?: ClusterInfo;
}

/** Response of DescribeClusterV2. */
export interface DescribeClusterV2Output extends JsonObject {
  ClusterInfo?: Cluster;
}

/** Response of DescribeClusterOperation. */
export interface DescribeClusterOperationOutput extends JsonObject {
  ClusterOperationInfo?: ClusterOperationInfo;
}

/** Response of DescribeClusterOperationV2. */
export interface DescribeClusterOperationV2Output extends JsonObject {
  ClusterOperationInfo?: ClusterOperationV2;
}

/** Response of DescribeConfiguration. */
export interface DescribeConfigurationOutput extends JsonObject {
  Arn?: string;
  CreationTime?: Timestamp;
  Description?: string;
  KafkaVersions?: string[];
  LatestRevision?: ConfigurationRevision;
  Name?: string;
  State?: ConfigurationState;
}

/** Response of DescribeConfigurationRevision. */
export interface DescribeConfigurationRevisionOutput extends JsonObject {
  Arn?: string;
  CreationTime?: Timestamp;
  Description?: string;
  Revision?: number;
  ServerProperties?: string;
}

/** Response of DescribeVpcConnection. */
export interface DescribeVpcConnectionOutput extends JsonObject {
  VpcConnectionArn?: string;
  TargetClusterArn?: string;
  State?: VpcConnectionState;
  Authentication?: string;
  VpcId?: string;
  Subnets?: string[];
  SecurityGroups?: string[];
  CreationTime?: Timestamp;
  Tags?: Tags;
}

/** Response of GetBootstrapBrokers. */
export interface GetBootstrapBrokersOutput extends JsonObject {
  BootstrapBrokerString?: string;
  BootstrapBrokerStringTls?: string;
  BootstrapBrokerStringSaslScram?: string;
  BootstrapBrokerStringSaslIam?: string;
  BootstrapBrokerStringPublicTls?: string;
  BootstrapBrokerStringPublicSaslScram?: string;
  BootstrapBrokerStringPublicSaslIam?: string;
  BootstrapBrokerStringVpcConnectivityTls?: string;
  BootstrapBrokerStringVpcConnectivitySaslScram?: string;
  BootstrapBrokerStringVpcConnectivitySaslIam?: string;
}

/** Response of GetCompatibleKafkaVersions. */
export interface GetCompatibleKafkaVersionsOutput extends JsonObject {
  CompatibleKafkaVersions?: CompatibleKafkaVersion[];
}

/** Response of GetClusterPolicy. */
export interface GetClusterPolicyOutput extends JsonObject {
  CurrentVersion?: string;
  Policy?: string;
}

/** Request body of PutClusterPolicy. */
export interface PutClusterPolicyInput extends JsonObject {
  currentVersion?: string;
  policy: string;
}

/** Response of PutClusterPolicy. */
export interface PutClusterPolicyOutput extends JsonObject {
  CurrentVersion?: string;
}

/** Response of ListClusterOperations. */
export interface ListClusterOperationsOutput extends JsonObject {
  ClusterOperationInfoList?: ClusterOperationInfo[];
  NextToken?: string;
}

/** Response of ListClusterOperationsV2. */
export interface ListClusterOperationsV2Output extends JsonObject {
  ClusterOperationInfoList?: ClusterOperationV2Summary[];
  NextToken?: string;
}

/** Response of ListClusters. */
export interface ListClustersOutput extends JsonObject {
  ClusterInfoList?: ClusterInfo[];
  NextToken?: string;
}

/** Response of ListClustersV2. */
export interface ListClustersV2Output extends JsonObject {
  ClusterInfoList?: Cluster[];
  NextToken?: string;
}

/** Response of ListConfigurationRevisions. */
export interface ListConfigurationRevisionsOutput extends JsonObject {
  NextToken?: string;
  Revisions?: ConfigurationRevision[];
}

/** Response of ListConfigurations. */
export interface ListConfigurationsOutput extends JsonObject {
  Configurations?: Configuration[];
  NextToken?: string;
}

/** Response of ListKafkaVersions. */
export interface ListKafkaVersionsOutput extends JsonObject {
  KafkaVersions?: KafkaVersion[];
  NextToken?: string;
}

/** Response of ListNodes. */
export interface ListNodesOutput extends JsonObject {
  NextToken?: string;
  NodeInfoList?: NodeInfo[];
}

/** Response of ListScramSecrets. */
export interface ListScramSecretsOutput extends JsonObject {
  NextToken?: string;
  SecretArnList?: string[];
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceOutput extends JsonObject {
  Tags?: Tags;
}

/** Request body of TagResource. */
export interface TagResourceInput extends JsonObject {
  tags: Tags;
}

/** Response of ListClientVpcConnections. */
export interface ListClientVpcConnectionsOutput extends JsonObject {
  ClientVpcConnections?: ClientVpcConnection[];
  NextToken?: string;
}

/** Response of ListVpcConnections. */
export interface ListVpcConnectionsOutput extends JsonObject {
  VpcConnections?: VpcConnection[];
  NextToken?: string;
}

/** Request body of RejectClientVpcConnection. */
export interface RejectClientVpcConnectionInput extends JsonObject {
  vpcConnectionArn: string;
}

/** Request body of RebootBroker. */
export interface RebootBrokerInput extends JsonObject {
  brokerIds: string[];
}

/** Response of RebootBroker. */
export interface RebootBrokerOutput extends JsonObject {
  ClusterArn?: string;
  ClusterOperationArn?: string;
}

/** Request body of UpdateBrokerCount. */
export interface UpdateBrokerCountInput extends JsonObject {
  currentVersion: string;
  targetNumberOfBrokerNodes: number;
}

/** Request body of UpdateBrokerType. */
export interface UpdateBrokerTypeInput extends JsonObject {
  currentVersion: string;
  targetInstanceType: string;
}

/** Request body of UpdateBrokerStorage. */
export interface UpdateBrokerStorageInput extends JsonObject {
  currentVersion: string;
  targetBrokerEBSVolumeInfo: BrokerEBSVolumeInfo[];
}

/** Request body of UpdateConnectivity. */
export interface UpdateConnectivityInput extends JsonObject {
  connectivityInfo: ConnectivityInfo;
  currentVersion: string;
}

/** Request body of UpdateClusterConfiguration. */
export interface UpdateClusterConfigurationInput extends JsonObject {
  configurationInfo: ConfigurationInfo;
  currentVersion: string;
}

/** Request body of UpdateClusterKafkaVersion. */
export interface UpdateClusterKafkaVersionInput extends JsonObject {
  configurationInfo?: ConfigurationInfo;
  currentVersion: string;
  targetKafkaVersion: string;
}

/** Request body of UpdateMonitoring. */
export interface UpdateMonitoringInput extends JsonObject {
  currentVersion: string;
  enhancedMonitoring?: EnhancedMonitoring;
  openMonitoring?: OpenMonitoringInfo;
  loggingInfo?: LoggingInfo;
}

/** Request body of UpdateSecurity. */
export interface UpdateSecurityInput extends JsonObject {
  clientAuthentication?: ClientAuthentication;
  currentVersion: string;
  encryptionInfo?: EncryptionInfo;
}

/** Request body of UpdateStorage. */
export interface UpdateStorageInput extends JsonObject {
  currentVersion: string;
  provisionedThroughput?: ProvisionedThroughput;
  storageMode?: StorageMode;
  volumeSizeGB?: number;
}

/** Result of an operation whose response carries no body. */
export type EmptyResult = JsonObject;

/**
 * Wire definition of every OpenAPI operation, encoded as
 * `"<METHOD> <path template>"` so the whole route table stays one compact
 * literal that drives both {@link SDK_ENDPOINTS} and {@link KafkaClient.call}.
 */
const OPERATIONS = {
  BatchAssociateScramSecret: "POST /v1/clusters/{clusterArn}/scram-secrets",
  BatchDisassociateScramSecret: "PATCH /v1/clusters/{clusterArn}/scram-secrets",
  ListScramSecrets: "GET /v1/clusters/{clusterArn}/scram-secrets",
  CreateCluster: "POST /v1/clusters",
  ListClusters: "GET /v1/clusters",
  CreateClusterV2: "POST /api/v2/clusters",
  ListClustersV2: "GET /api/v2/clusters",
  CreateConfiguration: "POST /v1/configurations",
  ListConfigurations: "GET /v1/configurations",
  CreateVpcConnection: "POST /v1/vpc-connection",
  DeleteCluster: "DELETE /v1/clusters/{clusterArn}",
  DescribeCluster: "GET /v1/clusters/{clusterArn}",
  DeleteClusterPolicy: "DELETE /v1/clusters/{clusterArn}/policy",
  GetClusterPolicy: "GET /v1/clusters/{clusterArn}/policy",
  PutClusterPolicy: "PUT /v1/clusters/{clusterArn}/policy",
  DeleteConfiguration: "DELETE /v1/configurations/{arn}",
  DescribeConfiguration: "GET /v1/configurations/{arn}",
  UpdateConfiguration: "PUT /v1/configurations/{arn}",
  DeleteVpcConnection: "DELETE /v1/vpc-connection/{arn}",
  DescribeVpcConnection: "GET /v1/vpc-connection/{arn}",
  DescribeClusterV2: "GET /api/v2/clusters/{clusterArn}",
  DescribeClusterOperation: "GET /v1/operations/{clusterOperationArn}",
  DescribeClusterOperationV2: "GET /api/v2/operations/{clusterOperationArn}",
  DescribeConfigurationRevision: "GET /v1/configurations/{arn}/revisions/{revision}",
  GetBootstrapBrokers: "GET /v1/clusters/{clusterArn}/bootstrap-brokers",
  GetCompatibleKafkaVersions: "GET /v1/compatible-kafka-versions",
  ListClusterOperations: "GET /v1/clusters/{clusterArn}/operations",
  ListClusterOperationsV2: "GET /api/v2/clusters/{clusterArn}/operations",
  ListConfigurationRevisions: "GET /v1/configurations/{arn}/revisions",
  ListKafkaVersions: "GET /v1/kafka-versions",
  ListNodes: "GET /v1/clusters/{clusterArn}/nodes",
  ListTagsForResource: "GET /v1/tags/{resourceArn}",
  TagResource: "POST /v1/tags/{resourceArn}",
  ListClientVpcConnections: "GET /v1/clusters/{clusterArn}/client-vpc-connections",
  ListVpcConnections: "GET /v1/vpc-connections",
  RejectClientVpcConnection: "PUT /v1/clusters/{clusterArn}/client-vpc-connection",
  RebootBroker: "PUT /v1/clusters/{clusterArn}/reboot-broker",
  UntagResource: "DELETE /v1/tags/{resourceArn}#tagKeys",
  UpdateBrokerCount: "PUT /v1/clusters/{clusterArn}/nodes/count",
  UpdateBrokerType: "PUT /v1/clusters/{clusterArn}/nodes/type",
  UpdateBrokerStorage: "PUT /v1/clusters/{clusterArn}/nodes/storage",
  UpdateConnectivity: "PUT /v1/clusters/{clusterArn}/connectivity",
  UpdateClusterConfiguration: "PUT /v1/clusters/{clusterArn}/configuration",
  UpdateClusterKafkaVersion: "PUT /v1/clusters/{clusterArn}/version",
  UpdateMonitoring: "PUT /v1/clusters/{clusterArn}/monitoring",
  UpdateSecurity: "PATCH /v1/clusters/{clusterArn}/security",
  UpdateStorage: "PUT /v1/clusters/{clusterArn}/storage",
} as const;

/** Identifier of one OpenAPI operation. */
export type OperationId = keyof typeof OPERATIONS;

/** Splits a compact operation definition into its method and path template. */
function splitDef(def: string): [string, string] {
  const at = def.indexOf(" ");
  return [def.slice(0, at), def.slice(at + 1)];
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = Object.keys(OPERATIONS) as OperationId[];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => {
  const [method, path] = splitDef(OPERATIONS[operationId]);
  return { method, path, operationId };
});

/** HTTP status codes worth retrying. */
const RETRYABLE = [429, 500, 502, 503, 504];

/** Encodes one path segment, refusing traversal values. */
function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw === "." || raw === "..") {
    throw new Error(`Unsafe path segment: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Parses a response body, tolerating empty and non-JSON payloads. */
function parseBody(text: string): unknown {
  if (!text.trim()) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Extracts the API error code from a parsed error body. */
function errorCode(body: unknown): string | undefined {
  const message = body !== null && typeof body === "object" ? (body as JsonObject)["message"] : undefined;
  return typeof message === "string" && message ? message : undefined;
}

/** Waits for the given number of milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Backoff delay of one retry, honouring a server supplied Retry-After. */
function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : baseDelayMs * (attempt + 1);
}

/**
 * Client for Amazon Managed Streaming for Apache Kafka.
 *
 * Transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in one place so every endpoint method stays a thin, typed
 * wrapper around {@link KafkaClient.call}.
 */
export class KafkaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;

  constructor(config: KafkaClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? `https://kafka.${config.region ?? DEFAULT_REGION}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
    this.getAuthHeader = config.getAuthHeader;
  }

  /** Resolves an endpoint path template against the configured base URL. */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: QueryParams): string {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
    const hashAt = resolved.indexOf("#");
    const pathname = hashAt < 0 ? resolved : resolved.slice(0, hashAt);
    if (!pathname.startsWith("/") || pathname.startsWith("//")) {
      throw new Error(`Foreign origin: ${pathname}`);
    }
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) search.append(key, String(item));
      } else {
        search.set(key, String(value));
      }
    }
    const qs = search.toString();
    return `${this.baseUrl}${pathname}${qs ? `?${qs}` : ""}${hashAt < 0 ? "" : resolved.slice(hashAt)}`;
  }

  /** Dispatches one operation by id, retrying transient failures. */
  async call<T>(
    operationId: OperationId,
    options: RequestOptions = {},
    pathParams?: PathParams,
    query?: QueryParams,
    body?: unknown
  ): Promise<T> {
    const [method, path] = splitDef(OPERATIONS[operationId]);
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const timeout = AbortSignal.timeout(this.timeoutMs);
      const signal = external === undefined ? timeout : AbortSignal.any([external, timeout]);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        if (this.getAuthHeader !== undefined) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", auth);
          }
        }
        const response = await this.fetchImpl(url, { method, headers, body: payload, signal });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (external?.aborted !== true && RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new KafkaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof KafkaApiError || external?.aborted === true || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.baseDelayMs, null));
      }
    }
  }

  /** Associates one or more Scram Secrets with an Amazon MSK cluster. */
  batchAssociateScramSecret(clusterArn: string, body: BatchAssociateScramSecretInput, options?: RequestOptions) {
    return this.call<BatchAssociateScramSecretOutput>("BatchAssociateScramSecret", options, { clusterArn }, undefined, body);
  }

  /** Disassociates one or more Scram Secrets from an Amazon MSK cluster. */
  batchDisassociateScramSecret(clusterArn: string, body: BatchDisassociateScramSecretInput, options?: RequestOptions) {
    return this.call<BatchDisassociateScramSecretOutput>("BatchDisassociateScramSecret", options, { clusterArn }, undefined, body);
  }

  /** Returns a list of the Scram Secrets associated with an Amazon MSK cluster. */
  listScramSecrets(clusterArn: string, params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListScramSecretsOutput>("ListScramSecrets", options, { clusterArn }, { ...params });
  }

  /** Creates a new MSK cluster. */
  createCluster(body: CreateClusterInput, options?: RequestOptions) {
    return this.call<CreateClusterOutput>("CreateCluster", options, undefined, undefined, body);
  }

  /** Returns a list of all the MSK clusters in the current Region. */
  listClusters(params: ListQuery & { clusterNameFilter?: string } = {}, options?: RequestOptions) {
    return this.call<ListClustersOutput>("ListClusters", options, undefined, { ...params });
  }

  /** Creates a new MSK cluster using the v2 API. */
  createClusterV2(body: CreateClusterV2Input, options?: RequestOptions) {
    return this.call<CreateClusterV2Output>("CreateClusterV2", options, undefined, undefined, body);
  }

  /** Returns a list of all the MSK clusters in the current Region using the v2 API. */
  listClustersV2(params: ListQuery & { clusterNameFilter?: string; clusterTypeFilter?: string } = {}, options?: RequestOptions) {
    return this.call<ListClustersV2Output>("ListClustersV2", options, undefined, { ...params });
  }

  /** Creates a new MSK configuration. */
  createConfiguration(body: CreateConfigurationInput, options?: RequestOptions) {
    return this.call<CreateConfigurationOutput>("CreateConfiguration", options, undefined, undefined, body);
  }

  /** Returns a list of all the MSK configurations in this Region. */
  listConfigurations(params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListConfigurationsOutput>("ListConfigurations", options, undefined, { ...params });
  }

  /** Creates a new MSK VPC connection. */
  createVpcConnection(body: CreateVpcConnectionInput, options?: RequestOptions) {
    return this.call<CreateVpcConnectionOutput>("CreateVpcConnection", options, undefined, undefined, body);
  }

  /** Deletes the MSK cluster specified by the ARN in the request. */
  deleteCluster(clusterArn: string, params: { currentVersion?: string } = {}, options?: RequestOptions) {
    return this.call<DeleteClusterOutput>("DeleteCluster", options, { clusterArn }, { ...params });
  }

  /** Returns a description of the MSK cluster whose ARN is specified. */
  describeCluster(clusterArn: string, options?: RequestOptions) {
    return this.call<DescribeClusterOutput>("DescribeCluster", options, { clusterArn });
  }

  /** Deletes the MSK cluster policy specified by the ARN in the request. */
  deleteClusterPolicy(clusterArn: string, options?: RequestOptions) {
    return this.call<JsonObject>("DeleteClusterPolicy", options, { clusterArn });
  }

  /** Gets the MSK cluster policy specified by the ARN in the request. */
  getClusterPolicy(clusterArn: string, options?: RequestOptions) {
    return this.call<GetClusterPolicyOutput>("GetClusterPolicy", options, { clusterArn });
  }

  /** Creates or updates the MSK cluster policy specified by the ARN. */
  putClusterPolicy(clusterArn: string, body: PutClusterPolicyInput, options?: RequestOptions) {
    return this.call<PutClusterPolicyOutput>("PutClusterPolicy", options, { clusterArn }, undefined, body);
  }

  /** Deletes an MSK configuration. */
  deleteConfiguration(arn: string, options?: RequestOptions) {
    return this.call<DeleteConfigurationOutput>("DeleteConfiguration", options, { arn });
  }

  /** Returns a description of this MSK configuration. */
  describeConfiguration(arn: string, options?: RequestOptions) {
    return this.call<DescribeConfigurationOutput>("DescribeConfiguration", options, { arn });
  }

  /** Updates an MSK configuration. */
  updateConfiguration(arn: string, body: UpdateConfigurationInput, options?: RequestOptions) {
    return this.call<UpdateConfigurationOutput>("UpdateConfiguration", options, { arn }, undefined, body);
  }

  /** Deletes an MSK VPC connection. */
  deleteVpcConnection(arn: string, options?: RequestOptions) {
    return this.call<DeleteVpcConnectionOutput>("DeleteVpcConnection", options, { arn });
  }

  /** Returns a description of this MSK VPC connection. */
  describeVpcConnection(arn: string, options?: RequestOptions) {
    return this.call<DescribeVpcConnectionOutput>("DescribeVpcConnection", options, { arn });
  }

  /** Returns a description of the MSK cluster using the v2 API. */
  describeClusterV2(clusterArn: string, options?: RequestOptions) {
    return this.call<DescribeClusterV2Output>("DescribeClusterV2", options, { clusterArn });
  }

  /** Returns a description of the cluster operation specified by the ARN. */
  describeClusterOperation(clusterOperationArn: string, options?: RequestOptions) {
    return this.call<DescribeClusterOperationOutput>("DescribeClusterOperation", options, { clusterOperationArn });
  }

  /** Returns a description of the cluster operation using the v2 API. */
  describeClusterOperationV2(clusterOperationArn: string, options?: RequestOptions) {
    return this.call<DescribeClusterOperationV2Output>("DescribeClusterOperationV2", options, { clusterOperationArn });
  }

  /** Returns a description of this revision of the configuration. */
  describeConfigurationRevision(arn: string, revision: number, options?: RequestOptions) {
    return this.call<DescribeConfigurationRevisionOutput>("DescribeConfigurationRevision", options, { arn, revision });
  }

  /** A list of brokers that a client application can use to bootstrap. */
  getBootstrapBrokers(clusterArn: string, options?: RequestOptions) {
    return this.call<GetBootstrapBrokersOutput>("GetBootstrapBrokers", options, { clusterArn });
  }

  /** Gets the Apache Kafka versions to which you can update the MSK cluster. */
  getCompatibleKafkaVersions(params: { clusterArn?: string } = {}, options?: RequestOptions) {
    return this.call<GetCompatibleKafkaVersionsOutput>("GetCompatibleKafkaVersions", options, undefined, { ...params });
  }

  /** Returns all the operations performed on the specified MSK cluster. */
  listClusterOperations(clusterArn: string, params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListClusterOperationsOutput>("ListClusterOperations", options, { clusterArn }, { ...params });
  }

  /** Returns all the operations performed on the specified MSK cluster (v2 API). */
  listClusterOperationsV2(clusterArn: string, params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListClusterOperationsV2Output>("ListClusterOperationsV2", options, { clusterArn }, { ...params });
  }

  /** Returns all revisions of the specified MSK configuration. */
  listConfigurationRevisions(arn: string, params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListConfigurationRevisionsOutput>("ListConfigurationRevisions", options, { arn }, { ...params });
  }

  /** Returns a list of Apache Kafka versions. */
  listKafkaVersions(params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListKafkaVersionsOutput>("ListKafkaVersions", options, undefined, { ...params });
  }

  /** Returns a list of the broker nodes in the cluster. */
  listNodes(clusterArn: string, params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListNodesOutput>("ListNodes", options, { clusterArn }, { ...params });
  }

  /** Returns a list of the tags associated with the specified resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions) {
    return this.call<ListTagsForResourceOutput>("ListTagsForResource", options, { resourceArn });
  }

  /** Adds tags to the specified MSK resource. */
  tagResource(resourceArn: string, body: TagResourceInput, options?: RequestOptions) {
    return this.call<EmptyResult>("TagResource", options, { resourceArn }, undefined, body);
  }

  /** Returns a list of all the VPC connections in this Region. */
  listClientVpcConnections(clusterArn: string, params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListClientVpcConnectionsOutput>("ListClientVpcConnections", options, { clusterArn }, { ...params });
  }

  /** Returns a list of all the VPC connections in this Region. */
  listVpcConnections(params: ListQuery = {}, options?: RequestOptions) {
    return this.call<ListVpcConnectionsOutput>("ListVpcConnections", options, undefined, { ...params });
  }

  /** Rejects a client VPC connection and returns an empty response. */
  rejectClientVpcConnection(clusterArn: string, body: RejectClientVpcConnectionInput, options?: RequestOptions) {
    return this.call<EmptyResult>("RejectClientVpcConnection", options, { clusterArn }, undefined, body);
  }

  /** Reboots one broker at a time. */
  rebootBroker(clusterArn: string, body: RebootBrokerInput, options?: RequestOptions) {
    return this.call<RebootBrokerOutput>("RebootBroker", options, { clusterArn }, undefined, body);
  }

  /** Removes the tags associated with the keys provided in the query. */
  untagResource(resourceArn: string, tagKeys: string[] | string, options?: RequestOptions) {
    const keys = Array.isArray(tagKeys) ? tagKeys : [tagKeys];
    return this.call<EmptyResult>("UntagResource", options, { resourceArn }, { tagKeys: keys });
  }

  /** Updates the number of broker nodes in the cluster. */
  updateBrokerCount(clusterArn: string, body: UpdateBrokerCountInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateBrokerCount", options, { clusterArn }, undefined, body);
  }

  /** Updates the EC2 instance type of the brokers. */
  updateBrokerType(clusterArn: string, body: UpdateBrokerTypeInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateBrokerType", options, { clusterArn }, undefined, body);
  }

  /** Updates the EBS storage associated with MSK brokers. */
  updateBrokerStorage(clusterArn: string, body: UpdateBrokerStorageInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateBrokerStorage", options, { clusterArn }, undefined, body);
  }

  /** Updates the cluster's connectivity configuration. */
  updateConnectivity(clusterArn: string, body: UpdateConnectivityInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateConnectivity", options, { clusterArn }, undefined, body);
  }

  /** Updates the cluster with the configuration specified in the request body. */
  updateClusterConfiguration(clusterArn: string, body: UpdateClusterConfigurationInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateClusterConfiguration", options, { clusterArn }, undefined, body);
  }

  /** Updates the Apache Kafka version for the cluster. */
  updateClusterKafkaVersion(clusterArn: string, body: UpdateClusterKafkaVersionInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateClusterKafkaVersion", options, { clusterArn }, undefined, body);
  }

  /** Updates the monitoring settings for the cluster. */
  updateMonitoring(clusterArn: string, body: UpdateMonitoringInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateMonitoring", options, { clusterArn }, undefined, body);
  }

  /** Updates the security settings for the cluster. */
  updateSecurity(clusterArn: string, body: UpdateSecurityInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateSecurity", options, { clusterArn }, undefined, body);
  }

  /** Updates the cluster broker volume size or storage mode. */
  updateStorage(clusterArn: string, body: UpdateStorageInput, options?: RequestOptions) {
    return this.call<JsonObject>("UpdateStorage", options, { clusterArn }, undefined, body);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: KafkaClientConfig = {}): KafkaClient {
  return new KafkaClient(config);
}
