/**
 * Public data model of the AWS Elastic Disaster Recovery (DRS) SDK.
 *
 * These are the shapes described by
 * `specs/valid/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi.json`: every
 * request payload, every response model and the small set of shared aliases.
 * They carry no runtime code, so they cost nothing in the bundled client.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of the SDK endpoint manifest. */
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

/** Query string values used by the paginated and tag operations. */
export interface QueryOptions {
  maxResults?: string | number;
  nextToken?: string;
  tagKeys?: string[];
}

/** A request handed to an optional signer hook (for example AWS SigV4). */
export interface SignableRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

/** Returns extra headers, such as an `Authorization` signature, for a request. */
export type Signer = (
  request: SignableRequest
) => Record<string, string> | Promise<Record<string, string>>;

/** Configuration for the DRS client. */
export interface DrsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  signer?: Signer;
}

/** Map of tag key to tag value. */
export type TagsMap = Record<string, string>;
/** Source Server identifier, `s-` followed by 17 alphanumerics. */
export type SourceServerID = string;
/** Recovery Instance identifier, an EC2 instance id. */
export type RecoveryInstanceID = string;
/** Source Network identifier, `sn-` followed by 17 alphanumerics. */
export type SourceNetworkID = string;
/** Job identifier, `drsjob-` followed by 17 alphanumerics. */
export type JobID = string;
/** Launch Configuration Template identifier. */
export type LaunchConfigurationTemplateID = string;
/** Replication Configuration Template identifier. */
export type ReplicationConfigurationTemplateID = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Amazon Resource Name. */
export type Arn = string;
/** ISO-8601 timestamp string. */
export type ISO8601DatetimeString = string;
/** Launch disposition of a Recovery Instance in EC2. */
export type LaunchDisposition = "STOPPED" | "STARTED";
/** Target instance type right-sizing method. */
export type TargetInstanceTypeRightSizingMethod = "NONE" | "BASIC" | "IN_AWS";

/** Machine license configuration. */
export interface Licensing {
  osByol?: boolean;
}

/** A rule of the point-in-time snapshot policy. */
export interface PITPolicyRule {
  enabled?: boolean;
  interval: number;
  retentionDuration: number;
  ruleID?: number;
  units: "MINUTE" | "HOUR" | "DAY";
}

/** Configuration of a replicated disk. */
export interface ReplicationConfigurationReplicatedDisk {
  deviceName?: string;
  iops?: number;
  isBootDisk?: boolean;
  optimizedStagingDiskType?: "AUTO" | "GP2" | "GP3" | "IO1" | "SC1" | "ST1" | "STANDARD";
  stagingDiskType?: "AUTO" | "GP2" | "GP3" | "IO1" | "SC1" | "ST1" | "STANDARD";
  throughput?: number;
}

/** Launch configuration of a Source Server. */
export interface LaunchConfiguration extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  licensing?: Licensing;
  name?: string;
  sourceServerID?: SourceServerID;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
}

/** Replication configuration of a Source Server. */
export interface ReplicationConfiguration extends JsonObject {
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
  replicatedDisks?: ReplicationConfigurationReplicatedDisk[];
  replicationServerInstanceType?: string;
  replicationServersSecurityGroupsIDs?: string[];
  sourceServerID?: SourceServerID;
  stagingAreaSubnetId?: string;
  stagingAreaTags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}

/** Account level Replication Configuration Template. */
export interface ReplicationConfigurationTemplate extends JsonObject {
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
  tags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}

/** Account level Launch Configuration Template. */
export interface LaunchConfigurationTemplate extends JsonObject {
  arn?: Arn;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  exportBucketArn?: Arn;
  launchConfigurationTemplateID?: LaunchConfigurationTemplateID;
  launchDisposition?: LaunchDisposition;
  licensing?: Licensing;
  tags?: TagsMap;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
}

/** A Source Server protected by DRS. */
export interface SourceServer extends JsonObject {
  arn?: Arn;
  sourceServerID?: SourceServerID;
  recoveryInstanceId?: RecoveryInstanceID;
  replicationDirection?: "FAILOVER" | "FAILBACK";
  tags?: TagsMap;
}

/** A replica of a Source Server running on EC2. */
export interface RecoveryInstance extends JsonObject {
  arn?: Arn;
  ec2InstanceID?: string;
  recoveryInstanceID?: RecoveryInstanceID;
  sourceServerID?: SourceServerID;
  tags?: TagsMap;
}

/** A Source Network protecting a VPC. */
export interface SourceNetwork extends JsonObject {
  arn?: Arn;
  cfnStackName?: string;
  sourceNetworkID?: SourceNetworkID;
  sourceVpcID?: string;
  tags?: TagsMap;
}

/** An asynchronous DRS workflow. */
export interface Job extends JsonObject {
  arn?: Arn;
  creationDateTime?: ISO8601DatetimeString;
  endDateTime?: ISO8601DatetimeString;
  jobID?: JobID;
  status?: "PENDING" | "STARTED" | "COMPLETED";
  tags?: TagsMap;
  type?: "LAUNCH" | "TERMINATE" | "CREATE_CONVERTED_SNAPSHOT";
}

/** A snapshot of a Source Server used during recovery. */
export interface RecoverySnapshot extends JsonObject {
  ebsSnapshots?: string[];
  expectedTimestamp: ISO8601DatetimeString;
  snapshotID: string;
  sourceServerID: SourceServerID;
  timestamp?: ISO8601DatetimeString;
}

/** A Source Server to launch during StartRecovery. */
export interface StartRecoveryRequestSourceServer {
  recoverySnapshotID?: string;
  sourceServerID: SourceServerID;
}

/** A Source Network to recover during StartSourceNetworkRecovery. */
export interface StartSourceNetworkRecoveryRequestNetworkEntry {
  cfnStackName?: string;
  sourceNetworkID: SourceNetworkID;
}
