/**
 * Semantic MCP server for AWS Cost Explorer Service (2017-10-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the SDK client. The tool list is
 * derived from the endpoint table and the parameter descriptors in
 * `mcp-schemas.ts`; only the domain vocabulary of a parameter (its enum
 * members, bounds and description) is written out by hand.
 */
import { z } from "zod";
import { paramObjectSchema } from "@factory/core/mcp-schema";
import { CostExplorerClient, SERVICE_TARGET_PREFIX, type JsonObject } from "./client";
import { OPERATION_IDS, type OperationId } from "./endpoints";
import { assertBoundedPayload } from "./bounds";
import { operationMethod } from "./methods";
import { TOOL_SCHEMAS, TOOL_SUMMARIES } from "./mcp-schemas";
import { emptyInputSchema } from "./mcp-vocabulary";

export { TOOL_SCHEMAS } from "./mcp-schemas";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CostExplorerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CostExplorerClient) => Promise<unknown>;
}

let sharedClient: CostExplorerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CostExplorerClient {
  if (sharedClient === null) {
    sharedClient = new CostExplorerClient();
  }
  return sharedClient;
}

/** Input schema of one operation, generated from its parameter descriptors. */
function schemaFor(name: OperationId): z.ZodTypeAny {
  const descriptor = TOOL_SCHEMAS[name];
  if (Object.keys(descriptor.required).length === 0 && Object.keys(descriptor.optional).length === 0) {
    return emptyInputSchema;
  }
  return paramObjectSchema(descriptor.required, descriptor.optional);
}

function defineTool(name: OperationId): McpTool {
  const inputSchema = schemaFor(name);
  return {
    name,
    description: TOOL_SUMMARIES[name],
    method: "POST",
    path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`,
    inputSchema,
    handler: (input: unknown, client?: CostExplorerClient): Promise<unknown> => {
      assertBoundedPayload(input);
      const parsed = inputSchema.parse(input) as JsonObject;
      return operationMethod(client ?? getSharedClient(), name, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map((name) => defineTool(name));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CostExplorerClient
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
