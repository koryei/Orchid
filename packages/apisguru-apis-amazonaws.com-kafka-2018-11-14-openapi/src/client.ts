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

/** Everything a single endpoint call may carry. */
export interface CallOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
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

/** Wire definition of one OpenAPI operation. */
interface OperationDef {
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: string;
  readonly body: boolean;
}

const OPERATIONS = {
  BatchAssociateScramSecret: { method: "POST", path: "/v1/clusters/{clusterArn}/scram-secrets", body: true },
  BatchDisassociateScramSecret: { method: "PATCH", path: "/v1/clusters/{clusterArn}/scram-secrets", body: true },
  ListScramSecrets: { method: "GET", path: "/v1/clusters/{clusterArn}/scram-secrets", body: false },
  CreateCluster: { method: "POST", path: "/v1/clusters", body: true },
  ListClusters: { method: "GET", path: "/v1/clusters", body: false },
  CreateClusterV2: { method: "POST", path: "/api/v2/clusters", body: true },
  ListClustersV2: { method: "GET", path: "/api/v2/clusters", body: false },
  CreateConfiguration: { method: "POST", path: "/v1/configurations", body: true },
  ListConfigurations: { method: "GET", path: "/v1/configurations", body: false },
  CreateVpcConnection: { method: "POST", path: "/v1/vpc-connection", body: true },
  DeleteCluster: { method: "DELETE", path: "/v1/clusters/{clusterArn}", body: false },
  DescribeCluster: { method: "GET", path: "/v1/clusters/{clusterArn}", body: false },
  DeleteClusterPolicy: { method: "DELETE", path: "/v1/clusters/{clusterArn}/policy", body: false },
  GetClusterPolicy: { method: "GET", path: "/v1/clusters/{clusterArn}/policy", body: false },
  PutClusterPolicy: { method: "PUT", path: "/v1/clusters/{clusterArn}/policy", body: true },
  DeleteConfiguration: { method: "DELETE", path: "/v1/configurations/{arn}", body: false },
  DescribeConfiguration: { method: "GET", path: "/v1/configurations/{arn}", body: false },
  UpdateConfiguration: { method: "PUT", path: "/v1/configurations/{arn}", body: true },
  DeleteVpcConnection: { method: "DELETE", path: "/v1/vpc-connection/{arn}", body: false },
  DescribeVpcConnection: { method: "GET", path: "/v1/vpc-connection/{arn}", body: false },
  DescribeClusterV2: { method: "GET", path: "/api/v2/clusters/{clusterArn}", body: false },
  DescribeClusterOperation: { method: "GET", path: "/v1/operations/{clusterOperationArn}", body: false },
  DescribeClusterOperationV2: { method: "GET", path: "/api/v2/operations/{clusterOperationArn}", body: false },
  DescribeConfigurationRevision: { method: "GET", path: "/v1/configurations/{arn}/revisions/{revision}", body: false },
  GetBootstrapBrokers: { method: "GET", path: "/v1/clusters/{clusterArn}/bootstrap-brokers", body: false },
  GetCompatibleKafkaVersions: { method: "GET", path: "/v1/compatible-kafka-versions", body: false },
  ListClusterOperations: { method: "GET", path: "/v1/clusters/{clusterArn}/operations", body: false },
  ListClusterOperationsV2: { method: "GET", path: "/api/v2/clusters/{clusterArn}/operations", body: false },
  ListConfigurationRevisions: { method: "GET", path: "/v1/configurations/{arn}/revisions", body: false },
  ListKafkaVersions: { method: "GET", path: "/v1/kafka-versions", body: false },
  ListNodes: { method: "GET", path: "/v1/clusters/{clusterArn}/nodes", body: false },
  ListTagsForResource: { method: "GET", path: "/v1/tags/{resourceArn}", body: false },
  TagResource: { method: "POST", path: "/v1/tags/{resourceArn}", body: true },
  ListClientVpcConnections: { method: "GET", path: "/v1/clusters/{clusterArn}/client-vpc-connections", body: false },
  ListVpcConnections: { method: "GET", path: "/v1/vpc-connections", body: false },
  RejectClientVpcConnection: { method: "PUT", path: "/v1/clusters/{clusterArn}/client-vpc-connection", body: true },
  RebootBroker: { method: "PUT", path: "/v1/clusters/{clusterArn}/reboot-broker", body: true },
  UntagResource: { method: "DELETE", path: "/v1/tags/{resourceArn}#tagKeys", body: false },
  UpdateBrokerCount: { method: "PUT", path: "/v1/clusters/{clusterArn}/nodes/count", body: true },
  UpdateBrokerType: { method: "PUT", path: "/v1/clusters/{clusterArn}/nodes/type", body: true },
  UpdateBrokerStorage: { method: "PUT", path: "/v1/clusters/{clusterArn}/nodes/storage", body: true },
  UpdateConnectivity: { method: "PUT", path: "/v1/clusters/{clusterArn}/connectivity", body: true },
  UpdateClusterConfiguration: { method: "PUT", path: "/v1/clusters/{clusterArn}/configuration", body: true },
  UpdateClusterKafkaVersion: { method: "PUT", path: "/v1/clusters/{clusterArn}/version", body: true },
  UpdateMonitoring: { method: "PUT", path: "/v1/clusters/{clusterArn}/monitoring", body: true },
  UpdateSecurity: { method: "PATCH", path: "/v1/clusters/{clusterArn}/security", body: true },
  UpdateStorage: { method: "PUT", path: "/v1/clusters/{clusterArn}/storage", body: true },
} as const satisfies Record<string, OperationDef>;

/** Identifier of one OpenAPI operation. */
export type OperationId = keyof typeof OPERATIONS;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = Object.keys(OPERATIONS) as OperationId[];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: OPERATIONS[operationId].method,
  path: OPERATIONS[operationId].path,
  operationId,
}));

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw === "." || raw === "..") {
    throw new Error(`Unsafe path segment: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "message" in body) {
    const message = (body as JsonObject)["message"];
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Query parameters accepted by the paginated list operations. */
export interface ListQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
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
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://kafka.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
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
    const hash = hashAt < 0 ? "" : resolved.slice(hashAt);
    const base = new URL(this.baseUrl);
    const url = new URL(`${this.baseUrl}${pathname.startsWith("/") ? pathname : `/${pathname}`}`);
    if (url.origin !== base.origin) {
      throw new Error(`Refusing to build a URL for a foreign origin: ${url.origin}`);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return `${url.origin}${url.pathname}${url.search}${hash}`;
  }

  /** Dispatches one operation by id, retrying transient failures. */
  async call<T>(operationId: OperationId, options: CallOptions = {}): Promise<T> {
    const operation: OperationDef = OPERATIONS[operationId];
    const url = this.buildUrl(operation.path, options.pathParams, options.query);
    const payload =
      operation.body && options.body !== undefined ? JSON.stringify(options.body) : undefined;
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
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
          if (auth !== undefined && auth.length > 0) {
            headers.set("Authorization", auth);
          }
        }
        const response = await this.fetchImpl(url, {
          method: operation.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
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
        lastError = error;
        if (error instanceof KafkaApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Associates one or more Scram Secrets with an Amazon MSK cluster. */
  batchAssociateScramSecret(clusterArn: string, body: BatchAssociateScramSecretInput, options?: RequestOptions): Promise<BatchAssociateScramSecretOutput> {
    return this.call("BatchAssociateScramSecret", { ...options, pathParams: { clusterArn }, body });
  }

  /** Disassociates one or more Scram Secrets from an Amazon MSK cluster. */
  batchDisassociateScramSecret(clusterArn: string, body: BatchDisassociateScramSecretInput, options?: RequestOptions): Promise<BatchDisassociateScramSecretOutput> {
    return this.call("BatchDisassociateScramSecret", { ...options, pathParams: { clusterArn }, body });
  }

  /** Returns a list of the Scram Secrets associated with an Amazon MSK cluster. */
  listScramSecrets(clusterArn: string, params: ListQuery = {}, options?: RequestOptions): Promise<ListScramSecretsOutput> {
    return this.call("ListScramSecrets", { ...options, pathParams: { clusterArn }, query: { ...params } });
  }

  /** Creates a new MSK cluster. */
  createCluster(body: CreateClusterInput, options?: RequestOptions): Promise<CreateClusterOutput> {
    return this.call("CreateCluster", { ...options, body });
  }

  /** Returns a list of all the MSK clusters in the current Region. */
  listClusters(params: ListQuery & { clusterNameFilter?: string } = {}, options?: RequestOptions): Promise<ListClustersOutput> {
    return this.call("ListClusters", { ...options, query: { ...params } });
  }

  /** Creates a new MSK cluster using the v2 API. */
  createClusterV2(body: CreateClusterV2Input, options?: RequestOptions): Promise<CreateClusterV2Output> {
    return this.call("CreateClusterV2", { ...options, body });
  }

  /** Returns a list of all the MSK clusters in the current Region using the v2 API. */
  listClustersV2(params: ListQuery & { clusterNameFilter?: string; clusterTypeFilter?: string } = {}, options?: RequestOptions): Promise<ListClustersV2Output> {
    return this.call("ListClustersV2", { ...options, query: { ...params } });
  }

  /** Creates a new MSK configuration. */
  createConfiguration(body: CreateConfigurationInput, options?: RequestOptions): Promise<CreateConfigurationOutput> {
    return this.call("CreateConfiguration", { ...options, body });
  }

  /** Returns a list of all the MSK configurations in this Region. */
  listConfigurations(params: ListQuery = {}, options?: RequestOptions): Promise<ListConfigurationsOutput> {
    return this.call("ListConfigurations", { ...options, query: { ...params } });
  }

  /** Creates a new MSK VPC connection. */
  createVpcConnection(body: CreateVpcConnectionInput, options?: RequestOptions): Promise<CreateVpcConnectionOutput> {
    return this.call("CreateVpcConnection", { ...options, body });
  }

  /** Deletes the MSK cluster specified by the ARN in the request. */
  deleteCluster(clusterArn: string, params: { currentVersion?: string } = {}, options?: RequestOptions): Promise<DeleteClusterOutput> {
    return this.call("DeleteCluster", { ...options, pathParams: { clusterArn }, query: { ...params } });
  }

  /** Returns a description of the MSK cluster whose ARN is specified. */
  describeCluster(clusterArn: string, options?: RequestOptions): Promise<DescribeClusterOutput> {
    return this.call("DescribeCluster", { ...options, pathParams: { clusterArn } });
  }

  /** Deletes the MSK cluster policy specified by the ARN in the request. */
  deleteClusterPolicy(clusterArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteClusterPolicy", { ...options, pathParams: { clusterArn } });
  }

  /** Gets the MSK cluster policy specified by the ARN in the request. */
  getClusterPolicy(clusterArn: string, options?: RequestOptions): Promise<GetClusterPolicyOutput> {
    return this.call("GetClusterPolicy", { ...options, pathParams: { clusterArn } });
  }

  /** Creates or updates the MSK cluster policy specified by the ARN. */
  putClusterPolicy(clusterArn: string, body: PutClusterPolicyInput, options?: RequestOptions): Promise<PutClusterPolicyOutput> {
    return this.call("PutClusterPolicy", { ...options, pathParams: { clusterArn }, body });
  }

  /** Deletes an MSK configuration. */
  deleteConfiguration(arn: string, options?: RequestOptions): Promise<DeleteConfigurationOutput> {
    return this.call("DeleteConfiguration", { ...options, pathParams: { arn } });
  }

  /** Returns a description of this MSK configuration. */
  describeConfiguration(arn: string, options?: RequestOptions): Promise<DescribeConfigurationOutput> {
    return this.call("DescribeConfiguration", { ...options, pathParams: { arn } });
  }

  /** Updates an MSK configuration. */
  updateConfiguration(arn: string, body: UpdateConfigurationInput, options?: RequestOptions): Promise<UpdateConfigurationOutput> {
    return this.call("UpdateConfiguration", { ...options, pathParams: { arn }, body });
  }

  /** Deletes an MSK VPC connection. */
  deleteVpcConnection(arn: string, options?: RequestOptions): Promise<DeleteVpcConnectionOutput> {
    return this.call("DeleteVpcConnection", { ...options, pathParams: { arn } });
  }

  /** Returns a description of this MSK VPC connection. */
  describeVpcConnection(arn: string, options?: RequestOptions): Promise<DescribeVpcConnectionOutput> {
    return this.call("DescribeVpcConnection", { ...options, pathParams: { arn } });
  }

  /** Returns a description of the MSK cluster using the v2 API. */
  describeClusterV2(clusterArn: string, options?: RequestOptions): Promise<DescribeClusterV2Output> {
    return this.call("DescribeClusterV2", { ...options, pathParams: { clusterArn } });
  }

  /** Returns a description of the cluster operation specified by the ARN. */
  describeClusterOperation(clusterOperationArn: string, options?: RequestOptions): Promise<DescribeClusterOperationOutput> {
    return this.call("DescribeClusterOperation", { ...options, pathParams: { clusterOperationArn } });
  }

  /** Returns a description of the cluster operation using the v2 API. */
  describeClusterOperationV2(clusterOperationArn: string, options?: RequestOptions): Promise<DescribeClusterOperationV2Output> {
    return this.call("DescribeClusterOperationV2", { ...options, pathParams: { clusterOperationArn } });
  }

  /** Returns a description of this revision of the configuration. */
  describeConfigurationRevision(arn: string, revision: number, options?: RequestOptions): Promise<DescribeConfigurationRevisionOutput> {
    return this.call("DescribeConfigurationRevision", { ...options, pathParams: { arn, revision } });
  }

  /** A list of brokers that a client application can use to bootstrap. */
  getBootstrapBrokers(clusterArn: string, options?: RequestOptions): Promise<GetBootstrapBrokersOutput> {
    return this.call("GetBootstrapBrokers", { ...options, pathParams: { clusterArn } });
  }

  /** Gets the Apache Kafka versions to which you can update the MSK cluster. */
  getCompatibleKafkaVersions(params: { clusterArn?: string } = {}, options?: RequestOptions): Promise<GetCompatibleKafkaVersionsOutput> {
    return this.call("GetCompatibleKafkaVersions", { ...options, query: { ...params } });
  }

  /** Returns all the operations performed on the specified MSK cluster. */
  listClusterOperations(clusterArn: string, params: ListQuery = {}, options?: RequestOptions): Promise<ListClusterOperationsOutput> {
    return this.call("ListClusterOperations", { ...options, pathParams: { clusterArn }, query: { ...params } });
  }

  /** Returns all the operations performed on the specified MSK cluster (v2 API). */
  listClusterOperationsV2(clusterArn: string, params: ListQuery = {}, options?: RequestOptions): Promise<ListClusterOperationsV2Output> {
    return this.call("ListClusterOperationsV2", { ...options, pathParams: { clusterArn }, query: { ...params } });
  }

  /** Returns all revisions of the specified MSK configuration. */
  listConfigurationRevisions(arn: string, params: ListQuery = {}, options?: RequestOptions): Promise<ListConfigurationRevisionsOutput> {
    return this.call("ListConfigurationRevisions", { ...options, pathParams: { arn }, query: { ...params } });
  }

  /** Returns a list of Apache Kafka versions. */
  listKafkaVersions(params: ListQuery = {}, options?: RequestOptions): Promise<ListKafkaVersionsOutput> {
    return this.call("ListKafkaVersions", { ...options, query: { ...params } });
  }

  /** Returns a list of the broker nodes in the cluster. */
  listNodes(clusterArn: string, params: ListQuery = {}, options?: RequestOptions): Promise<ListNodesOutput> {
    return this.call("ListNodes", { ...options, pathParams: { clusterArn }, query: { ...params } });
  }

  /** Returns a list of the tags associated with the specified resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<ListTagsForResourceOutput> {
    return this.call("ListTagsForResource", { ...options, pathParams: { resourceArn } });
  }

  /** Adds tags to the specified MSK resource. */
  tagResource(resourceArn: string, body: TagResourceInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.call("TagResource", { ...options, pathParams: { resourceArn }, body });
  }

  /** Returns a list of all the VPC connections in this Region. */
  listClientVpcConnections(clusterArn: string, params: ListQuery = {}, options?: RequestOptions): Promise<ListClientVpcConnectionsOutput> {
    return this.call("ListClientVpcConnections", { ...options, pathParams: { clusterArn }, query: { ...params } });
  }

  /** Returns a list of all the VPC connections in this Region. */
  listVpcConnections(params: ListQuery = {}, options?: RequestOptions): Promise<ListVpcConnectionsOutput> {
    return this.call("ListVpcConnections", { ...options, query: { ...params } });
  }

  /** Rejects a client VPC connection and returns an empty response. */
  rejectClientVpcConnection(clusterArn: string, body: RejectClientVpcConnectionInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.call("RejectClientVpcConnection", { ...options, pathParams: { clusterArn }, body });
  }

  /** Reboots one broker at a time. */
  rebootBroker(clusterArn: string, body: RebootBrokerInput, options?: RequestOptions): Promise<RebootBrokerOutput> {
    return this.call("RebootBroker", { ...options, pathParams: { clusterArn }, body });
  }

  /** Removes the tags associated with the keys provided in the query. */
  untagResource(resourceArn: string, tagKeys: string[] | string, options?: RequestOptions): Promise<EmptyResult> {
    const keys = Array.isArray(tagKeys) ? tagKeys : [tagKeys];
    return this.call("UntagResource", { ...options, pathParams: { resourceArn }, query: { tagKeys: keys } });
  }

  /** Updates the number of broker nodes in the cluster. */
  updateBrokerCount(clusterArn: string, body: UpdateBrokerCountInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateBrokerCount", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the EC2 instance type of the brokers. */
  updateBrokerType(clusterArn: string, body: UpdateBrokerTypeInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateBrokerType", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the EBS storage associated with MSK brokers. */
  updateBrokerStorage(clusterArn: string, body: UpdateBrokerStorageInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateBrokerStorage", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the cluster's connectivity configuration. */
  updateConnectivity(clusterArn: string, body: UpdateConnectivityInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateConnectivity", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the cluster with the configuration specified in the request body. */
  updateClusterConfiguration(clusterArn: string, body: UpdateClusterConfigurationInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateClusterConfiguration", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the Apache Kafka version for the cluster. */
  updateClusterKafkaVersion(clusterArn: string, body: UpdateClusterKafkaVersionInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateClusterKafkaVersion", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the monitoring settings for the cluster. */
  updateMonitoring(clusterArn: string, body: UpdateMonitoringInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateMonitoring", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the security settings for the cluster. */
  updateSecurity(clusterArn: string, body: UpdateSecurityInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateSecurity", { ...options, pathParams: { clusterArn }, body });
  }

  /** Updates the cluster broker volume size or storage mode. */
  updateStorage(clusterArn: string, body: UpdateStorageInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateStorage", { ...options, pathParams: { clusterArn }, body });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: KafkaClientConfig = {}): KafkaClient {
  return new KafkaClient(config);
}
