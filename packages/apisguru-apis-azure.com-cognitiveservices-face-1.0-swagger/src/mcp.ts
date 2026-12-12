/** Table-driven MCP server for the Face API, built from the endpoint table. */
import {
  MAX_TOOL_INPUT_BYTES,
  assertBoundedInput,
  createTools,
  type McpTool,
  type ToolClient,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/mcp";
import type { ClientOptions } from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/types";
import { FaceClient, createClient } from "./client.js";

export { MAX_TOOL_INPUT_BYTES, assertBoundedInput, type McpTool };

/** Builds one MCP tool per operation of the API. */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return createTools(createClient(options) as unknown as ToolClient);
}

/** MCP tool catalogue over a default client. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = createMcpTools();

/** Looks up one tool by its snake_case name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** The SDK client behind the tools, exposed for embedding. */
export function createClientAndTools(options: ClientOptions = {}): {
  client: FaceClient;
  tools: McpTool[];
} {
  const client = createClient(options);
  return { client, tools: createTools(client as unknown as ToolClient) };
}
