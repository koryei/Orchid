import { appendQuery } from "./query";
import { UnsafeInputError, assertSafeHeader, hardenPayload, redactSecrets } from "./security";
import { resolveSameOrigin } from "./url";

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link DsClient}. */
export interface DsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(redactSecrets(message));
    this.name = "DsApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ds.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "DirectoryService_20150416";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Whether a signal has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Identifier of an Directory Service directory, e.g. d-9267633c56. */
export type DirectoryId = string;
/** Identifier of a shared directory in the directory consumer account. */
export type SharedDirectoryId = DirectoryId;
/** Identifier of the Managed Microsoft AD directory in the owner account. */
export type OwnerDirectoryId = DirectoryId;
/** Identifier of the directory owner account. */
export type AccountId = string;
/** Identifier of an Directory Service directory used as a tagged resource. */
export type ResourceId = string;
/** Fully qualified directory name, e.g. corp.example.com. */
export type DirectoryName = string;
/** NetBIOS short name of a directory, e.g. CORP. */
export type DirectoryShortName = string;
/** Directory administrator password. */
export type Password = string;
/** Password of a self-managed directory account used by AD Connector. */
export type ConnectPassword = string;
/** Password of a directory user whose password is being reset. */
export type UserPassword = string;
/** Trust relationship password. */
export type TrustPassword = string;
/** One-time password used to join a computer to a directory. */
export type ComputerPassword = string;
/** Free-form directory description. */
export type Description = string;
/** Alias of a directory, used to build its access URL. */
export type AliasName = string;
/** Access URL of a directory, e.g. http://alias.awsapps.com. */
export type AccessUrl = string;
/** AWS Region name, e.g. us-east-1. */
export type RegionName = string;
/** Identifier of a VPC. */
export type VpcId = string;
/** Identifier of a subnet. */
export type SubnetId = string;
/** Identifier of a security group. */
export type SecurityGroupId = string;
/** IPv4 address. */
export type IpAddr = string;
/** IPv4 address block in CIDR notation. */
export type CidrIp = string;
/** Name of an Amazon SNS topic. */
export type TopicName = string;
/** Amazon Resource Name of an Amazon SNS topic. */
export type TopicArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of items returned by a paginated call. */
export type PageLimit = number;
/** Maximum number of items returned by a paginated call. */
export type Limit = number;
/** Desired number of domain controllers in a directory. */
export type DesiredNumberOfDomainControllers = number;
/** Fully qualified domain name of a remote domain. */
export type RemoteDomainName = string;
/** Identifier of a schema extension. */
export type SchemaExtensionId = string;
/** Identifier of a registered certificate. */
export type CertificateId = string;
/** PEM-encoded certificate data. */
export type CertificateData = string;
/** Common name of a registered certificate. */
export type CertificateCN = string;
/** Reason reported for the current certificate state. */
export type CertificateStateReason = string;
/** LDIF content applied by a schema extension. */
export type LdifContent = string;
/** Snapshot identifier. */
export type SnapshotId = string;
/** Descriptive name of a snapshot. */
export type SnapshotName = string;
/** Trust identifier. */
export type TrustId = string;
/** Distinguished name of an organizational unit. */
export type OrganizationalUnitDN = string;
/** Name of a CloudWatch log group. */
export type LogGroupName = string;
/** Name of a computer account. */
export type ComputerName = string;
/** Security identifier of a computer account. */
export type SID = string;
/** Name of an LDAP attribute. */
export type AttributeName = string;
/** Value of an LDAP attribute. */
export type AttributeValue = string;
/** User name of a directory account. */
export type UserName = string;
/** User name of a self-managed directory account. */
export type CustomerUserName = string;
/** Name of a directory configuration setting. */
export type DirectoryConfigurationSettingName = string;
/** Value of a directory configuration setting. */
export type DirectoryConfigurationSettingValue = string;
/** URL of an OCSP responder. */
export type OCSPUrl = string;
/** Host name of a RADIUS server. */
export type Server = string;
/** Display label of a RADIUS server configuration. */
export type RadiusDisplayLabel = string;
/** Shared secret of a RADIUS server. */
export type RadiusSharedSecret = string;
/** AWS request identifier. */
export type RequestId = string;
/** Availability Zone name. */
export type AvailabilityZone = string;
/** Reason reported for the current directory stage. */
export type StageReason = string;
/** Reason reported for the current IP route status. */
export type IpRouteStatusReason = string;
/** Reason reported for the current LDAPS status. */
export type LDAPSStatusReason = string;
/** Reason reported for the current schema extension status. */
export type SchemaExtensionStatusReason = string;
/** Reason reported for the current domain controller status. */
export type DomainControllerStatusReason = string;
/** Identifier of a domain controller. */
export type DomainControllerId = string;
/** Initiator of a directory update activity. */
export type InitiatedBy = string;
/** ISO-8601 timestamp. */
export type TStamp = string;
/** Date and time value. */
export type CreatedDateTime = string;
/** Date and time of the last update. */
export type LastUpdatedDateTime = string;
/** Date and time a directory stage was last updated. */
export type StateLastUpdatedDateTime = string;
/** Date and time an address block was added. */
export type AddedDateTime = string;
/** Date and time a log subscription was created. */
export type SubscriptionCreatedDateTime = string;
/** Date and time a schema extension started. */
export type StartDateTime = string;
/** Date and time a schema extension ended. */
export type EndDateTime = string;
/** Date and time a directory was launched. */
export type LaunchTime = string;
/** Date and time a certificate was registered. */
export type CertificateRegisteredDateTime = string;
/** Date and time a certificate expires. */
export type CertificateExpiryDateTime = string;
/** Date and time a directory configuration was requested. */
export type DirectoryConfigurationSettingLastRequestedDateTime = string;
/** Date and time a directory configuration was updated. */
export type DirectoryConfigurationSettingLastUpdatedDateTime = string;
/** Allowed values of a directory configuration setting. */
export type DirectoryConfigurationSettingAllowedValues = string;
/** Data type of a directory configuration setting. */
export type DirectoryConfigurationSettingDataType = string;
/** Type of a directory configuration setting. */
export type DirectoryConfigurationSettingType = string;
/** Status message of a directory configuration request. */
export type DirectoryConfigurationSettingRequestStatusMessage = string;

/** Size of a directory. */
export type DirectorySize = "Small" | "Large";
/** Edition of a Managed Microsoft AD directory. */
export type DirectoryEdition = "Enterprise" | "Standard";
/** Type of a directory. */
export type DirectoryType = "SimpleAD" | "ADConnector" | "MicrosoftAD" | "SharedMicrosoftAD";
/** Stage of a directory lifecycle. */
export type DirectoryStage =
  | "Requested"
  | "Creating"
  | "Created"
  | "Active"
  | "Inoperable"
  | "Impaired"
  | "Restoring"
  | "RestoreFailed"
  | "Deleting"
  | "Deleted"
  | "Failed";
/** Status of a directory share. */
export type ShareStatus =
  | "Shared"
  | "PendingAcceptance"
  | "Rejected"
  | "Rejecting"
  | "RejectFailed"
  | "Sharing"
  | "ShareFailed"
  | "Deleted"
  | "Deleting";
/** Method used to share a directory. */
export type ShareMethod = "ORGANIZATIONS" | "HANDSHAKE";
/** Type of client authentication supported by a directory. */
export type ClientAuthenticationType = "SmartCard" | "SmartCardOrPassword";
/** Status of a client authentication type. */
export type ClientAuthenticationStatus = "Enabled" | "Disabled";
/** Type of LDAP security. */
export type LDAPSType = "Client";
/** Status of LDAP security. */
export type LDAPSStatus = "Enabling" | "Enabled" | "EnableFailed" | "Disabled";
/** State of a registered certificate. */
export type CertificateState =
  | "Registering"
  | "Registered"
  | "RegisterFailed"
  | "Deregistering"
  | "Deregistered"
  | "DeregisterFailed";
/** Function performed by a registered certificate. */
export type CertificateType = "ClientCertAuth" | "ClientLDAPS";
/** Status of a log subscription topic. */
export type TopicStatus = "Registered" | "Topic not found" | "Failed" | "Deleted";
/** Status of a directory snapshot or RADIUS configuration. */
export type RadiusStatus = "Creating" | "Completed" | "Failed";
/** Replication scope of a conditional forwarder. */
export type ReplicationScope = "Domain";
/** Status of an IP route. */
export type IpRouteStatusMsg = "Adding" | "Added" | "Removing" | "Removed" | "AddFailed" | "RemoveFailed";
/** Direction of a trust relationship. */
export type TrustDirection = "One-Way: Outgoing" | "One-Way: Incoming" | "Two-Way";
/** Type of a trust relationship. */
export type TrustType = "Forest" | "External";
/** Selective authentication setting of a trust. */
export type SelectiveAuth = "Enabled" | "Disabled";
/** Operating system version of a directory. */
export type OSVersion = "SERVER_2012" | "SERVER_2019";
/** Type of a replicated Region. */
export type RegionType = "Primary" | "Additional";
/** Status of a directory setting. */
export type DirectoryConfigurationStatus =
  | "Requested"
  | "Updating"
  | "Updated"
  | "Failed"
  | "Default";
/** Status of a schema extension. */
export type SchemaExtensionStatus =
  | "Initializing"
  | "CreatingSnapshot"
  | "UpdatingSchema"
  | "Replicating"
  | "CancelInProgress"
  | "RollbackInProgress"
  | "Cancelled"
  | "Failed"
  | "Completed";
/** Status of a domain controller. */
export type DomainControllerStatus = "Creating" | "Active" | "Impaired" | "Restoring" | "Deleting" | "Deleted" | "Failed";
/** Protocol used to authenticate against a RADIUS server. */
export type RadiusAuthenticationProtocol = "PAP" | "CHAP" | "MS-CHAPv1" | "MS-CHAPv2";
/** Type of directory update. */
export type UpdateType = "OS";

/** A key-value pair attached to a directory. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One or more tags applied to a directory. */
export type Tags = Tag[];

/** Keys of the tags to remove from a directory. */
export type TagKeys = string[];

/** A named LDAP attribute of a directory object. */
export interface Attribute {
  Name: AttributeName;
  Value: AttributeValue;
}

/** LDAP attributes applied to a computer account. */
export type Attributes = Attribute[];

/** IP address block routed to a directory, in CIDR notation. */
export interface IpRoute {
  CidrIp?: CidrIp;
  Description?: Description;
}

/** IP address blocks to add to a directory. */
export type IpRoutes = IpRoute[];

/** Information about one routed IP address block. */
export interface IpRouteInfo {
  DirectoryId?: DirectoryId;
  CidrIp?: CidrIp;
  IpRouteStatusMsg?: IpRouteStatusMsg;
  AddedDateTime?: AddedDateTime;
  IpRouteStatusReason?: IpRouteStatusReason;
  Description?: Description;
}

/** A list of routed IP address blocks. */
export type IpRoutesInfo = IpRouteInfo[];

/** VPC settings of a directory. */
export interface DirectoryVpcSettings {
  VpcId: VpcId;
  SubnetIds: SubnetId[];
}

/** VPC information returned for a directory. */
export interface DirectoryVpcSettingsDescription {
  VpcId?: VpcId;
  SubnetIds?: SubnetId[];
  SecurityGroupId?: SecurityGroupId;
  AvailabilityZones?: AvailabilityZone[];
}

/** Subnet identifiers in a VPC. */
export type SubnetIds = SubnetId[];

/** IP addresses of DNS servers. */
export type DnsIpAddrs = IpAddr[];

/** IP addresses of a set of servers. */
export type IpAddrs = IpAddr[];

/** List of Availability Zones. */
export type AvailabilityZones = AvailabilityZone[];

/** Connection settings used to create an AD Connector. */
export interface DirectoryConnectSettings {
  VpcId: VpcId;
  SubnetIds: SubnetIds;
  CustomerDnsIps: DnsIpAddrs;
  CustomerUserName: UserName;
}

/** Connection settings returned for an AD Connector directory. */
export interface DirectoryConnectSettingsDescription {
  VpcId?: VpcId;
  SubnetIds?: SubnetId[];
  CustomerUserName?: UserName;
  SecurityGroupId?: SecurityGroupId;
  AvailabilityZones?: AvailabilityZone[];
  ConnectIps?: IpAddrs[];
}

/** Information about a computer account in a directory. */
export interface Computer {
  ComputerId?: SID;
  ComputerName?: ComputerName;
  ComputerAttributes?: Attributes;
}

/** A conditional forwarder pointing at a remote domain. */
export interface ConditionalForwarder {
  RemoteDomainName?: RemoteDomainName;
  DnsIpAddrs?: DnsIpAddrs;
  ReplicationScope?: ReplicationScope;
}

/** List of conditional forwarders. */
export type ConditionalForwarders = ConditionalForwarder[];

/** Fully qualified names of remote domains. */
export type RemoteDomainNames = RemoteDomainName[];

/** List of Amazon SNS topic names. */
export type TopicNames = TopicName[];

/** Association between an Amazon SNS topic and a directory. */
export interface EventTopic {
  DirectoryId?: DirectoryId;
  TopicName?: TopicName;
  TopicArn?: TopicArn;
  CreatedDateTime?: CreatedDateTime;
  Status?: TopicStatus;
}

/** List of event topic associations. */
export type EventTopics = EventTopic[];

/** Information about a client authentication method of a directory. */
export interface ClientAuthenticationSettingInfo {
  Type?: ClientAuthenticationType;
  Status?: ClientAuthenticationStatus;
  LastUpdatedDateTime?: LastUpdatedDateTime;
}

/** List of client authentication methods. */
export type ClientAuthenticationSettingsInfo = ClientAuthenticationSettingInfo[];

/** General information about one certificate. */
export interface CertificateInfo {
  CertificateId?: CertificateId;
  CommonName?: CertificateCN;
  State?: CertificateState;
  ExpiryDateTime?: CertificateExpiryDateTime;
  Type?: CertificateType;
}

/** List of certificates. */
export type CertificatesInfo = CertificateInfo[];

/** Client certificate authentication settings of a registered certificate. */
export interface ClientCertAuthSettings {
  OCSPUrl?: OCSPUrl;
}

/** Detailed information about a registered certificate. */
export interface Certificate {
  CertificateId?: CertificateId;
  State?: CertificateState;
  StateReason?: CertificateStateReason;
  CommonName?: CertificateCN;
  RegisteredDateTime?: CertificateRegisteredDateTime;
  ExpiryDateTime?: CertificateExpiryDateTime;
  Type?: CertificateType;
  ClientCertAuthSettings?: ClientCertAuthSettings;
}

/** Limits of directories allowed in the current Region. */
export interface DirectoryLimits {
  CloudOnlyDirectoriesLimit?: Limit;
  CloudOnlyDirectoriesCurrentCount?: Limit;
  CloudOnlyDirectoriesLimitReached?: CloudOnlyDirectoriesLimitReached;
  CloudOnlyMicrosoftADLimit?: Limit;
  CloudOnlyMicrosoftADCurrentCount?: Limit;
  CloudOnlyMicrosoftADLimitReached?: CloudOnlyDirectoriesLimitReached;
  ConnectedDirectoriesLimit?: Limit;
  ConnectedDirectoriesCurrentCount?: Limit;
  ConnectedDirectoriesLimitReached?: ConnectedDirectoriesLimitReached;
}

/** Whether the cloud-only directory limit has been reached. */
export type CloudOnlyDirectoriesLimitReached = boolean;
/** Whether the connected directory limit has been reached. */
export type ConnectedDirectoriesLimitReached = boolean;
/** Whether the manual snapshot limit has been reached. */
export type ManualSnapshotsLimitReached = boolean;

/** Manual snapshot limits of a directory. */
export interface SnapshotLimits {
  ManualSnapshotsLimit?: Limit;
  ManualSnapshotsCurrentCount?: Limit;
  ManualSnapshotsLimitReached?: ManualSnapshotsLimitReached;
}

/** A directory snapshot. */
export interface Snapshot {
  DirectoryId?: DirectoryId;
  SnapshotId?: SnapshotId;
  Type?: SnapshotType;
  Name?: SnapshotName;
  StartTime?: StartDateTime;
}

/** Type of a directory snapshot. */
export type SnapshotType = "Auto" | "Manual";

/** List of snapshot identifiers. */
export type SnapshotIds = SnapshotId[];

/** List of directory snapshots. */
export type Snapshots = Snapshot[];

/** A directory trust relationship. */
export interface Trust {
  DirectoryId?: DirectoryId;
  TrustId?: TrustId;
  RemoteDomainName?: RemoteDomainName;
  TrustType?: TrustType;
  TrustDirection?: TrustDirection;
  TrustState?: TrustState;
  CreatedDateTime?: CreatedDateTime;
  LastUpdatedDateTime?: LastUpdatedDateTime;
  StateLastUpdatedDateTime?: StateLastUpdatedDateTime;
  TrustStateReason?: TrustStateReason;
  SelectiveAuth?: SelectiveAuth;
}

/** State of a trust relationship. */
export type TrustState =
  | "Creating"
  | "Created"
  | "Deleting"
  | "Deleted"
  | "Failed"
  | "Verifying"
  | "VerifyFailed"
  | "Verified"
  | "UpdateFailed"
  | "Updating"
  | "Updated"
  | "Canceled"
  | "Rejected"
  | "Rejecting"
  | "RejectFailed";

/** Reason reported for the current trust state. */
export type TrustStateReason = string;

/** List of trust identifiers. */
export type TrustIds = TrustId[];

/** List of trust relationships. */
export type Trusts = Trust[];

/** A directory update activity. */
export interface UpdateInfoEntry {
  Region?: RegionName;
  Status?: UpdateStatus;
  StatusReason?: UpdateStatusReason;
  InitiatedBy?: InitiatedBy;
  NewValue?: UpdateValue;
  PreviousValue?: UpdateValue;
  StartDateTime?: StartDateTime;
  LastUpdatedDateTime?: LastUpdatedDateTime;
}

/** List of directory update activities. */
export type UpdateActivities = UpdateInfoEntry[];

/** Status of a directory update activity. */
export type UpdateStatus =
  | "Updating"
  | "Updated"
  | "UpdateFailed"
  | "UpdateCancelled"
  | "UpdateUnsupported";

/** Reason reported for the current update status. */
export type UpdateStatusReason = string;

/** Value of a directory setting before or after an update. */
export interface UpdateValue {
  OSUpdateSettings?: OSUpdateSettings;
}

/** Operating system update settings of a directory. */
export interface OSUpdateSettings {
  OSVersion?: OSVersion;
}

/** A configurable setting of a directory. */
export interface Setting {
  Name: DirectoryConfigurationSettingName;
  Value: DirectoryConfigurationSettingValue;
}

/** List of directory settings. */
export type Settings = Setting[];

/** One directory setting returned by DescribeSettings. */
export interface SettingEntry {
  Type?: DirectoryConfigurationSettingType;
  Name?: DirectoryConfigurationSettingName;
  AllowedValues?: DirectoryConfigurationSettingAllowedValues;
  AppliedValue?: DirectoryConfigurationSettingValue;
  RequestedValue?: DirectoryConfigurationSettingValue;
  RequestStatus?: DirectoryConfigurationStatus;
  RequestDetailedStatus?: DirectoryConfigurationSettingRequestDetailedStatus;
  RequestStatusMessage?: DirectoryConfigurationSettingRequestStatusMessage;
  LastRequestedDateTime?: DirectoryConfigurationSettingLastRequestedDateTime;
  LastUpdatedDateTime?: DirectoryConfigurationSettingLastUpdatedDateTime;
  DataType?: DirectoryConfigurationSettingDataType;
}

/** Detailed status of a directory configuration request. */
export interface DirectoryConfigurationSettingRequestDetailedStatus {
  [key: string]: DirectoryConfigurationStatus;
}

/** List of directory setting entries. */
export type SettingEntries = SettingEntry[];

/** LDAPS settings of a directory. */
export interface LDAPSSettingInfo {
  LDAPSStatus?: LDAPSStatus;
  LDAPSStatusReason?: LDAPSStatusReason;
  LastUpdatedDateTime?: LastUpdatedDateTime;
}

/** List of LDAPS settings. */
export type LDAPSSettingsInfo = LDAPSSettingInfo[];

/** A replicated Region of a directory. */
export interface RegionDescription {
  DirectoryId?: DirectoryId;
  RegionName?: RegionName;
  RegionType?: RegionType;
  Status?: DirectoryStage;
  VpcSettings?: DirectoryVpcSettings;
  DesiredNumberOfDomainControllers?: DesiredNumberOfDomainControllers;
  LaunchTime?: LaunchTime;
  StatusLastUpdatedDateTime?: StateLastUpdatedDateTime;
  LastUpdatedDateTime?: LastUpdatedDateTime;
}

/** List of replicated Regions. */
export type RegionsDescription = RegionDescription[];

/** Regions configured for multi-Region replication. */
export interface RegionsInfo {
  PrimaryRegion?: RegionName;
  AdditionalRegions?: AdditionalRegions;
}

/** Additional Regions a directory is replicated to. */
export type AdditionalRegions = RegionName[];

/** Log subscription of a directory. */
export interface LogSubscription {
  DirectoryId?: DirectoryId;
  LogGroupName?: LogGroupName;
  SubscriptionCreatedDateTime?: SubscriptionCreatedDateTime;
}

/** List of log subscriptions. */
export type LogSubscriptions = LogSubscription[];

/** Schema extension applied to a directory. */
export interface SchemaExtensionInfo {
  DirectoryId?: DirectoryId;
  SchemaExtensionId?: SchemaExtensionId;
  Description?: Description;
  SchemaExtensionStatus?: SchemaExtensionStatus;
  SchemaExtensionStatusReason?: SchemaExtensionStatusReason;
  StartDateTime?: StartDateTime;
  EndDateTime?: EndDateTime;
}

/** List of schema extensions. */
export type SchemaExtensionsInfo = SchemaExtensionInfo[];

/** Details about a shared directory in the directory owner account. */
export interface SharedDirectory {
  OwnerAccountId?: AccountId;
  OwnerDirectoryId?: DirectoryId;
  ShareMethod?: ShareMethod;
  SharedAccountId?: AccountId;
  SharedDirectoryId?: SharedDirectoryId;
  ShareStatus?: ShareStatus;
  ShareNotes?: Notes;
  CreatedDateTime?: CreatedDateTime;
  LastUpdatedDateTime?: LastUpdatedDateTime;
}

/** List of shared directories. */
export type SharedDirectories = SharedDirectory[];

/** Target of a directory share request. */
export interface ShareTarget {
  Id: AccountId;
  Type: ShareTargetType;
}

/** Type of a directory share target. */
export type ShareTargetType = "ACCOUNT";

/** Target of an unshare request. */
export interface UnshareTarget {
  Id: AccountId;
  Type: UnshareTargetType;
}

/** Type of a directory unshare target. */
export type UnshareTargetType = "ACCOUNT";

/** Notes attached to a directory share request. */
export type Notes = string;

/** Owner account details of a shared directory. */
export interface OwnerDirectoryDescription {
  DirectoryId?: DirectoryId;
  AccountId?: AccountId;
  DnsIpAddrs?: DnsIpAddrs;
  VpcSettings?: DirectoryVpcSettingsDescription;
  RadiusSettings?: RadiusSettings;
  RadiusStatus?: RadiusStatus;
}

/** RADIUS server configuration of a directory. */
export interface RadiusSettings {
  RadiusServers?: Servers;
  RadiusPort?: PortNumber;
  RadiusTimeout?: RadiusTimeout;
  RadiusRetries?: RadiusRetries;
  SharedSecret?: RadiusSharedSecret;
  AuthenticationProtocol?: RadiusAuthenticationProtocol;
  DisplayLabel?: RadiusDisplayLabel;
  UseSameUsername?: UseSameUsername;
}

/** Host names of RADIUS servers. */
export type Servers = Server[];

/** Port the RADIUS server listens on. */
export type PortNumber = number;

/** Seconds to wait for the RADIUS server to respond. */
export type RadiusTimeout = number;

/** Number of attempts to contact the RADIUS server. */
export type RadiusRetries = number;

/** Whether the same user name is used for RADIUS authentication. */
export type UseSameUsername = boolean;

/** Detailed information about a directory. */
export interface DirectoryDescription {
  DirectoryId?: DirectoryId;
  Name?: DirectoryName;
  ShortName?: DirectoryShortName;
  Size?: DirectorySize;
  Edition?: DirectoryEdition;
  Alias?: AliasName;
  AccessUrl?: AccessUrl;
  Description?: Description;
  DnsIpAddrs?: DnsIpAddrs;
  Stage?: DirectoryStage;
  ShareStatus?: ShareStatus;
  ShareMethod?: ShareMethod;
  ShareNotes?: Notes;
  LaunchTime?: LaunchTime;
  StageLastUpdatedDateTime?: LastUpdatedDateTime;
  Type?: DirectoryType;
  VpcSettings?: DirectoryVpcSettingsDescription;
  ConnectSettings?: DirectoryConnectSettingsDescription;
  RadiusSettings?: RadiusSettings;
  RadiusStatus?: RadiusStatus;
  StageReason?: StageReason;
  SsoEnabled?: SsoEnabled;
  DesiredNumberOfDomainControllers?: DesiredNumberOfDomainControllers;
  OwnerDirectoryDescription?: OwnerDirectoryDescription;
  RegionsInfo?: RegionsInfo;
  OsVersion?: OSVersion;
}

/** Whether single sign-on is enabled for a directory. */
export type SsoEnabled = boolean;

/** List of directory descriptions. */
export type DirectoryDescriptions = DirectoryDescription[];

/** List of directory identifiers. */
export type DirectoryIds = DirectoryId[];

/** Domain controller of a directory. */
export interface DomainController {
  DirectoryId?: DirectoryId;
  DomainControllerId?: DomainControllerId;
  DnsIpAddr?: IpAddr;
  VpcId?: VpcId;
  SubnetId?: SubnetId;
  AvailabilityZone?: AvailabilityZone;
  Status?: DomainControllerStatus;
  StatusReason?: DomainControllerStatusReason;
  LaunchTime?: LaunchTime;
  StatusLastUpdatedDateTime?: LastUpdatedDateTime;
}

/** List of domain controllers. */
export type DomainControllers = DomainController[];

/** List of domain controller identifiers. */
export type DomainControllerIds = DomainControllerId[];

export interface AcceptSharedDirectoryRequest extends JsonObject {
  SharedDirectoryId: DirectoryId;
}

export interface AcceptSharedDirectoryResult extends JsonObject {
  SharedDirectory?: SharedDirectory;
}

export interface AddIpRoutesRequest extends JsonObject {
  DirectoryId: DirectoryId;
  IpRoutes: IpRoutes;
  UpdateSecurityGroupForDirectoryControllers?: UpdateSecurityGroupForDirectoryControllers;
}

/** Whether the security group of the directory controllers is updated. */
export type UpdateSecurityGroupForDirectoryControllers = boolean;

export interface AddIpRoutesResult extends JsonObject {}

export interface AddRegionRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RegionName: RegionName;
  VPCSettings: DirectoryVpcSettings;
}

export interface AddRegionResult extends JsonObject {}

export interface AddTagsToResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  Tags: Tags;
}

export interface AddTagsToResourceResult extends JsonObject {}

export interface CancelSchemaExtensionRequest extends JsonObject {
  DirectoryId: DirectoryId;
  SchemaExtensionId: SchemaExtensionId;
}

export interface CancelSchemaExtensionResult extends JsonObject {}

export interface ConnectDirectoryRequest extends JsonObject {
  Name: DirectoryName;
  ShortName?: DirectoryShortName;
  Password: ConnectPassword;
  Description?: Description;
  Size: DirectorySize;
  ConnectSettings: DirectoryConnectSettings;
  Tags?: Tags;
}

export interface ConnectDirectoryResult extends JsonObject {
  DirectoryId?: DirectoryId;
}

export interface CreateAliasRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Alias: AliasName;
}

export interface CreateAliasResult extends JsonObject {
  DirectoryId?: DirectoryId;
  Alias?: AliasName;
}

export interface CreateComputerRequest extends JsonObject {
  DirectoryId: DirectoryId;
  ComputerName: ComputerName;
  Password: ComputerPassword;
  OrganizationalUnitDistinguishedName?: OrganizationalUnitDN;
  ComputerAttributes?: Attributes;
}

export interface CreateComputerResult extends JsonObject {
  Computer?: Computer;
}

export interface CreateConditionalForwarderRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
  DnsIpAddrs: DnsIpAddrs;
}

export interface CreateConditionalForwarderResult extends JsonObject {}

export interface CreateDirectoryRequest extends JsonObject {
  Name: DirectoryName;
  ShortName?: DirectoryShortName;
  Password: Password;
  Description?: Description;
  Size: DirectorySize;
  VpcSettings?: DirectoryVpcSettings;
  Tags?: Tags;
}

export interface CreateDirectoryResult extends JsonObject {
  DirectoryId?: DirectoryId;
}

export interface CreateLogSubscriptionRequest extends JsonObject {
  DirectoryId: DirectoryId;
  LogGroupName: LogGroupName;
}

export interface CreateLogSubscriptionResult extends JsonObject {}

export interface CreateMicrosoftADRequest extends JsonObject {
  Name: DirectoryName;
  ShortName?: DirectoryShortName;
  Password: Password;
  Description?: Description;
  VpcSettings: DirectoryVpcSettings;
  Edition?: DirectoryEdition;
  Tags?: Tags;
}

export interface CreateMicrosoftADResult extends JsonObject {
  DirectoryId?: DirectoryId;
}

export interface CreateSnapshotRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Name?: SnapshotName;
}

export interface CreateSnapshotResult extends JsonObject {
  SnapshotId?: SnapshotId;
}

export interface CreateTrustRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
  TrustPassword: TrustPassword;
  TrustDirection: TrustDirection;
  TrustType?: TrustType;
  ConditionalForwarderIpAddrs?: DnsIpAddrs;
  SelectiveAuth?: SelectiveAuth;
}

export interface CreateTrustResult extends JsonObject {
  TrustId?: TrustId;
}

export interface DeleteConditionalForwarderRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
}

export interface DeleteConditionalForwarderResult extends JsonObject {}

export interface DeleteDirectoryRequest extends JsonObject {
  DirectoryId: DirectoryId;
}

export interface DeleteDirectoryResult extends JsonObject {
  DirectoryId?: DirectoryId;
}

export interface DeleteLogSubscriptionRequest extends JsonObject {
  DirectoryId: DirectoryId;
}

export interface DeleteLogSubscriptionResult extends JsonObject {}

export interface DeleteSnapshotRequest extends JsonObject {
  SnapshotId: SnapshotId;
}

export interface DeleteSnapshotResult extends JsonObject {
  SnapshotId?: SnapshotId;
}

export interface DeleteTrustRequest extends JsonObject {
  TrustId: TrustId;
  DeleteAssociatedConditionalForwarder?: DeleteAssociatedConditionalForwarder;
}

/** Whether the associated conditional forwarder is deleted with the trust. */
export type DeleteAssociatedConditionalForwarder = boolean;

export interface DeleteTrustResult extends JsonObject {
  TrustId?: TrustId;
}

export interface DeregisterCertificateRequest extends JsonObject {
  DirectoryId: DirectoryId;
  CertificateId: CertificateId;
}

export interface DeregisterCertificateResult extends JsonObject {}

export interface DeregisterEventTopicRequest extends JsonObject {
  DirectoryId: DirectoryId;
  TopicName: TopicName;
}

export interface DeregisterEventTopicResult extends JsonObject {}

export interface DescribeCertificateRequest extends JsonObject {
  DirectoryId: DirectoryId;
  CertificateId: CertificateId;
}

export interface DescribeCertificateResult extends JsonObject {
  Certificate?: Certificate;
}

export interface DescribeClientAuthenticationSettingsRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Type?: ClientAuthenticationType;
  NextToken?: NextToken;
  Limit?: PageLimit;
}

export interface DescribeClientAuthenticationSettingsResult extends JsonObject {
  ClientAuthenticationSettingsInfo?: ClientAuthenticationSettingsInfo;
  NextToken?: NextToken;
}

export interface DescribeConditionalForwardersRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RemoteDomainNames?: RemoteDomainNames;
}

export interface DescribeConditionalForwardersResult extends JsonObject {
  ConditionalForwarders?: ConditionalForwarders;
}

export interface DescribeDirectoriesRequest extends JsonObject {
  DirectoryIds?: DirectoryIds;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface DescribeDirectoriesResult extends JsonObject {
  DirectoryDescriptions?: DirectoryDescriptions;
  NextToken?: NextToken;
}

export interface DescribeDomainControllersRequest extends JsonObject {
  DirectoryId: DirectoryId;
  DomainControllerIds?: DomainControllerIds;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface DescribeDomainControllersResult extends JsonObject {
  DomainControllers?: DomainControllers;
  NextToken?: NextToken;
}

export interface DescribeEventTopicsRequest extends JsonObject {
  DirectoryId?: DirectoryId;
  TopicNames?: TopicNames;
}

export interface DescribeEventTopicsResult extends JsonObject {
  EventTopics?: EventTopics;
}

export interface DescribeLDAPSSettingsRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Type?: LDAPSType;
  NextToken?: NextToken;
  Limit?: PageLimit;
}

export interface DescribeLDAPSSettingsResult extends JsonObject {
  LDAPSSettingsInfo?: LDAPSSettingsInfo;
  NextToken?: NextToken;
}

export interface DescribeRegionsRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RegionName?: RegionName;
  NextToken?: NextToken;
}

export interface DescribeRegionsResult extends JsonObject {
  RegionsDescription?: RegionsDescription;
  NextToken?: NextToken;
}

export interface DescribeSettingsRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Status?: DirectoryConfigurationStatus;
  NextToken?: NextToken;
}

export interface DescribeSettingsResult extends JsonObject {
  DirectoryId?: DirectoryId;
  SettingEntries?: SettingEntries;
  NextToken?: NextToken;
}

export interface DescribeSharedDirectoriesRequest extends JsonObject {
  OwnerDirectoryId: DirectoryId;
  SharedDirectoryIds?: DirectoryIds;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface DescribeSharedDirectoriesResult extends JsonObject {
  SharedDirectories?: SharedDirectories;
  NextToken?: NextToken;
}

export interface DescribeSnapshotsRequest extends JsonObject {
  DirectoryId?: DirectoryId;
  SnapshotIds?: SnapshotIds;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface DescribeSnapshotsResult extends JsonObject {
  Snapshots?: Snapshots;
  NextToken?: NextToken;
}

export interface DescribeTrustsRequest extends JsonObject {
  DirectoryId?: DirectoryId;
  TrustIds?: TrustIds;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface DescribeTrustsResult extends JsonObject {
  Trusts?: Trusts;
  NextToken?: NextToken;
}

export interface DescribeUpdateDirectoryRequest extends JsonObject {
  DirectoryId: DirectoryId;
  UpdateType: UpdateType;
  RegionName?: RegionName;
  NextToken?: NextToken;
}

export interface DescribeUpdateDirectoryResult extends JsonObject {
  UpdateActivities?: UpdateActivities;
  NextToken?: NextToken;
}

export interface DisableClientAuthenticationRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Type: ClientAuthenticationType;
}

export interface DisableClientAuthenticationResult extends JsonObject {}

export interface DisableLDAPSRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Type: LDAPSType;
}

export interface DisableLDAPSResult extends JsonObject {}

export interface DisableRadiusRequest extends JsonObject {
  DirectoryId: DirectoryId;
}

export interface DisableRadiusResult extends JsonObject {}

export interface DisableSsoRequest extends JsonObject {
  DirectoryId: DirectoryId;
  UserName?: UserName;
  Password?: ConnectPassword;
}

export interface DisableSsoResult extends JsonObject {}

export interface EnableClientAuthenticationRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Type: ClientAuthenticationType;
}

export interface EnableClientAuthenticationResult extends JsonObject {}

export interface EnableLDAPSRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Type: LDAPSType;
}

export interface EnableLDAPSResult extends JsonObject {}

export interface EnableRadiusRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RadiusSettings: RadiusSettings;
}

export interface EnableRadiusResult extends JsonObject {}

export interface EnableSsoRequest extends JsonObject {
  DirectoryId: DirectoryId;
  UserName?: UserName;
  Password?: ConnectPassword;
}

export interface EnableSsoResult extends JsonObject {}

export interface GetDirectoryLimitsRequest extends JsonObject {}

export interface GetDirectoryLimitsResult extends JsonObject {
  DirectoryLimits?: DirectoryLimits;
}

export interface GetSnapshotLimitsRequest extends JsonObject {
  DirectoryId: DirectoryId;
}

export interface GetSnapshotLimitsResult extends JsonObject {
  SnapshotLimits?: SnapshotLimits;
}

export interface ListCertificatesRequest extends JsonObject {
  DirectoryId: DirectoryId;
  NextToken?: NextToken;
  Limit?: PageLimit;
}

export interface ListCertificatesResult extends JsonObject {
  NextToken?: NextToken;
  CertificatesInfo?: CertificatesInfo;
}

export interface ListIpRoutesRequest extends JsonObject {
  DirectoryId: DirectoryId;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface ListIpRoutesResult extends JsonObject {
  IpRoutesInfo?: IpRoutesInfo;
  NextToken?: NextToken;
}

export interface ListLogSubscriptionsRequest extends JsonObject {
  DirectoryId?: DirectoryId;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface ListLogSubscriptionsResult extends JsonObject {
  LogSubscriptions?: LogSubscriptions;
  NextToken?: NextToken;
}

export interface ListSchemaExtensionsRequest extends JsonObject {
  DirectoryId: DirectoryId;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface ListSchemaExtensionsResult extends JsonObject {
  SchemaExtensionsInfo?: SchemaExtensionsInfo;
  NextToken?: NextToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  NextToken?: NextToken;
  Limit?: Limit;
}

export interface ListTagsForResourceResult extends JsonObject {
  Tags?: Tags;
  NextToken?: NextToken;
}

export interface RegisterCertificateRequest extends JsonObject {
  DirectoryId: DirectoryId;
  CertificateData: CertificateData;
  Type?: CertificateType;
  ClientCertAuthSettings?: ClientCertAuthSettings;
}

export interface RegisterCertificateResult extends JsonObject {
  CertificateId?: CertificateId;
}

export interface RegisterEventTopicRequest extends JsonObject {
  DirectoryId: DirectoryId;
  TopicName: TopicName;
}

export interface RegisterEventTopicResult extends JsonObject {}

export interface RejectSharedDirectoryRequest extends JsonObject {
  SharedDirectoryId: DirectoryId;
}

export interface RejectSharedDirectoryResult extends JsonObject {
  SharedDirectoryId?: DirectoryId;
}

export interface RemoveIpRoutesRequest extends JsonObject {
  DirectoryId: DirectoryId;
  CidrIps: CidrIps;
}

/** IP address blocks to remove from a directory. */
export type CidrIps = CidrIp[];

export interface RemoveIpRoutesResult extends JsonObject {}

export interface RemoveRegionRequest extends JsonObject {
  DirectoryId: DirectoryId;
}

export interface RemoveRegionResult extends JsonObject {}

export interface RemoveTagsFromResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  TagKeys: TagKeys;
}

export interface RemoveTagsFromResourceResult extends JsonObject {}

export interface ResetUserPasswordRequest extends JsonObject {
  DirectoryId: DirectoryId;
  UserName: CustomerUserName;
  NewPassword: UserPassword;
}

export interface ResetUserPasswordResult extends JsonObject {}

export interface RestoreFromSnapshotRequest extends JsonObject {
  SnapshotId: SnapshotId;
}

export interface RestoreFromSnapshotResult extends JsonObject {}

export interface ShareDirectoryRequest extends JsonObject {
  DirectoryId: DirectoryId;
  ShareNotes?: Notes;
  ShareTarget: ShareTarget;
  ShareMethod: ShareMethod;
}

export interface ShareDirectoryResult extends JsonObject {
  SharedDirectoryId?: DirectoryId;
}

export interface StartSchemaExtensionRequest extends JsonObject {
  DirectoryId: DirectoryId;
  CreateSnapshotBeforeSchemaExtension: CreateSnapshotBeforeSchemaExtension;
  LdifContent: LdifContent;
  Description: Description;
}

/** Whether a snapshot is taken before applying a schema extension. */
export type CreateSnapshotBeforeSchemaExtension = boolean;

export interface StartSchemaExtensionResult extends JsonObject {
  SchemaExtensionId?: SchemaExtensionId;
}

export interface UnshareDirectoryRequest extends JsonObject {
  DirectoryId: DirectoryId;
  UnshareTarget: UnshareTarget;
}

export interface UnshareDirectoryResult extends JsonObject {
  SharedDirectoryId?: DirectoryId;
}

export interface UpdateConditionalForwarderRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
  DnsIpAddrs: DnsIpAddrs;
}

export interface UpdateConditionalForwarderResult extends JsonObject {}

export interface UpdateDirectorySetupRequest extends JsonObject {
  DirectoryId: DirectoryId;
  UpdateType: UpdateType;
  OSUpdateSettings?: OSUpdateSettings;
  CreateSnapshotBeforeUpdate?: CreateSnapshotBeforeUpdate;
}

/** Whether a snapshot is taken before updating a directory. */
export type CreateSnapshotBeforeUpdate = boolean;

export interface UpdateDirectorySetupResult extends JsonObject {}

export interface UpdateNumberOfDomainControllersRequest extends JsonObject {
  DirectoryId: DirectoryId;
  DesiredNumber: DesiredNumberOfDomainControllers;
}

export interface UpdateNumberOfDomainControllersResult extends JsonObject {}

export interface UpdateRadiusRequest extends JsonObject {
  DirectoryId: DirectoryId;
  RadiusSettings: RadiusSettings;
}

export interface UpdateRadiusResult extends JsonObject {}

export interface UpdateSettingsRequest extends JsonObject {
  DirectoryId: DirectoryId;
  Settings: Settings;
}

export interface UpdateSettingsResult extends JsonObject {
  DirectoryId?: DirectoryId;
}

export interface UpdateTrustRequest extends JsonObject {
  TrustId: TrustId;
  SelectiveAuth?: SelectiveAuth;
}

export interface UpdateTrustResult extends JsonObject {
  RequestId?: RequestId;
  TrustId?: TrustId;
}

export interface VerifyTrustRequest extends JsonObject {
  TrustId: TrustId;
}

export interface VerifyTrustResult extends JsonObject {
  TrustId?: TrustId;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AcceptSharedDirectory",
  "AddIpRoutes",
  "AddRegion",
  "AddTagsToResource",
  "CancelSchemaExtension",
  "ConnectDirectory",
  "CreateAlias",
  "CreateComputer",
  "CreateConditionalForwarder",
  "CreateDirectory",
  "CreateLogSubscription",
  "CreateMicrosoftAD",
  "CreateSnapshot",
  "CreateTrust",
  "DeleteConditionalForwarder",
  "DeleteDirectory",
  "DeleteLogSubscription",
  "DeleteSnapshot",
  "DeleteTrust",
  "DeregisterCertificate",
  "DeregisterEventTopic",
  "DescribeCertificate",
  "DescribeClientAuthenticationSettings",
  "DescribeConditionalForwarders",
  "DescribeDirectories",
  "DescribeDomainControllers",
  "DescribeEventTopics",
  "DescribeLDAPSSettings",
  "DescribeRegions",
  "DescribeSettings",
  "DescribeSharedDirectories",
  "DescribeSnapshots",
  "DescribeTrusts",
  "DescribeUpdateDirectory",
  "DisableClientAuthentication",
  "DisableLDAPS",
  "DisableRadius",
  "DisableSso",
  "EnableClientAuthentication",
  "EnableLDAPS",
  "EnableRadius",
  "EnableSso",
  "GetDirectoryLimits",
  "GetSnapshotLimits",
  "ListCertificates",
  "ListIpRoutes",
  "ListLogSubscriptions",
  "ListSchemaExtensions",
  "ListTagsForResource",
  "RegisterCertificate",
  "RegisterEventTopic",
  "RejectSharedDirectory",
  "RemoveIpRoutes",
  "RemoveRegion",
  "RemoveTagsFromResource",
  "ResetUserPassword",
  "RestoreFromSnapshot",
  "ShareDirectory",
  "StartSchemaExtension",
  "UnshareDirectory",
  "UpdateConditionalForwarder",
  "UpdateDirectorySetup",
  "UpdateNumberOfDomainControllers",
  "UpdateRadius",
  "UpdateSettings",
  "UpdateTrust",
  "VerifyTrust",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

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
  if (body === null || typeof body !== "object") {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  for (const key of ["__type", "code", "Code"]) {
    const raw = record[key];
    if (typeof raw !== "string" || raw.length === 0) {
      continue;
    }
    const hash = raw.indexOf("#");
    const scoped = hash < 0 ? raw : raw.slice(hash + 1);
    const colon = scoped.lastIndexOf(":");
    return colon < 0 ? scoped : scoped.slice(colon + 1);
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

/**
 * Client for AWS Directory Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper. Every request is
 * origin-locked, every header is validated against CRLF injection, and every
 * payload is hardened against prototype pollution before it is serialized.
 */
export class DsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ds.${region}.amazonaws.com`).replace(/\/+$/, "");
    const headers: Record<string, string> = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
    };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(key, value);
      headers[key] = value;
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const safeBody = body === undefined ? undefined : hardenPayload(body);
    const payload = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request for ${operationId} aborted before it was sent`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        const retryable = RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries;
        if (retryable && !isAborted(external)) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DsApiError || error instanceof UnsafeInputError || isAborted(external)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Accepts a directory sharing request sent from the directory owner account. */
  acceptSharedDirectory(
    body: AcceptSharedDirectoryRequest,
    options?: RequestOptions
  ): Promise<AcceptSharedDirectoryResult> {
    return this.invoke<AcceptSharedDirectoryResult>("AcceptSharedDirectory", body, options);
  }

  /** Adds CIDR address blocks to the routing table of a directory. */
  addIpRoutes(body: AddIpRoutesRequest, options?: RequestOptions): Promise<AddIpRoutesResult> {
    return this.invoke<AddIpRoutesResult>("AddIpRoutes", body, options);
  }

  /** Adds two domain controllers in the specified Region for a directory. */
  addRegion(body: AddRegionRequest, options?: RequestOptions): Promise<AddRegionResult> {
    return this.invoke<AddRegionResult>("AddRegion", body, options);
  }

  /** Adds or overwrites one or more tags for the specified directory. */
  addTagsToResource(
    body: AddTagsToResourceRequest,
    options?: RequestOptions
  ): Promise<AddTagsToResourceResult> {
    return this.invoke<AddTagsToResourceResult>("AddTagsToResource", body, options);
  }

  /** Cancels an in-progress schema extension to a Microsoft AD directory. */
  cancelSchemaExtension(
    body: CancelSchemaExtensionRequest,
    options?: RequestOptions
  ): Promise<CancelSchemaExtensionResult> {
    return this.invoke<CancelSchemaExtensionResult>("CancelSchemaExtension", body, options);
  }

  /** Creates an AD Connector to connect to a self-managed directory. */
  connectDirectory(
    body: ConnectDirectoryRequest,
    options?: RequestOptions
  ): Promise<ConnectDirectoryResult> {
    return this.invoke<ConnectDirectoryResult>("ConnectDirectory", body, options);
  }

  /** Creates an alias for a directory and assigns it to the directory. */
  createAlias(body: CreateAliasRequest, options?: RequestOptions): Promise<CreateAliasResult> {
    return this.invoke<CreateAliasResult>("CreateAlias", body, options);
  }

  /** Creates an Active Directory computer object in the specified directory. */
  createComputer(
    body: CreateComputerRequest,
    options?: RequestOptions
  ): Promise<CreateComputerResult> {
    return this.invoke<CreateComputerResult>("CreateComputer", body, options);
  }

  /** Creates a conditional forwarder associated with your directory. */
  createConditionalForwarder(
    body: CreateConditionalForwarderRequest,
    options?: RequestOptions
  ): Promise<CreateConditionalForwarderResult> {
    return this.invoke<CreateConditionalForwarderResult>("CreateConditionalForwarder", body, options);
  }

  /** Creates a Simple AD directory. */
  createDirectory(
    body: CreateDirectoryRequest,
    options?: RequestOptions
  ): Promise<CreateDirectoryResult> {
    return this.invoke<CreateDirectoryResult>("CreateDirectory", body, options);
  }

  /** Creates a subscription to forward domain controller logs to CloudWatch Logs. */
  createLogSubscription(
    body: CreateLogSubscriptionRequest,
    options?: RequestOptions
  ): Promise<CreateLogSubscriptionResult> {
    return this.invoke<CreateLogSubscriptionResult>("CreateLogSubscription", body, options);
  }

  /** Creates a Managed Microsoft AD directory. */
  createMicrosoftAD(
    body: CreateMicrosoftADRequest,
    options?: RequestOptions
  ): Promise<CreateMicrosoftADResult> {
    return this.invoke<CreateMicrosoftADResult>("CreateMicrosoftAD", body, options);
  }

  /** Creates a snapshot of a Simple AD or Microsoft AD directory. */
  createSnapshot(
    body: CreateSnapshotRequest,
    options?: RequestOptions
  ): Promise<CreateSnapshotResult> {
    return this.invoke<CreateSnapshotResult>("CreateSnapshot", body, options);
  }

  /** Initiates the creation of a trust relationship with an external domain. */
  createTrust(body: CreateTrustRequest, options?: RequestOptions): Promise<CreateTrustResult> {
    return this.invoke<CreateTrustResult>("CreateTrust", body, options);
  }

  /** Deletes a conditional forwarder set up for your directory. */
  deleteConditionalForwarder(
    body: DeleteConditionalForwarderRequest,
    options?: RequestOptions
  ): Promise<DeleteConditionalForwarderResult> {
    return this.invoke<DeleteConditionalForwarderResult>("DeleteConditionalForwarder", body, options);
  }

  /** Deletes an Directory Service directory. */
  deleteDirectory(
    body: DeleteDirectoryRequest,
    options?: RequestOptions
  ): Promise<DeleteDirectoryResult> {
    return this.invoke<DeleteDirectoryResult>("DeleteDirectory", body, options);
  }

  /** Deletes the specified log subscription. */
  deleteLogSubscription(
    body: DeleteLogSubscriptionRequest,
    options?: RequestOptions
  ): Promise<DeleteLogSubscriptionResult> {
    return this.invoke<DeleteLogSubscriptionResult>("DeleteLogSubscription", body, options);
  }

  /** Deletes a directory snapshot. */
  deleteSnapshot(
    body: DeleteSnapshotRequest,
    options?: RequestOptions
  ): Promise<DeleteSnapshotResult> {
    return this.invoke<DeleteSnapshotResult>("DeleteSnapshot", body, options);
  }

  /** Deletes an existing trust relationship between your directory and an external domain. */
  deleteTrust(body: DeleteTrustRequest, options?: RequestOptions): Promise<DeleteTrustResult> {
    return this.invoke<DeleteTrustResult>("DeleteTrust", body, options);
  }

  /** Deletes a registered certificate from the system. */
  deregisterCertificate(
    body: DeregisterCertificateRequest,
    options?: RequestOptions
  ): Promise<DeregisterCertificateResult> {
    return this.invoke<DeregisterCertificateResult>("DeregisterCertificate", body, options);
  }

  /** Removes the specified directory as a publisher to an Amazon SNS topic. */
  deregisterEventTopic(
    body: DeregisterEventTopicRequest,
    options?: RequestOptions
  ): Promise<DeregisterEventTopicResult> {
    return this.invoke<DeregisterEventTopicResult>("DeregisterEventTopic", body, options);
  }

  /** Displays information about a registered certificate. */
  describeCertificate(
    body: DescribeCertificateRequest,
    options?: RequestOptions
  ): Promise<DescribeCertificateResult> {
    return this.invoke<DescribeCertificateResult>("DescribeCertificate", body, options);
  }

  /** Retrieves information about the client authentication types of a directory. */
  describeClientAuthenticationSettings(
    body: DescribeClientAuthenticationSettingsRequest,
    options?: RequestOptions
  ): Promise<DescribeClientAuthenticationSettingsResult> {
    return this.invoke<DescribeClientAuthenticationSettingsResult>(
      "DescribeClientAuthenticationSettings",
      body,
      options,
      { Limit: body.Limit, NextToken: body.NextToken }
    );
  }

  /** Obtains information about the conditional forwarders for this account. */
  describeConditionalForwarders(
    body: DescribeConditionalForwardersRequest,
    options?: RequestOptions
  ): Promise<DescribeConditionalForwardersResult> {
    return this.invoke<DescribeConditionalForwardersResult>(
      "DescribeConditionalForwarders",
      body,
      options
    );
  }

  /** Obtains information about the directories that belong to this account. */
  describeDirectories(
    body: DescribeDirectoriesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeDirectoriesResult> {
    return this.invoke<DescribeDirectoriesResult>("DescribeDirectories", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Provides information about any domain controllers in your directory. */
  describeDomainControllers(
    body: DescribeDomainControllersRequest,
    options?: RequestOptions
  ): Promise<DescribeDomainControllersResult> {
    return this.invoke<DescribeDomainControllersResult>("DescribeDomainControllers", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Obtains information about which Amazon SNS topics receive status messages. */
  describeEventTopics(
    body: DescribeEventTopicsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeEventTopicsResult> {
    return this.invoke<DescribeEventTopicsResult>("DescribeEventTopics", body, options);
  }

  /** Describes the status of LDAP security for the specified directory. */
  describeLDAPSSettings(
    body: DescribeLDAPSSettingsRequest,
    options?: RequestOptions
  ): Promise<DescribeLDAPSSettingsResult> {
    return this.invoke<DescribeLDAPSSettingsResult>("DescribeLDAPSSettings", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Provides information about the Regions configured for multi-Region replication. */
  describeRegions(
    body: DescribeRegionsRequest,
    options?: RequestOptions
  ): Promise<DescribeRegionsResult> {
    return this.invoke<DescribeRegionsResult>("DescribeRegions", body, options, {
      NextToken: body.NextToken,
    });
  }

  /** Retrieves information about the configurable settings for a directory. */
  describeSettings(
    body: DescribeSettingsRequest,
    options?: RequestOptions
  ): Promise<DescribeSettingsResult> {
    return this.invoke<DescribeSettingsResult>("DescribeSettings", body, options);
  }

  /** Returns the shared directories in your account. */
  describeSharedDirectories(
    body: DescribeSharedDirectoriesRequest,
    options?: RequestOptions
  ): Promise<DescribeSharedDirectoriesResult> {
    return this.invoke<DescribeSharedDirectoriesResult>("DescribeSharedDirectories", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Obtains information about the directory snapshots that belong to this account. */
  describeSnapshots(
    body: DescribeSnapshotsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeSnapshotsResult> {
    return this.invoke<DescribeSnapshotsResult>("DescribeSnapshots", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Obtains information about the trust relationships for this account. */
  describeTrusts(
    body: DescribeTrustsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeTrustsResult> {
    return this.invoke<DescribeTrustsResult>("DescribeTrusts", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Describes the updates of a directory for a particular update type. */
  describeUpdateDirectory(
    body: DescribeUpdateDirectoryRequest,
    options?: RequestOptions
  ): Promise<DescribeUpdateDirectoryResult> {
    return this.invoke<DescribeUpdateDirectoryResult>("DescribeUpdateDirectory", body, options, {
      NextToken: body.NextToken,
    });
  }

  /** Disables alternative client authentication methods for the specified directory. */
  disableClientAuthentication(
    body: DisableClientAuthenticationRequest,
    options?: RequestOptions
  ): Promise<DisableClientAuthenticationResult> {
    return this.invoke<DisableClientAuthenticationResult>("DisableClientAuthentication", body, options);
  }

  /** Deactivates LDAP secure calls for the specified directory. */
  disableLDAPS(body: DisableLDAPSRequest, options?: RequestOptions): Promise<DisableLDAPSResult> {
    return this.invoke<DisableLDAPSResult>("DisableLDAPS", body, options);
  }

  /** Disables multi-factor authentication with a RADIUS server for a directory. */
  disableRadius(body: DisableRadiusRequest, options?: RequestOptions): Promise<DisableRadiusResult> {
    return this.invoke<DisableRadiusResult>("DisableRadius", body, options);
  }

  /** Disables single sign-on for a directory. */
  disableSso(body: DisableSsoRequest, options?: RequestOptions): Promise<DisableSsoResult> {
    return this.invoke<DisableSsoResult>("DisableSso", body, options);
  }

  /** Enables alternative client authentication methods for the specified directory. */
  enableClientAuthentication(
    body: EnableClientAuthenticationRequest,
    options?: RequestOptions
  ): Promise<EnableClientAuthenticationResult> {
    return this.invoke<EnableClientAuthenticationResult>("EnableClientAuthentication", body, options);
  }

  /** Activates the switch for the specific directory to always use LDAP secure calls. */
  enableLDAPS(body: EnableLDAPSRequest, options?: RequestOptions): Promise<EnableLDAPSResult> {
    return this.invoke<EnableLDAPSResult>("EnableLDAPS", body, options);
  }

  /** Enables multi-factor authentication with a RADIUS server for a directory. */
  enableRadius(body: EnableRadiusRequest, options?: RequestOptions): Promise<EnableRadiusResult> {
    return this.invoke<EnableRadiusResult>("EnableRadius", body, options);
  }

  /** Enables single sign-on for a directory. */
  enableSso(body: EnableSsoRequest, options?: RequestOptions): Promise<EnableSsoResult> {
    return this.invoke<EnableSsoResult>("EnableSso", body, options);
  }

  /** Obtains directory limit information for the current Region. */
  getDirectoryLimits(options?: RequestOptions): Promise<GetDirectoryLimitsResult> {
    return this.invoke<GetDirectoryLimitsResult>("GetDirectoryLimits", undefined, options);
  }

  /** Obtains the manual snapshot limits for a directory. */
  getSnapshotLimits(
    body: GetSnapshotLimitsRequest,
    options?: RequestOptions
  ): Promise<GetSnapshotLimitsResult> {
    return this.invoke<GetSnapshotLimitsResult>("GetSnapshotLimits", body, options);
  }

  /** Lists all the certificates registered for a secure LDAP or client certificate authentication. */
  listCertificates(
    body: ListCertificatesRequest,
    options?: RequestOptions
  ): Promise<ListCertificatesResult> {
    return this.invoke<ListCertificatesResult>("ListCertificates", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Lists the address blocks that you have added to a directory. */
  listIpRoutes(body: ListIpRoutesRequest, options?: RequestOptions): Promise<ListIpRoutesResult> {
    return this.invoke<ListIpRoutesResult>("ListIpRoutes", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Lists the active log subscriptions for the account. */
  listLogSubscriptions(
    body: ListLogSubscriptionsRequest = {},
    options?: RequestOptions
  ): Promise<ListLogSubscriptionsResult> {
    return this.invoke<ListLogSubscriptionsResult>("ListLogSubscriptions", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Lists all schema extensions applied to a Microsoft AD directory. */
  listSchemaExtensions(
    body: ListSchemaExtensionsRequest,
    options?: RequestOptions
  ): Promise<ListSchemaExtensionsResult> {
    return this.invoke<ListSchemaExtensionsResult>("ListSchemaExtensions", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Lists all tags on a directory. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResult> {
    return this.invoke<ListTagsForResourceResult>("ListTagsForResource", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Registers a certificate for secure LDAP or client certificate authentication. */
  registerCertificate(
    body: RegisterCertificateRequest,
    options?: RequestOptions
  ): Promise<RegisterCertificateResult> {
    return this.invoke<RegisterCertificateResult>("RegisterCertificate", body, options);
  }

  /** Associates a directory with an Amazon SNS topic. */
  registerEventTopic(
    body: RegisterEventTopicRequest,
    options?: RequestOptions
  ): Promise<RegisterEventTopicResult> {
    return this.invoke<RegisterEventTopicResult>("RegisterEventTopic", body, options);
  }

  /** Rejects a directory sharing request sent from the directory owner account. */
  rejectSharedDirectory(
    body: RejectSharedDirectoryRequest,
    options?: RequestOptions
  ): Promise<RejectSharedDirectoryResult> {
    return this.invoke<RejectSharedDirectoryResult>("RejectSharedDirectory", body, options);
  }

  /** Removes IP address blocks from a directory. */
  removeIpRoutes(
    body: RemoveIpRoutesRequest,
    options?: RequestOptions
  ): Promise<RemoveIpRoutesResult> {
    return this.invoke<RemoveIpRoutesResult>("RemoveIpRoutes", body, options);
  }

  /** Stops replication and removes the domain controllers from a Region. */
  removeRegion(body: RemoveRegionRequest, options?: RequestOptions): Promise<RemoveRegionResult> {
    return this.invoke<RemoveRegionResult>("RemoveRegion", body, options);
  }

  /** Removes tags from a directory. */
  removeTagsFromResource(
    body: RemoveTagsFromResourceRequest,
    options?: RequestOptions
  ): Promise<RemoveTagsFromResourceResult> {
    return this.invoke<RemoveTagsFromResourceResult>("RemoveTagsFromResource", body, options);
  }

  /** Resets the password for any user in your directory. */
  resetUserPassword(
    body: ResetUserPasswordRequest,
    options?: RequestOptions
  ): Promise<ResetUserPasswordResult> {
    return this.invoke<ResetUserPasswordResult>("ResetUserPassword", body, options);
  }

  /** Restores a directory using an existing directory snapshot. */
  restoreFromSnapshot(
    body: RestoreFromSnapshotRequest,
    options?: RequestOptions
  ): Promise<RestoreFromSnapshotResult> {
    return this.invoke<RestoreFromSnapshotResult>("RestoreFromSnapshot", body, options);
  }

  /** Shares a specified directory with another account. */
  shareDirectory(
    body: ShareDirectoryRequest,
    options?: RequestOptions
  ): Promise<ShareDirectoryResult> {
    return this.invoke<ShareDirectoryResult>("ShareDirectory", body, options);
  }

  /** Applies a schema extension to a Microsoft AD directory. */
  startSchemaExtension(
    body: StartSchemaExtensionRequest,
    options?: RequestOptions
  ): Promise<StartSchemaExtensionResult> {
    return this.invoke<StartSchemaExtensionResult>("StartSchemaExtension", body, options);
  }

  /** Stops the directory sharing between the directory owner and consumer accounts. */
  unshareDirectory(
    body: UnshareDirectoryRequest,
    options?: RequestOptions
  ): Promise<UnshareDirectoryResult> {
    return this.invoke<UnshareDirectoryResult>("UnshareDirectory", body, options);
  }

  /** Updates a conditional forwarder that has been set up for your directory. */
  updateConditionalForwarder(
    body: UpdateConditionalForwarderRequest,
    options?: RequestOptions
  ): Promise<UpdateConditionalForwarderResult> {
    return this.invoke<UpdateConditionalForwarderResult>("UpdateConditionalForwarder", body, options);
  }

  /** Updates the directory for a particular update type. */
  updateDirectorySetup(
    body: UpdateDirectorySetupRequest,
    options?: RequestOptions
  ): Promise<UpdateDirectorySetupResult> {
    return this.invoke<UpdateDirectorySetupResult>("UpdateDirectorySetup", body, options);
  }

  /** Adds or removes domain controllers to or from the directory. */
  updateNumberOfDomainControllers(
    body: UpdateNumberOfDomainControllersRequest,
    options?: RequestOptions
  ): Promise<UpdateNumberOfDomainControllersResult> {
    return this.invoke<UpdateNumberOfDomainControllersResult>(
      "UpdateNumberOfDomainControllers",
      body,
      options
    );
  }

  /** Updates the RADIUS server information for a directory. */
  updateRadius(body: UpdateRadiusRequest, options?: RequestOptions): Promise<UpdateRadiusResult> {
    return this.invoke<UpdateRadiusResult>("UpdateRadius", body, options);
  }

  /** Updates the configurable settings for the specified directory. */
  updateSettings(
    body: UpdateSettingsRequest,
    options?: RequestOptions
  ): Promise<UpdateSettingsResult> {
    return this.invoke<UpdateSettingsResult>("UpdateSettings", body, options);
  }

  /** Updates the trust set up between your directory and a self-managed Active Directory. */
  updateTrust(body: UpdateTrustRequest, options?: RequestOptions): Promise<UpdateTrustResult> {
    return this.invoke<UpdateTrustResult>("UpdateTrust", body, options);
  }

  /** Verifies a trust relationship between your directory and an external domain. */
  verifyTrust(body: VerifyTrustRequest, options?: RequestOptions): Promise<VerifyTrustResult> {
    return this.invoke<VerifyTrustResult>("VerifyTrust", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DsClientConfig = {}): DsClient {
  return new DsClient(config);
}
