/**
 * Zero-dependency TypeScript SDK for Amazon WorkSpaces (2015-04-08).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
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
 * Client for Amazon WorkSpaces.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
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

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return operationPath(operationId);
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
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
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new WorkspacesApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof WorkspacesApiError || external?.aborted === true) {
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

  /** Associates a connection alias with a directory. */
  associateConnectionAlias(
    body: AssociateConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<AssociateConnectionAliasResponse> {
    return this.invoke<AssociateConnectionAliasResponse>("AssociateConnectionAlias", body, options);
  }

  /** Associates an IP access control group with a directory. */
  associateIpGroups(body: AssociateIpGroupsRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AssociateIpGroups", body, options);
  }

  /** Adds one or more rules to an IP access control group. */
  authorizeIpRules(body: AuthorizeIpRulesRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AuthorizeIpRules", body, options);
  }

  /** Copies a WorkSpace image from one Region to the current Region. */
  copyWorkspaceImage(
    body: CopyWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<CopyWorkspaceImageResponse> {
    return this.invoke<CopyWorkspaceImageResponse>("CopyWorkspaceImage", body, options);
  }

  /** Creates an Amazon Connect client add-in for a directory. */
  createConnectClientAddIn(
    body: CreateConnectClientAddInRequest,
    options?: RequestOptions
  ): Promise<CreateConnectClientAddInResponse> {
    return this.invoke<CreateConnectClientAddInResponse>("CreateConnectClientAddIn", body, options);
  }

  /** Creates a connection alias used for cross-Region redirection. */
  createConnectionAlias(
    body: CreateConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<CreateConnectionAliasResponse> {
    return this.invoke<CreateConnectionAliasResponse>("CreateConnectionAlias", body, options);
  }

  /** Creates an IP access control group. */
  createIpGroup(body: CreateIpGroupRequest, options?: RequestOptions): Promise<CreateIpGroupResponse> {
    return this.invoke<CreateIpGroupResponse>("CreateIpGroup", body, options);
  }

  /** Creates a standby WorkSpace in a secondary Region. */
  createStandbyWorkspaces(
    body: CreateStandbyWorkspacesRequest,
    options?: RequestOptions
  ): Promise<CreateStandbyWorkspacesResponse> {
    return this.invoke<CreateStandbyWorkspacesResponse>("CreateStandbyWorkspaces", body, options);
  }

  /** Creates tags for a WorkSpaces resource. */
  createTags(body: CreateTagsRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("CreateTags", body, options);
  }

  /** Creates an updated WorkSpace image from a source image. */
  createUpdatedWorkspaceImage(
    body: CreateUpdatedWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<CreateUpdatedWorkspaceImageResponse> {
    return this.invoke<CreateUpdatedWorkspaceImageResponse>(
      "CreateUpdatedWorkspaceImage",
      body,
      options
    );
  }

  /** Creates a WorkSpace bundle from an image. */
  createWorkspaceBundle(
    body: CreateWorkspaceBundleRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspaceBundleResponse> {
    return this.invoke<CreateWorkspaceBundleResponse>("CreateWorkspaceBundle", body, options);
  }

  /** Creates a WorkSpace image from an existing WorkSpace. */
  createWorkspaceImage(
    body: CreateWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspaceImageResponse> {
    return this.invoke<CreateWorkspaceImageResponse>("CreateWorkspaceImage", body, options);
  }

  /** Creates one or more WorkSpaces. */
  createWorkspaces(
    body: CreateWorkspacesRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspacesResponse> {
    return this.invoke<CreateWorkspacesResponse>("CreateWorkspaces", body, options);
  }

  /** Deletes customized client branding for the given device types. */
  deleteClientBranding(
    body: DeleteClientBrandingRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteClientBranding", body, options);
  }

  /** Deletes an Amazon Connect client add-in. */
  deleteConnectClientAddIn(
    body: DeleteConnectClientAddInRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteConnectClientAddIn", body, options);
  }

  /** Deletes a connection alias. */
  deleteConnectionAlias(
    body: DeleteConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteConnectionAlias", body, options);
  }

  /** Deletes an IP access control group. */
  deleteIpGroup(body: DeleteIpGroupRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteIpGroup", body, options);
  }

  /** Deletes tags from a WorkSpaces resource. */
  deleteTags(body: DeleteTagsRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteTags", body, options);
  }

  /** Deletes a WorkSpace bundle. */
  deleteWorkspaceBundle(
    body: DeleteWorkspaceBundleRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteWorkspaceBundle", body, options);
  }

  /** Deletes a WorkSpace image. */
  deleteWorkspaceImage(
    body: DeleteWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteWorkspaceImage", body, options);
  }

  /** Deregisters a directory from WorkSpaces. */
  deregisterWorkspaceDirectory(
    body: DeregisterWorkspaceDirectoryRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeregisterWorkspaceDirectory", body, options);
  }

  /** Describes Bring Your Own License configuration of the account. */
  describeAccount(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<DescribeAccountResponse> {
    return this.invoke<DescribeAccountResponse>("DescribeAccount", body, options);
  }

  /** Describes modifications to the BYOL configuration of the account. */
  describeAccountModifications(
    body: DescribeAccountModificationsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeAccountModificationsResponse> {
    return this.invoke<DescribeAccountModificationsResponse>(
      "DescribeAccountModifications",
      body,
      options
    );
  }

  /** Describes client branding for a directory. */
  describeClientBranding(
    body: DescribeClientBrandingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke<JsonObject>("DescribeClientBranding", body, options);
  }

  /** Describes WorkSpaces client properties for directories. */
  describeClientProperties(
    body: DescribeClientPropertiesRequest,
    options?: RequestOptions
  ): Promise<DescribeClientPropertiesResponse> {
    return this.invoke<DescribeClientPropertiesResponse>("DescribeClientProperties", body, options);
  }

  /** Retrieves the Amazon Connect client add-ins created for a directory. */
  describeConnectClientAddIns(
    body: DescribeConnectClientAddInsRequest,
    options?: RequestOptions
  ): Promise<DescribeConnectClientAddInsResponse> {
    return this.invoke<DescribeConnectClientAddInsResponse>(
      "DescribeConnectClientAddIns",
      body,
      options
    );
  }

  /** Describes permissions granted for a connection alias. */
  describeConnectionAliasPermissions(
    body: DescribeConnectionAliasPermissionsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke<JsonObject>("DescribeConnectionAliasPermissions", body, options);
  }

  /** Retrieves the connection aliases used for cross-Region redirection. */
  describeConnectionAliases(
    body: DescribeConnectionAliasesRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke<JsonObject>("DescribeConnectionAliases", body, options);
  }

  /** Describes IP access control groups. */
  describeIpGroups(
    body: DescribeIpGroupsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeIpGroupsResponse> {
    return this.invoke<DescribeIpGroupsResponse>("DescribeIpGroups", body, options);
  }

  /** Describes tags for a WorkSpaces resource. */
  describeTags(
    body: DescribeTagsRequest,
    options?: RequestOptions
  ): Promise<DescribeTagsResponse> {
    return this.invoke<DescribeTagsResponse>("DescribeTags", body, options);
  }

  /** Retrieves the available WorkSpace bundles. */
  describeWorkspaceBundles(
    body: DescribeWorkspaceBundlesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeWorkspaceBundlesResponse> {
    return this.invoke<DescribeWorkspaceBundlesResponse>("DescribeWorkspaceBundles", body, options, {
      NextToken: body.NextToken,
    });
  }

  /** Describes the directories registered with WorkSpaces. */
  describeWorkspaceDirectories(
    body: DescribeWorkspaceDirectoriesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeWorkspaceDirectoriesResponse> {
    return this.invoke<DescribeWorkspaceDirectoriesResponse>(
      "DescribeWorkspaceDirectories",
      body,
      options,
      { NextToken: body.NextToken }
    );
  }

  /** Describes image permissions granted to other accounts. */
  describeWorkspaceImagePermissions(
    body: DescribeWorkspaceImagePermissionsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke<JsonObject>("DescribeWorkspaceImagePermissions", body, options);
  }

  /** Describes WorkSpace images. */
  describeWorkspaceImages(
    body: DescribeWorkspaceImagesRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke<JsonObject>("DescribeWorkspaceImages", body, options);
  }

  /** Describes the snapshots of a WorkSpace. */
  describeWorkspaceSnapshots(
    body: DescribeWorkspaceSnapshotsRequest,
    options?: RequestOptions
  ): Promise<DescribeWorkspaceSnapshotsResponse> {
    return this.invoke<DescribeWorkspaceSnapshotsResponse>(
      "DescribeWorkspaceSnapshots",
      body,
      options
    );
  }

  /** Describes WorkSpaces, optionally filtered. */
  describeWorkspaces(
    body: DescribeWorkspacesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeWorkspacesResponse> {
    return this.invoke<DescribeWorkspacesResponse>("DescribeWorkspaces", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Describes the connection status of WorkSpaces. */
  describeWorkspacesConnectionStatus(
    body: DescribeWorkspacesConnectionStatusRequest = {},
    options?: RequestOptions
  ): Promise<DescribeWorkspacesConnectionStatusResponse> {
    return this.invoke<DescribeWorkspacesConnectionStatusResponse>(
      "DescribeWorkspacesConnectionStatus",
      body,
      options
    );
  }

  /** Disassociates a connection alias from a directory. */
  disassociateConnectionAlias(
    body: DisassociateConnectionAliasRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisassociateConnectionAlias", body, options);
  }

  /** Disassociates an IP access control group from a directory. */
  disassociateIpGroups(
    body: DisassociateIpGroupsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisassociateIpGroups", body, options);
  }

  /** Imports client branding for a directory. */
  importClientBranding(
    body: ImportClientBrandingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke<JsonObject>("ImportClientBranding", body, options);
  }

  /** Imports a BYOL image into WorkSpaces. */
  importWorkspaceImage(
    body: ImportWorkspaceImageRequest,
    options?: RequestOptions
  ): Promise<ImportWorkspaceImageResponse> {
    return this.invoke<ImportWorkspaceImageResponse>("ImportWorkspaceImage", body, options);
  }

  /** Lists IPv4 CIDR ranges available for the management network interface. */
  listAvailableManagementCidrRanges(
    body: ListAvailableManagementCidrRangesRequest,
    options?: RequestOptions
  ): Promise<ListAvailableManagementCidrRangesResponse> {
    return this.invoke<ListAvailableManagementCidrRangesResponse>(
      "ListAvailableManagementCidrRanges",
      body,
      options
    );
  }

  /** Migrates a WorkSpace to a different bundle. */
  migrateWorkspace(
    body: MigrateWorkspaceRequest,
    options?: RequestOptions
  ): Promise<MigrateWorkspaceResponse> {
    return this.invoke<MigrateWorkspaceResponse>("MigrateWorkspace", body, options);
  }

  /** Modifies the BYOL configuration of the account. */
  modifyAccount(body: ModifyAccountRequest = {}, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyAccount", body, options);
  }

  /** Modifies certificate-based authentication properties of a directory. */
  modifyCertificateBasedAuthProperties(
    body: ModifyCertificateBasedAuthPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyCertificateBasedAuthProperties", body, options);
  }

  /** Modifies client properties of a directory. */
  modifyClientProperties(
    body: ModifyClientPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyClientProperties", body, options);
  }

  /** Modifies SAML 2.0 properties of a directory. */
  modifySamlProperties(
    body: ModifySamlPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifySamlProperties", body, options);
  }

  /** Modifies self-service capabilities for end users. */
  modifySelfservicePermissions(
    body: ModifySelfservicePermissionsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifySelfservicePermissions", body, options);
  }

  /** Modifies which devices can access WorkSpaces in a directory. */
  modifyWorkspaceAccessProperties(
    body: ModifyWorkspaceAccessPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyWorkspaceAccessProperties", body, options);
  }

  /** Modifies the default WorkSpace creation properties of a directory. */
  modifyWorkspaceCreationProperties(
    body: ModifyWorkspaceCreationPropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyWorkspaceCreationProperties", body, options);
  }

  /** Modifies the properties of a WorkSpace. */
  modifyWorkspaceProperties(
    body: ModifyWorkspacePropertiesRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyWorkspaceProperties", body, options);
  }

  /** Sets the state of a WorkSpace. */
  modifyWorkspaceState(
    body: ModifyWorkspaceStateRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyWorkspaceState", body, options);
  }

  /** Reboots WorkSpaces. */
  rebootWorkspaces(body: RebootWorkspacesRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke<JsonObject>("RebootWorkspaces", body, options);
  }

  /** Rebuilds WorkSpaces. */
  rebuildWorkspaces(body: RebuildWorkspacesRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke<JsonObject>("RebuildWorkspaces", body, options);
  }

  /** Registers a directory with WorkSpaces. */
  registerWorkspaceDirectory(
    body: RegisterWorkspaceDirectoryRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RegisterWorkspaceDirectory", body, options);
  }

  /** Restores a WorkSpace to its last known healthy state. */
  restoreWorkspace(body: RestoreWorkspaceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RestoreWorkspace", body, options);
  }

  /** Removes rules from an IP access control group. */
  revokeIpRules(body: RevokeIpRulesRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RevokeIpRules", body, options);
  }

  /** Starts WorkSpaces. */
  startWorkspaces(body: StartWorkspacesRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke<JsonObject>("StartWorkspaces", body, options);
  }

  /** Stops WorkSpaces. */
  stopWorkspaces(body: StopWorkspacesRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke<JsonObject>("StopWorkspaces", body, options);
  }

  /** Terminates WorkSpaces. */
  terminateWorkspaces(
    body: TerminateWorkspacesRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke<JsonObject>("TerminateWorkspaces", body, options);
  }

  /** Updates an Amazon Connect client add-in. */
  updateConnectClientAddIn(
    body: UpdateConnectClientAddInRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateConnectClientAddIn", body, options);
  }

  /** Shares or unshares a connection alias with an account. */
  updateConnectionAliasPermission(
    body: UpdateConnectionAliasPermissionRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateConnectionAliasPermission", body, options);
  }

  /** Replaces the rules of an IP access control group. */
  updateRulesOfIpGroup(
    body: UpdateRulesOfIpGroupRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateRulesOfIpGroup", body, options);
  }

  /** Updates a WorkSpace bundle with a new image. */
  updateWorkspaceBundle(
    body: UpdateWorkspaceBundleRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateWorkspaceBundle", body, options);
  }

  /** Shares or unshares an image with an account. */
  updateWorkspaceImagePermission(
    body: UpdateWorkspaceImagePermissionRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateWorkspaceImagePermission", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: WorkspacesClientConfig = {}): WorkspacesClient {
  return new WorkspacesClient(config);
}
