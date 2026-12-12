/**
 * Semantic MCP server for the IoE² IoT API: one tool per OpenAPI operation,
 * generated from the endpoint table in `@factory/core`.
 */
import { OrchidClient } from "./client";
import { createMcpServer as coreServer } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/mcp-support";
import { createMcpTools as coreTools } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/mcp-tools";

export {
  assertSafeInput,
  assertSafePathValue,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/mcp-support";
export {
  MAX_ARRAY_ITEMS,
  MAX_INPUT_CHARS,
  MAX_INPUT_DEPTH,
  MAX_STRING_CHARS,
} from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/mcp-schemas";
export { createMcpTools } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/mcp-tools";

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient) {
  return coreServer(client, coreTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = coreTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = coreServer(new OrchidClient(), MCP_TOOLS);
