/**
 * Semantic MCP server for the LetMC API v2 free tier.
 *
 * The tool catalogue is generated from the endpoint table in `@factory/core`,
 * so every OpenAPI operation is exposed with a strict, generated Zod schema.
 */
import { OrchidClient } from "./client";
import {
  createServer,
  createTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
  type OperationCaller,
} from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/mcp";
import type { ClientOptions } from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/params";

export type { McpServer, McpTextContent, McpTool, McpToolResult };
export type { ClientOptions };

const SERVER_NAME = "apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger";
const SERVER_VERSION = "0.0.1";

function asCaller(client: OrchidClient): OperationCaller {
  return client;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return createTools(asCaller(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return createServer(asCaller(client), SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
