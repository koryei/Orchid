/**
 * Request and response payloads of the Amazon MSK operations.
 */
import type {
  BrokerEBSVolumeInfo,
  Cluster,
  ClusterInfo,
  ClusterOperationInfo,
  ClusterOperationV2,
  ClusterOperationV2Summary,
  ClientVpcConnection,
  CompatibleKafkaVersion,
  Configuration,
  ConfigurationInfo,
  ConfigurationRevision,
  ConnectivityInfo,
  EncryptionInfo,
  KafkaVersion,
  LoggingInfo,
  OpenMonitoringInfo,
  ProvisionedThroughput,
  UnprocessedScramSecret,
  VpcConnection,
} from "./models";
import type {
  ClusterState,
  ClusterType,
  ConfigurationState,
  CreateClusterInputFields,
  EnhancedMonitoring,
  JsonObject,
  StorageMode,
  Tags,
  Timestamp,
  VpcConnectionState,
} from "./types";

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
export interface CreateClusterInput extends CreateClusterInputFields {}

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
  provisioned?: JsonObject;
  serverless?: JsonObject;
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
  NodeInfoList?: JsonObject[];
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
  clientAuthentication?: JsonObject;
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
