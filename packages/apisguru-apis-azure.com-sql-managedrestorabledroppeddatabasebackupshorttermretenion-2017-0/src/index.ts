export {
  ApiError,
  SDK_ENDPOINTS,
  SqlShortTermRetentionClient,
  buildPath,
  createClient,
  sanitizePathParam,
  type ClientOptions,
  type DroppedDatabaseScope,
  type ManagedBackupShortTermRetentionPolicy,
  type ManagedBackupShortTermRetentionPolicyListResult,
  type ManagedBackupShortTermRetentionPolicyProperties,
  type PolicyScope,
  type Resource,
  type RetryOptions,
  type SdkEndpoint,
  type UpsertPolicyParams,
} from "./client.js";

export {
  CreateOrUpdatePolicyInput,
  GetPolicyInput,
  ListByRestorableDroppedDatabaseInput,
  MCP_TOOLS,
  UpdatePolicyInput,
  createTools,
  findTool,
  type McpTool,
} from "./mcp.js";
