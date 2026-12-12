/**
 * Semantic MCP server over the Event Grid SDK; the tool catalogue is generated
 * from the endpoint table in `@factory/core`.
 */
import { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/client";
import {
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/mcp";

export {
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/mcp";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/mcp";
export { BODY_SCHEMAS, buildToolSchema } from "./mcp.part2";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new OrchidClient());
