/**
 * Semantic MCP server over the Frankie Financial SDK: one strict tool per
 * OpenAPI operation, built from the shared operation table.
 */

import {
  createMcpServer as createCoreMcpServer,
  createMcpTools,
  type McpServer,
} from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/mcp";
import type { OrchidClientBase } from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/client-base";
import { OrchidClient } from "./client";

const SERVER_NAME = "apisguru-apis-frankiefinancial.io-1.5.3-swagger";
const SERVER_VERSION = "1.5.3";

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClientBase): McpServer {
  return createCoreMcpServer(client, SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export { createMcpTools };
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/mcp";
