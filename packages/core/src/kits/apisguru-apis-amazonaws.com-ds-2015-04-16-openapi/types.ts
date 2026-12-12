/**
 * Public data types of the AWS Directory Service SDK.
 *
 * Scalars and shapes mirror the OpenAPI document; every request and result
 * interface extends `JsonObject` so callers may attach extra fields.
 */
import type { JsonObject } from "./client";

export type DirectoryId = string;
export type SharedDirectoryId = DirectoryId;
export type OwnerDirectoryId = DirectoryId;
export type AccountId = string;
export type ResourceId = string;
export type DirectoryName = string;
export type DirectoryShortName = string;
export type Password = string;
export type ConnectPassword = string;
export type UserPassword = string;
export type TrustPassword = string;
export type ComputerPassword = string;
export type Description = string;
export type AliasName = string;
export type AccessUrl = string;
export type RegionName = string;
export type VpcId = string;
export type SubnetId = string;
export type SecurityGroupId = string;
export type IpAddr = string;
export type CidrIp = string;
export type TopicName = string;
export type TopicArn = string;
export type NextToken = string;
export type PageLimit = number;
export type Limit = number;
export type DesiredNumberOfDomainControllers = number;
export type RemoteDomainName = string;
export type SchemaExtensionId = string;
export type CertificateId = string;
export type CertificateData = string;
export type CertificateCN = string;
export type CertificateStateReason = string;
export type LdifContent = string;
export type SnapshotId = string;
export type SnapshotName = string;
export type TrustId = string;
export type OrganizationalUnitDN = string;
export type LogGroupName = string;
export type ComputerName = string;
export type SID = string;
export type AttributeName = string;
export type AttributeValue = string;
export type UserName = string;
export type CustomerUserName = string;
export type DirectoryConfigurationSettingName = string;
export type DirectoryConfigurationSettingValue = string;
export type OCSPUrl = string;
export type Server = string;
export type RadiusDisplayLabel = string;
export type RadiusSharedSecret = string;
export type RequestId = string;
export type AvailabilityZone = string;
export type StageReason = string;
export type IpRouteStatusReason = string;
export type LDAPSStatusReason = string;
export type SchemaExtensionStatusReason = string;
export type DomainControllerStatusReason = string;
export type DomainControllerId = string;
export type InitiatedBy = string;
export type CreatedDateTime = string;
export type LastUpdatedDateTime = string;
export type StateLastUpdatedDateTime = string;
export type AddedDateTime = string;
export type SubscriptionCreatedDateTime = string;
export type StartDateTime = string;
export type EndDateTime = string;
export type LaunchTime = string;
export type CertificateRegisteredDateTime = string;
export type CertificateExpiryDateTime = string;
export type DirectoryConfigurationSettingLastRequestedDateTime = string;
export type DirectoryConfigurationSettingLastUpdatedDateTime = string;
export type DirectoryConfigurationSettingAllowedValues = string;
export type DirectoryConfigurationSettingDataType = string;
export type DirectoryConfigurationSettingType = string;
export type DirectoryConfigurationSettingRequestStatusMessage = string;
export type Notes = string;
export type PortNumber = number;
export type RadiusTimeout = number;
export type RadiusRetries = number;
export type UseSameUsername = boolean;
export type SsoEnabled = boolean;
export type TrustStateReason = string;
export type UpdateStatusReason = string;
export type CreateSnapshotBeforeUpdate = boolean;
export type CreateSnapshotBeforeSchemaExtension = boolean;
export type UpdateSecurityGroupForDirectoryControllers = boolean;
export type DeleteAssociatedConditionalForwarder = boolean;
export type CloudOnlyDirectoriesLimitReached = boolean;
export type ConnectedDirectoriesLimitReached = boolean;
export type ManualSnapshotsLimitReached = boolean;

export type DirectorySize = "Small" | "Large";
export type DirectoryEdition = "Enterprise" | "Standard";
export type DirectoryType = "SimpleAD" | "ADConnector" | "MicrosoftAD" | "SharedMicrosoftAD";
export type DirectoryStage = "Requested" | "Creating" | "Created" | "Active" | "Inoperable" | "Impaired" | "Restoring" | "RestoreFailed" | "Deleting" | "Deleted" | "Failed";
export type ShareStatus = "Shared" | "PendingAcceptance" | "Rejected" | "Rejecting" | "RejectFailed" | "Sharing" | "ShareFailed" | "Deleted" | "Deleting";
export type ShareMethod = "ORGANIZATIONS" | "HANDSHAKE";
export type ClientAuthenticationType = "SmartCard" | "SmartCardOrPassword";
export type ClientAuthenticationStatus = "Enabled" | "Disabled";
export type LDAPSType = "Client";
export type LDAPSStatus = "Enabling" | "Enabled" | "EnableFailed" | "Disabled";
export type CertificateState = "Registering" | "Registered" | "RegisterFailed" | "Deregistering" | "Deregistered" | "DeregisterFailed";
export type CertificateType = "ClientCertAuth" | "ClientLDAPS";
export type TopicStatus = "Registered" | "Topic not found" | "Failed" | "Deleted";
export type RadiusStatus = "Creating" | "Completed" | "Failed";
export type ReplicationScope = "Domain";
export type IpRouteStatusMsg = "Adding" | "Added" | "Removing" | "Removed" | "AddFailed" | "RemoveFailed";
export type TrustDirection = "One-Way: Outgoing" | "One-Way: Incoming" | "Two-Way";
export type TrustType = "Forest" | "External";
export type SelectiveAuth = "Enabled" | "Disabled";
export type OSVersion = "SERVER_2012" | "SERVER_2019";
export type RegionType = "Primary" | "Additional";
export type DirectoryConfigurationStatus = "Requested" | "Updating" | "Updated" | "Failed" | "Default";
export type SchemaExtensionStatus = "Initializing" | "CreatingSnapshot" | "UpdatingSchema" | "Replicating" | "CancelInProgress" | "RollbackInProgress" | "Cancelled" | "Failed" | "Completed";
export type DomainControllerStatus = "Creating" | "Active" | "Impaired" | "Restoring" | "Deleting" | "Deleted" | "Failed";
export type RadiusAuthenticationProtocol = "PAP" | "CHAP" | "MS-CHAPv1" | "MS-CHAPv2";
export type UpdateType = "OS";
export type UpdateStatus = "Updating" | "Updated" | "UpdateFailed" | "UpdateCancelled" | "UpdateUnsupported";
export type SnapshotType = "Auto" | "Manual";
export type ShareTargetType = "ACCOUNT";
export type UnshareTargetType = "ACCOUNT";
export type TrustState = "Creating" | "Created" | "Deleting" | "Deleted" | "Failed" | "Verifying" | "VerifyFailed" | "Verified" | "UpdateFailed" | "Updating" | "Updated" | "Canceled" | "Rejected" | "Rejecting" | "RejectFailed";

export interface Tag {
  Key: string;
  Value: string;
}
export type Tags = Tag[];
export type TagKeys = string[];

export interface Attribute {
  Name: AttributeName;
  Value: AttributeValue;
}
export type Attributes = Attribute[];

export interface IpRoute {
  CidrIp?: CidrIp;
  Description?: Description;
}
export type IpRoutes = IpRoute[];

export interface IpRouteInfo {
  DirectoryId?: DirectoryId;
  CidrIp?: CidrIp;
  IpRouteStatusMsg?: IpRouteStatusMsg;
  AddedDateTime?: AddedDateTime;
  IpRouteStatusReason?: IpRouteStatusReason;
  Description?: Description;
}
export type IpRoutesInfo = IpRouteInfo[];

export interface DirectoryVpcSettings {
  VpcId: VpcId;
  SubnetIds: SubnetId[];
}

export interface DirectoryVpcSettingsDescription {
  VpcId?: VpcId;
  SubnetIds?: SubnetId[];
  SecurityGroupId?: SecurityGroupId;
  AvailabilityZones?: AvailabilityZone[];
}

export type SubnetIds = SubnetId[];
export type DnsIpAddrs = IpAddr[];
export type IpAddrs = IpAddr[];
export type AvailabilityZones = AvailabilityZone[];
export type CidrIps = CidrIp[];
export type RemoteDomainNames = RemoteDomainName[];
export type TopicNames = TopicName[];
export type DirectoryIds = DirectoryId[];
export type DomainControllerIds = DomainControllerId[];
export type TrustIds = TrustId[];
export type SnapshotIds = SnapshotId[];
export type Servers = Server[];
export type AdditionalRegions = RegionName[];
export type DirectoryDescriptions = DirectoryDescription[];
export type Trusts = Trust[];
export type Snapshots = Snapshot[];
export type SharedDirectories = SharedDirectory[];
export type DomainControllers = DomainController[];

export interface DirectoryConnectSettings {
  VpcId: VpcId;
  SubnetIds: SubnetIds;
  CustomerDnsIps: DnsIpAddrs;
  CustomerUserName: UserName;
}

export interface DirectoryConnectSettingsDescription {
  VpcId?: VpcId;
  SubnetIds?: SubnetId[];
  CustomerUserName?: UserName;
  SecurityGroupId?: SecurityGroupId;
  AvailabilityZones?: AvailabilityZone[];
  ConnectIps?: IpAddrs[];
}

export interface Computer {
  ComputerId?: SID;
  ComputerName?: ComputerName;
  ComputerAttributes?: Attributes;
}

export interface ConditionalForwarder {
  RemoteDomainName?: RemoteDomainName;
  DnsIpAddrs?: DnsIpAddrs;
  ReplicationScope?: ReplicationScope;
}
export type ConditionalForwarders = ConditionalForwarder[];

export interface EventTopic {
  DirectoryId?: DirectoryId;
  TopicName?: TopicName;
  TopicArn?: TopicArn;
  CreatedDateTime?: CreatedDateTime;
  Status?: TopicStatus;
}
export type EventTopics = EventTopic[];

export interface ClientAuthenticationSettingInfo {
  Type?: ClientAuthenticationType;
  Status?: ClientAuthenticationStatus;
  LastUpdatedDateTime?: LastUpdatedDateTime;
}
export type ClientAuthenticationSettingsInfo = ClientAuthenticationSettingInfo[];

export interface CertificateInfo {
  CertificateId?: CertificateId;
  CommonName?: CertificateCN;
  State?: CertificateState;
  ExpiryDateTime?: CertificateExpiryDateTime;
  Type?: CertificateType;
}
export type CertificatesInfo = CertificateInfo[];

export interface ClientCertAuthSettings {
  OCSPUrl?: OCSPUrl;
}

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

export interface SnapshotLimits {
  ManualSnapshotsLimit?: Limit;
  ManualSnapshotsCurrentCount?: Limit;
  ManualSnapshotsLimitReached?: ManualSnapshotsLimitReached;
}

export interface Snapshot {
  DirectoryId?: DirectoryId;
  SnapshotId?: SnapshotId;
  Type?: SnapshotType;
  Name?: SnapshotName;
  StartTime?: StartDateTime;
}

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

export interface OSUpdateSettings {
  OSVersion?: OSVersion;
}

export interface UpdateValue {
  OSUpdateSettings?: OSUpdateSettings;
}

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
export type UpdateActivities = UpdateInfoEntry[];

export interface Setting {
  Name: DirectoryConfigurationSettingName;
  Value: DirectoryConfigurationSettingValue;
}
export type Settings = Setting[];

export interface DirectoryConfigurationSettingRequestDetailedStatus {
  [key: string]: DirectoryConfigurationStatus;
}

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
export type SettingEntries = SettingEntry[];

export interface LDAPSSettingInfo {
  LDAPSStatus?: LDAPSStatus;
  LDAPSStatusReason?: LDAPSStatusReason;
  LastUpdatedDateTime?: LastUpdatedDateTime;
}
export type LDAPSSettingsInfo = LDAPSSettingInfo[];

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
export type RegionsDescription = RegionDescription[];

export interface RegionsInfo {
  PrimaryRegion?: RegionName;
  AdditionalRegions?: AdditionalRegions;
}

export interface LogSubscription {
  DirectoryId?: DirectoryId;
  LogGroupName?: LogGroupName;
  SubscriptionCreatedDateTime?: SubscriptionCreatedDateTime;
}
export type LogSubscriptions = LogSubscription[];

export interface SchemaExtensionInfo {
  DirectoryId?: DirectoryId;
  SchemaExtensionId?: SchemaExtensionId;
  Description?: Description;
  SchemaExtensionStatus?: SchemaExtensionStatus;
  SchemaExtensionStatusReason?: SchemaExtensionStatusReason;
  StartDateTime?: StartDateTime;
  EndDateTime?: EndDateTime;
}
export type SchemaExtensionsInfo = SchemaExtensionInfo[];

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

export interface ShareTarget {
  Id: AccountId;
  Type: ShareTargetType;
}

export interface UnshareTarget {
  Id: AccountId;
  Type: UnshareTargetType;
}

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

export interface OwnerDirectoryDescription {
  DirectoryId?: DirectoryId;
  AccountId?: AccountId;
  DnsIpAddrs?: DnsIpAddrs;
  VpcSettings?: DirectoryVpcSettingsDescription;
  RadiusSettings?: RadiusSettings;
  RadiusStatus?: RadiusStatus;
}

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
