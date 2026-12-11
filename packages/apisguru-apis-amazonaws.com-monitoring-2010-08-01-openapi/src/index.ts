export {
  API_VERSION,
  ApiError,
  CloudWatchClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  actionPath,
  createClient,
  parseXmlResponse,
  serializeQuery,
} from "./client";

export type {
  AlarmType,
  ClientOptions,
  CloudWatchInputMap,
  CloudWatchOperationId,
  Datapoint,
  Dimension,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  JsonObject,
  JsonValue,
  MetricDataQuery,
  MetricDatum,
  MetricRef,
  MetricStat,
  OperationInput,
  QueryValue,
  RequestOptions,
  StateValue,
  Statistic,
  Tag,
} from "./client";

export {
  MCP_INPUT_SCHEMAS,
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  toolName,
} from "./mcp";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";
