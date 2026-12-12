/**
 * Semantic MCP server for the Azure Security Center API.
 *
 * Tool naming, the strict Zod input schemas generated from each path template
 * and the handler wiring come from `@factory/core`; this package only binds
 * them to its SDK client.
 */
import {
  buildServer,
  buildTools,
  type McpClient,
  type McpServer,
  type McpTool,
  type McpToolResult,
  type McpTextContent,
} from "@factory/core/kits/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/mcp-core";
import { SecurityCenterClient } from "./client";

export type { McpServer, McpTextContent, McpTool, McpToolResult };

const SERVER_NAME = "apisguru-apis-azure.com-security-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: McpClient): readonly McpTool[] {
  return buildTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: McpClient): McpServer {
  return buildServer(client, SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityCenterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityCenterClient());
