/**
 * Public entry point for the BigQuery Reservation SDK and MCP server.
 */
export {
  ApiError,
  BigQueryReservationClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  Assignment,
  BiReservation,
  CapacityCommitment,
  ClientConfig,
  CommonQuery,
  EmptyMessage,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  Json,
  ListAssignmentsResponse,
  ListCapacityCommitmentsResponse,
  ListReservationsResponse,
  MergeCapacityCommitmentsRequest,
  MoveAssignmentRequest,
  QueryParams,
  QueryValue,
  RequestOptions,
  Reservation,
  SearchAssignmentsResponse,
  SplitCapacityCommitmentRequest,
  SplitCapacityCommitmentResponse,
  Status,
  TableReference,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
