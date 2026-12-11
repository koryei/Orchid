/**
 * Zero-dependency TypeScript SDK for Amazon WorkSpaces (2015-04-08).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 *
 * Operation methods are registered from the single {@link OPERATION_IDS}
 * table, so each operation name is emitted exactly once; the typed method
 * surface lives in the {@link WorkspacesClient} interface, which is erased at
 * build time.
 */
import { appendQuery } from "./query";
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

/** Query parameters accepted by an operation, mirroring its OpenAPI ones. */
export interface QueryOptions {
  Limit?: number;
  NextToken?: string;
}

/** Configuration for {@link WorkspacesClient}. */
export interface WorkspacesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class WorkspacesApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "WorkspacesApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://workspaces.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "WorkspacesService";

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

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

export interface AssociateConnectionAliasRequest extends JsonObject {
  AliasId: Identifier;
  ResourceId: string;
}

export interface AssociateConnectionAliasResponse extends JsonObject {
  ConnectionIdentifier?: string;
}

export interface AssociateIpGroupsRequest extends JsonObject {
  DirectoryId: Identifier;
  GroupIds: Identifier[];
}

export interface AuthorizeIpRulesRequest extends JsonObject {
  GroupId: Identifier;
  UserRules: IpRuleItem[];
}

export interface CopyWorkspaceImageRequest extends JsonObject {
  Name: string;
  Description?: string;
  SourceImageId: Identifier;
  SourceRegion: Region;
  Tags?: TagList;
}

export interface CopyWorkspaceImageResponse extends JsonObject {
  ImageId?: Identifier;
}

export interface CreateConnectClientAddInRequest extends JsonObject {
  ResourceId: Identifier;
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
  AliasId?: Identifier;
}

export interface CreateIpGroupRequest extends JsonObject {
  GroupName: string;
  GroupDesc?: string;
  UserRules?: IpRuleItem[];
  Tags?: TagList;
}

export interface CreateIpGroupResponse extends JsonObject {
  GroupId?: Identifier;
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
  SourceImageId: Identifier;
  Tags?: TagList;
}

export interface CreateUpdatedWorkspaceImageResponse extends JsonObject {
  ImageId?: Identifier;
}

export interface CreateWorkspaceBundleRequest extends JsonObject {
  BundleName: string;
  BundleDescription: string;
  ImageId: Identifier;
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
  WorkspaceId: Identifier;
  Tags?: TagList;
}

export interface CreateWorkspaceImageResponse extends JsonObject {
  ImageId?: Identifier;
  Name?: string;
  Description?: string;
  OperatingSystem?: { Type?: "WINDOWS" | "LINUX" };
  State?: "AVAILABLE" | "PENDING" | "ERROR";
  RequiredTenancy?: "DEFAULT" | "DEDICATED";
  Created?: Timestamp;
  OwnerAccountId?: AwsAccount;
}

export interface CreateWorkspacesRequest extends JsonObject {
  Workspaces: WorkspaceRequest[];
}

export interface CreateWorkspacesResponse extends JsonObject {
  FailedRequests?: JsonObject[];
  PendingRequests?: Workspace[];
}

export interface DeleteClientBrandingRequest extends JsonObject {
  ResourceId: Identifier;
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
  ResourceId: Identifier;
}

export interface DeleteConnectionAliasRequest extends JsonObject {
  AliasId: Identifier;
}

export interface DeleteIpGroupRequest extends JsonObject {
  GroupId: Identifier;
}

export interface DeleteTagsRequest extends JsonObject {
  ResourceId: string;
  TagKeys: string[];
}

export interface DeleteWorkspaceBundleRequest extends JsonObject {
  BundleId?: Identifier;
}

export interface DeleteWorkspaceImageRequest extends JsonObject {
  ImageId: Identifier;
}

export interface DeregisterWorkspaceDirectoryRequest extends JsonObject {
  DirectoryId: Identifier;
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
  ResourceId: Identifier;
}

export interface DescribeClientPropertiesRequest extends JsonObject {
  ResourceIds: string[];
}

export interface DescribeClientPropertiesResponse extends JsonObject {
  ClientPropertiesList?: JsonObject[];
}

export interface DescribeConnectClientAddInsRequest extends JsonObject {
  ResourceId: Identifier;
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeConnectClientAddInsResponse extends JsonObject {
  AddIns?: JsonObject[];
  NextToken?: PaginationToken;
}

export interface DescribeConnectionAliasPermissionsRequest extends JsonObject {
  AliasId: Identifier;
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeConnectionAliasesRequest extends JsonObject {
  AliasIds?: Identifier[];
  ResourceId?: string;
  Limit?: Limit;
  NextToken?: PaginationToken;
}

export interface DescribeIpGroupsRequest extends JsonObject {
  GroupIds?: Identifier[];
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
  BundleIds?: Identifier[];
  Owner?: string;
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceBundlesResponse extends JsonObject {
  Bundles?: WorkspaceBundle[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceDirectoriesRequest extends JsonObject {
  DirectoryIds?: Identifier[];
  Limit?: Limit;
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceDirectoriesResponse extends JsonObject {
  Directories?: WorkspaceDirectory[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspaceImagePermissionsRequest extends JsonObject {
  ImageId: Identifier;
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeWorkspaceImagesRequest extends JsonObject {
  ImageIds?: Identifier[];
  ImageType?: "OWNED" | "SHARED";
  NextToken?: PaginationToken;
  MaxResults?: Limit;
}

export interface DescribeWorkspaceSnapshotsRequest extends JsonObject {
  WorkspaceId: Identifier;
}

export interface DescribeWorkspaceSnapshotsResponse extends JsonObject {
  RebuildSnapshots?: Snapshot[];
  RestoreSnapshots?: Snapshot[];
}

export interface DescribeWorkspacesRequest extends JsonObject {
  WorkspaceIds?: Identifier[];
  DirectoryId?: Identifier;
  UserName?: string;
  BundleId?: Identifier;
  Limit?: Limit;
  NextToken?: PaginationToken;
}

export interface DescribeWorkspacesResponse extends JsonObject {
  Workspaces?: Workspace[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspacesConnectionStatusRequest extends JsonObject {
  WorkspaceIds?: Identifier[];
  NextToken?: PaginationToken;
}

export interface DescribeWorkspacesConnectionStatusResponse extends JsonObject {
  WorkspacesConnectionStatus?: WorkspaceConnectionStatus[];
  NextToken?: PaginationToken;
}

export interface DisassociateConnectionAliasRequest extends JsonObject {
  AliasId: Identifier;
}

export interface DisassociateIpGroupsRequest extends JsonObject {
  DirectoryId: Identifier;
  GroupIds: Identifier[];
}

export interface ImportClientBrandingRequest extends JsonObject {
  ResourceId: Identifier;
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
  ImageId?: Identifier;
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
  SourceWorkspaceId: Identifier;
  BundleId: Identifier;
}

export interface MigrateWorkspaceResponse extends JsonObject {
  SourceWorkspaceId?: Identifier;
  TargetWorkspaceId?: Identifier;
}

export interface ModifyAccountRequest extends JsonObject {
  DedicatedTenancySupport?: "ENABLED";
  DedicatedTenancyManagementCidrRange?: string;
}

export interface ModifyCertificateBasedAuthPropertiesRequest extends JsonObject {
  ResourceId: Identifier;
  CertificateBasedAuthProperties?: CertificateBasedAuthProperties;
  PropertiesToDelete?: string[];
}

export interface ModifyClientPropertiesRequest extends JsonObject {
  ResourceId: string;
  ClientProperties: JsonObject;
}

export interface ModifySamlPropertiesRequest extends JsonObject {
  ResourceId: Identifier;
  SamlProperties?: SamlProperties;
  PropertiesToDelete?: string[];
}

export interface ModifySelfservicePermissionsRequest extends JsonObject {
  ResourceId: Identifier;
  SelfservicePermissions: SelfservicePermissions;
}

export interface ModifyWorkspaceAccessPropertiesRequest extends JsonObject {
  ResourceId: Identifier;
  WorkspaceAccessProperties: WorkspaceAccessProperties;
}

export interface ModifyWorkspaceCreationPropertiesRequest extends JsonObject {
  ResourceId: Identifier;
  WorkspaceCreationProperties: WorkspaceCreationProperties;
}

export interface ModifyWorkspacePropertiesRequest extends JsonObject {
  WorkspaceId: Identifier;
  WorkspaceProperties: WorkspaceProperties;
}

export interface ModifyWorkspaceStateRequest extends JsonObject {
  WorkspaceId: Identifier;
  WorkspaceState: TargetWorkspaceState;
}

export interface RebootWorkspacesRequest extends JsonObject {
  RebootWorkspaceRequests: Array<{ WorkspaceId: Identifier }>;
}

export interface RebuildWorkspacesRequest extends JsonObject {
  RebuildWorkspaceRequests: Array<{ WorkspaceId: Identifier }>;
}

export interface RegisterWorkspaceDirectoryRequest extends JsonObject {
  DirectoryId: Identifier;
  SubnetIds?: string[];
  EnableWorkDocs: boolean;
  EnableSelfService?: boolean;
  Tenancy?: "DEDICATED" | "SHARED";
  Tags?: TagList;
}

export interface RestoreWorkspaceRequest extends JsonObject {
  WorkspaceId: Identifier;
}

export interface RevokeIpRulesRequest extends JsonObject {
  GroupId: Identifier;
  UserRules: string[];
}

export interface StartWorkspacesRequest extends JsonObject {
  StartWorkspaceRequests: Array<{ WorkspaceId?: Identifier }>;
}

export interface StopWorkspacesRequest extends JsonObject {
  StopWorkspaceRequests: Array<{ WorkspaceId?: Identifier }>;
}

export interface TerminateWorkspacesRequest extends JsonObject {
  TerminateWorkspaceRequests: Array<{ WorkspaceId: Identifier }>;
}

export interface UpdateConnectClientAddInRequest extends JsonObject {
  AddInId: string;
  ResourceId: Identifier;
  Name?: string;
  URL?: string;
}

export interface UpdateConnectionAliasPermissionRequest extends JsonObject {
  AliasId: Identifier;
  ConnectionAliasPermission: {
    SharedAccountId: AwsAccount;
    AllowAssociation: boolean;
  };
}

export interface UpdateRulesOfIpGroupRequest extends JsonObject {
  GroupId: Identifier;
  UserRules: IpRuleItem[];
}

export interface UpdateWorkspaceBundleRequest extends JsonObject {
  BundleId?: Identifier;
  ImageId?: Identifier;
}

export interface UpdateWorkspaceImagePermissionRequest extends JsonObject {
  ImageId: Identifier;
  AllowCopyImage: boolean;
  SharedAccountId: AwsAccount;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateConnectionAlias",
  "AssociateIpGroups",
  "AuthorizeIpRules",
  "CopyWorkspaceImage",
  "CreateConnectClientAddIn",
  "CreateConnectionAlias",
  "CreateIpGroup",
  "CreateStandbyWorkspaces",
  "CreateTags",
  "CreateUpdatedWorkspaceImage",
  "CreateWorkspaceBundle",
  "CreateWorkspaceImage",
  "CreateWorkspaces",
  "DeleteClientBranding",
  "DeleteConnectClientAddIn",
  "DeleteConnectionAlias",
  "DeleteIpGroup",
  "DeleteTags",
  "DeleteWorkspaceBundle",
  "DeleteWorkspaceImage",
  "DeregisterWorkspaceDirectory",
  "DescribeAccount",
  "DescribeAccountModifications",
  "DescribeClientBranding",
  "DescribeClientProperties",
  "DescribeConnectClientAddIns",
  "DescribeConnectionAliasPermissions",
  "DescribeConnectionAliases",
  "DescribeIpGroups",
  "DescribeTags",
  "DescribeWorkspaceBundles",
  "DescribeWorkspaceDirectories",
  "DescribeWorkspaceImagePermissions",
  "DescribeWorkspaceImages",
  "DescribeWorkspaceSnapshots",
  "DescribeWorkspaces",
  "DescribeWorkspacesConnectionStatus",
  "DisassociateConnectionAlias",
  "DisassociateIpGroups",
  "ImportClientBranding",
  "ImportWorkspaceImage",
  "ListAvailableManagementCidrRanges",
  "MigrateWorkspace",
  "ModifyAccount",
  "ModifyCertificateBasedAuthProperties",
  "ModifyClientProperties",
  "ModifySamlProperties",
  "ModifySelfservicePermissions",
  "ModifyWorkspaceAccessProperties",
  "ModifyWorkspaceCreationProperties",
  "ModifyWorkspaceProperties",
  "ModifyWorkspaceState",
  "RebootWorkspaces",
  "RebuildWorkspaces",
  "RegisterWorkspaceDirectory",
  "RestoreWorkspace",
  "RevokeIpRules",
  "StartWorkspaces",
  "StopWorkspaces",
  "TerminateWorkspaces",
  "UpdateConnectClientAddIn",
  "UpdateConnectionAliasPermission",
  "UpdateRulesOfIpGroup",
  "UpdateWorkspaceBundle",
  "UpdateWorkspaceImagePermission",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Operations that also accept OpenAPI query parameters. */
export const QUERY_OPERATION_IDS: readonly OperationId[] = [
  "DescribeWorkspaceBundles",
  "DescribeWorkspaceDirectories",
  "DescribeWorkspaces",
];

/**
 * Body fields that are also sent as query parameters, per operation. One
 * table drives the wire details so no operation repeats them.
 */
const QUERY_KEYS: Readonly<Record<string, readonly string[]>> = {
  DescribeWorkspaceBundles: ["NextToken"],
  DescribeWorkspaceDirectories: ["NextToken"],
  DescribeWorkspaces: ["Limit", "NextToken"],
};

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  const raw = (body as Record<string, unknown> | null)?.["__type"];
  if (typeof raw !== "string") {
    return undefined;
  }
  const at = raw.indexOf("#");
  return at < 0 ? raw : raw.slice(at + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

/**
 * Transport for Amazon WorkSpaces.
 *
 * Timeouts, abort signals and retry with backoff live in {@link WorkspacesClient.invoke};
 * every operation method is a table-driven forwarder onto it.
 */
export class WorkspacesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: WorkspacesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://workspaces.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Dispatches one operation by name: the single implementation behind every method. */
  async invoke<T>(operationId: string, body?: JsonObject, options?: RequestOptions): Promise<T> {
    const query: Record<string, string | number | undefined> = {};
    for (const key of QUERY_KEYS[operationId] ?? []) {
      query[key] = body?.[key] as string | number | undefined;
    }
    const url = this.buildUrl(appendQuery(operationPath(operationId), query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = {
          ...this.defaultHeaders,
          "X-Amz-Target": `${SERVICE_TARGET_PREFIX}.${operationId}`,
          ...options?.headers,
        };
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
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.includes(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new WorkspacesApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof WorkspacesApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/**
 * Typed operation surface. Each member forwards to
 * {@link WorkspacesClient.invoke}; declaration merging keeps it type-only so
 * no method body is emitted per operation.
 */
export interface WorkspacesClient {
  associateConnectionAlias(
    body: AssociateConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<AssociateConnectionAliasResponse>;
  associateIpGroups(body: AssociateIpGroupsRequest, options?: RequestOptions): Promise<EmptyResult>;
  authorizeIpRules(body: AuthorizeIpRulesRequest, options?: RequestOptions): Promise<EmptyResult>;
  copyWorkspaceImage(
    body: CopyWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<CopyWorkspaceImageResponse>;
  createConnectClientAddIn(
    body: CreateConnectClientAddInRequest,
    options?: RequestOptions
  ): Promise<CreateConnectClientAddInResponse>;
  createConnectionAlias(
    body: CreateConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<CreateConnectionAliasResponse>;
  createIpGroup(
    body: CreateIpGroupRequest,
    options?: RequestOptions
  ): Promise<CreateIpGroupResponse>;
  createStandbyWorkspaces(
    body: CreateStandbyWorkspacesRequest,
    options?: RequestOptions
  ): Promise<CreateStandbyWorkspacesResponse>;
  createTags(body: CreateTagsRequest, options?: RequestOptions): Promise<EmptyResult>;
  createUpdatedWorkspaceImage(
    body: CreateUpdatedWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<CreateUpdatedWorkspaceImageResponse>;
  createWorkspaceBundle(
    body: CreateWorkspaceBundleRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspaceBundleResponse>;
  createWorkspaceImage(
    body: CreateWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspaceImageResponse>;
  createWorkspaces(
    body: CreateWorkspacesRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspacesResponse>;
  deleteClientBranding(
    body: DeleteClientBrandingRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  deleteConnectClientAddIn(
    body: DeleteConnectClientAddInRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  deleteConnectionAlias(
    body: DeleteConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  deleteIpGroup(body: DeleteIpGroupRequest, options?: RequestOptions): Promise<EmptyResult>;
  deleteTags(body: DeleteTagsRequest, options?: RequestOptions): Promise<EmptyResult>;
  deleteWorkspaceBundle(
    body: DeleteWorkspaceBundleRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  deleteWorkspaceImage(
    body: DeleteWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  deregisterWorkspaceDirectory(
    body: DeregisterWorkspaceDirectoryRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  describeAccount(body?: JsonObject, options?: RequestOptions): Promise<DescribeAccountResponse>;
  describeAccountModifications(
    body?: DescribeAccountModificationsRequest,
    options?: RequestOptions
  ): Promise<DescribeAccountModificationsResponse>;
  describeClientBranding(
    body: DescribeClientBrandingRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  describeClientProperties(
    body: DescribeClientPropertiesRequest,
    options?: RequestOptions
  ): Promise<DescribeClientPropertiesResponse>;
  describeConnectClientAddIns(
    body: DescribeConnectClientAddInsRequest,
    options?: RequestOptions
  ): Promise<DescribeConnectClientAddInsResponse>;
  describeConnectionAliasPermissions(
    body: DescribeConnectionAliasPermissionsRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  describeConnectionAliases(
    body?: DescribeConnectionAliasesRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  describeIpGroups(
    body?: DescribeIpGroupsRequest,
    options?: RequestOptions
  ): Promise<DescribeIpGroupsResponse>;
  describeTags(
    body: DescribeTagsRequest,
    options?: RequestOptions
  ): Promise<DescribeTagsResponse>;
  describeWorkspaceBundles(
    body?: DescribeWorkspaceBundlesRequest,
    options?: RequestOptions
  ): Promise<DescribeWorkspaceBundlesResponse>;
  describeWorkspaceDirectories(
    body?: DescribeWorkspaceDirectoriesRequest,
    options?: RequestOptions
  ): Promise<DescribeWorkspaceDirectoriesResponse>;
  describeWorkspaceImagePermissions(
    body: DescribeWorkspaceImagePermissionsRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  describeWorkspaceImages(
    body?: DescribeWorkspaceImagesRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  describeWorkspaceSnapshots(
    body: DescribeWorkspaceSnapshotsRequest,
    options?: RequestOptions
  ): Promise<DescribeWorkspaceSnapshotsResponse>;
  describeWorkspaces(
    body?: DescribeWorkspacesRequest,
    options?: RequestOptions
  ): Promise<DescribeWorkspacesResponse>;
  describeWorkspacesConnectionStatus(
    body?: DescribeWorkspacesConnectionStatusRequest,
    options?: RequestOptions
  ): Promise<DescribeWorkspacesConnectionStatusResponse>;
  disassociateConnectionAlias(
    body: DisassociateConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  disassociateIpGroups(
    body: DisassociateIpGroupsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  importClientBranding(
    body: ImportClientBrandingRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  importWorkspaceImage(
    body: ImportWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<ImportWorkspaceImageResponse>;
  listAvailableManagementCidrRanges(
    body: ListAvailableManagementCidrRangesRequest,
    options?: RequestOptions
  ): Promise<ListAvailableManagementCidrRangesResponse>;
  migrateWorkspace(
    body: MigrateWorkspaceRequest,
    options?: RequestOptions
  ): Promise<MigrateWorkspaceResponse>;
  modifyAccount(body?: ModifyAccountRequest, options?: RequestOptions): Promise<EmptyResult>;
  modifyCertificateBasedAuthProperties(
    body: ModifyCertificateBasedAuthPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  modifyClientProperties(
    body: ModifyClientPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  modifySamlProperties(
    body: ModifySamlPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  modifySelfservicePermissions(
    body: ModifySelfservicePermissionsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  modifyWorkspaceAccessProperties(
    body: ModifyWorkspaceAccessPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  modifyWorkspaceCreationProperties(
    body: ModifyWorkspaceCreationPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  modifyWorkspaceProperties(
    body: ModifyWorkspacePropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  modifyWorkspaceState(
    body: ModifyWorkspaceStateRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  rebootWorkspaces(body: RebootWorkspacesRequest, options?: RequestOptions): Promise<JsonObject>;
  rebuildWorkspaces(body: RebuildWorkspacesRequest, options?: RequestOptions): Promise<JsonObject>;
  registerWorkspaceDirectory(
    body: RegisterWorkspaceDirectoryRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  restoreWorkspace(
    body: RestoreWorkspaceRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  revokeIpRules(body: RevokeIpRulesRequest, options?: RequestOptions): Promise<EmptyResult>;
  startWorkspaces(body: StartWorkspacesRequest, options?: RequestOptions): Promise<JsonObject>;
  stopWorkspaces(body: StopWorkspacesRequest, options?: RequestOptions): Promise<JsonObject>;
  terminateWorkspaces(
    body: TerminateWorkspacesRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateConnectClientAddIn(
    body: UpdateConnectClientAddInRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  updateConnectionAliasPermission(
    body: UpdateConnectionAliasPermissionRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  updateRulesOfIpGroup(
    body: UpdateRulesOfIpGroupRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  updateWorkspaceBundle(
    body: UpdateWorkspaceBundleRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  updateWorkspaceImagePermission(
    body: UpdateWorkspaceImagePermissionRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
}

type OperationForwarder = (
  this: WorkspacesClient,
  body?: JsonObject,
  options?: RequestOptions
) => Promise<unknown>;

const forwarders = WorkspacesClient.prototype as unknown as Record<string, OperationForwarder>;

for (const operationId of OPERATION_IDS) {
  forwarders[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: WorkspacesClient,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.invoke(operationId, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: WorkspacesClientConfig = {}): WorkspacesClient {
  return new WorkspacesClient(config);
}

// ---------------------------------------------------------------------------
// Transport hardening
//
// Every operation method (and therefore every MCP tool handler) funnels
// through `invoke`, so validation is installed exactly once, here:
//   * the operation id must be one of the declared operations (no path
//     traversal into an arbitrary target);
//   * caller headers are checked for CRLF/control characters and may not
//     override the transport-owned ones (no header injection, no retargeting);
//   * JSON bodies are walked and refused if they carry prototype-polluting
//     keys or absurd nesting (no `__proto__` pollution, no deep-nesting DoS);
//   * error messages are redacted before they escape (no token leakage).
// ---------------------------------------------------------------------------
import { assertSafePathSegment, sanitizeHeaders, sanitizeJson, sanitizeText } from "./sanitize";

const originalInvoke = WorkspacesClient.prototype.invoke;
const KNOWN_OPERATIONS: ReadonlySet<string> = new Set<string>(OPERATION_IDS);

WorkspacesClient.prototype.invoke = async function hardenedInvoke<T>(
  this: WorkspacesClient,
  operationId: string,
  body?: JsonObject,
  options?: RequestOptions
): Promise<T> {
  assertSafePathSegment(operationId, "operationId");
  if (!KNOWN_OPERATIONS.has(operationId)) {
    throw new Error(`Unknown operation: ${sanitizeText(operationId)}`);
  }
  const safeOptions: RequestOptions = {
    headers: sanitizeHeaders(options?.headers),
    signal: options?.signal,
  };
  const safeBody = body === undefined ? undefined : sanitizeJson(body);
  try {
    const result = await originalInvoke.call(this, operationId, safeBody, safeOptions);
    return result as T;
  } catch (error) {
    if (error instanceof WorkspacesApiError) {
      throw new WorkspacesApiError(
        sanitizeText(error.message),
        error.status,
        error.body,
        error.code
      );
    }
    throw new Error(sanitizeText(error instanceof Error ? error.message : "request failed"));
  }
};
