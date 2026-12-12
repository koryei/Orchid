/**
 * Semantic MCP server for the Azure Virtual Network Gateway API: one tool per
 * OpenAPI operation, generated from the shared endpoint table.
 */
import { VirtualNetworkGatewayClient } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger/client-kit";
import {
  buildServer,
  buildTools,
  errorResult,
  textResult,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger/mcp-kit";

/** Untyped view of the generated operation surface. */
type Surface = Record<string, (...args: unknown[]) => Promise<unknown>>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkGatewayClient): readonly McpTool[] {
  return buildTools(client as unknown as Surface);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualNetworkGatewayClient): McpServer {
  return buildServer(client as unknown as Surface);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkGatewayClient());

export { errorResult, textResult };
export type { McpServer, McpTextContent, McpTool, McpToolResult };
