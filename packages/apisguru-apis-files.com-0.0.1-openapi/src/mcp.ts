/**
 * Semantic MCP server for the Files.com API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { FilesClient } from "./client";
import { FilesClient as FilesClientImpl, SDK_ENDPOINTS } from "./client";

/** A scalar value accepted for a path parameter. */
export const pathParamSchema = z.union([z.string().min(1), z.number(), z.boolean()]);

/** Arguments accepted by every generated tool. */
export const toolInputSchema = z
  .object({
    pathParams: z.record(pathParamSchema).optional(),
    query: z.record(z.unknown()).optional(),
    body: z.record(z.unknown()).optional(),
    contentType: z.enum(["json", "form"]).optional(),
  })
  .strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: FilesClient, args: unknown) => Promise<unknown>;
}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => ({
  name: toSnakeCase(endpoint.operationId),
  description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the Files.com API.`,
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
  inputSchema: toolInputSchema,
  handler: async (client: FilesClient, args: unknown): Promise<unknown> => {
    const input = toolInputSchema.parse(args);
    return client.call(endpoint.operationId, input);
  },
}));

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: FilesClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: FilesClient = new FilesClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
