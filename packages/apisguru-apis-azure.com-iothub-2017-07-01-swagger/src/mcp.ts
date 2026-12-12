/**
 * Semantic MCP server for the Azure IoT Hub Resource Provider.
 *
 * The tool catalogue is generated from the endpoint table in `@factory/core`,
 * one strict Zod schema and one handler per OpenAPI operation.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  SERVER_NAME,
  SERVER_VERSION,
  createMcpServer,
  createMcpTools,
  describeOperation,
  toolSchemaFor,
} from "@factory/core/kits/apisguru-apis-azure.com-iothub-2017-07-01-swagger/mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-iothub-2017-07-01-swagger/mcp";
