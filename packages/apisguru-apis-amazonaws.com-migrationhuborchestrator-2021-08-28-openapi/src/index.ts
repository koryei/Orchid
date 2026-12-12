/**
 * Public surface of the AWS Migration Hub Orchestrator SDK and MCP server.
 *
 * Shared guards, transport and token handling live in @factory/core; this
 * module re-exports them so consumers have one import site.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  MigrationHubOrchestratorApiError,
  MigrationHubOrchestratorClient,
  SERVICE_TARGET_PREFIX,
  createClient,
} from "./client";

export { ROUTES, SDK_ENDPOINTS, humanize, methodName } from "./routes";

export type { OperationId, Route, SdkEndpoint } from "./routes";

export type {
  CreateWorkflowRequest,
  CreateWorkflowStepGroupRequest,
  CreateWorkflowStepRequest,
  DataType,
  EmptyResponse,
  EntityId,
  ListTemplatesQuery,
  ListWorkflowsQuery,
  MaxResults,
  MigrationWorkflowStatusEnum,
  NextToken,
  OperationResponse,
  Owner,
  PaginatedQuery,
  PlatformCommand,
  PlatformScriptKey,
  PluginHealth,
  ResourceArn,
  RunEnvironment,
  StepActionType,
  StepGroupStatus,
  StepInput,
  StepInputParameters,
  StepStatus,
  StringList,
  StringMap,
  StringValue,
  TagKey,
  TagResourceRequest,
  TagValue,
  TargetType,
  TemplateStatus,
  Timestamp,
  Tool,
  UntagResourceQuery,
  UpdateWorkflowRequest,
  UpdateWorkflowStepGroupRequest,
  UpdateWorkflowStepRequest,
  WorkflowStepAutomationConfiguration,
  WorkflowStepOutput,
} from "./types";

export type {
  ClientConfig,
  EndpointSpec,
  JsonObject,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/transport";

export {
  REDACTED,
  appendQuery,
  assertBoundedPayload,
  assertNoControlChars,
  assertSafeHeader,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeOrigin,
  isDangerousKey,
  parseJsonSafely,
  redactMessage,
  resolveSameOrigin,
  sanitizeJsonValue,
  stripFragment,
  toRedactedError,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";

export type {
  PayloadLimits,
  QueryValue,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";

export {
  SingleFlightTokenProvider,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/auth";

export type { TokenSource } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/auth";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
