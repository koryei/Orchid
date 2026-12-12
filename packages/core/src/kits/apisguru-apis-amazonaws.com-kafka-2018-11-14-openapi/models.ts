/**
 * Request and response models of the Amazon MSK API, mirrored from the
 * OpenAPI document so callers get named shapes for every payload.
 */
import type {
  ClusterState,
  ClusterType,
  ConfigurationState,
  EnhancedMonitoring,
  JsonObject,
  KafkaVersionStatus,
  NodeType,
  StorageMode,
  Tags,
  Timestamp,
  VpcConnectionState,
} from "./types";

/** Details for SASL/SCRAM client authentication. */
export interface Scram extends JsonObject {
  Enabled?: boolean;
}

/** Details for IAM access control. */
export interface Iam extends JsonObject {
  Enabled?: boolean;
}

/** Details for client authentication using SASL. */
export interface Sasl extends JsonObject {
  Scram?: Scram;
  Iam?: Iam;
}

/** Details for client authentication using TLS. */
export interface Tls extends JsonObject {
  CertificateAuthorityArnList?: string[];
  Enabled?: boolean;
}

/** Contains information about unauthenticated traffic to the cluster. */
export interface Unauthenticated extends JsonObject {
  Enabled?: boolean;
}

/** Includes all client authentication information. */
export interface ClientAuthentication extends JsonObject {
  Sasl?: Sasl;
  Tls?: Tls;
  Unauthenticated?: Unauthenticated;
}

/** Public access control for brokers. */
export interface PublicAccess extends JsonObject {
  Type?: string;
}

/** VPC connectivity access control for brokers. */
export interface VpcConnectivity extends JsonObject {
  ClientAuthentication?: JsonObject;
}

/** Information about the broker access configuration. */
export interface ConnectivityInfo extends JsonObject {
  PublicAccess?: PublicAccess;
  VpcConnectivity?: VpcConnectivity;
}

/** The data-volume encryption details. */
export interface EncryptionAtRest extends JsonObject {
  DataVolumeKMSKeyId: string;
}

/** The settings for encrypting data in transit. */
export interface EncryptionInTransit extends JsonObject {
  ClientBroker?: "TLS" | "TLS_PLAINTEXT" | "PLAINTEXT";
  InCluster?: boolean;
}

/** Includes encryption-related information for the cluster. */
export interface EncryptionInfo extends JsonObject {
  EncryptionAtRest?: EncryptionAtRest;
  EncryptionInTransit?: EncryptionInTransit;
}

/** Prometheus settings of a cluster request. */
export interface PrometheusInfo extends JsonObject {
  JmxExporter?: JsonObject;
  NodeExporter?: JsonObject;
}

/** JMX and Node monitoring for the MSK cluster. */
export interface OpenMonitoringInfo extends JsonObject {
  Prometheus: PrometheusInfo;
}

/** JMX and Node monitoring of a running MSK cluster. */
export interface OpenMonitoring extends JsonObject {
  Prometheus: JsonObject;
}

/** Broker log destinations. */
export interface BrokerLogs extends JsonObject {
  CloudWatchLogs?: JsonObject;
  Firehose?: JsonObject;
  S3?: JsonObject;
}

/** Log delivery information for a cluster. */
export interface LoggingInfo extends JsonObject {
  BrokerLogs: BrokerLogs;
}

/** Contains information about provisioned throughput for EBS volumes. */
export interface ProvisionedThroughput extends JsonObject {
  Enabled?: boolean;
  VolumeThroughput?: number;
}

/** EBS volume information of the brokers. */
export interface EBSStorageInfo extends JsonObject {
  ProvisionedThroughput?: ProvisionedThroughput;
  VolumeSize?: number;
}

/** Contains information about storage volumes attached to MSK broker nodes. */
export interface StorageInfo extends JsonObject {
  EbsStorageInfo?: EBSStorageInfo;
}

/** Describes the setup to be used for Apache Kafka broker nodes in a cluster. */
export interface BrokerNodeGroupInfo extends JsonObject {
  BrokerAZDistribution?: "DEFAULT";
  ClientSubnets: string[];
  InstanceType: string;
  SecurityGroups?: string[];
  StorageInfo?: StorageInfo;
  ConnectivityInfo?: ConnectivityInfo;
  ZoneIds?: string[];
}

/** Specifies the configuration to use for the brokers. */
export interface ConfigurationInfo extends JsonObject {
  Arn: string;
  Revision: number;
}

/** Describes a configuration revision. */
export interface ConfigurationRevision extends JsonObject {
  CreationTime: Timestamp;
  Description?: string;
  Revision: number;
}

/** Represents an MSK configuration. */
export interface Configuration extends JsonObject {
  Arn: string;
  CreationTime: Timestamp;
  Description: string;
  KafkaVersions: string[];
  LatestRevision: ConfigurationRevision;
  Name: string;
  State: ConfigurationState;
}

/** Information about the current software installed on the cluster. */
export interface BrokerSoftwareInfo extends JsonObject {
  ConfigurationArn?: string;
  ConfigurationRevision?: number;
  KafkaVersion?: string;
}

/** Information about a broker node. */
export interface BrokerNodeInfo extends JsonObject {
  AttachedENIId?: string;
  BrokerId?: number;
  ClientSubnet?: string;
  ClientVpcIpAddress?: string;
  CurrentBrokerSoftwareInfo?: BrokerSoftwareInfo;
  Endpoints?: string[];
}

/** Zookeeper node information. */
export interface ZookeeperNodeInfo extends JsonObject {
  AttachedENIId?: string;
  ClientVpcIpAddress?: string;
  Endpoints?: string[];
  ZookeeperId?: number;
  ZookeeperVersion?: string;
}

/** The node information object. */
export interface NodeInfo extends JsonObject {
  AddedToClusterTime?: string;
  BrokerNodeInfo?: BrokerNodeInfo;
  InstanceType?: string;
  NodeARN?: string;
  NodeType?: NodeType;
  ZookeeperNodeInfo?: ZookeeperNodeInfo;
}

/** State information about the cluster. */
export interface StateInfo extends JsonObject {
  Code?: string;
  Message?: string;
}

/** Returns information about an error state of the cluster. */
export interface ErrorInfo extends JsonObject {
  ErrorCode?: string;
  ErrorString?: string;
}

/** One step of a cluster operation. */
export interface ClusterOperationStep extends JsonObject {
  StepInfo?: JsonObject;
  StepName?: string;
}

/** Description of the requester that calls the API operation. */
export interface UserIdentity extends JsonObject {
  Type?: "AWSACCOUNT" | "AWSSERVICE";
  PrincipalId?: string;
}

/** EBS volume upgrade information for one broker. */
export interface BrokerEBSVolumeInfo extends JsonObject {
  KafkaBrokerNodeId: string;
  ProvisionedThroughput?: ProvisionedThroughput;
  VolumeSizeGB?: number;
}

/** Information about cluster attributes that can be updated via update APIs. */
export interface MutableClusterInfo extends JsonObject {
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

/** Description of a VPC connection attached to a cluster operation. */
export interface VpcConnectionInfo extends JsonObject {
  VpcConnectionArn?: string;
  Owner?: string;
  UserIdentity?: UserIdentity;
  CreationTime?: Timestamp;
}

/** Returns information about a cluster operation. */
export interface ClusterOperationInfo extends JsonObject {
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
export interface VpcConnectionInfoServerless extends JsonObject {
  CreationTime?: Timestamp;
  Owner?: string;
  UserIdentity?: UserIdentity;
  VpcConnectionArn?: string;
}

/** Returns information about a cluster operation (v2 API). */
export interface ClusterOperationV2 extends JsonObject {
  ClusterArn?: string;
  ClusterType?: ClusterType;
  StartTime?: Timestamp;
  EndTime?: Timestamp;
  ErrorInfo?: ErrorInfo;
  OperationArn?: string;
  OperationState?: string;
  OperationType?: string;
  Provisioned?: JsonObject;
  Serverless?: JsonObject;
}

/** Summary of a cluster operation (v2 API). */
export interface ClusterOperationV2Summary extends JsonObject {
  ClusterArn?: string;
  ClusterType?: ClusterType;
  StartTime?: Timestamp;
  EndTime?: Timestamp;
  OperationArn?: string;
  OperationState?: string;
  OperationType?: string;
}

/** Client VPC connection object. */
export interface ClientVpcConnection extends JsonObject {
  Authentication?: string;
  CreationTime?: Timestamp;
  State?: VpcConnectionState;
  VpcConnectionArn: string;
  Owner?: string;
}

/** VPC connection object. */
export interface VpcConnection extends JsonObject {
  VpcConnectionArn: string;
  TargetClusterArn: string;
  CreationTime?: Timestamp;
  Authentication?: string;
  VpcId?: string;
  State?: VpcConnectionState;
}

/** Source Apache Kafka versions and compatible target versions. */
export interface CompatibleKafkaVersion extends JsonObject {
  SourceVersion?: string;
  TargetVersions?: string[];
}

/** An Apache Kafka version with its lifecycle status. */
export interface KafkaVersion extends JsonObject {
  Version?: string;
  Status?: KafkaVersionStatus;
}

/** Error info for a scram secret associate/disassociate failure. */
export interface UnprocessedScramSecret extends JsonObject {
  ErrorCode?: string;
  ErrorMessage?: string;
  SecretArn?: string;
}

/** Information about a VPC configuration of a serverless cluster. */
export interface VpcConfig extends JsonObject {
  SubnetIds: string[];
  SecurityGroupIds?: string[];
}

/** Provisioned cluster request payload. */
export interface ProvisionedRequest extends JsonObject {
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
export interface ServerlessRequest extends JsonObject {
  VpcConfigs: VpcConfig[];
  ClientAuthentication?: JsonObject;
}

/** Information about a provisioned cluster. */
export interface Provisioned extends JsonObject {
  BrokerNodeGroupInfo: BrokerNodeGroupInfo;
  NumberOfBrokerNodes: number;
  ZookeeperConnectString?: string;
  ZookeeperConnectStringTls?: string;
  StorageMode?: StorageMode;
}

/** Information about a serverless cluster. */
export interface Serverless extends JsonObject {
  VpcConfigs: VpcConfig[];
}

/** Returns information about a cluster (v2 API). */
export interface Cluster extends JsonObject {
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
export interface ClusterInfo extends JsonObject {
  ActiveOperationArn?: string;
  BrokerNodeGroupInfo?: BrokerNodeGroupInfo;
  ClientAuthentication?: ClientAuthentication;
  ClusterArn?: string;
  ClusterName?: string;
  CreationTime?: Timestamp;
  CurrentVersion?: string;
  EnhancedMonitoring?: EnhancedMonitoring;
  NumberOfBrokerNodes?: number;
  State?: ClusterState;
  StateInfo?: StateInfo;
  Tags?: Tags;
  ZookeeperConnectString?: string;
  ZookeeperConnectStringTls?: string;
  StorageMode?: StorageMode;
}
