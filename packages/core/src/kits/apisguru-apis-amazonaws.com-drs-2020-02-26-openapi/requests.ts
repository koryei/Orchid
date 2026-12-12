import type { JsonObject, Arn, JobID, LaunchConfigurationTemplateID, PaginationToken, PITPolicyRule, ReplicationConfigurationTemplateID, SourceNetworkID, SourceServerID, TagsMap } from "./types";

export interface AssociateSourceNetworkStackRequest extends JsonObject {
  cfnStackName: string;
  sourceNetworkID: SourceNetworkID;
}

export interface CreateExtendedSourceServerRequest extends JsonObject {
  sourceServerArn: Arn;
  tags?: TagsMap;
}

export interface CreateLaunchConfigurationTemplateRequest extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  exportBucketArn?: Arn;
  launchDisposition?: "STOPPED" | "STARTED";
  licensing?: { osByol?: boolean };
  tags?: TagsMap;
  targetInstanceTypeRightSizingMethod?: "NONE" | "BASIC" | "IN_AWS";
}

export interface CreateReplicationConfigurationTemplateRequest extends JsonObject {
  associateDefaultSecurityGroup: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling: number;
  createPublicIP: boolean;
  dataPlaneRouting: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  pitPolicy: PITPolicyRule[];
  replicationServerInstanceType: string;
  replicationServersSecurityGroupsIDs: string[];
  stagingAreaSubnetId: string;
  stagingAreaTags: TagsMap;
  tags?: TagsMap;
  useDedicatedReplicationServer: boolean;
}

export interface CreateSourceNetworkRequest extends JsonObject {
  originAccountID: string;
  originRegion: string;
  tags?: TagsMap;
  vpcID: string;
}

export interface DeleteJobRequest extends JsonObject {
  jobID: JobID;
}

export interface DeleteLaunchConfigurationTemplateRequest extends JsonObject {
  launchConfigurationTemplateID: LaunchConfigurationTemplateID;
}

export interface DeleteReplicationConfigurationTemplateRequest extends JsonObject {
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
}

export interface DeleteSourceNetworkRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface DescribeJobLogItemsRequest extends JsonObject {
  jobID: JobID;
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeJobsRequest extends JsonObject {
  filters?: { fromDate?: string; jobIDs?: JobID[]; toDate?: string };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeLaunchConfigurationTemplatesRequest extends JsonObject {
  launchConfigurationTemplateIDs?: LaunchConfigurationTemplateID[];
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeRecoveryInstancesRequest extends JsonObject {
  filters?: { recoveryInstanceIDs?: string[]; sourceServerIDs?: SourceServerID[] };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeRecoverySnapshotsRequest extends JsonObject {
  filters?: { fromDateTime?: string; toDateTime?: string };
  maxResults?: number;
  nextToken?: PaginationToken;
  order?: "ASC" | "DESC";
  sourceServerID: SourceServerID;
}

export interface DescribeReplicationConfigurationTemplatesRequest extends JsonObject {
  maxResults?: number;
  nextToken?: PaginationToken;
  replicationConfigurationTemplateIDs?: ReplicationConfigurationTemplateID[];
}

export interface DescribeSourceNetworksRequest extends JsonObject {
  filters?: { originAccountID?: string; originRegion?: string; sourceNetworkIDs?: SourceNetworkID[] };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeSourceServersRequest extends JsonObject {
  filters?: { hardwareId?: string; sourceServerIDs?: SourceServerID[]; stagingAccountIDs?: string[] };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface ExportSourceNetworkCfnTemplateRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface ListExtensibleSourceServersRequest extends JsonObject {
  maxResults?: number;
  nextToken?: PaginationToken;
  stagingAccountID: string;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagsMap;
}

export interface StartFailbackLaunchRequest extends JsonObject {
  recoveryInstanceIDs: string[];
  tags?: TagsMap;
}

export interface StartRecoveryRequest extends JsonObject {
  isDrill?: boolean;
  sourceServers: Array<{ recoverySnapshotID?: string; sourceServerID: SourceServerID }>;
  tags?: TagsMap;
}

export interface StartSourceNetworkRecoveryRequest extends JsonObject {
  deployAsNew?: boolean;
  sourceNetworks: Array<{ cfnStackName?: string; sourceNetworkID: SourceNetworkID }>;
  tags?: TagsMap;
}

export interface StartSourceNetworkReplicationRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface StopSourceNetworkReplicationRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface TerminateRecoveryInstancesRequest extends JsonObject {
  recoveryInstanceIDs: string[];
}

export interface UpdateFailbackReplicationConfigurationRequest extends JsonObject {
  bandwidthThrottling?: number;
  name?: string;
  recoveryInstanceID: string;
  usePrivateIP?: boolean;
}

export interface UpdateLaunchConfigurationRequest extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  launchDisposition?: "STOPPED" | "STARTED";
  licensing?: { osByol?: boolean };
  name?: string;
  sourceServerID: SourceServerID;
  targetInstanceTypeRightSizingMethod?: "NONE" | "BASIC" | "IN_AWS";
}

export interface UpdateLaunchConfigurationTemplateRequest extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  exportBucketArn?: Arn;
  launchConfigurationTemplateID: LaunchConfigurationTemplateID;
  launchDisposition?: "STOPPED" | "STARTED";
  licensing?: { osByol?: boolean };
  targetInstanceTypeRightSizingMethod?: "NONE" | "BASIC" | "IN_AWS";
}

export interface UpdateReplicationConfigurationRequest extends JsonObject {
  associateDefaultSecurityGroup?: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling?: number;
  createPublicIP?: boolean;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType?: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption?: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  name?: string;
  pitPolicy?: PITPolicyRule[];
  replicatedDisks?: Array<{ deviceName?: string; iops?: number; isBootDisk?: boolean; stagingDiskType?: string; throughput?: number }>;
  replicationServerInstanceType?: string;
  replicationServersSecurityGroupsIDs?: string[];
  sourceServerID: SourceServerID;
  stagingAreaSubnetId?: string;
  stagingAreaTags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}

export interface UpdateReplicationConfigurationTemplateRequest extends JsonObject {
  arn?: Arn;
  associateDefaultSecurityGroup?: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling?: number;
  createPublicIP?: boolean;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType?: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption?: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  pitPolicy?: PITPolicyRule[];
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
  replicationServerInstanceType?: string;
  replicationServersSecurityGroupsIDs?: string[];
  stagingAreaSubnetId?: string;
  stagingAreaTags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}
