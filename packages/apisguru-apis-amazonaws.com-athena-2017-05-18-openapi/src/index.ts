export {
  AthenaClient,
  AthenaApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
  operationPath,
} from "./client";

export { appendQuery, resolveSameOrigin } from "./url";

export type {
  AthenaClientConfig,
  AthenaOperations,
  CalculationSummary,
  CapacityAssignment,
  CapacityAssignmentConfiguration,
  CapacityReservation,
  Column,
  ColumnInfo,
  DataCatalog,
  DataCatalogSummary,
  Database,
  Datum,
  EndpointSpec,
  EngineVersion,
  ExecutorsSummary,
  JsonObject,
  MethodName,
  NamedQuery,
  NextToken,
  NotebookMetadata,
  NotebookSessionSummary,
  OperationId,
  PreparedStatement,
  PreparedStatementSummary,
  QueryExecution,
  RequestOptions,
  ResultSet,
  Row,
  SessionSummary,
  TableMetadata,
  Tag,
  UnprocessedNamedQueryId,
  UnprocessedPreparedStatementName,
  UnprocessedQueryExecutionId,
  WorkGroup,
  WorkGroupSummary,
} from "./client";

export {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  invokeOperation,
  listTools,
  resetSharedClient,
} from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
