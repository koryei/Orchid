/**
 * Amazon DynamoDB (2012-08-10) zero-dependency SDK and semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DynamoDbApiError,
  DynamoDbClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PATH,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
} from "./client";
export type {
  AttributeMap,
  AttributeValue,
  BackupDescription,
  ConsumedCapacity,
  DynamoDbClientConfig,
  EndpointSpec,
  ItemCollectionMetrics,
  JsonObject,
  Key,
  OperationId,
  RequestOptions,
  TableDescription,
  TableName,
  Tag,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
