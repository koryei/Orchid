/**
 * Wire types of the Amazon WorkSpaces API (2015-04-08).
 */
import type { JsonObject } from "./transport";

/** Shape of one entry of `SDK_ENDPOINTS`. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters accepted by an operation, mirroring its OpenAPI ones. */
export interface QueryOptions {
  Limit?: number;
  NextToken?: string;
}

/** Opaque identifier string (workspace, bundle, image, directory, alias). */
export type Identifier = string;
/** Amazon Resource Name. */
export type Arn = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Maximum number of results returned by a paginated call. */
export type Limit = number;
/** Twelve-digit AWS account identifier. */
export type AwsAccount = string;
/** AWS region name. */
export type Region = string;

/** A key/value tag applied to a WorkSpaces resource. */
export interface Tag {
  Key: string;
  Value?: string;
}

/** One or more tags. */
export type TagList = Tag[];

/** An IP access control rule in CIDR notation with an optional description. */
export interface IpRuleItem {
  ipRule?: string;
  ruleDesc?: string;
}

/** Compute type of a bundle. */
export type Compute =
  | "VALUE"
  | "STANDARD"
  | "PERFORMANCE"
  | "POWER"
  | "GRAPHICS"
  | "POWERPRO"
  | "GRAPHICSPRO"
  | "GRAPHICS_G4DN"
  | "GRAPHICSPRO_G4DN";

/** Running mode of a WorkSpace. */
export type RunningMode = "AUTO_STOP" | "ALWAYS_ON" | "MANUAL";

/** Operational state of a WorkSpace. */
export type WorkspaceState =
  | "PENDING"
  | "AVAILABLE"
  | "IMPAIRED"
  | "UNHEALTHY"
  | "REBOOTING"
  | "STARTING"
  | "REBUILDING"
  | "RESTORING"
  | "MAINTENANCE"
  | "ADMIN_MAINTENANCE"
  | "TERMINATING"
  | "TERMINATED"
  | "SUSPENDED"
  | "UPDATING"
  | "STOPPING"
  | "STOPPED"
  | "ERROR";

/** Target state accepted by ModifyWorkspaceState. */
export type TargetWorkspaceState = "AVAILABLE" | "ADMIN_MAINTENANCE";

/** Protocol used by a WorkSpace client. */
export type Protocol = "PCOIP" | "WSP";

/** Access property value for a device type. */
export type AccessPropertyValue = "ALLOW" | "DENY";

/** Enablement toggle used across WorkSpaces configuration objects. */
export type ReconnectEnum = "ENABLED" | "DISABLED";

/** Size of a bundle volume. */
export interface Storage {
  Capacity?: string;
}

/** Compute type descriptor of a bundle. */
export interface ComputeType {
  Name?: Compute;
}

/** Properties of a WorkSpace. */
export interface WorkspaceProperties {
  RunningMode?: RunningMode;
  RunningModeAutoStopTimeoutInMinutes?: number;
  RootVolumeSizeGib?: number;
  UserVolumeSizeGib?: number;
  ComputeTypeName?: Compute;
  Protocols?: Protocol[];
}

/** Describes a WorkSpace bundle. */
export interface WorkspaceBundle {
  BundleId?: Identifier;
  Name?: string;
  Owner?: string;
  Description?: string;
  ImageId?: Identifier;
  RootStorage?: Storage;
  UserStorage?: Storage;
  ComputeType?: ComputeType;
  LastUpdatedTime?: Timestamp;
  CreationTime?: Timestamp;
  State?: "AVAILABLE" | "PENDING" | "ERROR";
  BundleType?: "REGULAR" | "STANDBY";
}

/** Describes a WorkSpace. */
export interface Workspace {
  WorkspaceId?: Identifier;
  DirectoryId?: Identifier;
  UserName?: string;
  IpAddress?: string;
  State?: WorkspaceState;
  BundleId?: Identifier;
  SubnetId?: string;
  ErrorMessage?: string;
  ErrorCode?: string;
  ComputerName?: string;
  VolumeEncryptionKey?: string;
  UserVolumeEncryptionEnabled?: boolean;
  RootVolumeEncryptionEnabled?: boolean;
  WorkspaceProperties?: WorkspaceProperties;
  ModificationStates?: Array<{ Resource?: string; State?: string }>;
  RelatedWorkspaces?: Array<{
    WorkspaceId?: Identifier;
    Region?: Region;
    State?: WorkspaceState;
    Type?: "PRIMARY" | "STANDBY";
  }>;
}

/** Describes a directory registered with WorkSpaces. */
export interface WorkspaceDirectory {
  DirectoryId?: Identifier;
  Alias?: string;
  DirectoryName?: string;
  RegistrationCode?: string;
  SubnetIds?: string[];
  DnsIpAddresses?: string[];
  CustomerUserName?: string;
  IamRoleId?: Arn;
  DirectoryType?: "SIMPLE_AD" | "AD_CONNECTOR";
  WorkspaceSecurityGroupId?: string;
  State?: "REGISTERING" | "REGISTERED" | "DEREGISTERING" | "DEREGISTERED" | "ERROR";
  WorkspaceCreationProperties?: DefaultWorkspaceCreationProperties;
  ipGroupIds?: string[];
  WorkspaceAccessProperties?: WorkspaceAccessProperties;
  Tenancy?: "DEDICATED" | "SHARED";
  SelfservicePermissions?: SelfservicePermissions;
  SamlProperties?: SamlProperties;
  CertificateBasedAuthProperties?: CertificateBasedAuthProperties;
}

/** Describes a WorkSpace image. */
export interface WorkspaceImage {
  ImageId?: Identifier;
  Name?: string;
  Description?: string;
  OperatingSystem?: { Type?: "WINDOWS" | "LINUX" };
  State?: "AVAILABLE" | "PENDING" | "ERROR";
  RequiredTenancy?: "DEFAULT" | "DEDICATED";
  ErrorCode?: string;
  ErrorMessage?: string;
  Created?: Timestamp;
  OwnerAccountId?: AwsAccount;
  Updates?: UpdateResult;
}

/** Describes whether a WorkSpace image needs updates. */
export interface UpdateResult {
  UpdateAvailable?: boolean;
  Description?: string;
}

/** Describes an IP access control group. */
export interface WorkspacesIpGroup {
  groupId?: Identifier;
  groupName?: string;
  groupDesc?: string;
  userRules?: IpRuleItem[];
}

/** Connection status of a WorkSpace. */
export interface WorkspaceConnectionStatus {
  WorkspaceId?: Identifier;
  ConnectionState?: "CONNECTED" | "DISCONNECTED" | "UNKNOWN";
  ConnectionStateCheckTimestamp?: Timestamp;
  LastKnownUserConnectionTimestamp?: Timestamp;
}

/** Snapshot of a WorkSpace volume. */
export interface Snapshot {
  SnapshotTime?: Timestamp;
}

/** Default creation properties applied to new WorkSpaces in a directory. */
export interface DefaultWorkspaceCreationProperties {
  EnableWorkDocs?: boolean;
  EnableInternetAccess?: boolean;
  DefaultOu?: string;
  CustomSecurityGroupId?: string;
  UserEnabledAsLocalAdministrator?: boolean;
  EnableMaintenanceMode?: boolean;
}

/** Creation properties that can be modified for a directory. */
export interface WorkspaceCreationProperties {
  EnableWorkDocs?: boolean;
  EnableInternetAccess?: boolean;
  DefaultOu?: string;
  CustomSecurityGroupId?: string;
  UserEnabledAsLocalAdministrator?: boolean;
  EnableMaintenanceMode?: boolean;
}

/** Device types and operating systems allowed to access a WorkSpace. */
export interface WorkspaceAccessProperties {
  DeviceTypeWindows?: AccessPropertyValue;
  DeviceTypeOsx?: AccessPropertyValue;
  DeviceTypeWeb?: AccessPropertyValue;
  DeviceTypeIos?: AccessPropertyValue;
  DeviceTypeAndroid?: AccessPropertyValue;
  DeviceTypeChromeOs?: AccessPropertyValue;
  DeviceTypeZeroClient?: AccessPropertyValue;
  DeviceTypeLinux?: AccessPropertyValue;
}

/** Self-service capabilities available to end users. */
export interface SelfservicePermissions {
  RestartWorkspace?: ReconnectEnum;
  IncreaseVolumeSize?: ReconnectEnum;
  ChangeComputeType?: ReconnectEnum;
  SwitchRunningMode?: ReconnectEnum;
  RebuildWorkspace?: ReconnectEnum;
}

/** SAML 2.0 federation properties of a directory. */
export interface SamlProperties {
  Status?: "DISABLED" | "ENABLED" | "ENABLED_WITH_DIRECTORY_LOGIN_FALLBACK";
  UserAccessUrl?: string;
  RelayStateParameterName?: string;
}

/** Certificate-based authentication properties of a directory. */
export interface CertificateBasedAuthProperties {
  Status?: "DISABLED" | "ENABLED";
  CertificateAuthorityArn?: string;
}

/** Information used to create a WorkSpace. */
export interface WorkspaceRequest {
  DirectoryId: Identifier;
  UserName: string;
  BundleId: Identifier;
  VolumeEncryptionKey?: string;
  UserVolumeEncryptionEnabled?: boolean;
  RootVolumeEncryptionEnabled?: boolean;
  WorkspaceProperties?: WorkspaceProperties;
  Tags?: TagList;
}

/** Describes a standby WorkSpace request. */
export interface StandbyWorkspace {
  PrimaryWorkspaceId: Identifier;
  VolumeEncryptionKey?: string;
  DirectoryId: Identifier;
  Tags?: TagList;
}

/** Free-form response body of an operation without declared fields. */
export type OpenJsonObject = JsonObject;
