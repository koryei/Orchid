/**
 * Semantic MCP server for the Azure Time Series Insights management API.
 * The tool table, the strict Zod schemas and the server plumbing live in
 * `@factory/core`.
 */
import { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/client";
import {
  serverFrom,
  toolsFor,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/mcp";

export type { McpServer, McpTextContent, McpTool, McpToolResult };
export type { ClientOptions } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/types";

const SERVER_NAME = "apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return toolsFor(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return serverFrom(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
