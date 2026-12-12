/**
 * Semantic MCP server exposing every Azure Network operation as a tool.
 *
 * The tool catalogue is built in `@factory/core`: each tool has a strict Zod
 * input schema and a handler wired to the matching SDK method.
 */
import { OrchidClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger/mcp";

export {
  SERVER_NAME,
  SERVER_VERSION,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger/mcp";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
