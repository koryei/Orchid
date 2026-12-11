/**
 * Semantic MCP server for the Azure Site Recovery API.
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod
 * `inputSchema` (generated from the path template of the operation) and an
 * executable `handler` wired to the zero-dependency SDK client.
 */

import { z } from "zod";
import { OrchidClient, pathParamNames } from "./client";
import type { ClientOptions, OperationInput, QueryValue } from "./client";
import { fullPath, ROWS } from "./endpoints";

/** JSON value accepted by an MCP tool argument. */
export type ToolInput = {
  path: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
};

/** A single MCP tool: name, description, schema and executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

const querySchema = z.record(z.string());

/** Build the strict Zod schema for one operation from its path template. */
export function schemaForPath(path: string): z.ZodType<ToolInput> {
  const shape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}".`);
  }
  return z.object({
    path: z.object(shape).describe("Values for the path placeholders."),
    query: querySchema.optional().describe("Optional query-string parameters."),
    body: z.unknown().optional().describe("Optional JSON request body."),
  });
}

/** Short human description of an operation. */
function describe(method: string, path: string, operationId: string): string {
  return `${method} ${path} (${operationId})`;
}

/** Build the MCP tool for one catalog row. */
function buildTool(client: OrchidClient, method: string, suffix: string, operationId: string): McpTool {
  const path = fullPath(suffix);
  const inputSchema = schemaForPath(path);
  return {
    name: operationId,
    description: describe(method, path, operationId),
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = inputSchema.safeParse(input ?? { path: {} });
      if (!parsed.success) {
        throw new Error(`Invalid input for ${operationId}: ${parsed.error.message}`);
      }
      const args: OperationInput = parsed.data;
      return client.call(operationId, args);
    },
  };
}

/** Default client used by the module-level tool table. */
const defaultClient = new OrchidClient();

/** 100% of the OpenAPI operations exposed as MCP tools. */
export const MCP_TOOLS: readonly McpTool[] = ROWS.map(([method, suffix, operationId]) =>
  buildTool(defaultClient, method, suffix, operationId)
);

const TOOLS_BY_NAME = new Map<string, McpTool>(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** A semantic MCP server bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  /** Execute a tool by name with unvalidated arguments. */
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server (optionally with a custom client configuration). */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const client = new OrchidClient(options);
  const tools = ROWS.map(([method, suffix, operationId]) => buildTool(client, method, suffix, operationId));
  const byName = new Map<string, McpTool>(tools.map((tool) => [tool.name, tool]));
  return {
    tools,
    async callTool(name: string, args: unknown): Promise<unknown> {
      const tool = byName.get(name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}

/** Execute a tool of the default server by name. */
export async function callTool(name: string, args: unknown): Promise<unknown> {
  const tool = TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args);
}

/** Tool names, useful for discovery by an MCP host. */
export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOLS.map((tool) => tool.name);

/** Query value type re-exported for consumers of the tool schemas. */
export type McpQueryValue = QueryValue;
