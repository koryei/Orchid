import { appendQuery } from "./query";
import { UnsafeInputError, assertSafeHeader, hardenPayload, redactSecrets } from "./security";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of SDK_ENDPOINTS. */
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

/** Configuration for DsClient. */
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
export type TStamp = string;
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

export type DirectorySize = "Small" | "Large";
export type DirectoryEdition = "Enterprise" | "Standard";
export type DirectoryType = "SimpleAD" | "ADConnector" | "MicrosoftAD" | "SharedMicrosoftAD";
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
export type ShareMethod = "ORGANIZATIONS" | "HANDSHAKE";
export type ClientAuthenticationType = "SmartCard" | "SmartCardOrPassword";
export type ClientAuthenticationStatus = "Enabled" | "Disabled";
export type LDAPSType = "Client";
export type LDAPSStatus = "Enabling" | "Enabled" | "EnableFailed" | "Disabled";
export type CertificateState =
  | "Registering"
  | "Registered"
  | "RegisterFailed"
  | "Deregistering"
  | "Deregistered"
  | "DeregisterFailed";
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
export type DomainControllerStatus =
  | "Creating"
  | "Active"
  | "Impaired"
  | "Restoring"
  | "Deleting"
  | "Deleted"
  | "Failed";
export type RadiusAuthenticationProtocol = "PAP" | "CHAP" | "MS-CHAPv1" | "MS-CHAPv2";
export type UpdateType = "OS";

/** A key-value pair attached to a directory. */
export interface Tag {
  Key: string;
  Value: string;
}

export type Tags = Tag[];
export type TagKeys = string[];

/** A named LDAP attribute of a directory object. */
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
export type RemoteDomainNames = RemoteDomainName[];
export type TopicNames = TopicName[];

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

export type CloudOnlyDirectoriesLimitReached = boolean;
export type ConnectedDirectoriesLimitReached = boolean;
export type ManualSnapshotsLimitReached = boolean;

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

export type SnapshotType = "Auto" | "Manual";
export type SnapshotIds = SnapshotId[];
export type Snapshots = Snapshot[];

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

export type TrustStateReason = string;
export type TrustIds = TrustId[];
export type Trusts = Trust[];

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
export type UpdateStatus = "Updating" | "Updated" | "UpdateFailed" | "UpdateCancelled" | "UpdateUnsupported";
export type UpdateStatusReason = string;

export interface UpdateValue {
  OSUpdateSettings?: OSUpdateSettings;
}

export interface OSUpdateSettings {
  OSVersion?: OSVersion;
}

export interface Setting {
  Name: DirectoryConfigurationSettingName;
  Value: DirectoryConfigurationSettingValue;
}

export type Settings = Setting[];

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

export interface DirectoryConfigurationSettingRequestDetailedStatus {
  [key: string]: DirectoryConfigurationStatus;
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

export type AdditionalRegions = RegionName[];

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

export type SharedDirectories = SharedDirectory[];

export interface ShareTarget {
  Id: AccountId;
  Type: ShareTargetType;
}

export type ShareTargetType = "ACCOUNT";

export interface UnshareTarget {
  Id: AccountId;
  Type: UnshareTargetType;
}

export type UnshareTargetType = "ACCOUNT";
export type Notes = string;

export interface OwnerDirectoryDescription {
  DirectoryId?: DirectoryId;
  AccountId?: AccountId;
  DnsIpAddrs?: DnsIpAddrs;
  VpcSettings?: DirectoryVpcSettingsDescription;
  RadiusSettings?: RadiusSettings;
  RadiusStatus?: RadiusStatus;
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

export type Servers = Server[];
export type PortNumber = number;
export type RadiusTimeout = number;
export type RadiusRetries = number;
export type UseSameUsername = boolean;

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

export type SsoEnabled = boolean;
export type DirectoryDescriptions = DirectoryDescription[];
export type DirectoryIds = DirectoryId[];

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

export type DomainControllers = DomainController[];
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

/**
 * One compact endpoint row: method, path template and operation identifier.
 * Every SDK method, SDK_ENDPOINTS entry and MCP tool is derived from these
 * rows, so the whole surface stays one short table instead of 67 methods.
 */
export type Route = readonly [method: string, path: string, operationId: string];

/** Every operation of the OpenAPI document, in specification order. */
export const ROUTES: readonly Route[] = [
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AcceptSharedDirectory", "AcceptSharedDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AddIpRoutes", "AddIpRoutes"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AddRegion", "AddRegion"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.AddTagsToResource", "AddTagsToResource"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CancelSchemaExtension", "CancelSchemaExtension"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ConnectDirectory", "ConnectDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateAlias", "CreateAlias"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateComputer", "CreateComputer"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateConditionalForwarder", "CreateConditionalForwarder"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateDirectory", "CreateDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateLogSubscription", "CreateLogSubscription"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateMicrosoftAD", "CreateMicrosoftAD"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateSnapshot", "CreateSnapshot"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.CreateTrust", "CreateTrust"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteConditionalForwarder", "DeleteConditionalForwarder"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteDirectory", "DeleteDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteLogSubscription", "DeleteLogSubscription"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteSnapshot", "DeleteSnapshot"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeleteTrust", "DeleteTrust"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeregisterCertificate", "DeregisterCertificate"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DeregisterEventTopic", "DeregisterEventTopic"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeCertificate", "DescribeCertificate"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeClientAuthenticationSettings", "DescribeClientAuthenticationSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeConditionalForwarders", "DescribeConditionalForwarders"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeDirectories", "DescribeDirectories"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeDomainControllers", "DescribeDomainControllers"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeEventTopics", "DescribeEventTopics"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeLDAPSSettings", "DescribeLDAPSSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeRegions", "DescribeRegions"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeSettings", "DescribeSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeSharedDirectories", "DescribeSharedDirectories"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeSnapshots", "DescribeSnapshots"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeTrusts", "DescribeTrusts"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DescribeUpdateDirectory", "DescribeUpdateDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableClientAuthentication", "DisableClientAuthentication"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableLDAPS", "DisableLDAPS"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableRadius", "DisableRadius"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.DisableSso", "DisableSso"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableClientAuthentication", "EnableClientAuthentication"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableLDAPS", "EnableLDAPS"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableRadius", "EnableRadius"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.EnableSso", "EnableSso"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.GetDirectoryLimits", "GetDirectoryLimits"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.GetSnapshotLimits", "GetSnapshotLimits"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListCertificates", "ListCertificates"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListIpRoutes", "ListIpRoutes"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListLogSubscriptions", "ListLogSubscriptions"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListSchemaExtensions", "ListSchemaExtensions"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ListTagsForResource", "ListTagsForResource"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RegisterCertificate", "RegisterCertificate"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RegisterEventTopic", "RegisterEventTopic"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RejectSharedDirectory", "RejectSharedDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RemoveIpRoutes", "RemoveIpRoutes"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RemoveRegion", "RemoveRegion"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RemoveTagsFromResource", "RemoveTagsFromResource"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ResetUserPassword", "ResetUserPassword"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.RestoreFromSnapshot", "RestoreFromSnapshot"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.ShareDirectory", "ShareDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.StartSchemaExtension", "StartSchemaExtension"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UnshareDirectory", "UnshareDirectory"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateConditionalForwarder", "UpdateConditionalForwarder"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateDirectorySetup", "UpdateDirectorySetup"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateNumberOfDomainControllers", "UpdateNumberOfDomainControllers"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateRadius", "UpdateRadius"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateSettings", "UpdateSettings"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.UpdateTrust", "UpdateTrust"],
  ["POST", "/#X-Amz-Target=DirectoryService_20150416.VerifyTrust", "VerifyTrust"],
];

/** Identifier of one operation. */
export type OperationId = string;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Body keys that OpenAPI also accepts as query parameters. */
const QUERY_KEYS = ["Limit", "NextToken"] as const;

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

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for AWS Directory Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint stays a thin wrapper generated from {@link ROUTES}.
 * Every request is origin-locked, every header is validated against CRLF
 * injection, and every payload is hardened against prototype pollution.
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
        const retryable = [429, 500, 502, 503, 504].includes(response.status) && attempt < this.maxRetries;
        if (retryable && !isAborted(external)) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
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
          await sleep(backoffMs(attempt, null));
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

  /**
   * Sends one operation and resolves with its parsed JSON response.
   * `body` is optional: operations without parameters may be called with only
   * request options. Pagination keys are mirrored into the query string.
   */
  call<T = JsonObject>(
    operationId: OperationId,
    body?: JsonObject | RequestOptions,
    options?: RequestOptions
  ): Promise<T> {
    const isOptions =
      options === undefined &&
      body !== undefined &&
      !("DirectoryId" in body) &&
      ("signal" in body || "headers" in body);
    const payload = isOptions ? undefined : (body as JsonObject | undefined);
    const requestOptions = isOptions ? (body as RequestOptions) : options;
    const query: Record<string, string | number | undefined> = {};
    for (const key of QUERY_KEYS) {
      const value = payload?.[key];
      if (typeof value === "string" || typeof value === "number") {
        query[key] = value;
      }
    }
    return this.invoke<T>(operationId, payload, requestOptions, query);
  }
}

/** Configuration accepted by one generated SDK method. */
export interface CallConfig {
  /** Whether the request carries a JSON body (default true). */
  body?: boolean;
  /** Whether the operation accepts no arguments at all. */
  bare?: boolean;
}

/** Signature of one generated SDK method. */
export type EndpointMethod = (
  body?: JsonObject | RequestOptions,
  options?: RequestOptions
) => Promise<JsonObject>;

/** Method table generated onto {@link DsClient}. */
export interface DsClientMethods {
  call: DsClient["call"];
}

type Callable = (body?: JsonObject | RequestOptions, options?: RequestOptions) => Promise<JsonObject>;

const proto = DsClient.prototype as unknown as Record<string, Callable | unknown>;

for (const [, , operationId] of ROUTES) {
  const method = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  proto[method] = function endpoint(
    this: DsClient,
    body?: JsonObject | RequestOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const bare = operationId === "GetDirectoryLimits";
    return this.call(operationId, bare ? undefined : body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: DsClientConfig = {}): DsClient & Record<string, Callable> {
  return new DsClient(config) as DsClient & Record<string, Callable>;
}

/** Request and result types of every operation, keyed by operation identifier. */
export interface OperationTypes {
  AcceptSharedDirectory: [AcceptSharedDirectoryRequest, AcceptSharedDirectoryResult];
  AddIpRoutes: [AddIpRoutesRequest, AddIpRoutesResult];
  AddRegion: [AddRegionRequest, AddRegionResult];
  AddTagsToResource: [AddTagsToResourceRequest, AddTagsToResourceResult];
  CancelSchemaExtension: [CancelSchemaExtensionRequest, CancelSchemaExtensionResult];
  ConnectDirectory: [ConnectDirectoryRequest, ConnectDirectoryResult];
  CreateAlias: [CreateAliasRequest, CreateAliasResult];
  CreateComputer: [CreateComputerRequest, CreateComputerResult];
  CreateConditionalForwarder: [CreateConditionalForwarderRequest, CreateConditionalForwarderResult];
  CreateDirectory: [CreateDirectoryRequest, CreateDirectoryResult];
  CreateLogSubscription: [CreateLogSubscriptionRequest, CreateLogSubscriptionResult];
  CreateMicrosoftAD: [CreateMicrosoftADRequest, CreateMicrosoftADResult];
  CreateSnapshot: [CreateSnapshotRequest, CreateSnapshotResult];
  CreateTrust: [CreateTrustRequest, CreateTrustResult];
  DeleteConditionalForwarder: [DeleteConditionalForwarderRequest, DeleteConditionalForwarderResult];
  DeleteDirectory: [DeleteDirectoryRequest, DeleteDirectoryResult];
  DeleteLogSubscription: [DeleteLogSubscriptionRequest, DeleteLogSubscriptionResult];
  DeleteSnapshot: [DeleteSnapshotRequest, DeleteSnapshotResult];
  DeleteTrust: [DeleteTrustRequest, DeleteTrustResult];
  DeregisterCertificate: [DeregisterCertificateRequest, DeregisterCertificateResult];
  DeregisterEventTopic: [DeregisterEventTopicRequest, DeregisterEventTopicResult];
  DescribeCertificate: [DescribeCertificateRequest, DescribeCertificateResult];
  DescribeClientAuthenticationSettings: [
    DescribeClientAuthenticationSettingsRequest,
    DescribeClientAuthenticationSettingsResult,
  ];
  DescribeConditionalForwarders: [
    DescribeConditionalForwardersRequest,
    DescribeConditionalForwardersResult,
  ];
  DescribeDirectories: [DescribeDirectoriesRequest, DescribeDirectoriesResult];
  DescribeDomainControllers: [DescribeDomainControllersRequest, DescribeDomainControllersResult];
  DescribeEventTopics: [DescribeEventTopicsRequest, DescribeEventTopicsResult];
  DescribeLDAPSSettings: [DescribeLDAPSSettingsRequest, DescribeLDAPSSettingsResult];
  DescribeRegions: [DescribeRegionsRequest, DescribeRegionsResult];
  DescribeSettings: [DescribeSettingsRequest, DescribeSettingsResult];
  DescribeSharedDirectories: [DescribeSharedDirectoriesRequest, DescribeSharedDirectoriesResult];
  DescribeSnapshots: [DescribeSnapshotsRequest, DescribeSnapshotsResult];
  DescribeTrusts: [DescribeTrustsRequest, DescribeTrustsResult];
  DescribeUpdateDirectory: [DescribeUpdateDirectoryRequest, DescribeUpdateDirectoryResult];
  DisableClientAuthentication: [
    DisableClientAuthenticationRequest,
    DisableClientAuthenticationResult,
  ];
  DisableLDAPS: [DisableLDAPSRequest, DisableLDAPSResult];
  DisableRadius: [DisableRadiusRequest, DisableRadiusResult];
  DisableSso: [DisableSsoRequest, DisableSsoResult];
  EnableClientAuthentication: [EnableClientAuthenticationRequest, EnableClientAuthenticationResult];
  EnableLDAPS: [EnableLDAPSRequest, EnableLDAPSResult];
  EnableRadius: [EnableRadiusRequest, EnableRadiusResult];
  EnableSso: [EnableSsoRequest, EnableSsoResult];
  GetDirectoryLimits: [GetDirectoryLimitsRequest, GetDirectoryLimitsResult];
  GetSnapshotLimits: [GetSnapshotLimitsRequest, GetSnapshotLimitsResult];
  ListCertificates: [ListCertificatesRequest, ListCertificatesResult];
  ListIpRoutes: [ListIpRoutesRequest, ListIpRoutesResult];
  ListLogSubscriptions: [ListLogSubscriptionsRequest, ListLogSubscriptionsResult];
  ListSchemaExtensions: [ListSchemaExtensionsRequest, ListSchemaExtensionsResult];
  ListTagsForResource: [ListTagsForResourceRequest, ListTagsForResourceResult];
  RegisterCertificate: [RegisterCertificateRequest, RegisterCertificateResult];
  RegisterEventTopic: [RegisterEventTopicRequest, RegisterEventTopicResult];
  RejectSharedDirectory: [RejectSharedDirectoryRequest, RejectSharedDirectoryResult];
  RemoveIpRoutes: [RemoveIpRoutesRequest, RemoveIpRoutesResult];
  RemoveRegion: [RemoveRegionRequest, RemoveRegionResult];
  RemoveTagsFromResource: [RemoveTagsFromResourceRequest, RemoveTagsFromResourceResult];
  ResetUserPassword: [ResetUserPasswordRequest, ResetUserPasswordResult];
  RestoreFromSnapshot: [RestoreFromSnapshotRequest, RestoreFromSnapshotResult];
  ShareDirectory: [ShareDirectoryRequest, ShareDirectoryResult];
  StartSchemaExtension: [StartSchemaExtensionRequest, StartSchemaExtensionResult];
  UnshareDirectory: [UnshareDirectoryRequest, UnshareDirectoryResult];
  UpdateConditionalForwarder: [UpdateConditionalForwarderRequest, UpdateConditionalForwarderResult];
  UpdateDirectorySetup: [UpdateDirectorySetupRequest, UpdateDirectorySetupResult];
  UpdateNumberOfDomainControllers: [
    UpdateNumberOfDomainControllersRequest,
    UpdateNumberOfDomainControllersResult,
  ];
  UpdateRadius: [UpdateRadiusRequest, UpdateRadiusResult];
  UpdateSettings: [UpdateSettingsRequest, UpdateSettingsResult];
  UpdateTrust: [UpdateTrustRequest, UpdateTrustResult];
  VerifyTrust: [VerifyTrustRequest, VerifyTrustResult];
}

/**
 * Typed method surface generated from {@link OperationTypes}: one method per
 * operation, named after the operation with a lower-case first letter.
 * The methods exist at runtime on the prototype; this type makes them visible
 * to TypeScript without 67 hand-written declarations.
 */
export type EndpointMethods = {
  [K in keyof OperationTypes as Uncapitalize<K & string>]: (
    body?: OperationTypes[K][0],
    options?: RequestOptions
  ) => Promise<OperationTypes[K][1]>;
};

export interface DsClient extends EndpointMethods {}

/** Operation identifiers in specification order. */
export const OPERATION_IDS: OperationId[] = ROUTES.map(([, , operationId]) => operationId);

/**
 * `GetDirectoryLimits` carries no body, so its first argument is request
 * options rather than a payload.
 */
proto.getDirectoryLimits = function (
  this: DsClient,
  body?: JsonObject | RequestOptions,
  options?: RequestOptions
): Promise<JsonObject> {
  return this.call("GetDirectoryLimits", undefined, options ?? (body as RequestOptions | undefined));
};
