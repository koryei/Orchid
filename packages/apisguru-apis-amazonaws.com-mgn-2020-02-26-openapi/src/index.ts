export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  MgnApiError,
  MgnClient,
  SDK_ENDPOINTS,
  buildRequestUrl,
  createClient,
} from "./client";

export type {
  AccountID,
  Application,
  ApplicationID,
  Arn,
  AssociateSourceServersRequest,
  CreateApplicationRequest,
  CreateWaveRequest,
  EndpointSpec,
  ExportID,
  ImportID,
  ISO8601DatetimeString,
  Job,
  JobID,
  JsonObject,
  LaunchConfiguration,
  LaunchConfigurationTemplate,
  LaunchConfigurationTemplateID,
  LaunchDisposition,
  LaunchTemplateDiskConf,
  Licensing,
  LifeCycleState,
  MgnClientConfig,
  PaginationToken,
  PostLaunchActions,
  QueryOptions,
  ReplicationConfiguration,
  ReplicationConfigurationReplicatedDisk,
  ReplicationConfigurationTemplate,
  ReplicationConfigurationTemplateID,
  ReplicationType,
  RequestOptions,
  SignableRequest,
  Signer,
  SourceServer,
  SourceServerActionDocument,
  SourceServerID,
  SsmDocument,
  StartCutoverRequest,
  StartExportRequest,
  StartImportRequest,
  StartTestRequest,
  TagResourceRequest,
  TagsMap,
  TargetInstanceTypeRightSizingMethod,
  TemplateActionDocument,
  TerminateTargetInstancesRequest,
  VcenterClientID,
  Wave,
  WaveID,
} from "./client";

export { TokenManager, bearerHeader, bearerSigner, createTokenManager } from "./auth-exports";

export type { TokenAuth, TokenProvider } from "./auth-exports";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
