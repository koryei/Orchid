/**
 * Public entry point for the Cloud Deploy SDK and MCP server.
 *
 * The transport, endpoint table, security helpers and generic MCP machinery
 * live in `@factory/core`; this module re-exports the package surface.
 */
export {
  ApiError,
  DEFAULT_BASE_URL,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  MAX_BODY_CHARS,
  MAX_BODY_DEPTH,
  assertSafeBody,
  encodePathValue,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  serializeBody,
} from "./client";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  GlobalQuery,
  Operation,
  OperationInput,
  Page,
  PageQuery,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
} from "./client";

export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";

export type {
  AbandonReleaseRequest,
  AbandonReleaseResponse,
  AdvanceRolloutRequest,
  AdvanceRolloutResponse,
  ApproveRolloutRequest,
  ApproveRolloutResponse,
  Automation,
  AutomationRun,
  CancelOperationRequest,
  CreateAutomationQuery,
  CreateCustomTargetTypeQuery,
  CreateDeliveryPipelineQuery,
  CreateReleaseQuery,
  CreateRolloutQuery,
  CreateTargetQuery,
  CustomTargetType,
  DeleteTargetQuery,
  DeliveryPipeline,
  GetIamPolicyQuery,
  IgnoreJobRequest,
  IgnoreJobResponse,
  JobRun,
  ListAutomationRunsResponse,
  ListAutomationsResponse,
  ListCustomTargetTypesResponse,
  ListDeliveryPipelinesResponse,
  ListJobRunsResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  ListReleasesResponse,
  ListRolloutsResponse,
  ListTargetsResponse,
  PatchTargetQuery,
  Policy,
  Release,
  RetryJobRequest,
  RetryJobResponse,
  RollbackTargetRequest,
  RollbackTargetResponse,
  Rollout,
  SetIamPolicyRequest,
  Target,
  TerminateJobRunRequest,
  TerminateJobRunResponse,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/models";
export type {
  Empty,
  Location,
  Status,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/types";
