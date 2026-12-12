/**
 * Semantic MCP server for AWS Elastic Disaster Recovery.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are generated from the same endpoint table the SDK uses, so the MCP
 * surface can never drift from the SDK surface.
 *
 * Hostile input hardening: every handler screens its raw input for prototype
 * polluting keys, excessive nesting, oversized strings and unbounded node
 * counts before Zod runs, and every schema bounds its strings and collections.
 */
import { z } from "zod";
import {
  assertSafeJson,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/guards";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/types";
import { DrsClient, runOperation } from "./client";
import { OPERATIONS } from "./endpoints";
import { toolSchema } from "./schemas";

export { queryOf } from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DrsClient) => Promise<unknown>;
}

let sharedClient: DrsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DrsClient {
  if (sharedClient === null) {
    sharedClient = new DrsClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map((op) => {
  const inputSchema = toolSchema(op);
  return {
    name: op.operationId,
    description: `${op.operationId}: AWS Elastic Disaster Recovery ${op.method} ${op.path} operation.`,
    method: op.method,
    path: op.path,
    inputSchema,
    handler: async (input: unknown, client?: DrsClient): Promise<unknown> => {
      assertSafeJson(input);
      let parsed: JsonObject;
      try {
        parsed = inputSchema.parse(input) as JsonObject;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`Invalid input for ${op.operationId}: ${message}`));
      }
      return runOperation(client ?? getSharedClient(), op, parsed);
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
  input: JsonObject,
  client?: DrsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${redactSecrets(name)}`);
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
