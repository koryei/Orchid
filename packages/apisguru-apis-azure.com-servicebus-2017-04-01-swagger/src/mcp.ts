/**
 * Semantic MCP server of the Service Bus API.
 *
 * The tool catalogue is generated from the shared route table in
 * `@factory/core/kits/apisguru-apis-azure.com-servicebus-2017-04-01-swagger`.
 */
export * from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2017-04-01-swagger/mcp";

import { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2017-04-01-swagger/client";
import {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2017-04-01-swagger/mcp";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
