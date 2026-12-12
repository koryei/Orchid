/**
 * Semantic MCP server for the Google My Business API v4.
 *
 * Every tool is generated from the endpoint row table: the path parameters
 * become required bounded fields, the query names become optional fields and
 * non-GET operations accept a validated JSON body. The generic assembly lives
 * in `@factory/core`, so this module only names the server and its catalogue.
 */
import {
  buildServer,
  buildTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/mcp-kit";
import { OrchidClient } from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/transport";
import { ENDPOINT_ROWS } from "./client";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/mcp-kit";

/** Name reported by the MCP server handshake. */
export const SERVER_NAME = "apisguru-apis-googleapis.com-my-business-v4-openapi";

/** Version reported by the MCP server handshake. */
export const SERVER_VERSION = "0.0.1";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildTools(ENDPOINT_ROWS, client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return buildServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
