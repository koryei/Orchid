/**
 * Request and response shapes of the Amazon WorkSpaces operations, the
 * operation-to-response table and the typed method surface derived from it.
 */
import type { JsonObject, RequestOptions } from "./transport";
import type { OperationId } from "./operations";
import type {
  CertificateBasedAuthProperties,
  ComputeType,
  IpRuleItem,
  Limit,
  PaginationToken,
  Region,
  SamlProperties,
  SelfservicePermissions,
  Snapshot,
  StandbyWorkspace,
  Storage,
  TagList,
  TargetWorkspaceState,
  Workspace,
  WorkspaceAccessProperties,
  WorkspaceBundle,
  WorkspaceConnectionStatus,
  WorkspaceCreationProperties,
  WorkspaceDirectory,
  WorkspaceProperties,
  WorkspaceRequest,
  WorkspacesIpGroup,
} from "./requests";

export interface AssociateConnectionAliasRequest extends JsonObject {
  AliasId: string;
  ResourceId: string;
}

export interface AssociateConnectionAliasResponse extends JsonObject {
  ConnectionIdentifier?: string;
}

export interface AssociateIpGroupsRequest extends JsonObject {
  DirectoryId: string;
  GroupIds: string[];
}

export interface AuthorizeIpRulesRequest extends JsonObject {
  GroupId: string;
  UserRules: IpRuleItem[];
}

export interface CopyWorkspaceImageRequest extends JsonObject {
  Name: string;
  Description?: string;
  SourceImageId: string;
  SourceRegion: Region;
  Tags?: TagList;
}

export interface CopyWorkspaceImageResponse extends JsonObject {
  ImageId?: string;
}

export interface CreateConnectClientAddInRequest extends JsonObject {
  ResourceId: string;
  Name: string;
  URL: string;
}

export interface CreateConnectClientAddInResponse extends JsonObject {
  AddInId?: string;
}

export interface CreateConnectionAliasRequest extends JsonObject {
  ConnectionString: string;
  Tags?: TagList;
}

export interface CreateConnectionAliasResponse extends JsonObject {
  AliasId?: string;
}

export interface CreateIpGroupRequest extends JsonObject {
  GroupName: string;
  GroupDesc?: string;
  UserRules?: IpRuleItem[];
  Tags?: TagList;
}

export interface CreateIpGroupResponse extends JsonObject {
  GroupId?: string;
}

export interface CreateStandbyWorkspacesRequest extends JsonObject {
  PrimaryRegion: Region;
  StandbyWorkspaces: StandbyWorkspace[];
}

export interface CreateStandbyWorkspacesResponse extends JsonObject {
  FailedStandbyRequests?: JsonObject[];
  PendingStandbyRequests?: JsonObject[];
}

export interface CreateTagsRequest extends JsonObject {
  ResourceId: string;
  Tags: TagList;
}

export interface CreateUpdatedWorkspaceImageRequest extends JsonObject {
  Name: string;
  Description: string;
  SourceImageId: string;
  Tags?: TagList;
}

export interface CreateUpdatedWorkspaceImageResponse extends JsonObject {
  ImageId?: string;
}

export interface CreateWorkspaceBundleRequest extends JsonObject {
  BundleName: string;
  BundleDescription: string;
  ImageId: string;
  ComputeType: ComputeType;
  UserStorage: Storage;
  RootStorage?: Storage;
  Tags?: TagList;
}

export interface CreateWorkspaceBundleResponse extends JsonObject {
  WorkspaceBundle?: WorkspaceBundle;
}

export interface CreateWorkspaceImageRequest extends JsonObject {
  Name: string;
  Description: string;
  WorkspaceId: string;
  Tags?: TagList;
}

export interface CreateWorkspaceImageResponse extends JsonObject {
  ImageId?: string;
  Name?: string;
  Description?: string;
  OperatingSystem?: { Type?: "WINDOWS" | "LINUX" };
  State?: "AVAILABLE" | "PENDING" | "ERROR";
  RequiredTenancy?: "DEFAULT" | "DEDICATED";
  Created?: string;
  OwnerAccountId?: string;
}

export interface CreateWorkspacesRequest extends JsonObject {
  Workspaces: WorkspaceRequest[];
}

export interface CreateWorkspacesResponse extends JsonObject {
  FailedRequests?: JsonObject[];
  PendingRequests?: Workspace[];
}

export interface DeleteClientBrandingRequest extends JsonObject {
  ResourceId: string;
  Platforms: Array<
    | "DeviceTypeWindows"
    | "DeviceTypeOsx"
    | "DeviceTypeAndroid"
    | "DeviceTypeIos"
    | "DeviceTypeLinux"
    | "DeviceTypeWeb"
  >;
}

export interface DeleteConnectClientAddInRequest extends JsonObject {
  AddInId: string;
  ResourceId: string;
}

export interface DeleteConnectionAliasRequest extends JsonObject {
  AliasId: string;
}

export interface DeleteIpGroupRequest extends JsonObject {
  GroupId: string;
}

export interface DeleteTagsRequest extends JsonObject {
  ResourceId: string;
  TagKeys: string[];
}

export interface DeleteWorkspaceBundleRequest extends JsonObject {
  BundleId?: string;
}

export interface DeleteWorkspaceImageRequest extends JsonObject {
  ImageId: string;
}

export interface DeregisterWorkspaceDirectoryRequest extends JsonObject {
  DirectoryId: string;
}

export interface DescribeAccountResponse extends JsonObject {
  DedicatedTenancySupport?: "ENABLED" | "DISABLED";
  DedicatedTenancyManagementCidrRange?: string;
}

export interface DescribeAccountModificationsRequest extends JsonObject {
  NextToken?: PaginationToken;
}

export interface DescribeAccountModificationsResponse extends JsonObject {
  AccountModifications?: JsonObject[];
  NextToken?: PaginationToken;
}

export interface DescribeClientBrandingRequest extends JsonObject {
  ResourceId: string;
}

export interface DescribeClientPropertiesRequest extends JsonObject {
  ResourceIds: string[];
}

export interface DescribeClientPropertiesResponse extends JsonObject {
  ClientPropertiesList?: JsonObject[];
}

export interface DescribeConnectClientAddInsRequest extends JsonObject {
  ResourceId: string;
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeConnectClientAddInsResponse extends JsonObject {
  AddIns?: JsonObject[];
  NextToken?: PaginationToken;
}

export interface DescribeConnectionAliasPermissionsRequest extends JsonObject {
  AliasId: string;
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeConnectionAliasesRequest extends JsonObject {
  AliasIds?: string[];
  ResourceId?: string;
  Limit?: Limit;
  NextToken?: PaginationToken;
}

export interface DescribeIpGroupsRequest extends JsonObject {
  GroupIds?: string[];
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeIpGroupsResponse extends JsonObject {
  Result?: WorkspacesIpGroup[];
  NextToken?: PaginationToken;
}

export interface DescribeTagsRequest extends JsonObject {
  ResourceId: string;
}

export interface DescribeTagsResponse extends JsonObject {
  TagList?: TagList;
}

export interface DescribeWorkspaceBundlesRequest extends JsonObject {
  BundleIds?: string[];
  Owner?: string;
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceBundlesResponse extends JsonObject {
  Bundles?: WorkspaceBundle[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceDirectoriesRequest extends JsonObject {
  DirectoryIds?: string[];
  Limit?: Limit;
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceDirectoriesResponse extends JsonObject {
  Directories?: WorkspaceDirectory[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceImagePermissionsRequest extends JsonObject {
  ImageId: string;
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeWorkspaceImagesRequest extends JsonObject {
  ImageIds?: string[];
  ImageType?: "OWNED" | "SHARED";
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeWorkspaceSnapshotsRequest extends JsonObject {
  WorkspaceId: string;
}

export interface DescribeWorkspaceSnapshotsResponse extends JsonObject {
  RebuildSnapshots?: Snapshot[];
  RestoreSnapshots?: Snapshot[];
}

export interface DescribeWorkspacesRequest extends JsonObject {
  WorkspaceIds?: string[];
  DirectoryId?: string;
  UserName?: string;
  BundleId?: string;
  Limit?: Limit;
  NextToken?: PaginationToken;
}

export interface DescribeWorkspacesResponse extends JsonObject {
  Workspaces?: Workspace[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspacesConnectionStatusRequest extends JsonObject {
  WorkspaceIds?: string[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspacesConnectionStatusResponse extends JsonObject {
  WorkspacesConnectionStatus?: WorkspaceConnectionStatus[];
  NextToken?: PaginationToken;
}

export interface DisassociateConnectionAliasRequest extends JsonObject {
  AliasId: string;
}

export interface DisassociateIpGroupsRequest extends JsonObject {
  DirectoryId: string;
  GroupIds: string[];
}

export interface ImportClientBrandingRequest extends JsonObject {
  ResourceId: string;
  DeviceTypeWindows?: JsonObject;
  DeviceTypeOsx?: JsonObject;
  DeviceTypeAndroid?: JsonObject;
  DeviceTypeIos?: JsonObject;
  DeviceTypeLinux?: JsonObject;
  DeviceTypeWeb?: JsonObject;
}

export interface ImportWorkspaceImageRequest extends JsonObject {
  Ec2ImageId: string;
  IngestionProcess:
    | "BYOL_REGULAR"
    | "BYOL_GRAPHICS"
    | "BYOL_GRAPHICSPRO"
    | "BYOL_GRAPHICS_G4DN"
    | "BYOL_REGULAR_WSP"
    | "BYOL_REGULAR_BYOP"
    | "BYOL_GRAPHICS_G4DN_BYOP";
  ImageName: string;
  ImageDescription: string;
  Tags?: TagList;
  Applications?: Array<"Microsoft_Office_2016" | "Microsoft_Office_2019">;
}

export interface ImportWorkspaceImageResponse extends JsonObject {
  ImageId?: string;
}

export interface ListAvailableManagementCidrRangesRequest extends JsonObject {
  ManagementCidrRangeConstraint: string;
  MaxResults?: number;
  NextToken?: PaginationToken;
}

export interface ListAvailableManagementCidrRangesResponse extends JsonObject {
  ManagementCidrRanges?: string[];
  NextToken?: PaginationToken;
}

export interface MigrateWorkspaceRequest extends JsonObject {
  SourceWorkspaceId: string;
  BundleId: string;
}

export interface MigrateWorkspaceResponse extends JsonObject {
  SourceWorkspaceId?: string;
  TargetWorkspaceId?: string;
}

export interface ModifyAccountRequest extends JsonObject {
  DedicatedTenancySupport?: "ENABLED";
  DedicatedTenancyManagementCidrRange?: string;
}

export interface ModifyCertificateBasedAuthPropertiesRequest extends JsonObject {
  ResourceId: string;
  CertificateBasedAuthProperties?: CertificateBasedAuthProperties;
  PropertiesToDelete?: string[];
}

export interface ModifyClientPropertiesRequest extends JsonObject {
  ResourceId: string;
  ClientProperties: JsonObject;
}

export interface ModifySamlPropertiesRequest extends JsonObject {
  ResourceId: string;
  SamlProperties?: SamlProperties;
  PropertiesToDelete?: string[];
}

export interface ModifySelfservicePermissionsRequest extends JsonObject {
  ResourceId: string;
  SelfservicePermissions: SelfservicePermissions;
}

export interface ModifyWorkspaceAccessPropertiesRequest extends JsonObject {
  ResourceId: string;
  WorkspaceAccessProperties: WorkspaceAccessProperties;
}

export interface ModifyWorkspaceCreationPropertiesRequest extends JsonObject {
  ResourceId: string;
  WorkspaceCreationProperties: WorkspaceCreationProperties;
}

export interface ModifyWorkspacePropertiesRequest extends JsonObject {
  WorkspaceId: string;
  WorkspaceProperties: WorkspaceProperties;
}

export interface ModifyWorkspaceStateRequest extends JsonObject {
  WorkspaceId: string;
  WorkspaceState: TargetWorkspaceState;
}

export interface RebootWorkspacesRequest extends JsonObject {
  RebootWorkspaceRequests: Array<{ WorkspaceId: string }>;
}

export interface RebuildWorkspacesRequest extends JsonObject {
  RebuildWorkspaceRequests: Array<{ WorkspaceId: string }>;
}

export interface RegisterWorkspaceDirectoryRequest extends JsonObject {
  DirectoryId: string;
  SubnetIds?: string[];
  EnableWorkDocs: boolean;
  EnableSelfService?: boolean;
  Tenancy?: "DEDICATED" | "SHARED";
  Tags?: TagList;
}

export interface RestoreWorkspaceRequest extends JsonObject {
  WorkspaceId: string;
}

export interface RevokeIpRulesRequest extends JsonObject {
  GroupId: string;
  UserRules: string[];
}

export interface StartWorkspacesRequest extends JsonObject {
  StartWorkspaceRequests: Array<{ WorkspaceId?: string }>;
}

export interface StopWorkspacesRequest extends JsonObject {
  StopWorkspaceRequests: Array<{ WorkspaceId?: string }>;
}

export interface TerminateWorkspacesRequest extends JsonObject {
  TerminateWorkspaceRequests: Array<{ WorkspaceId: string }>;
}

export interface UpdateConnectClientAddInRequest extends JsonObject {
  AddInId: string;
  ResourceId: string;
  Name?: string;
  URL?: string;
}

export interface UpdateConnectionAliasPermissionRequest extends JsonObject {
  AliasId: string;
  ConnectionAliasPermission: {
    SharedAccountId: string;
    AllowAssociation: boolean;
  };
}

export interface UpdateRulesOfIpGroupRequest extends JsonObject {
  GroupId: string;
  UserRules: IpRuleItem[];
}

export interface UpdateWorkspaceBundleRequest extends JsonObject {
  BundleId?: string;
  ImageId?: string;
}

export interface UpdateWorkspaceImagePermissionRequest extends JsonObject {
  ImageId: string;
  AllowCopyImage: boolean;
  SharedAccountId: string;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Response type of every operation that declares one. */
export interface OperationResponses {
  AssociateConnectionAlias: AssociateConnectionAliasResponse;
  AssociateIpGroups: EmptyResult;
  AuthorizeIpRules: EmptyResult;
  CopyWorkspaceImage: CopyWorkspaceImageResponse;
  CreateConnectClientAddIn: CreateConnectClientAddInResponse;
  CreateConnectionAlias: CreateConnectionAliasResponse;
  CreateIpGroup: CreateIpGroupResponse;
  CreateStandbyWorkspaces: CreateStandbyWorkspacesResponse;
  CreateTags: EmptyResult;
  CreateUpdatedWorkspaceImage: CreateUpdatedWorkspaceImageResponse;
  CreateWorkspaceBundle: CreateWorkspaceBundleResponse;
  CreateWorkspaceImage: CreateWorkspaceImageResponse;
  CreateWorkspaces: CreateWorkspacesResponse;
  DeleteClientBranding: EmptyResult;
  DeleteConnectClientAddIn: EmptyResult;
  DeleteConnectionAlias: EmptyResult;
  DeleteIpGroup: EmptyResult;
  DeleteTags: EmptyResult;
  DeleteWorkspaceBundle: EmptyResult;
  DeleteWorkspaceImage: EmptyResult;
  DeregisterWorkspaceDirectory: EmptyResult;
  DescribeAccount: DescribeAccountResponse;
  DescribeAccountModifications: DescribeAccountModificationsResponse;
  DescribeClientBranding: JsonObject;
  DescribeClientProperties: DescribeClientPropertiesResponse;
  DescribeConnectClientAddIns: DescribeConnectClientAddInsResponse;
  DescribeConnectionAliasPermissions: JsonObject;
  DescribeConnectionAliases: JsonObject;
  DescribeIpGroups: DescribeIpGroupsResponse;
  DescribeTags: DescribeTagsResponse;
  DescribeWorkspaceBundles: DescribeWorkspaceBundlesResponse;
  DescribeWorkspaceDirectories: DescribeWorkspaceDirectoriesResponse;
  DescribeWorkspaceImagePermissions: JsonObject;
  DescribeWorkspaceImages: JsonObject;
  DescribeWorkspaceSnapshots: DescribeWorkspaceSnapshotsResponse;
  DescribeWorkspaces: DescribeWorkspacesResponse;
  DescribeWorkspacesConnectionStatus: DescribeWorkspacesConnectionStatusResponse;
  DisassociateConnectionAlias: EmptyResult;
  DisassociateIpGroups: EmptyResult;
  ImportClientBranding: JsonObject;
  ImportWorkspaceImage: ImportWorkspaceImageResponse;
  ListAvailableManagementCidrRanges: ListAvailableManagementCidrRangesResponse;
  MigrateWorkspace: MigrateWorkspaceResponse;
  ModifyAccount: EmptyResult;
  ModifyCertificateBasedAuthProperties: EmptyResult;
  ModifyClientProperties: EmptyResult;
  ModifySamlProperties: EmptyResult;
  ModifySelfservicePermissions: EmptyResult;
  ModifyWorkspaceAccessProperties: EmptyResult;
  ModifyWorkspaceCreationProperties: EmptyResult;
  ModifyWorkspaceProperties: EmptyResult;
  ModifyWorkspaceState: EmptyResult;
  RebootWorkspaces: JsonObject;
  RebuildWorkspaces: JsonObject;
  RegisterWorkspaceDirectory: EmptyResult;
  RestoreWorkspace: EmptyResult;
  RevokeIpRules: EmptyResult;
  StartWorkspaces: JsonObject;
  StopWorkspaces: JsonObject;
  TerminateWorkspaces: JsonObject;
  UpdateConnectClientAddIn: EmptyResult;
  UpdateConnectionAliasPermission: EmptyResult;
  UpdateRulesOfIpGroup: EmptyResult;
  UpdateWorkspaceBundle: EmptyResult;
  UpdateWorkspaceImagePermission: EmptyResult;
}

/** Shape of one typed method of the client. */
export type OperationMethod = (
  body?: JsonObject,
  options?: RequestOptions
) => Promise<unknown>;

/** Typed operation surface, one method per operation id. */
export type WorkspacesClientMethods = {
  [K in OperationId]: (
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<K extends keyof OperationResponses ? OperationResponses[K] : unknown>;
};
