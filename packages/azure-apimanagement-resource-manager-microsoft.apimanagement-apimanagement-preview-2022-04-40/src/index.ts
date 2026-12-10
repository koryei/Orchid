export {
  API_VERSION,
  DEFAULT_BASE_URL,
  OrchidApiError,
  OrchidClient,
  SCHEMA_PATH,
  SCHEMAS_PATH,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export type {
  CreateOrUpdateSchemaParams,
  DeleteSchemaParams,
  EntityTag,
  GlobalSchemaCollection,
  GlobalSchemaContract,
  GlobalSchemaProperties,
  ListSchemasParams,
  OrchidClientOptions,
  RequestOptions,
  SchemaScope,
  SdkEndpoint,
  ServiceScope,
} from "./client";

export { MCP_TOOLS, callTool, configureMcpServer, listTools } from "./mcp";

export type { McpServerConfig, McpTool, McpToolResult } from "./mcp";
