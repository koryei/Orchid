/**
 * Semantic MCP server over the Azure Resource Management SDK: one
 * Zod-validated tool per OpenAPI operation, generated from the endpoint table.
 */
import {
  createServer,
  createTools,
  type McpServer,
  type McpTool,
  type McpToolResult,
  type McpTextContent,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/mcp-helpers";
import { OPERATIONS } from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/table";
import { ResourceManagementClient } from "./client";

export type { McpServer, McpTextContent, McpTool, McpToolResult };

const SERVER_NAME = "apisguru-apis-azure.com-resources-2019-05-01-swagger";
const SERVER_VERSION = "2019-05-01";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ResourceManagementClient): readonly McpTool[] {
  return createTools(client as unknown as Record<string, unknown>, OPERATIONS);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ResourceManagementClient): McpServer {
  return createServer(
    client as unknown as Record<string, unknown>,
    OPERATIONS,
    SERVER_NAME,
    SERVER_VERSION
  );
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ResourceManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ResourceManagementClient());
