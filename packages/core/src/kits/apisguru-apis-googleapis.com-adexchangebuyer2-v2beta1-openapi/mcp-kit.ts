/**
 * MCP tool plumbing of the Ad Exchange Buyer API II server.
 *
 * A tool is one OpenAPI operation: a strict Zod input schema plus a handler
 * wired to the SDK client. The factory validates input before any network
 * call and falls back to one lazily created shared client.
 */
import { z } from "zod";
import { AdExchangeBuyerClient } from "./transport";
import type {
  CreativeDealAssociation,
  JsonObject,
  Note,
} from "./types";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AdExchangeBuyerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AdExchangeBuyerClient) => Promise<unknown>;
}

/** Declarative description of one MCP tool. */
export interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AdExchangeBuyerClient) => Promise<unknown>;
}

let sharedClient: AdExchangeBuyerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AdExchangeBuyerClient {
  if (sharedClient === null) {
    sharedClient = new AdExchangeBuyerClient();
  }
  return sharedClient;
}

/** Validates the input against the tool schema, then runs the handler. */
export function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AdExchangeBuyerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Returns the tool registered under `name`, if any. */
export function findTool(tools: readonly McpTool[], name: string): McpTool | undefined {
  return tools.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  tools: readonly McpTool[],
  name: string,
  input: JsonObject,
  client?: AdExchangeBuyerClient
): Promise<unknown> {
  const tool = findTool(tools, name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(
  tools: readonly McpTool[]
): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Unused type re-exports kept for schema inference parity. */
export type McpSchemaTypes = {
  association: CreativeDealAssociation;
  note: Note;
};
