/**
 * Semantic MCP server for the Cloud SQL Admin API: one strict-Zod tool per
 * OpenAPI operation, every handler wired to the matching SDK method.
 */
import {
  createServer,
  createTool,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/mcp-kit";
import { SQLADMIN_ROWS } from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/endpoints";
import { OrchidClient, type JsonObject } from "./client";

export { buildInputSchema, pathParamsOf } from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/mcp-kit";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/mcp-kit";

const SERVER_NAME = "apisguru-apis-googleapis.com-sqladmin-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SQLADMIN_ROWS.map((row) => {
    const method: (params?: Record<string, unknown>) => Promise<JsonObject> = client[row.sdk];
    return createTool(
      {
        operationId: row.operationId,
        method: row.method,
        path: row.path,
        summary: row.summary,
        query: row.query,
        body: row.body,
      },
      (input) => method.call(client, input)
    );
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return createServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createServer(SERVER_NAME, SERVER_VERSION, MCP_TOOLS);

/** Convenience re-export so callers can type a handler result. */
export type Handler = (input: unknown) => Promise<McpToolResult>;

/** Names of every exposed tool, in OpenAPI order. */
export function toolNames(): readonly string[] {
  return MCP_TOOLS.map((tool) => tool.name);
}
