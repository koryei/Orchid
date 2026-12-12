/**
 * Semantic MCP server for the AWS Resource Access Manager API (2018-01-04).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are generated from the endpoint table, so the surface cannot drift
 * from the SDK.
 */
import { z } from "zod";
import { getSharedClient, type RamClient } from "./client";
import {
  RAM_ENDPOINTS,
  parseFields,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/endpoints";
import { operationSchema } from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/schemas";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RamClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RamClient) => Promise<unknown>;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = RAM_ENDPOINTS.map(([method, path, operationId, fields]) => {
  const inputSchema = operationSchema(parseFields(fields));
  return {
    name: operationId,
    description: `${operationId}: ${method} ${path.split("#")[0] ?? path}`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: RamClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const active = client ?? getSharedClient();
      return active.call(operationId, parsed);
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
  client?: RamClient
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
