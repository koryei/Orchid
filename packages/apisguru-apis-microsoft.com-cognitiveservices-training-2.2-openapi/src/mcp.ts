/**
 * Semantic MCP server for the Custom Vision Training API v2.2.
 *
 * Every tool is generated from the shared endpoint table, so the catalogue is
 * always in sync with `SDK_ENDPOINTS` and every tool has a strict Zod schema.
 */
import { z } from "zod";
import {
  buildSchema,
  buildServer,
  buildTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/mcp";
import { ROWS } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/endpoints";
import { TrainingClient, type ClientOptions } from "./client";
import { run } from "./dispatch";

export type { McpServer, McpTextContent, McpTool, McpToolResult };
export type { ClientOptions };

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi";
const SERVER_VERSION = "2.2";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TrainingClient): readonly McpTool[] {
  return buildTools(ROWS, (operationId, input) => run(client, operationId, input));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TrainingClient): McpServer {
  return buildServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Input schema of one tool, exposed for schema-level tests. */
export function toolSchema(operationId: string): z.ZodTypeAny {
  const row = ROWS.find((entry) => entry.n === operationId);
  if (row === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return buildSchema(row);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TrainingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TrainingClient());
