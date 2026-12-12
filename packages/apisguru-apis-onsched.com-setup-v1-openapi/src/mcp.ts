import { OrchidClient, SDK_ENDPOINTS } from "./client";
import {
  assembleServer,
  assembleTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-onsched.com-setup-v1-openapi/mcp-kit";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-onsched.com-setup-v1-openapi/mcp-kit";

const SERVER_NAME = "apisguru-apis-onsched.com-setup-v1-openapi";
const SERVER_VERSION = "1.0.0";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return assembleTools(client, SDK_ENDPOINTS);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return assembleServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
