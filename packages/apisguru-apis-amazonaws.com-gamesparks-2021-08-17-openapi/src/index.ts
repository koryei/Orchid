export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  GameSparksApiError,
  GameSparksClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, fillPath, resolveSameOrigin } from "./url";

export type { QueryValue } from "./url";

export type {
  Connection,
  CreateGameRequest,
  CreateSnapshotRequest,
  CreateStageRequest,
  DeploymentResult,
  EndpointSpec,
  ExtensionDetails,
  ExtensionVersionDetails,
  GameConfigurationDetails,
  GameDetails,
  GameScope,
  GameSparksClientConfig,
  GameSummary,
  GeneratedCodeJobDetails,
  Generator,
  ImportGameConfigurationRequest,
  JsonObject,
  OperationId,
  Page,
  PlayerScope,
  RequestOptions,
  SdkEndpoint,
  Section,
  SectionModification,
  SnapshotDetails,
  SnapshotScope,
  SnapshotSummary,
  StageDeploymentDetails,
  StageDetails,
  StageScope,
  StageSummary,
  StartGeneratedCodeJobRequest,
  StartStageDeploymentRequest,
  TagResourceRequest,
  UpdateGameConfigurationRequest,
  UpdateGameRequest,
  UpdateSnapshotRequest,
  UpdateStageRequest,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
