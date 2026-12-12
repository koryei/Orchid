/**
 * MCP server of the Firebase App Check API.
 *
 * The tool catalogue is generated in `@factory/core` from the same route table
 * the SDK uses, so every `(METHOD, path)` of the OpenAPI document appears here
 * exactly once with a strict Zod schema and a handler wired to the SDK.
 */
import { OrchidClient } from "./client";
import { createMcpServer, createMcpTools } from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/mcp";

export {
  MAX_ERROR_TEXT,
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_SCHEMA_STRING,
  createMcpServer,
  createMcpTools,
  exceedsInputBounds,
  isUnsafeName,
} from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/mcp";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new OrchidClient());
