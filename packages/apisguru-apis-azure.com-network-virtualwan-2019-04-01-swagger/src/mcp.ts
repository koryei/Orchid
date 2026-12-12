/**
 * Semantic MCP server exposing every VirtualWAN operation as a tool.
 *
 * The tool catalogue is generated from the shared route table in
 * `@factory/core`, so each tool has a strict Zod input schema (path parameters
 * from the template plus the body schema of its verb) and a handler wired to
 * the matching SDK method.
 */
import { VirtualWanClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger/mcp";

export {
  SERVER_NAME,
  SERVER_VERSION,
  createMcpServer,
  createMcpTools,
  safeJsonText,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger/mcp";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualWanClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualWanClient());
