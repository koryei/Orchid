/**
 * Semantic MCP server for the Magento B2B REST API.
 *
 * Each OpenAPI operation becomes one MCP tool. The tools are built by looping
 * over the endpoint table: the Zod input schema is derived from the row's
 * parameters and the handler executes the row through the SDK client.
 */
import { z } from "zod";
import {
  ENDPOINTS,
  MagentoClient,
  type ClientConfig,
  type EndpointRow,
  type ParamType,
  type RequestOptions,
  type Scalar,
} from "./client.js";

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MagentoClient;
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

interface FieldBinding {
  readonly field: string;
  readonly name: string;
  readonly kind: "path" | "query" | "header" | "cookie";
}

const FIELD_SAFE = /[^A-Za-z0-9_]/g;

function toField(name: string): string {
  const cleaned = name.replace(FIELD_SAFE, "_");
  return /^[A-Za-z_]/.test(cleaned) ? cleaned : `p_${cleaned}`;
}

function scalarSchema(type: ParamType, required: boolean): z.ZodTypeAny {
  const base: z.ZodTypeAny =
    type === "integer" || type === "number"
      ? z.number()
      : type === "boolean"
        ? z.boolean()
        : z.string();
  return required ? base : base.optional();
}

/** Builds the strict Zod input schema for one endpoint row. */
export function buildInputSchema(row: EndpointRow): { schema: z.ZodTypeAny; bindings: FieldBinding[] } {
  const shape: Record<string, z.ZodTypeAny> = {};
  const bindings: FieldBinding[] = [];
  for (const [name, kind, type, required] of row[3]) {
    let field = toField(name);
    if (field in shape) field = `${field}_${kind}`;
    shape[field] = scalarSchema(type, required).describe(`${kind} parameter "${name}"`);
    bindings.push({ field, name, kind });
  }
  if (row[4]) shape.body = z.unknown().optional().describe("JSON request body");
  return { schema: z.object(shape).strict(), bindings };
}

function buildTool(row: EndpointRow, used: Set<string>): McpTool {
  const [method, path, operationId] = row;
  const { schema, bindings } = buildInputSchema(row);
  let name = `magento_${operationId}`;
  let suffix = 2;
  while (used.has(name)) {
    name = `magento_${operationId}_${suffix}`;
    suffix += 1;
  }
  used.add(name);
  return {
    name,
    description: `${method} ${path} — Magento operation ${operationId}.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input, context) => {
      const parsed = schema.parse(input) as Record<string, unknown>;
      const pathParams: Record<string, Scalar> = {};
      const query: Record<string, Scalar | undefined> = {};
      const headers: Record<string, string> = {};
      for (const binding of bindings) {
        const value = parsed[binding.field];
        if (value === undefined || value === null) continue;
        if (binding.kind === "path") pathParams[binding.name] = value as Scalar;
        else if (binding.kind === "query") query[binding.name] = value as Scalar;
        else headers[binding.name] = String(value);
      }
      const options: RequestOptions = {
        path: pathParams,
        query,
        headers,
        body: parsed.body,
      };
      return context.client.request(method, path, options);
    },
  };
}

/** One MCP tool per OpenAPI operation, covering 100% of the spec. */
export const MCP_TOOLS: readonly McpTool[] = (() => {
  const used = new Set<string>();
  return ENDPOINTS.map((row) => buildTool(row, used));
})();

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new MagentoClient(config) };
}

export async function callTool(
  name: string,
  input: unknown,
  context: McpToolContext
): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
