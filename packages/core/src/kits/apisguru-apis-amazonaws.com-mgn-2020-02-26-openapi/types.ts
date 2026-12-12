/**
 * Public types of the MGN SDK: transport options, identifiers, request shapes
 * and the resource models returned by the service.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of the SDK endpoint list. */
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

/** Configuration for the MGN client. */
export interface MgnClientConfig {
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
/** Account identifier, 12 or more digits. */
export type AccountID = string;
/** Application identifier, `app-` followed by 17 alphanumerics. */
export type ApplicationID = string;
/** Wave identifier, `wave-` followed by 17 alphanumerics. */
export type WaveID = string;
/** Source Server identifier, `s-` followed by 17 alphanumerics. */
export type SourceServerID = string;
/** Launch Configuration Template identifier. */
export type LaunchConfigurationTemplateID = string;
/** Replication Configuration Template identifier. */
export type ReplicationConfigurationTemplateID = string;
/** Job identifier, `mgnjob-` followed by 17 alphanumerics. */
export type JobID = string;
/** Export identifier, `export-` followed by 17 alphanumerics. */
export type ExportID = string;
/** Import identifier, `import-` followed by 17 alphanumerics. */
export type ImportID = string;
/** vCenter client identifier. */
export type VcenterClientID = string;
/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** ISO-8601 timestamp string. */
export type ISO8601DatetimeString = string;
/** Launch disposition of a target instance in EC2. */
export type LaunchDisposition = "STOPPED" | "STARTED";
/** Target instance type right-sizing method. */
export type TargetInstanceTypeRightSizingMethod = "NONE" | "BASIC";
/** Replication engine used by a Source Server. */
export type ReplicationType = "AGENT_BASED" | "SNAPSHOT_SHIPPING";
/** Lifecycle state of a Source Server. */
export type LifeCycleState =
  | "STOPPED"
  | "NOT_READY"
  | "READY_FOR_TEST"
  | "TESTING"
  | "READY_FOR_CUTOVER"
  | "CUTTING_OVER"
  | "CUTOVER"
  | "DISCONNECTED"
  | "DISCOVERED"
  | "PENDING_INSTALLATION";

/** Machine license configuration. */
export interface Licensing {
  osByol?: boolean;
}

/** Launch template disk configuration. */
export interface LaunchTemplateDiskConf {
  iops?: number;
  throughput?: number;
  volumeType?: "io1" | "io2" | "gp3" | "gp2" | "st1" | "sc1" | "standard";
}

/** AWS Systems Manager Document executed after launch. */
export interface SsmDocument {
  actionName: string;
  ssmDocumentName: string;
  mustSucceedForCutover?: boolean;
  timeoutSeconds?: number;
  parameters?: Record<string, unknown>;
  externalParameters?: Record<string, unknown>;
}

/** Post launch actions executed on the Test or Cutover instance. */
export interface PostLaunchActions {
  deployment?: "TEST_AND_CUTOVER" | "CUTOVER_ONLY" | "TEST_ONLY";
  s3LogBucket?: string;
  s3OutputKeyPrefix?: string;
  cloudWatchLogGroupName?: string;
  ssmDocuments?: SsmDocument[];
}

/** Configuration of a replicated disk. */
export interface ReplicationConfigurationReplicatedDisk {
  deviceName?: string;
  iops?: number;
  isBootDisk?: boolean;
  stagingDiskType?: "AUTO" | "GP2" | "IO1" | "SC1" | "ST1" | "STANDARD" | "GP3" | "IO2";
  throughput?: number;
}

/** An Application grouping Source Servers and Waves. */
export interface Application extends JsonObject {
  applicationID?: ApplicationID;
  arn?: Arn;
  name?: string;
  description?: string;
  isArchived?: boolean;
  waveID?: WaveID;
  tags?: TagsMap;
}

/** A Wave grouping Applications. */
export interface Wave extends JsonObject {
  waveID?: WaveID;
  arn?: Arn;
  name?: string;
  description?: string;
  isArchived?: boolean;
  tags?: TagsMap;
}

/** A Source Server protected by MGN. */
export interface SourceServer extends JsonObject {
  sourceServerID?: SourceServerID;
  arn?: Arn;
  applicationID?: ApplicationID;
  isArchived?: boolean;
  replicationType?: ReplicationType;
  tags?: TagsMap;
}

/** An asynchronous MGN workflow. */
export interface Job extends JsonObject {
  jobID: JobID;
  arn?: Arn;
  type?: "LAUNCH" | "TERMINATE";
  status?: "PENDING" | "STARTED" | "COMPLETED";
  initiatedBy?: "START_TEST" | "START_CUTOVER" | "DIAGNOSTIC" | "TERMINATE";
  creationDateTime?: ISO8601DatetimeString;
  endDateTime?: ISO8601DatetimeString;
  tags?: TagsMap;
}

/** Account level Launch Configuration Template. */
export interface LaunchConfigurationTemplate extends JsonObject {
  launchConfigurationTemplateID: LaunchConfigurationTemplateID;
  arn?: Arn;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  licensing?: Licensing;
  tags?: TagsMap;
}

/** Account level Replication Configuration Template. */
export interface ReplicationConfigurationTemplate extends JsonObject {
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
  arn?: Arn;
  stagingAreaSubnetId?: string;
  associateDefaultSecurityGroup?: boolean;
  replicationServersSecurityGroupsIDs?: string[];
  replicationServerInstanceType?: string;
  useDedicatedReplicationServer?: boolean;
  defaultLargeStagingDiskType?: "GP2" | "ST1" | "GP3";
  ebsEncryption?: "DEFAULT" | "CUSTOM";
  ebsEncryptionKeyArn?: Arn;
  bandwidthThrottling?: number;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  createPublicIP?: boolean;
  stagingAreaTags?: TagsMap;
  useFipsEndpoint?: boolean;
  tags?: TagsMap;
}

/** Launch configuration of a Source Server. */
export interface LaunchConfiguration extends JsonObject {
  sourceServerID?: SourceServerID;
  name?: string;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  licensing?: Licensing;
  postLaunchActions?: PostLaunchActions;
}

/** Replication configuration of a Source Server. */
export interface ReplicationConfiguration extends JsonObject {
  sourceServerID?: SourceServerID;
  name?: string;
  stagingAreaSubnetId?: string;
  associateDefaultSecurityGroup?: boolean;
  replicationServersSecurityGroupsIDs?: string[];
  replicationServerInstanceType?: string;
  useDedicatedReplicationServer?: boolean;
  defaultLargeStagingDiskType?: "GP2" | "ST1" | "GP3";
  ebsEncryption?: "DEFAULT" | "CUSTOM";
  ebsEncryptionKeyArn?: Arn;
  bandwidthThrottling?: number;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  createPublicIP?: boolean;
  stagingAreaTags?: TagsMap;
  useFipsEndpoint?: boolean;
  replicatedDisks?: ReplicationConfigurationReplicatedDisk[];
}

/** Post migration custom action attached to a Source Server. */
export interface SourceServerActionDocument extends JsonObject {
  actionID?: string;
  actionName?: string;
  documentIdentifier?: string;
  order?: number;
  active?: boolean;
  timeoutSeconds?: number;
  sourceServerID?: SourceServerID;
}

/** Post migration custom action attached to a Launch Configuration Template. */
export interface TemplateActionDocument extends JsonObject {
  actionID?: string;
  actionName?: string;
  documentIdentifier?: string;
  order?: number;
  active?: boolean;
  timeoutSeconds?: number;
  launchConfigurationTemplateID?: LaunchConfigurationTemplateID;
}

export interface AssociateSourceServersRequest extends JsonObject {
  applicationID: ApplicationID;
  sourceServerIDs: SourceServerID[];
  accountID?: AccountID;
}

export interface CreateApplicationRequest extends JsonObject {
  name: string;
  description?: string;
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface CreateWaveRequest extends JsonObject {
  name: string;
  description?: string;
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface StartCutoverRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface StartTestRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface TerminateTargetInstancesRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagsMap;
}

export interface StartExportRequest extends JsonObject {
  s3Bucket: string;
  s3Key: string;
  s3BucketOwner?: AccountID;
}

export interface StartImportRequest extends JsonObject {
  s3BucketSource: { s3Bucket?: string; s3BucketOwner?: AccountID; s3Key?: string };
  clientToken?: string;
}
