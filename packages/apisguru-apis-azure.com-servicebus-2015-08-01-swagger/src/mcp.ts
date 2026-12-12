/**
 * Thin re-export: the semantic MCP server and its Zod schemas live in
 * `@factory/core/kits/apisguru-apis-azure.com-servicebus-2015-08-01-swagger`.
 */
export * from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2015-08-01-swagger/mcp";
export * from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2015-08-01-swagger/mcp-schemas";

import { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2015-08-01-swagger/client";
import {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2015-08-01-swagger/mcp";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
