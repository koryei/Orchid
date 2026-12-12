/**
 * Semantic MCP server for the DocSpring API v1.
 *
 * The generic tool factory lives in the `@factory/core` kit; this module binds
 * it to the SDK client and exposes the default catalogue and server instances.
 */
import { DocspringClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/mcp";

export {
  createMcpServer,
  createMcpTools,
  guardToolInput,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/mcp";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DocspringClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DocspringClient());
