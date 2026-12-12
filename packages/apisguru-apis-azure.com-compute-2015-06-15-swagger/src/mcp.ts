/**
 * Semantic MCP server for the Azure Compute Management API: one strict,
 * bounded tool per OpenAPI operation, wired to the SDK client.
 */
import {
  createMcpServer as buildMcpServer,
  createMcpTools as buildMcpTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/mcp-kit";
import { OrchidClient, SDK_ENDPOINTS } from "./client";

export {
  MAX_INPUT_STRING,
  safeString,
  toolName,
} from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/mcp-kit";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-compute-2015-06-15-swagger/mcp-kit";

const SERVER_NAME = "apisguru-apis-azure.com-compute-2015-06-15-swagger";
const SERVER_VERSION = "2015-06-15";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildMcpTools(client, SDK_ENDPOINTS);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return buildMcpServer(client, SDK_ENDPOINTS, SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
