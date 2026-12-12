/**
 * Semantic MCP server over the Azure CDN SDK: 100% of the OpenAPI operations,
 * each with a strict Zod input schema and a handler wired to the SDK.
 */
import { OrchidClient } from "./client";
import {
  createMcpTools as createTools,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/mcp-impl";
import {
  createServer,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/mcp-kit";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/mcp-kit";

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2015-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient) {
  return createTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient) {
  return createServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new OrchidClient());
