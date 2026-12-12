/**
 * Semantic MCP server exposing every operation of the Apicurio Registry API.
 *
 * Tool names, strict Zod input schemas and handlers are generated from the
 * operation table in `@factory/core`, so parity with the SDK is structural.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  SERVER_NAME,
  SERVER_VERSION,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/mcp-impl";

export {
  OPERATION_SCHEMAS,
  bodyField,
  contentSchema,
  idSchema,
  numericIdSchema,
  operationSchema,
  pathParamSchema,
  pathShape,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/schemas";

export { toolName } from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/naming";
