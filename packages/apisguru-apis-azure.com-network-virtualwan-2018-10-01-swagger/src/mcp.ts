/**
 * Semantic MCP server for the Azure VirtualWAN API: one tool per OpenAPI
 * operation, generated from the shared endpoint table.
 */
import {
  OrchidClient,
  type OperationMethods,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2018-10-01-swagger/client-kit";
import {
  buildServer,
  buildTools,
  errorResult,
  textResult,
  toolName,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2018-10-01-swagger/mcp-kit";
import { SUMMARIES } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2018-10-01-swagger/summaries";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildTools(client as unknown as OperationMethods, SUMMARIES);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return buildServer(client as unknown as OperationMethods, SUMMARIES);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export { errorResult, textResult, toolName };
export type { McpServer, McpTextContent, McpTool, McpToolResult };
