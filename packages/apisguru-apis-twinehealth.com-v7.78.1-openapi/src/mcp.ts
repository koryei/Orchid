/**
 * Semantic MCP server for the Fitbit Plus (Twine Health) public API.
 *
 * Every OpenAPI operation becomes one MCP tool. Tools are generated from the
 * same {@link SDK_ENDPOINTS} table the SDK uses, so the tool registry cannot
 * drift from the client: each row yields a strict Zod input schema derived from
 * the row's path parameters and verb, plus a handler wired to the client.
 * Inputs are bounded before schema parsing, so hostile payloads are refused.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, TwineHealthClient, type ClientConfig, type EndpointSpec, type Json } from "./client.js";
import { UnsafeInputError, assertBoundedInput, assertSafePathParam, redactSecrets } from "./security.js";

const json: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(json), z.record(json)])
);

const safeKey = z
  .string()
  .min(1)
  .max(200)
  .refine((key) => !["__proto__", "constructor", "prototype"].includes(key), { message: "Unsafe key" });

const jsonObject = z.record(safeKey, json);
const jsonApiBody = z
  .object({ data: z.union([jsonObject, z.array(jsonObject)]), meta: jsonObject.optional() })
  .strict()
  .describe("JSON:API request document ({ data, meta? }).");

const idSchema = z
  .string()
  .min(1)
  .max(256)
  .refine(
    (value) => {
      try {
        assertSafePathParam(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Unsafe resource identifier" }
  )
  .describe("Resource identifier.");

const includeSchema = z.string().max(2_000).optional().describe("Related resources to include.");

const listShape: z.ZodRawShape = {
  "page[number]": z.number().int().min(0).optional().describe("Page number (skip-based paging)."),
  "page[size]": z.number().int().min(0).max(100).optional().describe("Page size (skip-based paging)."),
  "page[limit]": z.number().int().min(0).optional().describe("Page limit (cursor-based paging)."),
  "page[cursor]": z.string().max(2_000).optional().describe("Page cursor (cursor-based paging)."),
  "page[after]": z.string().max(2_000).optional().describe("Page cursor for results (cursor-based paging)."),
  include: includeSchema,
  sort: z.string().max(200).optional().describe("Sort expression, e.g. 'start_at' or '-send_time'."),
  filters: z
    .record(safeKey, z.union([z.string().max(2_000), z.number(), z.boolean()]))
    .optional()
    .describe("Each entry becomes a filter[<key>] query parameter."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwineHealthClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH"]);

/** Derives a strict Zod shape from one endpoint row: path params, body, query. */
function shapeFor(spec: EndpointSpec): z.ZodRawShape {
  const shape: { [key: string]: z.ZodTypeAny } = {};
  const hasId = spec.path.includes("{id}");
  if (hasId) shape.id = idSchema;
  if (WRITE_METHODS.has(spec.method)) shape.body = jsonApiBody;
  if (spec.method === "GET") {
    if (hasId) shape.include = includeSchema;
    else Object.assign(shape, listShape);
  }
  return shape;
}

/** Rebuilds the positional SDK arguments from a parsed tool input. */
function argsFor(input: { readonly [key: string]: unknown }): unknown[] {
  const args: unknown[] = [];
  if (input.id !== undefined) args.push(input.id);
  if (input.body !== undefined) args.push(input.body);
  const query: { [key: string]: unknown } = {};
  for (const [key, value] of Object.entries(input)) {
    if (key !== "id" && key !== "body" && value !== undefined) query[key] = value;
  }
  if (Object.keys(query).length > 0) args.push(query);
  return args;
}

export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((spec) => {
  const inputSchema = z.object(shapeFor(spec)).strict();
  return {
    name: `twine_${spec.operationId}`,
    description: `${spec.method} ${spec.path} (${spec.operationId}).`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input, context) => {
      assertBoundedInput(input);
      try {
        const parsed = inputSchema.parse(input) as { readonly [key: string]: unknown };
        return await context.client.operation(spec.operationId, ...argsFor(parsed));
      } catch (error) {
        if (error instanceof UnsafeInputError) throw error;
        if (error instanceof Error && error.name === "ZodError") throw new Error("Invalid MCP tool input");
        throw new Error(redactSecrets(error instanceof Error ? error.message : "MCP tool call failed"));
      }
    },
  };
});

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TwineHealthClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error("Unknown MCP tool");
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
