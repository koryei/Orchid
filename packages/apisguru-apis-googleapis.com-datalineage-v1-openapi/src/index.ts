/**
 * Public entry point for the Data Lineage SDK and MCP server.
 */
export {
  ApiError,
  DataLineageClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  BatchSearchLinkProcessesRequest,
  BatchSearchLinkProcessesResponse,
  CancelOperationRequest,
  ClientConfig,
  Empty,
  EndpointSpec,
  EntityReference,
  EventLink,
  FetchLike,
  HttpMethod,
  Json,
  LineageEvent,
  Link,
  ListLineageEventsResponse,
  ListOperationsResponse,
  ListProcessesResponse,
  ListRunsResponse,
  MutationOptions,
  Operation,
  OperationMetadata,
  Origin,
  Process,
  ProcessLinkInfo,
  ProcessLinks,
  RpcStatus,
  Run,
  SearchLinksRequest,
  SearchLinksResponse,
  SystemParams,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
