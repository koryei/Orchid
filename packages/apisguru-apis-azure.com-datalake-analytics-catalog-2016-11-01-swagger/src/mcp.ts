/**
 * Semantic MCP server of this package: every tool is generated from the
 * shared endpoint table in `@factory/core`.
 */
import { OrchidClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/mcp";

export {
  MCP_MAX_INPUT_DEPTH,
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/mcp";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/mcp";

/** Tool catalogue of this package's client. */
export const PACKAGE_TOOLS = createMcpTools(new OrchidClient());

/** Semantic MCP server of this package. */
export const PACKAGE_MCP_SERVER = createMcpServer(new OrchidClient());
