/**
 * Semantic MCP server for the Opto 22 PAC Control REST API: one tool per
 * OpenAPI operation, generated from the endpoint table in `@factory/core`.
 */
import type { PacClient } from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/transport";
import {
  createMcpServer as coreServer,
  createMcpTools as coreTools,
} from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/mcp";
import { OrchidClient } from "./client";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/mcp";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PacClient) {
  return coreTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PacClient) {
  return coreServer(client);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = coreTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = coreServer(new OrchidClient());
