/**
 * Semantic MCP server for the ID4i HTTP API.
 *
 * Every OpenAPI operation is exposed as an MCP tool. The tool list is built from
 * the same endpoint table as the SDK, so parity is structural: each row yields a
 * tool whose Zod input schema is generated from that row's path parameters plus
 * generic `query` / `body` / `headers` inputs, and whose handler executes the
 * operation through the zero-dependency SDK client.
 */
import { z } from "zod";
import type { CallOptions, Id4iClient } from "./client";
import { Id4iClient as Id4iClientImpl, SDK_ENDPOINTS } from "./client";

/** A single path parameter value. */
const pathValue = z.union([z.string(), z.number(), z.boolean()]);

/** Query parameter value: scalar or a repeated list. */
const queryValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]);

/** Shape of the arguments accepted by every generated tool. */
export interface ToolArgs {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | (string | number)[]>;
  body?: unknown;
  raw?: string;
  contentType?: string;
  headers?: Record<string, string>;
}

/** Build the strict Zod schema for one operation from its path parameters. */
export function buildInputSchema(pathParams: readonly string[]): z.ZodType<ToolArgs, z.ZodTypeDef, unknown> {
  const pathShape: Record<string, typeof pathValue> = {};
  for (const name of pathParams) {
    pathShape[name] = pathValue;
  }
  return z
    .object({
      pathParams: z.object(pathShape).strict().optional(),
      query: z.record(z.string(), queryValue).optional(),
      body: z.unknown().optional(),
      raw: z.string().optional(),
      contentType: z.string().optional(),
      headers: z.record(z.string(), z.string()).optional(),
    })
    .strict();
}

/** Convert validated tool arguments into {@link CallOptions}. */
export function toCallOptions(args: ToolArgs | undefined): CallOptions {
  if (!args) return {};
  const options: CallOptions = {};
  if (args.pathParams) options.pathParams = args.pathParams;
  if (args.query) options.query = args.query;
  if (args.body !== undefined) options.body = args.body;
  if (args.raw !== undefined) options.raw = args.raw;
  if (args.contentType !== undefined) options.contentType = args.contentType;
  if (args.headers) options.headers = args.headers;
  return options;
}

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolArgs, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: Id4iClient, args: unknown) => Promise<unknown>;
}

/** MCP tool name for an operationId (snake_case). */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

function buildTool(spec: {
  method: string;
  path: string;
  operationId: string;
  pathParams: readonly string[];
}): McpTool {
  const inputSchema = buildInputSchema(spec.pathParams);
  const params = spec.pathParams.length > 0 ? ` Path parameters: ${spec.pathParams.join(", ")}.` : "";
  return {
    name: toolName(spec.operationId),
    description: `${spec.method} ${spec.path} - ID4i operation ${spec.operationId}.${params}`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (client, args) => client.call(spec, toCallOptions(inputSchema.parse(args))),
  };
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: Id4iClient, name: string, args: unknown): Promise<unknown> {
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
export function createMcpServer(client: Id4iClient = new Id4iClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
