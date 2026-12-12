/**
 * Semantic MCP server over the Event Grid SDK; the tool catalogue is generated
 * from the route table in `@factory/core`.
 */
import { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/engine";
import {
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/mcp";

export {
  createMcpServer,
  createMcpTools,
  templateParamNames,
  toolNameOf,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/mcp";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/mcp";
export {
  MAX_COLLECTION_SIZE,
  MAX_FILTER_LENGTH,
  MAX_IDENTIFIER_LENGTH,
  MAX_SCAN_DEPTH,
  MAX_SCOPE_LENGTH,
  assertNoPrototypePollution,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/mcp-params";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new OrchidClient());
