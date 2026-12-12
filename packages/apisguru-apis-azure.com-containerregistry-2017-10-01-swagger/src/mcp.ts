import { OrchidClient, type ClientOptions } from "./client";
import { ROWS, type Row } from "./table";
import {
  type ToolResult,
  type ToolSpec,
} from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/tooling";
import {
  catalogue,
  server,
} from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/catalog";
import { schemaFor as schemaOf } from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/fields";
import type { ToolServer } from "@factory/core/mcp-kit";

/** Text content block returned by an MCP tool handler. */
export type McpTextContent = ToolResult["content"][number];

/** Result envelope returned by an MCP tool handler. */
export type McpToolResult = ToolResult;

/** A semantic MCP tool bound to one OpenAPI operation. */
export type McpTool = ToolSpec;

/** Semantic MCP server exposing every operation of the Container Registry API. */
export type McpServer = ToolServer;

/** Strict input schema of one row, generated from its path and body fields. */
export function schemaFor(row: Row) {
  return schemaOf(row);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return catalogue(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return server(client);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export { ROWS };
export type { ClientOptions };
