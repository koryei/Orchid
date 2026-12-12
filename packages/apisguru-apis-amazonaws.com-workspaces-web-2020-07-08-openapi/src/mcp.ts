import { WorkSpacesWebClient } from "./client";
import {
  buildMcpServer,
  buildMcpTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/mcp-tools";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/mcp-tools";

const SERVER_NAME = "apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi";
const SERVER_VERSION = "2020-07-08";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: WorkSpacesWebClient): readonly McpTool[] {
  return buildMcpTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WorkSpacesWebClient): McpServer {
  return buildMcpServer(client, SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkSpacesWebClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorkSpacesWebClient());
