/**
 * Semantic MCP server for the Azure Batch service.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the {@link BatchClient} SDK. The
 * tool catalogue, schemas and handlers are generated from the operation table
 * by the shared core MCP kit.
 */
import { BatchClient } from "./client";
import {
  createBatchMcpServer,
  createBatchMcpTools,
  type McpTool,
  type McpServer,
} from "@factory/core/batch-mcp";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/batch-mcp";
export { pathParamNames, schemaFor, toolName } from "@factory/core/batch-mcp";

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchservice-2019-06-01.9.0-swagger";
const SERVER_VERSION = "0.0.1";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BatchClient): readonly McpTool[] {
  return createBatchMcpTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BatchClient): McpServer {
  return createBatchMcpServer(client, SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BatchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BatchClient());
