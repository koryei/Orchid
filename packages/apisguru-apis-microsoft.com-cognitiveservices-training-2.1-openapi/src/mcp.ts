/**
 * Semantic MCP server for the Azure Custom Vision Training API (v2.1).
 *
 * Every OpenAPI operation is exposed as one MCP tool. The tool catalogue is
 * generated from the endpoint table: the name comes from the operation id, the
 * input schema is built from the row's path, query and body fields and the
 * handler dispatches through the SDK client.
 */
import { z } from "zod";
import { TRAINING_ROWS, methodName } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/endpoints";
import { rowSchema } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/schemas";
import { TrainingApiClient } from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TrainingApiClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TrainingApiClient) => Promise<unknown>;
}

let sharedClient: TrainingApiClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TrainingApiClient {
  if (sharedClient === null) {
    sharedClient = new TrainingApiClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TRAINING_ROWS.map((row) => {
  const inputSchema = rowSchema(row);
  return {
    name: methodName(row.operationId),
    description: `${row.operationId}: ${row.method} ${row.path} of the Custom Vision training API.`,
    method: row.method,
    path: row.path,
    inputSchema,
    handler: (input: unknown, client?: TrainingApiClient): Promise<unknown> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return Promise.reject(parsed.error);
      }
      const active = client ?? getSharedClient();
      return active.invoke(row.operationId, parsed.data as Record<string, unknown>);
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: TrainingApiClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
