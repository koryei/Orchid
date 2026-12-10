/**
 * Semantic MCP server for the AWS IoT API (2015-05-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema derived from the operation's parameters, and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { IotClient, type JsonObject, type OperationInput } from "./client";
import { OPERATION_META, type OperationMeta, type ParamSpec } from "./params";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IotClient) => Promise<unknown>;
}

let sharedClient: IotClient | null = null;

/** Lazily created default client, used when a handler receives no explicit one. */
export function getSharedClient(): IotClient {
  if (sharedClient === null) sharedClient = new IotClient();
  return sharedClient;
}

function paramSchema(spec: ParamSpec): z.ZodTypeAny {
  const base: z.ZodTypeAny =
    spec.type === "integer" || spec.type === "number" ? z.number() : z.string();
  return spec.required
    ? base.describe(`${spec.name} (required)`)
    : base.optional().describe(`${spec.name} (optional)`);
}

function paramObject(params: ParamSpec[], label: string): z.ZodTypeAny {
  if (params.length === 0) {
    return z.object({}).strict().optional().describe(`No ${label} parameters for this operation.`);
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const p of params) shape[p.name] = paramSchema(p);
  const required = params.some((p) => p.required);
  const schema = z.object(shape).strict();
  return required ? schema : schema.optional();
}

function buildSchema(meta: OperationMeta): z.ZodTypeAny {
  const fields: Record<string, z.ZodTypeAny> = {
    path: paramObject(meta.pathParams, "path"),
    query: paramObject(meta.queryParams, "query"),
    headers: paramObject(meta.headerParams, "header"),
  };
  if (meta.hasBody) {
    fields.body = z
      .record(z.unknown())
      .describe("JSON request body forwarded verbatim to the API.")
      .optional();
  }
  return z.object(fields).strict();
}

/** Converts validated tool input into SDK operation input. */
function toOperationInput(raw: unknown): OperationInput {
  const value = (raw ?? {}) as {
    path?: Record<string, string | number>;
    query?: Record<string, string | number | boolean>;
    headers?: Record<string, string>;
    body?: JsonObject;
  };
  const input: OperationInput = {};
  if (value.path !== undefined) input.path = value.path;
  if (value.query !== undefined) input.query = value.query;
  if (value.headers !== undefined) input.headers = value.headers;
  if (value.body !== undefined) input.body = value.body;
  return input;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_META.map((meta) => ({
  name: meta.id,
  description: `${meta.summary} [${meta.method} ${meta.path}]`,
  method: meta.method,
  path: meta.path,
  inputSchema: buildSchema(meta),
  handler: (input: unknown, client?: IotClient): Promise<unknown> =>
    (client ?? getSharedClient()).call(meta.id, toOperationInput(input)),
}));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: IotClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) throw new Error(`Unknown MCP tool: ${name}`);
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
