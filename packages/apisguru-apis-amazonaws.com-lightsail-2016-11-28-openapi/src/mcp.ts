/**
 * Semantic MCP server for Amazon Lightsail (2016-11-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { type JsonObject, LightsailClient, operationPath } from "./client";
import { OPERATIONS } from "./operations";

/** Strict schema of the JSON request body of an operation. */
const bodySchema = z
  .record(z.unknown())
  .describe("JSON request body of the Lightsail operation; omit for operations without parameters.");

/** Strict input schema shared by every operation tool. */
const inputSchema = z
  .object({ body: bodySchema.optional() })
  .strict()
  .describe("Input of a Lightsail operation tool; `body` is the JSON request payload.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LightsailClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LightsailClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: LightsailClient) => Promise<unknown>;
}

let sharedClient: LightsailClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LightsailClient {
  if (sharedClient === null) {
    sharedClient = new LightsailClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: LightsailClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Defines one MCP tool that forwards its validated body to the SDK client. */
function operationTool(operationId: string, description: string): McpTool {
  return defineTool({
    name: operationId,
    description,
    method: "POST",
    path: operationPath(operationId),
    inputSchema,
    handler: (input, client) => client.call(operationId, input.body as JsonObject | undefined),
  });
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map(([operationId, summary]) =>
  operationTool(operationId, summary)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: LightsailClient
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
