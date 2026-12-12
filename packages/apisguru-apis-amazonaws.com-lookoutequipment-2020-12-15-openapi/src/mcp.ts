/**
 * Semantic MCP server for Amazon Lookout for Equipment (2020-12-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The catalogue is assembled from the endpoint manifest and the field table,
 * so a tool is one row rather than a hand-written schema and handler.
 * Inputs pass through a hostile-input guard (prototype-pollution keys, nesting
 * depth, node count, serialized size) before Zod ever sees them.
 */
import { z } from "zod";
import { assertSafeInput } from "./security";
import { LookoutEquipmentClient, type JsonObject } from "./client";
import { ENDPOINT_ROWS } from "./endpoints";
import { FIELD_SCHEMAS, TOOL_FIELDS, type ToolFields } from "./mcp-fields";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LookoutEquipmentClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LookoutEquipmentClient) => Promise<unknown>;
}

let sharedClient: LookoutEquipmentClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LookoutEquipmentClient {
  if (sharedClient === null) {
    sharedClient = new LookoutEquipmentClient();
  }
  return sharedClient;
}

/** `CreateDataset` becomes `createDataset`, the SDK method name. */
export function toolMethodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

function fieldSchema(name: string): z.ZodTypeAny {
  const schema = FIELD_SCHEMAS[name];
  if (schema === undefined) {
    throw new Error(`No schema declared for MCP field ${name}`);
  }
  return schema;
}

/** Builds the strict input schema of one operation from its field layout. */
export function buildInputSchema(fields: ToolFields): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of fields.req) {
    shape[name] = fieldSchema(name);
  }
  for (const name of fields.opt) {
    shape[name] = fieldSchema(name).optional();
  }
  return z.object(shape);
}

function fieldsOf(operationId: string): ToolFields {
  const fields = TOOL_FIELDS[operationId];
  if (fields === undefined) {
    throw new Error(`No field layout declared for MCP tool ${operationId}`);
  }
  return fields;
}

/** Invokes the SDK method that corresponds to one operation. */
function invoke(
  client: LookoutEquipmentClient,
  operationId: string,
  input: JsonObject
): Promise<unknown> {
  const methods = client as unknown as Record<
    string,
    (body: JsonObject) => Promise<unknown>
  >;
  const method = methods[toolMethodName(operationId)];
  if (method === undefined) {
    throw new Error(`No SDK method for MCP tool ${operationId}`);
  }
  return method.call(client, input);
}

function defineTool(operationId: string, path: string, inputSchema: z.ZodTypeAny): McpTool {
  return {
    name: operationId,
    description: `${operationId}: POST ${path}`,
    method: "POST",
    path,
    inputSchema,
    handler: (input: unknown, client?: LookoutEquipmentClient): Promise<unknown> => {
      assertSafeInput(input);
      const parsed = inputSchema.parse(input) as JsonObject;
      return invoke(client ?? getSharedClient(), operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ENDPOINT_ROWS.map((row) =>
  defineTool(row.operationId, row.path, buildInputSchema(fieldsOf(row.operationId)))
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: LookoutEquipmentClient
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
