/**
 * Request and result types of every AWS Directory Service operation.
 *
 * Each type is a `JsonObject` intersection, so callers may attach extra fields
 * while still getting the documented shape; {@link OperationTypes} pairs the
 * request and the result of one operation for the typed SDK surface.
 */
import type { JsonObject } from "./client";
import type {
  AccountId,
  AliasName,
  Attribute,
  Certificate,
  CertificateData,
  CertificateId,
  CertificateType,
  CidrIps,
  ClientCertAuthSettings,
  ClientAuthenticationSettingsInfo,
  ClientAuthenticationType,
  Computer,
  ComputerName,
  ConditionalForwarders,
  ConnectPassword,
  CreateSnapshotBeforeSchemaExtension,
  CreateSnapshotBeforeUpdate,
  CustomerUserName,
  DeleteAssociatedConditionalForwarder,
  DesiredNumberOfDomainControllers,
  DirectoryConfigurationStatus,
  DirectoryConnectSettings,
  DirectoryDescription,
  DirectoryEdition,
  DirectoryId,
  DirectoryIds,
  DirectoryLimits,
  DirectoryName,
  DirectoryShortName,
  DirectorySize,
  DirectoryStage,
  DirectoryVpcSettings,
  DnsIpAddrs,
  DomainController,
  DomainControllerIds,
  EventTopics,
  IpRoutes,
  IpRoutesInfo,
  LDAPSStatus,
  LDAPSSettingsInfo,
  LDAPSType,
  LdifContent,
  Limit,
  LogGroupName,
  LogSubscriptions,
  NextToken,
  Notes,
  OSUpdateSettings,
  OrganizationalUnitDN,
  PageLimit,
  Password,
  RadiusSettings,
  RegionDescription,
  RegionName,
  RemoteDomainName,
  RemoteDomainNames,
  RequestId,
  ResourceId,
  SchemaExtensionId,
  SchemaExtensionInfo,
  SelectiveAuth,
  SettingEntries,
  Settings,
  ShareMethod,
  ShareStatus,
  SharedDirectories,
  SharedDirectory,
  Snapshot,
  SnapshotId,
  SnapshotLimits,
  SnapshotName,
  SnapshotIds,
  TagKeys,
  Tags,
  TopicName,
  TopicNames,
  Trust,
  TrustDirection,
  TrustId,
  TrustIds,
  TrustPassword,
  TrustType,
  UpdateActivities,
  UpdateType,
  UserName,
  UserPassword,
  VpcId,
  Description,
  IpAddr,
  SubnetId,
} from "./types";

export type AcceptSharedDirectoryRequest = JsonObject & { SharedDirectoryId: DirectoryId };
export type AcceptSharedDirectoryResult = JsonObject & { SharedDirectory?: SharedDirectory };

export type AddIpRoutesRequest = JsonObject & {
  DirectoryId: DirectoryId;
  IpRoutes: IpRoutes;
  UpdateSecurityGroupForDirectoryControllers?: boolean;
};
export type AddIpRoutesResult = JsonObject;

export type AddRegionRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RegionName: RegionName;
  VPCSettings: DirectoryVpcSettings;
};
export type AddRegionResult = JsonObject;

export type AddTagsToResourceRequest = JsonObject & { ResourceId: ResourceId; Tags: Tags };
export type AddTagsToResourceResult = JsonObject;

export type CancelSchemaExtensionRequest = JsonObject & {
  DirectoryId: DirectoryId;
  SchemaExtensionId: SchemaExtensionId;
};
export type CancelSchemaExtensionResult = JsonObject;

export type ConnectDirectoryRequest = JsonObject & {
  Name: DirectoryName;
  ShortName?: DirectoryShortName;
  Password: ConnectPassword;
  Description?: Description;
  Size: DirectorySize;
  ConnectSettings: DirectoryConnectSettings;
  Tags?: Tags;
};
export type ConnectDirectoryResult = JsonObject & { DirectoryId?: DirectoryId };

export type CreateAliasRequest = JsonObject & { DirectoryId: DirectoryId; Alias: AliasName };
export type CreateAliasResult = JsonObject & { DirectoryId?: DirectoryId; Alias?: AliasName };

export type CreateComputerRequest = JsonObject & {
  DirectoryId: DirectoryId;
  ComputerName: ComputerName;
  Password: Password;
  OrganizationalUnitDistinguishedName?: OrganizationalUnitDN;
  ComputerAttributes?: Attribute[];
};
export type CreateComputerResult = JsonObject & { Computer?: Computer };

export type CreateConditionalForwarderRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
  DnsIpAddrs: DnsIpAddrs;
};
export type CreateConditionalForwarderResult = JsonObject;

export type CreateDirectoryRequest = JsonObject & {
  Name: DirectoryName;
  ShortName?: DirectoryShortName;
  Password: Password;
  Description?: Description;
  Size: DirectorySize;
  VpcSettings?: DirectoryVpcSettings;
  Tags?: Tags;
};
export type CreateDirectoryResult = JsonObject & { DirectoryId?: DirectoryId };

export type CreateLogSubscriptionRequest = JsonObject & {
  DirectoryId: DirectoryId;
  LogGroupName: LogGroupName;
};
export type CreateLogSubscriptionResult = JsonObject;

export type CreateMicrosoftADRequest = JsonObject & {
  Name: DirectoryName;
  ShortName?: DirectoryShortName;
  Password: Password;
  Description?: Description;
  VpcSettings: DirectoryVpcSettings;
  Edition?: DirectoryEdition;
  Tags?: Tags;
};
export type CreateMicrosoftADResult = JsonObject & { DirectoryId?: DirectoryId };

export type CreateSnapshotRequest = JsonObject & { DirectoryId: DirectoryId; Name?: SnapshotName };
export type CreateSnapshotResult = JsonObject & { SnapshotId?: SnapshotId };

export type CreateTrustRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
  TrustPassword: TrustPassword;
  TrustDirection: TrustDirection;
  TrustType?: TrustType;
  ConditionalForwarderIpAddrs?: DnsIpAddrs;
  SelectiveAuth?: SelectiveAuth;
};
export type CreateTrustResult = JsonObject & { TrustId?: TrustId };

export type DeleteConditionalForwarderRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
};
export type DeleteConditionalForwarderResult = JsonObject;

export type DeleteDirectoryRequest = JsonObject & { DirectoryId: DirectoryId };
export type DeleteDirectoryResult = JsonObject & { DirectoryId?: DirectoryId };

export type DeleteLogSubscriptionRequest = JsonObject & { DirectoryId: DirectoryId };
export type DeleteLogSubscriptionResult = JsonObject;

export type DeleteSnapshotRequest = JsonObject & { SnapshotId: SnapshotId };
export type DeleteSnapshotResult = JsonObject & { SnapshotId?: SnapshotId };

export type DeleteTrustRequest = JsonObject & {
  TrustId: TrustId;
  DeleteAssociatedConditionalForwarder?: DeleteAssociatedConditionalForwarder;
};
export type DeleteTrustResult = JsonObject & { TrustId?: TrustId };

export type DeregisterCertificateRequest = JsonObject & {
  DirectoryId: DirectoryId;
  CertificateId: CertificateId;
};
export type DeregisterCertificateResult = JsonObject;

export type DeregisterEventTopicRequest = JsonObject & {
  DirectoryId: DirectoryId;
  TopicName: TopicName;
};
export type DeregisterEventTopicResult = JsonObject;

export type DescribeCertificateRequest = JsonObject & {
  DirectoryId: DirectoryId;
  CertificateId: CertificateId;
};
export type DescribeCertificateResult = JsonObject & { Certificate?: Certificate };

export type DescribeClientAuthenticationSettingsRequest = JsonObject & {
  DirectoryId: DirectoryId;
  Type?: ClientAuthenticationType;
  NextToken?: NextToken;
  Limit?: PageLimit;
};
export type DescribeClientAuthenticationSettingsResult = JsonObject & {
  ClientAuthenticationSettingsInfo?: ClientAuthenticationSettingsInfo;
  NextToken?: NextToken;
};

export type DescribeConditionalForwardersRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RemoteDomainNames?: RemoteDomainNames;
};
export type DescribeConditionalForwardersResult = JsonObject & {
  ConditionalForwarders?: ConditionalForwarders;
};

export type DescribeDirectoriesRequest = JsonObject & {
  DirectoryIds?: DirectoryIds;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type DescribeDirectoriesResult = JsonObject & {
  DirectoryDescriptions?: DirectoryDescription[];
  NextToken?: NextToken;
};

export type DescribeDomainControllersRequest = JsonObject & {
  DirectoryId: DirectoryId;
  DomainControllerIds?: DomainControllerIds;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type DescribeDomainControllersResult = JsonObject & {
  DomainControllers?: DomainController[];
  NextToken?: NextToken;
};

export type DescribeEventTopicsRequest = JsonObject & {
  DirectoryId?: DirectoryId;
  TopicNames?: TopicNames;
};
export type DescribeEventTopicsResult = JsonObject & { EventTopics?: EventTopics };

export type DescribeLDAPSSettingsRequest = JsonObject & {
  DirectoryId: DirectoryId;
  Type?: LDAPSType;
  NextToken?: NextToken;
  Limit?: PageLimit;
};
export type DescribeLDAPSSettingsResult = JsonObject & {
  LDAPSSettingsInfo?: LDAPSSettingsInfo;
  NextToken?: NextToken;
};

export type DescribeRegionsRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RegionName?: RegionName;
  NextToken?: NextToken;
};
export type DescribeRegionsResult = JsonObject & {
  RegionsDescription?: RegionDescription[];
  NextToken?: NextToken;
};

export type DescribeSettingsRequest = JsonObject & {
  DirectoryId: DirectoryId;
  Status?: DirectoryConfigurationStatus;
  NextToken?: NextToken;
};
export type DescribeSettingsResult = JsonObject & {
  DirectoryId?: DirectoryId;
  SettingEntries?: SettingEntries;
  NextToken?: NextToken;
};

export type DescribeSharedDirectoriesRequest = JsonObject & {
  OwnerDirectoryId: DirectoryId;
  SharedDirectoryIds?: DirectoryIds;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type DescribeSharedDirectoriesResult = JsonObject & {
  SharedDirectories?: SharedDirectories;
  NextToken?: NextToken;
};

export type DescribeSnapshotsRequest = JsonObject & {
  DirectoryId?: DirectoryId;
  SnapshotIds?: SnapshotIds;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type DescribeSnapshotsResult = JsonObject & { Snapshots?: Snapshot[]; NextToken?: NextToken };

export type DescribeTrustsRequest = JsonObject & {
  DirectoryId?: DirectoryId;
  TrustIds?: TrustIds;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type DescribeTrustsResult = JsonObject & { Trusts?: Trust[]; NextToken?: NextToken };

export type DescribeUpdateDirectoryRequest = JsonObject & {
  DirectoryId: DirectoryId;
  UpdateType: UpdateType;
  RegionName?: RegionName;
  NextToken?: NextToken;
};
export type DescribeUpdateDirectoryResult = JsonObject & {
  UpdateActivities?: UpdateActivities;
  NextToken?: NextToken;
};

export type DisableClientAuthenticationRequest = JsonObject & {
  DirectoryId: DirectoryId;
  Type: ClientAuthenticationType;
};
export type DisableClientAuthenticationResult = JsonObject;

export type DisableLDAPSRequest = JsonObject & { DirectoryId: DirectoryId; Type: LDAPSType };
export type DisableLDAPSResult = JsonObject;

export type DisableRadiusRequest = JsonObject & { DirectoryId: DirectoryId };
export type DisableRadiusResult = JsonObject;

export type DisableSsoRequest = JsonObject & {
  DirectoryId: DirectoryId;
  UserName?: UserName;
  Password?: ConnectPassword;
};
export type DisableSsoResult = JsonObject;

export type EnableClientAuthenticationRequest = JsonObject & {
  DirectoryId: DirectoryId;
  Type: ClientAuthenticationType;
};
export type EnableClientAuthenticationResult = JsonObject;

export type EnableLDAPSRequest = JsonObject & { DirectoryId: DirectoryId; Type: LDAPSType };
export type EnableLDAPSResult = JsonObject;

export type EnableRadiusRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RadiusSettings: RadiusSettings;
};
export type EnableRadiusResult = JsonObject;

export type EnableSsoRequest = JsonObject & {
  DirectoryId: DirectoryId;
  UserName?: UserName;
  Password?: ConnectPassword;
};
export type EnableSsoResult = JsonObject;

export type GetDirectoryLimitsRequest = JsonObject;
export type GetDirectoryLimitsResult = JsonObject & { DirectoryLimits?: DirectoryLimits };

export type GetSnapshotLimitsRequest = JsonObject & { DirectoryId: DirectoryId };
export type GetSnapshotLimitsResult = JsonObject & { SnapshotLimits?: SnapshotLimits };

export type ListCertificatesRequest = JsonObject & {
  DirectoryId: DirectoryId;
  NextToken?: NextToken;
  Limit?: PageLimit;
};
export type ListCertificatesResult = JsonObject & {
  NextToken?: NextToken;
  CertificatesInfo?: Certificate[];
};

export type ListIpRoutesRequest = JsonObject & {
  DirectoryId: DirectoryId;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type ListIpRoutesResult = JsonObject & { IpRoutesInfo?: IpRoutesInfo; NextToken?: NextToken };

export type ListLogSubscriptionsRequest = JsonObject & {
  DirectoryId?: DirectoryId;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type ListLogSubscriptionsResult = JsonObject & {
  LogSubscriptions?: LogSubscriptions;
  NextToken?: NextToken;
};

export type ListSchemaExtensionsRequest = JsonObject & {
  DirectoryId: DirectoryId;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type ListSchemaExtensionsResult = JsonObject & {
  SchemaExtensionsInfo?: SchemaExtensionInfo[];
  NextToken?: NextToken;
};

export type ListTagsForResourceRequest = JsonObject & {
  ResourceId: ResourceId;
  NextToken?: NextToken;
  Limit?: Limit;
};
export type ListTagsForResourceResult = JsonObject & { Tags?: Tags; NextToken?: NextToken };

export type RegisterCertificateRequest = JsonObject & {
  DirectoryId: DirectoryId;
  CertificateData: CertificateData;
  Type?: CertificateType;
  ClientCertAuthSettings?: ClientCertAuthSettings;
};
export type RegisterCertificateResult = JsonObject & { CertificateId?: CertificateId };

export type RegisterEventTopicRequest = JsonObject & {
  DirectoryId: DirectoryId;
  TopicName: TopicName;
};
export type RegisterEventTopicResult = JsonObject;

export type RejectSharedDirectoryRequest = JsonObject & { SharedDirectoryId: DirectoryId };
export type RejectSharedDirectoryResult = JsonObject & { SharedDirectoryId?: DirectoryId };

export type RemoveIpRoutesRequest = JsonObject & { DirectoryId: DirectoryId; CidrIps: CidrIps };
export type RemoveIpRoutesResult = JsonObject;

export type RemoveRegionRequest = JsonObject & { DirectoryId: DirectoryId };
export type RemoveRegionResult = JsonObject;

export type RemoveTagsFromResourceRequest = JsonObject & {
  ResourceId: ResourceId;
  TagKeys: TagKeys;
};
export type RemoveTagsFromResourceResult = JsonObject;

export type ResetUserPasswordRequest = JsonObject & {
  DirectoryId: DirectoryId;
  UserName: CustomerUserName;
  NewPassword: UserPassword;
};
export type ResetUserPasswordResult = JsonObject;

export type RestoreFromSnapshotRequest = JsonObject & { SnapshotId: SnapshotId };
export type RestoreFromSnapshotResult = JsonObject;

export type ShareDirectoryRequest = JsonObject & {
  DirectoryId: DirectoryId;
  ShareNotes?: Notes;
  ShareTarget: { Id: AccountId; Type: "ACCOUNT" };
  ShareMethod: ShareMethod;
};
export type ShareDirectoryResult = JsonObject & { SharedDirectoryId?: DirectoryId };

export type StartSchemaExtensionRequest = JsonObject & {
  DirectoryId: DirectoryId;
  CreateSnapshotBeforeSchemaExtension: CreateSnapshotBeforeSchemaExtension;
  LdifContent: LdifContent;
  Description: Description;
};
export type StartSchemaExtensionResult = JsonObject & { SchemaExtensionId?: SchemaExtensionId };

export type UnshareDirectoryRequest = JsonObject & {
  DirectoryId: DirectoryId;
  UnshareTarget: { Id: AccountId; Type: "ACCOUNT" };
};
export type UnshareDirectoryResult = JsonObject & { SharedDirectoryId?: DirectoryId };

export type UpdateConditionalForwarderRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RemoteDomainName: RemoteDomainName;
  DnsIpAddrs: DnsIpAddrs;
};
export type UpdateConditionalForwarderResult = JsonObject;

export type UpdateDirectorySetupRequest = JsonObject & {
  DirectoryId: DirectoryId;
  UpdateType: UpdateType;
  OSUpdateSettings?: OSUpdateSettings;
  CreateSnapshotBeforeUpdate?: CreateSnapshotBeforeUpdate;
};
export type UpdateDirectorySetupResult = JsonObject;

export type UpdateNumberOfDomainControllersRequest = JsonObject & {
  DirectoryId: DirectoryId;
  DesiredNumber: DesiredNumberOfDomainControllers;
};
export type UpdateNumberOfDomainControllersResult = JsonObject;

export type UpdateRadiusRequest = JsonObject & {
  DirectoryId: DirectoryId;
  RadiusSettings: RadiusSettings;
};
export type UpdateRadiusResult = JsonObject;

export type UpdateSettingsRequest = JsonObject & {
  DirectoryId: DirectoryId;
  Settings: Settings;
};
export type UpdateSettingsResult = JsonObject & { DirectoryId?: DirectoryId };

export type UpdateTrustRequest = JsonObject & {
  TrustId: TrustId;
  SelectiveAuth?: SelectiveAuth;
};
export type UpdateTrustResult = JsonObject & { RequestId?: RequestId; TrustId?: TrustId };

export type VerifyTrustRequest = JsonObject & { TrustId: TrustId };
export type VerifyTrustResult = JsonObject & { TrustId?: TrustId };

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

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
  DescribeClientAuthenticationSettings: [DescribeClientAuthenticationSettingsRequest, DescribeClientAuthenticationSettingsResult];
  DescribeConditionalForwarders: [DescribeConditionalForwardersRequest, DescribeConditionalForwardersResult];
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
  DisableClientAuthentication: [DisableClientAuthenticationRequest, DisableClientAuthenticationResult];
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
  UpdateNumberOfDomainControllers: [UpdateNumberOfDomainControllersRequest, UpdateNumberOfDomainControllersResult];
  UpdateRadius: [UpdateRadiusRequest, UpdateRadiusResult];
  UpdateSettings: [UpdateSettingsRequest, UpdateSettingsResult];
  UpdateTrust: [UpdateTrustRequest, UpdateTrustResult];
  VerifyTrust: [VerifyTrustRequest, VerifyTrustResult];
}
